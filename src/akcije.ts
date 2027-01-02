import { bezBiljezenja, db, zadrziOznake, type Pohrana } from './db';
import { rekordiUTreningu } from './lib/analiza';
import { misicVjezbe, VJEZBE } from './data/vjezbe';
import { prosjekKilaze } from './lib/tijelo';
import { idVlastite, prepoznajPoSerijama, tipIzSerija, type RezultatUvoza, type UvezenaSerija } from './lib/csv';
import { TABLICE, VERZIJA_KOPIJE, type Kopija } from './lib/kopija';
import { mjestoUPlanu, vjezbaUTjednu } from './lib/faze';
import { dodajOznake, OZNACENE, uidSerije, uidTreninga, type OznacenaTablica } from './lib/oznake';
import { procitajObavijesti, zapisiObavijesti } from './lib/obavijesti';
import { oznaciPromjenu } from './lib/racun';
import { isto, istiXp, procitajStranu, spoji } from './lib/spajanje';
import { pauze } from './lib/odmor';
import { danZaMjesto, napraviPlan, vratiPlanUUpotrebu, zamijeniUDanima } from './lib/plan';
import { oporavakZa, type Oporavak } from './lib/raspored';
import { posteniBodovi, radTreninga, radZa } from './lib/rad';
import { ocistiTekst, odrezi } from './lib/tekst';
import { krajTreninga, najkasnijiPocetak, pocetakTreninga, trajaleZajedno } from './lib/tijek';
import { napravljeno } from './lib/tok';
import { istiPlan } from './lib/baza';
import { daniPlana, planIzPrograma, PROGRAMI } from './lib/programi';
import { obrisiSliku, obrisiSveSlike, pocistiSlike } from './lib/slike';
import { danasKljuc, dodajDane, kljucTjedna, pocetakTjedna } from './lib/vrijeme';
import { DANA_ZA_NAKNADNO, XP, xpOporavkaPoRadu, xpPoRadu, xpTrupaPoRadu, xpZaOporavak, xpZaTrening, xpZaTrup, type StavkaXp } from './lib/xp';
import { godinaZaZnacku, idZnackeGodine, trofej } from './lib/trofej';
import { ZNACKE, ZNACKE_DIZANJA } from './lib/znacke';
import { izracunajPregled, osvojeneZnacke, praviTreninzi, ucitajPodatke, type Podaci } from './stanje';
import type { Jedinica, Mjerenje, Oprema, OsvojenaZnacka, Plan, PlanDan, PlanVjezba, Profil, Serija, StariPlan, Test, Trening, Vjezba } from './types';
import { prevedi } from './lib/jezik';

const sad = () => new Date().toISOString();
const istiTjedan = (iso: string, d: Date) => kljucTjedna(new Date(iso)) === kljucTjedna(d);

/**
 * Leaves a trace of what is being deleted, so another phone on the same account deletes it too. In the same transaction
 * as the deletion. A workout's trace covers its sets and points.
 */
async function zabiljeziBrisanje(tablica: OznacenaTablica | 'vlastiteVjezbe' | 'znacke', redci: { id?: number | string; uid?: string }[]): Promise<void> {
  const oznacena = (OZNACENE as string[]).includes(tablica);
  if (oznacena) dodajOznake(tablica as OznacenaTablica, redci as { id?: number; uid?: string }[]);
  await db.obrisano.bulkPut(redci.map((r) => ({ kljuc: `${tablica}|${oznacena ? r.uid : r.id}`, kad: Date.now() })));
}

/** Takes badges back. */
async function skiniZnacke(koje: (z: OsvojenaZnacka) => boolean): Promise<void> {
  await db.transaction('rw', db.znacke, db.obrisano, async () => {
    const z = (await db.znacke.toArray()).filter(koje);
    await zabiljeziBrisanje('znacke', z);
    await db.znacke.bulkDelete(z.map((x) => x.id));
  });
}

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
  await db.transaction('rw', [db.serije, db.treninzi, db.plan, db.profil, db.vlastiteVjezbe], async () => {
    // Every phone does this by itself, so it is not a change to win over what the user did elsewhere.
    bezBiljezenja();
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
    // Neck is no longer a muscle in the app: an own exercise for it belongs to the traps.
    await db.vlastiteVjezbe.filter((v) => (v.misic as string) === 'vrat').modify({ misic: 'trapez' });
    // A note or name once cut in the middle of an emoji: the cloud refused every backup with it.
    for (const t of ['profil', 'plan', 'vlastiteVjezbe', 'treninzi']) {
      const redci = await db.table(t).toArray();
      await db.table(t).bulkPut(redci.map(ocistiTekst).filter((r, i) => r !== redci[i]));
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

/** How many replaced plans are kept. */
const STARIH_PLANOVA = 5;

/** The replaced plans with this one on top, with the weekdays it had; the new plan is never among them. */
const uzStare = (profil: Profil, stari: Plan | undefined, novi: Plan): StariPlan[] =>
  [...(stari && !istiPlan(stari, novi) ? [{ ...stari, doKad: sad(), daniTreninga: profil.daniTreninga }] : []), ...(profil.stariPlanovi ?? []).filter((x) => !istiPlan(x, novi))].slice(0, STARIH_PLANOVA);

/**
 * Makes another plan the plan, on the given weekdays. The one it replaces is kept with its changes and its week, so going
 * back is one tap. Phases someone set go on, with their week, in a new plan that has none of its own; an earlier plan comes back as it was,
 * only without what was excluded or deleted since. During the first questions there is nothing worth keeping yet.
 */
export async function postaviPlan(novi: Plan | StariPlan, daniTreninga?: number[], prvi = false): Promise<void> {
  await db.transaction('rw', db.profil, db.plan, db.vlastiteVjezbe, async () => {
    const [profil, stari, vlastite] = await Promise.all([db.profil.get('ja'), db.plan.get('aktivni'), db.vlastiteVjezbe.toArray()]);
    if (!profil) return;
    const { doKad, daniTreninga: _dani, ...cisti } = novi as StariPlan;
    const plan = doKad ? vratiPlanUUpotrebu(cisti, profil, vlastite) : cisti.faze || !stari?.faze ? cisti
      : { ...cisti, faze: stari.faze, ...(cisti.dani.some((d) => d.vjezbe.some((v) => v.tjedni)) ? {} : { pocetak: stari.pocetak }) };
    await db.plan.put({ ...plan, id: 'aktivni' });
    await db.profil.update('ja', uzRaspored(profil, {
      ...(prvi ? {} : { stariPlanovi: uzStare(profil, stari, plan) }), umjestoDanas: undefined, ...(daniTreninga ? { daniTreninga } : {}), ...daniOd(profil, daniPlana(plan))
    }));
  });
}

/** Takes the last change of the whole plan back: the plan before it, its weekdays, and the kept ones as they were. */
export async function ponistiPlan(prije: { plan: Plan; profil: Pick<Profil, 'daniTreninga' | 'daniTjedno' | 'stariPlanovi'> }): Promise<void> {
  await db.transaction('rw', db.profil, db.plan, async () => {
    const profil = await db.profil.get('ja');
    if (!profil) return;
    await db.plan.put(prije.plan);
    await db.profil.update('ja', uzRaspored(profil, { stariPlanovi: prije.profil.stariPlanovi, daniTreninga: prije.profil.daniTreninga, ...daniOd(profil, prije.profil.daniTjedno) }));
  });
}

/** One day of the plan becomes another workout, from now on. Says what stood there, to undo it. */
export async function zamijeniDanPlana(i: number, dan: PlanDan): Promise<PlanDan | undefined> {
  return db.transaction('rw', db.plan, async () => {
    const plan = await db.plan.get('aktivni');
    if (!plan?.dani[i]) return undefined;
    await db.plan.put({ ...plan, uredjen: true, dani: plan.dani.map((d, j) => (j === i ? dan : d)) });
    return plan.dani[i];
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
    if (tekst.trim()) biljeske[vjezbaId] = odrezi(tekst.trim(), 200);
    else delete biljeske[vjezbaId];
    await db.profil.update('ja', { biljeske });
  });
}

/**
 * Saves a plan edited by hand. Swaps go into the profile too, so they survive when the plan is built again;
 * the week's goal follows the number of days. A day left without exercises goes, with the weekday it had: a workout
 * of nothing never counts as done, so the plan would stop at it.
 */
export async function spremiPlan(plan: Plan, zamjene: Record<string, string>, daniTreninga?: number[]): Promise<void> {
  const pun = (_: unknown, i: number) => plan.dani[i].vjezbe.length > 0;
  const novi = { ...plan, dani: plan.dani.filter(pun) };
  await db.transaction('rw', db.profil, db.plan, async () => {
    const profil = await db.profil.get('ja');
    const stari = daniTreninga ?? profil?.daniTreninga;
    const raspored = novi.dani.length < plan.dani.length && stari?.length === plan.dani.length ? stari.filter(pun) : daniTreninga;
    await db.profil.update('ja', uzRaspored(profil, { zamjene, ...daniOd(profil, daniPlana(novi)), ...(raspored ? { daniTreninga: raspored } : {}) }));
    await db.plan.put({ ...novi, uredjen: true, pocetak: plan.pocetak ?? sad() });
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
    if (!noviProfil && profil) await db.profil.update('ja', uzRaspored(profil, { stariPlanovi: uzStare(profil, stari, plan), umjestoDanas: undefined, ...daniOd(profil, plan.dani.length) }));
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
  await promijeniVjezbeUPlanu({ zamjene }, trenutna, () => nova);
}

/** Leaves an exercise out for good: gone from the plan, with a swap from the same group in its place where there is one. */
export async function iskljuciVjezbu(id: string): Promise<void> {
  const iskljuceneVjezbe = [...new Set([...((await db.profil.get('ja'))?.iskljuceneVjezbe ?? []), id])];
  await promijeniVjezbeUPlanu({ iskljuceneVjezbe }, id, null);
}

/** Allows an excluded exercise again. A plan made or edited by hand stays as it is; the exercise can be picked for it. */
export async function vratiVjezbu(id: string): Promise<void> {
  const uredjen = !!(await db.plan.get('aktivni'))?.uredjen;
  await azurirajProfil({ iskljuceneVjezbe: ((await db.profil.get('ja'))?.iskljuceneVjezbe ?? []).filter((x) => x !== id) }, !uredjen);
}

/**
 * A profile change that takes one exercise out of the plan. The app's own plan is simply built again; one made, imported
 * or edited by hand changes in that one exercise only, never from scratch.
 */
async function promijeniVjezbeUPlanu(promjene: Partial<Profil>, stara: string, nova: (() => string) | null): Promise<void> {
  if (!(await db.plan.get('aktivni'))?.uredjen) return azurirajProfil(promjene, true);
  await db.transaction('rw', db.profil, db.plan, db.vlastiteVjezbe, async () => {
    await azurirajProfil(promjene);
    const [plan, profil, vlastite] = await Promise.all([db.plan.get('aktivni'), db.profil.get('ja'), db.vlastiteVjezbe.toArray()]);
    if (plan && profil) await db.plan.put(zamijeniUDanima(plan, profil, vlastite, stara, nova?.()));
  });
}

/** A free workout from a ready day (a program's day), without touching the plan: its exercises, warm-up first. */
export async function zapocniGotovTrening(naziv: string, vjezbe: PlanVjezba[], mjesto?: Oprema): Promise<number> {
  return db.transaction('rw', [db.treninzi, db.profil], async () => {
    const otvoren = await db.treninzi.filter((t) => !t.zavrseno).first();
    if (otvoren) return otvoren.id!;
    await db.profil.update('ja', { umjestoDanas: undefined });
    return (await db.treninzi.add({
      datum: sad(), danNaziv: naziv, izPlana: false, ...(mjesto ? { mjesto } : {}), vjezbe, zagrijavanje: false, zglobovi: false, istezanje: false
    })) as number;
  });
}

/**
 * A rest day with an activity of your own: a walk on the treadmill, a run, a bike ride or anything from the library.
 * Timed activities ask for 20 to 60 minutes, holds 30 to 60 seconds, anything else 3 sets of 8 to 12.
 */
export async function zapocniOporavak(vjezbaId: string): Promise<number> {
  return db.transaction('rw', [db.treninzi, db.vlastiteVjezbe], async () => {
    const otvoren = await db.treninzi.filter((t) => !t.zavrseno).first();
    if (otvoren) return otvoren.id!;
    const v = VJEZBE.find((x) => x.id === vjezbaId) ?? (await db.vlastiteVjezbe.toArray()).find((x) => x.id === vjezbaId);
    const kardio = !!v && v.tip === 'vrijeme' && misicVjezbe(v) === 'kardio';
    const [serije, repMin, repMax] = kardio ? [1, 20 * 60, 60 * 60] : v?.tip === 'vrijeme' ? [2, 30, 60] : [3, 8, 12];
    return (await db.treninzi.add({
      datum: sad(), danNaziv: v?.naziv ?? prevedi('Recovery'), izPlana: false, vrsta: 'oporavak', vjezbe: [{ vjezbaId, serije, repMin, repMax }],
      zagrijavanje: true, zglobovi: true, istezanje: false
    })) as number;
  });
}

/**
 * Opens a workout, or returns the one already open, so a double tap never makes two.
 * A plan day can be done at the second place (same day, that place's equipment); 'trup' is the core session at home.
 */
export async function zapocniTrening(danIndex: number | 'trup' | Oporavak | null, mjesto?: Oprema): Promise<number> {
  return db.transaction('rw', [db.treninzi, db.serije, db.plan, db.profil, db.vlastiteVjezbe], async () => {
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
        : drugdje && plan ? danZaMjesto(plan, danIndex, profil!, await db.vlastiteVjezbe.toArray(), drugdje)
          : plan?.dani[danIndex];
    const trup = danIndex === 'trup' && !!dan;
    // This week's version of each exercise: the wave's sets and the phase's deload.
    const gdje = plan ? mjestoUPlanu(plan, new Date(), profil ? pauze(profil, praviTreninzi({ treninzi: await db.treninzi.toArray(), serije: await db.serije.toArray() })) : []) : null;
    return (await db.treninzi.add({
      datum: sad(),
      danNaziv: dan?.naziv ?? prevedi('Free workout'),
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

export async function obrisiSeriju(id: number): Promise<void> {
  await db.transaction('rw', db.serije, db.obrisano, async () => {
    const s = await db.serije.get(id);
    if (!s) return;
    await zabiljeziBrisanje('serije', [s]);
    await db.serije.delete(id);
  });
}

/**
 * Swap exercise i in the running workout, keeping its sets and reps. Sets already done stay with the exercise they were
 * done on: it keeps its place with just those, and the new one takes the rest right after it. Returns where the new one is.
 */
export async function zamijeniVjezbu(treningId: number, i: number, staraId: string, novaId: string): Promise<number> {
  return db.transaction('rw', db.treninzi, db.serije, async () => {
    const vjezbe = (await db.treninzi.get(treningId))?.vjezbe ?? [];
    const stara = vjezbe[i];
    // A second tap on the same swap: it's already there.
    const vec = vjezbe.findIndex((v) => v.vjezbaId === novaId);
    if (vec >= 0) return vec;
    if (stara?.vjezbaId !== staraId) return i;
    const { radne, drop } = napravljeno(await db.serije.where('treningId').equals(treningId).toArray(), stara.vjezbaId);
    const { drugaSprava: _drugaSprava, ...isto } = stara, nova = { ...isto, vjezbaId: novaId };
    if (radne === 0 && drop === 0) {
      await db.treninzi.update(treningId, { vjezbe: vjezbe.map((v, j) => (j === i ? nova : v)) });
      return i;
    }
    const planirano = stara.planirano ?? stara.serije;
    const { dropset: _drop, dropova: _dropova, amrap: _amrap, ...bezZadnje } = stara;
    await db.treninzi.update(treningId, {
      vjezbe: [
        ...vjezbe.slice(0, i),
        { ...bezZadnje, serije: Math.max(1, radne), planirano, ...(drop ? { dropset: true } : {}), ...(stara.setovi ? { setovi: stara.setovi.slice(0, radne) } : {}) },
        { ...nova, serije: Math.max(1, stara.serije - radne), planirano, ...(stara.setovi ? { setovi: stara.setovi.slice(radne) } : {}) },
        ...vjezbe.slice(i + 1)
      ]
    });
    return i + 1;
  });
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
    if (serije !== v.serije) await db.treninzi.update(treningId, { vjezbe: t.vjezbe.map((x, j) => (j === i ? { ...x, serije, planirano: x.planirano ?? x.serije } : x)) });
  });
}

/** More or fewer drops after the last set of one exercise, for this workout only; none takes the drop set away. */
export async function promijeniDropove(treningId: number, i: number, dropova: number): Promise<void> {
  await db.transaction('rw', db.treninzi, async () => {
    const vjezbe = (await db.treninzi.get(treningId))?.vjezbe;
    if (!vjezbe?.[i]) return;
    const n = Math.min(4, Math.max(0, dropova));
    await db.treninzi.update(treningId, { vjezbe: vjezbe.map((x, j) => (j === i ? { ...x, dropset: n > 0, dropova: n > 1 ? n : undefined } : x)) });
  });
}

/** One exercise of the running workout on another machine than usual, or back on the usual one; its sets so far go with it. */
export async function promijeniSpravu(treningId: number, i: number, vjezbaId: string, drugaSprava: boolean): Promise<void> {
  await db.transaction('rw', db.treninzi, db.serije, async () => {
    const vjezbe = (await db.treninzi.get(treningId))?.vjezbe;
    if (vjezbe?.[i]?.vjezbaId !== vjezbaId) return;
    await db.treninzi.update(treningId, { vjezbe: vjezbe.map((x, j) => (j === i ? { ...x, drugaSprava: drugaSprava || undefined } : x)) });
    await db.serije.where('treningId').equals(treningId).filter((s) => s.vjezbaId === vjezbaId).modify({ drugaSprava: drugaSprava || undefined });
  });
}

/** Sets deleted by a slip, back as they were and when they were done. As new ones: the old ones are already written down as deleted. */
export async function vratiSerije(serije: Serija[]): Promise<number[]> {
  return db.transaction('rw', db.serije, async () => {
    const id: number[] = [];
    for (const { id: _id, uid: _uid, izmjena: _izmjena, ...s } of serije) id.push((await db.serije.add(s)) as number);
    return id;
  });
}

export async function dodajVjezbuUTrening(t: Trening, vjezbaId: string, [repMin, repMax]: [number, number] = [8, 12], serije?: number): Promise<void> {
  await db.treninzi.update(t.id!, { vjezbe: [...t.vjezbe, { vjezbaId, serije: serije ?? 3, repMin, repMax }] });
}

/**
 * Finish: score XP and store it with the workout, so the summary survives a refresh. One opened and left for another
 * time is dated by its first set, so its points, week and streak land on the day it was trained.
 * Check and write happen in one transaction, so a double tap cannot score twice.
 */
export async function zavrsiTrening(id: number): Promise<void> {
  // The badges go in with the workout: stored after it, the summary could open first and the badge's reveal jump over it.
  await db.transaction('rw', db.tables, async () => {
    const p = await ucitajPodatke();
    const t = await db.treninzi.get(id);
    if (!p || !t || t.zavrseno) return;
    const ove = p.serije.filter((s) => s.treningId === id);
    const datum = pocetakTreninga(t.datum, ove).toISOString();
    if (datum !== t.datum) await db.treninzi.update(id, { datum });
    await upisiXp(p, { ...t, datum }, krajTreninga(ove));
    await dodijeliZnacke(id);
  });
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
  // By the workout's start, like the goal: one that ends after midnight on Sunday must not use up next week's bonus.
  const pocetak = new Map(p.treninzi.map((x) => [x.id, x.datum]));
  const bonusVecDan = p.xp.some((x) => x.tip === 'tjedni_cilj' && x.treningId !== id && istiTjedan(pocetak.get(x.treningId) ?? x.datum, tjedan));
  const imaTrup = radne.some((s) => p.vjezbe.get(s.vjezbaId)?.kategorija === 'trup');
  const vecDao = (vrsta: Trening['vrsta']) => p.treninzi.some((x) => x.id !== id && x.vrsta === vrsta && (x.xp ?? 0) > 0 && new Date(x.zavrseno!).toDateString() === danas);
  if (radne.length === 0) return [];
  const trajanjeMin = (kraj.getTime() - tjedan.getTime()) / 60000;
  const brojRekorda = () => rekordiUTreningu(id, p.serije, p.vjezbe, prosjekKilaze(p.mjerenja)).length;
  const ispunjavaTjedniCilj = !bonusVecDan && uTjednu >= p.profil.daniTjedno;
  if (posteniBodovi(t.datum)) {
    const rad = radZa(t, p.serije, p.vjezbe);
    const kardio = rad.poMisicu.kardio ?? 0;
    if (t.vrsta === 'oporavak') return xpOporavkaPoRadu({ efektivne: rad.efektivne, kardio, vecDanas, oporavakVecDanas: vecDao('oporavak') });
    if (t.vrsta === 'trup') return xpTrupaPoRadu({ efektivne: rad.efektivne, trajanjeMin, vecDanas });
    const rekordaUTjednu = p.xp.filter((x) => x.tip === 'rekord' && x.treningId !== id && istiTjedan(pocetak.get(x.treningId) ?? x.datum, tjedan)).reduce((a, x) => a + x.xp, 0) / XP.rekord;
    return xpPoRadu({ efektivne: rad.efektivne, kardio, trajanjeMin, zagrijan: t.zagrijavanje && t.zglobovi, brojRekorda: brojRekorda(), rekordaUTjednu, vecDanas, ispunjavaTjedniCilj });
  }
  // Workouts from before the fair league keep the rules they were done by, also when one is corrected later.
  // The core session earns the core points once a day and never counts as one of the week's workouts.
  if (t.vrsta === 'oporavak') return xpZaOporavak({ imaSerija: true, efektivneSerije: radTreninga(radne, [], p.vjezbe).efektivne, vecDanas, oporavakVecDanas: vecDao('oporavak') });
  if (t.vrsta === 'trup') return xpZaTrup({ imaTrup, vecDanas, trupVecDanas: vecDao('trup') });
  return xpZaTrening({
    izPlana: t.izPlana,
    efektivneSerije: radZa(t, p.serije, p.vjezbe).efektivne,
    trajanjeMin,
    zagrijavanjeIZglobovi: t.zagrijavanje && t.zglobovi,
    imaTrup,
    brojRekorda: brojRekorda(),
    vecDanas,
    ispunjavaTjedniCilj
  });
}

/** One set as the editor of a finished workout hands it over; with an id it's a set that was already there. */
export type SerijaUnos = Pick<Serija, 'id' | 'vjezbaId' | 'kg' | 'ponavljanja' | 'sekunde' | 'metara' | 'pomoc' | 'ocjena' | 'rir' | 'rpe' | 'zagrijavanje' | 'drop' | 'drugaSprava'>;

/** A workout done here, not brought from another app: only here is the warm-up done or skipped before the first set. */
const odradjenOvdje = (t: Trening) => !t.naknadno && (t.zagrijavanje || t.zglobovi || !!t.bezPripreme);

/**
 * Corrects a finished workout: its sets become exactly the ones given. Its points are worked out again (history brought
 * from another app, or written down late, stays without them), badges it earned that no longer hold are taken back, and
 * ranks, PRs and the league follow on their own, since they are always worked out from the sets.
 */
export async function ispraviTrening(id: number, unos: SerijaUnos[]): Promise<void> {
  const gotovo = await db.transaction('rw', db.tables, async () => {
    const t = await db.treninzi.get(id);
    if (!t?.zavrseno || !unos.some((s) => !s.zagrijavanje)) return false;
    const stare = await db.serije.where('treningId').equals(id).toArray();
    const ostaju = new Set(unos.map((s) => s.id));
    const visak = stare.filter((s) => !ostaju.has(s.id));
    await zabiljeziBrisanje('serije', visak);
    await db.serije.bulkDelete(visak.map((s) => s.id!));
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
    // Cardio written with another time changes how long the workout was, when it was that long because of it.
    const nove = await db.serije.where('treningId').equals(id).toArray(), pocetak = new Date(t.datum).getTime();
    const datum = pocetak === najkasnijiPocetak(stare) ? najkasnijiPocetak(nove) : Math.min(pocetak, new Date(t.zavrseno).getTime() - trajaleZajedno(nove));
    if (datum !== pocetak) await db.treninzi.update(id, { datum: new Date(datum).toISOString() });
    if (odradjenOvdje(t) || (await db.xp.where('treningId').equals(id).count())) {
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
    await skiniZnacke((z) => (z.treningId === id || ZNACKE_DIZANJA.includes(z.id)) && (z.id.startsWith('godina_') || !!ZNACKE.find((x) => x.id === z.id && !x.osvojena(k))));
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

/** The workouts a week's plan asked for. When it changed during the week, the smaller number: a bonus given by it stays. */
function ciljTjedna(profil: Profil, tjedan: Date): number {
  const [od, doo] = [pocetakTjedna(tjedan), dodajDane(pocetakTjedna(tjedan), 6)].map(danasKljuc);
  const vrijede = (profil.rasporedi ?? []).filter((x, i, svi) => x.od <= doo && (svi[i + 1]?.od ?? '~') > od);
  return Math.min(...(vrijede.length ? vrijede.map((x) => x.tjedno) : [profil.daniTjedno]));
}

/**
 * The weekly bonus once one of the week's workouts is gone. It went with that workout but the rest still reach the goal:
 * the workout that reaches it now gets it. It is on another one but they don't reach it any more: it's taken back.
 */
async function preseliTjedniBonus(obrisani: Trening, imaoBonus: boolean): Promise<void> {
  const profil = await db.profil.get('ja');
  if (!profil) return;
  const tjedan = new Date(obrisani.datum);
  const uTjednu = (await db.treninzi.toArray()).filter((t) => t.zavrseno && !t.vrsta && (t.xp ?? 0) > 0 && istiTjedan(t.datum, tjedan))
    .sort((a, b) => a.zavrseno!.localeCompare(b.zavrseno!));
  const zavrsni = uTjednu[ciljTjedna(profil, tjedan) - 1];
  const bonus = await db.xp.filter((x) => x.tip === 'tjedni_cilj' && uTjednu.some((t) => t.id === x.treningId)).first();
  if (zavrsni && !bonus && imaoBonus) {
    await db.xp.add({ datum: zavrsni.zavrseno!, tip: 'tjedni_cilj', xp: XP.tjedniCilj, treningId: zavrsni.id! });
    await db.treninzi.update(zavrsni.id!, { xp: zavrsni.xp! + XP.tjedniCilj });
  } else if (!zavrsni && bonus) {
    await db.xp.delete(bonus.id!);
    await db.treninzi.update(bonus.treningId!, { xp: uTjednu.find((t) => t.id === bonus.treningId)!.xp! - bonus.xp });
  }
}

/** Removes a workout (finished or still open) with its sets, points and the badges it earned. Badges still deserved come back. */
export async function obrisiTrening(id: number): Promise<void> {
  const obrisan = await db.transaction('rw', [db.treninzi, db.serije, db.xp, db.znacke, db.obrisano, db.profil], async () => {
    const t = await db.treninzi.get(id);
    if (t) await zabiljeziBrisanje('treninzi', [t]);
    const imaoBonus = (await db.xp.where('treningId').equals(id).toArray()).some((x) => x.tip === 'tjedni_cilj');
    await db.serije.where('treningId').equals(id).delete();
    await db.xp.where('treningId').equals(id).delete();
    await skiniZnacke((z) => z.treningId === id);
    await db.treninzi.delete(id);
    if (t?.zavrseno) await preseliTjedniBonus(t, imaoBonus);
    return t;
  });
  if (obrisan) await obrisiSliku(obrisan);
  const p = await ucitajPodatke();
  if (p) {
    const k = izracunajPregled(p).kontekstZnacki;
    await skiniZnacke((z) => ZNACKE_DIZANJA.includes(z.id) && !ZNACKE.find((x) => x.id === z.id)!.osvojena(k));
  }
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
  await db.transaction('rw', [db.mjerenja, db.testovi, db.xp, db.obrisano], async () => {
    await zabiljeziBrisanje('mjerenja', [{ ...m }]);
    await db.mjerenja.delete(m.id!);
    await tjedniBodovi('mjerenje', m.datum);
  });
  // A typo (45 kg instead of 85) can hand out badges like a double bodyweight deadlift; deleting it takes back the
  // ones that came the moment it was saved and aren't true without it. Every other badge stays.
  const doTrenutka = new Date(new Date(m.datum).getTime() + 60_000).toISOString();
  const p = await ucitajPodatke();
  if (!p) return;
  const k = izracunajPregled(p).kontekstZnacki;
  await skiniZnacke((z) => z.treningId === undefined && z.datum >= m.datum && z.datum <= doTrenutka && !!ZNACKE.find((x) => x.id === z.id && !x.osvojena(k)));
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
  await db.transaction('rw', [db.mjerenja, db.testovi, db.xp, db.obrisano], async () => {
    await zabiljeziBrisanje('testovi', [{ ...t }]);
    await db.testovi.delete(t.id!);
    await tjedniBodovi('test', t.datum);
  });
  const p = await ucitajPodatke();
  if (!p) return;
  const k = izracunajPregled(p).kontekstZnacki;
  await skiniZnacke((o) => ZNACKE_TESTOVA.includes(o.id) && !ZNACKE.find((z) => z.id === o.id)!.osvojena(k));
}

export async function spremiVlastituVjezbu(v: Vjezba): Promise<void> {
  await db.vlastiteVjezbe.put({ ...v, vlastita: true });
}

/**
 * Only exercises that nothing uses can go, so nothing ever points at a missing exercise. Returns what still uses it:
 * sets or the open workout, or the plan. A plan the app built from a swap isn't in the way, it gets the original back.
 */
export async function obrisiVlastituVjezbu(id: string): Promise<'treninzi' | 'plan' | null> {
  const koristi = await db.transaction('rw', [db.serije, db.treninzi, db.vlastiteVjezbe, db.obrisano, db.plan], async () => {
    const uSerijama = await db.serije.where('vjezbaId').equals(id).count();
    const uTreningu = await db.treninzi.filter((t) => !t.zavrseno && t.vjezbe.some((v) => v.vjezbaId === id)).count();
    if (uSerijama || uTreningu) return 'treninzi';
    const plan = await db.plan.get('aktivni');
    if (plan?.uredjen && [...plan.dani, ...(plan.trup ? [plan.trup] : [])].some((d) => d.vjezbe.some((v) => v.vjezbaId === id))) return 'plan';
    await zabiljeziBrisanje('vlastiteVjezbe', [{ id }]);
    await db.vlastiteVjezbe.delete(id);
    return null;
  });
  // A plan swap to this exercise goes back to the original.
  const zamjene = (await db.profil.get('ja'))?.zamjene ?? {};
  if (!koristi && Object.values(zamjene).includes(id)) {
    const uredjen = !!(await db.plan.get('aktivni'))?.uredjen;
    await azurirajProfil({ zamjene: Object.fromEntries(Object.entries(zamjene).filter(([, v]) => v !== id)) }, !uredjen);
  }
  return koristi;
}

/** Everything on this device as one backup. Read in one transaction, so a set saved meanwhile is in or out whole. */
export async function sadrzajKopije(): Promise<Kopija> {
  return db.transaction('r', db.tables, async () => ({
    aplikacija: 'rangiraj' as const, verzija: VERZIJA_KOPIJE, napravljena: sad(),
    podaci: Object.fromEntries(await Promise.all(TABLICE.map(async (t) => [t, ocistiTekst(await db.table(t).toArray())]))) as Kopija['podaci'],
    obrisano: Object.fromEntries((await db.obrisano.toArray()).map((x) => [x.kljuc, x.kad]))
  }));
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

/**
 * Replaces everything on this device with a backup that procitajKopiju already checked. From a file (`izDatoteke`),
 * something deleted since comes back as if entered now, so another phone doesn't delete it again.
 */
export async function vratiKopiju(k: Kopija, izDatoteke = true): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    bezBiljezenja();
    const obrisano = new Map(Object.entries(k.obrisano ?? {}));
    const ovdje = new Map(izDatoteke ? (await db.obrisano.toArray()).map((x) => [x.kljuc, x.kad]) : []);
    for (const t of TABLICE) {
      const redci = (k.podaci[t] as { id?: number; uid?: string; izmjena?: number }[]).map((x) => ({ ...x }));
      if ((OZNACENE as string[]).includes(t)) dodajOznake(t as OznacenaTablica, redci);
      for (const r of redci) {
        const kljuc = `${t}|${(OZNACENE as string[]).includes(t) ? r.uid : r.id}`;
        if (!ovdje.delete(kljuc) || t === 'znacke') continue;
        r.izmjena = Date.now();
        obrisano.delete(kljuc);
      }
      await db.table(t).clear();
      await db.table(t).bulkAdd(redci);
    }
    for (const [kljuc, kad] of ovdje) obrisano.set(kljuc, Math.max(kad, obrisano.get(kljuc) ?? 0));
    await db.obrisano.clear();
    await db.obrisano.bulkAdd([...obrisano].map(([kljuc, kad]) => ({ kljuc, kad })));
  });
  await popraviSpojeneVjezbe();
  await pocistiSlike();
  // Workout ids may repeat with different workouts, so forget which rank-ups were already shown.
  sessionStorage.clear();
  if (izDatoteke) oznaciPromjenu();
}

/**
 * Puts the cloud copy together with this phone (lib/spajanje). Reads and writes in one step, so a set logged meanwhile
 * is never lost, and writes only what changes. Returns whether this phone has something to send back.
 */
export async function spojiKopiju(oblak: Kopija): Promise<boolean> {
  const slati = await db.transaction('rw', db.tables, async () => {
    bezBiljezenja();
    const prije = await sadrzajKopije();
    const ovdje = procitajStranu(prije);
    const { strana, slati, ponovno } = spoji(ovdje, procitajStranu(oblak));
    const pohrana = await db.pohrana.get('prije-spajanja');
    if (!pohrana) await db.pohrana.put({ id: 'prije-spajanja', kad: Date.now(), ovdje: prije, oblak });
    // After a month only the note that it happened stays.
    else if (pohrana.ovdje && Date.now() - pohrana.kad >= POHRANA_MS) await db.pohrana.put({ id: pohrana.id, kad: pohrana.kad });

    if (!isto(strana.profil, ovdje.profil)) await db.profil.put(strana.profil);
    if (strana.plan && !isto(strana.plan, ovdje.plan)) await db.plan.put(strana.plan);
    await db.vlastiteVjezbe.bulkDelete([...ovdje.vlastite.keys()].filter((id) => !strana.vlastite.has(id)));
    await db.vlastiteVjezbe.bulkPut([...strana.vlastite].filter(([id, v]) => !isto(v, ovdje.vlastite.get(id))).map(([, v]) => v));

    // Workouts first, for the numbers their sets, points and badges point at here.
    const idTreninga = new Map<string, number>();
    const nestali: number[] = [];
    for (const [uid, x] of ovdje.treninzi) if (!strana.treninzi.has(uid)) nestali.push(x.t.id!);
    for (const [uid, x] of strana.treninzi) {
      const moj = ovdje.treninzi.get(uid);
      const { id: _id, ...t } = x.t;
      if (!moj) idTreninga.set(uid, (await db.treninzi.add(t)) as number);
      else {
        idTreninga.set(uid, moj.t.id!);
        if (!isto(t, moj.t, ['id'])) await db.treninzi.put({ ...t, id: moj.t.id });
      }
      const treningId = idTreninga.get(uid)!;
      await db.serije.bulkDelete([...(moj?.serije ?? [])].filter(([s]) => !x.serije.has(s)).map(([, s]) => s.id!));
      const nove: Serija[] = [];
      const druge: Serija[] = [];
      for (const [s, v] of x.serije) {
        const moja = moj?.serije.get(s);
        const { id: _sid, ...serija } = v;
        if (!moja) nove.push({ ...serija, treningId });
        else if (!isto(serija, moja, ['id', 'treningId'])) druge.push({ ...serija, treningId, id: moja.id });
      }
      if (nove.length) await db.serije.bulkAdd(nove);
      if (druge.length) await db.serije.bulkPut(druge);
      if (!istiXp(x.xp, moj?.xp ?? [])) {
        if (moj?.xp.length) await db.xp.bulkDelete(moj.xp.map((e) => e.id!));
        await db.xp.bulkAdd(x.xp.map(({ id: _xid, ...e }) => ({ ...e, treningId })));
      }
    }
    for (const id of nestali) {
      await db.serije.where('treningId').equals(id).delete();
      await db.xp.where('treningId').equals(id).delete();
    }
    await db.treninzi.bulkDelete(nestali);

    for (const t of ['mjerenja', 'testovi'] as const) {
      const [moje, sve] = [ovdje[t] as Map<string, Mjerenje | Test>, strana[t] as Map<string, Mjerenje | Test>];
      const tablica = db.table(t);
      await tablica.bulkDelete([...moje].filter(([uid]) => !sve.has(uid)).map(([, m]) => m.id!));
      for (const [uid, m] of sve) {
        const moje1 = moje.get(uid);
        const { id: _id, ...zapis } = m;
        if (!moje1) await tablica.add(zapis);
        else if (!isto(zapis, moje1, ['id'])) await tablica.put({ ...zapis, id: moje1.id });
      }
    }
    const drugaciji = (a: typeof strana.tjedniXp, b: typeof strana.tjedniXp) => [...a].filter(([k, x]) => !isto(x, b.get(k), ['id'])).map(([, x]) => x);
    await db.xp.bulkDelete(drugaciji(ovdje.tjedniXp, strana.tjedniXp).map((x) => x.id!));
    await db.xp.bulkAdd(drugaciji(strana.tjedniXp, ovdje.tjedniXp).map(({ id: _id, ...x }) => x));

    await db.znacke.bulkDelete([...ovdje.znacke.keys()].filter((id) => !strana.znacke.has(id)));
    const znacke = [...strana.znacke.values()].map(({ z, trening }) => ({ id: z.id, datum: z.datum, ...(trening ? { treningId: idTreninga.get(trening) } : {}) }));
    await db.znacke.bulkPut(znacke.filter((z) => !isto(z, ovdje.znacke.get(z.id)?.z)));

    await db.obrisano.clear();
    await db.obrisano.bulkAdd([...strana.obrisano].map(([kljuc, kad]) => ({ kljuc, kad })));
    if (ponovno.size) await preracunajTjedne([...ponovno].map((uid) => idTreninga.get(uid)!));
    return slati;
  });
  await popraviSpojeneVjezbe();
  await pocistiSlike();
  // Together they may have earned what neither phone had alone (50 workouts, say).
  await dodijeliZnacke();
  return slati;
}

/**
 * Counts the points of whole weeks again, workout by workout in the order they were finished: two phones that didn't
 * know about each other could each give the weekly bonus or go past the daily limit together. Workouts that never had
 * points (imported, written down late) stay without them.
 */
async function preracunajTjedne(ids: number[]): Promise<void> {
  const svi = await db.treninzi.toArray();
  const tjedni = new Set(svi.filter((t) => ids.includes(t.id!)).map((t) => kljucTjedna(new Date(t.datum))));
  const sBodovima = new Set((await db.xp.toArray()).map((x) => x.treningId));
  const red = svi.filter((t) => t.zavrseno && sBodovima.has(t.id) && tjedni.has(kljucTjedna(new Date(t.datum)))).sort((a, b) => a.zavrseno!.localeCompare(b.zavrseno!));
  await db.xp.where('treningId').anyOf(red.map((t) => t.id!)).delete();
  for (const t of red) await db.treninzi.update(t.id!, { xp: 0 });
  for (const t of red) await upisiXp((await ucitajPodatke())!, t, new Date(t.zavrseno!));
}

/** Takes everything off this phone except the copy kept from before: it belongs to someone else, and the new account starts empty. */
export async function isprazniMobitel(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    bezBiljezenja();
    for (const t of db.tables) if (t.name !== 'pohrana') await t.clear();
  });
  await pocistiSlike();
  sessionStorage.clear();
}

/** Keeps what is on this phone before the account's copy takes its place. */
export async function pohraniOvajMobitel(): Promise<void> {
  await db.pohrana.put({ id: 'prije-spajanja', kad: Date.now(), ovdje: await sadrzajKopije() });
}

const POHRANA_MS = 30 * 864e5;

/** The copies kept from before the first merge, for a month. */
export async function pohranaPrijeSpajanja(): Promise<Pohrana | null> {
  const p = await db.pohrana.get('prije-spajanja');
  return p?.ovdje && Date.now() - p.kad < POHRANA_MS ? p : null;
}

/** Runs at start: once the month is over the copies really go. Only the note that there was a first merge stays. */
export async function ocistiPohranu(): Promise<void> {
  const p = await db.pohrana.get('prije-spajanja');
  if (p?.ovdje && Date.now() - p.kad >= POHRANA_MS) await db.pohrana.put({ id: p.id, kad: p.kad });
}

/** Bring in a Hevy or Strong history. Unknown exercises become custom ones (they never count for rank). */
export async function uvezi(r: RezultatUvoza): Promise<{ treninga: number; serija: number; preskoceno: number; nepoznate: string[] }> {
  const nepoznate = new Map<string, Vjezba>();
  let treninga = 0;
  let serija = 0;
  await db.transaction('rw', db.treninzi, db.serije, db.vlastiteVjezbe, async () => {
    // Marks made from the file itself: the same file imported on two phones is one history, not two.
    zadrziOznake();
    // Checked inside the transaction, so the same file imported twice (or a double tap) never doubles the history.
    const vecPostoji = new Set((await db.treninzi.toArray()).map((t) => t.datum));
    // Every set of each name in the file: they say whether the library's exercise is counted the same way.
    const poImenu = new Map<string, UvezenaSerija[]>();
    for (const s of r.treninzi.flatMap((t) => t.serije)) poImenu.set(s.vjezba, [...(poImenu.get(s.vjezba) ?? []), s]);
    const poznate = new Map([...poImenu].map(([ime, serije]) => [ime, prepoznajPoSerijama(ime, serije)]));
    const vlastite = await db.vlastiteVjezbe.toArray();
    const idNepoznate = new Map([...poImenu.keys()].filter((ime) => !poznate.get(ime)).map((ime) => [ime, idVlastite(ime, vlastite)]));
    for (const t of r.treninzi) {
      const datum = t.datum.toISOString();
      if (vecPostoji.has(datum)) continue;
      vecPostoji.add(datum);
      treninga++;
      const id = (await db.treninzi.add({
        uid: uidTreninga({ datum }),
        datum, zavrseno: new Date(t.datum.getTime() + t.trajanjeMin * 60000).toISOString(), danNaziv: t.naziv, izPlana: false,
        vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, xp: 0
      })) as number;
      const redni = new Map<string, number>();
      const radnih = new Map<string, number>();
      const serije: Serija[] = [];
      for (const s of t.serije) {
        let vjezbaId = poznate.get(s.vjezba);
        if (!vjezbaId) {
          vjezbaId = idNepoznate.get(s.vjezba)!;
          if (!nepoznate.has(vjezbaId)) {
            nepoznate.set(vjezbaId, { id: vjezbaId, naziv: s.vjezba, kategorija: 'ostalo', tip: tipIzSerija(poImenu.get(s.vjezba) ?? []), oprema: 'bez', opterecuje: [], standard: null, faktor: 1, vlastita: true });
          }
        }
        const n = (redni.get(vjezbaId) ?? 0) + 1;
        redni.set(vjezbaId, n);
        if (!s.zagrijavanje) radnih.set(vjezbaId, (radnih.get(vjezbaId) ?? 0) + 1);
        serije.push({ uid: uidSerije({ datum, vjezbaId, redni: n }), treningId: id, vjezbaId, redni: n, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, ...(s.metara ? { metara: s.metara } : {}), zagrijavanje: s.zagrijavanje, datum });
      }
      await db.serije.bulkAdd(serije);
      serija += serije.length;
      await db.treninzi.update(id, { vjezbe: [...redni.keys()].map((vjezbaId) => ({ vjezbaId, serije: radnih.get(vjezbaId) ?? 1, repMin: 8, repMax: 12 })) });
    }
    const postojece = new Set(vlastite.map((v) => v.id));
    await db.vlastiteVjezbe.bulkPut([...nepoznate.values()].filter((v) => !postojece.has(v.id)));
  });
  await dodijeliZnacke();
  return { treninga, serija, preskoceno: r.treninzi.length - treninga, nepoznate: [...nepoznate.values()].map((v) => v.naziv) };
}

export async function obrisiSve(): Promise<void> {
  // Emptied, not removed: a database can't be removed while the app is also open somewhere else on this phone, and then
  // nothing would happen at all.
  await db.transaction('rw', db.tables, async () => {
    bezBiljezenja();
    for (const t of db.tables) await t.clear();
  });
  await obrisiSveSlike();
  sessionStorage.clear();
  // What is kept next to the database goes too, except the theme and the language. An old push address that couldn't be dropped yet (signed
  // out without a connection) is still dropped on the next start.
  const { novaAdresa } = procitajObavijesti();
  try {
    for (const k of Object.keys(localStorage)) if (k !== 'tema-tamna' && k !== 'musculus-jezik') localStorage.removeItem(k);
  } catch {
    // Storage blocked: there is nothing in it.
  }
  if (novaAdresa) zapisiObavijesti({ novaAdresa });
}

/** Turns down the suggestion to train fewer days: it can come back only after three more weeks like that. */
export async function odbijManjiSplit(): Promise<void> {
  await db.profil.update('ja', { splitBrojiOd: sad() });
}
