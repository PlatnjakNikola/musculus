import { db } from './db';
import { rekordiUTreningu } from './lib/analiza';
import { misicVjezbe, VJEZBE } from './data/vjezbe';
import { prosjekKilaze } from './lib/tijelo';
import { idVlastite, prepoznajVjezbu, tipIzSerija, type RezultatUvoza } from './lib/csv';
import { TABLICE, VERZIJA_KOPIJE, type Kopija } from './lib/kopija';
import { mjestoUPlanu, vjezbaUTjednu } from './lib/faze';
import { odmorZa } from './lib/odmor';
import { napraviPlan, planZaMjesto } from './lib/plan';
import { oporavakZa, type Oporavak } from './lib/raspored';
import { radTreninga } from './lib/rad';
import { krajTreninga } from './lib/tijek';
import { planIzPrograma, PROGRAMI } from './lib/programi';
import { poljaNapora, type Napor } from './lib/rpe';
import { danasKljuc, kljucTjedna } from './lib/vrijeme';
import { DANA_ZA_NAKNADNO, XP, xpZaOporavak, xpZaTrening, xpZaTrup, type StavkaXp } from './lib/xp';
import { godinaZaZnacku, idZnackeGodine, trofej } from './lib/trofej';
import { ZNACKE } from './lib/znacke';
import { izracunajPregled, osvojeneZnacke, ucitajPodatke, type Podaci } from './stanje';
import type { Jedinica, Mjerenje, Oprema, Plan, PlanDan, PlanVjezba, Profil, Serija, Test, Trening, Vjezba } from './types';

const sad = () => new Date().toISOString();
const istiTjedan = (iso: string, d: Date) => kljucTjedna(new Date(iso)) === kljucTjedna(d);

/** Exercises that were merged into another one: old id → id that replaced it. */
const SPOJENE: Record<string, string> = { zgibovi_pomoc: 'zgibovi' };

/**
 * Points everything at the merged exercise: sets, workouts, the plan and the profile. Runs at start and after a
 * restore, and does nothing once nothing points at an old id.
 */
export async function popraviSpojeneVjezbe(): Promise<void> {
  const novi = (id: string) => SPOJENE[id] ?? id;
  const stara = (id: string) => id in SPOJENE;
  // A day may already have the new exercise; keep its first place only.
  const dan = (d: PlanDan): PlanDan => ({ ...d, vjezbe: d.vjezbe.map((x) => ({ ...x, vjezbaId: novi(x.vjezbaId) })).filter((x, i, sve) => sve.findIndex((y) => y.vjezbaId === x.vjezbaId) === i) });
  await db.transaction('rw', [db.serije, db.treninzi, db.plan, db.profil], async () => {
    for (const [staro, novo] of Object.entries(SPOJENE)) await db.serije.where('vjezbaId').equals(staro).modify({ vjezbaId: novo });
    await db.treninzi.filter((t) => t.vjezbe.some((x) => stara(x.vjezbaId))).modify((t) => { t.vjezbe = dan({ naziv: '', vjezbe: t.vjezbe }).vjezbe; });
    const plan = await db.plan.get('aktivni');
    if (plan && [...plan.dani, ...(plan.trup ? [plan.trup] : [])].some((d) => d.vjezbe.some((x) => stara(x.vjezbaId)))) {
      await db.plan.put({ ...plan, dani: plan.dani.map(dan), ...(plan.trup ? { trup: dan(plan.trup) } : {}) });
    }
    const p = await db.profil.get('ja');
    const popis = (ids?: string[]) => (ids ? [...new Set(ids.map(novi))] : ids);
    if (p && [...Object.entries(p.zamjene ?? {}).flat(), ...p.iskljuceneVjezbe, ...(p.skriveniSavjeti ?? [])].some(stara)) {
      const zamjene = Object.fromEntries(Object.entries(p.zamjene ?? {}).map(([k, v]) => [novi(k), novi(v)]).filter(([k, v]) => k !== v));
      await db.profil.put({ ...p, zamjene, iskljuceneVjezbe: popis(p.iskljuceneVjezbe)!, skriveniSavjeti: popis(p.skriveniSavjeti) });
    }
  });
}

export async function spremiProfilIPlan(profil: Profil, splitId?: string): Promise<void> {
  const vlastite = await db.vlastiteVjezbe.toArray();
  await db.transaction('rw', db.profil, db.plan, async () => {
    await db.profil.put({ ...profil, splitBrojiOd: sad() });
    await db.plan.put({ ...napraviPlan(profil, vlastite, splitId), pocetak: sad() });
  });
}

/** Days per week a plan asks for: a program says it, a split has one workout per day of it. */
const daniPlana = (plan: Plan) => PROGRAMI.find((p) => p.id === plan.programId)?.daniTjedno ?? plan.dani.length;

/** A new days-per-week target: only the weeks from now on count toward suggesting fewer days. */
const daniOd = (stari: Pick<Profil, 'daniTjedno'> | undefined, daniTjedno: number): Partial<Profil> =>
  stari?.daniTjedno === daniTjedno ? { daniTjedno } : { daniTjedno, splitBrojiOd: sad() };

/** Changes to the profile, with the old training days and goal kept for the days before today when either one changes. */
function uzRaspored(stari: Profil | undefined, promjene: Partial<Profil>): Partial<Profil> {
  if (!stari) return promjene;
  const dani = (d?: number[]) => (d?.length ? d : null);
  const prije = { dani: dani(stari.daniTreninga), tjedno: stari.daniTjedno };
  const poslije = { dani: 'daniTreninga' in promjene ? dani(promjene.daniTreninga) : prije.dani, tjedno: promjene.daniTjedno ?? prije.tjedno };
  if (JSON.stringify(prije) === JSON.stringify(poslije)) return promjene;
  const danas = danasKljuc();
  return { ...promjene, rasporedi: [...(stari.rasporedi ?? [{ od: '', ...prije }]).filter((r) => r.od !== danas), { od: danas, ...poslije }] };
}

/**
 * Starts a program from the library as the plan: its exercises fitted to this user's equipment and joints.
 * Phases already set stay, and the program's weeks count from today.
 */
export async function zapocniProgram(programId: string): Promise<void> {
  const program = PROGRAMI.find((p) => p.id === programId);
  if (!program) return;
  await db.transaction('rw', db.profil, db.plan, db.vlastiteVjezbe, async () => {
    const profil = await db.profil.get('ja');
    if (!profil) return;
    const stari = await db.plan.get('aktivni');
    const plan = planIzPrograma(program, profil, await db.vlastiteVjezbe.toArray());
    await db.plan.put(plan.faze || !stari?.faze ? plan : { ...plan, faze: stari.faze });
    await db.profil.update('ja', uzRaspored(profil, daniOd(profil, program.daniTjedno)));
  });
}

/** The unit one exercise is typed and shown in, when it isn't the app's: a machine marked in pounds, say. */
export async function postaviJedinicuVjezbe(vjezbaId: string, jedinica: Jedinica): Promise<void> {
  await db.profil.where('id').equals('ja').modify((p) => {
    const sve = { ...(p.jedinicaVjezbi ?? {}) };
    if (jedinica === (p.jedinica ?? 'kg')) delete sve[vjezbaId];
    else sve[vjezbaId] = jedinica;
    p.jedinicaVjezbi = Object.keys(sve).length ? sve : undefined;
  });
}

/** The 1RM a user enters for an exercise, for percentage-based work; empty clears it. */
export async function postaviMaks(vjezbaId: string, kg: number | undefined): Promise<void> {
  await db.transaction('rw', db.profil, async () => {
    const maks = { ...(await db.profil.get('ja'))?.maksimumi };
    if (kg && kg > 0) maks[vjezbaId] = kg;
    else delete maks[vjezbaId];
    await db.profil.update('ja', { maksimumi: maks });
  });
}

/** A note that follows an exercise into every workout; empty removes it. */
export async function spremiBiljesku(vjezbaId: string, tekst: string): Promise<void> {
  await db.transaction('rw', db.profil, async () => {
    const biljeske = { ...(await db.profil.get('ja'))?.biljeske };
    if (tekst.trim()) biljeske[vjezbaId] = tekst.trim().slice(0, 200);
    else delete biljeske[vjezbaId];
    await db.profil.update('ja', { biljeske });
  });
}

/**
 * Saves a plan edited by hand. Swaps go into the profile too, so they survive when the plan is built again;
 * the week's goal follows the number of days.
 */
export async function spremiPlan(plan: Plan, zamjene: Record<string, string>, daniTreninga?: number[]): Promise<void> {
  await db.transaction('rw', db.profil, db.plan, async () => {
    const profil = await db.profil.get('ja');
    await db.profil.update('ja', uzRaspored(profil, { zamjene, ...daniOd(profil, daniPlana(plan)), ...(daniTreninga ? { daniTreninga } : {}) }));
    await db.plan.put({ ...plan, uredjen: true, pocetak: plan.pocetak ?? sad() });
  });
}

/**
 * Makes a plan someone brought from elsewhere the plan: the exercises the app doesn't know become their own,
 * phases already set stay, and its weeks count from today. From the first questions the profile comes along,
 * saved in the same step so the app never opens with a profile and no plan.
 */
export async function uveziPlan(plan: Plan, nove: Vjezba[], noviProfil?: Profil): Promise<void> {
  await db.transaction('rw', db.profil, db.plan, db.vlastiteVjezbe, async () => {
    const postojece = new Set((await db.vlastiteVjezbe.toArray()).map((v) => v.id));
    await db.vlastiteVjezbe.bulkPut(nove.filter((v) => !postojece.has(v.id)).map((v) => ({ ...v, vlastita: true })));
    const stari = await db.plan.get('aktivni');
    if (noviProfil) await db.profil.put({ ...noviProfil, daniTjedno: plan.dani.length, splitBrojiOd: sad() });
    await db.plan.put({ ...plan, uredjen: true, pocetak: sad(), ...(stari?.faze ? { faze: stari.faze } : {}) });
    const profil = await db.profil.get('ja');
    if (!noviProfil) await db.profil.update('ja', uzRaspored(profil, daniOd(profil, plan.dani.length)));
  });
}

/** Changes the profile; with noviPlan the plan is built again, keeping the current split unless another is given. */
export async function azurirajProfil(promjene: Partial<Profil>, noviPlan = false, splitId?: string): Promise<void> {
  await db.transaction('rw', db.profil, db.plan, db.vlastiteVjezbe, async () => {
    const stari = await db.profil.get('ja');
    if (!stari) return;
    const profil = { ...stari, ...uzRaspored(stari, { ...promjene, ...(promjene.daniTjedno !== undefined ? daniOd(stari, promjene.daniTjedno) : {}) }) };
    await db.profil.put(profil);
    if (noviPlan) {
      // Phases and the start date belong to the plan, not to the exercises, so a rebuild keeps them.
      const stari = await db.plan.get('aktivni');
      const vlastite = await db.vlastiteVjezbe.toArray();
      const program = !splitId && stari?.programId ? PROGRAMI.find((p) => p.id === stari.programId) : undefined;
      const novi = program ? planIzPrograma(program, profil, vlastite) : napraviPlan(profil, vlastite, splitId ?? stari?.splitId);
      await db.plan.put({ ...novi, pocetak: stari?.pocetak ?? sad(), ...(stari?.faze ? { faze: stari.faze } : {}) });
    }
  });
}

/** Stops showing the joint tip for one exercise. Settings can bring them all back. */
export async function sakrijSavjet(vjezbaId: string): Promise<void> {
  await db.transaction('rw', db.profil, async () => {
    const skriveni = (await db.profil.get('ja'))?.skriveniSavjeti ?? [];
    if (!skriveni.includes(vjezbaId)) await db.profil.update('ja', { skriveniSavjeti: [...skriveni, vjezbaId] });
  });
}

/**
 * Swaps an exercise in the plan for good, on every day it appears. The swap is stored under the original exercise,
 * so it survives a new plan, and choosing the original again undoes it.
 */
export async function zamijeniUPlanu(trenutna: string, nova: string): Promise<void> {
  const zamjene = { ...(await db.profil.get('ja'))?.zamjene };
  const izvorna = Object.keys(zamjene).find((k) => zamjene[k] === trenutna) ?? trenutna;
  if (nova === izvorna) delete zamjene[izvorna];
  else zamjene[izvorna] = nova;
  await azurirajProfil({ zamjene }, true);
}

/**
 * Opens a workout, or returns the one already open, so a double tap never makes two.
 * A plan day can be done at the second place (same day, that place's equipment); 'trup' is the core session at home.
 */
/**
 * A rest day with an activity of your own: a walk on the treadmill, a run, a bike ride or anything from the library.
 * Timed activities ask for 20 to 60 minutes, holds 30 to 60 seconds, anything else 3 sets of 8 to 12.
 */
/** A free workout from a ready day (a program's day), without touching the plan: its exercises, warm-up first. */
export async function zapocniGotovTrening(naziv: string, vjezbe: PlanVjezba[]): Promise<number> {
  return db.transaction('rw', db.treninzi, async () => {
    const otvoren = await db.treninzi.filter((t) => !t.zavrseno).first();
    if (otvoren) return otvoren.id!;
    return (await db.treninzi.add({ datum: sad(), danNaziv: naziv, izPlana: false, vjezbe, zagrijavanje: false, zglobovi: false, istezanje: false })) as number;
  });
}

export async function zapocniOporavak(vjezbaId: string): Promise<number> {
  return db.transaction('rw', [db.treninzi, db.vlastiteVjezbe], async () => {
    const otvoren = await db.treninzi.filter((t) => !t.zavrseno).first();
    if (otvoren) return otvoren.id!;
    const v = VJEZBE.find((x) => x.id === vjezbaId) ?? (await db.vlastiteVjezbe.toArray()).find((x) => x.id === vjezbaId);
    const kardio = !!v && v.tip === 'vrijeme' && misicVjezbe(v) === 'kardio';
    const [serije, repMin, repMax] = kardio ? [1, 20 * 60, 60 * 60] : v?.tip === 'vrijeme' ? [2, 30, 60] : [3, 8, 12];
    return (await db.treninzi.add({
      datum: sad(), danNaziv: v?.naziv ?? 'Recovery', izPlana: false, vrsta: 'oporavak', vjezbe: [{ vjezbaId, serije, repMin, repMax }],
      zagrijavanje: true, zglobovi: true, istezanje: false
    })) as number;
  });
}

export async function zapocniTrening(danIndex: number | 'trup' | Oporavak | null, mjesto?: Oprema): Promise<number> {
  return db.transaction('rw', [db.treninzi, db.plan, db.profil, db.vlastiteVjezbe], async () => {
    const otvoren = await db.treninzi.filter((t) => !t.zavrseno).first();
    if (otvoren) return otvoren.id!;
    const [plan, profil] = await Promise.all([db.plan.get('aktivni'), db.profil.get('ja')]);
    const drugdje = profil && mjesto && mjesto !== profil.oprema ? mjesto : undefined;
    if (danIndex === 'mobilnost' || danIndex === 'setnja') {
      // A rest day: mobility or a walk. No warm-up steps, no plan day, small XP.
      const dan = oporavakZa(danIndex, profil?.problemi ?? []);
      return (await db.treninzi.add({
        datum: sad(), danNaziv: dan.naziv, izPlana: false, vrsta: 'oporavak', vjezbe: dan.vjezbe,
        zagrijavanje: true, zglobovi: true, istezanje: false
      })) as number;
    }
    const dan = danIndex === 'trup' ? plan?.trup
      : danIndex === null ? undefined
        : drugdje ? planZaMjesto(profil!, await db.vlastiteVjezbe.toArray(), plan?.splitId, drugdje).dani[danIndex]
          : plan?.dani[danIndex];
    const trup = danIndex === 'trup' && !!dan;
    // This week's version of each exercise: the wave's sets and the phase's deload.
    const gdje = plan ? mjestoUPlanu(plan, new Date(), profil ? odmorZa(profil, await db.treninzi.toArray()).tjedniOdmora : []) : null;
    return (await db.treninzi.add({
      datum: sad(),
      danNaziv: dan?.naziv ?? 'Free workout',
      izPlana: !!dan,
      ...(trup ? { vrsta: 'trup' as const, mjesto: profil?.drugoMjesto } : drugdje ? { mjesto: drugdje } : {}),
      vjezbe: dan ? dan.vjezbe.map((v) => vjezbaUTjednu(v, gdje?.tjedanCiklusa ?? 1, gdje?.faza ?? null)) : [],
      ...(dan && gdje && (gdje.faza || dan.vjezbe.some((v) => v.tjedni)) ? { tjedan: gdje.tjedan, ...(gdje.faza ? { faza: gdje.faza.naziv } : {}) } : {}),
      zagrijavanje: false,
      zglobovi: false,
      istezanje: false
    })) as number;
  });
}

export async function azurirajTrening(id: number, promjene: Partial<Trening>): Promise<void> {
  await db.treninzi.update(id, promjene);
}

export async function spremiSeriju(s: Omit<Serija, 'id' | 'datum'> & { id?: number }): Promise<number> {
  const { id, ...podaci } = s;
  if (id) {
    await db.serije.update(id, podaci);
    return id;
  }
  return (await db.serije.add({ ...podaci, datum: sad() })) as number;
}

/** Rates a saved set; reps in reserve and RPE also set the quick feel the progression reads. */
export async function ocijeniNaporom(id: number, napor: Napor | undefined): Promise<void> {
  await db.serije.update(id, napor ? poljaNapora(napor) : { ocjena: undefined, rir: undefined, rpe: undefined });
}

export async function obrisiSeriju(id: number): Promise<void> {
  await db.serije.delete(id);
}

/** Swap an exercise in the running workout, keeping its sets and reps. */
export async function zamijeniVjezbu(t: Trening, staraId: string, novaId: string): Promise<void> {
  const vjezbe = t.vjezbe.map((v) => (v.vjezbaId === staraId ? { ...v, vjezbaId: novaId } : v));
  await db.treninzi.update(t.id!, { vjezbe });
}

/**
 * More or fewer sets of one exercise, for this workout only (the plan stays as it is). Read and written in one go,
 * so quick taps all count; never fewer than the sets already done, never more than 12.
 */
export async function promijeniSerije(treningId: number, i: number, promjena: number, najmanje: number): Promise<void> {
  await db.transaction('rw', db.treninzi, async () => {
    const t = await db.treninzi.get(treningId);
    const v = t?.vjezbe[i];
    if (!t || !v) return;
    const serije = Math.min(12, Math.max(najmanje, 1, v.serije + promjena));
    if (serije !== v.serije) await db.treninzi.update(treningId, { vjezbe: t.vjezbe.map((x, j) => (j === i ? { ...x, serije } : x)) });
  });
}

export async function dodajVjezbuUTrening(t: Trening, vjezbaId: string, [repMin, repMax]: [number, number] = [8, 12], serije?: number): Promise<void> {
  await db.treninzi.update(t.id!, { vjezbe: [...t.vjezbe, { vjezbaId, serije: serije ?? 3, repMin, repMax }] });
}

/**
 * Finish: score XP and store it with the workout, so the summary survives a refresh.
 * Check and write happen in one transaction, so a double tap cannot score twice.
 */
export async function zavrsiTrening(id: number): Promise<void> {
  const zavrsen = await db.transaction('rw', db.tables, async () => {
    const p = await ucitajPodatke();
    const t = await db.treninzi.get(id);
    if (!p || !t || t.zavrseno) return false;
    await upisiXp(p, t, krajTreninga(p.serije.filter((s) => s.treningId === id)));
    return true;
  });
  if (zavrsen) await dodijeliZnacke(id);
}

/** Scores a workout that ended at `kraj` and stores its points. Points it already had must be gone from `p` and the database. */
async function upisiXp(p: Podaci, t: Trening, kraj: Date): Promise<void> {
  const stavke = stavkeXp(p, t, kraj);
  await db.treninzi.update(t.id!, { zavrseno: kraj.toISOString(), xp: stavke.reduce((a, s) => a + s.xp, 0) });
  await db.xp.bulkAdd(stavke.map((s) => ({ datum: kraj.toISOString(), tip: s.tip, xp: s.xp, treningId: t.id! })));
}

function stavkeXp(p: Podaci, t: Trening, kraj: Date): StavkaXp[] {
  const id = t.id!;
  const radne = p.serije.filter((s) => s.treningId === id && !s.zagrijavanje);
  const danas = kraj.toDateString();
  // The daily cap counts workout points only; measurements, tests and the weekly bonus sit outside it.
  const vecDanas = p.xp
    .filter((x) => x.treningId !== undefined && x.treningId !== id && x.tip !== 'tjedni_cilj' && new Date(x.datum).toDateString() === danas)
    .reduce((a, x) => a + x.xp, 0);
  // The weekly goal counts workouts that earned points, in the week this one started; the bonus comes once a week.
  const tjedan = new Date(t.datum);
  const uTjednu = p.treninzi.filter((x) => x.id !== id && !x.vrsta && (x.xp ?? 0) > 0 && istiTjedan(x.datum, tjedan)).length + 1;
  const bonusVecDan = p.xp.some((x) => x.tip === 'tjedni_cilj' && x.treningId !== id && istiTjedan(x.datum, tjedan));
  const imaTrup = radne.some((s) => p.vjezbe.get(s.vjezbaId)?.kategorija === 'trup');
  const vecDao = (vrsta: Trening['vrsta']) => p.treninzi.some((x) => x.id !== id && x.vrsta === vrsta && (x.xp ?? 0) > 0 && new Date(x.zavrseno!).toDateString() === danas);
  if (radne.length === 0) return [];
  // The core session earns the core points once a day and never counts as one of the week's workouts.
  if (t.vrsta === 'oporavak') return xpZaOporavak({ imaSerija: true, efektivneSerije: radTreninga(radne, [], p.vjezbe).efektivne, vecDanas, oporavakVecDanas: vecDao('oporavak') });
  if (t.vrsta === 'trup') return xpZaTrup({ imaTrup, vecDanas, trupVecDanas: vecDao('trup') });
  return xpZaTrening({
    izPlana: t.izPlana,
    efektivneSerije: radTreninga(p.serije.filter((s) => s.treningId === id), p.serije.filter((s) => s.treningId !== id && new Date(s.datum) < new Date(t.datum)), p.vjezbe).efektivne,
    trajanjeMin: (kraj.getTime() - new Date(t.datum).getTime()) / 60000,
    zagrijavanjeIZglobovi: t.zagrijavanje && t.zglobovi,
    imaTrup,
    brojRekorda: rekordiUTreningu(id, p.serije, p.vjezbe, prosjekKilaze(p.mjerenja)).length,
    vecDanas,
    ispunjavaTjedniCilj: !bonusVecDan && uTjednu >= p.profil.daniTjedno
  });
}

/** One set as the editor of a finished workout hands it over; with an id it's a set that was already there. */
export type SerijaUnos = Pick<Serija, 'id' | 'vjezbaId' | 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc' | 'ocjena' | 'rir' | 'rpe' | 'zagrijavanje' | 'drop'>;

/**
 * Corrects a finished workout: its sets become exactly the ones given. Its points are worked out again (only when it had
 * any, so history brought from another app stays without them), badges it earned that no longer hold are taken back, and
 * ranks, PRs and the league follow on their own, since they are always worked out from the sets.
 */
export async function ispraviTrening(id: number, unos: SerijaUnos[]): Promise<void> {
  const gotovo = await db.transaction('rw', db.tables, async () => {
    const t = await db.treninzi.get(id);
    if (!t?.zavrseno || !unos.some((s) => !s.zagrijavanje)) return false;
    const stare = await db.serije.where('treningId').equals(id).toArray();
    const ostaju = new Set(unos.map((s) => s.id));
    await db.serije.bulkDelete(stare.filter((s) => !ostaju.has(s.id)).map((s) => s.id!));
    // A set added now still belongs to that day: right after the last one that was logged.
    let kad = Math.max(new Date(t.datum).getTime(), ...stare.map((s) => new Date(s.datum).getTime()));
    const redni = new Map<string, number>();
    for (const s of stare) redni.set(s.vjezbaId, Math.max(redni.get(s.vjezbaId) ?? 0, s.redni));
    for (const { id: sid, ...s } of unos) {
      const stara = stare.find((x) => x.id === sid);
      if (stara) await db.serije.update(stara.id!, s);
      else {
        redni.set(s.vjezbaId, (redni.get(s.vjezbaId) ?? 0) + 1);
        await db.serije.add({ ...s, treningId: id, redni: redni.get(s.vjezbaId)!, datum: new Date((kad += 1000)).toISOString() });
      }
    }
    if (t.vjezbe.length) {
      const nove = [...new Set(unos.map((s) => s.vjezbaId))].filter((v) => !t.vjezbe.some((x) => x.vjezbaId === v));
      if (nove.length) await db.treninzi.update(id, { vjezbe: [...t.vjezbe, ...nove.map((v) => ({ vjezbaId: v, serije: unos.filter((s) => s.vjezbaId === v && !s.zagrijavanje).length, repMin: 8, repMax: 12 }))] });
    }
    if (await db.xp.where('treningId').equals(id).count()) {
      await db.xp.where('treningId').equals(id).delete();
      const p = await ucitajPodatke();
      await upisiXp(p!, (await db.treninzi.get(id))!, new Date(t.zavrseno));
    }
    return true;
  });
  if (!gotovo) return;
  const p = await ucitajPodatke();
  if (p) {
    const k = izracunajPregled(p).kontekstZnacki;
    // The year's badge too: its stars are counted again below, from the corrected sets.
    await db.znacke.filter((z) => z.treningId === id && (z.id.startsWith('godina_') || !!ZNACKE.find((x) => x.id === z.id && !x.osvojena(k)))).delete();
  }
  await dodijeliZnacke(id);
}

/**
 * A workout nobody logged at the time. It lands on its own day, so ranks, the streak and the league read it like any
 * other. XP only within a week: after that it's history, not something to climb the league with.
 */
export async function upisiProsliTrening(u: { pocetak: Date; minuta: number; danNaziv: string; vjezbe: PlanVjezba[]; izPlana: boolean; zagrijan: boolean; serije: SerijaUnos[] }): Promise<number | null> {
  const radne = u.serije.filter((s) => !s.zagrijavanje);
  const kraj = new Date(u.pocetak.getTime() + u.minuta * 60_000);
  if (radne.length === 0 || kraj.getTime() > Date.now() + 60_000) return null;
  const id = await db.transaction('rw', db.tables, async () => {
    const izPlana = new Set(u.vjezbe.map((v) => v.vjezbaId));
    const dodane = [...new Set(radne.map((s) => s.vjezbaId))].filter((v) => !izPlana.has(v));
    const novi = (await db.treninzi.add({
      datum: u.pocetak.toISOString(), zavrseno: kraj.toISOString(), danNaziv: u.danNaziv, izPlana: u.izPlana, naknadno: true,
      vjezbe: [...u.vjezbe, ...dodane.map((v) => ({ vjezbaId: v, serije: radne.filter((s) => s.vjezbaId === v).length, repMin: 8, repMax: 12 }))],
      zagrijavanje: u.zagrijan, zglobovi: u.zagrijan, istezanje: false, xp: 0
    })) as number;
    // Spread over the workout, in order, so every set has a time of its own inside it.
    const korak = (u.minuta * 60_000) / (u.serije.length + 1);
    const redni = new Map<string, number>();
    await db.serije.bulkAdd(u.serije.map(({ id: _id, ...s }, i) => {
      redni.set(s.vjezbaId, (redni.get(s.vjezbaId) ?? 0) + 1);
      return { ...s, treningId: novi, redni: redni.get(s.vjezbaId)!, datum: new Date(u.pocetak.getTime() + korak * (i + 1)).toISOString() };
    }));
    if (Date.now() - kraj.getTime() <= DANA_ZA_NAKNADNO * 864e5) await upisiXp((await ucitajPodatke())!, (await db.treninzi.get(novi))!, kraj);
    return novi;
  });
  await dodijeliZnacke(id);
  return id;
}

/** Award every badge the data has earned and that is not stored yet. */
async function dodijeliZnacke(treningId?: number): Promise<void> {
  const p = await ucitajPodatke();
  if (!p) return;
  const imaju = new Set(p.znacke.map((z) => z.id));
  const datum = sad();
  const pr = izracunajPregled(p);
  const nove = osvojeneZnacke(pr.kontekstZnacki).filter((id) => !imaju.has(id));
  // The year's trophy becomes a badge for good once that year of training is over.
  const godina = godinaZaZnacku(pr.staz, p.profil.stazPrijeMjeseci, imaju);
  if (godina) nove.push(idZnackeGodine(godina, trofej(Math.min(3, godina) as 1 | 2 | 3, pr.kontekstZnacki.najbolje, pr.kilaza, p.profil.spol).zvjezdice));
  await db.znacke.bulkPut(nove.map((id) => ({ id, datum, treningId })));
}

/** Removes a workout (finished or still open) with its sets, points and the badges it earned. Badges still deserved come back. */
export async function obrisiTrening(id: number): Promise<void> {
  await db.transaction('rw', db.treninzi, db.serije, db.xp, db.znacke, async () => {
    await db.serije.where('treningId').equals(id).delete();
    await db.xp.where('treningId').equals(id).delete();
    await db.znacke.filter((z) => z.treningId === id).delete();
    await db.treninzi.delete(id);
  });
  await dodijeliZnacke();
}

/**
 * Measurements and tests earn points once a week. The points stay only while that week still has such an entry,
 * so typing one in twice earns nothing extra and deleting a typo never leaves points behind.
 */
async function tjedniBodovi(tip: 'mjerenje' | 'test', datum: string): Promise<void> {
  const uTjednu = (x: { datum: string }) => istiTjedan(x.datum, new Date(datum));
  const ima = tip === 'mjerenje' ? await db.mjerenja.filter(uTjednu).count() : await db.testovi.filter(uTjednu).count();
  const bodovi = db.xp.filter((x) => x.tip === tip && uTjednu(x));
  const imaBodove = (await bodovi.count()) > 0;
  if (ima && !imaBodove) await db.xp.add({ datum, tip, xp: XP[tip] });
  if (!ima && imaBodove) await bodovi.delete();
}

export async function dodajMjerenje(m: Omit<Mjerenje, 'id'>): Promise<void> {
  await db.transaction('rw', db.mjerenja, db.testovi, db.xp, async () => {
    await db.mjerenja.add(m);
    await tjedniBodovi('mjerenje', m.datum);
  });
  await dodijeliZnacke();
}

export async function obrisiMjerenje(m: Mjerenje): Promise<void> {
  await db.transaction('rw', db.mjerenja, db.testovi, db.xp, async () => {
    await db.mjerenja.delete(m.id!);
    await tjedniBodovi('mjerenje', m.datum);
  });
  // A typo (45 kg instead of 85) can hand out badges like a double bodyweight deadlift; deleting it takes back the
  // ones that came the moment it was saved and aren't true without it. Every other badge stays.
  const doTrenutka = new Date(new Date(m.datum).getTime() + 60_000).toISOString();
  const p = await ucitajPodatke();
  if (!p) return;
  const k = izracunajPregled(p).kontekstZnacki;
  await db.znacke.filter((z) => z.treningId === undefined && z.datum >= m.datum && z.datum <= doTrenutka && !!ZNACKE.find((x) => x.id === z.id && !x.osvojena(k))).delete();
}

export async function dodajTest(t: Omit<Test, 'id'>): Promise<void> {
  await db.transaction('rw', db.mjerenja, db.testovi, db.xp, async () => {
    await db.testovi.add(t);
    await tjedniBodovi('test', t.datum);
  });
  await dodijeliZnacke();
}

/** Test badges only follow the best result, so deleting a mistyped test also takes back a badge it gave. */
const ZNACKE_TESTOVA = ['5km_25', '5km_20', 'milja_6', 'sklekovi_50'];

export async function obrisiTest(t: Test): Promise<void> {
  await db.transaction('rw', db.mjerenja, db.testovi, db.xp, async () => {
    await db.testovi.delete(t.id!);
    await tjedniBodovi('test', t.datum);
  });
  const p = await ucitajPodatke();
  if (!p) return;
  const k = izracunajPregled(p).kontekstZnacki;
  await db.znacke.bulkDelete(ZNACKE.filter((z) => ZNACKE_TESTOVA.includes(z.id) && !z.osvojena(k)).map((z) => z.id));
}

export async function spremiVlastituVjezbu(v: Vjezba): Promise<void> {
  await db.vlastiteVjezbe.put({ ...v, vlastita: true });
}

/** Only exercises that no set or open workout uses can go, so nothing ever points at a missing exercise. */
export async function obrisiVlastituVjezbu(id: string): Promise<boolean> {
  const obrisana = await db.transaction('rw', db.serije, db.treninzi, db.vlastiteVjezbe, async () => {
    const uSerijama = await db.serije.where('vjezbaId').equals(id).count();
    const uTreningu = await db.treninzi.filter((t) => !t.zavrseno && t.vjezbe.some((v) => v.vjezbaId === id)).count();
    if (uSerijama || uTreningu) return false;
    await db.vlastiteVjezbe.delete(id);
    return true;
  });
  // A plan swap to this exercise goes back to the original.
  const zamjene = (await db.profil.get('ja'))?.zamjene ?? {};
  if (obrisana && Object.values(zamjene).includes(id)) {
    await azurirajProfil({ zamjene: Object.fromEntries(Object.entries(zamjene).filter(([, v]) => v !== id)) }, true);
  }
  return obrisana;
}

/** Everything on this device as one backup. Read in one transaction, so a set saved meanwhile is in or out whole. */
export async function sadrzajKopije(): Promise<Kopija> {
  const podaci = await db.transaction('r', db.tables, async () =>
    Object.fromEntries(await Promise.all(TABLICE.map(async (t) => [t, await db.table(t).toArray()]))) as Kopija['podaci']);
  return { aplikacija: 'rangiraj', verzija: VERZIJA_KOPIJE, napravljena: sad(), podaci };
}

/** Everything on this device in one file. */
export async function napraviKopiju(): Promise<Blob> {
  const kopija = await sadrzajKopije();
  // The profile inside the file already knows about this backup, so a phone restored from it doesn't ask for one.
  kopija.podaci.profil = (kopija.podaci.profil as Profil[]).map((p) => ({ ...p, zadnjaKopija: kopija.napravljena }));
  return new Blob([JSON.stringify(kopija)], { type: 'application/json' });
}

/** Remembers when the user last saved a backup, for the reminder on Today. */
export async function oznaciKopiju(): Promise<void> {
  await db.profil.update('ja', { zadnjaKopija: sad() });
}

/** Replaces everything on this device with a backup that procitajKopiju already checked. */
export async function vratiKopiju(k: Kopija): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABLICE) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(k.podaci[t]);
    }
  });
  await popraviSpojeneVjezbe();
  // Workout ids may repeat with different workouts, so forget which rank-ups were already shown.
  sessionStorage.clear();
}

/** Bring in a Hevy or Strong history. Unknown exercises become custom ones (they never count for rank). */
export async function uvezi(r: RezultatUvoza): Promise<{ treninga: number; serija: number; preskoceno: number; nepoznate: string[] }> {
  const nepoznate = new Map<string, Vjezba>();
  let treninga = 0;
  let serija = 0;
  await db.transaction('rw', db.treninzi, db.serije, db.vlastiteVjezbe, async () => {
    // Checked inside the transaction, so the same file imported twice (or a double tap) never doubles the history.
    const vecPostoji = new Set((await db.treninzi.toArray()).map((t) => t.datum));
    for (const t of r.treninzi) {
      const datum = t.datum.toISOString();
      if (vecPostoji.has(datum)) continue;
      vecPostoji.add(datum);
      treninga++;
      const id = (await db.treninzi.add({
        datum, zavrseno: new Date(t.datum.getTime() + t.trajanjeMin * 60000).toISOString(), danNaziv: t.naziv, izPlana: false,
        vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, xp: 0
      })) as number;
      const redni = new Map<string, number>();
      const serije: Serija[] = [];
      for (const s of t.serije) {
        let vjezbaId = prepoznajVjezbu(s.vjezba);
        if (!vjezbaId) {
          vjezbaId = idVlastite(s.vjezba);
          if (!nepoznate.has(vjezbaId)) {
            const sveSerije = r.treninzi.flatMap((x) => x.serije).filter((x) => x.vjezba === s.vjezba);
            nepoznate.set(vjezbaId, { id: vjezbaId, naziv: s.vjezba, kategorija: 'ostalo', tip: tipIzSerija(sveSerije), oprema: 'bez', opterecuje: [], standard: null, faktor: 1, vlastita: true });
          }
        }
        const n = (redni.get(vjezbaId) ?? 0) + 1;
        redni.set(vjezbaId, n);
        serije.push({ treningId: id, vjezbaId, redni: n, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, datum });
      }
      await db.serije.bulkAdd(serije);
      serija += serije.length;
      await db.treninzi.update(id, { vjezbe: [...redni].map(([vjezbaId, n]) => ({ vjezbaId, serije: n, repMin: 8, repMax: 12 })) });
    }
    const postojece = new Set((await db.vlastiteVjezbe.toArray()).map((v) => v.id));
    await db.vlastiteVjezbe.bulkPut([...nepoznate.values()].filter((v) => !postojece.has(v.id)));
  });
  await dodijeliZnacke();
  return { treninga, serija, preskoceno: r.treninzi.length - treninga, nepoznate: [...nepoznate.values()].map((v) => v.naziv) };
}

export async function obrisiSve(): Promise<void> {
  await db.delete();
  await db.open();
  // Workout ids start from 1 again, so forget which rank-ups were already shown.
  sessionStorage.clear();
}

/** Turns down the suggestion to train fewer days: it can come back only after three more weeks like that. */
export async function odbijManjiSplit(): Promise<void> {
  await db.profil.update('ja', { splitBrojiOd: sad() });
}
