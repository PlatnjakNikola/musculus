import type { Serija, Vjezba } from '../types';
import { najboljePoVjezbi, vrijednostSerije } from './analiza';
import { najmanje, VISAK_ZA_PR, type CiljDana, type StavkaDana } from './danas';
import { XP } from './xp';
import { nadjiZnacku, ZNACKE, type Znacka, type ZnackaKontekst } from './znacke';

/**
 * What stands under today's workout as "Up for grabs": only what this workout, with its own exercises, can really bring,
 * the rarest first. One big prize at most (the league itself, a higher league, a whole new rank, a badge) and two small ones beside it.
 */
export type MalaNagrada =
  | { vrsta: 'znacka'; znacka: Znacka }
  | { vrsta: 'tjedan'; tjedno: number }
  | { vrsta: 'svjetlo'; xp: number }
  | { vrsta: 'pr'; stavka: StavkaDana; kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number }
  | { vrsta: 'korak'; cilj: CiljDana }
  | { vrsta: 'kg'; stavka: StavkaDana; vise: number };

export interface Nagrade {
  /** The badge that gets the big card, when neither a boss nor a new rank takes it. */
  znacka: Znacka | null;
  male: MalaNagrada[];
}

/** A set brings about this much XP even when it isn't close to failure: a promised light must not stay dark. */
const XP_PO_SERIJI = XP.poSeriji * 0.6;

export function nagradeDana(u: {
  stavke: StavkaDana[];
  /** The big prize already taken: this workout opens the league, its boss waits, or a rank is close (ciljeviDana). */
  velika: { otvaraLigu?: boolean; boss: boolean; cilj: CiljDana | null };
  /** Small rank steps of today, by exercise. */
  koraci: Map<string, CiljDana>;
  serije: Serija[];
  vjezbe: Map<string, Vjezba>;
  kilaza: number | null;
  /** Badges now, and what counts for them once this workout is done. */
  imaZnacke: ReadonlySet<string>;
  poslije: Pick<ZnackaKontekst, 'brojTreninga' | 'nizTjedana'>;
  ovajTjedan: number;
  tjedno: number;
  /** Null until the league opens. */
  liga: { divizija: number; xp: number; velicina: number } | null;
}): Nagrade {
  const { stavke, velika } = u;
  const znacka = znackaDana(u);
  const uzeta = !!velika.otvaraLigu || velika.boss || !!velika.cilj;
  const male: MalaNagrada[] = [];
  if (znacka && uzeta) male.push({ vrsta: 'znacka', znacka });
  // The first full week is a badge of its own, so it isn't said twice.
  if (u.tjedno > 1 && u.ovajTjedan === u.tjedno - 1 && znacka?.id !== 'prvi_tjedan') male.push({ vrsta: 'tjedan', tjedno: u.tjedno });
  // While a boss waits no points are collected, and the last bar of a league wakes the boss instead of a light.
  const doSvjetla = u.liga ? u.liga.velicina - u.liga.xp : 0;
  const donosi = XP.trening + stavke.reduce((z, s) => z + s.pv.serije, 0) * XP_PO_SERIJI;
  if (u.liga && !velika.boss && u.liga.divizija < 2 && doSvjetla > 0 && doSvjetla <= donosi) male.push({ vrsta: 'svjetlo', xp: Math.ceil(doSvjetla) });

  // One prize an exercise: the big one has already spoken for its own.
  const zauzete = new Set(velika.cilj ? [velika.cilj.stavka.v.id] : []);
  const najbolje = najboljePoVjezbi(u.serije, u.vjezbe, undefined, undefined, u.kilaza);
  const prvi = stavke.flatMap((s) => {
    const prije = najbolje.get(s.v.id)?.vrijednost;
    if (prije === undefined || zauzete.has(s.v.id)) return [];
    const n = najmanje(s, (x) => (vrijednostSerije(s.v, { ...x, zagrijavanje: false }, u.kilaza) ?? -Infinity) > prije + 1e-9, VISAK_ZA_PR);
    return n ? [{ s, ...n }] : [];
  }).sort((a, b) => Number(a.s.v.tip === 'vrijeme') - Number(b.s.v.tip === 'vrijeme') || a.visak - b.visak)[0];
  if (prvi) { male.push({ vrsta: 'pr', stavka: prvi.s, ...prvi.x }); zauzete.add(prvi.s.v.id); }
  for (const c of u.koraci.values()) if (!zauzete.has(c.stavka.v.id)) { male.push({ vrsta: 'korak', cilj: c }); zauzete.add(c.stavka.v.id); }
  for (const s of stavke) {
    const vise = s.v.tip === 'kg' && s.kg && s.proslo ? Math.round((s.kg - s.proslo.kg) * 100) / 100 : 0;
    if (vise > 0 && !zauzete.has(s.v.id)) { male.push({ vrsta: 'kg', stavka: s, vise }); zauzete.add(s.v.id); }
  }
  return { znacka: uzeta ? null : znacka, male: male.slice(0, 2) };
}

/** The badge finishing this workout brings, whatever is lifted in it; the rarest when there are more. */
function znackaDana(u: { imaZnacke: ReadonlySet<string>; poslije: Pick<ZnackaKontekst, 'brojTreninga' | 'nizTjedana'>; ovajTjedan: number; tjedno: number }): Znacka | null {
  const { brojTreninga, nizTjedana } = u.poslije;
  const donosi = ZNACKE.filter((z) => {
    if (u.imaZnacke.has(z.id)) return false;
    const [vrsta, n] = z.id.split('_');
    if (vrsta === 'niz') return nizTjedana >= Number(n);
    if (vrsta === 'treninga') return brojTreninga >= Number(n);
    return z.id === 'prvi_trening' || (z.id === 'prvi_tjedan' && u.ovajTjedan + 1 >= u.tjedno);
  });
  // In a person's first weeks two can come at once: the larger number, then the full week, then the first workout.
  const tezina = (id: string) => Number(id.split('_')[1]) || (id === 'prvi_tjedan' ? 3 : 1);
  const id = donosi.map((z) => z.id).sort((a, b) => tezina(b) - tezina(a))[0];
  return id ? nadjiZnacku(id) ?? null : null;
}
