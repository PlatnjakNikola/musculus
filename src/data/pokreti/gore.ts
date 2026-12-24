import type { Oprema, Pokret, Poza, RukaPoza, Tocka } from '../../lib/pokret/tipovi';
import { HVAT, NADLAKTICA, okreni, PODLAKTICA } from '../../lib/pokret/zglobovi';
import { KLEK, KLEK_Y, naTijelu, plus, prsti, ravno, RUKA, RUKA_DLAN, stanka, tijelo, visi, type Pokreti } from './pomoc';

const STOJ = { n: { k: [2, -2] as const } };
const B: Oprema[] = [{ v: 'bucica' }];
const B_UZ: Oprema[] = [{ v: 'bucica', uz: true }];
const B_UZ_VODORAVNO: Oprema[] = [{ v: 'bucica', uz: true, kut: 0 }];
const S: Oprema[] = [{ v: 'sipka' }];
const EZ: Oprema[] = [{ v: 'sipka', r: 0.16 }];

/** A pad under the back: from the seat along the trunk. */
export function naslon(kuk: Tocka, t: number, od = -0.02, duljina = 0.76, iza = 0.158): Oprema {
  const a = plus(kuk, okreni([-iza, od], t)), b = plus(kuk, okreni([-iza, od + duljina], t));
  return { v: 'klupa', od: [b[0], b[1]], do: [a[0], a[1]], noge: false };
}
/** A bench: flat, or a seat with a back pad at an angle. */
export function klupa(kuk: Tocka, t: number, visina = 0.74): Oprema[] {
  if (Math.abs(t + 90) < 4) return [{ v: 'klupa', od: [kuk[0] - 0.86, kuk[1] - 0.158], do: [kuk[0] + 0.1, kuk[1] - 0.158] }];
  const s: Oprema = { v: 'klupa', od: [kuk[0] - 0.24, kuk[1] - 0.15], do: [kuk[0] + 0.2, kuk[1] - 0.15] };
  return t > -90 ? [naslon(kuk, t, 0.03, visina, 0.15), s] : [{ v: 'klupa', ...((q) => ({ od: q[1], do: q[0] }))([plus(kuk, okreni([-0.158, -0.1], t)), plus(kuk, okreni([-0.158, 0.8], t))] as const) }];
}

type Hvat = 'ravno' | 'uz';
interface PotisakLezeci { t?: number; oprema?: Oprema[]; hvat?: Hvat; dolje?: Tocka; z?: number; van?: number; pod?: boolean; jedna?: boolean; ravneNoge?: boolean; s?: number; gore?: number; most?: boolean }
/** Pressing on the back: from the chest to over the shoulders. */
export function lezeciPotisak(o: PotisakLezeci = {}): Pokret {
  const t = o.t ?? -90;
  const kuk: Tocka = o.pod ? [0, 0.12] : t < -94 ? [0, 0.72] : [0, 0.555];
  const noge: Poza['n'] = o.ravneNoge ? { k: [88, 88], s: 88 } : o.pod ? { ...ravno(0.46), s: 0 } : t < -94 ? { k: [t + 180 + 6, 20], s: 10 } : { ...ravno(0.42), s: 0 };
  const p: Omit<Poza, 'a'> = { kuk, t, n: noge, b: o.most ? -8 : undefined };
  const r = tijelo(p).ruka.rame;
  const z = o.z ?? 0.33, l = [0.45, -0.7, o.van ?? 1] as const;
  const dno = naTijelu(p, o.dolje ?? [0.175, 0.37]);
  // On the floor the elbows stop the bar.
  const dolje: Tocka = o.pod ? [r[0] + 0.12, 0.36] : dno;
  const gore: Tocka = [r[0] + (o.gore ?? 0.02), r[1] + 0.57];
  const a = (c: Tocka): RukaPoza => ({ c, z, l });
  // With one weight the free hand holds the bench beside the hip, or lies on the belly when there is none.
  const mir = o.jedna ? { e: o.pod ? { c: naTijelu(p, [0.115, 0.2]), z: 0.1, l: [0.1, -0.3, 1] as const, dlan: true, s: 96 } : { c: naTijelu(p, [-0.08, 0.06]), z: 0.26, l: [-0.2, -0.3, 1] as const } } : {};
  return {
    poze: [{ ...p, a: a(gore), ...mir }, { ...p, a: a(dolje), ...mir }],
    oprema: [...(o.pod ? [] : klupa(kuk, t)), ...(t < -94 ? [{ v: 'valjak', x: 0.56, y: 0.4, r: 0.045 } as Oprema] : []), ...(o.oprema ?? S)], s: o.s
  };
}
/** A fly on a sloped bench: the arms, a little bent, open to the sides until the hands are level with the chest. */
export function letenjeBok(t: number): Pokret {
  const p = lezeciPotisak({ t, oprema: [{ v: 'bucica', uz: true, kut: t + 90 }] }), q = p.poze[0], r = tijelo(q).ruka.rame, l = [0.35, -1, 0.2] as const;
  return { ...p, poze: [{ ...q, a: { c: [r[0] + 0.03, r[1] + 0.54], z: 0.1, l } }, { ...q, a: { c: [r[0] + 0.05, r[1] + 0.05], z: 0.74, l } }] };
}
const jedna = (o: Oprema[]): Oprema[] => o.map((x) => ({ ...x, jedna: true }) as Oprema);

/** Push-ups: the body turns as one piece about the feet (or knees) while the hands stay put. */
function sklek(o: { noge?: number; ruke?: number; koljena?: boolean; dolje?: number; naprijed?: number; z?: number; van?: number; oprema?: Oprema[]; /** The fingers point to the feet. */ okrenute?: boolean } = {}): Pokret {
  const yr = (o.ruke ?? 0) + 0.035, z = o.z ?? 0.26, van = o.van ?? 0.7;
  const s = -74;
  const g: Tocka = o.koljena ? [0, 0.075] : prsti(0, s, o.noge ?? 0).c;
  const duljina = 0.396 + (o.koljena ? 0 : 0.385) + 0.522;
  const poza = (yRame: number) => {
    const k = (Math.asin((yRame - g[1]) / duljina) * 180) / Math.PI;
    const t = 90 - k;
    const n: Poza['n'] = o.koljena ? { k: [-t, -96], s: -170 } : { k: [-t, -t], s };
    const kuk: Tocka = o.koljena ? [g[0] + 0.396 * Math.cos((k * Math.PI) / 180), g[1] + 0.396 * Math.sin((k * Math.PI) / 180)] : [g[0] + 0.781 * Math.cos((k * Math.PI) / 180), g[1] + 0.781 * Math.sin((k * Math.PI) / 180)];
    return { kuk, t, n, g: -10 };
  };
  const gore = poza(yr + Math.sqrt((RUKA_DLAN - 0.012) ** 2 - ((o.naprijed ?? 0.03) - 0.03) ** 2) - (z > 0.3 ? 0.03 : 0)), dolje = poza(yr + (o.dolje ?? 0.13));
  const x = tijelo(gore).ruka.rame[0] - (o.naprijed ?? 0.03);
  const a: RukaPoza = { c: [x, yr], dlan: true, s: o.okrenute ? -90 : 90, z, l: [-1, 0.1, van] };
  return { poze: [{ ...gore, a }, { ...dolje, a }], oprema: o.oprema };
}
const naSklekKlupa = (h: number, x = 1.18): Oprema => ({ v: 'kutija', x, w: 0.4, h });

interface PotisakIznad {
  oprema?: Oprema[]; sjedi?: boolean; pod?: boolean; od?: Tocka; z?: number; l?: readonly [number, number, number]; koljena?: boolean; jedna?: boolean; t?: number;
  /** Where a bar goes round the head, on the body; without it the hands go straight up beside it. */
  oko?: readonly Tocka[];
  /** The trunk leans back (the head forward) while the bar passes the head. */
  nagni?: number; glava?: number;
  naslon?: number; s?: number;
}
/** A bar goes up close in front of the face, and back over the shoulders once it is past the forehead. */
const ISPRED_LICA: readonly Tocka[] = [[0.165, 0.73], [0.14, 0.92]];
/** Overhead press, standing or seated. */
export function potisakIznad(o: PotisakIznad = {}): Pokret {
  const kuk: Tocka = o.pod ? [0, 0.12] : [0, 0.555];
  const p: Omit<Poza, 'a'> = o.pod ? { kuk, t: 0, n: { k: [88, 90], s: 80 } } : o.sjedi ? { kuk, t: o.t ?? -6, n: { ...ravno(0.42), s: 0 } } : { t: o.t ?? -1, n: { k: [2, -2] } };
  const z = o.z ?? 0.26, l = o.l ?? ([0.5, -1, 0.35] as const), oprema = o.oprema ?? S;
  const od = naTijelu(p, o.od ?? [0.11, 0.56]);
  const r = tijelo(p).ruka.rame;
  const mir = o.jedna ? { e: { k: [2, 6] as const } } : {};
  const gore: Tocka = [r[0] + 0.0, r[1] + RUKA - 0.02];
  const poze: Poza[] = [{ ...p, a: { c: od, z, l }, ...mir }];
  // The knees dip and drive before a push press.
  if (o.koljena) {
    const q: Omit<Poza, 'a'> = { t: 3, n: { k: [30, -22] } };
    poze.push({ ...q, a: { c: naTijelu(q, o.od ?? [0.11, 0.56]), z, l }, ...mir });
  }
  for (const m of o.oko ?? (oprema === S ? ISPRED_LICA : [])) {
    const q = { ...p, t: p.t - (o.nagni ?? 5), ...(o.glava ? { g: o.glava } : {}) };
    poze.push({ ...q, a: { c: naTijelu(p, m), z, l }, ...mir });
  }
  if (o.glava) poze[0].g = o.glava;
  poze.push({ ...p, ...(o.glava ? { g: 0 } : {}), a: { c: gore, z, l }, ...mir });
  return { poze, oprema: [...(o.sjedi && !o.pod ? klupa(kuk, o.t ?? -6, o.naslon) : []), ...oprema], s: o.s ?? (o.koljena ? 4.4 : poze.length > 2 ? 3.6 : undefined) };
}

/** Dips between bars or on rings. */
function propadanje(o: { nagib?: number; prstenovi?: boolean; teret?: boolean } = {}): Pokret {
  const y = 1.08, a: RukaPoza = { c: [0, y], z: 0.26, l: [-1, 0.2, 0.3] };
  const n = { k: [14, -78], s: -70 } as const;
  return {
    poze: [{ rame: [0.02, y + 0.578], t: (o.nagib ?? 14) * 0.4, n, a }, { rame: [0.13, y + 0.27], t: o.nagib ?? 14, n, a }],
    oprema: [o.prstenovi ? { v: 'prsten', x: 0, y } as Oprema : { v: 'precka', x: 0, y, uz: 0.7 }, ...(o.teret ? [{ v: 'ploca', trup: [0.12, -0.28], r: 0.12 } as Oprema] : [])]
  };
}

/** Bent over with a flat back, pulling to the trunk. */
export function veslanje(o: { nagib?: number; do?: Tocka; oprema?: Oprema[]; z?: number; van?: number; saPoda?: boolean; jedna?: boolean; noge?: readonly [number, number] } = {}): Pokret {
  const p: Omit<Poza, 'a'> = { t: o.nagib ?? 66, n: { k: o.noge ?? [38, -16] } };
  const z = o.z ?? 0.24, l = [-0.6, 0.9, o.van ?? 0.35] as const;
  const mir = o.jedna ? { e: { c: naTijelu(p, [0.2, 0.05]), z: 0.12, dlan: true, l } } : {};
  return { poze: [{ ...p, a: { c: visi(p, 0.0), z, l }, ...mir }, { ...p, a: { c: naTijelu(p, o.do ?? [0.14, 0.2]), z, l }, ...mir }], oprema: o.oprema ?? S };
}
/** Lying face down on a bench (flat or inclined). */
function naKlupiLicem(o: { t: number; do?: Tocka; oprema?: Oprema[]; van?: number; jedna?: boolean }): Pokret {
  const kuk: Tocka = o.t > 84 ? [0, 0.84] : [0, 0.68];
  const n: Poza['n'] = o.t > 84 ? { k: [-90, -90], s: -120 } : { ...prsti(-0.5, -46) };
  const p: Omit<Poza, 'a'> = { kuk, t: o.t, n, g: -8 };
  // Flat, the bench is long enough for the legs too.
  const a1 = plus(kuk, okreni([0.165, o.t > 84 ? -0.7 : -0.06], o.t)), b1 = plus(kuk, okreni([0.15, 0.6], o.t));
  const l = [-0.4, 0.9, o.van ?? 0.4] as const;
  const dolje = visi(p);
  const mir = o.jedna ? { e: { c: naTijelu(p, [0.2, 0.42]), dlan: true } } : {};
  const kraj: RukaPoza = { c: naTijelu(p, o.do ?? [0.12, 0.2]), z: 0.24, l }, poc: RukaPoza = { c: dolje, z: 0.22, l };
  return { poze: [{ ...p, a: poc, ...mir }, { ...p, a: kraj, ...mir }], oprema: [{ v: 'klupa', od: [a1[0], a1[1]], do: [b1[0], b1[1]], noge: o.t > 84 || 'stup' }, ...(o.oprema ?? B)] };
}

const PRECKA_Y = 2.2, NISKA = 1.34;
/** Hanging from a bar: how far the shoulders come up to it. */
function zgib(o: { do?: number; noge?: Poza['n']; z?: number; pretplecje?: boolean; negativni?: boolean; naprijed?: number; teret?: boolean; oprema?: Oprema[]; nagib?: number } = {}): Pokret {
  const a: RukaPoza = { c: [0, PRECKA_Y], z: o.z ?? 0.3, l: o.pretplecje ? [1, -0.6, 0.1] : [0.35, -1, 0.7] };
  const n = o.noge ?? { k: [-6, -34], s: -60 };
  const L = Math.sqrt((RUKA - 0.004) ** 2 - ((o.z ?? 0.3) - 0.19) ** 2);
  return {
    poze: [{ rame: [-0.01, PRECKA_Y - L], t: 0, n, a }, { rame: [-(o.naprijed ?? 0.1), PRECKA_Y - (o.do ?? 0.16)], t: o.nagib ?? -10, n, a }],
    oprema: [{ v: 'precka', x: 0, y: PRECKA_Y }, ...(o.teret ? [{ v: 'ploca', trup: [0.1, -0.3], r: 0.12 } as Oprema] : []), ...(o.oprema ?? [])], s: o.negativni ? 4.4 : undefined
  };
}
/** Hanging still, the legs come up. */
function visNoge(a: Poza['n'], b: Poza['n'], o: { t?: number; b?: number; oslonac?: boolean; /** How far the shoulders go back. */ natrag?: number } = {}): Pokret {
  const y = o.oslonac ? 1.1 : PRECKA_Y;
  const ruka: RukaPoza = { c: [0, y], z: o.oslonac ? 0.26 : 0.24, l: o.oslonac ? [-1, 0, 0.3] : [0.3, -1, 0.6] };
  const s = o.oslonac ? y + 0.575 : y - RUKA + 0.01;
  return { poze: [{ rame: [0, s], t: 0, n: a, a: ruka }, { rame: [o.oslonac ? 0 : -(o.natrag ?? 0.04), s + (o.natrag ? 0.015 : 0)], t: o.t ?? -12, b: o.b ?? 0, n: b, a: ruka }], oprema: [{ v: 'precka', x: 0, y, ...(o.oslonac ? { uz: 0.6 } : {}) }] };
}
/** Under a low bar, the body straight. */
function podSipkom(o: { pretplecje?: boolean; stopala?: number; y?: number; prstenovi?: boolean } = {}): Pokret {
  const y = o.y ?? 1.0, g: Tocka = [1.12, 0.1 + (o.stopala ?? 0)];
  const poza = (d: number): Omit<Poza, 'a'> => {
    const rame: Tocka = [0, y - d], dy = rame[1] - g[1];
    const k = (Math.atan2(dy, Math.sqrt(Math.max(0.01, 1.303 ** 2 - dy * dy))) * 180) / Math.PI;
    return { rame: [g[0] - 1.303 * Math.cos((k * Math.PI) / 180), rame[1]], t: -90 + k, n: { k: [90 + k - 0, 90 + k], s: 60 }, g: 4 };
  };
  const fix = (p: Omit<Poza, 'a'>): Omit<Poza, 'a'> => { const k = p.t + 90; return { ...p, n: { k: [90 - k, 90 - k], s: 60 } }; };
  const dolje = fix(poza(0.535)), gore = fix(poza(0.2));
  const a: RukaPoza = { c: [(gore.rame as Tocka)[0] + 0.12, y], z: 0.26, l: o.pretplecje ? [0.7, -1, 0.1] : [0.3, -1, 0.6] };
  return { poze: [{ ...dolje, a }, { ...gore, a }], oprema: [o.prstenovi ? ({ v: 'prsten', x: a.c![0], y } as Oprema) : { v: 'precka', x: a.c![0], y }, ...(o.stopala ? [{ v: 'kutija', x: g[0] + 0.02, w: 0.4, h: o.stopala - 0.02 } as Oprema] : [])] };
}

/** Curls: the upper arm still, the forearm comes up. */
export function pregib(o: { oprema?: Oprema[]; nad?: readonly [number, number]; pod?: readonly [number, number]; t?: number; tijelo?: Omit<Poza, 'a'>; jedna?: boolean; dodatno?: Oprema[]; tijelo2?: Omit<Poza, 'a'>; s?: number } = {}): Pokret {
  const p: Omit<Poza, 'a'> = o.tijelo ?? { t: o.t ?? 0, ...STOJ };
  const [n0, n1] = o.nad ?? [2, 12], [p0, p1] = o.pod ?? [8, 142];
  const mir = o.jedna ? { e: { k: [2, 8] as const } } : {};
  return { poze: [{ ...p, a: { k: [n0, p0] }, ...mir }, { ...(o.tijelo2 ?? p), a: { k: [n1, p1] }, ...mir }], oprema: [...(o.dodatno ?? []), ...(o.oprema ?? B)], s: o.s };
}
export const SJEDI: Omit<Poza, 'a'> = { kuk: [0, 0.555], t: 0, n: { ...ravno(0.42), s: 0 } };
export const SJEDALO: Oprema = { v: 'klupa', od: [-0.3, 0.41], do: [0.16, 0.41] };
/** Leaning on the sloped pad of a preacher bench. */
const SCOTT: Omit<Poza, 'a'> = { kuk: [0, 0.6], t: 14, n: { ...ravno(0.4), s: 0 } };
const SCOTT_OPREMA: Oprema[] = [{ v: 'klupa', od: [-0.26, 0.45], do: [0.14, 0.45] }, { v: 'klupa', od: [0.2, 1.02], do: [0.52, 0.72], noge: 'stup' }];
export const scott = (oprema: Oprema[], j = false): Pokret => pregib({ tijelo: SCOTT, nad: [48, 48], pod: [54, 166], oprema, dodatno: SCOTT_OPREMA, jedna: j });
const pauk = (oprema: Oprema[]): Pokret => {
  const p = naKlupiLicem({ t: 52 });
  return { poze: p.poze.map((q, i) => ({ ...q, a: { k: [2, i ? 134 : 6] as const } })), oprema: [p.oprema![0], ...oprema] };
};
const kosiPregib = (oprema: Oprema[]): Pokret => pregib({ tijelo: { ...SJEDI, t: -36 }, nad: [0, 8], pod: [2, 136], oprema, dodatno: klupa([0, 0.555], -36) });

/** Over the head, down behind it and up again. */
export function triIznad(oprema: Oprema[], o: { sjedi?: boolean; naslon?: boolean; jedna?: boolean; tijelo?: Omit<Poza, 'a'> } = {}): Pokret {
  const p: Omit<Poza, 'a'> = o.tijelo ?? (o.naslon ? { ...SJEDI, t: -3 } : o.sjedi ? SJEDI : { t: -1, ...STOJ });
  const mir = o.jedna ? { e: { k: [2, 8] as const } } : {};
  return { poze: [{ ...p, g: 6, a: { k: [178, 180] }, ...mir }, { ...p, g: 6, a: { k: [172, 316] }, ...mir }], oprema: [...(o.naslon ? klupa(SJEDI.kuk as Tocka, -3, 0.5) : o.sjedi ? [SJEDALO] : []), ...oprema] };
}
/** Lying, the elbows still, the weight comes down to the forehead. */
export function celo(oprema: Oprema[], o: { t?: number; jedna?: boolean } = {}): Pokret {
  const t = o.t ?? -90, kuk: Tocka = [0, 0.555], p: Omit<Poza, 'a'> = { kuk, t, n: { ...ravno(0.42), s: 0 } };
  const mir = o.jedna ? { e: { k: [92, 92] as const } } : {};
  return { poze: [{ ...p, a: { k: [188, 184] }, ...mir }, { ...p, a: { k: [197, 296] }, ...mir }], oprema: [...klupa(kuk, t), ...oprema] };
}
/** Forearms on the thighs, only the wrists move. */
export function zapesce(oprema: Oprema[], gore: number, dolje: number): Pokret {
  const p: Omit<Poza, 'a'> = { kuk: [0, 0.555], t: 44, g: -26, n: { ...ravno(0.4), s: 0 } };
  const a = (s: number): RukaPoza => ({ k: [-34, 84], s });
  return { poze: [{ ...p, a: a(dolje) }, { ...p, a: a(gore) }], oprema: [SJEDALO, ...oprema], s: 2.4 };
}
/** Arms up in front, nearly straight. */
export const predrucenje = (oprema: Oprema[], j = false): Pokret => pregib({ nad: [6, 90], pod: [10, 94], oprema, jedna: j });
/** Shoulders up towards the ears. */
export function slijeganje(oprema: Oprema[], o: { iza?: boolean; j?: boolean; uz?: boolean } = {}): Pokret {
  const p: Omit<Poza, 'a'> = { t: o.iza ? 0 : 3, ...STOJ }, k = o.iza ? ([-12, -10] as const) : o.uz ? ([0, 3] as const) : ([6, 8] as const);
  const mir = o.j ? { e: { k } } : {};
  return { poze: [{ ...p, r: 0, a: { k }, ...mir }, { ...p, r: 0.055, a: { k }, ...mir }], oprema, s: 2.4 };
}
/** Elbows up along the body, to the height of the shoulders and no higher. */
export const uspravnoVeslanje = (oprema: Oprema[], visina: Tocka = [0.13, 0.335], z = 0.16): Pokret => {
  const p: Omit<Poza, 'a'> = { t: 1, ...STOJ }, l = [0.25, 1, 1] as const;
  const g = visi(p);
  return { poze: [{ ...p, a: { c: [0.105, g[1] + 0.02], z, l } }, { ...p, a: { c: naTijelu(p, visina), z, l } }], oprema };
};
/** The end of a bar on a hinge: it goes up on a circle round the hinge, and the body leans into it until the arm is straight. */
const landminePotisak = (o: { klek?: boolean; jedna?: boolean } = {}): Pokret => {
  const p = (t: number, x = 0): Omit<Poza, 'a'> => (o.klek ? { kuk: [x, KLEK_Y - x * 0.1], t, n: { k: [-x * 145, -90], s: -166 }, d: { ...ravno(0.4), s: 0 } }
    : o.jedna ? { kuk: [-0.02 + x, 0.85], t, n: prsti(-0.26, -26), d: { ...ravno(0.2), s: 0 } } : { t, n: { k: [4 - x * 180, -6 - x * 80] } });
  const l = [0, -1, 0.2] as const, z = o.jedna ? 0.18 : 0.05, od: Tocka = [o.klek ? 1.6 : 1.75, 0.03];
  const a = p(o.klek ? 8 : 12), b = p(o.klek ? 15 : 17, 0.05), c0 = naTijelu(a, [0.17, 0.5]), r = tijelo(b).ruka.rame;
  const L = Math.hypot(c0[0] - od[0], c0[1] - od[1]), D = RUKA - 0.012;
  // How high the straight arm points when its hand is on that circle.
  let lo = 90, hi = 175;
  const na = (k: number): Tocka => plus(r, [Math.sin((k * Math.PI) / 180) * D, -Math.cos((k * Math.PI) / 180) * D]);
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, q = na(m); if (Math.hypot(q[0] - od[0], q[1] - od[1]) < L) lo = m; else hi = m; }
  const mir = o.jedna ? { e: { k: [2, 10] as const } } : {};
  return { poze: [{ ...a, a: { c: c0, z, l }, ...mir }, { ...b, a: { c: na(lo), z, l }, ...mir }], oprema: [{ v: 'landmine', od, r: 0 }] };
};
/** Hands on a fixed bar, the body one straight line on the toes (or the knees); only the elbows bend, and the head goes under the bar. */
export function naSipci(ruke: number, nadlaktica: number, podlaktica: number, o: { koljena?: boolean; oprema?: (y: number) => Oprema } = {}): Pokret {
  const s = (k: number, d: number): Tocka => [Math.sin((k * Math.PI) / 180) * d, -Math.cos((k * Math.PI) / 180) * d];
  const D = PODLAKTICA + HVAT, r0 = s(ruke, -(NADLAKTICA + D - 0.004)), u = s(nadlaktica, -NADLAKTICA), v = s(podlaktica, -D), r1: Tocka = [u[0] + v[0], u[1] + v[1]];
  // The feet are as far from the shoulders at the start as at the end.
  const L = 0.522 + 0.396 + (o.koljena ? 0 : 0.385), dx = r1[0] - r0[0], dy = r1[1] - r0[1], c = Math.hypot(dx, dy), h = Math.sqrt(L * L - (c * c) / 4);
  const nx = dy / c, ny = -dx / c, g: Tocka = [(r0[0] + r1[0]) / 2 + nx * h, (r0[1] + r1[1]) / 2 + ny * h], y = (o.koljena ? 0.06 : prsti(0, -62).c[1]) - g[1];
  const poza = (r: Tocka): Omit<Poza, 'a'> => {
    const t = (Math.atan2(r[0] - g[0], r[1] - g[1]) * 180) / Math.PI;
    return { kuk: plus([r[0], r[1] + y], okreni([0, -0.522], t)), t, g: 0, n: o.koljena ? { k: [-t, -90], s: -166 } : { k: [-t, -t], s: -62 } };
  };
  const a = { c: [0, y] as Tocka, z: 0.19, l: [0.6, -1, 0] as const };
  return { poze: [{ ...poza(r0), a }, { ...poza(r1), a }], oprema: [o.oprema?.(y) ?? { v: 'precka', x: 0, y }] };
}

export const GORE: Pokreti = {
  decline_chest_fly_dumbbell: letenjeBok(-108),
  incline_chest_fly_dumbbell: letenjeBok(-58),
  // Bench and floor presses
  bench: lezeciPotisak(),
  paused_bench_press: stanka(lezeciPotisak(), 5),
  spoto_press: { ...lezeciPotisak({ dolje: [0.21, 0.37] }), s: 3.8 },
  wide_grip_bench_press: lezeciPotisak({ z: 0.42 }),
  reverse_grip_bench_press: lezeciPotisak({ dolje: [0.175, 0.3], van: 0.35 }),
  close_grip_bench: lezeciPotisak({ z: 0.2, van: 0.35, dolje: [0.175, 0.32] }),
  bench_pin_press: { ...lezeciPotisak({ dolje: [0.24, 0.42] }), oprema: [...klupa([0, 0.555], -90), { v: 'precka', x: -0.42, y: 0.755, uz: 0.5 }, ...S] },
  larsen_press: lezeciPotisak({ ravneNoge: true }),
  bench_kosi: lezeciPotisak({ t: -58, dolje: [0.175, 0.43] }),
  paused_incline_bench_press: stanka(lezeciPotisak({ t: -58, dolje: [0.175, 0.43] }), 5),
  close_grip_incline_bench_press: lezeciPotisak({ t: -58, z: 0.2, van: 0.35, dolje: [0.175, 0.4] }),
  decline_bench_press: lezeciPotisak({ t: -108, dolje: [0.175, 0.32] }),
  floor_press: lezeciPotisak({ pod: true }),
  jm_press: (() => { const p = lezeciPotisak({ z: 0.2, van: 0.2 }); return { ...p, poze: [p.poze[0], { ...p.poze[1], a: { ...p.poze[1].a, c: naTijelu(p.poze[1], [0.25, 0.5]) } }] }; })(),
  bucice_ravna: lezeciPotisak({ oprema: B, z: 0.32 }),
  neutral_grip_bench_press_dumbbell: lezeciPotisak({ oprema: B_UZ, van: 0.3, z: 0.22 }),
  hex_press: lezeciPotisak({ oprema: [{ v: 'bucica', uz: true, kut: 0 }], van: 0.7, z: 0.06, dolje: [0.18, 0.44] }),
  larsen_press_dumbbell: lezeciPotisak({ oprema: B, ravneNoge: true }),
  single_arm_bench_press_dumbbell: lezeciPotisak({ oprema: jedna(B), jedna: true }),
  bucice_kosa: lezeciPotisak({ oprema: B, t: -58, dolje: [0.175, 0.43] }),
  neutral_grip_incline_bench_press_dumbbell: lezeciPotisak({ oprema: B_UZ, t: -58, van: 0.3, z: 0.22, dolje: [0.175, 0.4] }),
  single_arm_incline_bench_press_dumbbell: lezeciPotisak({ oprema: jedna(B), jedna: true, t: -58, dolje: [0.175, 0.43] }),
  decline_bench_press_dumbbell: lezeciPotisak({ oprema: B, t: -108, dolje: [0.175, 0.32] }),
  floor_press_dumbbell: lezeciPotisak({ oprema: B, pod: true }),
  single_arm_floor_press_dumbbell: lezeciPotisak({ oprema: jedna(B), jedna: true, pod: true }),
  single_arm_floor_press_kettlebell: lezeciPotisak({ oprema: [{ v: 'girja', jedna: true, kut: 'polica', r: 0.085 }], jedna: true, pod: true }),
  band_chest_press: { poze: [{ t: 5, n: { k: [10, -6] }, d: prsti(-0.3, -30), a: { c: [0.2, 1.26], z: 0.28, l: [-1, -0.3, 1] } }, { t: 7, n: { k: [10, -6] }, d: prsti(-0.3, -30), a: { c: [0.68, 1.34], z: 0.2, l: [-1, -0.3, 1] } }], oprema: [{ v: 'traka', od: [-0.75, 1.3], na: 'ruka' }] },
  svend_press: { poze: [{ t: 0, ...STOJ, a: { c: [0.2, 1.3], z: 0.03, l: [-0.3, -0.4, 1] } }, { t: 0, ...STOJ, a: { c: [0.57, 1.36], z: 0.03, l: [-0.3, -0.4, 1] } }], oprema: [{ v: 'ploca', r: 0.11 }] },

  // Push-ups
  sklekovi: sklek(),
  x_push_up: sklek({ z: 0.38, van: 1.6 }),
  spiderman_push_up: (() => { const p = sklek(), [g, d] = p.poze, k = d.n.k as readonly [number, number]; return { poze: [{ ...g, n: { ...g.n, van: 0 }, d: g.n }, { ...g, kuk: plus(g.kuk as Tocka, [0.01, -0.06]), t: g.t + 7, n: { k: [6, -90], s: -140, van: 0.55 }, d: { k: [-79, -79], s: -74 } }, { ...d, kuk: plus(d.kuk as Tocka, [0, 0.03]), n: { k: [84, -92], s: -110, van: 0.2 }, d: { k, s: -74 } }] }; })(),
  wide_push_up: sklek({ z: 0.38, van: 1.6 }),
  close_grip_push_up: sklek({ z: 0.15, van: 0.15 }),
  dijamant_sklek: sklek({ z: 0.05, van: 0.5, naprijed: 0.1 }),
  // On the fists: the wrists stay straight.
  knuckle_push_up: (() => { const p = sklek({ ruke: HVAT }); return { ...p, poze: p.poze.map((q) => ({ ...q, a: { c: [q.a.c![0], 0.05] as Tocka, z: q.a.z, l: q.a.l } })) }; })(),
  reverse_grip_push_up: sklek({ naprijed: 0.16, van: 0.2, okrenute: true }),
  pseudo_planche_push_up: sklek({ naprijed: 0.34, van: 0.2, okrenute: true }),
  deficit_push_up: sklek({ ruke: 0.12, dolje: 0.05, oprema: [{ v: 'kutija', x: 1.17, w: 0.24, h: 0.12 }] }),
  knee_push_up: sklek({ koljena: true }),
  incline_push_up: sklek({ ruke: 0.45, oprema: [naSklekKlupa(0.45, 1.2)] }),
  decline_push_up: sklek({ noge: 0.42, oprema: [{ v: 'kutija', x: -0.06, w: 0.4, h: 0.42 }] }),
  weighted_push_up: sklek({ oprema: [{ v: 'ploca', trup: [-0.145, 0.36], r: 0.15, bok: true }] }),
  wall_push_up: { poze: [12, 27].map((t) => ({ glezanj: [0, 0.128] as Tocka, t, n: { k: [-t, -t] as const }, a: { c: [0.8, 1.36] as Tocka, dlan: true, s: 176, z: 0.26, l: [-0.4, -1, 0.7] as const } })), oprema: [{ v: 'zid', x: 0.84 }] },
  clap_push_up: (() => { const p = sklek(); const g = p.poze[0]; return { poze: [p.poze[1], g, { ...g, kuk: plus(g.kuk as Tocka, [-0.02, 0.1]), t: g.t - 7, n: { k: [-(g.t - 7), -(g.t - 7)], s: -74 }, a: { ...g.a, c: plus(g.a.c as Tocka, [0, 0.2]) } }], s: 2.6 }; })(),
  one_arm_push_up: (() => { const p = sklek({ z: 0.1 }); return { poze: p.poze.map((q) => ({ ...q, e: { c: naTijelu(q, [-0.13, 0.04]), dlan: true, z: 0.1, l: [0, 1, 1] as const } })) }; })(),

  planche: (() => { const p: Poza = { rame: [0.37, 0.41], t: 88, g: -14, n: { k: [-90, -90], s: -156 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.22, l: [-1, 0, 0.3] } }; return { poze: [p, { ...p, b: 1.6 }], s: 4 }; })(),
  planche_push_up: (() => { const p: Poza = { rame: [0.37, 0.41], t: 88, g: -14, n: { k: [-90, -90], s: -156 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.22, l: [-1, 0.3, 0.3] } }; return { poze: [p, { ...p, rame: [0.33, 0.21] }] }; })(),

  // Overhead
  vojnicki: potisakIznad(),
  bucice_iznad: potisakIznad({ oprema: B, sjedi: true, z: 0.32, od: [0.03, 0.62], l: [0.1, -1, 0.8] }),
  behind_the_neck_press: potisakIznad({ sjedi: true, t: 4, od: [-0.115, 0.6], l: [-0.2, -1, 0.7], z: 0.38, oko: [[-0.17, 0.77], [-0.12, 0.95]], nagni: 0, glava: 16, naslon: 0.36, s: 3.8 }),
  seated_overhead_press: potisakIznad({ sjedi: true }),
  overhead_pin_press: (() => { const p = potisakIznad({ od: [0.175, 0.77], oko: [[0.15, 0.92]] }); return { ...p, oprema: [{ v: 'precka', x: 0.14, y: 1.655, uz: 0.56 }, ...S] }; })(),
  log_press: potisakIznad({ oprema: [{ v: 'sipka', r: 0.16 }], od: [0.21, 0.5], oko: [[0.3, 0.74], [0.24, 0.97]], nagni: 9, s: 4 }),
  push_press: potisakIznad({ koljena: true }),
  push_press_dumbbell: potisakIznad({ koljena: true, oprema: B_UZ, od: [0.1, 0.58] }),
  kb_single_arm_push_press: potisakIznad({ koljena: true, jedna: true, oprema: [{ v: 'girja', jedna: true, kut: 'polica', r: 0.085 }] }),
  single_arm_shoulder_press_dumbbell: potisakIznad({ oprema: jedna(B), jedna: true, z: 0.3, od: [0.03, 0.62], l: [0.1, -1, 0.8] }),
  neutral_grip_shoulder_press_dumbbell: potisakIznad({ oprema: B_UZ, sjedi: true, z: 0.2 }),
  arnold: potisakIznad({ oprema: B, sjedi: true, od: [0.17, 0.54], z: 0.18, l: [0.4, -1, 0.1] }),
  z_press_dumbbell: potisakIznad({ oprema: B, pod: true, z: 0.3, od: [0.05, 0.62], l: [0.1, -1, 0.8] }),
  band_overhead_press: potisakIznad({ oprema: [{ v: 'traka', od: [0.05, 0.03], na: 'ruka' }] }),
  kb_press: potisakIznad({ oprema: [{ v: 'girja', jedna: true, kut: 'polica', r: 0.085 }], jedna: true }),
  double_kettlebell_press: potisakIznad({ oprema: [{ v: 'girja', kut: 'polica', r: 0.085 }] }),
  landmine: landminePotisak(),
  single_arm_landmine_press: landminePotisak({ jedna: true }),
  half_kneeling_landmine_press: landminePotisak({ jedna: true, klek: true }),
  pike_sklek: (() => {
    const n = { c: [-0.385, 0.18] as Tocka, s: -48 }, a: RukaPoza = { c: [0.66, 0.035], dlan: true, s: 90, z: 0.26, l: [-1, 0.3, 0.6] };
    return { poze: [{ kuk: [0, 0.85], t: 135, g: 0, n, a }, { kuk: [0.17, 0.72], t: 145, g: -8, n, a }] };
  })(),
  handstand_push_up: (() => {
    const a: RukaPoza = { c: [0, 0.035], dlan: true, s: 90, z: 0.26, l: [-1, 0, 0.5] }, n = { k: [172, 170], s: 110 } as const;
    return { poze: [{ rame: [0, 0.565], t: 178, g: -10, n, a }, { rame: [0.01, 0.395], t: 178, g: -10, n, a }], oprema: [{ v: 'zid', x: 0.21 }] };
  })(),

  decline_pike_push_up: (() => {
    const n = { c: [-0.5, 0.66] as Tocka, s: -48 }, a: RukaPoza = { c: [0.5, 0.035], dlan: true, s: 90, z: 0.26, l: [-1, 0.3, 0.6] };
    return { poze: [{ kuk: [0.18, 1.0], t: 158, g: 0, n, a }, { kuk: [0.26, 0.765], t: 151, g: -8, n, a }], oprema: [{ v: 'kutija', x: -0.46, w: 0.4, h: 0.49 }] };
  })(),
  knee_pike_push_up: (() => {
    const a: RukaPoza = { c: [0.88, 0.035], dlan: true, s: 90, z: 0.26, l: [-1, 0.3, 0.6] };
    return { poze: [{ kuk: [0.0, KLEK_Y], t: 102, g: 0, n: { c: [-0.385, 0.06], s: -166 }, a }, { kuk: [0.17, KLEK_Y - 0.04], t: 114, g: -6, n: { c: [-0.385, 0.06], s: -166 }, a }] };
  })(),
  handstand: (() => { const p: Poza = { rame: [0, 0.565], t: 180, g: -10, n: { k: [180, 180], s: 110 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.22, l: [-1, 0, 0.5] } }; return { poze: [p, { ...p, b: 1.6 }], s: 4 }; })(),
  wall_handstand_hold: (() => { const p: Poza = { rame: [0, 0.565], t: 178, g: -10, n: { k: [172, 170], s: 110 }, a: { c: [0, 0.035], dlan: true, s: 90, z: 0.22, l: [-1, 0, 0.5] } }; return { poze: [p, { ...p, b: 1.6 }], s: 4, oprema: [{ v: 'zid', x: 0.21 }] }; })(),

  // Dips
  russian_dip: { poze: ([[0.02, 1.655, 4], [0.13, 1.35, 14], [-0.2, 1.36, 4]] as const).map(([x, y, t]) => ({ rame: [x, y] as Tocka, t, n: { k: [14, -78] as const, s: -70 }, a: { c: [0, 1.08] as Tocka, z: 0.26, l: [-1, x < 0 ? -0.6 : 0.2, 0.3] as const } })), oprema: [{ v: 'precka', x: -0.1, y: 1.08, uz: 0.9 }], s: 5.4 },
  triceps_dip: propadanje({ nagib: 10 }),
  weighted_chest_dip: propadanje({ nagib: 28, teret: true }),
  bench_dip: { poze: [{ kuk: [0.0, 0.46], t: 0, n: { ...ravno(0.62), s: 14 }, a: { c: [-0.12, 0.46], dlan: true, s: 60, z: 0.22, l: [-1, 0.2, 0.2] } }, { kuk: [0.08, 0.24], t: 2, n: { ...ravno(0.62), s: 14 }, a: { c: [-0.12, 0.46], dlan: true, s: 60, z: 0.22, l: [-1, 0.2, 0.2] } }], oprema: [{ v: 'klupa', od: [-0.5, 0.39], do: [-0.06, 0.39] }] },
  bench_dip_weighted: { poze: [{ kuk: [0.0, 0.46], t: 0, n: { ...ravno(0.62), s: 14 }, a: { c: [-0.12, 0.46], dlan: true, s: 60, z: 0.22, l: [-1, 0.2, 0.2] } }, { kuk: [0.08, 0.24], t: 2, n: { ...ravno(0.62), s: 14 }, a: { c: [-0.12, 0.46], dlan: true, s: 60, z: 0.22, l: [-1, 0.2, 0.2] } }], oprema: [{ v: 'ploca', trup: [0.24, 0.105], bok: true, lezi: true }, { v: 'klupa', od: [-0.5, 0.39], do: [-0.06, 0.39] }] },

  // Raises, shrugs, upright rows
  front_raise_dumbbell: predrucenje(B),
  single_arm_front_raise_dumbbell: predrucenje(jedna(B), true),
  front_raise_barbell: predrucenje([{ v: 'sipka', r: 0.14 }]),
  front_raise_plate: predrucenje([{ v: 'ploca', r: 0.15 }]),
  shrug_barbell: slijeganje(S),
  power_shrug_barbell: (() => {
    const a = { k: [6, 8] as const }, p = prsti(0.12, -30);
    return { poze: [{ t: 20, r: 0, n: { k: [30, -16], s: 0 }, glezanj: [0, 0.128], a }, { t: 1, r: 0.06, n: { k: [1, -1], s: -30 }, glezanj: p.c, a }], oprema: S, s: 2.4 };
  })(),
  shrug_dumbbell: slijeganje([{ v: 'bucica', uz: true, kut: 0 }]),
  single_arm_shrug_dumbbell: slijeganje([{ v: 'bucica', uz: true, kut: 0, jedna: true }], { j: true }),
  shrug_kettlebell: slijeganje([{ v: 'girja' }]),
  shrug_trap_bar: slijeganje(S, { uz: true }),
  shrug_band: slijeganje([{ v: 'traka', od: [0.03, 0.03], na: 'ruka' }]),
  behind_the_back_shrug_barbell: slijeganje(S, { iza: true }),
  upright_row_barbell: uspravnoVeslanje(S),
  upright_row_ez: uspravnoVeslanje(EZ),
  upright_row_dumbbell: uspravnoVeslanje(B),
  upright_row_kettlebell: uspravnoVeslanje([{ v: 'girja', jedna: true }], [0.15, 0.36], 0.04),

  // Rows
  veslanje_sipka: veslanje(),
  reverse_fly_dumbbell: (() => {
    const p: Omit<Poza, 'a'> = { t: 74, n: { k: [40, -16] } }, r = tijelo(p).ruka.rame, l = [-0.3, 1, 0.6] as const;
    return { poze: [{ ...p, a: { c: [r[0] + 0.02, r[1] - 0.55], z: 0.1, l } }, { ...p, a: { c: [r[0] + 0.02, r[1] - 0.02], z: 0.74, l } }], oprema: B_UZ_VODORAVNO };
  })(),
  pendlay_row: veslanje({ nagib: 84, noge: [48, -16], do: [0.14, 0.36] }),
  yates_row: veslanje({ nagib: 42, do: [0.14, 0.12] }),
  reverse_grip_barbell_row: veslanje({ do: [0.14, 0.12], van: 0.1 }),
  wide_grip_bent_over_row: veslanje({ do: [0.14, 0.32], z: 0.4, van: 1 }),
  bent_over_row_dumbbell: veslanje({ oprema: B_UZ, van: 0.1 }),
  bent_over_row_kettlebell: veslanje({ oprema: [{ v: 'girja' }], van: 0.1 }),
  t_bar_row: veslanje({ nagib: 60, oprema: [{ v: 'landmine', od: [-1.2, 0.03], r: 0.16 }], z: 0.05 }),
  kettlebell_row: (() => {
    const p: Omit<Poza, 'a'> = { t: 74, n: { k: [38, -16] }, d: prsti(-0.34, -30) }, r = tijelo(p).ruka.rame, l = [-0.6, 0.9, 0.1] as const, e = { c: [r[0] + 0.03, 0.5] as Tocka, dlan: true, s: 90 };
    return { poze: [{ ...p, a: { c: visi(p), l }, e }, { ...p, a: { c: naTijelu(p, [0.13, 0.12]), l }, e }], oprema: [{ v: 'klupa', od: [r[0] - 0.12, 0.42], do: [r[0] + 0.86, 0.42] }, { v: 'girja', jedna: true }] };
  })(),
  veslanje_bucica: (() => {
    const p: Omit<Poza, 'a'> = { kuk: [0, 0.86], t: 80, n: { ...ravno(-0.03), s: 0 }, d: { k: [6, -86], s: -160 } }, l = [-0.6, 0.9, 0.1] as const, e = { c: [0.52, 0.5] as Tocka, dlan: true, s: 90 };
    return { poze: [{ ...p, a: { c: visi(p, -0.02), l }, e }, { ...p, a: { c: naTijelu(p, [0.13, 0.1]), l }, e }], oprema: [{ v: 'klupa', od: [-0.42, 0.42], do: [0.66, 0.42] }, { v: 'bucica', uz: true, jedna: true }] };
  })(),
  renegade_row: (() => {
    const p = sklek({ ruke: 0.1 }).poze[0], h: RukaPoza = { c: [tijelo(p).ruka.rame[0] + 0.01, 0.078], z: 0.2, l: [-0.6, 0.9, 0.1] };
    return { poze: [{ ...p, a: h, e: h }, { ...p, a: { ...h, c: naTijelu(p, [0.12, 0.2]) }, e: h }], oprema: [{ v: 'bucica', uz: true, kut: 0 }] };
  })(),
  chest_supported_row_dumbbell: naKlupiLicem({ t: 56, oprema: B_UZ, van: 0.15 }),
  single_arm_chest_supported_row_dumbbell: naKlupiLicem({ t: 56, oprema: jedna(B_UZ), van: 0.15, jedna: true }),
  chest_supported_rear_delt_row_dumbbell: naKlupiLicem({ t: 56, oprema: B, van: 1.4, do: [0.1, 0.44] }),
  chest_supported_shrug_dumbbell: (() => { const p = naKlupiLicem({ t: 56, oprema: B_UZ }), a: RukaPoza = { k: [2, 4] }; return { poze: [{ ...p.poze[0], r: 0, a }, { ...p.poze[0], r: 0.05, a }], oprema: p.oprema, s: 2.4 }; })(),
  seal_row: naKlupiLicem({ t: 90, oprema: S, do: [0.245, 0.24] }),
  seal_row_dumbbell: naKlupiLicem({ t: 90, oprema: B_UZ, van: 0.15 }),
  band_row: { poze: [{ kuk: [0, 0.12], t: 2, n: { k: [98, 80], s: 70 }, a: { c: [0.55, 0.52], l: [-1, -0.4, 0.2] } }, { kuk: [0, 0.12], t: -4, n: { k: [98, 80], s: 70 }, a: { c: [0.16, 0.38], l: [-1, -0.4, 0.2] } }], oprema: [{ v: 'traka', od: [0.9, 0.17], na: 'ruka' }] },
  seated_towel_row: (() => {
    // A towel doesn't stretch: the knees bend as the hands come to the ribs.
    const poza = (x: number, t: number, c: Tocka): Poza => ({ kuk: [0, 0.12], t, n: { c: [x, 0.115], s: 70 }, a: { c, l: [-1, -0.4, 0.2] } });
    return { poze: [poza(0.77, 6, [0.56, 0.5]), poza(0.47, -3, [0.2, 0.4])], oprema: [{ v: 'traka', od: [0, 0], na: 'ruka', stopala: true }] };
  })(),
  single_arm_band_row: { poze: [{ t: 4, n: { k: [14, -12] }, d: prsti(-0.3, -24), a: { c: [0.56, 1.22], l: [-1, -0.4, 0.2] }, e: { k: [4, 12] } }, { t: 0, n: { k: [14, -12] }, d: prsti(-0.3, -24), a: { c: [0.14, 1.1], l: [-1, -0.4, 0.2] }, e: { k: [4, 12] } }], oprema: [{ v: 'traka', od: [1.05, 1.2], na: 'ruka' }] },
  band_face_pull: { poze: [{ t: 0, ...STOJ, a: { c: [0.56, 1.46], z: 0.1, l: [-0.4, 0.1, 1] } }, { t: -3, ...STOJ, a: { c: [0.13, 1.58], z: 0.26, l: [-0.4, 0.1, 1] } }], oprema: [{ v: 'traka', od: [1.05, 1.6], na: 'ruka' }] },
  face_pull_dumbbell: (() => {
    const p = naKlupiLicem({ t: 56, oprema: B }), q = p.poze[0], a = (c: Tocka): RukaPoza => ({ c: naTijelu(q, c), z: 0.475, l: [0, 0, 1] });
    return { ...p, poze: [q, { ...q, a: a([0.3, 0.52]) }, { ...q, a: a([0.02, 0.8]) }], s: 4.2 };
  })(),
  band_lat_pulldown: { poze: [{ kuk: [0, KLEK_Y], t: 6, n: KLEK, a: { c: [0.18, 1.5], z: 0.3, l: [0.3, -1, 0.8] } }, { kuk: [0, KLEK_Y], t: -6, n: KLEK, a: { c: [0.14, 0.94], z: 0.3, l: [0.1, -1, 0.8] } }], oprema: [{ v: 'traka', od: [0.42, 1.9], na: 'ruka' }] },
  band_straight_arm_pulldown: { poze: [{ t: 22, n: { k: [12, -8] }, a: { k: [118, 114] } }, { t: 16, n: { k: [12, -8] }, a: { k: [10, 12] } }], oprema: [{ v: 'traka', od: [1.0, 1.85], na: 'ruka' }] },
  pullover_dumbbell: { poze: [{ kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [184, 178] } }, { kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [258, 250] } }], oprema: [...klupa([0, 0.555], -90), { v: 'bucica', jedna: true, uz: true, kut: 'ruka' }] },
  pullover_barbell: { poze: [{ kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [184, 180] } }, { kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [258, 252] } }], oprema: [...klupa([0, 0.555], -90), { v: 'sipka', r: 0.14 }] },
  bent_arm_pullover_barbell: { poze: [{ kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [184, 262] } }, { kuk: [0, 0.555], t: -90, n: { ...ravno(0.42), s: 0 }, a: { k: [262, 318] } }], oprema: [...klupa([0, 0.555], -90), { v: 'sipka', r: 0.14 }] },
  australsko: podSipkom(),
  reverse_grip_inverted_row: podSipkom({ pretplecje: true }),
  table_inverted_row: (() => { const p = podSipkom({ y: 0.86 }), x = p.poze[0].a.c![0]; return { ...p, oprema: [{ v: 'klupa', od: [x - 0.04, 0.875], do: [x + 1.24, 0.875] }] }; })(),
  feet_elevated_inverted_row: podSipkom({ stopala: 0.42 }),
  ring_row: podSipkom({ y: 1.08, prstenovi: true }),

  // Pull-ups and hanging
  zgibovi: zgib(),
  wide_grip_pull_up: zgib({ z: 0.44 }),
  neutral_grip_pull_up: zgib({ z: 0.2 }),
  close_grip_pull_up: zgib({ z: 0.12 }),
  chin_up: zgib({ pretplecje: true, z: 0.2, naprijed: 0.13 }),
  weighted_pull_up: zgib({ teret: true }),
  weighted_chin_up: zgib({ teret: true, pretplecje: true, z: 0.2, naprijed: 0.13 }),
  chest_to_bar_pull_up: zgib({ do: 0.06, nagib: -20, naprijed: 0.14 }),
  high_pull_up: zgib({ do: 0.0, nagib: -14, naprijed: 0.18 }),
  one_arm_pull_up: (() => { const p = zgib({ z: 0.16, pretplecje: true }); return { ...p, poze: p.poze.map((q) => ({ ...q, e: { k: [4, 14] as const } })) }; })(),
  l_sit_pull_up: zgib({ noge: { k: [90, 88], s: 60 } }),
  kipping_pull_up: (() => { const p = zgib(); return { poze: [{ ...p.poze[0], t: 14, rame: [0.06, 2.2 - 0.57] as Tocka, n: { k: [-30, -50], s: -70 } as const }, { ...p.poze[0], t: -14, rame: [-0.08, 2.2 - 0.56] as Tocka, n: { k: [34, 14], s: -30 } as const }, { ...p.poze[1], n: { k: [16, -10], s: -40 } as const }], oprema: p.oprema, s: 3 }; })(),
  scapular_pull_up: (() => { const p = zgib().poze[0]; return { poze: [{ ...p, r: 0.05, rame: [-0.01, 2.2 - 0.55] as Tocka }, { ...p, r: 0, rame: [-0.03, 2.2 - 0.565] as Tocka, t: -6 }].map((q) => ({ ...q, rame: q.rame })), oprema: zgib().oprema, s: 2.4 }; })(),
  dead_hang: visNoge({ k: [0, -4], s: -50 }, { k: [2, -4], s: -50 }, { t: -1 }),
  podizanje_koljena: visNoge({ k: [0, -6], s: -50 }, { k: [108, 6], s: -10 }, { t: -16, b: 12 }),
  podizanje_nogu: visNoge({ k: [0, -4], s: -50 }, { k: [92, 90], s: 40 }, { t: -16, b: 6 }),
  toes_to_bar: visNoge({ k: [0, -4], s: -50 }, { k: [206, 212], s: 176 }, { t: -62, b: 8, natrag: 0.13 }),
  l_sit: visNoge({ k: [88, 86], s: 40 }, { k: [91, 89], s: 40 }, { t: 1, oslonac: true }),
  muscle_up: { poze: [zgib().poze[0], { ...zgib().poze[1], rame: [-0.16, 2.18] as Tocka, t: 6 }, { rame: [0.13, 2.4] as Tocka, t: 24, n: { k: [-4, -22], s: -60 } as const, a: { c: [0, PRECKA_Y] as Tocka, z: 0.3, l: [-0.6, 0.6, 1] as const } }, { rame: [0.06, 2.2 + 0.57] as Tocka, t: 6, n: { k: [-2, -10], s: -60 } as const, a: { c: [0, PRECKA_Y] as Tocka, z: 0.3, l: [-1, 0, 0.5] as const } }], oprema: [{ v: 'precka', x: 0, y: PRECKA_Y }], s: 7 },
  front_lever: { poze: [-88, -91].map((t) => ({ rame: [-0.41, NISKA - 0.416] as Tocka, t, n: { k: [3 - t, 3 - t] as const, s: 80 }, a: { c: [0, NISKA] as Tocka, l: [1, 0, 0.2] as const } })), oprema: [{ v: 'precka', x: 0, y: NISKA }] },
  tuck_front_lever_row: { poze: [{ rame: [-0.38, 0.91], t: -86, n: { k: [214, 84], s: 40 }, a: { c: [0, NISKA], l: [0.3, -1, 0.4] } }, { rame: [-0.31, 1.215], t: -86, n: { k: [214, 84], s: 40 }, a: { c: [0, NISKA], l: [0.3, -1, 0.4] } }], oprema: [{ v: 'precka', x: 0, y: NISKA }] },
  back_lever: { poze: [88, 91].map((t) => ({ rame: [0.41, NISKA - 0.416] as Tocka, t, g: -16, n: { k: [-t - 3, -t - 3] as const, s: -160 }, a: { c: [0, NISKA] as Tocka, l: [0, 1, 0.4] as const } })), oprema: [{ v: 'precka', x: 0, y: NISKA }] },
  ring_dip: propadanje({ prstenovi: true }),

  // Biceps
  biceps: pregib(),
  barbell_curl: pregib({ oprema: S }),
  wide_grip_barbell_curl: pregib({ oprema: S }),
  strict_curl_barbell: pregib({ oprema: [{ v: 'zid', x: -0.2 }, ...S], nad: [2, 4] }),
  cheat_curl_barbell: pregib({ oprema: S, tijelo: { t: 14, n: { k: [10, -6] } }, tijelo2: { t: -7, ...STOJ }, nad: [0, 22] }),
  ez_bar_curl: pregib({ oprema: EZ }),
  close_grip_ez_bar_curl: pregib({ oprema: EZ }),
  drag_curl: { poze: [{ t: 2, ...STOJ, a: { c: [0.105, 0.86], l: [-1, -0.2, 0.2] } }, { t: 0, ...STOJ, a: { c: [0.14, 1.22], l: [-1, -0.2, 0.2] } }], oprema: S },
  cekic: pregib({ oprema: B_UZ }),
  single_arm_hammer_curl_dumbbell: pregib({ oprema: jedna(B_UZ), jedna: true }),
  zottman_curl: pregib({ s: 3.8 }),
  band_curl: pregib({ oprema: [{ v: 'traka', od: [0.05, 0.03], na: 'ruka' }] }),
  single_arm_curl_kettlebell: pregib({ oprema: [{ v: 'girja', jedna: true }], jedna: true }),
  reverse_curl_barbell: pregib({ oprema: EZ, pod: [8, 128] }),
  reverse_curl_ez: pregib({ oprema: EZ, pod: [8, 128] }),
  reverse_curl_dumbbell: pregib({ pod: [8, 128] }),
  biceps_kosa: kosiPregib(B),
  incline_hammer_curl_dumbbell: kosiPregib(B_UZ),
  preacher_curl_dumbbell: scott(jedna(B), true),
  preacher_hammer_curl_dumbbell: scott(jedna(B_UZ), true),
  preacher_curl_ez: scott(EZ),
  preacher_curl_barbell: scott(EZ),
  spider_curl: pauk(B),
  spider_curl_ez: pauk(EZ),
  concentration_curl: pregib({ tijelo: { ...SJEDI, t: 46, n: { ...ravno(0.42), s: 0 } }, nad: [8, 8], pod: [10, 128], oprema: jedna(B), dodatno: [SJEDALO], jedna: true }),
  concentration_curl_barbell: pregib({ tijelo: { t: 71, n: { k: [44, -18] } }, nad: [2, 6], pod: [6, 132], oprema: EZ }),

  // Triceps
  triceps_iznad: triIznad([{ v: 'bucica', jedna: true, uz: true, kut: 'ruka' }], { naslon: true }),
  single_arm_overhead_triceps_extension_dumbbell: triIznad(jedna(B), { sjedi: true, jedna: true }),
  overhead_triceps_extension_ez: triIznad(EZ, { naslon: true }),
  overhead_triceps_extension_kettlebell: triIznad([{ v: 'girja', jedna: true }]),
  overhead_triceps_extension_band: triIznad([{ v: 'traka', od: [-0.29, 0.03], na: 'ruka', iza: true }], { tijelo: { kuk: [0, 0.86], t: 3, n: prsti(-0.26, -24), d: { ...ravno(0.2), s: 0 } } }),
  skull_crusher_ez: celo(EZ),
  skull_crusher_barbell: celo(EZ),
  incline_skull_crusher_ez: celo(EZ, { t: -58 }),
  skull_crusher_dumbbell: celo(B_UZ),
  single_arm_skull_crusher_dumbbell: celo(jedna(B_UZ), { jedna: true }),
  tate_press: (() => { const p = lezeciPotisak({ oprema: B, z: 0.24, van: 1.6 }); return { ...p, poze: [p.poze[0], { ...p.poze[1], a: { ...p.poze[1].a, z: 0.06, c: naTijelu(p.poze[1], [0.2, 0.36]) } }] }; })(),
  kickback_dumbbell: { poze: [{ t: 64, n: { k: [38, -16] }, a: { k: [-66, 4] } }, { t: 64, n: { k: [38, -16] }, a: { k: [-70, -68] } }], oprema: B_UZ },
  single_arm_kickback_dumbbell: (() => {
    const p: Omit<Poza, 'a'> = { kuk: [0, 0.86], t: 80, n: { ...ravno(-0.03), s: 0 }, d: { k: [6, -86], s: -160 } }, e = { c: [0.52, 0.5] as Tocka, dlan: true, s: 90 };
    return { poze: [{ ...p, a: { k: [-79, 2] }, e }, { ...p, a: { k: [-83, -82] }, e }], oprema: [{ v: 'klupa', od: [-0.42, 0.42], do: [0.66, 0.42] }, { v: 'bucica', uz: true, jedna: true }] };
  })(),
  band_pushdown: { poze: [{ t: 8, n: { k: [6, -4] }, a: { k: [2, 112] } }, { t: 8, n: { k: [6, -4] }, a: { k: [-2, 6] } }], oprema: [{ v: 'traka', od: [0.42, 1.95], na: 'ruka' }] },
  bodyweight_triceps_extension: naSipci(84, 112, 206),
  bodyweight_kneeling_triceps_extension: naSipci(80, 98, 166, { koljena: true, oprema: (y) => ({ v: 'klupa', od: [-0.05, y - 0.035], do: [0.7, y - 0.035] }) }),
  bodyweight_overhead_triceps_extension: naSipci(106, 105, 187),

  // Forearms
  wrist_curl_dumbbell: zapesce(B, 140, 44),
  wrist_curl_barbell: zapesce(EZ, 140, 44),
  behind_the_back_wrist_curl_barbell: { poze: [6, -70].map((s) => ({ t: 1, ...STOJ, a: { k: [-14, -12] as const, s } })), oprema: EZ, s: 2.4 },
  finger_curl_barbell: zapesce(EZ, 118, 52),
  reverse_wrist_curl_dumbbell: zapesce(B, 126, 34),
  reverse_wrist_curl_barbell: zapesce(EZ, 126, 34)
};
