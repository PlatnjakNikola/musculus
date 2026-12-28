import { ravno } from './pomoc';
import type { Crtez } from './hladjenje';
import { STOJI } from './sprijedaOsnove';

/** How each move of the warm-up looks: an exercise of the library that is the same move, or a body of its own. */
export const RAZGIBAVANJE_CRTEZI: Record<string, Crtez> = {
  krug_koljena: { bok: { poze: [{ kuk: [-0.2, 0.74], t: 44, b: 4, g: -20, n: { ...ravno(0), s: 0 }, a: { c: [0.13, 0.5], z: 0.12, l: [-0.4, -1, 0.2] } }] } },
  gleznjevi_zid: 'knee_to_wall_ankle_stretch',
  zamah_naprijed: 'leg_swing_front_to_back',
  zamah_strana: 'leg_swing_side_to_side',
  peta_gluteus: 'standing_quad_stretch',
  krug_rukama: { sprijeda: { pogled: 'prednji', dlan: true, poze: [{ ...STOJI, a: { k: [92, 92], kr: [1, 1] } }] } },
  zamah_rukama: { sprijeda: { pogled: 'prednji', dlan: true, poze: [{ ...STOJI, a: { k: [118, 128], kr: [1, 1] } }] } },
  andeo_zid: 'wall_angel',
  lagani_vis: 'dead_hang',
  zapesca_laktovi: { sprijeda: { pogled: 'prednji', dlan: true, poze: [{ ...STOJI, a: { k: [28, 150], kr: [1, 0.8] } }] } },
  nagib_strana: 'standing_side_bend_stretch',
  macka: 'cat_cow',
  most: 'most_tt',
  pretklon: 'good_morning_bodyweight',
  sklek_zid: 'wall_push_up',
  spori_cucanj: 'cucanj_tt'
};
