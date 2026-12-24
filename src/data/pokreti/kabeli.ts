import type { Oprema, Pokret, Poza, Rucka, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { okreni } from '../../lib/pokret/zglobovi';
import { celo, klupa, letenjeBok, lezeciPotisak, predrucenje, pregib, scott, SJEDI, slijeganje, triIznad, zapesce } from './gore';
import { iskorak, pretklon } from './noge';
import { KLEK, KLEK_Y, NA_KUKOVIMA, naTijelu, plus, prsti, ravno, RUKA, tijelo, visi, type Pokreti } from './pomoc';

type BezRuku = Omit<Poza, 'a'>;
type Smjer = readonly [number, number, number];
/** Pulley low, and high. */
const DOLJE = 0.12, GORE = 2.0;
const DOSEG = RUKA - 0.013;
const K = (x: number, y: number, rucka: Rucka, o: Partial<Extract<Oprema, { v: 'kabel' }>> = {}): Oprema => ({ v: 'kabel', od: [x, y], rucka, ...o });

const STOJI: BezRuku = { t: 1, n: { k: [3, -3] } };
/** Feet one in front of the other; the near one at the back. */
const RASKORAK: BezRuku = { kuk: [0, 0.86], t: 5, n: prsti(-0.16, -22), d: { ...ravno(0.24), s: 0 } };
const KLECI: BezRuku = { kuk: [0, KLEK_Y], t: 2, n: KLEK };
/** The hand of a straight arm that points at (x, y), `z` from the middle of the body. */
function prema(p: BezRuku, [x, y]: Tocka, z = 0.19): Tocka {
  const r = tijelo(p).ruka.rame, L = Math.hypot(x - r[0], y - r[1]), d = Math.sqrt(DOSEG ** 2 - (z - 0.19) ** 2);
  return [r[0] + ((x - r[0]) / L) * d, r[1] + ((y - r[1]) / L) * d];
}
const ruka = (c: Tocka, z: number, l: Smjer): RukaPoza => ({ c, z, l });
const MIRNA: RukaPoza = { k: [2, 9] };
const NA_KUKU: RukaPoza = NA_KUKOVIMA.a;

interface Povuci { p: BezRuku; q?: BezRuku; od: Tocka; stup?: number; rucka: Rucka; /** Where the hand ends, on the body [front, up]. */ do: Tocka; z: number; z0?: number; l: Smjer; e?: RukaPoza; oprema?: Oprema[]; s?: number }
/** From a straight arm towards the pulley to a place on the body. */
function povuci({ p, q = p, od, stup, rucka, do: kraj, z, z0 = z, l, e, oprema = [], s }: Povuci): Pokret {
  const mir = e ? { e } : {};
  return { poze: [{ ...p, a: ruka(prema(p, od, z0), z0, l), ...mir }, { ...q, a: ruka(naTijelu(q, kraj), z, l), ...mir }], oprema: [...oprema, K(od[0], od[1], rucka, stup === undefined ? {} : { stup })], s };
}

/** Lat pulldown: the thighs under the pad, the pulley above. */
function latPovlacenje(rucka: Rucka, z: number, l: Smjer, o: { do?: Tocka; jedna?: boolean } = {}): Pokret {
  const n = { ...ravno(0.34), s: 0 }, p: BezRuku = { kuk: [0, 0.56], t: -4, n }, q: BezRuku = { ...p, t: -15 }, r = tijelo(p).ruka.rame, dx = 0.15;
  const gore: Tocka = [r[0] + dx, r[1] + Math.sqrt(DOSEG ** 2 - dx * dx - (z - 0.19) ** 2)];
  const mir = o.jedna ? { e: { c: [0.24, 0.66] as Tocka, z: 0.16, l: [-0.6, -0.4, 0.5] as const } } : {};
  return {
    poze: [{ ...p, a: ruka(gore, z, l), ...mir }, { ...q, a: ruka(naTijelu(q, o.do ?? [0.15, 0.47]), z, l), ...mir }],
    oprema: [{ v: 'klupa', od: [-0.22, 0.415], do: [0.18, 0.415] }, { v: 'valjak', x: 0.24, y: 0.683, r: 0.055 }, K(0.2, 2.02, rucka, { stup: 0.8 })]
  };
}
/** Seated row: the feet on the plate, the trunk almost still. */
function sjedeceVeslanje(rucka: Rucka, kraj: Tocka, z: number, l: Smjer, jedna = false): Pokret {
  const n = { c: [0.735, 0.36] as Tocka, s: 62 };
  return povuci({
    p: { kuk: [0, 0.42], t: 9, n }, q: { kuk: [0, 0.42], t: -3, n }, od: [1.25, 0.5], rucka, do: kraj, z, l,
    ...(jedna ? { e: { c: [0.3, 0.54], z: 0.17, l: [-0.8, -0.3, 0.4] } } : {}),
    oprema: [{ v: 'klupa', od: [-0.24, 0.275], do: [0.24, 0.275] }, { v: 'klupa', od: [0.82, 0.18], do: [0.94, 0.53], noge: false }]
  });
}
const stojeciPregib = (rucka: Rucka, o: { jedna?: boolean; gore?: number } = {}): Pokret => pregib({ nad: [2, 11], pod: [9, o.gore ?? 140], jedna: o.jedna, oprema: [K(0.72, DOLJE, rucka)] });
/** Pushdown: the elbows stay at the sides, the forearms go from level to straight down. */
const potisakDolje = (rucka: Rucka, jedna = false): Pokret => pregib({ tijelo: { t: 7, n: { k: [6, -4] } }, nad: [4, 1], pod: [101, 6], jedna, oprema: [K(0.46, GORE, rucka)] });

/** Pressing away from a pulley behind the back. */
function potisakNaprijed(p: BezRuku, od: Tocka, jedna = false, oprema: Oprema[] = []): Pokret {
  const l = [-1, -0.35, 0.6] as const, r = tijelo(p).ruka.rame, z = jedna ? 0.16 : 0.07;
  const mir = jedna ? { e: NA_KUKU } : {};
  return { poze: [{ ...p, a: ruka(naTijelu(p, [0.1, 0.42]), 0.34, l), ...mir }, { ...p, a: ruka([r[0] + Math.sqrt(DOSEG ** 2 - (z - 0.19) ** 2), r[1] - 0.04], z, l), ...mir }], oprema: [...oprema, K(od[0], od[1], 'rucka')] };
}
/** The hands at the head, wherever the chest curls to. */
const uzGlavu = (p: BezRuku, [f, s]: Tocka): Tocka => plus(tijelo(p).ruka.rame, okreni([f, s], p.t + (p.b ?? 0)));

/** Pressing straight out while the cable pulls to the side: the station stands behind the body, seen from the side. */
function pallof(p: BezRuku): Pokret {
  const l = [-0.2, -1, 0.9] as const, r = tijelo(p).ruka.rame, y = naTijelu(p, [0, 0.37])[1];
  return { poze: [{ ...p, a: ruka([r[0] + 0.19, y], 0.03, l) }, { ...p, a: ruka([r[0] + 0.53, y], 0.03, l) }], oprema: [K(0.01, y, 'rucka', { iza: true })] };
}

export const KABELI: Pokreti = {
  // Back
  lat_pull: latPovlacenje('sipka', 0.36, [0.3, -1, 0.7]),
  wide_grip_lat_pulldown: latPovlacenje('sipka', 0.5, [0.15, -1, 1]),
  close_grip_lat_pulldown: latPovlacenje('v', 0.07, [0.6, -1, 0.1]),
  reverse_grip_lat_pulldown: latPovlacenje('sipka', 0.2, [0.5, -1, 0.1]),
  neutral_grip_lat_pulldown: latPovlacenje('v', 0.24, [0.45, -1, 0.3]),
  single_arm_lat_pulldown: latPovlacenje('rucka', 0.24, [0.3, -1, 0.3], { jedna: true, do: [0.08, 0.36] }),
  straight_arm_pulldown: pregib({ tijelo: { t: 18, n: { k: [12, -7] } }, nad: [122, 6], pod: [130, 12], oprema: [K(0.95, GORE, 'sipka')] }),
  single_arm_straight_arm_pulldown: pregib({ tijelo: { t: 18, n: { k: [12, -7] } }, nad: [122, 6], pod: [130, 12], jedna: true, oprema: [K(0.95, GORE, 'rucka')] }),
  high_cable_row: povuci({ p: KLECI, q: { ...KLECI, t: -5 }, od: [1.05, 1.9], rucka: 'uze', do: [0.2, 0.57], z: 0.36, z0: 0.16, l: [-0.3, 0.15, 1] }),
  veslanje_kabel: sjedeceVeslanje('v', [0.15, 0.2], 0.07, [-1, -0.5, 0.2]),
  wide_grip_cable_row: sjedeceVeslanje('sipka', [0.15, 0.28], 0.44, [-0.7, -0.05, 1]),
  reverse_grip_cable_row: sjedeceVeslanje('sipka', [0.15, 0.1], 0.2, [-1, -0.4, 0.1]),
  single_arm_cable_row: sjedeceVeslanje('rucka', [0.06, 0.12], 0.21, [-1, -0.4, 0.1], true),
  single_arm_standing_cable_row: povuci({ p: { ...RASKORAK, t: 10 }, od: [1.2, 1.15], rucka: 'rucka', do: [0.03, 0.14], z: 0.21, l: [-1, -0.4, 0.1], e: NA_KUKU }),
  bent_over_row_cable: povuci({ p: { t: 46, n: { k: [36, -16] } }, od: [1.25, 0.2], rucka: 'sipka', do: [0.15, 0.2], z: 0.26, l: [-0.8, 0.7, 0.35] }),
  shrug_cable: slijeganje([K(0.21, DOLJE, 'sipka')]),
  // Shoulders
  front_raise_cable: predrucenje([K(-0.72, DOLJE, 'sipka', { iza: true })]),
  single_arm_front_raise_cable: predrucenje([K(-0.72, DOLJE, 'rucka', { iza: true })], true),
  upright_row_cable: (() => {
    const l = [0.25, 1, 1] as const, g = visi(STOJI);
    return { poze: [{ ...STOJI, a: ruka([0.11, g[1] + 0.02], 0.16, l) }, { ...STOJI, a: ruka(naTijelu(STOJI, [0.14, 0.335]), 0.16, l) }], oprema: [K(0.46, DOLJE, 'sipka')] };
  })(),
  single_arm_upright_row_cable: (() => {
    const l = [0.2, 1, 1] as const, g = visi(STOJI);
    return { poze: [{ ...STOJI, a: ruka([0.11, g[1] + 0.02], 0.19, l), e: MIRNA }, { ...STOJI, a: ruka(naTijelu(STOJI, [0.14, 0.34]), 0.33, l), e: MIRNA }], oprema: [K(0.46, DOLJE, 'rucka')] };
  })(),
  face_pull: povuci({ p: { t: -4, n: { k: [2, -5] } }, od: [1.15, 1.55], rucka: 'uze', do: [0.12, 0.67], z: 0.32, z0: 0.12, l: [-0.35, 0.1, 1] }),
  single_arm_face_pull_cable: povuci({ p: { t: -4, n: { k: [2, -5] } }, od: [1.15, 1.6], rucka: 'rucka', do: [0.02, 0.73], z: 0.4, z0: 0.19, l: [-0.35, 0.0, 1], e: NA_KUKU }),
  single_arm_rear_delt_row_cable: povuci({ p: { t: 2, n: { k: [3, -4] } }, od: [1.15, 1.32], rucka: 'rucka', do: [0.2, 0.49], z: 0.44, z0: 0.2, l: [-0.6, 0.05, 1], e: NA_KUKU }),
  external_rotation_90_90_cable: { poze: [[0.3, 0.515], [0.02, 0.825]].map((c) => ({ ...STOJI, a: { c: c as unknown as Tocka, trup: true, z: 0.475, l: [0, 0, 1] }, e: NA_KUKU })), oprema: [K(1.1, 1.43, 'rucka')], s: 2.8 },
  single_arm_shoulder_press_cable: (() => {
    const p: BezRuku = { kuk: [0, KLEK_Y], t: 0, n: KLEK, d: { ...ravno(0.42), s: 0 } }, r = tijelo(p).ruka.rame, l = [0.5, -1, 0.35] as const;
    return { poze: [{ ...p, a: ruka(naTijelu(p, [0.1, 0.57]), 0.24, l), e: { c: [0.36, 0.52], z: 0.16, l: [-0.5, 0.2, 0.6] } }, { ...p, a: ruka([r[0], r[1] + DOSEG - 0.005], 0.22, l), e: { c: [0.36, 0.52], z: 0.16, l: [-0.5, 0.2, 0.6] } }], oprema: [K(-0.72, DOLJE, 'rucka')] };
  })(),
  // Chest
  cable_chest_press: potisakNaprijed(RASKORAK, [-0.7, 1.24]),
  single_arm_chest_press_cable: potisakNaprijed(RASKORAK, [-0.7, 1.24], true),
  seated_chest_press_cable: potisakNaprijed({ ...SJEDI, t: -4 }, [-0.6, 0.95], false, klupa([0, 0.555], -4)),
  incline_cable_chest_press: lezeciPotisak({ t: -52, dolje: [0.13, 0.45], oprema: [K(-0.85, DOLJE, 'rucka')] }),
  incline_cable_fly: (() => { const p = letenjeBok(-52); return { ...p, poze: [p.poze[1], p.poze[0]], oprema: [...p.oprema!.filter((o) => o.v !== 'bucica'), K(-0.43, DOLJE, 'rucka', { stup: -0.5, iza: true })] }; })(),
  // Biceps and forearms
  cable_curl: stojeciPregib('sipka'),
  reverse_curl_cable: stojeciPregib('sipka', { gore: 126 }),
  rope_hammer_curl: stojeciPregib('uze'),
  towel_hammer_curl_cable: stojeciPregib('uze'),
  single_arm_cable_curl: stojeciPregib('rucka', { jedna: true }),
  single_arm_hammer_curl_cable: stojeciPregib('uze', { jedna: true }),
  bayesian_curl: pregib({ tijelo: { kuk: [0.04, 0.86], t: 3, n: prsti(-0.16, -22), d: { ...ravno(0.28), s: 0 } }, nad: [-24, -19], pod: [-17, 121], jedna: true, oprema: [K(-0.75, DOLJE, 'rucka')] }),
  incline_cable_curl: pregib({ tijelo: { ...SJEDI, t: -44 }, nad: [-6, 2], pod: [-4, 134], oprema: [K(-1.05, DOLJE, 'rucka')], dodatno: klupa([0, 0.555], -44) }),
  preacher_curl_cable: scott([K(1.12, DOLJE, 'sipka')]),
  lying_cable_curl: pregib({ tijelo: { kuk: [0, 0.118], t: -90, g: 0, n: { ...ravno(0.46), s: 0 } }, nad: [87, 87], pod: [92, 232], oprema: [K(1.1, DOLJE, 'sipka')] }),
  wrist_curl_cable: zapesce([K(1.05, DOLJE, 'sipka')], 140, 44),
  reverse_wrist_curl_cable: zapesce([K(1.05, DOLJE, 'sipka')], 126, 34),
  single_arm_wrist_curl_cable: (() => { const p = zapesce([K(1.05, DOLJE, 'rucka')], 140, 44); return { ...p, poze: p.poze.map((q) => ({ ...q, e: { c: [0.3, 0.63] as Tocka, z: 0.17, l: [-0.8, 0.2, 0.6] as const } })) }; })(),
  // Triceps
  triceps_kabel: potisakDolje('sipka'),
  reverse_grip_pushdown: potisakDolje('sipka'),
  v_bar_pushdown: potisakDolje('v'),
  rope_pushdown: potisakDolje('uze'),
  single_arm_pushdown: potisakDolje('rucka', true),
  single_arm_reverse_grip_pushdown: potisakDolje('rucka', true),
  triceps_iznad_kabel: pregib({ tijelo: { ...RASKORAK, t: 24, g: 0 }, nad: [152, 146], pod: [298, 150], oprema: [K(-0.85, 1.0, 'uze')] }),
  single_arm_overhead_triceps_extension_cable: triIznad([K(-0.75, DOLJE, 'rucka')], { jedna: true }),
  skull_crusher_cable: (() => { const p = celo([K(-1.3, 0.3, 'uze')]); return { ...p, poze: [{ ...p.poze[0], a: { k: [204, 201] } }, { ...p.poze[1], a: { k: [207, 312] } }] }; })(),
  kickback_cable: { poze: ([[-66, 6], [-70, -68]] as const).map((k) => ({ t: 60, n: { k: [38, -16] as const }, a: { k }, e: { c: [0.2, 0.62] as Tocka, z: 0.16, l: [-0.8, 0.2, 0.5] as const } })), oprema: [K(0.95, 0.4, 'rucka')] },
  // Hips and legs
  cable_pull_through: (() => {
    const l = [-1, -0.2, 0.2] as const, d: BezRuku = { t: 62, n: { k: [40, -12] } }, g: BezRuku = { t: 0, n: { k: [1, -1] } };
    return { poze: [{ ...d, a: ruka(prema(d, [-0.42, 0.42], 0.05), 0.05, l) }, { ...g, a: ruka([0.11, visi(g)[1] + 0.035], 0.05, l) }], oprema: [K(-0.95, DOLJE, 'uze', { iza: true })] };
  })(),
  romanian_deadlift_cable: pretklon({ oprema: [K(0.95, DOLJE, 'sipka')], x: 0.16 }),
  cable_kickback: {
    poze: ([[8, 2], [-34, -36]] as const).map((k, i) => ({ kuk: [0, 0.89] as Tocka, t: 20 + i * 4, n: { k, s: i ? -30 : 4 }, d: { ...ravno(0.03), s: 0 }, a: ruka([0.62, 1.2], 0.19, [-0.2, -1, 0.3]) })),
    oprema: [K(0.62, DOLJE, 'manzeta', { na: 'stopalo', stup: 0.68 })], s: 2.8
  },
  leg_curl_cable: {
    poze: ([[2, -8], [0, -104]] as const).map((k, i) => ({ kuk: [0, 0.905] as Tocka, t: 6, n: { k, s: i ? -104 : -6 }, d: { ...ravno(0.02), s: 0 }, a: ruka([0.56, 1.24], 0.19, [-0.2, -1, 0.3]) })),
    oprema: [K(0.56, DOLJE, 'manzeta', { na: 'stopalo', stup: 0.62 })], s: 2.8
  },
  leg_extension_cable: {
    poze: ([[84, -14], [85, 80]] as const).map((k, i) => ({ kuk: [0, 0.6] as Tocka, t: -18, n: { k, s: i ? 74 : -6 }, d: { ...ravno(0.36), s: 0 }, a: { c: [-0.31, 0.57] as Tocka, z: 0.24, l: [-1, 0, 0.4] as const, dlan: true, s: 60 } })),
    oprema: [{ v: 'klupa', od: [-0.42, 0.455], do: [0.24, 0.455] }, K(-0.7, DOLJE, 'manzeta', { na: 'stopalo' })], s: 3
  },
  bulgarian_split_squat_cable: iskorak({ a: { c: [0.17, 0.42], trup: true, z: 0.05, l: [0.1, -1, 0.4] }, o: [K(0.95, DOLJE, 'rucka')] }, { straznja: 'klupa' }),
  // Core
  cable_crunch: (() => {
    const a = (p: BezRuku): Poza => ({ ...p, a: ruka(uzGlavu(p, [0.08, 0.12]), 0.14, [0.8, -1, 0.5]) }), kuk: Tocka = [-0.36, KLEK_Y - 0.01];
    return { poze: [a({ kuk, t: 12, b: 4, g: 0, n: KLEK }), a({ kuk, t: 36, b: 76, g: 14, n: KLEK })], oprema: [K(0.66, GORE, 'uze')], s: 3 };
  })(),
  standing_cable_crunch: (() => {
    const a = (p: BezRuku): Poza => ({ ...p, a: ruka(uzGlavu(p, [0.07, 0.07]), 0.17, [0.8, -1, 0.3]) });
    return { poze: [a({ t: 3, b: 0, n: { k: [10, -9] } }), a({ t: 14, b: 52, n: { k: [14, -11] } })], oprema: [K(-0.5, GORE, 'uze')], s: 3 };
  })(),
  pallof: pallof({ t: 0, n: { k: [8, -7] } }),
  half_kneeling_pallof_press_cable: pallof({ kuk: [0, KLEK_Y], t: 0, n: { ...ravno(0.4), s: 0 }, d: KLEK })
};
