import type { PlanVjezba, Serija, Vjezba } from '../types';
import { br, formatVrijeme, parseBroj, trajanjeSerije } from './format';
import { jedinicaZa } from './jedinice';
import { prevedi } from './jezik';

/**
 * How far a run, a swim or a ride went. Always kept in metres; shown in the unit people use for that sport, with the pace
 * they talk about: minutes per kilometre, kilometres per hour, minutes per 100 m in water and per 500 m on a rower.
 */
type Nacin = 'tempo' | 'brzina' | 'bazen' | 'veslo';

/** `najbrze`: nobody goes faster, in metres a second, so more is a typo. `obicno`: an easy pace, for the time of a session written down only by its distance. */
const SPORTOVI: Record<string, { nacin: Nacin; najbrze: number; obicno: number }> = (() => {
  const s = (nacin: Nacin, najbrze: number, obicno: number) => ({ nacin, najbrze, obicno });
  const trcanje = s('tempo', 11, 2.8), hod = s('tempo', 4.5, 1.4), bicikl = s('brzina', 25, 6), plivanje = s('bazen', 2.6, 0.7), veslo = s('veslo', 7, 3.3), klizanje = s('brzina', 17, 4);
  return {
    running: trcanje, treadmill_running: trcanje, curved_treadmill: trcanje, sprints: trcanje, trail_running: trcanje,
    walking: hod, incline_walk_treadmill: hod, hiking: hod, rucking: hod, power_walking: hod, nordic_walking: hod,
    cycling: bicikl, stationary_bike: bicikl, spinning: bicikl, recumbent_bike: bicikl, air_bike: bicikl, mountain_biking: bicikl,
    swimming: plivanje, swimming_breaststroke: plivanje, swimming_backstroke: plivanje, swimming_butterfly: plivanje, swimming_medley: plivanje, swimming_freestyle: plivanje,
    swimming_open_water: plivanje, swimming_kick: plivanje,
    rowing_machine: veslo, ski_erg: veslo, rowing_water: veslo, kayaking: s('brzina', 7, 2), sup: s('brzina', 5, 1.4),
    skating: klizanje, inline_skating: klizanje, skiing: s('brzina', 40, 6), snowboarding: s('brzina', 40, 6), cross_country_skiing: s('brzina', 12, 3), elliptical_trainer: s('brzina', 8, 2.5)
  };
})();

export const imaDaljinu = (v: Pick<Vjezba, 'id'> | undefined): boolean => !!v && v.id in SPORTOVI;
const sport = (v: Pick<Vjezba, 'id'>) => SPORTOVI[v.id];
/** A session's distance is no more than this, m. */
const NAJVISE_M = 400_000;

export type JedinicaDaljine = 'm' | 'km' | 'mi';
const METARA: Record<JedinicaDaljine, number> = { m: 1, km: 1000, mi: 1609.344 };
/** Metres in a pool and on a rower; on the road kilometres, or miles for someone who lifts in pounds. */
export const jedinicaDaljine = (v: Pick<Vjezba, 'id'>): JedinicaDaljine => {
  const n = sport(v)?.nacin;
  return n === 'bazen' || n === 'veslo' ? 'm' : jedinicaZa() === 'lbs' ? 'mi' : 'km';
};

/** The distance as the box shows it, without the unit. */
export const izMetara = (m: number | undefined, v: Pick<Vjezba, 'id'>): string => (m ? br(m / METARA[jedinicaDaljine(v)], 2) : '');
/** What's typed in the box, in metres. One that reads the same as before stays exactly as it was. */
export const uMetre = (n: number, v: Pick<Vjezba, 'id'>, prije?: number): number => (prije && parseBroj(izMetara(prije, v)) === n ? prije : Math.round(n * METARA[jedinicaDaljine(v)]));
export const opisDaljine = (m: number, v: Pick<Vjezba, 'id'>): string => `${izMetara(m, v)} ${jedinicaDaljine(v)}`;

/** "5:06 /km", "24 km/h", "2:30 /100 m"; nothing without both the time and the distance. */
export function tempo(s: Pick<Serija, 'sekunde' | 'metara'>, v: Pick<Vjezba, 'id'>): string | null {
  const n = sport(v)?.nacin;
  if (!n || !s.sekunde || !s.metara) return null;
  const milje = jedinicaDaljine(v) === 'mi', po = milje ? METARA.mi : 1000;
  if (n === 'brzina') return `${br((s.metara / po) / (s.sekunde / 3600), 1)} ${milje ? 'mph' : 'km/h'}`;
  const [na, tekst] = n === 'bazen' ? [100, '/100 m'] : n === 'veslo' ? [500, '/500 m'] : [po, milje ? '/mi' : '/km'];
  return `${formatVrijeme(Math.round((s.sekunde / s.metara) * na))} ${tekst}`;
}

/** "25 min, 1000 m, 2:30 /100 m": whatever of it there is. */
export const opisKardija = (s: Pick<Serija, 'sekunde' | 'metara'>, v: Pick<Vjezba, 'id'>, saTempom = true): string =>
  [s.sekunde && trajanjeSerije(s.sekunde), s.metara && opisDaljine(s.metara, v), saTempom && tempo(s, v)].filter(Boolean).join(', ');

/** What a plan asks of a cardio exercise: "1000 m or more", "30 min", "8 × 400 m"; nothing when it's only "go for a run". */
export function ciljKardija(pv: Pick<PlanVjezba, 'serije' | 'repMin' | 'repMax' | 'metara' | 'najmanje'>, v: Pick<Vjezba, 'id'>): string {
  const sekunde = pv.repMin >= 60 && pv.repMin === pv.repMax ? pv.repMin : undefined;
  const cilj = opisKardija({ sekunde, metara: pv.metara }, v, false);
  return cilj && `${pv.serije > 1 ? `${pv.serije} × ` : ''}${cilj}${pv.najmanje ? prevedi(' or more') : ''}`;
}

/** Why a distance can't be right, or nothing. */
export function krivaDaljina(s: Pick<Serija, 'sekunde' | 'metara'>, v: Pick<Vjezba, 'id'>): string | null {
  if (!s.metara) return null;
  if (s.metara > NAJVISE_M) return prevedi('Up to {0} at a time.', opisDaljine(NAJVISE_M, v));
  return s.sekunde && s.metara / s.sekunde > sport(v).najbrze ? prevedi('That would be {0}: check both numbers.', tempo(s, v)) : null;
}

/** How long a cardio set took, for what counts by the minute: a swim written down only by its length took about as long as an easy one. */
export const sekundeKardija = (s: Pick<Serija, 'sekunde' | 'metara'>, v: Pick<Vjezba, 'id'>): number =>
  s.sekunde ?? (s.metara && imaDaljinu(v) ? Math.round(s.metara / sport(v).obicno) : 0);
