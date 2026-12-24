import type { Boje, Platno } from './bok';
import type { Strana, TijeloPrednje, UdoviPrednji } from './prednji';
import type { Rucka, Tocka } from './tipovi';

/** What is used in an exercise seen from the front. */
export type OpremaPrednja =
  /** A bar across both hands, or at a height on the body (`na` from the base of the neck). */
  | { v: 'sipka'; na?: number; r?: number; iza?: boolean }
  /** A dumbbell in each hand: its handle across (`x`), up and down (`y`), or pointing at you (`o`). */
  | { v: 'bucica'; os: 'x' | 'y' | 'o' | 'podlaktica'; ruka?: 'l' | 'd' }
  | { v: 'girja'; ruka?: 'l' | 'd'; gore?: boolean }
  /** One weight held in both hands. */
  | { v: 'uObje'; sto: 'bucica' | 'girja' | 'ploca' | 'medicinka' }
  | { v: 'ploca'; ruka?: 'l' | 'd' }
  | { v: 'traka'; od: Tocka; na: 'l' | 'd' }
  /** A band between both hands, both knees or both ankles. */
  | { v: 'trakaIzmedu'; sto: 'saka' | 'koljeno' | 'glezanj' }
  /** Seen from above: the pad under the back. */
  | { v: 'klupaOdozgo' }
  | { v: 'klupa'; x: number; w: number; y: number }
  | { v: 'kutija'; x: number; w: number; h: number }
  | { v: 'precka'; y: number }
  | { v: 'okvir'; w: number }
  | { v: 'stup'; x: number }
  /** A cable station to the side: a pulley at (x, y), its cable to one hand (or that ankle) or to both hands. `iza`: behind the body, seen from the front. */
  | { v: 'stanica'; x: number; y: number; na: 'l' | 'd' | 'obje'; rucka: Rucka; noga?: boolean; iza?: boolean }
  /** Straps from one point up high to both hands or both feet. */
  | { v: 'trx'; od: Tocka; na: 'ruke' | 'stopala' };

const crta = ({ c, mj, ox, oy }: Platno, a: Tocka, b: Tocka, d: number, boja: string) => {
  c.beginPath();
  c.moveTo(ox + a[0] * mj, oy - a[1] * mj);
  c.lineTo(ox + b[0] * mj, oy - b[1] * mj);
  c.lineWidth = d * mj;
  c.lineCap = 'round';
  c.strokeStyle = boja;
  c.stroke();
};
const ploca = ({ c, mj, ox, oy }: Platno, [x, y]: Tocka, w: number, h: number, r: number, boja: string, k = 0) => {
  c.save();
  c.translate(ox + x * mj, oy - y * mj);
  c.rotate(k);
  c.beginPath();
  c.roundRect((-w / 2) * mj, (-h / 2) * mj, w * mj, h * mj, r * mj);
  c.fillStyle = boja;
  c.fill();
  c.restore();
};
const krug = ({ c, mj, ox, oy }: Platno, [x, y]: Tocka, r: number, boja: string, rub?: string) => {
  c.beginPath();
  c.arc(ox + x * mj, oy - y * mj, r * mj, 0, 7);
  c.fillStyle = boja;
  c.fill();
  if (!rub) return;
  c.beginPath();
  c.arc(ox + x * mj, oy - y * mj, r * 0.66 * mj, 0, 7);
  c.lineWidth = 0.008 * mj;
  c.strokeStyle = rub;
  c.stroke();
};
/** The middle of the closed hand: a little past the wrist. */
const hvat = (u: UdoviPrednji): Tocka => {
  const dx = u.saka[0] - u.lakat[0], dy = u.saka[1] - u.lakat[1], L = Math.hypot(dx, dy) || 1;
  return [u.saka[0] + (dx / L) * 0.012, u.saka[1] + (dy / L) * 0.012];
};

function bucica(p: Platno, m: Tocka, k: number | null, b: Boje) {
  if (k === null) return krug(p, m, 0.082, b.tamno, b.sredina);
  const u: Tocka = [Math.cos(k), Math.sin(k)], na = (s: number): Tocka => [m[0] + u[0] * s, m[1] + u[1] * s];
  crta(p, na(-0.1), na(0.1), 0.026, b.metal);
  for (const s of [-1, 1]) {
    ploca(p, na(s * 0.1), 0.05, 0.15, 0.012, b.tamno, -k);
    ploca(p, na(s * 0.134), 0.026, 0.118, 0.008, b.sredina, -k);
  }
}
function girja(p: Platno, m: Tocka, b: Boje, gore = false) {
  const s = gore ? -0.6 : 1, r = 0.095, d: Tocka = [m[0] + (gore ? (m[0] < 0 ? -0.1 : 0.1) : 0), m[1] - s * (gore ? 0.06 : r + 0.055)];
  if (!gore) for (const q of [-1, 1]) crta(p, [m[0] + q * 0.045, m[1]], [d[0] + q * 0.06, d[1] + 0.05], 0.026, b.sredina);
  krug(p, d, r, b.tamno, b.sredina);
}
function sipka(p: Platno, y: number, b: Boje, r = 0.225, x = 0, k = 0) {
  const u: Tocka = [Math.cos(k), Math.sin(k)], na = (s: number): Tocka => [x + u[0] * s, y + u[1] * s];
  crta(p, na(-0.72), na(0.72), 0.02, b.metal);
  for (const s of [-1, 1]) {
    ploca(p, na(s * 0.6), 0.044, r * 2, 0.013, b.tamno, -k);
    ploca(p, na(s * 0.644), 0.034, r * 1.52, 0.012, b.sredina, -k);
    ploca(p, na(s * 0.563), 0.017, 0.058, 0.006, b.metal, -k);
  }
}
const sredina = (z: TijeloPrednje): Tocka => { const a = hvat(z.l), c = hvat(z.d); return [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2]; };
const nagib = (z: TijeloPrednje) => Math.atan2(hvat(z.d)[1] - hvat(z.l)[1], hvat(z.d)[0] - hvat(z.l)[0]);

type Stanica = Extract<OpremaPrednja, { v: 'stanica' }>;
function stanica(p: Platno, o: Stanica, b: Boje) {
  const s = o.x < 0 ? -1 : 1, x = o.x + s * 0.07;
  crta(p, [x - s * 0.1, 0.03], [x + s * 0.26, 0.03], 0.028, b.metal);
  crta(p, [x + s * 0.14, 0.03], [x + s * 0.14, 2.06], 0.012, b.metal);
  ploca(p, [x + s * 0.14, 0.4], 0.16, 0.66, 0.012, b.jastuk);
  for (let i = 1; i < 7; i++) crta(p, [x + s * 0.075, 0.07 + i * 0.094], [x + s * 0.205, 0.07 + i * 0.094], 0.008, b.metal);
  crta(p, [x, 0.03], [x, 2.06], 0.045, b.metal);
  crta(p, [x, 2.06], [x + s * 0.2, 2.06], 0.045, b.metal);
  ploca(p, [x, o.y], 0.08, 0.13, 0.015, b.sredina);
  krug(p, [o.x, o.y], 0.045, b.tamno);
  krug(p, [o.x, o.y], 0.018, b.metal);
}
function doRuke(p: Platno, od: Tocka, m: Tocka, rucka: Rucka, b: Boje, debljina = 0.011) {
  const dx = m[0] - od[0], dy = m[1] - od[1], L = Math.hypot(dx, dy) || 1, u: Tocka = [dx / L, dy / L];
  const na = (d: number, n = 0): Tocka => [m[0] + u[0] * d - u[1] * n, m[1] + u[1] * d + u[0] * n];
  const spoj = na(-Math.min(0.11, L * 0.5));
  crta(p, od, spoj, debljina, b.metal);
  if (rucka === 'uze' || rucka === 'sipka') crta(p, spoj, na(rucka === 'uze' ? 0.05 : 0), 0.022, b.sredina);
  else {
    for (const k of [-0.05, 0.05]) crta(p, spoj, na(0, k), 0.009, b.sredina);
    crta(p, na(0, -0.05), na(0, 0.05), rucka === 'manzeta' ? 0.045 : 0.026, b.tamno);
  }
  krug(p, spoj, 0.013, b.tamno);
}
const kabel = (p: Platno, z: TijeloPrednje, o: Stanica, b: Boje) => doRuke(p, [o.x, o.y], o.na === 'obje' ? sredina(z) : o.noga ? z[o.na].glezanj : hvat(z[o.na]), o.rucka, b);

function drzi(p: Platno, z: TijeloPrednje, o: OpremaPrednja, b: Boje) {
  const strane = 'ruka' in o && o.ruka ? [z[o.ruka]] : [z.l, z.d];
  if (o.v === 'sipka') {
    const m = o.na === undefined ? sredina(z) : ([z.vrat[0], z.vrat[1] + o.na] as Tocka);
    sipka(p, m[1], b, o.r, m[0], o.na === undefined ? nagib(z) : 0);
  } else if (o.v === 'bucica') for (const u of strane) bucica(p, hvat(u), o.os === 'o' ? null : o.os === 'x' ? 0 : o.os === 'y' ? Math.PI / 2 : Math.atan2(u.saka[1] - u.lakat[1], u.saka[0] - u.lakat[0]) + Math.PI / 2, b);
  else if (o.v === 'girja') for (const u of strane) girja(p, hvat(u), b, o.gore);
  else if (o.v === 'ploca') for (const u of strane) krug(p, hvat(u), 0.12, b.tamno, b.sredina);
  else if (o.v === 'uObje') {
    const m = sredina(z);
    if (o.sto === 'bucica') bucica(p, m, Math.PI / 2, b);
    else if (o.sto === 'girja') girja(p, m, b);
    else krug(p, m, o.sto === 'ploca' ? 0.14 : 0.13, b.tamno, b.sredina);
  } else if (o.v === 'traka') crta(p, o.od, hvat(z[o.na]), 0.016, b.metal);
  else if (o.v === 'trakaIzmedu') {
    // The loose ends hang from the hands, so the band is seen from behind too.
    if (o.sto === 'saka') for (const u of [z.l, z.d]) crta(p, hvat(u), [hvat(u)[0], hvat(u)[1] - 0.15], 0.02, b.metal);
    crta(p, o.sto === 'saka' ? hvat(z.l) : z.l[o.sto], o.sto === 'saka' ? hvat(z.d) : z.d[o.sto], 0.02, b.metal);
  }
}

/** A band between the legs is seen from both sides; one between the hands is in front of the body. */
const uzNoge = (o: OpremaPrednja) => o.v === 'trakaIzmedu' && o.sto !== 'saka';

/** Behind the body: benches and boxes, and what is held when seen from the side the weight isn't on. */
export function opremaIzaPrednja(p: Platno, z: TijeloPrednje, oprema: readonly OpremaPrednja[], b: Boje, pogled: Strana) {
  for (const o of oprema) {
    if (o.v === 'klupaOdozgo') {
      const k = Math.atan2(z.vrat[0] - z.zdjelica[0], z.vrat[1] - z.zdjelica[1]);
      ploca(p, [(z.vrat[0] + z.zdjelica[0]) / 2, (z.vrat[1] + z.zdjelica[1]) / 2 + 0.1], 0.3, 1.12, 0.05, b.jastuk, k);
    } else if (o.v === 'klupa') {
      for (const q of [-1, 1]) crta(p, [o.x + q * o.w * 0.36, o.y - 0.05], [o.x + q * o.w * 0.36, 0.02], 0.03, b.metal);
      ploca(p, [o.x, o.y - 0.035], o.w, 0.07, 0.028, b.sredina);
    } else if (o.v === 'kutija') {
      ploca(p, [o.x, o.h / 2], o.w, o.h, 0.02, b.jastuk);
      ploca(p, [o.x, o.h - 0.016], o.w, 0.032, 0.012, b.sredina);
    } else if (o.v === 'stanica') {
      stanica(p, o, b);
      if (!!o.iza === (pogled === 'prednji')) kabel(p, z, o, b);
    } else if (o.v === 'trx') {
      crta(p, [o.od[0] - 0.09, o.od[1] + 0.015], [o.od[0] + 0.09, o.od[1] + 0.015], 0.03, b.metal);
      for (const u of [z.l, z.d]) doRuke(p, o.od, o.na === 'ruke' ? hvat(u) : u.glezanj, o.na === 'ruke' ? 'rucka' : 'manzeta', b, 0.016);
    } else if (o.v === 'precka') crta(p, [-0.7, o.y], [0.7, o.y], 0.026, b.metal);
    else if (o.v === 'stup') crta(p, [o.x, 0.02], [o.x, 1.9], 0.034, b.metal);
    else if (o.v === 'okvir') {
      for (const q of [-1, 1]) crta(p, [q * o.w, 0.02], [q * o.w, 2.02], 0.05, b.jastuk);
      crta(p, [-o.w, 2.02], [o.w, 2.02], 0.05, b.jastuk);
    } else if ((pogled === 'straznji' && o.v !== 'sipka' && !uzNoge(o)) || (o.v === 'sipka' && !!o.iza === (pogled === 'prednji'))) drzi(p, z, o, b);
  }
}
export function opremaIspredPrednja(p: Platno, z: TijeloPrednje, oprema: readonly OpremaPrednja[], b: Boje, pogled: Strana) {
  for (const o of oprema) {
    if (o.v === 'klupaOdozgo' || o.v === 'klupa' || o.v === 'kutija' || o.v === 'precka' || o.v === 'okvir' || o.v === 'stup' || o.v === 'trx') continue;
    if (o.v === 'stanica') { if (!!o.iza !== (pogled === 'prednji')) kabel(p, z, o, b); continue; }
    if (o.v === 'sipka' ? !!o.iza !== (pogled === 'prednji') : uzNoge(o) || pogled === 'prednji') drzi(p, z, o, b);
  }
}
