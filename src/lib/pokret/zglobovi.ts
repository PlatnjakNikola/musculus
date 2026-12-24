import type { NogaPoza, Pokret, Poza, RukaPoza, Tocka } from './tipovi';

/** Lengths of the drawing (scripts/lik-bok.py), in metres. */
export const BEDRO = 0.396;
export const GOLJENICA = 0.385;
export const GLEZANJ = 0.128;
export const NADLAKTICA = 0.285;
export const PODLAKTICA = 0.25;
/** From the wrist to the middle of a closed hand. */
export const HVAT = 0.055;
const RAME: Tocka = [-0.005, 0.522];
const VRAT: Tocka = [-0.005, 0.585];
const SAVIJANJE = 0.2;
const RAME_Z = 0.19;

const RAD = Math.PI / 180;
export const sm = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Turned clockwise by k degrees (a lean to the front). */
export const okreni = ([x, y]: Tocka, k: number): [number, number] => {
  const c = Math.cos(k * RAD), s = Math.sin(k * RAD);
  return [x * c + y * s, -x * s + y * c];
};
/** Where a limb at angle a points. */
export const smjer = (a: number): [number, number] => [Math.sin(a * RAD), -Math.cos(a * RAD)];
const plus = (a: Tocka, b: Tocka, k = 1): [number, number] => [a[0] + b[0] * k, a[1] + b[1] * k];
/** A place on the body, [to the front, up] from the hip: up to the waist it goes with the hips, above it with the chest. */
export const naTrupu = (kuk: Tocka, t: number, b: number, [f, s]: Tocka): [number, number] =>
  s < SAVIJANJE ? plus(kuk, okreni([f, s], t)) : plus(plus(kuk, okreni([0, SAVIJANJE], t)), okreni([f, s - SAVIJANJE], t + b));
const kutOd = (x: number, y: number) => Math.atan2(x, -y) / RAD;
/** The same angle, written within one turn from `od`. */
const uKrug = (a: number, od: number) => ((((a - od) % 360) + 360) % 360) + od;

export interface Ruka { rame: Tocka; lakat: Tocka; zapesce: Tocka; hvat: Tocka; k1: number; k2: number; k3: number; s1: number; s2: number; dlan: boolean; /** How far to the side the elbow and the hand are. */ zl: number; zh: number }
export interface Noga { kuk: Tocka; koljeno: Tocka; glezanj: Tocka; k1: number; k2: number; k3: number; /** Seen length of the thigh and the shin against the real one. */ m: number; mg: number }
export interface Tijelo { kuk: Tocka; struk: Tocka; vrat: Tocka; t: number; b: number; g: number; noga: Noga; dalja: Noga; ruka: Ruka; daljaRuka: Ruka; rameGore: number }

type V3 = [number, number, number];

function sloziRuku(p: RukaPoza, rame: Tocka, kuk: Tocka, t: number, b: number): Ruka {
  const trup = t + b;
  const dlan = !!p.dlan;
  const donji = p.dlan || p.s !== undefined ? PODLAKTICA : PODLAKTICA + HVAT;
  let lakat: Tocka, kraj: Tocka, s1 = 1, s2 = 1, k1: number, k2: number, zl = RAME_Z + 0.03, zh = RAME_Z + 0.04;
  if (p.c) {
    const c = p.trup ? naTrupu(kuk, t, b, p.c) : p.c;
    // The elbow's place in space: the arm may point out to the side, and then looks shorter from here.
    const S: V3 = [rame[0], rame[1], RAME_Z];
    const l = p.l ?? [-0.2, -1, 0.3];
    const [lx, ly] = p.trup ? okreni([l[0], l[1]], trup) : [l[0], l[1]];
    let cilj: V3 = [c[0], c[1], p.z ?? RAME_Z];
    let d: V3 = [cilj[0] - S[0], cilj[1] - S[1], cilj[2] - S[2]];
    const L = Math.hypot(...d);
    const doseg = NADLAKTICA + donji - 0.002;
    if (L > doseg) {
      d = d.map((x) => (x * doseg) / L) as V3;
      cilj = [S[0] + d[0], S[1] + d[1], S[2] + d[2]];
    }
    const D = Math.min(L, doseg);
    const u = d.map((x) => x / D) as V3;
    const q = (NADLAKTICA ** 2 - donji ** 2 + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, NADLAKTICA ** 2 - q * q));
    const uz = lx * u[0] + ly * u[1] + l[2] * u[2];
    const w: V3 = [lx - u[0] * uz, ly - u[1] * uz, l[2] - u[2] * uz];
    const W = Math.hypot(...w) || 1;
    lakat = [S[0] + u[0] * q + (w[0] / W) * h, S[1] + u[1] * q + (w[1] / W) * h];
    zl = S[2] + u[2] * q + (w[2] / W) * h;
    zh = cilj[2];
    kraj = [cilj[0], cilj[1]];
    s1 = Math.hypot(lakat[0] - rame[0], lakat[1] - rame[1]) / NADLAKTICA;
    s2 = Math.hypot(kraj[0] - lakat[0], kraj[1] - lakat[1]) / donji;
    k1 = kutOd(lakat[0] - rame[0], lakat[1] - rame[1]);
    k2 = kutOd(kraj[0] - lakat[0], kraj[1] - lakat[1]);
  } else {
    [k1, k2] = p.k ?? [0, 0];
    lakat = plus(rame, smjer(k1), NADLAKTICA);
  }
  // Arms move from well behind the body, through the front, to behind the head.
  k1 = uKrug(k1, -trup - 110);
  k2 = uKrug(k2, k1 - 60);
  const zapesce = plus(lakat, smjer(k2), PODLAKTICA * s2);
  const k3 = p.s === undefined ? k2 : p.trup ? p.s - trup : p.s;
  return { rame, lakat, zapesce, hvat: plus(zapesce, smjer(k3), HVAT * (p.s === undefined ? s2 : 1)), k1, k2, k3, s1, s2, dlan, zl, zh };
}

function sloziNogu(p: NogaPoza, kuk: Tocka): Noga {
  let k1: number, k2: number;
  const m = 1 - (p.van ?? 0), mg = 1 - (p.vanG ?? p.van ?? 0), B = BEDRO * m, G = GOLJENICA * mg;
  if (p.c) {
    const dx = p.c[0] - kuk[0], dy = p.c[1] - kuk[1];
    const D = Math.min(Math.hypot(dx, dy), B + G - 0.0005);
    const sredina = kutOd(dx, dy);
    const q = Math.acos(Math.min(1, Math.max(-1, (B ** 2 + D * D - G ** 2) / (2 * B * D)))) / RAD;
    const w = Math.acos(Math.min(1, Math.max(-1, (G ** 2 + D * D - B ** 2) / (2 * G * D)))) / RAD;
    k1 = sredina + (p.iza ? -q : q);
    k2 = sredina - (p.iza ? -w : w);
  } else [k1, k2] = p.k ?? [0, 0];
  const koljeno = plus(kuk, smjer(k1), B);
  return { kuk, koljeno, glezanj: plus(koljeno, smjer(k2), G), k1, k2, k3: p.s ?? 0, m, mg };
}

/** The head looks ahead: against the chest it turns back when the trunk leans to the front. */
const glavaRavno = (trup: number) => (trup > 0 ? -Math.min(0.55 * trup, 24) : 0);

export function slozi(p: Poza): Tijelo {
  const t = p.t, b = p.b ?? 0;
  const odKuka = (q: Tocka) => plus(okreni([0, SAVIJANJE], t), okreni([q[0], q[1] - SAVIJANJE], t + b));
  const rameOd = odKuka([RAME[0], RAME[1] + (p.r ?? 0)]);
  let kuk: Tocka;
  if (p.kuk) kuk = p.kuk;
  else if (p.rame) kuk = plus(p.rame, rameOd, -1);
  else {
    const g = p.glezanj ?? [0, GLEZANJ];
    const [k1, k2] = p.n.k ?? [0, 0];
    kuk = plus(plus(g, smjer(k2), -GOLJENICA), smjer(k1), -BEDRO);
  }
  const rame = plus(kuk, rameOd);
  const trup = t + b;
  const noga = sloziNogu(p.n, kuk);
  const ruka = sloziRuku(p.a, rame, kuk, t, b);
  return {
    kuk, t, b, noga, ruka, rameGore: p.r ?? 0,
    struk: plus(kuk, okreni([0, 0.25], t + b * 0.5)),
    vrat: plus(kuk, odKuka(VRAT)),
    g: p.g ?? glavaRavno(trup),
    dalja: p.d ? sloziNogu(p.d, kuk) : noga,
    daljaRuka: p.e ? sloziRuku(p.e, rame, kuk, t, b) : ruka
  };
}

/** The slope between two steps: none where the direction turns, so a curve never goes past the values it passes through. */
const nagibIzmedu = (d: number, e: number) => (d * e <= 0 ? 0 : (2 * d * e) / (d + e));
/** A smooth curve through four values, from the second (k = 0) to the third (k = 1). */
const kroz = (a: number, b: number, c: number, d: number, k: number) => {
  const m0 = nagibIzmedu(b - a, c - b), m1 = nagibIzmedu(c - b, d - c), k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * b + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * c + (k3 - k2) * m1;
};

/**
 * A pose on the way through four poses that place the body the same way: numbers follow a smooth curve, the rest comes
 * from the second. What only some of the poses have (a bend, a shrug) is none in the others.
 */
function sredina(q: readonly [unknown, unknown, unknown, unknown], k: number): unknown {
  const uzor = q.find((x) => x !== undefined);
  if (typeof uzor === 'number') return kroz(...(q.map((x) => (x as number | undefined) ?? 0) as [number, number, number, number]), k);
  if (Array.isArray(uzor)) return uzor.map((_, i) => sredina(q.map((x) => (x as unknown[] | undefined)?.[i]) as [unknown, unknown, unknown, unknown], k));
  if (uzor && typeof uzor === 'object') {
    const o: Record<string, unknown> = {};
    for (const kljuc of new Set(q.flatMap((x) => (x ? Object.keys(x) : [])))) {
      o[kljuc] = sredina(q.map((x) => (x as Record<string, unknown> | undefined)?.[kljuc]) as [unknown, unknown, unknown, unknown], k);
    }
    return o;
  }
  return q[1] ?? uzor;
}

/** The pose as far beyond a as b is on this side of it. */
function dalje(a: unknown, b: unknown): unknown {
  const uzor = a ?? b;
  if (typeof uzor === 'number') return 2 * ((a as number | undefined) ?? 0) - ((b as number | undefined) ?? 0);
  if (Array.isArray(uzor)) return uzor.map((_, i) => dalje((a as unknown[] | undefined)?.[i], (b as unknown[] | undefined)?.[i]));
  if (uzor && typeof uzor === 'object') {
    const x = (a ?? {}) as Record<string, unknown>, y = (b ?? {}) as Record<string, unknown>;
    return Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map((k) => [k, dalje(x[k], y[k])]));
  }
  return uzor;
}

const MEKO = 0.34;
/** From 0 to 1 at an even speed, soft at both ends. */
export const jednako = (x: number) => {
  const v = 1 / (1 - MEKO);
  return x < MEKO ? (v * x * x) / (2 * MEKO) : x > 1 - MEKO ? 1 - (v * (1 - x) ** 2) / (2 * MEKO) : v * (x - MEKO / 2);
};

/** What the way through the poses needs to know: the same for movements seen from the side and from the front. */
interface Niz<T> { poze: readonly T[]; krug?: boolean; s?: number }

/** Seconds of one repetition: as long as it takes to follow it by eye. */
export const trajanje = (p: Niz<unknown>) => p.s ?? (p.krug ? p.poze.length * 0.8 : 3.2 + Math.max(0, p.poze.length - 2) * 1.1);

/** The pose at a part x (0 to 1) of a repetition. */
export function pozaU<T>(p: Niz<T>, x: number): T {
  const n = p.poze.length;
  if (n === 1) return p.poze[0];
  const f = ((x % 1) + 1) % 1;
  const y = p.krug ? f * n : jednako(1 - Math.abs(2 * f - 1)) * (n - 1);
  const i = p.krug ? Math.floor(y) : Math.min(n - 2, Math.floor(y));
  // Past either end the last two poses go on in the same direction, so two poses make a straight line.
  const uzmi = (j: number): T => (p.krug ? p.poze[(j + n) % n] : p.poze[j]);
  const kraj = (a: T, b: T) => dalje(a, b) as T;
  const [b, c] = [uzmi(i), uzmi(i + 1)];
  const a = p.krug || i > 0 ? uzmi(i - 1) : kraj(b, c);
  const d = p.krug || i < n - 2 ? uzmi(i + 2) : kraj(c, b);
  return sredina([a, b, c, d], y - i) as T;
}

/** A movement whose far leg (or arm) goes its own way in some poses has it written out in all of them. */
export function popuni(p: Pokret): Pokret {
  const d = p.poze.some((q) => q.d), e = p.poze.some((q) => q.e), g = p.poze.some((q) => q.g !== undefined);
  if (!d && !e && !g) return p;
  return { ...p, poze: p.poze.map((q) => ({ ...q, ...(d ? { d: q.d ?? q.n } : {}), ...(e ? { e: q.e ?? q.a } : {}), ...(g ? { g: q.g ?? glavaRavno(q.t + (q.b ?? 0)) } : {}) })) };
}
