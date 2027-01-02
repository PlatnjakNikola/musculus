import { misicVjezbe } from '../data/vjezbe';
import type { CiljSerije, Faza, Misic, Oprema, Plan, PlanDan, PlanVjezba, Profil, TjedanVjezbe, Vjezba } from '../types';
import { kontekstIz, odaberi } from './plan';
import { brojeniSporedni } from './volumen';
import { prevedi } from './jezik';

/** One exercise in a program: the first choice that fits the equipment and joints is used. */
export interface StavkaPrograma {
  izbor: string[];
  serije: number;
  repMin: number;
  repMax?: number;
  amrap?: boolean;
  posto?: number;
  rpe?: number;
  /** Superset with the exercise before it. */
  uz?: boolean;
  tjedni?: TjedanVjezbe[];
}

export type Razina = 'Beginner' | 'Intermediate' | 'Advanced';
export const RAZINE: Record<Razina, string> = { Beginner: prevedi('Beginner#level'), Intermediate: prevedi('Intermediate'), Advanced: prevedi('Advanced') };

export interface Program {
  id: string;
  naziv: string;
  autor?: string;
  opis: string;
  razina: Razina;
  cilj: string;
  oprema: Oprema;
  daniTjedno: number;
  faze?: Faza[];
  /** Needs a 1RM per main lift (percentage-based). */
  trebaMaks?: boolean;
  dani: { naziv: string; vjezbe: StavkaPrograma[] }[];
}

const s = (izbor: string | string[], serije: number, repMin: number, repMax = repMin, dodatno: Partial<StavkaPrograma> = {}): StavkaPrograma =>
  ({ izbor: Array.isArray(izbor) ? izbor : [izbor], serije, repMin, repMax, ...dodatno });

// Main-lift fallbacks so a program still works when a machine or bar is missing.
const SQ = ['cucanj', 'cucanj_klupa', 'hack_cucanj', 'leg_press', 'goblet_cucanj'];
const BP = ['bench', 'bucice_ravna', 'sprava_prsa', 'sklekovi'];
const DL = ['mrtvo', 'trap_bar', 'rumunjsko', 'rdl_bucice'];
const OHP = ['vojnicki', 'bucice_iznad', 'potisak_iznad_sprava', 'landmine'];
const ROW = ['veslanje_sipka', 'veslanje_oslonac', 'veslanje_bucica', 'australsko'];
const PULLUP = ['zgibovi', 'lat_pull', 'australsko'];
const LAT = ['lat_pull', 'zgibovi', 'veslanje_bucica'];
const CROW = ['veslanje_kabel', 'veslanje_oslonac', 'veslanje_bucica'];
const DBROW = ['veslanje_bucica', 'veslanje_kabel', 'australsko'];
const INCLINE = ['bucice_kosa', 'bench_kosi', 'smith_kosi', 'sklekovi'];
const LATERAL = ['lateralno', 'lateralno_kabel', 'lateralno_sprava'];
const FACEPULL = ['face_pull', 'obrnuto_razvlacenje'];
const CURL = ['biceps', 'pregib_sprava', 'cekic'];
const HAMMER = ['cekic', 'biceps'];
const PUSHDOWN = ['triceps_kabel', 'triceps_iznad', 'dijamant_sklek'];
const OVERHEAD_TRI = ['triceps_iznad_kabel', 'triceps_iznad', 'dijamant_sklek'];
const LEGPRESS = ['leg_press', 'hack_cucanj', 'goblet_cucanj', 'step_up'];
const LEGCURL = ['pregib_nogu', 'rdl_bucice'];
const LEGEXT = ['ekstenzija_nogu'];
const CALF = ['list', 'list_sjedeci', 'list_tt'];
const RDL = ['rumunjsko', 'rdl_bucice'];
const THRUST = ['hip_thrust', 'most_bucica', 'most_tt'];
const CORE = ['podizanje_nogu', 'podizanje_koljena', 'dead_bug'];

/** 5/3/1 waves as percentages of the real 1RM (the training max is 90 % of it, already counted in). */
const VAL_531: TjedanVjezbe[] = [
  [[58.5, 5], [67.5, 5], [76.5, 5, true]],
  [[63, 3], [72, 3], [81, 3, true]],
  [[67.5, 5], [76.5, 3], [85.5, 1, true]],
  [[36, 5], [45, 5], [54, 5]]
].map((setovi) => ({ setovi: setovi.map(([posto, ponavljanja, amrap]) => ({ posto, ponavljanja, ...(amrap ? { amrap: true } : {}) }) as CiljSerije) }));

/** Boring But Big: 5 × 10 at 45 % of 1RM (50 % of the training max) on a close variant of the day's lift. */
const BBB = (izbor: string[]) => s(izbor, 5, 10, 10, { posto: 45 });

export const PROGRAMI: Program[] = [
  {
    id: 'sogi', naziv: 'Šogi workout', razina: 'Intermediate', cilj: prevedi('Muscle'), oprema: 'teretana', daniTjedno: 4,
    opis: prevedi('Upper and lower twice a week. A heavy bench, row, squat or deadlift first, then machines and cables, with side delts every day.'),
    dani: [
      { naziv: 'Upper A', vjezbe: [s(['propadanja', 'triceps_dip', 'seated_dip_machine'], 2, 8, 12, { amrap: true }), s('bench', 3, 8), s('veslanje_sipka', 3, 8), s('bucice_kosa', 3, 10), s('lat_pull', 3, 12), s('lateralno_kabel', 3, 15), s(['ez_bar_curl', 'biceps'], 4, 12), s(['v_bar_pushdown', 'triceps_kabel'], 3, 12), s(['letenje_sprava', 'letenje_kabel'], 1, 15, 15, { amrap: true })] },
      { naziv: 'Lower A', vjezbe: [s('cucanj', 3, 8), s('leg_press', 2, 12), s(['lying_leg_curl', 'pregib_nogu'], 3, 12), s('list', 3, 15), s(['podizanje_nogu', 'podizanje_koljena'], 3, 15), s('lateralno_kabel', 3, 15), s('cekic', 3, 12), s('triceps_iznad', 3, 12)] },
      { naziv: 'Upper B', vjezbe: [s(['zgibovi', 'lat_pull'], 3, 12), s('bench_kosi', 3, 8), s('veslanje_kabel', 3, 12), s(['letenje_sprava', 'letenje_kabel'], 3, 15), s(['reverse_pec_deck', 'obrnuto_razvlacenje'], 3, 15), s('lateralno', 3, 15), s('biceps_kosa', 3, 10), s('triceps_iznad_kabel', 3, 12)] },
      { naziv: 'Lower B', vjezbe: [s('mrtvo', 3, 6), s(['bulgarian_split_squat_dumbbell', 'iskorak_bucice', 'step_up'], 3, 10), s(['lying_leg_curl', 'pregib_nogu'], 3, 12), s('lateralno', 3, 12), s('straight_arm_pulldown', 3, 12), s('list_sjedeci', 3, 15), s('cable_crunch', 3, 12)] }
    ]
  },
  {
    id: 'stronglifts', naziv: 'StrongLifts 5×5', autor: 'Mehdi Hadim', razina: 'Beginner', cilj: prevedi('Strength'), oprema: 'teretana', daniTjedno: 3,
    opis: prevedi('Two alternating barbell workouts, five sets of five. Add weight every session you hit all 25 reps.'),
    dani: [
      { naziv: 'Workout A', vjezbe: [s(SQ, 5, 5), s(BP, 5, 5), s(ROW, 5, 5)] },
      { naziv: 'Workout B', vjezbe: [s(SQ, 5, 5), s(OHP, 5, 5), s(DL, 1, 5)] }
    ]
  },
  {
    id: 'starting_strength', naziv: 'Starting Strength', autor: 'Mark Rippetoe', razina: 'Beginner', cilj: prevedi('Strength'), oprema: 'teretana', daniTjedno: 3,
    opis: prevedi('Three sets of five on the big lifts, squatting every session. The simplest way to get strong fast.'),
    dani: [
      { naziv: 'Workout A', vjezbe: [s(SQ, 3, 5), s(BP, 3, 5), s(DL, 1, 5)] },
      { naziv: 'Workout B', vjezbe: [s(SQ, 3, 5), s(OHP, 3, 5), s(PULLUP, 3, 5, 10)] }
    ]
  },
  {
    id: 'gzclp', naziv: 'GZCLP', autor: 'Cody Lefever', razina: 'Beginner', cilj: prevedi('Strength and muscle'), oprema: 'teretana', daniTjedno: 4,
    opis: prevedi('A heavy main lift (T1, 5×3 with the last set all-out), a lighter second lift (T2, 3×10) and pump work (T3, 3×15+).'),
    dani: [
      { naziv: 'Day 1', vjezbe: [s(SQ, 5, 3, 3, { amrap: true }), s(BP, 3, 10), s(LAT, 3, 15, 15, { amrap: true })] },
      { naziv: 'Day 2', vjezbe: [s(OHP, 5, 3, 3, { amrap: true }), s(DL, 3, 10), s(DBROW, 3, 15, 15, { amrap: true })] },
      { naziv: 'Day 3', vjezbe: [s(BP, 5, 3, 3, { amrap: true }), s(SQ, 3, 10), s(LAT, 3, 15, 15, { amrap: true })] },
      { naziv: 'Day 4', vjezbe: [s(DL, 5, 3, 3, { amrap: true }), s(OHP, 3, 10), s(DBROW, 3, 15, 15, { amrap: true })] }
    ]
  },
  {
    id: 'bbb', naziv: '5/3/1 Boring But Big', autor: 'Jim Wendler', razina: 'Intermediate', cilj: prevedi('Strength and muscle'), oprema: 'teretana', daniTjedno: 4, trebaMaks: true,
    opis: prevedi('Four-week waves on one main lift a day (5s, 3s, 5/3/1, deload), then 5×10 for size. Enter your 1RMs and every weight is worked out.'),
    dani: [
      { naziv: 'Press day', vjezbe: [s(OHP, 3, 5, 5, { tjedni: VAL_531 }), BBB(['bucice_iznad', 'potisak_iznad_sprava']), s(LAT, 5, 10)] },
      { naziv: 'Deadlift day', vjezbe: [s(DL, 3, 5, 5, { tjedni: VAL_531 }), BBB(['rumunjsko', 'rdl_bucice']), s(CORE, 5, 10, 15)] },
      { naziv: 'Bench day', vjezbe: [s(BP, 3, 5, 5, { tjedni: VAL_531 }), BBB(['bucice_ravna', 'sprava_prsa']), s(DBROW, 5, 10)] },
      { naziv: 'Squat day', vjezbe: [s(SQ, 3, 5, 5, { tjedni: VAL_531 }), BBB(['prednji_cucanj', 'leg_press', 'goblet_cucanj']), s(LEGCURL, 5, 10)] }
    ]
  },
  {
    id: 'phul', naziv: 'PHUL', autor: 'Brandon Campbell', razina: 'Intermediate', cilj: prevedi('Strength and muscle'), oprema: 'teretana', daniTjedno: 4,
    opis: prevedi('Power Hypertrophy Upper Lower: two heavy days with low reps, two pump days with higher reps.'),
    dani: [
      { naziv: 'Upper power', vjezbe: [s(BP, 3, 3, 5), s(ROW, 3, 3, 5), s(['bucice_iznad', 'vojnicki'], 3, 6, 10), s(LAT, 3, 6, 10), s(CURL, 2, 6, 10), s(PUSHDOWN, 2, 6, 10, { uz: true })] },
      { naziv: 'Lower power', vjezbe: [s(SQ, 3, 3, 5), s(DL, 3, 3, 5), s(LEGPRESS, 3, 10, 15), s(LEGCURL, 3, 6, 10), s(CALF, 4, 6, 10)] },
      { naziv: 'Upper hypertrophy', vjezbe: [s(INCLINE, 3, 8, 12), s(['letenje_sprava', 'letenje_kabel', 'bucice_ravna'], 3, 8, 12), s(CROW, 3, 8, 12), s(DBROW, 3, 8, 12), s(LATERAL, 3, 10, 12), s(['biceps_kosa', 'biceps'], 3, 8, 12), s(OVERHEAD_TRI, 3, 8, 12, { uz: true })] },
      { naziv: 'Lower hypertrophy', vjezbe: [s(['prednji_cucanj', 'goblet_cucanj', 'leg_press'], 3, 8, 12), s(['iskorak_bucice', 'step_up'], 3, 8, 12), s(LEGEXT, 3, 10, 15), s(LEGCURL, 3, 10, 15, { uz: true }), s(['list_sjedeci', 'list'], 4, 8, 12)] }
    ]
  },
  {
    id: 'reddit_ppl', naziv: 'Push Pull Legs (Reddit)', autor: 'Metallicadpa', razina: 'Beginner', cilj: prevedi('Strength and muscle'), oprema: 'teretana', daniTjedno: 6,
    opis: prevedi('Six days, each muscle twice a week. A heavy main lift with an all-out last set, then volume work.'),
    dani: [
      { naziv: 'Pull', vjezbe: [s(DL, 1, 5, 5, { amrap: true }), s(LAT, 3, 8, 12), s(CROW, 3, 8, 12), s(FACEPULL, 5, 15, 20), s(HAMMER, 4, 8, 12), s(CURL, 4, 8, 12)] },
      { naziv: 'Push', vjezbe: [s(BP, 5, 5, 5, { amrap: true }), s(OHP, 3, 8, 12), s(INCLINE, 3, 8, 12), s(PUSHDOWN, 3, 8, 12), s(LATERAL, 3, 15, 20, { uz: true }), s(OVERHEAD_TRI, 3, 8, 12)] },
      { naziv: 'Legs', vjezbe: [s(SQ, 3, 5, 5, { amrap: true }), s(RDL, 3, 8, 12), s(LEGPRESS, 3, 8, 12), s(LEGCURL, 3, 8, 12), s(CALF, 5, 8, 12)] }
    ]
  },
  {
    id: 'phat', naziv: 'PHAT', autor: 'Layne Norton', razina: 'Advanced', cilj: prevedi('Strength and muscle'), oprema: 'teretana', daniTjedno: 5,
    opis: prevedi('Power Hypertrophy Adaptive Training: two power days, then three body-part hypertrophy days.'),
    dani: [
      { naziv: 'Upper power', vjezbe: [s(ROW, 3, 3, 5), s(PULLUP, 2, 6, 10), s(BP, 3, 3, 5), s(['propadanja', 'bucice_ravna'], 2, 6, 10), s(OHP, 3, 6, 10), s(CURL, 3, 6, 10), s(OVERHEAD_TRI, 3, 6, 10, { uz: true })] },
      { naziv: 'Lower power', vjezbe: [s(SQ, 3, 3, 5), s(LEGPRESS, 2, 6, 10), s(LEGEXT, 2, 6, 10), s(RDL, 3, 5, 8), s(LEGCURL, 2, 6, 10), s(CALF, 3, 6, 10)] },
      { naziv: 'Back and shoulders', vjezbe: [s(ROW, 6, 3, 3), s(LAT, 3, 8, 12), s(CROW, 3, 8, 12), s(DBROW, 2, 12, 15), s(['bucice_iznad', 'potisak_iznad_sprava'], 3, 8, 12), s(LATERAL, 3, 12, 20), s(FACEPULL, 3, 12, 20)] },
      { naziv: 'Legs', vjezbe: [s(SQ, 6, 3, 3), s(['hack_cucanj', 'leg_press'], 3, 8, 12), s(LEGEXT, 3, 12, 15), s(RDL, 3, 8, 12), s(LEGCURL, 2, 12, 15), s(CALF, 4, 10, 15)] },
      { naziv: 'Chest and arms', vjezbe: [s(['bucice_ravna', 'bench'], 6, 3, 3), s(INCLINE, 3, 8, 12), s(['letenje_kabel', 'letenje_sprava'], 2, 12, 15), s(CURL, 3, 8, 12), s(['biceps_kosa', 'cekic'], 2, 12, 15), s(PUSHDOWN, 3, 8, 12), s(OVERHEAD_TRI, 2, 12, 15)] }
    ]
  },
  {
    id: 'arnold', naziv: 'Arnold split', autor: 'Arnold Schwarzenegger', razina: 'Advanced', cilj: prevedi('Muscle'), oprema: 'teretana', daniTjedno: 6,
    opis: prevedi('Chest and back, shoulders and arms, legs, each twice a week with lots of volume.'),
    dani: [
      { naziv: 'Chest and back', vjezbe: [s(BP, 4, 6, 10), s(PULLUP, 4, 6, 10, { uz: true }), s(INCLINE, 3, 8, 12), s(ROW, 3, 8, 12, { uz: true }), s(['letenje_kabel', 'letenje_sprava'], 3, 10, 15), s(CROW, 3, 10, 12, { uz: true })] },
      { naziv: 'Shoulders and arms', vjezbe: [s(OHP, 4, 6, 10), s(LATERAL, 4, 12, 15), s(FACEPULL, 3, 12, 15), s(CURL, 4, 8, 12), s(OVERHEAD_TRI, 4, 8, 12, { uz: true }), s(HAMMER, 3, 10, 12), s(PUSHDOWN, 3, 10, 12, { uz: true })] },
      { naziv: 'Legs', vjezbe: [s(SQ, 5, 6, 10), s(RDL, 4, 8, 10), s(LEGPRESS, 3, 10, 12), s(LEGCURL, 3, 10, 12), s(LEGEXT, 3, 12, 15), s(CALF, 5, 10, 15), s(CORE, 3, 10, 15)] }
    ]
  },
  {
    id: 'bro_split', naziv: 'Bro split', razina: 'Intermediate', cilj: prevedi('Muscle'), oprema: 'teretana', daniTjedno: 5,
    opis: prevedi('One body part a day: chest, back, shoulders, legs, arms. Each muscle hit hard once a week.'),
    dani: [
      { naziv: 'Chest', vjezbe: [s(BP, 4, 6, 10), s(INCLINE, 3, 8, 12), s(['sprava_prsa', 'bucice_ravna'], 3, 10, 12), s(['letenje_kabel', 'letenje_sprava'], 3, 12, 15), s(['propadanja', 'sklekovi'], 2, 8, 15)] },
      { naziv: 'Back', vjezbe: [s(DL, 3, 5, 8), s(PULLUP, 3, 6, 10), s(ROW, 3, 8, 10), s(CROW, 3, 10, 12), s(['veslanje_bucica'], 3, 10, 12), s(FACEPULL, 3, 15, 20)] },
      { naziv: 'Shoulders', vjezbe: [s(OHP, 4, 6, 10), s(['arnold', 'bucice_iznad'], 3, 8, 12), s(LATERAL, 4, 12, 20), s(['lateralno_kabel', 'lateralno_sprava'], 3, 12, 20), s(FACEPULL, 3, 15, 20)] },
      { naziv: 'Legs', vjezbe: [s(SQ, 4, 6, 10), s(LEGPRESS, 3, 10, 12), s(RDL, 3, 8, 10), s(LEGEXT, 3, 12, 15), s(LEGCURL, 3, 10, 15), s(CALF, 4, 12, 15)] },
      { naziv: 'Arms', vjezbe: [s(CURL, 4, 8, 12), s(PUSHDOWN, 4, 8, 12, { uz: true }), s(['biceps_kosa', 'pregib_sprava'], 3, 10, 12), s(OVERHEAD_TRI, 3, 10, 12, { uz: true }), s(HAMMER, 3, 10, 12), s(['dijamant_sklek', 'triceps_kabel'], 3, 10, 15, { uz: true })] }
    ]
  },
  {
    id: 'glute_focus', naziv: 'Glutes and legs focus', razina: 'Beginner', cilj: prevedi('Glutes'), oprema: 'teretana', daniTjedno: 3,
    opis: prevedi('Full body three times a week with hip thrusts and hinges first, for stronger, rounder glutes.'),
    dani: [
      { naziv: 'Day A', vjezbe: [s(THRUST, 4, 8, 12), s(RDL, 3, 8, 10), s(['goblet_cucanj', 'leg_press'], 3, 10, 12), s(['abdukcija', 'most_tt'], 3, 15, 20), s(LAT, 3, 10, 12), s(['bucice_ravna', 'sprava_prsa'], 3, 10, 12)] },
      { naziv: 'Day B', vjezbe: [s(['iskorak_bucice', 'step_up'], 3, 10, 12), s(THRUST, 3, 12, 15), s(LEGCURL, 3, 10, 15), s(['adukcija'], 3, 12, 15), s(DBROW, 3, 10, 12), s(LATERAL, 3, 12, 15)] },
      { naziv: 'Day C', vjezbe: [s(['trap_bar', 'rumunjsko', 'rdl_bucice'], 3, 6, 8), s(['hip_thrust', 'most_bucica'], 3, 8, 10), s(LEGPRESS, 3, 12, 15), s(['abdukcija', 'most_tt'], 3, 15, 20), s(INCLINE, 3, 10, 12), s(CROW, 3, 10, 12)] }
    ]
  },
  {
    id: 'home_dumbbell', naziv: 'Home dumbbell full body', razina: 'Beginner', cilj: prevedi('General fitness'), oprema: 'doma', daniTjedno: 3,
    opis: prevedi('Only dumbbells and a mat. Three full-body sessions with a little core work at the end.'),
    dani: [
      { naziv: 'Day A', vjezbe: [s('goblet_cucanj', 3, 10, 15), s('bucice_ravna', 3, 8, 12), s('veslanje_bucica', 3, 10, 12), s('rdl_bucice', 3, 10, 12), s('lateralno', 2, 12, 20), s('dead_bug', 2, 8, 12)] },
      { naziv: 'Day B', vjezbe: [s('iskorak_bucice', 3, 8, 12), s('bucice_iznad', 3, 8, 12), s(['bucice_kosa', 'sklekovi'], 3, 8, 12), s('most_bucica', 3, 12, 15), s('cekic', 2, 10, 12), s('bocni_plank', 2, 20, 40)] },
      { naziv: 'Day C', vjezbe: [s('step_up', 3, 8, 12), s('sklekovi', 3, 8, 20), s('veslanje_bucica', 3, 10, 12), s('rdl_bucice', 3, 10, 12), s('triceps_iznad', 2, 10, 12), s('plank', 2, 30, 60)] }
    ]
  },
  {
    id: 'bodyweight', naziv: 'Bodyweight routine', razina: 'Beginner', cilj: prevedi('General fitness'), oprema: 'bez', daniTjedno: 3,
    opis: prevedi('No weights at all, a pull-up bar helps. Push, pull and legs in pairs, with core at the end.'),
    dani: [
      { naziv: 'Full body', vjezbe: [s(['zgibovi', 'australsko'], 3, 5, 8), s('sklekovi', 3, 5, 12, { uz: true }), s('cucanj_tt', 3, 10, 20), s('most_tt', 3, 10, 15, { uz: true }), s('pike_sklek', 3, 5, 10), s('dijamant_sklek', 2, 6, 12), s('dead_bug', 3, 8, 12), s('bocni_plank', 2, 20, 40)] }
    ]
  }
];

/** Workouts a week the plan asks for: a program whose days take turns says it itself, otherwise each day is one of them. */
export function daniPlana(plan: Pick<Plan, 'programId' | 'dani'>): number {
  const pr = PROGRAMI.find((p) => p.id === plan.programId);
  return pr && pr.dani.length < pr.daniTjedno ? pr.daniTjedno : plan.dani.length;
}

/**
 * A program turned into this user's plan: each exercise is the first choice that fits their equipment and joints
 * (and their own swaps), so a missing machine never blocks the program. The plan starts today.
 */
export function planIzPrograma(pr: Program, profil: Pick<Profil, 'oprema' | 'problemi' | 'iskljuceneVjezbe' | 'zamjene'>, vlastite: Vjezba[], sada = new Date()): Plan {
  const k = kontekstIz(profil, vlastite);
  const dani: PlanDan[] = pr.dani.map((d) => {
    const iskoristene = new Set<string>();
    const vjezbe: PlanVjezba[] = [];
    let prethodnaUzeta = false;
    for (const st of d.vjezbe) {
      const v = odaberi(st.izbor, k, iskoristene);
      const spoji = !!st.uz && prethodnaUzeta;
      prethodnaUzeta = !!v;
      if (!v) continue;
      iskoristene.add(v.id);
      vjezbe.push({
        vjezbaId: v.id, serije: st.serije, repMin: st.repMin, repMax: st.repMax ?? st.repMin,
        // Percentages of a maximum are for weights; a bodyweight stand-in keeps the plain sets and reps.
        ...(st.amrap ? { amrap: true } : {}), ...(st.posto && v.tip === 'kg' ? { posto: st.posto } : {}), ...(st.rpe ? { rpe: st.rpe } : {}),
        ...(spoji ? { uz: true } : {}), ...(st.tjedni && v.tip === 'kg' ? { tjedni: st.tjedni } : {})
      });
    }
    return { naziv: d.naziv, vjezbe };
  });
  return { id: 'aktivni', splitId: `program:${pr.id}`, splitNaziv: pr.naziv, dani, programId: pr.id, pocetak: sada.toISOString(), ...(pr.faze ? { faze: pr.faze } : {}) };
}

/** What a program works most: every muscle's share of its weekly sets against the muscle that gets the most, 0 to 1. */
export function naglasakPrograma(dani: Pick<PlanDan, 'vjezbe'>[], katalog: Map<string, Vjezba>): Partial<Record<Misic, number>> {
  const serija: Partial<Record<Misic, number>> = {};
  for (const { vjezbaId, serije } of dani.flatMap((d) => d.vjezbe)) {
    const v = katalog.get(vjezbaId);
    if (!v || v.istezanje || misicVjezbe(v) === 'kardio') continue;
    serija[misicVjezbe(v)] = (serija[misicVjezbe(v)] ?? 0) + serije;
    for (const m of brojeniSporedni(v)) if (m !== 'kardio') serija[m] = (serija[m] ?? 0) + serije / 2;
  }
  const najvise = Math.max(1, ...Object.values(serija));
  return Object.fromEntries(Object.entries(serija).map(([m, n]) => [m, n / najvise]));
}
