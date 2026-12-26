import { misicVjezbe } from '../data/vjezbe';
import type { Misic, PlanVjezba, Profil, RangKategorija, Serija, Trening, Vjezba } from '../types';
import { najboljePoVjezbi, vrijednostSerije, type RangKategorije } from './analiza';
import { kilazaIzPostotka } from './faze';
import { trajanjeSerije, uMinutama } from './format';
import { tezina } from './jedinice';
import { korak, prijedlogIzProslih, prosliTreninziVjezbe, raspon } from './progresija';
import { NAJVISE_BODOVA, procjena1RM, rangIzBodova, type RangInfo } from './rang';
import { donosi } from './rangCilj';
import { brojeniSporedni } from './volumen';

/** What Today shows about a workout before it starts: the muscles it works, its weights, and what it can bring. */

// ---------------------------------------------------------------------------------------------------------------
// The body

/** Muscles seen from the front and from behind. The forearms show on both, so they don't decide. */
const SPRIJEDA: readonly Misic[] = ['prsa', 'kosi', 'trbuh', 'biceps', 'prednje_rame', 'bocno_rame', 'aduktori', 'kvadriceps', 'tibijalis'];
const STRAGA: readonly Misic[] = ['lats', 'gornja_ledja', 'donja_ledja', 'straznje_rame', 'rotatori', 'triceps', 'trapez', 'gluteus', 'abduktori', 'loza', 'listovi'];

/** Sets a muscle has to get from helping before it shows: with fewer, half the body would light up every day. */
const POMAZE_OD = 1.5;
/** One side is shown alone when it has at least this share of the work. */
const JEDNA_STRANA = 0.6;

export interface MisiciDana {
  /** The main muscle of any exercise in the workout. */
  glavni: ReadonlySet<Misic>;
  /** Muscles that only help, with enough sets to matter. */
  pomocni: ReadonlySet<Misic>;
  /** The side with more of the work. */
  strana: 'prednji' | 'straznji';
  /** The work is split between the two sides, so both are shown. */
  obje: boolean;
}

/** The muscles a workout works, from its exercises and their sets, never from its name: calves on a push day light up too. */
export function misiciDana(vjezbe: Pick<PlanVjezba, 'vjezbaId' | 'serije'>[], katalog: Map<string, Vjezba>): MisiciDana {
  const glavni = new Map<Misic, number>();
  const pomocni = new Map<Misic, number>();
  for (const { vjezbaId, serije } of vjezbe) {
    const v = katalog.get(vjezbaId);
    if (!v || v.istezanje) continue;
    const m = misicVjezbe(v);
    if (m !== 'kardio') glavni.set(m, (glavni.get(m) ?? 0) + serije);
    for (const x of brojeniSporedni(v)) if (x !== 'kardio') pomocni.set(x, (pomocni.get(x) ?? 0) + serije / 2);
  }
  const rad = (strana: readonly Misic[]) => strana.reduce((z, m) => z + (glavni.get(m) ?? 0) + (pomocni.get(m) ?? 0), 0);
  const [naprijed, straga] = [rad(SPRIJEDA), rad(STRAGA)];
  return {
    glavni: new Set(glavni.keys()),
    pomocni: new Set([...pomocni].filter(([m, n]) => !glavni.has(m) && n >= POMAZE_OD).map(([m]) => m)),
    strana: straga > naprijed ? 'straznji' : 'prednji',
    obje: naprijed + straga > 0 && Math.max(naprijed, straga) / (naprijed + straga) < JEDNA_STRANA
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The exercises

/** An exercise of today's workout with what the progression suggests for its first set. */
export interface StavkaDana {
  v: Vjezba;
  pv: PlanVjezba;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  pomoc?: number;
  /** The heaviest working weight of the last time, and the reps of the first set with it. */
  proslo?: { kg: number; ponavljanja: number };
}

export function stavkeDana(vjezbe: PlanVjezba[], u: {
  vjezbe: Map<string, Vjezba>; treninzi: Trening[]; serije: Serija[]; profil: Pick<Profil, 'maksimumi'>;
}, sada = Date.now()): StavkaDana[] {
  return vjezbe.flatMap((pv) => {
    const v = u.vjezbe.get(pv.vjezbaId);
    if (!v) return [];
    const prosli = prosliTreninziVjezbe(u.treninzi, u.serije, v.id);
    const s = prijedlogIzProslih(v, pv, prosli, sada);
    const radne = (prosli[0] ?? []).filter((x) => !x.drop && (x.kg ?? 0) > 0 && (x.ponavljanja ?? 0) > 0);
    const kg = Math.max(0, ...radne.map((x) => x.kg!));
    const stavka: StavkaDana = { v, pv, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, pomoc: s.pomoc };
    if (radne.length) stavka.proslo = { kg, ponavljanja: radne.find((x) => x.kg === kg)!.ponavljanja! };
    // A plan in percentages gives the weight itself, as the workout does.
    const posto = v.tip === 'kg' ? pv.setovi?.[0]?.posto ?? pv.posto : undefined;
    if (posto) {
      const max = u.profil.maksimumi?.[v.id] ?? Math.max(0, ...u.serije.filter((x) => x.vjezbaId === v.id && !x.zagrijavanje && !x.drop && x.kg && x.ponavljanja).map((x) => procjena1RM(x.kg!, x.ponavljanja!) ?? 0));
      const izPlana = kilazaIzPostotka(posto, max, korak(v));
      if (izPlana) return [{ ...stavka, kg: izPlana, ponavljanja: pv.setovi?.[0]?.ponavljanja ?? pv.repMin }];
    }
    return [stavka];
  });
}

/** The plan for an exercise in a few signs: "4 × 6–10", "3 × hold", or a wave's own reps, "5, 3, 1 reps". */
export function opisPlana(pv: PlanVjezba, v: Vjezba): string {
  if (uMinutama(v)) return '';
  if (v.tip === 'vrijeme') return `${pv.serije} × hold`;
  const setovi = pv.setovi?.map((s) => s.ponavljanja) ?? [];
  if (new Set(setovi).size > 1) return `${setovi.join(', ')} reps`;
  return `${pv.serije} × ${setovi[0] ?? raspon(pv)}`;
}

/** What to load or how long to hold today; nothing for plain reps and for a weight that isn't known yet. */
export function teretDana(s: StavkaDana): string | undefined {
  if (s.v.tip === 'vrijeme') return s.sekunde ? trajanjeSerije(s.sekunde) : undefined;
  if (s.kg) return tezina(s.kg, s.v);
  return s.pomoc ? `\u2212${tezina(s.pomoc, s.v)}` : undefined;
}

// ---------------------------------------------------------------------------------------------------------------
// What it can bring

export interface CiljDana {
  stavka: StavkaDana;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  pomoc?: number;
  /** The rank step it brings to the exercise's group, when that is why it is shown. */
  rang?: { kategorija: RangKategorija; info: RangInfo };
  /** It is a personal record. */
  pr: boolean;
}

/** Reps over today's suggestion a record may take and still be an aim while a boss waits. */
const VISAK_ZA_PR = 2;

/**
 * What today's exercises can bring, and only today's: a squat a rep away from a new rank waits for the day with squats.
 * `dolje` is the one aim under Start: a set that beats the waiting boss, best of all one that brings a whole new rank with
 * it, or without a boss the whole new rank. `uPopisu` are the rank steps shown beside their exercise.
 */
export function ciljeviDana(u: {
  stavke: StavkaDana[];
  kategorije: Partial<Record<RangKategorija, RangKategorije>>;
  serije: Serija[];
  vjezbe: Map<string, Vjezba>;
  profil: Pick<Profil, 'spol' | 'godinaRodjenja'>;
  kilaza: number | null;
  /** The boss that waits: each of its records has to be on another exercise. */
  boss?: { pr: string[] } | null;
}): { dolje: CiljDana | null; uPopisu: Map<string, CiljDana> } {
  const { profil, kilaza } = u;
  const najbolje = najboljePoVjezbi(u.serije, u.vjezbe, undefined, undefined, kilaza);
  const rangom = (s: StavkaDana, x: Pokusaj) => {
    const kategorija = s.v.kategorija as RangKategorija;
    const sada = u.kategorije[kategorija]?.info;
    if (!sada) return null;
    const cilj = Math.floor(sada.bodovi + 1e-9) + 1;
    if (cilj >= NAJVISE_BODOVA) return null;
    const info = donosi(s.v, x, rangIzBodova(cilj + 1e-6), profil, kilaza);
    return info && { kategorija, info, novi: info.rang !== sada.rang };
  };
  const rekord = (s: StavkaDana, x: Pokusaj) => {
    const prije = najbolje.get(s.v.id)?.vrijednost;
    return prije !== undefined && (vrijednostSerije(s.v, { ...x, zagrijavanje: false }, kilaza) ?? -Infinity) > prije + 1e-9;
  };
  const cilj = (s: StavkaDana, x: Pokusaj, rang: ReturnType<typeof rangom>): CiljDana =>
    ({ stavka: s, ...x, ...(rang ? { rang: { kategorija: rang.kategorija, info: rang.info } } : {}), pr: rekord(s, x) });
  // Lifts first, holds after them; then what takes the fewest reps over the suggestion, in the plan's order.
  const redom = (a: { s: StavkaDana; visak: number }, b: { s: StavkaDana; visak: number }) =>
    Number(a.s.v.tip === 'vrijeme') - Number(b.s.v.tip === 'vrijeme') || a.visak - b.visak;

  const rangovi = u.stavke.flatMap((s) => {
    const n = najmanje(s, (x) => !!rangom(s, x), 0);
    return n ? [{ s, ...n, rang: rangom(s, n.x)! }] : [];
  }).sort(redom);

  let dolje: CiljDana | null = null;
  if (u.boss) {
    const slobodne = u.stavke.filter((s) => !u.boss!.pr.includes(s.v.id));
    const oboje = slobodne.flatMap((s) => {
      const n = najmanje(s, (x) => !!rangom(s, x)?.novi && rekord(s, x), 0);
      return n ? [{ s, ...n }] : [];
    }).sort(redom)[0];
    const pr = oboje ?? slobodne.flatMap((s) => {
      const n = najmanje(s, (x) => rekord(s, x), VISAK_ZA_PR);
      return n ? [{ s, ...n }] : [];
    }).sort(redom)[0];
    if (pr) dolje = cilj(pr.s, pr.x, oboje ? rangom(pr.s, pr.x) : null);
  } else {
    const novi = rangovi.find((r) => r.rang.novi);
    if (novi) dolje = cilj(novi.s, novi.x, novi.rang);
  }

  const uPopisu = new Map<string, CiljDana>();
  const zauzete = new Set<RangKategorija>(dolje?.rang ? [dolje.rang.kategorija] : []);
  for (const r of rangovi) {
    if (zauzete.has(r.rang.kategorija)) continue;
    zauzete.add(r.rang.kategorija);
    uPopisu.set(r.s.v.id, cilj(r.s, r.x, r.rang));
  }
  return { dolje, uPopisu };
}

type Pokusaj = Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'>;

/**
 * The easiest set of today that does it: today's weight with as few reps as it takes, from the bottom of the planned range
 * up to the suggestion and `visak` reps over it. The weight is never raised past what the progression gives.
 */
function najmanje(s: StavkaDana, donosiLi: (x: Pokusaj) => boolean, visak: number): { x: Pokusaj; visak: number } | null {
  const { v, pv } = s;
  if (v.istezanje || misicVjezbe(v) === 'kardio') return null;
  if (v.tip === 'vrijeme') {
    const x = { sekunde: s.sekunde };
    return s.sekunde && donosiLi(x) ? { x, visak: 0 } : null;
  }
  const predlozeno = s.ponavljanja ?? 0;
  if (predlozeno < 1 || (v.tip === 'kg' && !s.kg)) return null;
  // Over ten reps a set says nothing sure about strength, so it brings neither a rank nor a record.
  const najvise = v.tip === 'kg' ? Math.min(10, predlozeno + visak) : predlozeno;
  for (let ponavljanja = Math.max(1, Math.min(pv.repMin, najvise)); ponavljanja <= najvise; ponavljanja++) {
    const x = v.tip === 'kg' ? { kg: s.kg, ponavljanja } : { ponavljanja, ...(s.pomoc ? { pomoc: s.pomoc } : {}) };
    if (donosiLi(x)) return { x, visak: Math.max(0, ponavljanja - predlozeno) };
  }
  return null;
}
