import type { OpremaPrednja } from '../../lib/pokret/opremaPrednja';
import { popuniPrednji, type PokretPrednji, type PozaPrednja, type UdP } from '../../lib/pokret/pozaPrednja';
import type { Tocka } from '../../lib/pokret/tipovi';
import { KABELI_SPRIJEDA } from './kabeliSprijeda';
import { bocniUpor, bokDolje, GORE, MIRNA, P, PODLAKTICA_POD, SJEDI, STOJI, STOLICA, uStranu, zajedno, type BezRuku } from './sprijedaOsnove';

const B: OpremaPrednja[] = [{ v: 'bucica', os: 'o' }];
const lijeva = (o: OpremaPrednja[]): OpremaPrednja[] => o.map((x) => ({ ...x, ruka: 'l' }) as OpremaPrednja);

/** Arms up to the sides. */
const odrucenje = (o: Partial<PokretPrednji> & { do?: readonly [number, number]; jedna?: boolean; tijelo?: BezRuku; kr?: readonly [number, number] } = {}): PokretPrednji => {
  const { do: kraj = [86, 90], jedna, tijelo = STOJI, kr, ...ost } = o, e = jedna ? { e: MIRNA } : {};
  return P({ ...tijelo, a: { k: [10, 14], kr: [1, 1] }, ...e }, { ...tijelo, a: { k: kraj, kr: kr ?? [1, 1] }, ...e }, { oprema: jedna ? lijeva(B) : B, ...ost });
};

/** Face down on a bench, seen from above: the arms open from under the chest. */
const obrnutoLetenje = (tijelo: BezRuku, o: Partial<PokretPrednji> = {}): PokretPrednji =>
  P({ ...tijelo, a: { k: [20, 0], kr: [0.42, 0.42] } }, { ...tijelo, a: { k: [90, 94], kr: [1, 0.98] } }, { pogled: 'straznji', oprema: [{ v: 'bucica', os: 'y' }], ...o });

/** Lying on the back, seen from above. */
const LEZI: BezRuku = { kuk: [0, 0.62], n: { k: [10, 4], kr: [0.86, 0.3] } };
const letenje = (o: Partial<PokretPrednji> = {}, tijelo = LEZI): PokretPrednji =>
  P({ ...tijelo, a: { k: [86, 90], kr: [0.22, -0.66] } }, { ...tijelo, a: { k: [84, 90], kr: [0.97, 0.94] } }, { odozgo: true, oprema: [{ v: 'klupaOdozgo' }, { v: 'bucica', os: 'y' }], ...o });

/** A wide squat: the knees go out over the toes. */
function siroki(a: (y: number) => UdP, o: Partial<PokretPrednji> = {}): PokretPrednji {
  const poza = (y: number, kt: number): PozaPrednja => ({ kuk: [0, y], kt, n: { c: [0.36, 0.128] }, a: a(y + 0.598 * kt) });
  return P(poza(0.85, 1), poza(0.52, 0.93), o);
}
const spusteno = (v: number): UdP => ({ c: [0.05, v - 0.57] });

/** A wide pull from the floor: the arms straight between the knees. */
function sumo(od: number, oprema: OpremaPrednja[], z = 0.13): PokretPrednji {
  const r = (y: number, kt: number) => y + 0.525 * kt, n = { c: [0.36, 0.128] as const };
  return P({ kuk: [0, 0.5], kt: 0.56, kg: 0.86, n, a: { c: [z, Math.max(od, r(0.5, 0.56) - 0.5)] } }, { kuk: [0, 0.852], kt: 1, n, a: { c: [z, r(0.852, 1) - 0.5] } }, { oprema });
}

/** The leg goes behind and across; the standing thigh comes towards you. */
function naklon(ruke: (x: number, y: number) => Pick<PozaPrednja, 'a' | 'e'>, o: Partial<PokretPrednji> = {}): PokretPrednji {
  return P({ kuk: [0, 0.905], n: { k: [0, 0] }, ...ruke(0, 1.265) }, { kuk: [0.05, 0.62], t: 3, kt: 0.95, n: { k: [-24, -34], kr: [1, 0.34] }, m: { k: [14, -2], kr: [0.3, 1] }, ...ruke(0.068, 0.96) }, o);
}
const sBokovima = (p: BezRuku): PozaPrednja => ({ ...p, a: { c: [0.17 - p.kuk[0], p.kuk[1] + 0.07] }, e: { c: [0.17 + p.kuk[0], p.kuk[1] + 0.07] } });

/** On the side on the floor, head to the right; the picture's left side is on top, and that leg lies on the other one. */
const naBoku = (): BezRuku => ({ kuk: [0, 0.185], t: 84, n: { k: [82, 82] }, m: { k: [-89, -89] } });
const GLAVA_NA_RUCI: UdP = { k: [94, 178], kr: [0.9, 0.75] };

/** Sitting on the floor with the soles together, or with the shins crossed. */
const TABANI: BezRuku = { kuk: [0, 0.13], n: { k: [82, -84], kr: [0.86, 1.03] } }, PREKRIZENE: BezRuku = { kuk: [0, 0.13], n: { k: [82, -82], kr: [0.66, 0.98] } };
const NA_KUKU: UdP = { k: [44, -46] };

const POPIS: Record<string, PokretPrednji> = {
  cross_body_hammer_curl: P({ ...STOJI, a: { k: [7, 24], kr: [1, 1] }, e: MIRNA }, { ...STOJI, a: { k: [5, 40], kr: [0.97, -0.92] }, e: MIRNA }, { oprema: [{ v: 'bucica', os: 'o' }], s: 2.8 }),
  sumo_deadlift_kettlebell: sumo(0.36, [{ v: 'uObje', sto: 'girja' }], 0.045),
  sumo_deadlift: sumo(0.25, [{ v: 'sipka' }]),
  // Shoulders
  lateralno: odrucenje(),
  single_arm_lateral_raise_dumbbell: odrucenje({ jedna: true }),
  scaption_raise_dumbbell: odrucenje({ do: [92, 98], kr: [0.82, 0.82] }),
  lu_raise_dumbbell: odrucenje({ do: [172, 178] }),
  band_lateral_raise: odrucenje({ oprema: [{ v: 'traka', od: [-0.12, 0.04], na: 'l' }, { v: 'traka', od: [0.12, 0.04], na: 'd' }] }),
  lean_away_lateral_raise: P({ ...STOJI, kuk: [-0.07, 0.89], t: -14, a: { k: [2, 6] }, e: { c: [0.3, 1.36] } }, { ...STOJI, kuk: [-0.07, 0.89], t: -14, a: { k: [84, 88] }, e: { c: [0.3, 1.36] } }, { oprema: [{ v: 'stup', x: 0.33 }, ...lijeva(B)] }),
  chest_supported_reverse_fly: obrnutoLetenje({ kuk: [0, 0.78], n: { k: [6, 4], kr: [0.9, 0.86] } }, { oprema: [{ v: 'klupaOdozgo' }, { v: 'bucica', os: 'y' }], odozgo: true }),
  incline_y_raise_dumbbell: P({ kuk: [0, 0.78], n: { k: [6, 4], kr: [0.9, 0.86] }, a: { k: [20, 0], kr: [0.42, 0.42] } }, { kuk: [0, 0.78], n: { k: [6, 4], kr: [0.9, 0.86] }, a: { k: [150, 154], kr: [1, 1] } }, { pogled: 'straznji', odozgo: true, oprema: [{ v: 'klupaOdozgo' }, { v: 'bucica', os: 'x' }] }),
  band_pull_apart: P({ ...STOJI, a: { k: [88, 88], kr: [0.12, 0.12] } }, { ...STOJI, a: { k: [88, 90], kr: [1, 1] } }, { pogled: 'straznji', rukeIza: true, oprema: [{ v: 'trakaIzmedu', sto: 'saka' }] }),
  external_rotation_band: P({ ...STOJI, a: { k: [6, 90], kr: [1, -0.7] }, e: MIRNA }, { ...STOJI, a: { k: [6, 90], kr: [1, 0.86] }, e: MIRNA }, { pogled: 'straznji', rukeIza: true, oprema: [{ v: 'traka', od: [0.95, 1.18], na: 'l' }], s: 2.8 }),
  internal_rotation_band: P({ ...STOJI, a: { k: [6, 90], kr: [1, 0.86] }, e: MIRNA }, { ...STOJI, a: { k: [6, 90], kr: [1, -0.7] }, e: MIRNA }, { oprema: [{ v: 'traka', od: [-1.0, 1.18], na: 'l' }], s: 2.8 }),
  external_rotation_dumbbell: P({ ...naBoku(), a: { k: [88, 180], kr: [1, -0.6] }, e: GLAVA_NA_RUCI }, { ...naBoku(), a: { k: [88, 180], kr: [1, 0.86] }, e: GLAVA_NA_RUCI }, { pogled: 'straznji', rukeIza: true, oprema: [{ v: 'bucica', os: 'o', ruka: 'l' }], s: 2.8 }),
  side_lying_rear_delt_raise: P({ ...naBoku(), a: { k: [150, 60], kr: [0.3, 0.3] }, e: GLAVA_NA_RUCI }, { ...naBoku(), a: { k: [172, 172], kr: [1, 1] }, e: GLAVA_NA_RUCI }, { pogled: 'straznji', oprema: [{ v: 'bucica', os: 'x', ruka: 'l' }] }),
  cuban_press_dumbbell: { pogled: 'straznji', poze: [{ ...STOJI, a: { k: [12, 180], kr: [1, -1] } }, { ...STOJI, a: { k: [86, 180], kr: [1, -0.95] } }, { ...STOJI, a: { k: [86, 180], kr: [1, 0.95] } }, { ...STOJI, a: { k: [166, 180], kr: [1, 1] } }], oprema: [{ v: 'bucica', os: 'x' }], s: 5 },

  // Chest flyes, from above
  chest_fly_dumbbell: letenje(),
  floor_fly_dumbbell: letenje({ oprema: [{ v: 'bucica', os: 'y' }] }),
  chest_fly_band: letenje({ odozgo: false, oprema: [{ v: 'traka', od: [-0.95, 1.4], na: 'l' }, { v: 'traka', od: [0.95, 1.4], na: 'd' }] }, STOJI),

  // Legs to the side
  sumo_squat_bodyweight: siroki((v) => ({ c: [0.05, v - 0.2] }), { dlan: true }),
  sumo_squat_dumbbell: siroki(spusteno, { oprema: [{ v: 'uObje', sto: 'bucica' }] }),
  sumo_squat_kettlebell: siroki(spusteno, { oprema: [{ v: 'uObje', sto: 'girja' }] }),
  lateral_lunge: uStranu((x, y) => ({ c: [0.05 - x, y + 0.36] }), { dlan: true }),
  lateral_lunge_dumbbell: uStranu((x, y) => ({ c: [0.055 - x, y + 0.38] }), { oprema: [{ v: 'uObje', sto: 'bucica' }] }),
  cossack_squat: P({ kuk: [0, 0.8], n: { c: [0.5, 0.128] }, a: { c: [0.05, 1.18] } }, { kuk: [-0.34, 0.44], kt: 0.84, n: { c: [0.5, 0.128] }, a: { c: [0.05 + 0.34, 0.8] }, e: { c: [0.05 - 0.34, 0.8] } }, { dlan: true }),
  curtsy_lunge: naklon(() => ({ a: { k: [44, -46] } })),
  curtsy_lunge_dumbbell: naklon((x, y) => zajedno(x, y), { oprema: [{ v: 'uObje', sto: 'bucica' }] }),
  standing_side_leg_raise: P({ ...STOJI, n: { k: [3, 3] }, m: { c: [0.11, 0.128] }, a: NA_KUKU, e: { c: [0.42, 1.24] } }, { ...STOJI, kuk: [0.03, 0.905], t: 4, n: { k: [40, 40] }, m: { c: [0.11, 0.128] }, a: NA_KUKU, e: { c: [0.42, 1.24] } }, { pogled: 'straznji', oprema: [{ v: 'stup', x: 0.44 }] }),
  leg_swing_side_to_side: (() => { const a: UdP = { c: [0.25, 1.24], kr: [0.62, 0.62] }, m: UdP = { c: [0.11, 0.128] }; return P({ ...STOJI, n: { k: [-20, -22] }, m, a }, { ...STOJI, n: { k: [44, 44] }, m, a }, { pogled: 'straznji', rukeIza: true, oprema: [{ v: 'precka', y: 1.24 }], s: 2 }); })(),
  lateral_band_walk: P(sBokovima({ kuk: [0, 0.76], n: { c: [0.14, 0.128], unutra: 0.34 } }), sBokovima({ kuk: [-0.12, 0.76], n: { c: [0.42, 0.128], unutra: 0.34 }, m: { c: [0.14, 0.128], unutra: 0.34 } }), { pogled: 'straznji', oprema: [{ v: 'trakaIzmedu', sto: 'glezanj' }], s: 2 }),
  monster_walk: P(sBokovima({ kuk: [-0.05, 0.78], n: { c: [0.27, 0.128], unutra: 0.3 }, m: { c: [0.27, 0.2], unutra: 0.3 } }), sBokovima({ kuk: [0.05, 0.78], n: { c: [0.27, 0.2], unutra: 0.3 }, m: { c: [0.27, 0.128], unutra: 0.3 } }), { pogled: 'straznji', oprema: [{ v: 'trakaIzmedu', sto: 'koljeno' }], s: 1.8 }),
  seated_hip_abduction_band: P({ ...SJEDI, n: { c: [0.15, 0.128], kr: [0.2, 1] }, a: { c: [0.32, 0.52] } }, { ...SJEDI, n: { c: [0.15, 0.128], kr: [0.66, 0.96] }, a: { c: [0.32, 0.52] } }, { oprema: [STOLICA, { v: 'trakaIzmedu', sto: 'koljeno' }], s: 2.6 }),
  side_lying_leg_raise: P({ ...naBoku(), a: { k: [70, 20], kr: [0.7, 0.5] }, e: GLAVA_NA_RUCI }, { ...naBoku(), n: { k: [122, 122] }, a: { k: [70, 20], kr: [0.7, 0.5] }, e: GLAVA_NA_RUCI }, { pogled: 'straznji', dlan: true }),
  side_lying_hip_adduction: P({ ...naBoku(), n: { k: [122, 6], kr: [0.66, 1.02] }, m: { k: [-89, -89] }, a: { k: [70, 20], kr: [0.7, 0.5] }, e: GLAVA_NA_RUCI }, { ...naBoku(), n: { k: [122, 6], kr: [0.66, 1.02] }, m: { k: [-107, -107] }, a: { k: [70, 20], kr: [0.7, 0.5] }, e: GLAVA_NA_RUCI }, { dlan: true }),
  clamshell: (() => {
    // From behind: the bent thighs point away from you, the feet stay together and only the top knee opens.
    const g = naBoku(), m: UdP = { c: [-0.54, 0.075], kr: [0.72, 0.72] }, a: UdP = { k: [70, 20], kr: [0.7, 0.5] };
    return P({ ...g, n: { c: [0.55, 0.185], kr: [0.73, 0.73] }, m, a, e: GLAVA_NA_RUCI }, { ...g, n: { c: [0.55, 0.185], kr: [1.02, 1.02] }, m, a, e: GLAVA_NA_RUCI }, { pogled: 'straznji', dlan: true, oprema: [{ v: 'trakaIzmedu', sto: 'koljeno' }] });
  })(),
  lateral_step_up: {
    pogled: 'prednji', oprema: [{ v: 'kutija', x: -0.24, w: 0.46, h: 0.36 }], s: 4.2,
    poze: [
      { kuk: [0.02, 0.86], t: -6, n: { c: [0.25, 0.488], kr: [0.34, 0.95] }, m: { c: [0.2, 0.14] }, a: NA_KUKU },
      { kuk: [-0.08, 1.08], t: -3, n: { c: [0.25, 0.488], kr: [0.8, 0.98] }, m: { c: [0.16, 0.47] }, a: NA_KUKU },
      { kuk: [-0.15, 1.265], t: 0, n: { c: [0.25, 0.488] }, m: { c: [-0.05, 0.488] }, a: NA_KUKU }
    ]
  },

  // Side planks and side bends
  bocni_plank: P({ ...bocniUpor(76), a: GORE, e: PODLAKTICA_POD }, { ...bocniUpor(76, { b: 1.5 }), a: GORE, e: PODLAKTICA_POD }, { dlan: true, s: 4 }),
  kneeling_side_plank: P({ ...bocniUpor(69.5, { koljena: true }), a: GORE, e: PODLAKTICA_POD }, { ...bocniUpor(69.5, { koljena: true, b: 1.5 }), a: GORE, e: PODLAKTICA_POD }, { dlan: true, s: 4 }),
  side_plank_hip_dip: (() => { const [g, d] = bokDolje(bocniUpor(76), 0.17, -34); return P({ ...g, a: NA_KUKU, e: PODLAKTICA_POD }, { ...d, a: NA_KUKU, e: PODLAKTICA_POD }, { dlan: true }); })(),
  copenhagen_plank: (() => { const p: PozaPrednja = { ...bocniUpor(86), kuk: [0, 0.4], t: 84, n: { k: [88, 88] }, m: { k: [-87, -87] }, a: GORE, e: PODLAKTICA_POD }; return P(p, { ...p, b: 1.5 }, { dlan: true, s: 4, oprema: [{ v: 'klupa', x: -0.68, w: 0.4, y: 0.42 }] }); })(),
  side_crunch: (() => { const g: BezRuku = { ...naBoku(), n: { k: [78, 92], kr: [0.94, 0.9] }, m: { k: [-84, -95], kr: [0.94, 0.9] } }, e: UdP = { k: [-78, -168], kr: [0.9, 0.66] }; return P({ ...g, b: 0, a: { k: [150, -30], kr: [0.9, 0.9] }, e }, { ...g, b: -28, a: { k: [128, -50], kr: [0.9, 0.9] }, e }, { dlan: true, s: 2.6 }); })(),
  side_bend_dumbbell: P({ ...STOJI, b: 8, a: { k: [6, 4] }, e: { k: [48, -44] } }, { ...STOJI, b: -24, a: { k: [4, 2] }, e: { k: [30, -60] } }, { oprema: [{ v: 'bucica', os: 'o', ruka: 'l' }], s: 2.8 }),
  standing_side_bend_stretch: P({ ...STOJI, b: 0, a: { k: [172, 176] }, e: { c: [0.2, 0.98] } }, { ...STOJI, kuk: [-0.05, 0.9], t: 4, b: 26, a: { k: [212, 226] }, e: { c: [0.18, 0.965] } }, { dlan: true, s: 5 }),
  seated_side_stretch: P({ ...PREKRIZENE, b: 0, a: { k: [170, 176] }, e: { c: [0.36, 0.07] } }, { ...PREKRIZENE, b: 28, a: { k: [212, 226] }, e: { c: [0.36, 0.07] } }, { dlan: true, bezStopala: true, s: 5 }),
  seated_neck_side_stretch: P({ ...SJEDI, g: 0, a: { c: [0.25, 0.6] }, e: { c: [-0.05, 1.47] } }, { ...SJEDI, g: 30, a: { c: [0.25, 0.6] }, e: { c: [0.05, 1.45] } }, { oprema: [STOLICA], dlan: true, s: 5 }),
  kb_windmill: P({ kuk: [0, 0.87], n: { c: [0.3, 0.128] }, a: { k: [178, 180] }, e: { k: [10, 6] } }, { kuk: [-0.12, 0.84], t: 26, b: 42, g: -30, n: { c: [0.3, 0.128] }, a: { k: [178, 180] }, e: { k: [-2, 0] } }, { oprema: [{ v: 'girja', ruka: 'l', gore: true }], s: 4.4 }),
  landmine_rotation: { pogled: 'prednji', poze: [{ kuk: [0, 0.86], t: -4, b: -6, n: { c: [0.28, 0.128] }, ...zajedno(-0.32, 1.1) }, { kuk: [0, 0.86], t: 0, b: 0, n: { c: [0.28, 0.128] }, ...zajedno(0, 1.72) }, { kuk: [0, 0.86], t: 4, b: 6, n: { c: [0.28, 0.128] }, ...zajedno(0.32, 1.1) }], oprema: [{ v: 'traka', od: [0, 0.03], na: 'l' }], s: 3.6 },
  rotational_throw_medicine_ball: P({ kuk: [0.05, 0.82], t: 3, b: 6, n: { c: [0.26, 0.128] }, ...zajedno(0.34, 0.98, 0.1) }, { kuk: [-0.05, 0.86], t: -3, b: -4, n: { c: [0.26, 0.128] }, ...zajedno(-0.44, 1.36, 0.1) }, { oprema: [{ v: 'uObje', sto: 'medicinka' }], s: 2.4 }),
  hanging_windshield_wiper: { pogled: 'prednji', poze: [112, 180, 248].map((k) => ({ kuk: [0, 1.17] as Tocka, t: (k - 180) * 0.1, n: { k: [k, k] as const, kr: [0.9, 0.96] as const }, m: { k: [-k, -k] as const, kr: [0.9, 0.96] as const }, a: { c: [0.24, 2.18] as Tocka } })), oprema: [{ v: 'precka', y: 2.19 }], s: 3.8 },

  // Stretches
  wall_angel: P({ ...STOJI, a: { k: [74, 176] } }, { ...STOJI, a: { k: [150, 180] } }, { pogled: 'straznji', dlan: true, s: 4 }),
  doorway_chest_stretch: P({ ...STOJI, a: { k: [84, 176], kr: [0.9, 1] } }, { ...STOJI, kt: 1.01, a: { k: [94, 182], kr: [1, 1] } }, { oprema: [{ v: 'okvir', w: 0.5 }], dlan: true, s: 5 }),
  cross_body_shoulder_stretch: P({ ...STOJI, a: { k: [-20, -40], kr: [0.7, 0.9] }, e: { k: [30, -90], kr: [1, 0.7] } }, { ...STOJI, a: { k: [-86, -88], kr: [0.86, 1] }, e: { k: [28, -140], kr: [0.72, 0.98] } }, { dlan: true, s: 5 }),
  bound_angle_pose: P({ ...TABANI, n: { k: [100, -112], kr: [0.86, 1.03] }, a: { c: [0.05, 0.13] } }, { ...TABANI, a: { c: [0.05, 0.1] } }, { dlan: true, bezStopala: true, s: 4 }),
  butterfly_forward_fold: P({ ...TABANI, kt: 1, kg: 1, a: { c: [0.05, 0.1] } }, { ...TABANI, kt: 0.62, kg: 0.7, a: { c: [0.05, 0.1] } }, { dlan: true, bezStopala: true, s: 5 }),
  seated_straddle_stretch: P({ kuk: [0, 0.13], kt: 1, kg: 1, n: { k: [80, 80], kr: [0.95, 0.95] }, a: { c: [0.2, 0.16] } }, { kuk: [0, 0.13], kt: 0.58, kg: 0.66, n: { k: [80, 80], kr: [0.95, 0.95] }, a: { c: [0.3, 0.08] } }, { dlan: true, s: 5 }),
  supine_spinal_twist: { pogled: 'prednji', odozgo: true, dlan: true, poze: [[74, -74], [8, 8], [-74, 74]].map(([l, d]) => ({ kuk: [0, 0.72] as Tocka, t: 0, n: { k: [l, l * 0.3] as const, kr: [0.86, 0.72] as const }, m: { k: [d, d * 0.3] as const, kr: [0.86, 0.72] as const }, a: { k: [88, 90] as const } })), s: 6 }
};

export const SPRIJEDA: Record<string, PokretPrednji> = Object.fromEntries(Object.entries({ ...POPIS, ...KABELI_SPRIJEDA }).map(([k, p]) => [k, popuniPrednji(p)]));
