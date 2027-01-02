import type { Jedinica, PlanVjezba, Profil, Serija, Vjezba } from '../types';
import { imaDaljinu, izMetara, jedinicaDaljine, krivaDaljina, uMetre } from './daljina';
import { kilazaIzPostotka } from './faze';
import { br, parseBroj, uMinutama } from './format';
import { broj, izKg, jedinicaZa, procitajTezinu } from './jedinice';
import { korak, prijedlogIzProslih, type Prijedlog } from './progresija';
import { procjena1RM } from './rang';
import { naporSerije, type Napor } from './rpe';
import { NAJVISE_KG, NAJVISE_POMOCI, type Vrijednosti } from './sumnja';
import { brojDropova, kilazaDropa } from './tok';
import type { Polje } from './tipkovnica';
import { jeSlozena, najlaksaZagrijavanja, preostalaRampa, rampaDo } from './zagrijavanje';
import { rijec } from './jezik';
import { prevedi } from './jezik';

/** The boxes of a set. */
export type Kutija = 'kg' | 'rep' | 'sek' | 'dalj' | 'pomoc';
/** A warm-up set, a working one, or a drop after the last. */
export type VrstaReda = 'zag' | 'radna' | 'drop';
/** What is typed into a set that isn't done yet, as typed. A box missing here shows its suggestion in grey. */
export type Nacrt = Partial<Record<Kutija, string>> & { napor?: Napor };
/** The sets still to come of one exercise, by kind, in order. */
export type Nacrti = Record<VrstaReda, Nacrt[]>;
export const bezNacrta = (): Nacrti => ({ zag: [], radna: [], drop: [] });

/** A warm-up set still to be done; without a weight when there is nothing to work it out from. */
export interface PlanZag { kg?: number; ponavljanja: number }

/** One row of an exercise: a set that is done, or one still to come. */
export interface Red {
  /** Stays the same when the set gets done, so its row does too. */
  kljuc: string;
  vrsta: VrstaReda;
  /** Its place among all rows of its kind. */
  i: number;
  /** Its place among those still to come; -1 when done. */
  n: number;
  /** "W", "D" or the number of the working set. */
  oznaka: string;
  s?: Serija;
  /** What it suggests, in grey. */
  sivo: Partial<Record<Kutija, string>>;
  /** As many reps as possible. */
  amrap?: boolean;
  /** The same set last time. */
  prosla?: Serija;
}

export interface VjezbaTreninga {
  j: number;
  pv: PlanVjezba;
  v: Vjezba;
  jed: Jedinica;
  minute: boolean;
  kutije: Kutija[];
  /** Holds and cardio aren't rated. */
  ocjenjuje: boolean;
  redovi: Red[];
  /** The warm-up sets still to come. */
  zag: PlanZag[];
  /** Working sets done. */
  radnih: number;
  gotova: boolean;
  savjet: Prijedlog;
  /** The most for one rep: entered, or worked out from the history. */
  jedanRM: number | null;
  /** The plan asks for a share of the 1RM. */
  naPostotku: boolean;
  /** The weight the first working set is worked out from. */
  ciljnaKg?: number;
  /** Every weight this exercise was done with, for one that reads the same in another unit. */
  ranije: Serija[];
}

const POLJA: Record<Kutija, Polje> = {
  kg: { najvise: 6, decimale: true }, pomoc: { najvise: 5, decimale: true },
  rep: { najvise: 3, decimale: false }, sek: { najvise: 4, decimale: false }, dalj: { najvise: 6, decimale: true }
};
export const poljeKutije = (k: Kutija, minute: boolean): Polje => (k === 'sek' && minute ? { decimale: true, najvise: 5 } : POLJA[k]);

/** The most reps one set can have; more is a typo. */
const NAJVISE_PON = 100;
/** A tapped number makes a warm-up of half the weight for this many reps. */
const PON_ZAGRIJAVANJA = 10;

const uKutiju = (n: number) => br(Math.round(n * 100) / 100, 2);

/** A set's numbers as the boxes show them. */
export function uKutije(s: Vrijednosti, x: Pick<VjezbaTreninga, 'v' | 'jed' | 'minute' | 'kutije'>): Partial<Record<Kutija, string>> {
  const r: Partial<Record<Kutija, string>> = {};
  for (const k of x.kutije) {
    r[k] = k === 'kg' ? broj(s.kg, x.jed) : k === 'pomoc' ? broj(s.pomoc, x.jed) : k === 'dalj' ? izMetara(s.metara, x.v)
      : k === 'rep' ? (s.ponavljanja ? String(s.ponavljanja) : '') : s.sekunde ? (x.minute ? uKutiju(s.sekunde / 60) : String(s.sekunde)) : '';
  }
  return r;
}

/**
 * Everything the screen shows of one exercise of the running workout: its done sets, then what is still to come, with the
 * number every box suggests. `zag`: the warm-up sets as someone changed them; without it they are worked out.
 */
export function sloziVjezbu(u: {
  j: number; pv: PlanVjezba; v: Vjezba;
  profil: Pick<Profil, 'maksimumi' | 'zagSerije' | 'ocjenjivanje'>;
  /** Its sets of this workout, in the order they were done. */
  ove: Serija[];
  /** Its working sets of the last workouts, newest first, and all its sets ever. */
  prosli: Serija[][]; ranije: Serija[];
  zag?: PlanZag[]; preskocena: boolean; sada?: number;
  /** A lighter weight was suggested, and last time's was picked instead. */
  ostaje?: boolean;
}): VjezbaTreninga {
  const { j, pv, v } = u;
  const jed = jedinicaZa(v), minute = uMinutama(v);
  const kutije: Kutija[] = v.tip === 'kg' ? ['kg', 'rep'] : v.tip === 'vrijeme' ? (imaDaljinu(v) ? ['sek', 'dalj'] : ['sek']) : v.pomoc ? ['pomoc', 'rep'] : ['rep'];
  const x = { v, jed, minute, kutije };
  const zagrijane = u.ove.filter((s) => s.zagrijavanje), radne = u.ove.filter((s) => !s.zagrijavanje && !s.drop), dropovi = u.ove.filter((s) => s.drop);
  const predlozeno = prijedlogIzProslih(v, pv, u.prosli, u.sada);
  const savjet = u.ostaje && predlozeno.manje ? { ...predlozeno.manje.ostani, manje: predlozeno.manje } : predlozeno;
  const prosle = (u.prosli[0] ?? []).filter((s) => !s.drop), prosliDrop = (u.prosli[0] ?? []).filter((s) => s.drop);

  const najbolji = u.ranije.reduce((a, s) => (s.zagrijavanje || s.drop || !!s.drugaSprava !== !!pv.drugaSprava || !s.kg || !s.ponavljanja ? a : Math.max(a, procjena1RM(s.kg, s.ponavljanja) ?? 0)), 0);
  const jedanRM = (pv.drugaSprava ? undefined : u.profil.maksimumi?.[v.id]) ?? (najbolji || null);
  const cilj = (i: number): { kg?: number; ponavljanja: number; amrap: boolean } | null => {
    const set = pv.setovi?.[i], posto = set?.posto ?? pv.posto, zadnja = i === pv.serije - 1;
    if (v.tip !== 'kg' || (!posto && !(pv.amrap && zadnja))) return null;
    return { kg: posto ? kilazaIzPostotka(posto, jedanRM, korak(v)) ?? undefined : undefined, ponavljanja: set?.ponavljanja ?? pv.repMin, amrap: set ? !!set.amrap : !!pv.amrap && zadnja };
  };
  /** What working set i suggests: the plan's percentage, else the last set of today, else the progression from last time. */
  const sivaRadna = (i: number) => {
    const c = cilj(i), osnova: Vrijednosti = radne.at(-1) ?? savjet;
    return uKutije(c?.kg ? { kg: c.kg, ponavljanja: c.amrap ? undefined : c.ponavljanja } : c?.amrap ? { kg: osnova.kg } : osnova, x);
  };

  // Every compound lift starts with its warm-up sets, worked out from today's weight; with a barbell and nothing to work from, 10 with the lightest it can be.
  const ciljnaKg = cilj(0)?.kg ?? savjet.kg;
  const rampa: PlanZag[] = u.zag ?? (!jeSlozena(v) || radne.length > 0 || u.profil.zagSerije === false ? []
    : preostalaRampa(ciljnaKg ? rampaDo(ciljnaKg, v) : v.oprema === 'sipka' ? [{ kg: najlaksaZagrijavanja(v), ponavljanja: PON_ZAGRIJAVANJA }] : [], zagrijane));

  const red = (vrsta: VrstaReda, i: number, n: number, ostalo: Pick<Red, 'sivo'> & Partial<Red>): Red =>
    ({ kljuc: `${vrsta}-${i}`, vrsta, i, n, oznaka: vrsta === 'zag' ? 'W' : vrsta === 'drop' ? 'D' : String(i + 1), ...ostalo });
  const gotove = u.ove.map((s): Red => {
    const [vr, popis] = s.zagrijavanje ? ['zag' as const, zagrijane] : s.drop ? ['drop' as const, dropovi] : ['radna' as const, radne], i = popis.indexOf(s);
    return red(vr, i, -1, { s, sivo: {}, prosla: vr === 'radna' ? prosle[i] : vr === 'drop' ? prosliDrop[i] : undefined });
  });
  const ceka = <T>(koliko: number, f: (n: number) => T) => Array.from({ length: Math.max(0, koliko) }, (_, n) => f(n));
  let dropKg = (dropovi.at(-1) ?? radne.at(-1))?.kg ?? ciljnaKg;
  const redovi = [
    ...gotove,
    ...rampa.map((z, n) => red('zag', zagrijane.length + n, n, { sivo: uKutije(z, x) })),
    ...ceka(pv.serije - radne.length, (n) => { const i = radne.length + n; return red('radna', i, n, { sivo: sivaRadna(i), amrap: cilj(i)?.amrap, prosla: prosle[i] }); }),
    ...ceka(brojDropova(pv, v) - dropovi.length, (n) => {
      const i = dropovi.length + n;
      dropKg = dropKg ? kilazaDropa(dropKg, korak(v)) : undefined;
      return red('drop', i, n, { sivo: uKutije({ kg: dropKg, ponavljanja: prosliDrop[i]?.ponavljanja }, x), prosla: prosliDrop[i] });
    })
  ];
  return {
    j, pv, v, jed, minute, kutije, redovi, savjet, jedanRM, ciljnaKg, zag: rampa, ranije: u.ranije,
    ocjenjuje: v.tip !== 'vrijeme' && u.profil.ocjenjivanje !== 'bez',
    radnih: radne.length,
    gotova: u.preskocena || !redovi.some((r) => !r.s && r.vrsta !== 'zag'),
    naPostotku: v.tip === 'kg' && (!!pv.setovi?.length || !!pv.posto)
  };
}

/** The rows of an exercise still to be done; a skipped one has none, and a warm-up left over after the last set doesn't count. */
export const preostali = (x: VjezbaTreninga): Red[] => (x.gotova ? [] : x.redovi.filter((r) => !r.s));

/** What a box shows: what's typed, else the saved number, else the suggestion. */
export const tekstKutije = (x: VjezbaTreninga, r: Red, k: Kutija, nacrt?: Nacrt): string => nacrt?.[k] ?? (r.s ? uKutije(r.s, x)[k] : r.sivo[k]) ?? '';
export const naporReda = (r: Red, nacrt?: Nacrt): Napor | null => nacrt?.napor ?? (r.s ? naporSerije(r.s) : null);

/** The weight of a set as it stands in its box, in kilos. */
export const kgReda = (x: VjezbaTreninga, r: Red, nacrt?: Nacrt) => (x.v.tip === 'kg' ? kgIzKutije(tekstKutije(x, r, 'kg', nacrt), x) : undefined);

/** The warm-up set a tap on a number makes: half of that set's weight, never less than it can be; without a weight half its reps. */
export function zagrijavanjeZa(x: VjezbaTreninga, r: Red, nacrt?: Nacrt): PlanZag {
  if (x.v.tip !== 'kg') return { ponavljanja: Math.max(1, Math.round((parseBroj(tekstKutije(x, r, 'rep', nacrt)) ?? PON_ZAGRIJAVANJA) / 2)) };
  const kg = kgReda(x, r, nacrt);
  if (!kg) return { ponavljanja: PON_ZAGRIJAVANJA };
  const k = korak(x.v);
  return { kg: Math.max(najlaksaZagrijavanja(x.v), Math.floor((kg * 0.5) / k + 1e-6) * k), ponavljanja: PON_ZAGRIJAVANJA };
}

/** The weight in a box, in kilos. */
function kgIzKutije(tekst: string, x: VjezbaTreninga, prije?: number): number | undefined {
  const n = parseBroj(tekst);
  return n === undefined ? undefined : procitajTezinu(n, x.jed, prije, x.ranije.map((s) => s.kg));
}

/** The set as its boxes say, or the box to go to and why: without a word when it's only empty. */
export function procitajRed(x: VjezbaTreninga, r: Red, nacrt?: Nacrt): { serija: Vrijednosti } | { kutija: Kutija; greska?: string } {
  const { v, jed, minute } = x, t = (k: Kutija) => tekstKutije(x, r, k, nacrt);
  if (v.tip === 'vrijeme') {
    const n = parseBroj(t('sek')), d = x.kutije.includes('dalj') ? parseBroj(t('dalj')) : undefined;
    const metara = d ? uMetre(d, v, r.s?.metara) : undefined;
    // The time, the distance, or both.
    if (!n && metara) return { serija: { sekunde: undefined, metara } };
    if (n === undefined) return { kutija: 'sek' };
    const sekunde = Math.round(minute ? n * 60 : n);
    if (sekunde < 1) return { kutija: 'sek', greska: minute ? prevedi('At least a minute.') : prevedi('At least 1 second.') };
    if (sekunde > (minute ? 6 * 3600 : 3600)) return { kutija: 'sek', greska: prevedi('Up to {0} at a time.', minute ? prevedi('6 hours') : prevedi('3600 seconds')) };
    const serija = { sekunde, metara }, krivo = metara ? krivaDaljina(serija, v) : null;
    return krivo ? { kutija: 'dalj', greska: krivo } : { serija };
  }
  const kg = v.tip === 'kg' ? kgIzKutije(t('kg'), x, r.s?.kg) : undefined;
  if (v.tip === 'kg') {
    if (kg === undefined) return { kutija: 'kg' };
    if (kg <= 0) return { kutija: 'kg', greska: prevedi('The weight can\'t be 0.') };
    if (kg > NAJVISE_KG) return { kutija: 'kg', greska: prevedi('Over {0} {1} can\'t be right: check the number.', Math.round(izKg(NAJVISE_KG, jed)), jed) };
  }
  // Help is optional: empty or 0 is a strict set. Saving undefined also clears help from an edited set.
  const pomoc = v.pomoc && v.tip !== 'kg' ? procitajTezinu(parseBroj(t('pomoc')), jed, r.s?.pomoc, x.ranije.map((s) => s.pomoc)) || undefined : undefined;
  if (pomoc && pomoc > NAJVISE_POMOCI) return { kutija: 'pomoc', greska: prevedi('Up to {0} {1} of assistance.', Math.round(izKg(NAJVISE_POMOCI, jed)), jed) };
  const ponavljanja = parseBroj(t('rep'));
  if (ponavljanja === undefined) return { kutija: 'rep' };
  if (ponavljanja < 1) return { kutija: 'rep', greska: prevedi('At least 1 rep.') };
  if (ponavljanja > NAJVISE_PON) return { kutija: 'rep', greska: prevedi('Up to {0} reps in one set.', NAJVISE_PON) };
  return { serija: v.tip === 'kg' ? { kg, ponavljanja } : { ponavljanja, pomoc } };
}

/** The set as the rest bar names it: "42.5 kg × 8", "12 reps", "45 s". */
export function opisReda(x: VjezbaTreninga, r: Red, nacrt?: Nacrt): string {
  const t = (k: Kutija) => tekstKutije(x, r, k, nacrt);
  if (x.v.tip === 'vrijeme') return [t('sek') && `${t('sek')} ${x.minute ? 'min' : 's'}`, t('dalj') && `${t('dalj')} ${jedinicaDaljine(x.v)}`].filter(Boolean).join(', ');
  const rep = t('rep');
  if (x.v.tip !== 'kg') return rep ? `${rep} ${rijec(+rep, 'rep')}` : '';
  return t('kg') ? `${t('kg')} ${x.jed}${rep ? ` × ${rep}` : ''}` : rep ? `${rep} ${rijec(+rep, 'rep')}` : '';
}

/** The workout as the database has it, less what was just deleted and with what was just saved: the screen doesn't wait for the live data to come round. */
export function prekrij(serije: Serija[], prekriveno: ReadonlyMap<number, Serija | null>): Serija[] {
  if (!prekriveno.size) return serije;
  const r = serije.flatMap((s) => { const n = prekriveno.get(s.id!); return n === null ? [] : [n ?? s]; });
  const ima = new Set(serije.map((s) => s.id));
  for (const [id, s] of prekriveno) if (s && !ima.has(id)) r.push(s);
  return r;
}
const isto = (a: Serija, b: Serija) => (['kg', 'ponavljanja', 'sekunde', 'metara', 'pomoc', 'rir', 'rpe', 'ocjena', 'sipka'] as const).every((k) => a[k] === b[k]);
/** What the live data has caught up with is dropped. */
export function dostignuto(serije: Serija[], prekriveno: ReadonlyMap<number, Serija | null>): ReadonlyMap<number, Serija | null> {
  if (!prekriveno.size) return prekriveno;
  const po = new Map(serije.map((s) => [s.id!, s]));
  const r = new Map([...prekriveno].filter(([id, s]) => { const u = po.get(id); return s ? !u || !isto(u, s) : !!u; }));
  return r.size === prekriveno.size ? prekriveno : r;
}
