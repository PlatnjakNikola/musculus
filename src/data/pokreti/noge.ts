import type { Oprema, Pokret, Poza, Tocka } from '../../lib/pokret/tipovi';
import {
  GOBLET, GOBLET_GIRJA, IZNAD, KLEK, KLEK_Y, mostTrup, naTijelu, NA_KUKOVIMA, NA_LEDJIMA, NA_PRSIMA, NA_RAMENIMA, NA_RAMENIMA_GIRJE, NAPRIJED, PREDNJI, prekoRamena, prsti, ravno,
  ravnoteza, stanka, tijelo, UZ_TIJELO, UZ_TIJELO_GIRJE, visi, ZERCHER, type Pokreti, type Teret
} from './pomoc';

/** Squat: the load stays over the middle of the foot. */
function cucanj(t: Teret, o: { bedro?: number; goljenica?: number; oprema?: Oprema[]; nagib?: number; s?: number } = {}): Pokret {
  const gore = [5, -3] as const, dolje = [o.bedro ?? 88, o.goljenica ?? -36] as const;
  const na = t.na ?? [0.05, 0.3];
  const nagib = o.nagib ?? t.nagib ?? ravnoteza(dolje, na);
  const ruke = (dolje: boolean) => (t === NAPRIJED ? { k: dolje ? ([84, 88] as const) : ([12, 20] as const), dlan: true } : t.a);
  return {
    poze: [{ t: t.nagib ? 2 : ravnoteza(gore, na, 0.035), n: { k: gore }, a: ruke(false) }, { t: nagib, n: { k: dolje }, a: ruke(true) }],
    oprema: [...(o.oprema ?? []), ...t.o], s: o.s
  };
}
const kutijaIza = (h = 0.42): Oprema => ({ v: 'kutija', x: -0.4, w: 0.42, h });

/** Front foot planted, back foot behind: split squats and lunges. */
export function iskorak(t: Teret, o: { korak?: boolean; straznja?: 'klupa'; prednja?: number; oprema?: Oprema[]; nagib?: number } = {}): Pokret {
  const y = o.prednja ?? 0;
  const n = (k: [number, number]) => ({ n: { k }, glezanj: [0, 0.128 + y] as Tocka });
  const dolje = n([80, -12]), gore = n(o.korak ? [3, -2] : o.straznja ? [24, -6] : [36 + y * 120, -10]);
  const visoko = o.straznja === 'klupa';
  const d1 = visoko ? { c: [-0.8 + y * 0.6, 0.497] as Tocka, s: -172 } : prsti(-0.58, -58);
  const d0 = o.korak ? { ...ravno(0.0), s: 0 } : d1;
  const nagib = o.nagib ?? (visoko ? 16 : 8);
  return {
    poze: [
      { ...gore, t: o.korak ? 2 : nagib * 0.6, d: d0, a: t.a },
      ...(o.korak ? [{ ...n([42, -8]), t: nagib * 0.7, d: { c: [-0.42, 0.3] as Tocka, s: -45 }, a: t.a }] : []),
      { ...dolje, t: nagib, d: d1, a: t.a }
    ],
    oprema: [...(visoko ? [{ v: 'klupa', od: [-1.14, 0.42], do: [-0.76, 0.42] } as Oprema] : []), ...(y ? [{ v: 'kutija', x: 0.05, w: 0.42, h: y } as Oprema] : []), ...(o.oprema ?? []), ...t.o]
  };
}
/** Steps forward from standing: the near leg goes ahead, the body follows. */
const iskorakNaprijed = (t: Teret): Pokret => ({
  poze: [
    { kuk: [-0.36, 0.905], t: 2, n: { ...ravno(-0.36), s: 0 }, d: { ...ravno(-0.36), s: 0 }, a: t.a },
    { kuk: [-0.2, 0.86], t: 3, n: { c: [-0.02, 0.24], s: 8 }, d: { ...prsti(-0.25, -18) }, a: t.a },
    { kuk: [0.0, 0.58], t: 6, n: { ...ravno(0.3), s: 0 }, d: { ...prsti(-0.28, -55) }, a: t.a }
  ],
  oprema: t.o
});
/** Lunge after lunge: each time the back leg comes through to the front, while the floor goes by under the body. */
function hodaIskorake(t: Teret): Pokret {
  const ispred = { ...ravno(0.3), s: 0 }, iza = prsti(-0.28, -55), stoji = { ...ravno(0), s: 0 }, prolazi = { c: [-0.02, 0.36] as Tocka, s: -24 };
  const dolje = { kuk: [0, 0.58] as Tocka, t: 6, a: t.a }, gore = { kuk: [0, 0.89] as Tocka, t: 3, a: t.a };
  return { poze: [{ ...dolje, n: ispred, d: iza }, { ...gore, n: stoji, d: prolazi }, { ...dolje, n: iza, d: ispred }, { ...gore, n: prolazi, d: stoji }], krug: true, s: 4.4, oprema: t.o };
}
/** The near leg and the far leg change places. */
export const drugaNoga = (p: Pokret): Pokret => ({ ...p, poze: p.poze.map(({ glezanj, ...q }) => ({ ...q, kuk: q.kuk ?? tijelo({ ...q, glezanj }).kuk, n: q.d ?? q.n, d: q.n })) });
/** The far arm does something else than the near one. */
const druga = (p: Pokret, e: (i: number) => Poza['a']): Pokret => ({ ...p, poze: p.poze.map((q, i) => ({ ...q, e: e(i) })) });
function stepenica(t: Teret, h = 0.42): Pokret {
  return {
    poze: [
      { kuk: [-0.2, 0.86], t: 14, n: { ...ravno(0, h), s: 0 }, d: { ...prsti(-0.26, -12) }, a: t.a },
      { kuk: [-0.06, 1.12], t: 12, n: { ...ravno(0, h), s: 0 }, d: { c: [-0.2, 0.42], s: -30 }, a: t.a },
      { kuk: [0.0, 0.905 + h], t: 3, n: { ...ravno(0, h), s: 0 }, d: { ...ravno(-0.02, h), s: 0 }, a: t.a }
    ],
    oprema: [{ v: 'kutija', x: 0.06, w: 0.46, h }, ...t.o]
  };
}

const TL = 0.225;
/** A lift from the floor (or from blocks): the bar goes straight up along the legs. */
function mrtvo(o: { od?: number; goljenica?: number; oprema?: Oprema[]; ramena?: number; x?: number; sirina?: number; podloga?: number; /** Where the weight ends, standing. */ kraj?: number; /** How high the weight is halfway: just past the knees. */ sredina?: number } = {}): Pokret {
  const od = o.od ?? TL, x = o.x ?? 0.085, z = o.sirina ?? 0.2, l = [-0.4, 0, 0.2] as const;
  const kraj: Omit<Poza, 'a'> = { t: 0, n: { k: [0, 0] } };
  const vrh = visi(kraj);
  const dolje = prekoRamena(o.goljenica ?? -9, [x + (o.ramena ?? 0.075), od - (o.podloga ?? 0) + 0.58]);
  const ys = o.sredina ?? 0.56, sred = prekoRamena(ys < 0.5 ? -6 : -4, [x + 0.05, ys + 0.58]);
  const h = o.podloga ?? 0;
  const digni = (p: Poza): Poza => ({ ...p, glezanj: [p.glezanj![0], p.glezanj![1] + h], a: { ...p.a, c: [p.a.c![0], p.a.c![1] + h] } });
  return {
    poze: [
      { ...dolje, a: { c: [x, od - h] as Tocka, z, l } },
      { ...sred, a: { c: [x, ys] as Tocka, z, l } },
      { ...kraj, glezanj: [0, 0.128] as Tocka, a: { c: [o.kraj ?? 0.105, vrh[1] + 0.012] as Tocka, z, l } }
    ].map(digni),
    oprema: [...(o.podloga ? [{ v: 'kutija', x: 0.05, w: 0.5, h: o.podloga } as Oprema] : []), ...(o.oprema ?? [{ v: 'sipka' }])]
  };
}
/** Hips back with nearly straight legs; the weight slides down the thighs. */
export function pretklon(o: { oprema?: Oprema[]; nagib?: number; bedro?: number; x?: number; naLedjima?: Teret; b?: number } = {}): Pokret {
  const dolje: Omit<Poza, 'a'> = { t: o.nagib ?? 74, n: { k: [o.bedro ?? 26, -6] }, b: o.b };
  const gore: Omit<Poza, 'a'> = { t: 2, n: { k: [4, -3] }, b: o.b ? 0 : undefined };
  if (o.naLedjima) return { poze: [{ ...gore, a: o.naLedjima.a }, { ...dolje, a: o.naLedjima.a }], oprema: o.naLedjima.o };
  const z = 0.2, l = [-0.4, 0, 0.2] as const, x = o.x ?? 0.09;
  const g = visi(gore), d = visi(dolje);
  return { poze: [{ ...gore, a: { c: [0.105, g[1] + 0.012], z, l } }, { ...dolje, a: { c: [x, d[1] + 0.02], z, l } }], oprema: o.oprema ?? [{ v: 'sipka' }] };
}
/** The same on one leg: the other one goes up behind with the trunk. */
function pretklonJednaNoga(oprema: Oprema[], b = false): Pokret {
  const gore: Omit<Poza, 'a'> = { t: 2, n: { k: [6, -4] }, d: b ? prsti(-0.22, -35) : { k: [-4, -30], s: -20 } };
  const dolje: Omit<Poza, 'a'> = { t: b ? 70 : 80, n: { k: [b ? 26 : 16, -8] }, d: b ? prsti(-0.34, -45) : { k: [-80, -88], s: -80 } };
  return { poze: [gore, dolje].map((p) => ({ ...p, a: { c: visi(p, 0.02), l: [-0.4, 0, 0.2] as const } })), oprema };
}
/** Swing: the hips throw the weight forward and up. */
function zamah(vrh: number, oprema: Oprema[]): Pokret {
  return {
    poze: [
      { t: 66, n: { k: [48, -14] }, a: { k: [-34, -30] } },
      { t: 24, n: { k: [18, -8] }, a: { k: [28, 32] } },
      { t: -3, n: { k: [-1, 0] }, a: { k: [vrh, vrh + 4] } }
    ], s: 2.4, oprema
  };
}

/** Lying on the back with the hips going up; the shoulders on the floor or on a bench. */
export function most(o: { klupa?: boolean; jedna?: boolean; oprema?: Oprema[]; ruke?: Poza['a']; stopala?: number; petaX?: number; pete?: boolean; naBokove?: boolean; vrh?: number } = {}): Pokret {
  const poza = (hy: number): Omit<Poza, 'a'> => {
    const m = mostTrup(hy, o.klupa ? 0.5 : 0.125), n: Poza['n'] = o.pete ? { c: [o.petaX ?? 0.98, (o.stopala ?? 0) + 0.1], s: 48 } : { ...ravno(o.petaX ?? (o.klupa ? 0.92 : 0.86), o.stopala ?? 0), s: 0 };
    // The free leg is straight, its thigh level with the working one.
    const k = tijelo({ ...m, n }).noga.k1;
    return { ...m, n, d: o.jedna ? { k: [k + 3, k], s: 90 } : undefined };
  };
  const dolje = poza(o.klupa ? 0.27 : 0.12), gore = poza(o.vrh ?? (o.klupa ? 0.53 : 0.41));
  const ruke = (p: Omit<Poza, 'a'>): Poza['a'] => o.ruke ?? (o.naBokove || o.klupa ? { c: naTijelu(p, [0.15, -0.02]), z: 0.25, l: [0, -0.4, 1] } : { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] });
  const poze = [dolje, gore].map((p) => ({ ...p, d: p.d ?? undefined, a: ruke(p) }));
  for (const p of poze) if (!p.d) delete (p as Partial<Poza>).d;
  return { poze, oprema: [...(o.klupa ? [{ v: 'klupa', od: [-0.34, 0.37], do: [0.1, 0.37] } as Oprema] : []), ...(o.stopala ? [{ v: 'kutija', x: (o.petaX ?? 0.9) + 0.06, w: 0.42, h: o.stopala } as Oprema] : []), ...(o.oprema ?? [])] };
}

const CETVERONOSKE: Omit<Poza, 'a' | 'n'> = { kuk: [0, KLEK_Y], t: 82, g: -14 };
const klek = KLEK;
const naPod = (p: Omit<Poza, 'a'>): Poza => ({ ...p, a: { c: [tijelo(p).ruka.rame[0] + 0.02, 0.04], dlan: true, s: 90 } });

/** Standing calf raise. */
export function list(t: Teret, o: { jedna?: boolean; stepenica?: boolean } = {}): Pokret {
  const h = o.stepenica ? 0.12 : 0;
  const noga = (s: number) => { const p = prsti(0.12, s, h); return { glezanj: p.c, n: { k: [1, -1] as const, s } }; };
  const d = o.jedna ? { d: { k: [16, -50] as const, s: -30 } } : {};
  return { poze: [{ ...noga(o.stepenica ? 16 : 0), t: 1, ...d, a: t.a }, { ...noga(-38), t: 1, ...d, a: t.a }], s: 2.6, oprema: [...(h ? [{ v: 'kutija', x: 0.2, w: 0.3, h } as Oprema] : []), ...t.o] };
}
const SJEDI: Omit<Poza, 'a' | 'n'> = { kuk: [-0.42, 0.53], t: 2 };
const STOLICA: Oprema = { v: 'klupa', od: [-0.72, 0.38], do: [-0.24, 0.38] };

const skok = (o: { s?: number; ruke?: boolean; oprema?: Oprema[]; na?: number } = {}): Pokret => ({
  poze: [
    { kuk: [-0.02, 0.905], t: 4, n: { ...ravno(0), s: 0 }, a: { k: [4, 10] } },
    { kuk: [-0.26, 0.6], t: 44, n: { ...ravno(0), s: 0 }, a: { k: [-44, -26] } },
    { kuk: [0.02 + (o.na ? 0.25 : 0), 1.2 + (o.na ?? 0) * 0.5], t: 6, n: { c: [(o.na ? 0.35 : 0), 0.36 + (o.na ?? 0)], s: -42 }, a: { k: [96, 110] } },
    ...(o.na ? [{ kuk: [0.5, 0.7 + o.na] as Tocka, t: 34, n: { ...ravno(0.62, o.na), s: 0 }, a: { k: [40, 60] as const } }] : [])
  ], s: o.s ?? 3.4, oprema: o.oprema
});

export const NOGE: Pokreti = {
  // Squats
  cucanj: cucanj(NA_LEDJIMA),
  safety_bar_squat: cucanj({ ...NA_LEDJIMA, na: [-0.08, 0.55], a: { c: [0.16, 0.44], trup: true, z: 0.16, l: [0, -1, 0.2] } }),
  pause_squat: stanka(cucanj(NA_LEDJIMA), 5.2),
  half_squat_barbell: cucanj(NA_LEDJIMA, { bedro: 58, goljenica: -26 }),
  cucanj_klupa: cucanj(NA_LEDJIMA, { bedro: 84, goljenica: -24, oprema: [kutijaIza()] }),
  prednji_cucanj: cucanj(PREDNJI, { goljenica: -40 }),
  zercher_squat: cucanj(ZERCHER),
  overhead_squat: cucanj(IZNAD, { goljenica: -40 }),
  goblet_cucanj: cucanj(GOBLET, { goljenica: -38 }),
  kb_goblet_squat: cucanj(GOBLET_GIRJA, { goljenica: -38 }),
  squat_dumbbell: cucanj(UZ_TIJELO, { goljenica: -34 }),
  heel_elevated_squat_dumbbell: (() => {
    const p = cucanj(GOBLET, { goljenica: -46, bedro: 94, nagib: 14 }), q = prsti(0.1, -17);
    return { poze: p.poze.map((x) => ({ ...x, glezanj: q.c, n: { ...x.n, s: q.s } })), oprema: [{ v: 'kutija', x: -0.05, w: 0.1, h: 0.05 }, ...p.oprema!] };
  })(),
  front_squat_dumbbell: cucanj(NA_RAMENIMA, { goljenica: -40 }),
  kb_front_squat: cucanj(NA_RAMENIMA_GIRJE, { goljenica: -40 }),
  kb_single_arm_front_squat: druga(cucanj({ ...NA_RAMENIMA_GIRJE, o: [{ v: 'girja', jedna: true, kut: 'polica', r: 0.085 }] }, { goljenica: -40 }), (i) => ({ k: i ? [78, 84] : [10, 18], dlan: true })),
  box_squat_dumbbell: cucanj(GOBLET, { bedro: 84, goljenica: -24, oprema: [kutijaIza()] }),
  cucanj_tt: cucanj(NAPRIJED),
  box_squat_bodyweight: cucanj(NAPRIJED, { bedro: 84, goljenica: -24, oprema: [kutijaIza()] }),
  spanish_squat: cucanj({ ...NAPRIJED, nagib: 12 }, { bedro: 86, goljenica: -2, oprema: [{ v: 'traka', od: [0.75, 0.5], na: 'koljeno' }] }),
  hack_squat_barbell: (() => {
    // The bar stays behind the legs all the way up.
    const poza = (p: Omit<Poza, 'a'>, x: number): Poza => ({ ...p, a: { c: visi(p, x - tijelo(p).ruka.rame[0]), z: 0.2, l: [-0.6, 0, 0.2] } });
    return { poze: [poza({ t: 32, n: { k: [103, -33] } }, -0.09), poza({ t: 19, n: { k: [50, -22] } }, -0.15), poza({ t: 0, n: { k: [0, 0] } }, -0.13)], oprema: [{ v: 'sipka' }], s: 3.6 };
  })(),
  jefferson_squat: (() => {
    // Astride the bar: one hand in front of the body, one behind it.
    const poza = (p: Omit<Poza, 'a'>): Poza => { const [x, y] = tijelo(p).ruka.rame, h = y - 0.51; return { ...p, a: { c: [x + 0.27, h], z: 0.08, l: [0.6, 0, 0.5] }, e: { c: [x - 0.27, h], z: 0.08, l: [-0.6, 0, 0.5] } }; };
    return { poze: [poza({ kuk: [0, 0.88], t: 1, n: { ...ravno(0.13), s: 0 }, d: { ...ravno(-0.13), s: 0 } }), poza({ kuk: [-0.05, 0.56], t: 12, n: { ...ravno(0.13), s: 0 }, d: { ...ravno(-0.13), s: 0 } })], oprema: [{ v: 'sipkaUz' }] };
  })(),
  zidni_cucanj: { poze: [{ kuk: [-0.4, 0.52], t: 0, n: { ...ravno(0), s: 0 }, a: { k: [16, 60], dlan: true, s: 90 } }, { kuk: [-0.4, 0.515], t: 0, b: 1.5, n: { ...ravno(0), s: 0 }, a: { k: [16, 60], dlan: true, s: 90 } }], oprema: [{ v: 'zid', x: -0.585 }], s: 4 },
  sissy_squat: (() => {
    const e = NA_KUKOVIMA.a, a = { c: [0.36, 1.06] as Tocka, z: 0.2, l: [-0.2, -1, 0.3] as const };
    return { poze: [{ glezanj: prsti(0.12, -20).c, t: -2, n: { k: [2, -2], s: -20 }, a, e }, { glezanj: prsti(0.12, -52).c, t: -44, n: { k: [44, -62], s: -52 }, a, e }], oprema: [{ v: 'stup', x: 0.37 }] };
  })(),
  reverse_nordic: { poze: [{ glezanj: [-0.385, 0.06], t: 0, n: { k: [0, -90], s: -166 }, a: NA_PRSIMA.a }, { glezanj: [-0.385, 0.06], t: -42, n: { k: [42, -90], s: -166 }, a: NA_PRSIMA.a }] },
  pistol_squat: { poze: [{ t: 4, n: { k: [4, -3] }, d: { k: [30, 26], s: 10 }, a: { k: [14, 24], dlan: true } }, { t: 34, n: { k: [106, -36] }, d: { k: [92, 88], s: 10 }, a: { k: [84, 88], dlan: true } }] },
  kb_pistol_squat: { poze: [{ t: 4, n: { k: [4, -3] }, d: { k: [30, 26], s: 10 }, a: { ...GOBLET_GIRJA.a, trup: false, c: naTijelu({ t: 4, n: { k: [4, -3] } }, GOBLET_GIRJA.a.c!) } }, { t: 30, n: { k: [106, -36] }, d: { k: [92, 88], s: 10 }, a: { ...GOBLET_GIRJA.a, trup: false, c: [0.4, 0.76] } }], oprema: GOBLET_GIRJA.o },
  single_leg_box_squat: { poze: [{ t: 4, n: { k: [4, -3] }, d: { k: [30, 26], s: 10 }, a: { k: [14, 24], dlan: true } }, { t: 30, n: { k: [84, -24] }, d: { k: [80, 74], s: 10 }, a: { k: [84, 88], dlan: true } }], oprema: [kutijaIza()] },
  skater_squat: { poze: [{ t: 4, n: { k: [4, -3] }, d: { k: [0, -70], s: -60 }, a: { k: [14, 24], dlan: true } }, { t: 44, n: { k: [92, -34] }, d: { k: [14, -92], s: -160 }, a: { k: [80, 86], dlan: true } }] },
  jump_squat: skok(),
  box_jump: {
    poze: [
      ...skok({ na: 0.5 }).poze.map((p) => ({ ...p, d: p.n })),
      { kuk: [0.6, 1.405], t: 3, n: { ...ravno(0.6, 0.5), s: 0 }, d: { ...ravno(0.6, 0.5), s: 0 }, a: { k: [2, 8] } },
      { kuk: [0.3, 1.02], t: 14, n: { ...ravno(0.6, 0.5), s: 0 }, d: { ...prsti(0.12, -22) }, a: { k: [6, 24] } },
      { kuk: [0.02, 0.9], t: 6, n: { c: [0.2, 0.62], s: -20 }, d: { ...ravno(0.0), s: 0 }, a: { k: [6, 16] } }
    ], krug: true, s: 7.2, oprema: [{ v: 'kutija', x: 0.7, w: 0.5, h: 0.5 }]
  },

  // Lunges and split squats
  lunge_barbell: iskorakNaprijed(NA_LEDJIMA),
  lunge_bodyweight: iskorakNaprijed(NA_KUKOVIMA),
  iskorak_bucice: iskorakNaprijed(UZ_TIJELO),
  walking_lunge_dumbbell: hodaIskorake(UZ_TIJELO),
  walking_lunge_bodyweight: hodaIskorake(NA_KUKOVIMA),
  reverse_lunge_barbell: iskorak(NA_LEDJIMA, { korak: true }),
  reverse_lunge_dumbbell: iskorak(UZ_TIJELO, { korak: true }),
  reverse_lunge_bodyweight: iskorak(NA_KUKOVIMA, { korak: true }),
  deficit_reverse_lunge_dumbbell: iskorak(UZ_TIJELO, { korak: true, prednja: 0.1 }),
  split_squat_barbell: iskorak(NA_LEDJIMA),
  split_squat_dumbbell: iskorak(UZ_TIJELO),
  split_squat_bodyweight: iskorak(NA_KUKOVIMA),
  front_foot_elevated_split_squat_dumbbell: iskorak(UZ_TIJELO, { prednja: 0.1 }),
  bulgarian_split_squat_barbell: iskorak(NA_LEDJIMA, { straznja: 'klupa' }),
  bulgarian_split_squat_safety_bar: iskorak({ ...NA_LEDJIMA, a: { c: [0.16, 0.44], trup: true, z: 0.16, l: [0, -1, 0.2] } }, { straznja: 'klupa' }),
  bulgarian_split_squat_front_rack: iskorak(PREDNJI, { straznja: 'klupa', nagib: 8 }),
  zercher_bulgarian_split_squat: iskorak(ZERCHER, { straznja: 'klupa', nagib: 10 }),
  bulgarian_split_squat_landmine: iskorak({ a: { c: [0.19, 0.44], trup: true, z: 0.05, l: [0, -1, 0.2] }, o: [{ v: 'landmine', od: [1.45, 0.03], r: 0 }] }, { straznja: 'klupa' }),
  bulgarian_split_squat_dumbbell: iskorak(UZ_TIJELO, { straznja: 'klupa' }),
  bulgarian_split_squat_dumbbell_single_arm: iskorak({ ...UZ_TIJELO, o: [{ v: 'bucica', uz: true, kut: 0, jedna: 'dalja' }] }, { straznja: 'klupa' }),
  bulgarian_split_squat_front_foot_elevated: iskorak(UZ_TIJELO, { straznja: 'klupa', prednja: 0.1 }),
  bulgarian_split_squat_goblet: iskorak(GOBLET, { straznja: 'klupa', nagib: 10 }),
  bulgarian_split_squat_kettlebell: iskorak(UZ_TIJELO_GIRJE, { straznja: 'klupa' }),
  bulgarian_split_squat_bodyweight: iskorak(NA_KUKOVIMA, { straznja: 'klupa' }),
  bulgarian_split_squat_jump: (() => {
    const p = iskorak(NA_KUKOVIMA, { straznja: 'klupa' });
    return { ...p, s: 2.6, poze: [p.poze[1], p.poze[0], { glezanj: [0, 0.3], t: 5, n: { k: [8, -6], s: -44 }, d: { c: [-0.52, 0.64], s: -80 }, a: NA_KUKOVIMA.a }] };
  })(),
  bulgarian_split_squat_band: iskorak({ a: { c: [0.1, 0.5], trup: true, z: 0.2, l: [0.4, -1, 0.1] }, o: [{ v: 'traka', od: [0.03, 0.02], na: 'ruka' }] }, { straznja: 'klupa' }),
  step_up: stepenica(UZ_TIJELO),
  step_up_bodyweight: stepenica(NA_KUKOVIMA),
  step_down: { poze: [{ glezanj: [0, 0.128 + 0.3], t: 3, n: { k: [4, -3] }, d: { k: [22, 4], s: 8 }, a: { k: [20, 40], dlan: true } }, { glezanj: [0, 0.128 + 0.3], t: 22, n: { k: [66, -30] }, d: { k: [44, 20], s: 8 }, a: { k: [70, 80], dlan: true } }], oprema: [{ v: 'kutija', x: 0.0, w: 0.4, h: 0.3 }] },

  // Hinges
  mrtvo: mrtvo(),
  pause_deadlift: stanka(mrtvo({ sredina: 0.44 }), 6, 1),
  snatch_grip_deadlift: mrtvo({ sirina: 0.42, goljenica: -13 }),
  deficit_deadlift: mrtvo({ podloga: 0.09 }),
  trap_bar: mrtvo({ x: 0.03, goljenica: -12, ramena: 0.115, kraj: 0.02 }),
  rack_pull: mrtvo({ od: 0.5, goljenica: -5, ramena: 0.1, oprema: [{ v: 'kutija', x: 0.09, w: 0.36, h: 0.27 }, { v: 'sipka' }] }),
  deadlift_dumbbell: mrtvo({ od: 0.1, x: 0.035, goljenica: -20, ramena: 0.12, kraj: 0.03, oprema: [{ v: 'bucica', uz: true, kut: 0 }] }),
  kb_deadlift: mrtvo({ od: 0.32, x: 0.04, sirina: 0.03, oprema: [{ v: 'girja', jedna: true, r: 0.11 }] }),
  rumunjsko: pretklon(),
  stiff_leg_deadlift: (() => {
    // From the floor, the hips high all the way.
    const poza = (p: Omit<Poza, 'a'>): Poza => ({ ...p, a: { c: visi(p, 0.1 - tijelo(p).ruka.rame[0]), z: 0.2, l: [-0.4, 0, 0.2] } });
    return { poze: [poza({ t: 94, n: { k: [32, 10] } }), poza({ t: 50, n: { k: [20, 4] } }), poza({ t: 2, n: { k: [4, -3] } })], oprema: [{ v: 'sipka' }], s: 3.6 };
  })(),
  rdl_bucice: pretklon({ oprema: [{ v: 'bucica' }] }),
  stiff_leg_deadlift_dumbbell: pretklon({ nagib: 84, bedro: 20, oprema: [{ v: 'bucica' }] }),
  good_morning: pretklon({ naLedjima: NA_LEDJIMA, nagib: 70, bedro: 24 }),
  good_morning_bodyweight: pretklon({ naLedjima: { a: { c: [-0.02, 0.64], trup: true, z: 0.1, l: [0.2, -0.2, 1], dlan: true, s: -120 }, o: [] }, nagib: 74, bedro: 24 }),
  single_leg_rdl_bodyweight: pretklonJednaNoga([]),
  single_leg_rdl_dumbbell: pretklonJednaNoga([{ v: 'bucica', jedna: 'dalja' }]),
  kb_single_leg_rdl: pretklonJednaNoga([{ v: 'girja', jedna: 'dalja' }]),
  b_stance_rdl_dumbbell: pretklonJednaNoga([{ v: 'bucica' }], true),
  kb_swing: zamah(88, [{ v: 'girja', jedna: true, kut: 'ruka' }]),
  kb_single_arm_swing: druga(zamah(88, [{ v: 'girja', jedna: true, kut: 'ruka' }]), (i) => ({ k: ([[-52, -40], [-8, 4], [34, 48]] as const)[i] })),

  // Bridges and hips
  hip_thrust: most({ klupa: true, naBokove: true, oprema: [{ v: 'sipka' }] }),
  hip_thrust_dumbbell: most({ klupa: true, naBokove: true, oprema: [{ v: 'bucica', uz: true, jedna: true, kut: 0 }] }),
  hip_thrust_bodyweight: most({ klupa: true }),
  single_leg_hip_thrust: most({ klupa: true, jedna: true }),
  single_leg_hip_thrust_dumbbell: most({ klupa: true, jedna: true, naBokove: true, oprema: [{ v: 'bucica', uz: true, jedna: true, kut: 0 }] }),
  glute_bridge_barbell: most({ naBokove: true, oprema: [{ v: 'sipka' }] }),
  most_bucica: most({ naBokove: true, oprema: [{ v: 'bucica', uz: true, jedna: true, kut: 0 }] }),
  most_tt: most(),
  single_leg_glute_bridge: most({ jedna: true }),
  hamstring_bridge: most({ stopala: 0.3, petaX: 1.235, pete: true, vrh: 0.245 }),
  glute_bridge_march: (() => {
    const g = most().poze[1], h = g.kuk as Tocka, gore = { c: [h[0] + 0.35, h[1] + 0.36] as Tocka, s: 70 }, dolje = { ...ravno(0.86), s: 0 };
    return { poze: [{ ...g, n: gore, d: dolje }, { ...g, n: dolje, d: dolje }, { ...g, n: dolje, d: gore }] };
  })(),
  donkey_kick: { poze: [naPod({ ...CETVERONOSKE, n: klek, d: klek }), naPod({ ...CETVERONOSKE, n: { k: [-92, -172], s: -170 }, d: klek })] },
  fire_hydrant: { poze: [naPod({ ...CETVERONOSKE, n: { ...klek, van: 0, vanG: 0 }, d: klek }), naPod({ ...CETVERONOSKE, n: { k: [4, -92], s: -160, van: 0.74, vanG: 0.12 }, d: klek })], s: 2.8 },
  quadruped_hip_extension: { poze: [naPod({ ...CETVERONOSKE, n: { k: [-68, -68], s: -68 }, d: klek }), naPod({ ...CETVERONOSKE, n: { k: [-94, -94], s: -90 }, d: klek })] },
  glute_kickback_band: { poze: [naPod({ ...CETVERONOSKE, n: { k: [20, -86], s: -156 }, d: klek }), naPod({ ...CETVERONOSKE, n: { k: [-90, -178], s: -176 }, d: klek })], oprema: [{ v: 'traka', od: [0.46, 0.05], na: 'stopalo' }] },
  sliding_leg_curl: { poze: [{ ...mostTrup(0.2), n: { c: [1.285, 0.1], s: 40 }, a: { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] } }, { ...mostTrup(0.4), n: { c: [0.86, 0.1], s: 40 }, a: { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] } }] },
  stability_ball_leg_curl: { poze: [{ ...mostTrup(0.38), n: { c: [1.2, 0.6], s: 62 }, a: { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] } }, { ...mostTrup(0.5), n: { c: [0.8, 0.6], s: 40 }, a: { c: [0.46, 0.04], dlan: true, s: 90, z: 0.3, l: [0, 0, 1] } }], oprema: [{ v: 'lopta', x: 0, r: 0.27, na: 'stopalo' }] },
  nordic_curl: { poze: [{ glezanj: [-0.385, 0.06], t: 0, n: { k: [0, -90], s: -166 }, a: { k: [20, 100], dlan: true } }, { glezanj: [-0.385, 0.06], t: 58, n: { k: [-58, -90], s: -166 }, a: { k: [70, 110], dlan: true } }], oprema: [{ v: 'valjak', x: -0.36, y: 0.185, r: 0.075 }] },
  leg_curl_dumbbell: { poze: [{ kuk: [0, 0.55], t: 90, g: -10, n: { k: [-90, -92], s: -100 }, a: { c: [0.62, 0.37], z: 0.2, l: [0, -1, 0.4] } }, { kuk: [0, 0.55], t: 90, g: -10, n: { k: [-90, -172], s: -180 }, a: { c: [0.62, 0.37], z: 0.2, l: [0, -1, 0.4] } }], oprema: [{ v: 'klupa', od: [-0.36, 0.4], do: [0.82, 0.4] }, { v: 'bucica', jedna: true, na: 'stopalo' }] },
  leg_curl_band: { poze: [{ kuk: [0, 0.13], t: 90, g: -10, n: { k: [-90, -92], s: -100 }, a: { c: [0.72, 0.05], z: 0.2, dlan: true, s: 90, l: [-0.4, 0, 1] } }, { kuk: [0, 0.13], t: 90, g: -10, n: { k: [-90, -178], s: -180 }, a: { c: [0.72, 0.05], z: 0.2, dlan: true, s: 90, l: [-0.4, 0, 1] } }], oprema: [{ v: 'traka', od: [-1.3, 0.06], na: 'stopalo' }] },
  terminal_knee_extension: { poze: [{ t: 3, n: { k: [30, -26] }, d: { ...prsti(-0.2, -20) }, a: NA_KUKOVIMA.a }, { t: 1, n: { k: [2, 0] }, d: { ...prsti(-0.2, -20) }, a: NA_KUKOVIMA.a }], oprema: [{ v: 'traka', od: [0.8, 0.5], na: 'koljeno' }] },
  back_extension_stability_ball: { poze: [{ kuk: [0, 0.62], t: 128, n: { c: [-0.6, 0.17], s: -60 }, a: { c: [0.13, 0.46], trup: true, z: 0.05, l: [0.2, -1, 0.3], dlan: true, s: 175 } }, { kuk: [0, 0.62], t: 66, n: { c: [-0.6, 0.17], s: -60 }, a: { c: [0.13, 0.46], trup: true, z: 0.05, l: [0.2, -1, 0.3], dlan: true, s: 175 } }], oprema: [{ v: 'lopta', x: 0.02, r: 0.27 }] },

  // Calves and shins
  standing_calf_raise_barbell: list(NA_LEDJIMA, { stepenica: true }),
  standing_calf_raise_trap_bar: list({ ...UZ_TIJELO, o: [{ v: 'sipka' }] }, { stepenica: true }),
  standing_calf_raise_dumbbell: list(UZ_TIJELO, { stepenica: true }),
  single_leg_calf_raise_dumbbell: list({ ...UZ_TIJELO, o: [{ v: 'bucica', uz: true, kut: 0, jedna: true }] }, { jedna: true, stepenica: true }),
  list_tt: list(NA_KUKOVIMA),
  single_leg_calf_raise: list(NA_KUKOVIMA, { jedna: true, stepenica: true }),
  seated_calf_raise_dumbbell: { poze: [{ ...SJEDI, n: prsti(0.142, 14, 0.09), a: { c: [-0.08, 0.68], z: 0.12, l: [-1, -0.3, 0.2] } }, { ...SJEDI, n: prsti(0.142, -36, 0.09), a: { c: [-0.08, 0.78], z: 0.12, l: [-1, -0.3, 0.2] } }], oprema: [STOLICA, { v: 'kutija', x: 0.22, w: 0.26, h: 0.09 }, { v: 'bucica' }], s: 2.6 },
  tibialis_raise: { poze: [{ kuk: [-0.3, 0.86], t: -6, n: { c: [0, 0.128], s: 0 }, a: { k: [6, 10], dlan: true } }, { kuk: [-0.3, 0.86], t: -6, n: { c: [-0.012, 0.13], s: 24 }, a: { k: [6, 10], dlan: true } }], oprema: [{ v: 'zid', x: -0.5 }], s: 2.4 },
  tibialis_raise_weighted: { poze: [{ ...SJEDI, kuk: [-0.4, 0.62], n: { k: [82, 20], s: -26 }, a: { k: [-10, 20], dlan: true } }, { ...SJEDI, kuk: [-0.4, 0.62], n: { k: [82, 20], s: 22 }, a: { k: [-10, 20], dlan: true } }], oprema: [{ v: 'klupa', od: [-0.7, 0.47], do: [-0.2, 0.47] }, { v: 'bucica', jedna: true, na: 'stopalo' }], s: 2.6 },
  tibialis_raise_band: { poze: [50, 98].map((s) => ({ kuk: [-0.5, 0.11] as Tocka, t: -26, n: { k: [90, 90] as const, s }, d: { k: [90, 90] as const, s: 74 }, a: { c: [-0.8, 0.04] as Tocka, dlan: true, s: -90, l: [-1, 0, 0.3] as const } })), oprema: [{ v: 'traka', od: [0.75, 0.16], na: 'prsti' }], s: 2.6 },
  heel_walk: { poze: [{ kuk: [0, 0.91], t: 2, n: { k: [16, 12], s: 26 }, d: { k: [-14, -16], s: 22 }, a: { k: [-14, 6] }, e: { k: [18, 30] } }, { kuk: [0, 0.91], t: 2, n: { k: [-14, -16], s: 22 }, d: { k: [16, 12], s: 26 }, a: { k: [18, 30] }, e: { k: [-14, 6] } }], s: 1.8 }
};
