import type { Mjerenje, Profil, RangKategorija, Serija, Vjezba } from '../types';
import { najboljePoVjezbi, PROZOR_DANA, RANG_KATEGORIJE, vrijednostSerije, type RangKategorije } from './analiza';
import { bodoviZaStandard, NAJVISE_BODOVA, potrebnoZaBodove, rangIzBodova, type RangInfo } from './rang';
import { prosjekKilaze, prvaVrijednost } from './tijelo';
import { dob } from './vrijeme';

type Tko = Pick<Profil, 'spol' | 'godinaRodjenja'>;

/** Rank points one set is worth in its group, or null when it gives no rank (warm-up, over 10 reps, no standard). */
export function bodoviSerije(v: Vjezba | undefined, s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc' | 'zagrijavanje'>, profil: Tko, kilaza: number | null, kada = new Date()): number | null {
  if (!v?.standard || v.kategorija === 'ostalo') return null;
  const x = vrijednostSerije(v, s, kilaza);
  return x === null || x <= 0 ? null : bodoviZaStandard(v.standard, x * v.faktor, profil.spol, kilaza, dob(profil.godinaRodjenja, kada));
}

// ---------------------------------------------------------------------------------------------------------------
// In the workout: what the next step takes on this exercise, today

export interface CiljUTreningu {
  /** The step a set of this workout already brought. */
  dosegnuto: RangInfo | null;
  /** The next step, when it is close enough to aim at today, with the set that brings it. */
  sljedeci: { info: RangInfo; kg?: number; ponavljanja?: number; sekunde?: number } | null;
}

/** How far above today's best a target may be to be worth showing: further off it is a dream, not a goal. */
const DOSEG = 1.12;

/**
 * The next rank step of the exercise's group, as a set of this exercise. With today's weight when that takes 10 reps or
 * fewer, otherwise the weight it takes at the planned reps. Nothing when the exercise is new, or when another exercise
 * of the group is so far ahead that this one won't move the rank today.
 */
export function ciljUTreningu(u: {
  v: Vjezba;
  kategorije: Partial<Record<RangKategorija, RangKategorije>>;
  /** All sets, this workout's too. */
  serije: Serija[];
  treningId: number;
  vjezbe: Map<string, Vjezba>;
  profil: Tko;
  kilaza: number | null;
  /** Today's planned weight and reps, and the smallest step in weight. */
  kg?: number;
  ponavljanja?: number;
  korak: number;
}): CiljUTreningu {
  const { v, profil, kilaza } = u;
  const prazno: CiljUTreningu = { dosegnuto: null, sljedeci: null };
  if (!v.standard || v.kategorija === 'ostalo') return prazno;
  const prije = u.kategorije[v.kategorija as RangKategorija]?.info.bodovi;
  if (prije === undefined) return prazno;
  const ove = u.serije.filter((s) => s.treningId === u.treningId);
  const danas = Math.max(0, ...ove.filter((s) => u.vjezbe.get(s.vjezbaId)?.kategorija === v.kategorija).map((s) => bodoviSerije(u.vjezbe.get(s.vjezbaId), s, profil, kilaza) ?? 0));
  const sada = Math.max(prije, danas);
  const dosegnuto = Math.floor(danas + 1e-9) > Math.floor(prije + 1e-9) ? rangIzBodova(danas) : null;

  const cilj = Math.floor(sada + 1e-9) + 1;
  if (cilj >= NAJVISE_BODOVA) return { dosegnuto, sljedeci: null };
  const potrebnoStandard = potrebnoZaBodove(v.standard, cilj, profil.spol, kilaza, dob(profil.godinaRodjenja));
  const najbolje = najboljePoVjezbi(u.serije.filter((s) => s.vjezbaId === v.id), u.vjezbe, new Date(Date.now() - PROZOR_DANA * 864e5), undefined, kilaza).get(v.id)?.vrijednost;
  if (potrebnoStandard === null || !najbolje || najbolje <= 0) return { dosegnuto, sljedeci: null };
  const potrebno = potrebnoStandard / v.faktor;
  const info = rangIzBodova(cilj + 1e-6);
  if (v.tip === 'vrijeme') {
    const sekunde = Math.ceil(potrebno);
    return { dosegnuto, sljedeci: sekunde <= najbolje * 1.25 ? { info, sekunde } : null };
  }
  if (v.tip === 'ponavljanja') {
    const ponavljanja = Math.ceil(potrebno - 1e-9);
    return { dosegnuto, sljedeci: ponavljanja <= najbolje + 3 ? { info, ponavljanja } : null };
  }
  if (potrebno > najbolje * DOSEG) return { dosegnuto, sljedeci: null };
  const saKilazom = u.kg ? Math.ceil(30 * (potrebno / u.kg - 1) - 1e-9) : Infinity;
  if (u.kg && saKilazom <= 10) return { dosegnuto, sljedeci: { info, kg: u.kg, ponavljanja: potrebno <= u.kg ? 1 : Math.max(2, saKilazom) } };
  const rep = Math.min(10, Math.max(1, u.ponavljanja ?? 6));
  const kg = Math.ceil(potrebno / (rep === 1 ? 1 : 1 + rep / 30) / u.korak - 1e-9) * u.korak;
  return { dosegnuto, sljedeci: { info, kg: Math.round(kg * 1e4) / 1e4, ponavljanja: rep } };
}

/** The step a typed set brings when it reaches at least this one (a big jump can pass a few), otherwise null. */
export function donosi(v: Vjezba, s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc'>, cilj: RangInfo, profil: Tko, kilaza: number | null): RangInfo | null {
  const b = (bodoviSerije(v, { ...s, zagrijavanje: false }, profil, kilaza) ?? 0) + 1e-6;
  return b >= Math.floor(cilj.bodovi + 1e-9) ? rangIzBodova(b) : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Before a rank drops: it stands on the best sets of the last 12 weeks, and those run out

/** How long before a drop it is announced. */
export const NAJAVA_DANA = 14;

export interface PadRanga {
  kategorija: RangKategorija;
  sada: RangInfo;
  poslije: RangInfo | null;
  /** The day the last set that holds the step falls out of the 12 weeks. */
  dan: Date;
  /** That set: doing it again keeps the rank. */
  serija: Serija;
}

/** The groups whose rank loses a step within two weeks unless something is done, the nearest first. */
export function padoviRanga(serije: Serija[], vjezbe: Map<string, Vjezba>, profil: Tko, kilaza: number | null, sada = new Date()): PadRanga[] {
  const od = sada.getTime() - PROZOR_DANA * 864e5;
  const poKategoriji = new Map<RangKategorija, { t: number; b: number; s: Serija }[]>();
  for (const s of serije) {
    const t = new Date(s.datum).getTime();
    if (t < od || t > sada.getTime()) continue;
    const v = vjezbe.get(s.vjezbaId);
    const b = bodoviSerije(v, s, profil, kilaza, sada);
    if (b === null) continue;
    const k = v!.kategorija as RangKategorija;
    poKategoriji.set(k, [...(poKategoriji.get(k) ?? []), { t, b, s }]);
  }
  const r: PadRanga[] = [];
  for (const [kategorija, sve] of poKategoriji) {
    const najbolji = Math.max(...sve.map((x) => x.b));
    const korak = Math.floor(najbolji + 1e-9);
    // Beginner III is the floor: nothing to lose there.
    if (korak === 0) continue;
    const drzi = sve.filter((x) => x.b + 1e-9 >= korak).reduce((a, x) => (x.t > a.t ? x : a));
    const kraj = drzi.t + PROZOR_DANA * 864e5;
    if (kraj - sada.getTime() > NAJAVA_DANA * 864e5) continue;
    const ostaje = sve.filter((x) => x.t > drzi.t).map((x) => x.b);
    r.push({ kategorija, sada: rangIzBodova(najbolji), poslije: ostaje.length ? rangIzBodova(Math.max(...ostaje)) : null, dan: new Date(kraj), serija: drzi.s });
  }
  return r.sort((a, b) => a.dan.getTime() - b.dan.getTime());
}

// ---------------------------------------------------------------------------------------------------------------
// The rank over time

export interface TockaRanga {
  datum: Date;
  /** Rank points: null while fewer than three groups had a result. */
  ukupno: number | null;
  kategorije: Partial<Record<RangKategorija, number>>;
}

/** At most this many points, so years of training are still a line and not a wall. */
const TOCAKA = 60;

/**
 * The rank as it stood week by week, each time from the 12 weeks before and the bodyweight of that time. The last point
 * is now, the same as everywhere else in the app. A group counts in the overall line from its start, with its first result:
 * joining the average later would bend the line down without anyone getting weaker.
 */
export function povijestRanga(serije: Serija[], vjezbe: Map<string, Vjezba>, profil: Tko, mjerenja: Mjerenje[], sada = new Date()): TockaRanga[] {
  const zapisi = serije.filter((s) => !s.zagrijavanje && vjezbe.get(s.vjezbaId)?.standard).map((s) => ({ t: new Date(s.datum).getTime(), s, v: vjezbe.get(s.vjezbaId)! }))
    .filter((x) => x.t <= sada.getTime()).sort((a, b) => a.t - b.t);
  if (!zapisi.length) return [];
  const sad = sada.getTime();
  const tjedana = Math.max(1, Math.ceil((sad - zapisi[0].t) / (7 * 864e5)));
  const razmak = Math.max(1, Math.ceil(tjedana / TOCAKA)) * 7 * 864e5;
  const trenuci: number[] = [];
  for (let t = sad; t > zapisi[0].t; t -= razmak) trenuci.unshift(t);
  if (!trenuci.length) trenuci.push(sad);
  const poredana = [...mjerenja].sort((a, b) => a.datum.localeCompare(b.datum));
  let od = 0;
  let doKraja = 0;
  let m = 0;
  const tocke = trenuci.map((t) => {
    while (doKraja < zapisi.length && zapisi[doKraja].t <= t) doKraja++;
    while (od < doKraja && zapisi[od].t < t - PROZOR_DANA * 864e5) od++;
    while (m < poredana.length && new Date(poredana[m].datum).getTime() <= t) m++;
    // From before the first weighing the first one stands in.
    const kilaza = prosjekKilaze(poredana.slice(0, m)) ?? prvaVrijednost(poredana, 'kg');
    const kategorije: TockaRanga['kategorije'] = {};
    for (let i = od; i < doKraja; i++) {
      const { s, v } = zapisi[i];
      const b = bodoviSerije(v, s, profil, kilaza, new Date(t));
      if (b === null) continue;
      const k = v.kategorija as RangKategorija;
      if (b > (kategorije[k] ?? -1)) kategorije[k] = b;
    }
    return { datum: new Date(t), kategorije };
  });
  const prva = RANG_KATEGORIJE.map((k) => tocke.findIndex((t) => t.kategorije[k] !== undefined));
  return tocke.map((t, i) => {
    const sve = RANG_KATEGORIJE.flatMap((k, n) => (i < prva[n] ? tocke[prva[n]] : t).kategorije[k] ?? []);
    return { ...t, ukupno: Object.keys(t.kategorije).length < 3 ? null : sve.reduce((a, b) => a + b, 0) / sve.length };
  });
}
