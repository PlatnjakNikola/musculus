import { useLiveQuery } from 'dexie-react-hooks';
import { UKINUTE, VJEZBE } from './data/vjezbe';
import { db } from './db';
import { dotsBodovi, najboljiStandardi, najslabija, PROZOR_DANA, rangoviKategorija, rekordiUTreningu, ukupniRang, type RangKategorije } from './lib/analiza';
import { daniKardija } from './lib/rad';
import { rangLige, sveSezone, type StanjeRanga, type UlazRanga } from './lib/rangLiga';
import { imaRaspored } from './lib/raspored';
import { bodoviTesta } from './lib/kondicija';
import { rangIzBodova, type RangInfo } from './lib/rang';
import { omjerStrukVisina, prosjekKilaze, prvaVrijednost, zadnjaVrijednost } from './lib/tijelo';
import { prijedlogManjegSplita, type PrijedlogSplita } from './lib/manjiSplit';
import { odmorZa, pauze, type StanjeOdmora } from './lib/odmor';
import { dob, kljucTjedna, nizTjedana, stazMjeseci } from './lib/vrijeme';
import { vrijedi } from './lib/xp';
import { ZNACKE, type ZnackaKontekst } from './lib/znacke';
import type { Mjerenje, OsvojenaZnacka, Plan, PlanDan, Profil, RangKategorija, Serija, Test, TipTesta, Trening, Vjezba, XpDogadaj } from './types';

export interface Podaci {
  profil: Profil;
  plan: Plan | undefined;
  vjezbe: Map<string, Vjezba>;
  vlastite: Vjezba[];
  treninzi: Trening[]; // finished, oldest first
  aktivni: Trening | undefined;
  serije: Serija[];
  mjerenja: Mjerenje[];
  testovi: Test[];
  xp: XpDogadaj[];
  znacke: OsvojenaZnacka[];
}

/** An own exercise for the rotator cuff, from when that was a muscle in the app, belongs to the rear delts. */
const uDanasnjiMisic = (v: Vjezba): Vjezba => ((v.misic as string) === 'rotatori' ? { ...v, misic: 'straznje_rame' } : v);

export function mapaVjezbi(vlastite: Vjezba[]): Map<string, Vjezba> {
  return new Map([...VJEZBE, ...UKINUTE, ...vlastite.map(uDanasnjiMisic)].map((v) => [v.id, v]));
}

/** Reads every table. Null when there is no profile yet. */
export async function ucitajPodatke(): Promise<Podaci | null> {
  const [profil, plan, vlastite, treninzi, serije, mjerenja, testovi, xp, znacke] = await Promise.all([
    db.profil.get('ja'),
    db.plan.get('aktivni'),
    db.vlastiteVjezbe.toArray(),
    db.treninzi.orderBy('datum').toArray(),
    db.serije.toArray(),
    db.mjerenja.orderBy('datum').toArray(),
    db.testovi.orderBy('datum').toArray(),
    db.xp.toArray(),
    db.znacke.toArray()
  ]);
  if (!profil) return null;
  return {
    profil, plan, vlastite: vlastite.map(uDanasnjiMisic), vjezbe: mapaVjezbi(vlastite),
    treninzi: treninzi.filter((t) => t.zavrseno),
    aktivni: treninzi.find((t) => !t.zavrseno),
    serije, mjerenja, testovi, xp, znacke
  };
}

/** Live copy of everything: null while loading, 'nema-profila' when onboarding is needed. */
export function usePodaci(): Podaci | null | 'nema-profila' {
  return useLiveQuery(async () => (await ucitajPodatke()) ?? 'nema-profila') ?? null;
}

export interface Pregled {
  kilaza: number | null;
  dob: number;
  kategorije: Partial<Record<RangKategorija, RangKategorije>>;
  ukupno: RangInfo | null;
  najslabija: RangKategorije | null;
  /** DOTS from the best bench, squat and deadlift (or variants) in the rank window; null until all three exist. */
  dots: number | null;
  kondicija: { ukupno: RangInfo | null; testovi: Partial<Record<TipTesta, { vrijednost: number; info: RangInfo }>> };
  niz: number;
  staz: number;
  ovajTjedan: number;
  /** Days this week with a workout done, 0 = Monday; also one too short for `ovajTjedan`. */
  daniOvajTjedan: number[];
  /** Days this week with mobility or a walk on a rest day, 0 = Monday. */
  oporavakOvajTjedan: number[];
  xpOvajTjedan: number;
  sljedeciDan: number;
  /** The week off after eight weeks of training. */
  odmor: StanjeOdmora;
  /** Rest weeks taken so far, also when they are turned off now: the plan waited in them, the streak went on. */
  pauze: string[];
  /** Three weeks in a row with fewer workouts than the plan's days: a shorter split to offer. Not for a program from the library. */
  manjiSplit: PrijedlogSplita | null;
  kontekstZnacki: ZnackaKontekst;
  /** Your place on the league ladder this season (lib/rangLiga.ts). */
  rangLige: StanjeRanga;
}

/** The finished workouts that count as training (see `vrijedi`), without rest-day sessions and core at home. */
export function praviTreninzi(p: Pick<Podaci, 'treninzi' | 'serije'>): Trening[] {
  const radnih = new Map<number, number>();
  // Sets brought from another app all carry the workout's own start; one logged here is always later than that.
  const pocetak = new Map(p.treninzi.filter((t) => !t.izPlana).map((t) => [t.id!, t.datum]));
  const uvezeni = new Set<number>();
  for (const s of p.serije) {
    if (!s.zagrijavanje) radnih.set(s.treningId, (radnih.get(s.treningId) ?? 0) + 1);
    if (s.datum === pocetak.get(s.treningId)) uvezeni.add(s.treningId);
  }
  return p.treninzi.filter((t) => !t.vrsta && vrijedi(t, radnih.get(t.id!) ?? 0, uvezeni.has(t.id!)));
}

/** Every finished workout with a working set, also one too short to count: it was done, so its day gets a tick and the first one its badge. */
export function odradjeniTreninzi(p: Pick<Podaci, 'treninzi' | 'serije'>): Trening[] {
  const saSerijom = new Set(p.serije.filter((s) => !s.zagrijavanje).map((s) => s.treningId));
  return p.treninzi.filter((t) => !t.vrsta && t.zavrseno && saSerijom.has(t.id!));
}

/**
 * The plan day after the last one done, so picking another day or changing the split keeps the order sensible. Workouts
 * are followed one by one, as two days can have the same name; a day without exercises is passed over.
 */
function iduciDan(plan: Plan | undefined, treninzi: Trening[]): number {
  const dani = plan?.dani ?? [];
  const nakon = (i: number, trazi: (d: PlanDan) => boolean) => dani.map((_, k) => (i + 1 + k) % dani.length).find((j) => trazi(dani[j]));
  const zadnji = treninzi.filter((t) => t.izPlana).reduce((i, t) => nakon(i, (d) => d.naziv === t.danNaziv) ?? i, -1);
  return nakon(zadnji, (d) => d.vjezbe.length > 0) ?? 0;
}

/** What the league ladder is worked out from; `bez` leaves one workout out (where you stood before it). */
export function ulazRanga(p: Podaci, sada = new Date(), bez?: number): UlazRanga {
  const kilaza = prosjekKilaze(p.mjerenja);
  const serije = serijeGotovih(p);
  const pravi = praviTreninzi(p);
  return {
    xp: bez === undefined ? p.xp : p.xp.filter((e) => e.treningId !== bez),
    treninzi: pravi.filter((t) => t.id !== bez),
    rekordi: (id) => rekordiUTreningu(id, serije, p.vjezbe, kilaza).map((r) => r.vjezbaId),
    daniTreninga: imaRaspored(p.profil) ? p.profil.daniTreninga : null,
    daniTjedno: p.profil.daniTjedno,
    rasporedi: p.profil.rasporedi,
    pocetak: p.profil.kreirano,
    kardioDani: daniKardija(p.treninzi, serije, p.vjezbe),
    // Also with rest weeks turned off: otherwise turning them off would punish the ones already taken.
    tjedniOdmora: odmorZa({ tjedanOdmora: true }, pravi, sada).tjedniOdmora,
    sada
  };
}

export function izracunajPregled(p: Podaci, sada = new Date()): Pregled {
  const kilaza = prosjekKilaze(p.mjerenja);
  const godine = dob(p.profil.godinaRodjenja, sada);
  const serijeZavrsenih = serijeGotovih(p);
  const kategorije = rangoviKategorija(serijeZavrsenih, p.vjezbe, p.profil, kilaza, sada);
  const ukupno = ukupniRang(kategorije);

  const od = new Date(sada.getTime() - PROZOR_DANA * 864e5);
  const testovi: Pregled['kondicija']['testovi'] = {};
  for (const t of p.testovi) {
    if (new Date(t.datum) < od) continue;
    const b = bodoviTesta(t.tip, t.vrijednost, p.profil.spol, godine);
    if (!testovi[t.tip] || b > testovi[t.tip]!.info.bodovi) testovi[t.tip] = { vrijednost: t.vrijednost, info: rangIzBodova(b) };
  }
  const tv = Object.values(testovi);
  const kondicija = { ukupno: tv.length ? rangIzBodova(tv.reduce((a, t) => a + t!.info.bodovi, 0) / tv.length) : null, testovi };

  // The short core session at home is extra: it does not count as one of the week's workouts.
  const glavni = praviTreninzi(p);
  const datumi = glavni.map((t) => new Date(t.datum));
  const tjedan = kljucTjedna(sada);
  const ovaj = glavni.filter((t) => kljucTjedna(new Date(t.datum)) === tjedan);
  const odradjeni = odradjeniTreninzi(p);
  const daniOvajTjedan = [...new Set(odradjeni.filter((t) => kljucTjedna(new Date(t.datum)) === tjedan).map((t) => (new Date(t.datum).getDay() + 6) % 7))];
  const oporavakOvajTjedan = [...new Set(p.treninzi.filter((t) => t.vrsta === 'oporavak' && kljucTjedna(new Date(t.datum)) === tjedan).map((t) => (new Date(t.datum).getDay() + 6) % 7))];
  const xpOvajTjedan = p.xp.filter((x) => kljucTjedna(new Date(x.datum)) === tjedan).reduce((a, x) => a + x.xp, 0);

  const sljedeciDan = iduciDan(p.plan, glavni);

  const struk = zadnjaVrijednost(p.mjerenja, 'struk');
  const prviStruk = prvaVrijednost(p.mjerenja, 'struk');
  const najboljiTest: ZnackaKontekst['najboljiTest'] = {};
  for (const t of p.testovi) {
    if (t.tip === 'sklekovi') najboljiTest.sklekovi = Math.max(najboljiTest.sklekovi ?? 0, t.vrijednost);
    else najboljiTest[t.tip] = Math.min(najboljiTest[t.tip] ?? Infinity, t.vrijednost);
  }
  const odmor = odmorZa(p.profil, glavni, sada);
  const pauzirani = pauze(p.profil, glavni, sada);
  const niz = nizTjedana(datumi, sada, pauzirani).tjedana;

  const kontekstZnacki: ZnackaKontekst = {
    odradjenTrening: odradjeni.length > 0,
    brojTreninga: glavni.length,
    treninziSaZagrijavanjem: glavni.filter((t) => t.zagrijavanje && t.zglobovi).length,
    nizTjedana: niz,
    tjedniCiljIspunjen: p.xp.some((x) => x.tip === 'tjedni_cilj'),
    imaMjerenjeStruka: struk !== null,
    strukPad: struk !== null && prviStruk !== null ? prviStruk - struk : null,
    omjerStrukVisina: struk !== null ? omjerStrukVisina(struk, p.profil.visina) : null,
    // Badges and the trophy name a lift, so only the lift itself counts here, not converted variants.
    najbolje: najboljiStandardi(serijeZavrsenih, new Map([...p.vjezbe].filter(([, v]) => v.faktor === 1)), undefined, kilaza),
    kilaza,
    najboljiTest,
    bodoviSnage: ukupno?.bodovi ?? null,
    bodoviKondicije: kondicija.ukupno?.bodovi ?? null
  };

  return {
    kilaza,
    dob: godine,
    kategorije,
    ukupno,
    najslabija: najslabija(kategorije),
    dots: dotsBodovi(najboljiStandardi(serijeZavrsenih, p.vjezbe, od, kilaza), kilaza, p.profil.spol),
    kondicija,
    niz,
    staz: stazMjeseci(datumi, p.profil.stazPrijeMjeseci, p.profil.kreirano),
    ovajTjedan: ovaj.length,
    daniOvajTjedan,
    oporavakOvajTjedan,
    xpOvajTjedan,
    sljedeciDan,
    odmor,
    pauze: pauzirani,
    manjiSplit: !p.plan || p.plan.programId || odmor.uOdmoru ? null
      : prijedlogManjegSplita(datumi, p.profil.daniTjedno, sada, p.profil.splitBrojiOd ? new Date(p.profil.splitBrojiOd) : null, odmor.tjedniOdmora),
    kontekstZnacki,
    rangLige: rangLige(ulazRanga(p, sada))
  };
}

/** The seasons that are over, as they ended, the newest first. One without a single point is left out. */
export function prosleSezone(p: Podaci, sada = new Date()): (StanjeRanga & { treninga: number })[] {
  const u = ulazRanga(p, sada);
  return sveSezone(u).slice(0, -1).filter((s) => s.xpSezone > 0).reverse()
    .map((s) => ({ ...s, treninga: u.treninzi.filter((t) => { const d = new Date(t.datum); return d >= s.sezona.od && d < s.sezona.do; }).length }));
}

/** Sets that belong to finished workouts (the running one does not count yet). */
export function serijeGotovih(p: Pick<Podaci, 'serije' | 'aktivni'>): Serija[] {
  return p.aktivni ? p.serije.filter((s) => s.treningId !== p.aktivni!.id) : p.serije;
}

export function osvojeneZnacke(k: ZnackaKontekst): string[] {
  return ZNACKE.filter((z) => z.osvojena(k)).map((z) => z.id);
}
