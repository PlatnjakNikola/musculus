import { LIK_PREDNJI, type DioPrednji } from '../../data/likPrednji';
import type { Boje, BojaMisica, Platno } from './bok';
import { opremaIspredPrednja, opremaIzaPrednja, type OpremaPrednja } from './opremaPrednja';
import type { Tocka } from './tipovi';
import { sm, type Tijelo } from './zglobovi';

export type Strana = 'prednji' | 'straznji';

/** Joints of one side as seen from the front, in metres; x grows to the outside of the body on that side. */
export interface UdoviPrednji { kuk: Tocka; koljeno: Tocka; glezanj: Tocka; rame: Tocka; lakat: Tocka; saka: Tocka; stopalo?: number }
/** The picture's left and right side, and the middle: hips, base of the neck, and where the top of the head points. */
export interface TijeloPrednje { l: UdoviPrednji; d: UdoviPrednji; zdjelica: Tocka; struk: Tocka; vrat: Tocka; glava: Tocka }

/** The same joints in the drawing at rest (left side, x to the left is negative). */
const R: Record<Strana, Record<'rame' | 'lakat' | 'saka' | 'kuk' | 'koljeno' | 'glezanj' | 'vrat' | 'zdjelica', Tocka>> = {
  prednji: { rame: [-0.193, 1.434], lakat: [-0.257, 1.192], saka: [-0.328, 0.941], kuk: [-0.113, 0.909], koljeno: [-0.109, 0.512], glezanj: [-0.11, 0.128], vrat: [0, 1.507], zdjelica: [0, 0.909] },
  straznji: { rame: [-0.193, 1.434], lakat: [-0.261, 1.173], saka: [-0.337, 0.941], kuk: [-0.102, 0.909], koljeno: [-0.102, 0.512], glezanj: [-0.11, 0.128], vrat: [0, 1.507], zdjelica: [0, 0.909] }
};

type Preslika = (x: number, y: number) => void;
let X = 0, Y = 0;

/** Lays a bone of the drawing on the one in the pose: its length stretches or shrinks, its width stays. */
function kost(a: Tocka, b: Tocka, A: Tocka, B: Tocka, najkraca = 0): Preslika {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  let ex = B[0] - A[0], ey = B[1] - A[1];
  const M = Math.hypot(ex, ey) || 1e-6, wx = ex / M, wy = ey / M, k = Math.max(M / L, najkraca);
  ex = wx * k;
  ey = wy * k;
  return (x, y) => {
    const s = (x - a[0]) * ux + (y - a[1]) * uy, v = -(x - a[0]) * uy + (y - a[1]) * ux;
    X = A[0] + ex * s - wy * v;
    Y = A[1] + ey * s + wx * v;
  };
}
/** Part of the way from one map to another. */
const mix = (a: Preslika, b: Preslika, k: number, x: number, y: number) => {
  if (k <= 0) return a(x, y);
  if (k >= 1) return b(x, y);
  a(x, y);
  const px = X, py = Y;
  b(x, y);
  X = px + (X - px) * k;
  Y = py + (Y - py) * k;
};

interface Karte { dio: Record<DioPrednji, Preslika>; nadPod: Preslika }

/** `s` is -1 for the picture's left side and 1 for the right one, which is the drawing's mirror. */
function karte(z: TijeloPrednje, pogled: Strana, s: -1 | 1, bezStopala: boolean): Karte {
  const r = R[pogled], u = s < 0 ? z.l : z.d;
  // Everything is worked out on the drawing's left side; x of the right side is turned over on the way out.
  const m = (t: Tocka): Tocka => [s < 0 ? t[0] : -t[0], t[1]];
  const STRUK: Tocka = [0, 1.159];
  const donji = kost(r.zdjelica, STRUK, m(z.zdjelica), m(z.struk)), gornji = kost(STRUK, r.vrat, m(z.struk), m(z.vrat));
  const trup: Preslika = (x, y) => mix(donji, gornji, sm(1.05, 1.27, y), x, y);
  const bedro = kost(r.kuk, r.koljeno, m(u.kuk), m(u.koljeno)), golj = kost(r.koljeno, r.glezanj, m(u.koljeno), m(u.glezanj));
  const g = m(u.glezanj);
  // Kneeling, the shins point away from you: the knee is on the floor and the foot behind it isn't seen.
  const skriveno = bezStopala || Math.hypot(u.koljeno[0] - u.glezanj[0], u.koljeno[1] - u.glezanj[1]) < 0.09;
  const stopalo: Preslika = (x, y) => { const q = skriveno ? 0.25 : 1; X = (x - r.glezanj[0]) * (skriveno ? 0.8 : 1) + g[0]; Y = (y - r.glezanj[1]) * q + g[1]; };
  const nad = kost(r.rame, r.lakat, m(u.rame), m(u.lakat)), kapa = kost(r.rame, r.lakat, m(u.rame), m(u.lakat), 0.92);
  const pod = kost(r.lakat, r.saka, m(u.lakat), m(u.saka));
  const v = m(z.vrat), gl = m(z.glava), dx = gl[0] - v[0], dy = gl[1] - v[1], D = Math.hypot(dx, dy) || 1e-6, tx = dx / D, ty = dy / D;
  // The head is as long as it looks from here, but never flat.
  const visina = Math.max(0.55, Math.min(1, D / 0.29));
  const glava: Preslika = (x, y) => { const h = (y - r.vrat[1]) * visina; X = v[0] + tx * h + ty * x; Y = v[1] + ty * h - tx * x; };
  const gore = pogled === 'prednji' ? [1.09, 0.93] : [1.013, 0.824];
  const rame: Preslika = (x, y) => mix(trup, kapa, 0.4 + 0.55 * sm(1.477, 1.361, y), x, y);
  return {
    nadPod: (x, y) => mix(rame, nad, sm(1.383, 1.289, y), x, y),
    dio: {
      trup, glava, pod, nad, rame,
      vrat: (x, y) => mix(trup, glava, sm(1.507, 1.6, y), x, y),
      noga: (x, y) => {
        if (y > 0.32) {
          const k = sm(0.57, 0.44, y);
          if (k > 0) return mix(bedro, golj, k, x, y);
          return mix(trup, bedro, sm(gore[0], gore[1], y), x, y);
        }
        mix(golj, stopalo, sm(0.2, 0.11, y), x, y);
      }
    }
  };
}

const LIKOVI = Object.fromEntries((['prednji', 'straznji'] as const).map((p) => [p, LIK_PREDNJI[p].map(([dio, boja, sredina, l]) => {
  const x = new Float32Array(l.length / 2), y = new Float32Array(l.length / 2);
  for (let i = 0; i < x.length; i++) { x[i] = l[2 * i] / 1000; y[i] = l[2 * i + 1] / 1000; }
  return { dio, boja, sredina, x, y };
})])) as Record<Strana, { dio: DioPrednji; boja: string; sredina: 0 | 1; x: Float32Array; y: Float32Array }[]>;

/** A closed fist (or an open hand) at the end of the forearm. */
function saka({ c, mj, ox, oy }: Platno, u: UdoviPrednji, b: Boje, dlan: boolean) {
  const k = Math.atan2(u.saka[0] - u.lakat[0], u.saka[1] - u.lakat[1]);
  c.save();
  c.translate(ox + u.saka[0] * mj, oy - u.saka[1] * mj);
  c.rotate(k);
  const r = (x: number, y: number, w: number, h: number, q: number, boja: string) => { c.beginPath(); c.roundRect(x * mj, y * mj, w * mj, h * mj, q * mj); c.fillStyle = boja; c.fill(); };
  if (dlan) {
    r(-0.036, -0.15, 0.072, 0.17, 0.03, b.pod);
    for (let i = 0; i < 4; i++) r(-0.03 + i * 0.0155, -0.143 + (i === 0 || i === 3 ? 0.012 : 0), 0.0132, 0.075, 0.0066, b.saka);
    r(-0.03, -0.066, 0.06, 0.066, 0.018, b.saka);
  } else {
    r(-0.047, -0.05, 0.094, 0.078, 0.028, b.pod);
    for (let i = 0; i < 4; i++) r(-0.041 + i * 0.021, -0.045, 0.0185, i === 1 || i === 2 ? 0.066 : 0.06, 0.009, b.saka);
  }
  c.restore();
}

export function crtajPrednji(p: Platno, z: TijeloPrednje, pogled: Strana, boje: Boje, misic: BojaMisica, o: { dlan?: boolean; oprema?: readonly OpremaPrednja[]; rukeIza?: boolean; nogeIza?: boolean; bezStopala?: boolean } = {}) {
  const { c, mj, ox, oy } = p;
  const stalne: Record<string, string> = { pod: boje.pod, '-': boje.misic, glava: boje.glava, kosa: boje.kosa };
  const strane = ([-1, 1] as const).map((s) => ({ s, k: karte(z, pogled, s, !!o.bezStopala) }));
  const crtaj = (dio: DioPrednji, samo?: -1 | 1) => {
    for (const q of LIKOVI[pogled]) {
      if (q.dio !== dio) continue;
      for (const { s, k } of q.sredina ? strane.slice(0, 1) : strane) {
        if (samo && s !== samo) continue;
        const f = dio === 'nad' && q.boja === 'pod' ? k.nadPod : k.dio[dio];
        c.beginPath();
        for (let i = 0; i < q.x.length; i++) {
          f(q.x[i], q.y[i]);
          const x = ox + (s < 0 ? X : -X) * mj, y = oy - Y * mj;
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.closePath();
        c.fillStyle = stalne[q.boja] ?? misic(q.boja);
        c.fill();
      }
    }
  };
  // One whole leg, then the other: where they cross, one is in front.
  const noge = () => { crtaj('noga', -1); crtaj('noga', 1); };
  const krugovi = (t: (u: UdoviPrednji) => Tocka, r: number, boja: string) => {
    for (const u of [z.l, z.d]) { const [x, y] = t(u); c.beginPath(); c.arc(ox + x * mj, oy - y * mj, r * mj, 0, 7); c.fillStyle = boja; c.fill(); }
  };
  const sake = () => { for (const u of [z.l, z.d]) saka(p, u, boje, !!o.dlan); };
  const ruke = () => {
    crtaj('nad');
    krugovi((u) => u.lakat, 0.039, boje.pod);
    krugovi((u) => u.lakat, 0.023, boje.misic);
    crtaj('pod');
    // Arms behind the trunk take their hands along.
    if (o.rukeIza) sake();
  };
  /** Neck: from the shoulders up to the jaw, whatever way the head goes. */
  const vrat = () => {
    const { k } = strane[0], t = k.dio.trup, g = k.dio.glava;
    c.beginPath();
    ([[t, -0.113, 1.475], [t, 0.113, 1.475], [g, 0.061, 1.562], [g, 0.061, 1.63], [g, -0.061, 1.63], [g, -0.061, 1.562]] as const).forEach(([f, x, y], i) => { f(x, y); if (i) c.lineTo(ox + X * mj, oy - Y * mj); else c.moveTo(ox + X * mj, oy - Y * mj); });
    c.closePath();
    c.fillStyle = boje.pod;
    c.fill();
    crtaj('vrat');
  };
  const trup = () => {
    if (pogled === 'prednji') {
      // The front of the hips, between the belly and the thighs.
      const t = strane[0].k.dio.trup;
      c.beginPath();
      [[-0.14, 1.056], [-0.146, 0.97], [-0.13, 0.905], [-0.07, 0.862], [0, 0.85], [0.07, 0.862], [0.13, 0.905], [0.146, 0.97], [0.14, 1.056]].forEach(([x, y], i) => { t(x, y); if (i) c.lineTo(ox + X * mj, oy - Y * mj); else c.moveTo(ox + X * mj, oy - Y * mj); });
      c.closePath();
      c.fillStyle = boje.pod;
      c.fill();
    }
    crtaj('trup');
  };
  const oprema = o.oprema ?? [];
  opremaIzaPrednja(p, z, oprema, boje, pogled);
  if (pogled === 'prednji') {
    if (o.rukeIza) ruke();
    if (o.nogeIza) noge();
    trup();
    vrat();
    if (o.rukeIza) crtaj('rame');
    crtaj('glava');
    if (!o.nogeIza) noge();
    if (!o.rukeIza) { ruke(); crtaj('rame'); }
  } else {
    noge();
    if (o.rukeIza) ruke();
    vrat();
    crtaj('glava');
    trup();
    if (!o.rukeIza) ruke();
    crtaj('rame');
  }
  opremaIspredPrednja(p, z, oprema, boje, pogled);
  if (!o.rukeIza) sake();
}

/** The body of a side pose as it looks from the front or the back: the knees go out over the toes. */
export function sprijeda(t: Tijelo, pogled: Strana, sirina = 0.185): TijeloPrednje {
  const e = ((pogled === 'prednji' ? 17 : -9) * Math.PI) / 180, zn = pogled === 'prednji' ? 1 : -1;
  // Seen a little from above from the front, and a little from below from the back, so the thighs never point straight at you.
  const y = ([x, v]: Tocka) => v * Math.cos(e) - zn * x * Math.sin(e);
  const strana = (s: -1 | 1): UdoviPrednji => {
    const n = s < 0 ? t.noga : t.dalja, r = s < 0 ? t.ruka : t.daljaRuka;
    const napred = Math.max(0, n.koljeno[0] - (n.kuk[0] + n.glezanj[0]) / 2);
    return {
      kuk: [s * 0.113, y(n.kuk)], koljeno: [s * (0.0508 + sirina * 0.55 + napred * 0.45), y(n.koljeno)], glezanj: [s * sirina, y(n.glezanj)],
      rame: [s * 0.193, y(r.rame)], lakat: [s * r.zl, y(r.lakat)], saka: [s * r.zh, y(r.hvat)]
    };
  };
  const gl = (t.t + t.b + t.g) * (Math.PI / 180);
  return { l: strana(-1), d: strana(1), zdjelica: [0, y(t.kuk)], struk: [0, y(t.struk)], vrat: [0, y(t.vrat)], glava: [0, y([t.vrat[0] + Math.sin(gl) * 0.29, t.vrat[1] + Math.cos(gl) * 0.29])] };
}
