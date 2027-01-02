import { RANG_KAO } from '../data/rangVarijanti';
import { misicVjezbe } from '../data/vjezbe';
import type { Misic, Profil, Serija, Spol, Vjezba } from '../types';
import { najboljePoVjezbi, PROZOR_DANA } from './analiza';
import { bodovi, bodoviZaStandard, dobniKoeficijent, rangIzBodova, type RangInfo } from './rang';
import { dob } from './vrijeme';

/**
 * Strength Level's five levels (Beginner, Novice, Intermediate, Advanced, Elite) as our six thresholds from Rookie
 * to Titan: Rookie at Novice, Athlete at Intermediate, Veteran at Advanced, Titan at Elite, the rest halfway.
 */
export const izRazina = ([, nov, sred, napr, elita]: number[]) => [nov, sred, (sred + napr) / 2, napr, (napr + elita) / 2, elita];

interface StandardMisica {
  /** 'omjer': estimated 1RM divided by bodyweight; 'ponavljanja': clean reps; 'sekunde': a hold. */
  mjera: 'omjer' | 'ponavljanja' | 'sekunde';
  /** Thresholds for Rookie to Titan; a sex without published numbers has none, and other exercises rank it. */
  pragovi: Partial<Record<Spol, number[]>>;
  /** Exercises that count, and what one unit of each is worth on the reference lift (per dumbbell where the exercise is). */
  vjezbe: Record<string, number>;
}

/**
 * Muscles no main lift ranks well get their own standards on a reference lift. Calibrated from Strength Level
 * (male at 80 kg, female at 65 kg); treat as a starting point, like the main standards.
 */
export const STANDARDI_MISICA: Partial<Record<Misic, StandardMisica[]>> = {
  bocno_rame: [{
    mjera: 'omjer', pragovi: { m: izRazina([0.05, 0.1, 0.2, 0.3, 0.45]), z: izRazina([0.05, 0.1, 0.15, 0.2, 0.3]) },
    // The machine's stack is for both arms and its lever makes the number big: Strength Level's machine standards are
    // about 3.3 times the dumbbell's at every level, so one machine kilo is worth 0.3 of a dumbbell kilo. A cable kilo
    // is worth about one.
    vjezbe: { lateralno: 1, lean_away_lateral_raise: 1, lateralno_kabel: 1, cable_y_raise: 1.3, lateralno_sprava: 0.3, upright_row_cable: 0.26, upright_row_barbell: 0.28, behind_the_neck_press: 0.29, upright_row_dumbbell: 0.66, incline_y_raise_dumbbell: 0.86 }
  }],
  straznje_rame: [
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.03, 0.1, 0.22, 0.4, 0.6]), z: izRazina([0.03, 0.08, 0.16, 0.26, 0.39]) },
      vjezbe: { reverse_fly_dumbbell: 1, chest_supported_reverse_fly: 1, face_pull_dumbbell: 0.78 }
    },
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.15, 0.3, 0.5, 0.75, 1.05]), z: izRazina([0.17, 0.31, 0.52, 0.77, 1.06]) },
      vjezbe: { face_pull: 1, reverse_pec_deck: 0.73 }
    }
  ],
  biceps: [
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.25, 0.4, 0.6, 0.8, 1.05]), z: izRazina([0.1, 0.25, 0.4, 0.55, 0.75]) },
      vjezbe: { barbell_curl: 1, ez_bar_curl: 1, preacher_curl_ez: 1, cable_curl: 0.95, pregib_sprava: 0.83, cheat_curl_barbell: 0.69, overhead_cable_curl: 1.23 }
    },
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.075, 0.16, 0.29, 0.45, 0.64]), z: izRazina([0.05, 0.125, 0.22, 0.33, 0.48]) },
      vjezbe: { biceps: 1, cekic: 1, cross_body_hammer_curl: 1, concentration_curl: 1, preacher_curl_dumbbell: 1, spider_curl: 1.1, zottman_curl: 1.1, biceps_kosa: 1.2 }
    }
  ],
  triceps: [
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.25, 0.45, 0.7, 1.05, 1.4]), z: izRazina([0.15, 0.25, 0.45, 0.7, 0.95]) },
      vjezbe: { triceps_kabel: 1, rope_pushdown: 1.2, single_arm_pushdown: 2, skull_crusher_ez: 1.3, kickback_cable: 2.5, kickback_dumbbell: 2.98, skull_crusher_dumbbell: 2.62, seated_dip_machine: 0.52, triceps_iznad: 2.48, tate_press: 2.21, jm_press: 0.84, triceps_extension_machine: 0.78, triceps_iznad_kabel: 1.28 }
    },
    { mjera: 'ponavljanja', pragovi: { m: izRazina([1, 8, 20, 34, 49]) }, vjezbe: { triceps_dip: 1 } }
  ],
  podlaktice: [{
    mjera: 'omjer', pragovi: { m: izRazina([0.1, 0.2, 0.35, 0.55, 0.75]), z: izRazina([0.05, 0.12, 0.24, 0.39, 0.57]) },
    vjezbe: { wrist_curl_dumbbell: 1, wrist_curl_barbell: 0.58, reverse_wrist_curl_dumbbell: 1.57, reverse_curl_dumbbell: 1.39, reverse_curl_barbell: 0.7, reverse_wrist_curl_barbell: 0.61 }
  }],
  listovi: [
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.5, 1, 1.75, 2.75, 3.75]), z: izRazina([0.25, 0.75, 1.25, 2.25, 3.25]) },
      vjezbe: { list: 1, standing_calf_raise_smith: 1, donkey_calf_raise: 1, leg_press_calf_raise: 0.8, standing_calf_raise_dumbbell: 3.69, walking_calf_raise_dumbbell: 3.13 }
    },
    { mjera: 'omjer', pragovi: { m: izRazina([0.28, 0.66, 1.25, 2.03, 2.94]), z: izRazina([0.2, 0.55, 1.08, 1.8, 2.63]) }, vjezbe: { list_sjedeci: 1 } }
  ],
  aduktori: [{ mjera: 'omjer', pragovi: { m: izRazina([0.5, 0.75, 1.25, 2, 2.5]), z: izRazina([0.25, 0.75, 1, 1.5, 2]) }, vjezbe: { adukcija: 1 } }],
  abduktori: [{ mjera: 'omjer', pragovi: { m: izRazina([0.5, 0.75, 1.25, 1.75, 2.25]), z: izRazina([0.5, 0.75, 1, 1.5, 2]) }, vjezbe: { abdukcija: 1 } }],
  donja_ledja: [{ mjera: 'ponavljanja', pragovi: { m: izRazina([4, 15, 29, 45, 63]), z: izRazina([2, 12, 24, 39, 54]) }, vjezbe: { hiperekstenzija: 1 } }],
  kvadriceps: [{
    mjera: 'omjer', pragovi: { m: izRazina([0.5, 1, 1.25, 1.75, 2.5]), z: izRazina([0.36, 0.61, 0.95, 1.38, 1.86]) },
    vjezbe: { ekstenzija_nogu: 1, single_leg_extension: 2 }
  }],
  loza: [
    {
      mjera: 'omjer', pragovi: { m: izRazina([0.25, 0.5, 0.75, 1.25, 1.5]), z: izRazina([0.25, 0.4, 0.6, 0.85, 1.1]) },
      vjezbe: { lying_leg_curl: 1, pregib_nogu: 0.9 }
    },
    { mjera: 'omjer', pragovi: { m: izRazina([0.1, 0.3, 0.55, 0.95, 1.35]), z: izRazina([0.05, 0.2, 0.45, 0.85, 1.25]) }, vjezbe: { standing_leg_curl: 1 } }
  ],
  trapez: [{
    mjera: 'omjer', pragovi: { m: izRazina([0.55, 0.9, 1.35, 1.9, 2.5]), z: izRazina([0.35, 0.6, 0.95, 1.4, 1.9]) },
    vjezbe: { shrug_barbell: 1, shrug_smith: 1, shrug_machine: 0.9, shrug_dumbbell: 2.82, high_pull_dumbbell: 4.02, clean_high_pull: 1.51, shrug_cable: 1.21, power_shrug_barbell: 0.84 }
  }],
  trbuh: [{
    mjera: 'ponavljanja', pragovi: { m: izRazina([1, 7, 17, 31, 45]) },
    vjezbe: { podizanje_nogu: 1, toes_to_bar: 1.3, captains_chair_leg_raise: 0.8, podizanje_koljena: 0.6 }
  }, {
    // Loaded crunches, on Strength Level's cable crunch. A plate held on the chest is an estimate: about a third of the stack.
    mjera: 'omjer', pragovi: { m: izRazina([0.33, 0.55, 0.85, 1.21, 1.63]) },
    vjezbe: { cable_crunch: 1, standing_cable_crunch: 1.02, trbusnjaci_sprava: 0.89, weighted_crunch: 2.4, decline_sit_up_weighted: 2.4 }
  }],
  kosi: [{ mjera: 'omjer', pragovi: { m: izRazina([0.1, 0.24, 0.46, 0.75, 1.1]) }, vjezbe: { rotacija_kabel: 1, side_bend_dumbbell: 1.06 } }]
};

/**
 * Every other exercise still marks its muscle, on generic thresholds: kilos for bodyweight (1RM), clean reps, or a hold.
 * Deliberately modest, so an odd exercise never outranks the lifts with real standards.
 */
const OPCENITO: Record<'omjer' | 'ponavljanja' | 'sekunde', Record<Spol, number[]>> = {
  omjer: { m: izRazina([0.1, 0.25, 0.5, 0.8, 1.2]), z: izRazina([0.07, 0.17, 0.35, 0.56, 0.84]) },
  ponavljanja: { m: izRazina([1, 8, 18, 30, 45]), z: izRazina([1, 5, 12, 22, 35]) },
  sekunde: { m: izRazina([10, 30, 60, 100, 150]), z: izRazina([10, 30, 60, 100, 150]) }
};

/** What one unit of this exercise is worth in a muscle standard: listed directly, or through the lift it ranks like. */
function faktorUStandardu(st: StandardMisica, id: string): number | undefined {
  if (st.vjezbe[id] !== undefined) return st.vjezbe[id];
  const kao = RANG_KAO[id];
  return kao && st.vjezbe[kao[0]] !== undefined ? st.vjezbe[kao[0]] * kao[1] : undefined;
}

/** 1RM from a set of up to 20 reps: isolation work lives in higher reps, so sets past 15 count as 15 (on the safe side). */
function procjenaSiroka(kg: number, ponavljanja: number): number | null {
  if (!(kg > 0) || !(ponavljanja >= 1) || ponavljanja > 20) return null;
  return ponavljanja === 1 ? kg : kg * (1 + Math.min(15, ponavljanja) / 30);
}

export interface RangMisica {
  misic: Misic;
  info: RangInfo;
  vjezbaId: string;
  serija: Serija;
}

/** Small turns of the shoulder, for its health: they count as sets, but say nothing about how strong the delts are. */
export const BEZ_RANGA: ReadonlySet<string> = new Set(['external_rotation_cable', 'external_rotation_dumbbell', 'external_rotation_band', 'external_rotation_90_90_cable', 'internal_rotation_cable', 'internal_rotation_band', 'cuban_press_dumbbell']);

/**
 * Rank of every muscle from its best set of the last 12 weeks: the main lifts of that muscle on their own standards
 * (bench for chest, squat for quads), and the muscle's own standards for the rest. The best one counts.
 */
export function rangoviMisica(
  serije: Serija[],
  vjezbe: Map<string, Vjezba>,
  profil: Pick<Profil, 'spol' | 'godinaRodjenja'>,
  kilaza: number | null,
  sada = new Date()
): Partial<Record<Misic, RangMisica>> {
  const od = new Date(sada.getTime() - PROZOR_DANA * 864e5);
  const godine = dob(profil.godinaRodjenja, sada);
  const r: Partial<Record<Misic, RangMisica>> = {};
  const uzmi = (m: Misic, b: number | null, vjezbaId: string, serija: Serija) => {
    if (b === null || b <= 0) return;
    if (!r[m] || b > r[m]!.info.bodovi) r[m] = { misic: m, info: rangIzBodova(b), vjezbaId, serija };
  };

  for (const [id, n] of najboljePoVjezbi(serije, vjezbe, od, undefined, kilaza)) {
    const v = vjezbe.get(id)!;
    if (!v.standard || n.vrijednost <= 0) continue;
    uzmi(misicVjezbe(v), bodoviZaStandard(v.standard, n.vrijednost * v.faktor, profil.spol, kilaza, godine), id, n.serija);
  }

  const koef = dobniKoeficijent(godine);
  for (const s of serije) {
    if (s.zagrijavanje || s.drugaSprava || new Date(s.datum) < od || s.pomoc) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v) continue;
    const m = misicVjezbe(v);
    for (const st of STANDARDI_MISICA[m] ?? []) {
      const faktor = faktorUStandardu(st, v.id);
      const pragovi = st.pragovi[profil.spol];
      if (faktor === undefined || !pragovi) continue;
      let vrijednost: number | null = null;
      if (st.mjera === 'omjer') {
        const rm = s.kg && s.ponavljanja ? procjenaSiroka(s.kg, s.ponavljanja) : null;
        vrijednost = rm && kilaza ? (rm * faktor) / kilaza : null;
      } else if (st.mjera === 'ponavljanja') {
        vrijednost = s.ponavljanja ? s.ponavljanja * faktor : null;
      } else {
        vrijednost = s.sekunde ? s.sekunde * faktor : null;
      }
      if (vrijednost) uzmi(m, bodovi(vrijednost * koef, pragovi), v.id, s);
    }
  }

  // Exercises with no standard of any kind: against a lift of the same muscle (same gear where there is one), or the
  // generic thresholds. Stretches and cardio don't rank a muscle.
  const pokrivena = (v: Vjezba, m: Misic) => !!v.standard || (STANDARDI_MISICA[m] ?? []).some((st) => faktorUStandardu(st, v.id) !== undefined && !!st.pragovi[profil.spol]);
  const osnove = new Map<Misic, Vjezba[]>();
  for (const v of vjezbe.values()) {
    const m = misicVjezbe(v);
    if (v.tip === 'kg' && !v.vlastita && pokrivena(v, m)) osnove.set(m, [...(osnove.get(m) ?? []), v]);
  }
  for (const s of serije) {
    if (s.zagrijavanje || s.drugaSprava || new Date(s.datum) < od || s.pomoc) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v || v.istezanje || v.ukinuta || BEZ_RANGA.has(v.id)) continue;
    const m = misicVjezbe(v);
    if (m === 'kardio' || pokrivena(v, m)) continue;
    if (v.tip === 'kg') {
      const rm = s.kg && s.ponavljanja ? procjenaSiroka(s.kg, s.ponavljanja) : null;
      if (!rm || !kilaza) continue;
      const b = najblizaOsnova(v, osnove.get(m) ?? []);
      if (!b) {
        uzmi(m, bodovi((rm / kilaza) * koef, OPCENITO.omjer[profil.spol]), v.id, s);
        continue;
      }
      const kg = rm * prilagodba(v, b);
      if (b.standard) {
        uzmi(m, bodoviZaStandard(b.standard, kg * b.faktor, profil.spol, kilaza, godine), v.id, s);
        continue;
      }
      const st = (STANDARDI_MISICA[m] ?? []).find((x) => x.vjezbe[b.id] !== undefined && x.pragovi[profil.spol]);
      uzmi(m, st ? bodovi(((kg * st.vjezbe[b.id]) / kilaza) * koef, st.pragovi[profil.spol]!) : bodovi((rm / kilaza) * koef, OPCENITO.omjer[profil.spol]), v.id, s);
    } else if (v.tip === 'ponavljanja' && s.ponavljanja) {
      uzmi(m, bodovi(s.ponavljanja * koef, OPCENITO.ponavljanja[profil.spol]), v.id, s);
    } else if (v.tip === 'vrijeme' && s.sekunde) {
      uzmi(m, bodovi(s.sekunde * koef, OPCENITO.sekunde[profil.spol]), v.id, s);
    }
  }
  return r;
}

/** The ranked lift closest to an exercise of the same muscle: same equipment first, then weight logged the same way. */
function najblizaOsnova(v: Vjezba, osnove: Vjezba[]): Vjezba | undefined {
  let najbolja: Vjezba | undefined;
  let najvise = -1;
  for (const b of osnove) {
    const bodovi = (b.oprema === v.oprema ? 2 : 0) + (!!b.poRuci === !!v.poRuci ? 1 : 0);
    if (bodovi > najvise) { najvise = bodovi; najbolja = b; }
  }
  return najbolja;
}

/** Turns this exercise's kilos into the base lift's: per dumbbell or for both, one arm or two. */
function prilagodba(v: Vjezba, b: Vjezba): number {
  let f = 1;
  if (v.poRuci && !b.poRuci) f *= 2;
  if (!v.poRuci && b.poRuci) f *= 0.5;
  if (v.jednostrano && !v.poRuci && !b.jednostrano) f *= 1.8;
  return f;
}

/** The exercise to try for a muscle with no result yet: the first one its own standard lists, or its main lift. */
export function vjezbaZaRang(m: Misic, vjezbe: Map<string, Vjezba>): Vjezba | undefined {
  const id = STANDARDI_MISICA[m]?.[0] && Object.keys(STANDARDI_MISICA[m]![0].vjezbe)[0];
  if (id) return vjezbe.get(id);
  return [...vjezbe.values()].find((v) => v.standard && v.faktor === 1 && misicVjezbe(v) === m);
}

