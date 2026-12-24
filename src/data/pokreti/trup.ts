import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { KLEK, KLEK_Y, mostTrup, NA_PRSIMA, naTijelu, plus, prsti, ravno, RUKA, RUKA_DLAN, tijelo, type Pokreti } from './pomoc';

type BezRuku = Omit<Poza, 'a'>;
const LEZI = { kuk: [0, 0.118] as Tocka, t: -90, g: 0 };
const NOGE_SAVIJENE: Poza['n'] = { ...ravno(0.46), s: 0 };
/** Hands beside the head, elbows out. */
const UZ_GLAVU: RukaPoza = { c: [0.03, 0.67], trup: true, z: 0.13, l: [0.4, -0.1, 1.2], dlan: true, s: 214 };
const dlanovi = (p: BezRuku, dx = 0.02, z = 0.2): RukaPoza => ({ c: [tijelo(p).ruka.rame[0] + dx, 0.035], dlan: true, s: 90, z, l: [-1, 0, 0.3] });
/** Resting on the forearms: the elbow under the shoulder. */
export const podlaktice: RukaPoza = { k: [0, 90], dlan: true, s: 90 };

/** The body straight on the toes; `y` is the height of the shoulders. */
export function daska(y: number, o: { x?: number; koljena?: boolean; noge?: number } = {}): BezRuku {
  const g = o.koljena ? ([0, 0.06] as Tocka) : prsti(o.x ?? 0, -74, o.noge ?? 0).c;
  const d = (o.koljena ? 0 : 0.385) + 0.396 + 0.522, k = (Math.asin((y - g[1]) / d) * 180) / Math.PI, L = d - 0.522, r = (k * Math.PI) / 180;
  return { kuk: [g[0] + L * Math.cos(r), g[1] + L * Math.sin(r)], t: 90 - k, g: -8, n: o.koljena ? { k: [k - 90, -94], s: -168 } : { k: [k - 90, k - 90], s: -74 } };
}
const NISKA = 0.33;
const VISOKA = RUKA_DLAN + 0.025;
const niska = daska(NISKA), visoka = daska(VISOKA);
const naLaktovima = (p: BezRuku): Poza => ({ ...p, a: podlaktice });
const naRukama = (p: BezRuku): Poza => ({ ...p, a: dlanovi(p) });
/** A hold: only the breathing moves. */
const drzi = (p: Poza, oprema?: Oprema[]): Pokret => ({ poze: [p, { ...p, b: (p.b ?? 0) + 1.6 }], s: 4, oprema });

const cetveronoske: BezRuku = { kuk: [0, KLEK_Y], t: 82, g: -14, n: KLEK };
const CET: Poza = naRukama(cetveronoske);

/** Curling the trunk up from the floor. */
export function trbusnjak(o: { b?: number; t?: number; ruke?: RukaPoza; ruke2?: RukaPoza; noge?: Poza['n']; noge2?: Poza['n']; oprema?: Oprema[]; kuk?: Tocka; g?: number; /** How the trunk lies at the start. */ t0?: number } = {}): Pokret {
  const kuk = o.kuk ?? LEZI.kuk, a = o.ruke ?? UZ_GLAVU;
  return {
    poze: [{ kuk, t: o.t0 ?? -90, b: 0, g: 4, n: o.noge ?? NOGE_SAVIJENE, a }, { kuk, t: o.t ?? -86, b: o.b ?? 42, g: o.g ?? 14, n: o.noge2 ?? o.noge ?? NOGE_SAVIJENE, a: o.ruke2 ?? a }],
    oprema: o.oprema, s: 2.8
  };
}
/** Lying flat with the legs moving; the arms along the body. */
const uzBokove: RukaPoza = { c: [-0.02, 0.035], dlan: true, s: 90, z: 0.28, l: [0, 0, 1] };
const legNoge = (n1: Poza['n'], n2: Poza['n'], o: { d1?: Poza['n']; d2?: Poza['n']; b?: number; t2?: number; kuk2?: Tocka; s?: number; a?: RukaPoza } = {}): Pokret => {
  const a = o.a ?? uzBokove;
  return { poze: [{ ...LEZI, b: o.b, n: n1, ...(o.d1 ? { d: o.d1 } : {}), a }, { ...LEZI, kuk: o.kuk2 ?? LEZI.kuk, t: o.t2 ?? -90, g: o.t2 ? -90 - o.t2 : 0, b: o.b, n: n2, ...(o.d2 ? { d: o.d2 } : {}), a }], s: o.s };
};
const naTrbuhu: BezRuku = { kuk: [0, 0.125], t: 90, g: -6, n: { k: [-90, -90], s: -160 } };

/** Rolling out on the knees or the feet. */
function kotrljanje(o: { stojeci?: boolean; oprema: Oprema[]; y?: number; lakat?: boolean }): Pokret {
  const y = o.y ?? 0.1, l = [-0.6, -0.6, 0.3] as const;
  if (o.stojeci) {
    // Straight arms from the shoulder to the wheel, which never leaves the floor.
    const naKotacu = (p: BezRuku): Poza => { const [x, h] = tijelo(p).ruka.rame; return { ...p, a: { c: [x + Math.sqrt((RUKA - 0.005) ** 2 - (h - y) ** 2), y], l } }; };
    /** On the feet, the legs straight, as high above the floor as `kut` says; the heels come up on the way. */
    const poza = (g: Tocka, kut: number, t: number, s: number): BezRuku => ({ kuk: [g[0] + 0.779 * Math.cos((kut * Math.PI) / 180), g[1] + 0.779 * Math.sin((kut * Math.PI) / 180)], t, n: { c: g, s } });
    const vrh = prsti(0.12, -62).c;
    return { poze: [poza(ravno(0).c, 97, 122, 0), poza([0.05, 0.158], 72, 117, -22), poza([0.112, 0.194], 45, 105, -48), poza(vrh, 15, 84, -62)].map(naKotacu), oprema: o.oprema, s: 5 };
  }
  return {
    poze: [
      { kuk: [0.0, KLEK_Y], t: 62, b: 16, n: KLEK, a: o.lakat ? { k: [14, 74] } : { c: [0.5, y], l } },
      { kuk: [0.3, 0.27], t: 80, b: 4, n: { k: [-58, -90], s: -166 }, a: o.lakat ? { k: [72, 84] } : { c: [1.3, y], l } }
    ], oprema: o.oprema
  };
}
/** Sitting back on the seat bones, the hands go from side to side. */
function rotacija(oprema?: Oprema[], uZraku = false): Pokret {
  const p: BezRuku = { kuk: [0, 0.118], t: -36, b: 10, g: 10, n: uZraku ? { c: [0.52, 0.2], s: 10 } : { ...ravno(0.52), s: 0 } };
  const h = (f: number, s: number, z: number): RukaPoza => ({ c: naTijelu(p, [f, s]), z, l: [0.1, -1, 0.5] });
  return { poze: [{ ...p, a: h(0.24, 0.02, 0.34), e: h(0.24, 0.02, 0) }, { ...p, a: h(0.34, 0.3, 0.05), e: h(0.34, 0.3, 0.05) }, { ...p, a: h(0.22, 0.08, -0.2), e: h(0.22, 0.08, 0.3) }], oprema, s: 2.8 };
}
const suprotno = (a: Poza['n'], b: Poza['n'], r1: RukaPoza, r2: RukaPoza, tijelo: Omit<BezRuku, 'n'>, s: number): Pokret => ({ poze: [{ ...tijelo, n: a, d: b, a: r2, e: r1 }, { ...tijelo, n: b, d: a, a: r1, e: r2 }], s });
const hodaSNosenjem = (a: RukaPoza, oprema: Oprema[], e?: RukaPoza): Pokret => ({
  poze: [
    { kuk: [0, 0.895], t: 2, n: { ...ravno(0.2), s: 14 }, d: { ...prsti(-0.16, -34) }, a, ...(e ? { e } : {}) },
    { kuk: [0, 0.905], t: 2, n: { ...ravno(0), s: 0 }, d: { c: [-0.04, 0.24], s: -26 }, a, ...(e ? { e } : {}) },
    { kuk: [0, 0.895], t: 2, n: { ...prsti(-0.16, -34) }, d: { ...ravno(0.2), s: 14 }, a, ...(e ? { e } : {}) },
    { kuk: [0, 0.905], t: 2, n: { c: [-0.04, 0.24], s: -26 }, d: { ...ravno(0), s: 0 }, a, ...(e ? { e } : {}) }
  ], krug: true, s: 1.5, oprema
});

export const TRUP: Pokreti = {
  floor_t_raise: { poze: [{ ...naTrbuhu, a: { c: [0.522, 0.05], z: 0.75, l: [0, 1, 0] } }, { ...naTrbuhu, a: { c: [0.5, 0.3], z: 0.73, l: [0, 1, 0] } }], s: 3 },
  // Planks
  plank: drzi(naLaktovima(niska)),
  rkc_plank: drzi(naLaktovima(niska)),
  high_plank: drzi(naRukama(visoka)),
  kneeling_plank: drzi(naLaktovima(daska(NISKA, { koljena: true }))),
  plank_lean: { poze: [naLaktovima(niska), { ...daska(NISKA - 0.008, { x: 0.075 }), a: { k: [-15, 90], dlan: true, s: 90 } }], s: 3 },
  plank_shoulder_tap: (() => { const p = naRukama(visoka), t: RukaPoza = { c: naTijelu(visoka, [0.1, 0.5]), dlan: true, s: 190, z: 0, l: [0, -1, 0.6] }; return { poze: [{ ...p, a: { ...t, s: 190 }, e: p.a }, { ...p, e: p.a }, { ...p, e: t }], s: 3 }; })(),
  tiger_bend_push_up: { poze: [naLaktovima(niska), naLaktovima(niska), naRukama(visoka)].slice(1).map((p, i) => ({ ...p, a: i ? p.a : { c: [tijelo(niska).ruka.rame[0] + 0.24, 0.035] as Tocka, dlan: true, s: 90, z: 0.2, l: [-1, -0.9, 0.3] as const } })) },
  spiderman_plank: (() => { const p = naRukama(visoka); return { poze: [{ ...p, n: { ...visoka.n, van: 0 }, d: visoka.n }, { ...p, n: { k: [4, -88], s: -140, van: 0.42 }, d: visoka.n }, { ...p, n: { k: [80, -88], s: -110, van: 0.2 }, d: visoka.n }], s: 3.4 }; })(),
  body_saw_sliders: { poze: [naLaktovima(daska(NISKA)), { ...naLaktovima(daska(NISKA - 0.02, { x: -0.2 })), a: { k: [22, 90], dlan: true, s: 90 } }], s: 3 },
  stir_the_pot: { poze: [{ ...daska(0.78), a: { k: [2, 84] } }, { ...daska(0.76), a: { k: [16, 82] } }], oprema: [{ v: 'lopta', x: 0.08, r: 0.23, na: 'ruka' }], s: 2.4 },
  bear_plank_hold: drzi({ ...cetveronoske, kuk: [0, 0.5], t: 86, n: { k: [8, -97], s: -72 }, a: dlanovi({ ...cetveronoske, kuk: [0, 0.5], t: 86 }) }),
  bear_crawl: (() => {
    const b: BezRuku = { kuk: [0, 0.52], t: 88, g: -14, n: KLEK }, x = tijelo(b).ruka.rame[0], r = (dx: number, y = 0.035): RukaPoza => ({ c: [x + dx, y], dlan: true, s: 90, z: 0.2, l: [-1, 0, 0.3] });
    const n1 = { ...prsti(-0.1, -60) }, n2 = { ...prsti(-0.34, -60) };
    return { poze: [{ ...b, n: n1, d: n2, a: r(-0.1), e: r(0.12) }, { ...b, n: n2, d: n1, a: r(0.12), e: r(-0.1) }], s: 2 };
  })(),
  mountain_climber: (() => { const p = naRukama(visoka), k = { c: plus(visoka.kuk as Tocka, [0.02, -0.24]), s: -62 }, r = { c: tijelo(visoka).noga.glezanj, s: -74 }; return { poze: [{ ...p, n: k, d: r }, { ...p, n: r, d: k }], s: 1.4 }; })(),
  inchworm: (() => {
    const g = ravno(0).c;
    const stoji: Poza = { kuk: [0, 0.9], t: 0, b: 0, n: { c: g, s: 0 }, a: { c: [0.06, 0.86], dlan: true, s: 0, l: [-1, 0, 0.2] } };
    const p: BezRuku = { kuk: [-0.12, 0.86], t: 116, b: 14, n: { c: g, s: 0 } };
    const d = daska(VISOKA, { x: 0.14 });
    return { poze: [stoji, { ...p, a: { c: [0.42, 0.04], dlan: true, s: 80, l: [-1, 0, 0.2] } }, { ...d, b: 0, n: { c: tijelo(d).noga.glezanj, s: -74 }, a: dlanovi(d, 0.04) }], s: 5 };
  })(),

  // On all fours
  bird_dog: { poze: [{ ...CET, d: KLEK, e: CET.a, a: { ...CET.a } }, { ...CET, d: { k: [-94, -92], s: -100 }, e: CET.a, a: { c: [tijelo(cetveronoske).ruka.rame[0] + 0.52, 0.6], dlan: true, s: 90, z: 0.2, l: [0, -1, 0.2] } }] },
  bird_dog_hold: drzi({ ...CET, d: { k: [-94, -92], s: -100 }, e: CET.a, a: { c: [tijelo(cetveronoske).ruka.rame[0] + 0.52, 0.6], dlan: true, s: 90, z: 0.2, l: [0, -1, 0.2] } }),
  superman: { poze: [{ ...naTrbuhu, b: 0, a: { k: [86, 88], dlan: true } }, { ...naTrbuhu, t: 84, b: -14, n: { k: [-103, -105], s: -160 }, a: { k: [104, 106], dlan: true } }] },
  floor_y_raise: { poze: [{ ...naTrbuhu, b: 0, a: { k: [86, 88], dlan: true } }, { ...naTrbuhu, b: -6, a: { k: [106, 108], dlan: true } }], s: 2.6 },

  // Crunches and sit-ups
  crunch: trbusnjak({ b: 36 }),
  mcgill: {
    poze: [0, 12].map((b) => ({ ...LEZI, b, g: 3, n: NOGE_SAVIJENE, d: { k: [90, 90] as const, s: 84 }, a: { c: [-0.13, 0.045] as Tocka, z: 0.1, l: [0, -0.2, 1] as const, dlan: true, s: 90 } })), s: 4
  },
  weighted_crunch: trbusnjak({ b: 36, ruke: { c: [0.18, 0.45], trup: true, z: 0.08, l: [0, -1, 0.6] }, oprema: [{ v: 'ploca', r: 0.13 }] }),
  stability_ball_crunch: trbusnjak({ b: 40, t0: -98, t: -90, kuk: [0.12, 0.64], noge: { ...ravno(0.62), s: 0 }, oprema: [{ v: 'lopta', x: -0.13, r: 0.26 }] }),
  toe_touch_crunch: trbusnjak({ b: 36, noge: { k: [178, 178], s: 90 }, ruke: { k: [180, 180], dlan: true }, ruke2: { k: [158, 158], dlan: true } }),
  sit_up: trbusnjak({ t: -14, b: 16, g: 4 }),
  v_up: { poze: [{ ...LEZI, b: 0, n: { k: [92, 92], s: 60 }, a: { k: [268, 268], dlan: true } }, { ...LEZI, t: -44, b: 14, g: 8, n: { k: [136, 136], s: 70 }, a: { k: [128, 128], dlan: true } }], s: 3 },
  double_crunch: trbusnjak({ b: 38, noge: { k: [140, 50], s: 20 }, noge2: { k: [196, 74], s: 20 } }),
  bicycle_crunch: suprotno({ k: [196, 62], s: 30 }, { k: [112, 104], s: 60 }, UZ_GLAVU, UZ_GLAVU, { ...LEZI, b: 34, g: 14 }, 2),
  obrnuti_trbusnjaci: legNoge({ k: [176, 70], s: 20 }, { k: [226, 118], s: 60 }, { t2: mostTrup(0.24).t, kuk2: [(mostTrup(0.24).kuk as Tocka)[0] - 0.522, 0.24] }),
  lying_leg_raise: legNoge({ k: [94, 94], s: 60 }, { k: [178, 178], s: 100 }),
  flutter_kicks: legNoge({ k: [98, 98], s: 50 }, { k: [114, 114], s: 60 }, { d1: { k: [114, 114], s: 60 }, d2: { k: [98, 98], s: 50 }, s: 0.9 }),
  dragon_flag: { poze: [{ rame: [0, 0.6], t: -90, g: 0, n: { k: [90, 90], s: 60 }, a: { c: [-0.36, 0.5], z: 0.12, l: [0, 1, 0.3] } }, { rame: [0, 0.6], t: -152, g: 60, n: { k: [152, 152], s: 100 }, a: { c: [-0.36, 0.5], z: 0.12, l: [0, 1, 0.3] } }], oprema: [{ v: 'klupa', od: [-0.42, 0.44], do: [0.72, 0.44] }] },
  hollow_hold: drzi({ kuk: [0, 0.118], t: -84, b: 16, g: 8, n: { k: [102, 102], s: 50 }, a: { k: [250, 250], dlan: true } }),
  hollow_body_rock: { poze: [{ kuk: [0, 0.13], t: -92, b: 18, g: 8, n: { k: [110, 110], s: 60 }, a: { k: [244, 244], dlan: true } }, { kuk: [0.03, 0.13], t: -76, b: 18, g: 8, n: { k: [94, 94], s: 44 }, a: { k: [260, 260], dlan: true } }], s: 1.8 },
  dead_bug: (() => { const savij = { k: [178, 92], s: 80 } as const, ispruzi = { k: [98, 96], s: 60 } as const, gore: RukaPoza = { k: [180, 180], dlan: true }, iza: RukaPoza = { k: [262, 262], dlan: true }; const t = LEZI; return { poze: [{ ...t, n: savij, d: ispruzi, a: iza, e: gore }, { ...t, n: savij, d: savij, a: gore, e: gore }, { ...t, n: ispruzi, d: savij, a: gore, e: iza }], s: 4 }; })(),
  v_sit_hold: drzi({ kuk: [0, 0.118], t: -36, b: 6, g: 4, n: { k: [130, 130], s: 60 }, a: { k: [84, 88], dlan: true } }),
  half_boat_pose: drzi({ kuk: [0, 0.118], t: -34, b: 4, g: 4, n: { k: [138, 88], s: 60 }, a: { k: [84, 88], dlan: true } }),
  seated_knee_tuck: { poze: [{ kuk: [0, 0.118], t: -52, b: 4, g: 6, n: { k: [100, 94], s: 40 }, a: { c: [-0.24, 0.035], dlan: true, s: 80, z: 0.26, l: [-1, 0, 0.3] } }, { kuk: [0, 0.118], t: -36, b: 10, g: 6, n: { k: [152, 50], s: 30 }, a: { c: [-0.24, 0.035], dlan: true, s: 80, z: 0.26, l: [-1, 0, 0.3] } }], s: 2.6 },

  // Rollouts and balls
  ab_wheel: kotrljanje({ oprema: [{ v: 'kotac' }] }),
  barbell_rollout: kotrljanje({ oprema: [{ v: 'sipka', r: 0.16 }], y: 0.16 }),
  standing_ab_wheel_rollout: kotrljanje({ oprema: [{ v: 'kotac' }], stojeci: true }),
  stability_ball_rollout: { poze: [{ kuk: [0, KLEK_Y + 0.02], t: 34, b: 10, n: KLEK, a: { k: [36, 62] } }, { kuk: [0.22, 0.38], t: 64, b: 2, n: { k: [-34, -90], s: -166 }, a: { k: [80, 72] } }], oprema: [{ v: 'lopta', x: 0.12, r: 0.27, na: 'ruka' }] },
  stability_ball_knee_tuck: (() => { const d = { kuk: [-0.5, 0.53] as Tocka, t: 88, g: -10, n: { c: [-1.28, 0.503] as Tocka, s: -150 } }, a: RukaPoza = { c: [0.06, 0.035], dlan: true, s: 90, z: 0.2, l: [-1, 0, 0.3] }; return { poze: [{ ...d, a }, { kuk: [-0.44, 0.74], t: 112, g: -10, n: { c: [-0.62, 0.503], s: -160 }, a }], oprema: [{ v: 'lopta', x: 0.02, r: 0.23, na: 'stopalo' }] }; })(),
  medicine_ball_slam: { poze: [{ kuk: [0, 0.905], t: -4, n: { ...ravno(0), s: 0 }, a: { k: [176, 186] } }, { kuk: [-0.1, 0.86], t: 34, n: { ...ravno(0), s: 0 }, a: { k: [84, 92] } }, { kuk: [-0.3, 0.6], t: 62, b: 10, n: { ...ravno(0), s: 0 }, a: { k: [12, 26] } }], oprema: [{ v: 'medicinka' }], s: 3 },

  // Twists, bends and carries
  russian_twist: rotacija(),
  russian_twist_weighted: rotacija([{ v: 'ploca', r: 0.12 }]),
  russian_twist_kettlebell: rotacija([{ v: 'girja', jedna: true, r: 0.085 }], true),
  suitcase_carry: hodaSNosenjem({ k: [0, 3] }, [{ v: 'bucica', uz: true, kut: 0, jedna: true }]),
  farmers_carry: hodaSNosenjem({ k: [0, 3] }, [{ v: 'bucica', uz: true, kut: 0 }]),
  farmers_carry_kettlebell: hodaSNosenjem({ k: [0, 3] }, [{ v: 'girja' }]),
  farmers_carry_trap_bar: hodaSNosenjem({ k: [0, 3] }, [{ v: 'sipka' }]),
  waiters_carry_kettlebell: hodaSNosenjem({ k: [178, 180] }, [{ v: 'girja', jedna: true, kut: 'polica', r: 0.085 }], { k: [2, 8] }),
  front_rack_carry_kettlebell: hodaSNosenjem({ c: [0.115, 0.5], trup: true, z: 0.2, l: [0.4, -1, 0.1] }, [{ v: 'girja', kut: 'polica', r: 0.085 }]),
  static_hold_barbell: { poze: [{ t: 2, n: { k: [2, -2] }, a: { k: [6, 8] } }, { t: 2, b: 1.5, n: { k: [2, -2] }, a: { k: [6, 8] } }], oprema: [{ v: 'sipka' }], s: 4 },
  inverted_sit_up: { poze: [{ kuk: [0, 1.1], t: 180, b: 0, g: 0, n: { k: [176, 70], s: 60 }, a: NA_PRSIMA.a }, { kuk: [0, 1.1], t: 200, b: 70, g: 20, n: { k: [176, 70], s: 60 }, a: NA_PRSIMA.a }], oprema: [{ v: 'precka', x: 0.2, y: 1.46 }] },
  reverse_plank: { poze: [{ kuk: [0.395, 0.2], t: -48 }, { kuk: [0.43, 0.392], t: -70 }].map((p) => ({ ...p, kuk: p.kuk as unknown as Tocka, g: 0, n: { c: [1.164, 0.125] as Tocka, s: 44 }, a: { c: [0, 0.035] as Tocka, dlan: true, s: 80, z: 0.24, l: [-1, 0, 0.3] as const } })) }
};
