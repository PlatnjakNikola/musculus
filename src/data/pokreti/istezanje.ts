import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { KLEK, KLEK_Y, NA_KUKOVIMA, prsti, ravno, tijelo, type Pokreti } from './pomoc';

type BezRuku = Omit<Poza, 'a'>;
/** Into a stretch and slowly back out of it. */
const u = (a: Poza, b: Poza, s = 5, oprema?: Oprema[]): Pokret => ({ poze: [a, b], s, oprema });
const stoj: BezRuku = { kuk: [0, 0.905], t: 0, n: { ...ravno(0), s: 0 } };
const PUSTI: RukaPoza = { k: [2, 8], dlan: true };
const naPod = (p: BezRuku, dx = 0.02): Poza => ({ ...p, a: { c: [tijelo(p).ruka.rame[0] + dx, 0.035], dlan: true, s: 90, z: 0.2, l: [-1, 0, 0.3] } });
const cet: BezRuku = { kuk: [0, KLEK_Y], t: 82, g: -14, n: KLEK };
/** From the knees: the ankle on the floor, the thigh by its angle, so the knee stays where it is. */
const NA_KOLJENIMA: Tocka = [-0.385, 0.06];
const dijete: Poza = { glezanj: NA_KOLJENIMA, t: 86, b: 8, g: -4, n: { k: [66, -90], s: -166 }, a: { c: [0.6, 0.035], dlan: true, s: 90, z: 0.2, l: [0, -0.2, 1] } };
const kobraKoljena: Poza = { glezanj: NA_KOLJENIMA, t: 72, b: -34, g: -16, n: { k: [-79, -90], s: -166 }, a: { c: [0.84, 0.035], dlan: true, s: 90, z: 0.24, l: [-1, 0, 0.3] } };
const kobra: Poza = { kuk: [0, 0.13], t: 72, b: -34, g: -16, n: { c: [-0.775, 0.07], s: -166 }, a: { c: [0.44, 0.035], dlan: true, s: 90, z: 0.24, l: [-1, 0, 0.3] } };
/** Hips high, heels towards the floor. */
const pas: Poza = { kuk: [0, 0.86], t: 138, g: 0, n: { c: [-0.36, 0.16], s: -10 }, a: { c: [0.68, 0.035], dlan: true, s: 90, z: 0.22, l: [0, -0.2, 1] } };
const sjediPod = (t: number, b: number): BezRuku => ({ kuk: [0, 0.118], t, b, n: { k: [90, 90], s: 84 } });
const lezi: BezRuku = { kuk: [0, 0.118], t: -90, g: 0, n: { ...ravno(0.46), s: 0 } };
const STOLICA: Oprema = { v: 'klupa', od: [-0.3, 0.41], do: [0.16, 0.41] };
const sjedi: BezRuku = { kuk: [0, 0.555], t: 0, n: { ...ravno(0.42), s: 0 } };
const klekIskorak = (x: number, hx: number, hy: number, t: number, b = 0): BezRuku => ({ kuk: [hx, hy], t, b, n: { ...ravno(x), s: 0 }, d: { c: [-0.62, 0.06], s: -166 } });
/** Both arms swing or circle; the body stands. */

export const ISTEZANJE: Pokreti = {
  // Back
  cat_cow: u({ ...naPod(cet), t: 74, b: 22, g: 26 }, { ...naPod(cet), t: 92, b: -22, g: -30 }, 4.4),
  seated_cat_cow: u({ ...sjedi, t: -10, b: 30, g: 26, a: { c: [0.26, 0.68], dlan: true, s: 70, l: [-1, -0.3, 0.3] } }, { ...sjedi, t: 8, b: -16, g: -18, a: { c: [0.26, 0.68], dlan: true, s: 70, l: [-1, -0.3, 0.3] } }, 4.4, [STOLICA]),
  childs_pose: u({ glezanj: NA_KOLJENIMA, t: 82, b: 0, g: -14, n: { k: [0, -90], s: -166 }, a: dijete.a }, dijete),
  cobra_to_childs_pose: u(kobraKoljena, { ...dijete, a: { ...dijete.a, c: [0.64, 0.035] } }),
  kneeling_cobra_push_up: { poze: [{ ...dijete, a: { ...dijete.a, c: [0.67, 0.035] } }, { glezanj: NA_KOLJENIMA, t: 88, b: -4, g: -10, n: { k: [-66, -90], s: -166 }, a: { ...kobraKoljena.a, c: [0.67, 0.035] } }, { ...kobraKoljena, a: { ...kobraKoljena.a, c: [0.67, 0.035] } }], s: 4.4 },
  segmental_roll_down: u({ ...stoj, b: 0, g: 0, a: { c: [0.06, 0.88], dlan: true, s: 0, l: [-1, 0, 0.2] } }, { kuk: [-0.08, 0.9], t: 84, b: 64, g: 20, n: { ...ravno(0), s: 0 }, a: { c: [0.16, 0.2], dlan: true, s: 0, l: [-1, 0, 0.2] } }),
  seated_pelvic_rotation: u({ ...sjedi, t: -14, b: 18, g: 0, a: NA_KUKOVIMA.a }, { ...sjedi, t: 12, b: -10, g: 0, a: NA_KUKOVIMA.a }, 3.4, [STOLICA]),
  thoracic_extension_foam_roller: u({ ...lezi, kuk: [0, 0.14], t: -84, b: 26, g: 10, a: { c: [0.03, 0.67], trup: true, z: 0.13, l: [0.4, -0.1, 1.2], dlan: true, s: 214 } }, { ...lezi, kuk: [0, 0.14], t: -78, b: -14, g: -8, a: { c: [0.03, 0.67], trup: true, z: 0.13, l: [0.4, -0.1, 1.2], dlan: true, s: 214 } }, 4.4, [{ v: 'valjak', x: -0.33, y: 0.07, r: 0.07 }]),
  cobra_to_puppy_pose: u(kobraKoljena, { glezanj: NA_KOLJENIMA, t: 118, b: -10, g: 0, n: { k: [2, -90], s: -166 }, a: { c: [0.84, 0.035], dlan: true, s: 90, z: 0.2, l: [0, -0.2, 1] } }),
  puppy_pose: u(naPod(cet, 0.2), { kuk: [0, KLEK_Y], t: 120, b: -8, g: 0, n: KLEK, a: { c: [0.86, 0.035], dlan: true, s: 90, z: 0.2, l: [0, -0.2, 1] } }),
  yoga_z_press: u({ ...sjediPod(0, 0), a: { k: [174, 176], dlan: true } }, { ...sjediPod(10, 6), a: { k: [186, 186], dlan: true } }),
  cobra_stretch: u({ ...kobra, t: 88, b: -4, g: -4, a: { ...kobra.a, c: [0.42, 0.035] } }, { ...kobra, a: { ...kobra.a, c: [0.42, 0.035] } }),
  sphinx_pose: u({ ...kobra, t: 88, b: -4, g: -4, a: { k: [66, 90], dlan: true, s: 90 } }, { ...kobra, t: 78, b: -20, a: { k: [4, 90], dlan: true, s: 90 } }),
  crocodile_pose: { poze: [{ kuk: [0, 0.125], t: 90, b: 0, g: -4, n: { k: [-90, -90], s: -166 }, a: { c: [0.72, 0.05], dlan: true, s: 90, z: 0.02, l: [0.3, 0, 1] } }, { kuk: [0, 0.125], t: 90, b: -3, g: -4, n: { k: [-90, -90], s: -166 }, a: { c: [0.72, 0.05], dlan: true, s: 90, z: 0.02, l: [0.3, 0, 1] } }], s: 5 },
  pelvic_tilt: u({ ...lezi, t: -86, b: -8, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.28, l: [0, 0, 1] } }, { ...lezi, kuk: [0, 0.135], t: -98, b: 9, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.28, l: [0, 0, 1] } }, 3.4),
  palm_tree_pose: u({ ...stoj, a: { k: [170, 172], dlan: true } }, { kuk: [0.03, 0.98], t: -2, b: -4, n: prsti(0.15, -34), a: { k: [182, 182], dlan: true } }),
  mountain_pose: { poze: [{ ...stoj, a: PUSTI }, { ...stoj, b: -2, r: 0.008, a: PUSTI }], s: 5 },

  // Hips and thighs
  lying_knee_hug: u({ ...lezi, n: { k: [178, 60], s: 10 }, a: { c: [0.06, 0.5], z: 0.1, l: [0, -1, 0.4] } }, { ...lezi, t: -88, n: { k: [232, 84], s: 20 }, a: { c: [-0.18, 0.42], z: 0.1, l: [0, -1, 0.4] } }),
  lying_hamstring_stretch: u({ ...lezi, n: { k: [150, 120], s: 60 }, d: { k: [92, 92], s: 70 }, a: { c: [0.1, 0.5], z: 0.12, l: [0, -1, 0.4] } }, { ...lezi, n: { k: [186, 184], s: 100 }, d: { k: [92, 92], s: 70 }, a: { c: [-0.02, 0.56], z: 0.12, l: [0, -1, 0.4] } }),
  legs_up_the_wall: { poze: [{ ...lezi, n: { k: [174, 174], s: 90 }, b: 0, a: { c: [-0.1, 0.035], dlan: true, s: 90, z: 0.34, l: [0, 0, 1] } }, { ...lezi, n: { k: [177, 177], s: 90 }, b: 1.5, a: { c: [-0.1, 0.035], dlan: true, s: 90, z: 0.34, l: [0, 0, 1] } }], s: 5, oprema: [{ v: 'zid', x: 0.17 }] },
  lying_ankle_pumps: u({ ...lezi, n: { k: [90, 90], s: 34 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.28, l: [0, 0, 1] } }, { ...lezi, n: { k: [90, 90], s: 104 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.28, l: [0, 0, 1] } }, 2.4),
  warrior_three: u({ t: 0, g: 0, n: { k: [4, -2], s: 0 }, d: { k: [-6, -20], s: -20 }, a: { k: [172, 174], dlan: true } }, { t: 88, g: -10, n: { k: [4, -2], s: 0 }, d: { k: [-90, -90], s: -90 }, a: { k: [90, 90], dlan: true } }),
  toy_soldier_kicks: { poze: [{ ...stoj, n: { k: [100, 98], s: 90 }, d: { k: [0, 0], s: 0 }, a: { k: [0, 8], dlan: true }, e: { k: [92, 94], dlan: true } }, { ...stoj, n: { k: [0, 0], s: 0 }, d: { k: [0, 0], s: 0 }, a: { k: [40, 50], dlan: true }, e: { k: [40, 50], dlan: true } }, { ...stoj, n: { k: [0, 0], s: 0 }, d: { k: [100, 98], s: 90 }, a: { k: [92, 94], dlan: true }, e: { k: [0, 8], dlan: true } }], s: 2.6 },
  leg_swing_front_to_back: u({ ...stoj, t: -2, n: { k: [72, 66], s: 40 }, d: { k: [0, 0], s: 0 }, a: NA_KUKOVIMA.a }, { ...stoj, t: 10, n: { k: [-36, -56], s: -50 }, d: { k: [0, 0], s: 0 }, a: NA_KUKOVIMA.a }, 1.8),
  kneeling_hip_flexor_stretch: u({ ...klekIskorak(0.36, -0.18, 0.46, 0), a: { c: [0.2, 0.62], dlan: true, s: 60, z: 0.12, l: [-1, 0, 0.3] } }, { ...klekIskorak(0.36, 0.02, 0.4, -4, -8), a: { c: [0.3, 0.62], dlan: true, s: 60, z: 0.12, l: [-1, 0, 0.3] } }),
  standing_hip_flexor_stretch: u({ kuk: [0, 0.88], t: 0, b: 0, n: { ...ravno(0.24), s: 0 }, d: prsti(-0.3, -30), a: NA_KUKOVIMA.a }, { kuk: [0.12, 0.8], t: -6, b: -8, n: { ...ravno(0.24), s: 0 }, d: prsti(-0.36, -44), a: NA_KUKOVIMA.a }),
  low_lunge_hamstring_stretch: u({ ...klekIskorak(0.36, -0.02, 0.42, 10), a: { c: [0.36, 0.5], dlan: true, s: 60, z: 0.1, l: [-1, 0, 0.3] } }, { kuk: [-0.26, 0.45], t: 58, b: 10, n: { c: [0.42, 0.09], s: 36 }, d: { c: [-0.62, 0.06], s: -166 }, a: { c: [0.32, 0.14], dlan: true, s: 60, z: 0.1, l: [-1, 0, 0.3] } }),
  lizard_pose: u({ ...klekIskorak(0.36, 0.0, 0.4, 40), a: { c: [0.42, 0.18], dlan: true, s: 90, z: 0.1, l: [-1, 0, 0.3] } }, { ...klekIskorak(0.36, 0.08, 0.32, 66), a: { c: [0.72, 0.045], dlan: true, s: 90, z: 0.1, l: [-1, 0, 0.3] } }),
  couch_stretch: u({ kuk: [-0.08, 0.44], t: 44, b: 0, n: { ...ravno(0.36), s: 0 }, d: { k: [-18, -168], s: -190 }, a: { c: [0.4, 0.5], dlan: true, s: 60, z: 0.12, l: [-1, 0, 0.3] } }, { kuk: [-0.06, 0.45], t: 0, b: -4, n: { ...ravno(0.36), s: 0 }, d: { k: [-20, -172], s: -190 }, a: { c: [0.3, 0.6], dlan: true, s: 60, z: 0.12, l: [-1, 0, 0.3] } }, 5, [{ v: 'zid', x: -0.42 }]),
  standing_quad_stretch: u({ ...stoj, n: { k: [6, -60], s: -60 }, d: { k: [0, 0], s: 0 }, a: { k: [-12, -20] }, e: PUSTI }, { ...stoj, n: { k: [-6, -158], s: -170 }, d: { k: [0, 0], s: 0 }, a: { k: [-24, -30] }, e: PUSTI }),
  thomas_hip_flexor_stretch: u({ kuk: [0, 0.74], t: -88, g: 0, n: { k: [150, 60], s: 10 }, d: { k: [150, 60], s: 10 }, a: { c: [-0.06, 1.1], z: 0.1, l: [0, -1, 0.4] } }, { kuk: [0, 0.74], t: -88, g: 0, n: { k: [64, 4], s: 0 }, d: { k: [214, 70], s: 20 }, a: { c: [-0.1, 1.08], z: 0.1, l: [0, -1, 0.4] } }, 5, [{ v: 'klupa', od: [-0.86, 0.585], do: [0.04, 0.585] }]),
  camel_pose: u({ kuk: [0, KLEK_Y], t: 0, b: 0, g: 0, n: KLEK, a: NA_KUKOVIMA.a }, { kuk: [0.06, KLEK_Y - 0.01], t: -22, b: -40, g: -18, n: { k: [-8, -90], s: -166 }, a: { c: [-0.32, 0.14], trup: false, dlan: true, s: -10, z: 0.17, l: [-1, 0, 0.3] } } as Poza),
  pigeon_pose: u({ kuk: [0, 0.2], t: 46, b: 0, n: { k: [94, -78], s: 0, van: 0.35 }, d: { c: [-0.76, 0.07], s: -166 }, a: { c: [0.4, 0.05], dlan: true, s: 80, z: 0.2, l: [-1, 0, 0.3] } }, { kuk: [0, 0.18], t: 66, b: 12, n: { k: [94, -78], s: 0, van: 0.35 }, d: { c: [-0.77, 0.07], s: -166 }, a: { c: [0.86, 0.04], dlan: true, s: 90, z: 0.2, l: [-0.6, 0.6, 0.3] } }),
  pigeon_pose_rocks: u({ kuk: [0.06, 0.2], t: 52, b: 0, n: { k: [94, -78], s: 0, van: 0.35 }, d: { c: [-0.71, 0.07], s: -166 }, a: { c: [0.46, 0.05], dlan: true, s: 80, z: 0.2, l: [-1, 0, 0.3] } }, { kuk: [-0.05, 0.22], t: 58, b: 0, n: { k: [86, -80], s: 0, van: 0.35 }, d: { c: [-0.8, 0.07], s: -166 }, a: { c: [0.46, 0.05], dlan: true, s: 80, z: 0.2, l: [-1, 0, 0.3] } }, 3),
  worlds_greatest_stretch: (() => { const p: BezRuku = { kuk: [-0.02, 0.4], t: 76, b: 0, n: { ...ravno(0.36), s: 0 }, d: prsti(-0.72, -60) }, e: RukaPoza = { c: [0.52, 0.035], dlan: true, s: 90, z: 0.2, l: [-1, 0, 0.3] }; return { poze: [{ ...p, a: { k: [2, 2], dlan: true, s: 80 }, e }, { ...p, b: -4, a: { k: [176, 178], dlan: true, s: 180 }, e }], s: 5 }; })(),

  // Hamstrings
  standing_forward_fold: u({ ...stoj, b: 0, g: 0, a: { c: [0.06, 0.88], dlan: true, s: 0, l: [-1, 0, 0.2] } }, { kuk: [-0.1, 0.9], t: 128, b: 26, g: 0, n: { ...ravno(0), s: 0 }, a: { c: [0.14, 0.16], dlan: true, s: 10, l: [-1, 0, 0.2] } }),
  standing_toe_up_hamstring_stretch: u({ ...stoj, b: 0, n: { c: [0.3, 0.13], s: 30 }, d: { ...ravno(-0.06), s: 0 }, a: { c: [0.14, 0.88], dlan: true, s: 0, l: [-1, 0, 0.2] } }, { kuk: [-0.2, 0.82], t: 64, b: 10, n: { c: [0.32, 0.13], s: 34 }, d: { ...ravno(-0.06), s: 0 }, a: { c: [0.2, 0.44], dlan: true, s: 10, l: [-1, 0, 0.2] } }),
  seated_forward_fold: u({ ...sjediPod(0, 0), g: 0, a: { c: [0.3, 0.3], dlan: true, s: 80, l: [-1, 0, 0.3] } }, { ...sjediPod(44, 40), g: 10, a: { c: [0.72, 0.2], dlan: true, s: 80, l: [-0.3, -1, 0.3] } }),
  downward_dog: u({ ...pas, kuk: [0.12, 0.7], t: 116 }, pas),
  downward_dog_to_childs_pose: u({ ...pas, a: { ...pas.a } }, { kuk: [-0.287, 0.3], t: 88, b: 8, g: -4, n: { c: [-0.36, 0.17], s: -62 }, a: { ...pas.a } }),
  downward_dog_leg_raise: u({ ...pas, d: { c: [-0.36, 0.16], s: -10 } }, { ...pas, n: { c: [-0.62, 1.32], s: -110 }, d: { c: [-0.36, 0.16], s: -10 } }),
  three_legged_downward_dog: u({ ...pas, d: { c: [-0.36, 0.16], s: -10 } }, { ...pas, n: { c: [-0.62, 1.32], s: -110 }, d: { c: [-0.36, 0.16], s: -10 } }),
  warrior_to_downward_dog: { poze: [{ kuk: [0.1, 0.66], t: 0, g: 0, n: { ...ravno(0.44), s: 0 }, d: prsti(-0.34, -34), a: { k: [174, 176], dlan: true } }, { kuk: [0.1, 0.66], t: 60, g: 0, n: { ...ravno(0.44), s: 0 }, d: prsti(-0.34, -34), a: { k: [40, 40], dlan: true } }, { ...pas, n: { c: [-0.36, 0.16], s: -10 }, d: { c: [-0.36, 0.16], s: -10 }, a: { k: [40, 42], dlan: true } }], s: 5.4 },

  squat_to_straddle_stretch: u({ kuk: [-0.12, 0.27], t: 46, b: 16, n: { ...ravno(0), s: 0 }, a: { c: [0.18, 0.13], dlan: true, s: 30, l: [-1, 0, 0.6] } }, { kuk: [-0.1, 0.89], t: 122, b: 26, g: 0, n: { ...ravno(0), s: 0 }, a: { c: [0.18, 0.13], dlan: true, s: 30, l: [-1, 0, 0.6] } }, 4.4),

  // Calves and shins
  wall_calf_stretch: u({ kuk: [0.0, 0.84], t: 14, n: { ...ravno(0.3), s: 0 }, d: { ...ravno(-0.3), s: 0 }, a: { c: [0.62, 1.4], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, { kuk: [0.09, 0.79], t: 20, n: { ...ravno(0.3), s: 0 }, d: { ...ravno(-0.3), s: 0 }, a: { c: [0.62, 1.4], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, 4.4, [{ v: 'zid', x: 0.66 }]),
  bent_knee_calf_stretch: u({ kuk: [0.12, 0.88], t: 4, n: { ...ravno(0.3), s: 0 }, d: { ...ravno(-0.12), s: 0 }, a: { c: [0.62, 1.36], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, { kuk: [0.08, 0.76], t: 4, n: { ...ravno(0.3), s: 0 }, d: { ...ravno(-0.12), s: 0 }, a: { c: [0.62, 1.28], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, 4.4, [{ v: 'zid', x: 0.66 }]),
  knee_to_wall_ankle_stretch: u({ ...klekIskorak(0.3, -0.06, 0.45, 6), a: { c: [0.44, 1.0], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, { ...klekIskorak(0.3, 0.04, 0.42, 8), a: { c: [0.44, 1.0], dlan: true, s: 172, z: 0.2, l: [-0.3, -1, 0.3] } }, 3.4, [{ v: 'zid', x: 0.52 }]),
  standing_shin_stretch: u({ ...stoj, d: { ...ravno(0.02), s: 0 }, n: prsti(-0.16, -40), a: NA_KUKOVIMA.a }, { kuk: [0.04, 0.86], t: 0, d: { ...ravno(0.02), s: 0 }, n: { c: [-0.24, 0.2], s: -104 }, a: NA_KUKOVIMA.a }),

  // Shoulders, arms and neck
  reverse_shoulder_stretch: u({ ...stoj, a: { k: [-14, -14] } }, { ...stoj, t: 14, a: { k: [-62, -60] } }, 4.4),
  crab_pose: u({ kuk: [0.44, 0.16], t: -48, g: 0, n: { ...ravno(0.92), s: 0 }, a: { c: [0.1, 0.035], dlan: true, s: 80, z: 0.24, l: [-1, 0, 0.3] } }, { kuk: [0.52, 0.5], t: -82, g: 0, n: { ...ravno(0.92), s: 0 }, a: { c: [0.0, 0.035], dlan: true, s: 80, z: 0.24, l: [-1, 0, 0.3] } }),
  seated_neck_stretch: u({ ...sjedi, g: 0, a: { c: [0.28, 0.68], dlan: true, s: 80, l: [-1, -0.3, 0.3] } }, { ...sjedi, g: 44, a: { c: [0.28, 0.68], dlan: true, s: 80, l: [-1, -0.3, 0.3] } }, 4.4, [STOLICA]),
  fingers_down_forearm_stretch: u({ ...stoj, a: { k: [84, 88], dlan: true, s: 88 }, e: { k: [50, 84], dlan: true } }, { ...stoj, a: { k: [84, 88], dlan: true, s: 6 }, e: { k: [62, 96], dlan: true } }, 4)
};
