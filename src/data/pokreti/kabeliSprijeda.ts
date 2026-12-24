import type { OpremaPrednja } from '../../lib/pokret/opremaPrednja';
import type { PokretPrednji, PozaPrednja, UdP } from '../../lib/pokret/pozaPrednja';
import type { Rucka, Tocka } from '../../lib/pokret/tipovi';
import { bocniUpor, GORE, MIRNA, P, PODLAKTICA_POD, SJEDI, STOJI, STOLICA, uStranu, zajedno, type BezRuku } from './sprijedaOsnove';

/** A cable station beside the body: pulley low, at the shoulder, or high. */
const ST = (x: number, y: number, na: 'l' | 'd' | 'obje', o: { rucka?: Rucka; noga?: boolean; iza?: boolean } = {}): OpremaPrednja => ({ v: 'stanica', x, y, na, rucka: 'rucka', ...o });
const DOLJE = 0.12, RAME = 1.45, VISOKO = 1.98;
const NA_KUKU: UdP = { k: [44, -46] };
const obje = (y: number, x = 0.95): OpremaPrednja[] => [ST(-x, y, 'l'), ST(x, y, 'd')];
/** Each hand holds the cable from the other side, so they cross in front. */
const krizno = (y: number, x = 0.95): OpremaPrednja[] => [ST(x, y, 'l'), ST(-x, y, 'd')];

/** Arms from wide open to together in front of the body, where they point at you and look short. */
const zagrljaj = (od: UdP, kraj: UdP, oprema: OpremaPrednja[], jedna = false): PokretPrednji =>
  P({ ...STOJI, a: od, ...(jedna ? { e: NA_KUKU } : {}) }, { ...STOJI, a: kraj, ...(jedna ? { e: NA_KUKU } : {}) }, { oprema });
/** Both hands across the body, the trunk goes along; in the middle the arms point at you. `ravne`: the arm nearer to the hands stays straight too, so it points at you at the ends. */
function sjekira(od: Tocka, kraj: Tocka, y: number, ravne = false): PokretPrednji {
  const poza = ([x, h]: Tocka, kr: number): PozaPrednja => {
    const { a, e } = zajedno(x, h, 0.03), blize = ravne && kr === 1 ? 0.34 : kr;
    return { kuk: [x * 0.12, h < 1 ? 0.83 : 0.88], t: x * 6, b: x * 14, n: { c: [0.27, 0.128] }, a: { ...a, kr: x < 0 ? [blize, blize] : [kr, kr] }, e: { ...e!, kr: x > 0 ? [blize, blize] : [kr, kr] } };
  };
  return { pogled: 'prednji', poze: [poza(od, 1), poza([(od[0] + kraj[0]) / 2, (od[1] + kraj[1]) / 2], 0.62), poza(kraj, 1)], oprema: [ST(-0.95, y, 'obje')], s: 3.6 };
}
/** Pressing straight at you while the cable pulls to the side: the elbows go in and the arms get short. */
const pallof = (tijelo: BezRuku, y: number): PokretPrednji =>
  P({ ...tijelo, a: { c: [0.03, y] } }, { ...tijelo, a: { c: [0.03, y], kr: [0.44, 0.44] } }, { oprema: [ST(-0.95, y, 'obje')], s: 3.2 });
const KLECI: BezRuku = { kuk: [0, 0.46], n: { k: [6, 0], kr: [1, 0.04] } };

export const KABELI_SPRIJEDA: Record<string, PokretPrednji> = {
  // Chest
  letenje_kabel: zagrljaj({ k: [86, 90], kr: [0.97, 0.95] }, { k: [88, 92], kr: [0.22, -0.66] }, obje(RAME)),
  low_to_high_cable_fly: zagrljaj({ k: [38, 42] }, { k: [148, 62], kr: [0.25, -0.68] }, obje(DOLJE)),
  high_to_low_cable_fly: zagrljaj({ k: [118, 124] }, { k: [8, -36], kr: [0.72, 0.92] }, obje(VISOKO)),
  single_arm_cable_fly: zagrljaj({ k: [86, 90], kr: [0.97, 0.95] }, { k: [100, 104], kr: [-0.34, -0.7] }, [ST(-0.95, RAME, 'l')], true),
  single_arm_low_to_high_cable_fly: zagrljaj({ k: [38, 42] }, { k: [70, 70], kr: [-0.6, -0.82] }, [ST(-0.95, DOLJE, 'l')], true),
  single_arm_high_to_low_cable_fly: zagrljaj({ k: [118, 124] }, { k: [140, 146], kr: [-0.94, -1] }, [ST(-0.95, VISOKO, 'l')], true),
  press_around_cable: zagrljaj({ k: [18, 60], kr: [0.72, 0.16] }, { k: [100, 104], kr: [-0.5, -0.62] }, [ST(-0.62, 1.28, 'l', { iza: true })], true),
  // Shoulders
  lateralno_kabel: P({ ...STOJI, a: { k: [-19, -24] }, e: NA_KUKU }, { ...STOJI, a: { k: [86, 90] }, e: NA_KUKU }, { oprema: [ST(0.85, DOLJE, 'l')] }),
  behind_the_back_lateral_raise_cable: P({ ...STOJI, a: { k: [3, -5] }, e: NA_KUKU }, { ...STOJI, a: { k: [86, 90] }, e: NA_KUKU }, { oprema: [ST(0.85, DOLJE, 'l', { iza: true })] }),
  crossover_lateral_raise_cable: P({ ...STOJI, a: { k: [-17, -22] } }, { ...STOJI, a: { k: [86, 90] } }, { oprema: krizno(DOLJE) }),
  cable_y_raise: P({ ...STOJI, a: { k: [-17, -22] } }, { ...STOJI, a: { k: [148, 153] } }, { oprema: krizno(DOLJE) }),
  obrnuto_razvlacenje: P({ ...STOJI, a: { k: [86, 90], kr: [0.2, -0.72] } }, { ...STOJI, a: { k: [86, 90], kr: [1, 0.98] } }, { pogled: 'straznji', rukeIza: true, oprema: krizno(RAME) }),
  single_arm_reverse_fly_cable: P({ ...STOJI, a: { k: [88, 92], kr: [-0.2, -0.76] }, e: NA_KUKU }, { ...STOJI, a: { k: [86, 90], kr: [1, 0.98] }, e: NA_KUKU }, { pogled: 'straznji', rukeIza: true, oprema: [ST(0.95, RAME, 'l')] }),
  shoulder_press_cable: P({ ...SJEDI, a: { k: [52, 172] } }, { ...SJEDI, a: { k: [166, 181] } }, { oprema: [STOLICA, ...obje(DOLJE, 0.72)] }),
  external_rotation_cable: P({ ...STOJI, a: { k: [6, 90], kr: [1, -0.7] }, e: MIRNA }, { ...STOJI, a: { k: [6, 90], kr: [1, 0.86] }, e: MIRNA }, { pogled: 'straznji', rukeIza: true, oprema: [ST(0.85, 1.17, 'l')], s: 2.8 }),
  internal_rotation_cable: P({ ...STOJI, a: { k: [6, 90], kr: [1, 0.86] }, e: MIRNA }, { ...STOJI, a: { k: [6, 90], kr: [1, -0.7] }, e: MIRNA }, { oprema: [ST(-0.95, 1.17, 'l')], s: 2.8 }),
  single_arm_shrug_cable: P({ ...STOJI, a: { k: [15, 13] }, e: MIRNA, r: 0, r2: 0 }, { ...STOJI, a: { k: [15, 13] }, e: MIRNA, r: 0.055, r2: 0 }, { oprema: [ST(-0.72, DOLJE, 'l')], s: 2.4 }),
  // Arms
  overhead_cable_curl: P({ ...STOJI, a: { k: [97, 99] } }, { ...STOJI, a: { k: [97, 250] } }, { oprema: obje(1.9, 1.02) }),
  single_arm_overhead_cable_curl: P({ ...STOJI, a: { k: [97, 99] }, e: NA_KUKU }, { ...STOJI, a: { k: [97, 250] }, e: NA_KUKU }, { oprema: [ST(-1.02, 1.75, 'l')] }),
  cross_body_triceps_extension_cable: P({ ...STOJI, a: { k: [66, 78], kr: [0.35, -1.1] } }, { ...STOJI, a: { k: [54, 50], kr: [1, 1] } }, { pogled: 'straznji', rukeIza: true, oprema: krizno(VISOKO) }),
  single_arm_cross_body_triceps_extension_cable: P({ ...STOJI, a: { k: [78, 82], kr: [0.6, -1.1] }, e: NA_KUKU }, { ...STOJI, a: { k: [80, 82], kr: [1, 1] }, e: NA_KUKU }, { pogled: 'straznji', rukeIza: true, oprema: [ST(0.95, RAME, 'l')] }),
  // Back
  cross_body_lat_pull_around: {
    pogled: 'prednji', oprema: [ST(0.9, 1.9, 'l')], s: 3.8,
    poze: [{ ...KLECI, b: 6, a: { k: [216, 224] }, e: NA_KUKU }, { ...KLECI, b: 2, a: { k: [120, 190], kr: [0.72, 0.85] }, e: NA_KUKU }, { ...KLECI, b: 0, a: { k: [26, 2], kr: [0.95, 0.85] }, e: NA_KUKU }]
  },
  // Hips
  cable_hip_abduction: P({ ...STOJI, n: { k: [2, 2] }, m: { c: [0.11, 0.128] }, a: NA_KUKU, e: { c: [0.58, 1.2] } }, { ...STOJI, kuk: [0.02, 0.905], t: 3, n: { k: [38, 38] }, m: { c: [0.11, 0.128] }, a: NA_KUKU, e: { c: [0.58, 1.2] } }, { pogled: 'straznji', oprema: [ST(0.58, DOLJE, 'l', { rucka: 'manzeta', noga: true })], s: 2.8 }),
  cable_hip_adduction: P({ ...STOJI, n: { c: [0.11, 0.128] }, m: { k: [24, 24] }, a: NA_KUKU, e: { c: [0.62, 1.2] } }, { ...STOJI, n: { c: [0.11, 0.128] }, m: { k: [-19, -21], kr: [0.97, 0.97] }, a: NA_KUKU, e: { c: [0.62, 1.2] } }, { oprema: [ST(0.72, DOLJE, 'd', { rucka: 'manzeta', noga: true })], s: 2.8 }),
  // Core
  pallof: pallof({ ...STOJI, kuk: [0, 0.9] }, 1.29),
  half_kneeling_pallof_press_cable: pallof({ kuk: [0, 0.46], n: KLECI.n, m: { k: [14, 0], kr: [0.1, 0.76] } }, 0.85),
  rotacija_kabel: sjekira([-0.31, 1.3], [0.31, 1.3], 1.3, true),
  high_to_low_woodchop: sjekira([-0.27, 1.72], [0.3, 0.93], VISOKO),
  low_to_high_woodchop: sjekira([-0.3, 0.88], [0.27, 1.76], DOLJE),
  single_arm_side_bend_cable: P({ ...STOJI, b: -16, a: { k: [16, 13] }, e: { k: [30, -60] } }, { ...STOJI, b: 20, a: { k: [6, 4] }, e: { k: [48, -44] } }, { oprema: [ST(-0.72, DOLJE, 'l')], s: 2.8 }),
  // Straps
  trx_side_lunge: uStranu((x) => ({ c: [0.1 - x * 0.55, x ? 1.12 : 1.25], kr: x ? [0.8, 0.8] : [0.3, 0.3] }), { pogled: 'straznji', rukeIza: true, oprema: [{ v: 'trx', od: [0, 2.3], na: 'ruke' }] }),
  trx_side_plank: (() => { const p = { ...bocniUpor(84.6), a: GORE, e: PODLAKTICA_POD }; return P(p, { ...p, b: 1.5 }, { dlan: true, s: 4, oprema: [{ v: 'trx', od: [-0.78, 2.3], na: 'stopala' }] }); })()
};
