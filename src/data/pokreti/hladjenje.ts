import type { PokretPrednji } from '../../lib/pokret/pozaPrednja';
import type { Pokret } from '../../lib/pokret/tipovi';
import { ravno } from './pomoc';
import { STOJI } from './sprijedaOsnove';

/** A still body: an exercise of the library that looks the same, or a pose of its own, from the side or from the front. */
export type Crtez = string | { bok: Pokret } | { sprijeda: PokretPrednji };

/**
 * How each stretch after the workout looks: an exercise of the library that is the same stretch, or a body of its own,
 * from the side or from the front.
 */
export const HLADJENJE: Record<string, Crtez> = {
  prsa_vrata: 'doorway_chest_stretch',
  // The hand stays on the wall behind, the chest goes forward.
  biceps_zid: { bok: { poze: [{ kuk: [0.03, 0.895], t: 3, b: -4, n: { ...ravno(0.14), s: 0 }, d: { ...ravno(-0.12), s: 0 }, a: { c: [-0.52, 1.24], dlan: true, s: -170, z: 0.2, l: [0, -1, 0.2] }, e: { k: [4, 10], dlan: true } }], oprema: [{ v: 'zid', x: -0.56 }] } },
  triceps_iznad: { sprijeda: { pogled: 'straznji', dlan: true, poze: [{ ...STOJI, a: { k: [172, -28], kr: [1, 0.86] }, e: { c: [-0.2, 1.7] } }] } },
  rame_preko: 'cross_body_shoulder_stretch',
  lats_stalak: { bok: { poze: [{ kuk: [-0.12, 0.86], t: 84, b: -4, g: -4, n: { ...ravno(0), s: 0 }, a: { c: [0.98, 0.98], z: 0.16, l: [0, -1, 0.3] } }], oprema: [{ v: 'stup', x: 1 }] } },
  gornja_ledja: { bok: { poze: [{ kuk: [-0.02, 0.905], t: 4, b: 30, g: 26, n: { ...ravno(0), s: 0 }, a: { c: [0.1, 0.44], trup: true, z: -0.12, l: [1, -0.3, 0.2], dlan: true } }] } },
  trapez_vrat: 'seated_neck_side_stretch',
  podlaktica: 'fingers_down_forearm_stretch',
  kvadriceps: 'standing_quad_stretch',
  pregibaci: 'standing_hip_flexor_stretch',
  loza: { bok: { poze: [{ kuk: [-0.06, 0.88], t: 52, b: 6, g: -6, n: { c: [0.66, 0.5], s: 62 }, d: { ...ravno(-0.06), s: 0 }, a: { c: [0.42, 0.7], dlan: true, s: 60, z: 0.12, l: [-1, 0, 0.3] } }], oprema: [{ v: 'klupa', od: [0.5, 0.36], do: [0.96, 0.36] }] } },
  listovi: 'wall_calf_stretch',
  gluteus: { bok: { poze: [{ kuk: [0, 0.118], t: -86, g: 10, n: { c: [0.13, 0.52], s: 20, van: 0.42 }, d: { k: [166, 84], s: 74 }, a: { c: [0.0, 0.4], z: 0.1, l: [0, -1, 0.4] } }] } },
  aduktori: 'butterfly_forward_fold',
  donja_ledja: 'lying_knee_hug',
  trbuh: 'sphinx_pose',
  kosi: { bok: { poze: [{ kuk: [0, 0.118], t: -6, b: 4, n: { c: [0.42, 0.122], s: 0 }, d: { c: [0.74, 0.07], s: 78 }, a: { c: [0.34, 0.5], dlan: true, s: 40, z: 0.1, l: [-0.4, -1, 0.2] }, e: { c: [-0.3, 0.035], dlan: true, s: 90, z: 0.2, l: [-1, 0, 0.3] } }] } }
};
