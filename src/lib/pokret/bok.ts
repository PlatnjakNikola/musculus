import { LIK_BOK, type KomadBok, type SlojBok } from '../../data/likBok';
import type { Oprema, Tocka } from './tipovi';
import { BEDRO, GOLJENICA, NADLAKTICA, okreni, sm, type Noga, type Ruka, type Tijelo } from './zglobovi';
import { krajSipki, opremaIspred, opremaIza } from './oprema';

/** Colours of the figure; muscles that don't work share one. */
export interface Boje {
  pod: string; dalje: string; misic: string; glava: string; kosa: string; saka: string;
  glavni: string; pomocni: string;
  metal: string; tamno: string; sredina: string; jastuk: string; tlo: string;
}
export type BojaMisica = (misic: string) => string;

interface Komad { sloj: SlojBok; dio: string; lanac: KomadBok[2]; linije: { x: Float32Array; y: Float32Array; w: Float32Array }[] }

/** How far each point follows the lower bone at every joint it is near; fixed for good, so it is worked out once. */
function tezine(lanac: KomadBok[2], x: number, y: number): [number, number, number] {
  if (lanac === 'trup') return [sm(0.03, 0.37, y), 0, 0];
  if (lanac === 'glava') return [1, sm(-0.035, 0.075, y - 0.585), 0];
  if (lanac === 'ruka') return [sm(NADLAKTICA - 0.07, NADLAKTICA + 0.07, -y), 0, 0];
  if (lanac === 'noga') {
    // At the hip the front folds in the crease and the back stretches round the seat.
    const m = sm(-0.035, 0.035, x);
    return [sm(-0.12 + 0.015 * m, 0.165 - 0.15 * m, -y), sm(-0.095, 0.095, -y - BEDRO), sm(-0.06, 0.035, -y - BEDRO - GOLJENICA)];
  }
  return [0, 0, 0];
}

const KOMADI: Komad[] = LIK_BOK.map(([sloj, dio, lanac, linije]) => ({
  sloj, dio, lanac,
  linije: linije.map((l) => {
    const n = l.length / 2;
    const x = new Float32Array(n), y = new Float32Array(n), w = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      x[i] = l[2 * i] / 1000;
      y[i] = l[2 * i + 1] / 1000;
      w.set(tezine(lanac, x[i], y[i]), 3 * i);
    }
    return { x, y, w };
  })
}));

const RAD = Math.PI / 180;
const SAVIJANJE = 0.2;
let X = 0, Y = 0;
/** Turns (x, y) clockwise by k and puts it at (ox, oy). */
const stavi = (x: number, y: number, k: number, ox: number, oy: number) => {
  const c = Math.cos(k * RAD), s = Math.sin(k * RAD);
  X = ox + x * c + y * s;
  Y = oy - x * s + y * c;
};

type Savij = (x: number, y: number, a: number, b: number, c: number) => void;

const trup = (z: Tijelo): Savij => {
  const o = okreni([0, SAVIJANJE], z.t);
  return (x, y, a) => stavi(x, y - SAVIJANJE, z.t + z.b * a, z.kuk[0] + o[0], z.kuk[1] + o[1]);
};
const glava = (z: Tijelo): Savij => (x, y, _a, b) => stavi(x + 0.005, y - 0.585, z.t + z.b + z.g * b, z.vrat[0], z.vrat[1]);
/** The hip and the seat turn from the pelvis to the thigh, the knee from the thigh to the shin, the ankle to the foot. */
const noga = (z: Tijelo, n: Noga): Savij => {
  const k1 = -n.k1, k2 = -n.k2, k3 = -n.k3, m = n.m, mg = n.mg;
  // Only the bones look shorter, not the seat above the hip or the foot below the ankle.
  return (x, y, a, b, c) => {
    if (-y > BEDRO + GOLJENICA / 2) stavi(x, y > -BEDRO - GOLJENICA ? (y + BEDRO + GOLJENICA) * mg : y + BEDRO + GOLJENICA, k2 + (k3 - k2) * c, n.glezanj[0], n.glezanj[1]);
    else if (-y > BEDRO / 2) stavi(x, (y + BEDRO) * (y > -BEDRO ? m : mg), k1 + (k2 - k1) * b, n.koljeno[0], n.koljeno[1]);
    else stavi(x, y < 0 ? y * m : y, z.t + (k1 - z.t) * a, n.kuk[0], n.kuk[1]);
  };
};
const ruka = (r: Ruka): Savij => {
  const k1 = -r.k1, k2 = -r.k2;
  return (x, y, a) => {
    // An arm that points towards you looks shorter: only its length shrinks.
    const s = -y;
    if (s < NADLAKTICA / 2) stavi(x, -(s > 0 ? s * r.s1 : s), k1, r.rame[0], r.rame[1]);
    else {
      const d = s - NADLAKTICA;
      stavi(x, -(d < 0 ? d * r.s1 : d * r.s2), k1 + (k2 - k1) * a, r.lakat[0], r.lakat[1]);
    }
  };
};
const saka = (r: Ruka): Savij => (x, y) => stavi(x, y, -r.k3, r.zapesce[0], r.zapesce[1]);

export interface Platno {
  c: CanvasRenderingContext2D;
  /** Pixels per metre, and where x = 0, y = 0 (the floor) is. */
  mj: number; ox: number; oy: number;
}

function crtajSloj(p: Platno, sloj: SlojBok, f: (lanac: KomadBok[2]) => Savij, boja: (dio: string) => string, dx = 0, dy = 0) {
  const { c, mj, ox, oy } = p;
  for (const k of KOMADI) {
    if (k.sloj !== sloj) continue;
    const s = f(k.lanac);
    c.beginPath();
    for (const { x, y, w } of k.linije) {
      for (let i = 0; i < x.length; i++) {
        s(x[i], y[i], w[3 * i], w[3 * i + 1], w[3 * i + 2]);
        if (i) c.lineTo(ox + (X + dx) * mj, oy - (Y + dy) * mj);
        else c.moveTo(ox + (X + dx) * mj, oy - (Y + dy) * mj);
      }
      c.closePath();
    }
    c.fillStyle = boja(k.dio);
    c.fill();
  }
}

/** Far limbs show a little in front of the near ones when standing, and a little above them when lying. */
export const pomakDaljih = (t: number): Tocka => {
  const s = Math.abs(Math.sin(t * RAD));
  return [0.048 * (1 - s), 0.01 + 0.03 * s];
};

export function crtajBok(p: Platno, z: Tijelo, oprema: readonly Oprema[], boje: Boje, misic: BojaMisica, daleko: Tocka) {
  const stalne: Record<string, string> = { pod: boje.pod, dalje: boje.dalje, '-': boje.misic, glava: boje.glava, kosa: boje.kosa, saka: boje.saka };
  const boja = (d: string) => stalne[d] ?? misic(d);
  const t = trup(z), g = glava(z);
  const tijelo = (l: KomadBok[2]) => (l === 'glava' ? g : t);
  opremaIza(p, z, oprema, boje, daleko);
  const n2 = noga(z, z.dalja), r2 = ruka(z.daljaRuka), s2 = saka(z.daljaRuka);
  crtajSloj(p, 'dalja_noga', () => n2, boja, daleko[0], daleko[1]);
  crtajSloj(p, 'dalja_ruka', () => r2, boja, daleko[0] * 0.6, daleko[1]);
  crtajSloj(p, z.daljaRuka.dlan ? 'dlan' : 'saka', () => s2, () => boje.dalje, daleko[0] * 0.6, daleko[1]);
  crtajSloj(p, 'trup', tijelo, boja);
  crtajSloj(p, 'vrat', tijelo, boja);
  const n1 = noga(z, z.noga), r1 = ruka(z.ruka), s1 = saka(z.ruka);
  crtajSloj(p, 'noga', (l) => (l === 'trup' ? t : n1), boja);
  crtajSloj(p, 'ruka', () => r1, boja);
  opremaIspred(p, z, oprema, boje);
  crtajSloj(p, z.ruka.dlan ? 'dlan' : 'saka', () => s1, boja);
  krajSipki(p, z, oprema, boje);
}

/** Every point of the drawing in this pose (for measuring how much room the picture takes, and for tests). */
export function tockeBok(z: Tijelo): Tocka[] {
  const o: Tocka[] = [];
  const t = trup(z), g = glava(z);
  const po: [SlojBok, (l: KomadBok[2]) => Savij][] = [
    ['trup', () => t], ['vrat', (l) => (l === 'glava' ? g : t)], ['noga', (l) => (l === 'trup' ? t : noga(z, z.noga))], ['dalja_noga', () => noga(z, z.dalja)],
    ['ruka', () => ruka(z.ruka)], ['dalja_ruka', () => ruka(z.daljaRuka)], [z.ruka.dlan ? 'dlan' : 'saka', () => saka(z.ruka)], [z.daljaRuka.dlan ? 'dlan' : 'saka', () => saka(z.daljaRuka)]
  ];
  for (const [sloj, f] of po) for (const k of KOMADI) if (k.sloj === sloj) {
    const s = f(k.lanac);
    for (const { x, y, w } of k.linije) for (let i = 0; i < x.length; i++) {
      s(x[i], y[i], w[3 * i], w[3 * i + 1], w[3 * i + 2]);
      o.push([X, Y]);
    }
  }
  return o;
}
