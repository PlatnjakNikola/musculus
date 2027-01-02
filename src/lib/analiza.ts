import { jedinicaZa, LB, tezina } from './jedinice';
import type { Profil, RangKategorija, Serija, Standard, Vjezba, Jedinica } from '../types';
import { bodoviZaStandard, dots, NAJVISE_BODOVA, potrebnoZaBodove, procjena1RM, rangIzBodova, type RangInfo } from './rang';
import { dob } from './vrijeme';
import { br, mn } from './format';
import { prevedi } from './jezik';

export const RANG_KATEGORIJE: RangKategorija[] = ['noge', 'kuk', 'potisak', 'iznad', 'vuca', 'trup'];
export const PROZOR_DANA = 84; // 12 weeks

/**
 * An assisted set as strict reps: the load actually lifted (bodyweight minus help) through Epley, back over bodyweight.
 * Without help it is just the reps. Below zero means "not a strict rep yet", but it still grows as the help shrinks.
 */
export function bezPomoci(ponavljanja: number, pomoc: number, kilaza: number): number {
  return 30 * (((kilaza - pomoc) * (1 + Math.min(ponavljanja, 15) / 30)) / kilaza - 1);
}

/**
 * The comparable value of one set: estimated 1RM, reps or seconds. An assisted set needs bodyweight to compare,
 * so without it the set does not count. One done on another machine is not comparable with anything.
 */
export function vrijednostSerije(v: Vjezba, s: Pick<Serija, 'kg' | 'ponavljanja' | 'sekunde' | 'pomoc' | 'zagrijavanje' | 'drugaSprava'>, kilaza?: number | null): number | null {
  if (s.zagrijavanje || s.drugaSprava) return null;
  if (v.tip === 'kg') return s.kg && s.ponavljanja ? procjena1RM(s.kg, s.ponavljanja) : null;
  if (v.tip === 'ponavljanja') {
    if (!s.ponavljanja || s.ponavljanja <= 0) return null;
    if (!s.pomoc) return s.ponavljanja;
    return kilaza ? bezPomoci(s.ponavljanja, s.pomoc, kilaza) : null;
  }
  return s.sekunde && s.sekunde > 0 ? s.sekunde : null;
}

export interface Najbolje {
  vrijednost: number;
  serija: Serija;
}

/** The heaviest set (then most reps, then longest hold), for exercises whose sets have no 1RM estimate. */
export function najtezaSerija(serije: Serija[]): Serija {
  const tezina = (s: Serija) => [s.kg ?? 0, s.ponavljanja ?? 0, s.sekunde ?? 0];
  return serije.reduce((a, s) => {
    const [x, y] = [tezina(a), tezina(s)];
    return y[0] > x[0] || (y[0] === x[0] && (y[1] > x[1] || (y[1] === x[1] && y[2] > x[2]))) ? s : a;
  });
}

export function najboljePoVjezbi(serije: Serija[], vjezbe: Map<string, Vjezba>, od?: Date, doDatuma?: Date, kilaza?: number | null): Map<string, Najbolje> {
  const r = new Map<string, Najbolje>();
  for (const s of serije) {
    const d = new Date(s.datum);
    if (od && d < od) continue;
    if (doDatuma && d >= doDatuma) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v) continue;
    const val = vrijednostSerije(v, s, kilaza);
    if (val === null) continue;
    const stara = r.get(s.vjezbaId);
    if (!stara || val > stara.vrijednost) r.set(s.vjezbaId, { vrijednost: val, serija: s });
  }
  return r;
}

export interface RangKategorije {
  kategorija: RangKategorija;
  info: RangInfo;
  vjezbaId: string;
  vrijednost: number;
}

/** Each category takes the best score of any of its exercises in the last 12 weeks. */
export function rangoviKategorija(
  serije: Serija[],
  vjezbe: Map<string, Vjezba>,
  profil: Pick<Profil, 'spol' | 'godinaRodjenja'>,
  kilaza: number | null,
  sada = new Date()
): Partial<Record<RangKategorija, RangKategorije>> {
  const od = new Date(sada.getTime() - PROZOR_DANA * 864e5);
  const najbolje = najboljePoVjezbi(serije, vjezbe, od, undefined, kilaza);
  const godine = dob(profil.godinaRodjenja, sada);
  const r: Partial<Record<RangKategorija, RangKategorije>> = {};
  for (const [id, n] of najbolje) {
    const v = vjezbe.get(id)!;
    // An assisted best that is not one strict rep yet has no rank.
    if (!v.standard || v.kategorija === 'ostalo' || n.vrijednost <= 0) continue;
    const b = bodoviZaStandard(v.standard, n.vrijednost * v.faktor, profil.spol, kilaza, godine);
    if (b === null) continue;
    const kat = v.kategorija as RangKategorija;
    if (!r[kat] || b > r[kat]!.info.bodovi) r[kat] = { kategorija: kat, info: rangIzBodova(b), vjezbaId: id, vrijednost: n.vrijednost };
  }
  return r;
}

/** Average of the groups that have a result. Needs at least three, so one strong plank can't make you Titan. */
export function ukupniRang(kategorije: Partial<Record<RangKategorija, RangKategorije>>): RangInfo | null {
  const vrijednosti = Object.values(kategorije).filter(Boolean) as RangKategorije[];
  if (vrijednosti.length < 3) return null;
  const prosjek = vrijednosti.reduce((a, k) => a + k.info.bodovi, 0) / vrijednosti.length;
  return rangIzBodova(prosjek);
}

export function najslabija(kategorije: Partial<Record<RangKategorija, RangKategorije>>): RangKategorije | null {
  const v = Object.values(kategorije).filter(Boolean) as RangKategorije[];
  if (v.length < 2) return null;
  return v.reduce((a, b) => (b.info.bodovi < a.info.bodovi ? b : a));
}

/** Targets round up to the next half kilo (or whole pound), so doing exactly that is always enough. */
const gore = (kg: number, j: Jedinica) => (j === 'lbs' ? `${Math.ceil(kg / LB - 1e-6)} lbs` : `${br(Math.ceil(kg * 2 - 1e-9) / 2)} kg`);

/** What it takes to reach the next step in a category, in the terms of its best exercise. */
export function kolikoFali(
  rk: RangKategorije,
  v: Vjezba,
  profil: Pick<Profil, 'spol' | 'godinaRodjenja'>,
  kilaza: number | null
): { cilj: string; tekst: string; serija: string } | null {
  if (!v.standard) return null;
  const ciljBodovi = Math.floor(rk.info.bodovi) + 1;
  if (ciljBodovi >= NAJVISE_BODOVA) return null;
  const cilj = rangIzBodova(ciljBodovi).naziv;
  const potrebno = potrebnoZaBodove(v.standard, ciljBodovi, profil.spol, kilaza, dob(profil.godinaRodjenja));
  if (potrebno === null) return null;
  const zaVjezbu = potrebno / v.faktor;
  if (v.tip === 'vrijeme') return { cilj, serija: `${Math.ceil(zaVjezbu)} s`, tekst: prevedi('{0}: {1} s. Now {2} s.', v.naziv, Math.ceil(zaVjezbu), Math.round(rk.vrijednost)) };
  if (v.tip === 'ponavljanja') return { cilj, serija: `${mn(Math.ceil(zaVjezbu), 'rep')}`, tekst: prevedi('{0}: {1}. Now {2}.', v.naziv, mn(Math.ceil(zaVjezbu), 'rep'), Math.round(rk.vrijednost)) };
  const zaPet = zaVjezbu / (1 + 5 / 30);
  const poRuci = v.poRuci ? prevedi(' per dumbbell') : '';
  const j = jedinicaZa(v);
  const serija = `${gore(zaPet, j)} × 5`;
  return { cilj, serija, tekst: prevedi('{0}: 1RM {1}{2}, for example {3}. Now {4}.', v.naziv, gore(zaVjezbu, j), poRuci, serija, j === 'kg' ? `${br(Math.round(rk.vrijednost * 2) / 2)} kg` : tezina(rk.vrijednost, v, 0)) };
}

/** Best equivalent 1RM per standard lift (for DOTS and trophies). */
export function najboljiStandardi(serije: Serija[], vjezbe: Map<string, Vjezba>, od?: Date, kilaza?: number | null): Partial<Record<Standard, number>> {
  const r: Partial<Record<Standard, number>> = {};
  for (const [id, n] of najboljePoVjezbi(serije, vjezbe, od, undefined, kilaza)) {
    const v = vjezbe.get(id)!;
    if (!v.standard || n.vrijednost <= 0) continue;
    const ekv = n.vrijednost * v.faktor;
    if ((r[v.standard] ?? 0) < ekv) r[v.standard] = ekv;
  }
  return r;
}

export function dotsBodovi(st: Partial<Record<Standard, number>>, kilaza: number | null, spol: Profil['spol']): number | null {
  if (!kilaza || !st.bench || !st.squat || !st.deadlift) return null;
  return dots(st.bench + st.squat + st.deadlift, kilaza, spol);
}

export interface Rekord {
  vjezbaId: string;
  staro: number | null;
  novo: number;
  serija: Serija;
}

/** Personal records set in one workout, compared with everything before it. */
export function rekordiUTreningu(treningId: number, sveSerije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): Rekord[] {
  const ove = sveSerije.filter((s) => s.treningId === treningId);
  if (ove.length === 0) return [];
  const pocetak = new Date(Math.min(...ove.map((s) => new Date(s.datum).getTime())));
  const prije = najboljePoVjezbi(sveSerije.filter((s) => s.treningId !== treningId), vjezbe, undefined, pocetak, kilaza);
  const sad = najboljePoVjezbi(ove, vjezbe, undefined, undefined, kilaza);
  const r: Rekord[] = [];
  for (const [id, n] of sad) {
    const staro = prije.get(id)?.vrijednost ?? null;
    // The first time an exercise is done is not a record, there is nothing to beat yet.
    if (staro !== null && n.vrijednost > staro + 1e-9) r.push({ vjezbaId: id, staro, novo: n.vrijednost, serija: n.serija });
  }
  return r.sort((a, b) => b.novo / (b.staro || 1) - a.novo / (a.staro || 1));
}

/** The sets of one workout that were a personal record the moment they were done: better than all before, that day too. */
export function rekordneSerije(treningId: number, sveSerije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): Set<number> {
  const ove = sveSerije.filter((s) => s.treningId === treningId).sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : (a.id ?? 0) - (b.id ?? 0)));
  const r = new Set<number>();
  if (!ove.length) return r;
  const najbolje = najboljePoVjezbi(sveSerije.filter((s) => s.treningId !== treningId), vjezbe, undefined, new Date(ove[0].datum), kilaza);
  const granica = new Map([...najbolje].map(([id, n]) => [id, n.vrijednost]));
  for (const s of ove) {
    const v = vjezbe.get(s.vjezbaId);
    const vrijednost = v ? vrijednostSerije(v, s, kilaza) : null;
    const staro = granica.get(s.vjezbaId);
    if (vrijednost === null || staro === undefined || vrijednost <= staro + 1e-9) continue;
    granica.set(s.vjezbaId, vrijednost);
    if (s.id !== undefined) r.add(s.id);
  }
  return r;
}

/** The best of a workout's records, as the first of `rekordiUTreningu`, and how many there were. */
export interface RekordTreninga { vjezbaId: string; serija: Serija; koliko: number }

/** The workouts that set a personal record, by the same rule as `rekordiUTreningu`, in one pass over the whole history. */
export function treninziSRekordom(sveSerije: Serija[], vjezbe: Map<string, Vjezba>, kilaza?: number | null): Map<number, RekordTreninga> {
  const poTreningu = new Map<number, Serija[]>();
  for (const s of sveSerije) {
    const ove = poTreningu.get(s.treningId);
    if (ove) ove.push(s); else poTreningu.set(s.treningId, [s]);
  }
  const redom = [...poTreningu].map(([id, serije]) => ({ id, serije, od: serije.reduce((a, s) => (s.datum < a ? s.datum : a), serije[0].datum) }))
    .sort((a, b) => (a.od < b.od ? -1 : a.od > b.od ? 1 : 0));
  const najbolje = new Map<string, number>();
  const r = new Map<number, RekordTreninga>();
  for (const t of redom) {
    let najveci = 0;
    for (const [vjezbaId, n] of najboljePoVjezbi(t.serije, vjezbe, undefined, undefined, kilaza)) {
      const staro = najbolje.get(vjezbaId);
      if (staro !== undefined && n.vrijednost > staro + 1e-9) {
        const koliko = (r.get(t.id)?.koliko ?? 0) + 1;
        const omjer = n.vrijednost / (staro || 1);
        r.set(t.id, omjer > najveci || koliko === 1 ? { vjezbaId, serija: n.serija, koliko } : { ...r.get(t.id)!, koliko });
        najveci = Math.max(najveci, omjer);
      }
      if (staro === undefined || n.vrijednost > staro) najbolje.set(vjezbaId, n.vrijednost);
    }
  }
  return r;
}
