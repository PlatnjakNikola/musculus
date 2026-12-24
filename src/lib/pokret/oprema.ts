import type { Boje, Platno } from './bok';
import type { Oprema, Rucka, Tocka } from './tipovi';
import { naTrupu as naTijelu, okreni, sm, smjer, type Ruka, type Tijelo } from './zglobovi';

const TAU = Math.PI * 2;

function krug({ c, mj, ox, oy }: Platno, [x, y]: Tocka, r: number, boja: string) {
  c.beginPath();
  c.arc(ox + x * mj, oy - y * mj, r * mj, 0, TAU);
  c.fillStyle = boja;
  c.fill();
}
function prsten({ c, mj, ox, oy }: Platno, [x, y]: Tocka, r: number, d: number, boja: string) {
  c.beginPath();
  c.arc(ox + x * mj, oy - y * mj, r * mj, 0, TAU);
  c.lineWidth = d * mj;
  c.strokeStyle = boja;
  c.stroke();
}
function crta({ c, mj, ox, oy }: Platno, a: Tocka, b: Tocka, d: number, boja: string, oblo = true) {
  c.beginPath();
  c.moveTo(ox + a[0] * mj, oy - a[1] * mj);
  c.lineTo(ox + b[0] * mj, oy - b[1] * mj);
  c.lineWidth = d * mj;
  c.lineCap = oblo ? 'round' : 'butt';
  c.strokeStyle = boja;
  c.stroke();
}
/** A box w by h round a point, turned clockwise by k degrees. */
function kutija({ c, mj, ox, oy }: Platno, [x, y]: Tocka, w: number, h: number, r: number, boja: string, k = 0) {
  c.save();
  c.translate(ox + x * mj, oy - y * mj);
  c.rotate((k * Math.PI) / 180);
  c.beginPath();
  c.roundRect((-w / 2) * mj, (-h / 2) * mj, w * mj, h * mj, r * mj);
  c.fillStyle = boja;
  c.fill();
  c.restore();
}

const plus = (a: Tocka, b: Tocka, k = 1): Tocka => [a[0] + b[0] * k, a[1] + b[1] * k];
const naTrupu = (z: Tijelo, m: Tocka): Tocka => naTijelu(z.kuk, z.t, z.b, m);

/** Where the middle of a bar is. */
export const mjestoSipke = (z: Tijelo, o: Extract<Oprema, { v: 'sipka' }>): Tocka => (o.trup ? naTrupu(z, o.trup) : o.na ? plus(z.noga.glezanj, okreni([0.05, -0.155], -z.noga.k3)) : z.ruka.hvat);

function sipka(p: Platno, m: Tocka, r: number, b: Boje) {
  krug(p, m, r, b.tamno);
  if (r > 0.1) {
    prsten(p, m, r * 0.79, 0.0095, b.sredina);
    krug(p, m, r * 0.33, b.sredina);
  }
}
function bucica(p: Platno, r: Ruka, m: Tocka, uz: boolean, v: number, b: Boje, kut?: number | 'ruka') {
  if (!uz) {
    krug(p, m, v, b.tamno);
    prsten(p, m, v * 0.72, 0.006, b.sredina);
    return;
  }
  // The handle lies across the palm: at a right angle to the forearm.
  const k = kut === 'ruka' ? 90 - r.k3 : kut ?? -r.k3;
  const [ux, uy] = okreni([1, 0], k);
  crta(p, plus(m, [ux, uy], -0.09), plus(m, [ux, uy], 0.09), 0.026, b.metal);
  for (const s of [-1, 1]) {
    kutija(p, plus(m, [ux, uy], s * 0.098), 0.05, v * 1.9, 0.012, b.tamno, k);
    kutija(p, plus(m, [ux, uy], s * 0.132), 0.026, v * 1.5, 0.008, b.sredina, k);
  }
}
function sipkaUz(p: Platno, z: Tijelo, r: number, b: Boje) {
  const a = z.daljaRuka.hvat, c = z.ruka.hvat, m: Tocka = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], k = (-Math.atan2(c[1] - a[1], c[0] - a[0]) * 180) / Math.PI, u: Tocka = okreni([1, 0], k);
  crta(p, plus(m, u, -0.62), plus(m, u, 0.62), 0.024, b.metal);
  for (const s of [-1, 1]) {
    kutija(p, plus(m, u, s * 0.5), 0.045, r * 2, 0.012, b.tamno, k);
    kutija(p, plus(m, u, s * 0.545), 0.034, r * 1.52, 0.012, b.sredina, k);
  }
}
function girja(p: Platno, r: Ruka, m: Tocka, v: number, b: Boje, kut?: number | 'ruka' | 'polica') {
  const d = smjer(kut === 'ruka' ? r.k2 : kut === 'polica' ? r.k2 - 218 * sm(60, 165, r.k2) : kut ?? 0);
  const sredina = plus(m, d, v + 0.055);
  const [n0, n1] = [-d[1], d[0]];
  const { c, mj, ox, oy } = p;
  c.beginPath();
  c.moveTo(ox + (sredina[0] + n0 * v * 0.62) * mj, oy - (sredina[1] + n1 * v * 0.62) * mj);
  c.lineTo(ox + (m[0] + n0 * 0.045) * mj, oy - (m[1] + n1 * 0.045) * mj);
  c.lineTo(ox + (m[0] - n0 * 0.045) * mj, oy - (m[1] - n1 * 0.045) * mj);
  c.lineTo(ox + (sredina[0] - n0 * v * 0.62) * mj, oy - (sredina[1] - n1 * v * 0.62) * mj);
  c.lineWidth = 0.026 * mj;
  c.lineJoin = 'round';
  c.strokeStyle = b.sredina;
  c.stroke();
  krug(p, sredina, v, b.tamno);
  prsten(p, sredina, v * 0.55, 0.007, b.sredina);
}

const lopta = (z: Tijelo, o: Extract<Oprema, { v: 'lopta' }>): Tocka => [o.x + (o.na === 'stopalo' ? z.noga.glezanj[0] : o.na === 'ruka' ? z.ruka.lakat[0] : 0), o.y ?? o.r ?? 0.3];
const uzStopalo = (z: Tijelo): Tocka => plus(z.noga.glezanj, okreni([0.1, -0.04], -z.noga.k3));

type Kabel = Extract<Oprema, { v: 'kabel' }>;
/** The post stands on the far side of the pulley, away from the body. */
const stupKabela = (o: Kabel): { x: number; s: 1 | -1 } => { const s = o.od[0] < 0 ? -1 : 1; return { x: o.stup ?? o.od[0] + s * 0.07, s }; };
function stanica(p: Platno, o: Kabel, b: Boje) {
  const { x, s } = stupKabela(o), [px, py] = o.od;
  crta(p, [x - s * 0.1, 0.014], [x + s * 0.3, 0.014], 0.028, b.metal);
  crta(p, [x + s * 0.15, 0.03], [x + s * 0.15, 2.06], 0.012, b.metal, false);
  kutija(p, [x + s * 0.15, 0.4], 0.17, 0.66, 0.012, b.jastuk);
  for (let i = 1; i < 7; i++) crta(p, [x + s * 0.075, 0.07 + i * 0.094], [x + s * 0.225, 0.07 + i * 0.094], 0.008, b.metal, false);
  crta(p, [x, 0.02], [x, 2.06], 0.045, b.metal, false);
  crta(p, [x, 2.06], [x + s * 0.24, 2.06], 0.045, b.metal);
  if (Math.abs(px - x) > 0.1) crta(p, [x, py + 0.05], [px, py + 0.05], 0.04, b.metal);
  else kutija(p, [x, py], 0.08, 0.13, 0.015, b.sredina);
  krug(p, o.od, 0.045, b.tamno);
  krug(p, o.od, 0.018, b.metal);
}
/** From the pulley or the anchor to what is held at `m`. */
function doRuke(p: Platno, od: Tocka, m: Tocka, rucka: Rucka, b: Boje, debljina = 0.011) {
  const dx = m[0] - od[0], dy = m[1] - od[1], L = Math.hypot(dx, dy) || 1, u: Tocka = [dx / L, dy / L], n: Tocka = [-u[1], u[0]];
  const spoj = plus(m, u, -Math.min(0.11, L * 0.5));
  crta(p, od, spoj, debljina, b.metal);
  if (rucka === 'sipka') crta(p, spoj, m, 0.011, b.sredina);
  else if (rucka === 'uze') {
    crta(p, spoj, plus(m, u, 0.045), 0.024, b.sredina);
    krug(p, plus(m, u, 0.06), 0.022, b.tamno);
  } else {
    const sir = rucka === 'v' ? 0.035 : 0.05;
    for (const k of [-1, 1]) crta(p, spoj, plus(m, n, k * sir), 0.009, b.sredina);
    crta(p, plus(m, n, -sir), plus(m, n, sir), rucka === 'manzeta' ? 0.045 : 0.026, b.tamno);
  }
  krug(p, spoj, 0.013, b.tamno);
}
/** What a band is held by: `prsti` is the top of the foot, behind the toes. */
const naTraci = (z: Tijelo, o: Extract<Oprema, { v: 'traka' }>): Tocka =>
  o.na === 'ruka' ? z.ruka.hvat : o.na === 'kuk' ? naTrupu(z, [0.09, 0]) : o.na === 'koljeno' ? z.noga.koljeno : o.na === 'prsti' ? plus(z.noga.glezanj, okreni([0.12, -0.06], -z.noga.k3)) : z.noga.glezanj;
/** Where the foot rests in a strap. */
const uTraci = (n: Tijelo['noga']): Tocka => plus(n.glezanj, okreni([0.05, -0.05], -n.k3));

/** Everything behind the body: benches, walls, plates, and what the far hand holds. */
export function opremaIza(p: Platno, z: Tijelo, oprema: readonly Oprema[], b: Boje, daleko: Tocka) {
  const dalja = plus(z.daljaRuka.hvat, [daleko[0] * 0.6, daleko[1]]);
  for (const o of oprema) {
    if (o.v === 'smith') {
      crta(p, [o.x - 0.26, 0.014], [o.x + 0.26, 0.014], 0.028, b.metal);
      crta(p, [o.x, 0.02], [o.x, 2.08], 0.034, b.jastuk, false);
      crta(p, [o.x, 0.02], [o.x, 2.08], 0.012, b.metal, false);
      crta(p, [o.x - 0.08, 2.09], [o.x + 0.08, 2.09], 0.03, b.metal);
    } else if (o.v === 'kabel') {
      stanica(p, o, b);
      if (o.iza) doRuke(p, o.od, o.na ? z.noga.glezanj : z.ruka.hvat, o.rucka, b);
    } else if (o.v === 'trx') {
      crta(p, [o.od[0] - 0.09, o.od[1] + 0.015], [o.od[0] + 0.09, o.od[1] + 0.015], 0.03, b.metal);
      const m = o.na === 'ruka' ? dalja : plus(uTraci(z.dalja), o.na === 'dalje' ? [0, 0] : daleko);
      doRuke(p, o.od, m, o.na === 'ruka' ? 'rucka' : 'manzeta', { ...b, tamno: b.sredina, sredina: b.metal }, 0.016);
    } else if (o.v === 'sipkaUz') sipkaUz(p, z, o.r ?? 0.2, b);
    else if (o.v === 'stup') {
      crta(p, [o.x - 0.09, 0.014], [o.x + 0.09, 0.014], 0.028, b.metal);
      crta(p, [o.x, 0.02], [o.x, 1.72], 0.04, b.metal);
    } else if (o.v === 'zid') kutija(p, [o.x + 0.03, 0.98], 0.06, 1.96, 0.01, b.jastuk);
    else if (o.v === 'kutija') {
      kutija(p, [o.x, o.h / 2], o.w, o.h, 0.02, b.jastuk);
      kutija(p, [o.x, o.h - 0.016], o.w, 0.032, 0.012, b.sredina);
    } else if (o.v === 'klupa') {
      const [x0, y0] = o.od, [x1, y1] = o.do;
      const k = (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, w = Math.hypot(x1 - x0, y1 - y0), d = 0.07;
      for (const q of o.noge === false ? [] : o.noge === 'stup' ? [0.45] : [0.14, 0.86]) {
        const x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q;
        crta(p, [x, y - d / 2], [x, 0.02], 0.03, b.metal, false);
        crta(p, [x - 0.07, 0.014], [x + 0.07, 0.014], 0.028, b.metal);
      }
      kutija(p, [(x0 + x1) / 2, (y0 + y1) / 2], w, d, 0.028, b.sredina, k);
    } else if (o.v === 'lopta') {
      const r = o.r ?? 0.3, m = lopta(z, o);
      krug(p, m, r, b.jastuk);
      prsten(p, m, r - 0.012, 0.012, b.metal);
    } else if (o.v === 'valjak') {
      krug(p, [o.x, o.y], o.r, b.sredina);
      krug(p, [o.x, o.y], o.r * 0.45, b.tamno);
    } else if (o.v === 'precka') {
      if (o.uz) {
        for (const s of [-1, 1]) crta(p, [o.x + (s * o.uz) / 2, o.y], [o.x + (s * o.uz) / 2, 0.01], 0.03, b.metal, false);
        crta(p, [o.x - o.uz / 2 - 0.03, o.y], [o.x + o.uz / 2 + 0.03, o.y], 0.036, b.sredina);
      } else {
        crta(p, [o.x, o.y], [o.x, o.y + 0.16], 0.022, b.metal, false);
        crta(p, [o.x - 0.13, o.y + 0.16], [o.x + 0.13, o.y + 0.16], 0.026, b.metal);
      }
    } else if (o.v === 'sipka') sipka(p, mjestoSipke(z, o), o.r ?? 0.225, b);
    else if (o.v === 'ploca' && !o.bok) sipka(p, o.trup ? naTrupu(z, o.trup) : z.ruka.hvat, o.r ?? 0.16, b);
    else if (o.v === 'medicinka') { krug(p, z.ruka.hvat, o.r ?? 0.13, b.tamno); prsten(p, z.ruka.hvat, (o.r ?? 0.13) * 0.6, 0.008, b.sredina); }
    else if (o.v === 'kotac') { krug(p, z.ruka.hvat, o.r ?? 0.095, b.tamno); prsten(p, z.ruka.hvat, (o.r ?? 0.095) * 0.66, 0.008, b.sredina); }
    else if (o.v === 'landmine') {
      const [x, y] = z.ruka.hvat, L = Math.hypot(x - o.od[0], y - o.od[1]) || 1, u: Tocka = [(x - o.od[0]) / L, (y - o.od[1]) / L], r = o.r ?? 0.16;
      crta(p, o.od, plus(z.ruka.hvat, u, r ? 0.2 : 0), 0.024, b.metal);
      krug(p, o.od, 0.03, b.tamno);
      if (r) kutija(p, plus(z.ruka.hvat, u, 0.16), 0.05, r * 2, 0.012, b.tamno, (-Math.atan2(u[1], u[0]) * 180) / Math.PI);
    } else if (o.v === 'traka' && (o.na === 'kuk' || o.iza)) crta(p, o.od, naTraci(z, o), 0.016, o.na === 'kuk' ? b.glavni : b.metal);
    if (o.v === 'bucica' && o.jedna !== true) bucica(p, z.daljaRuka, dalja, !!o.uz, o.r ?? 0.082, { ...b, tamno: b.sredina, sredina: b.metal }, o.kut);
    if (o.v === 'girja' && o.jedna !== true) girja(p, z.daljaRuka, dalja, o.r ?? 0.095, { ...b, tamno: b.sredina, sredina: b.metal }, o.kut);
  }
}

/** What the near hand holds, and bands, in front of the body. */
export function opremaIspred(p: Platno, z: Tijelo, oprema: readonly Oprema[], b: Boje) {
  const m = z.ruka.hvat;
  for (const o of oprema) {
    if ('jedna' in o && o.jedna === 'dalja') continue;
    if (o.v === 'bucica') bucica(p, z.ruka, o.na ? uzStopalo(z) : m, !!o.uz, o.r ?? 0.082, b, o.kut);
    else if (o.v === 'girja') girja(p, z.ruka, m, o.r ?? 0.095, b, o.kut);
    else if (o.v === 'ploca' && o.lezi) {
      const { kuk: [x, y], koljeno: [x1, y1], k1 } = z.noga, a = ((180 - k1) * Math.PI) / 180;
      kutija(p, [x + (x1 - x) * 0.55 - Math.cos(a) * 0.095, y + (y1 - y) * 0.55 + Math.sin(a) * 0.095], 0.045, (o.r ?? 0.16) * 2, 0.012, b.tamno, 180 - k1);
    } else if (o.v === 'ploca' && o.bok) kutija(p, o.trup ? naTrupu(z, o.trup) : m, 0.045, (o.r ?? 0.16) * 2, 0.012, b.tamno, o.trup ? z.t + z.b : -z.ruka.k3 + 90);
    else if (o.v === 'kabel' && !o.iza) doRuke(p, o.od, o.na ? z.noga.glezanj : m, o.rucka, b);
    else if (o.v === 'trx' && o.na !== 'dalje') doRuke(p, o.od, o.na === 'ruka' ? m : uTraci(z.noga), o.na === 'ruka' ? 'rucka' : 'manzeta', b, 0.016);
    else if (o.v === 'traka' && o.na !== 'kuk' && !o.iza) crta(p, o.stopala ? plus(z.noga.glezanj, okreni([0.03, -0.12], -z.noga.k3)) : o.od, naTraci(z, o), o.tanka ? 0.011 : 0.016, b.metal);
    else if (o.v === 'precka' && !o.uz) krug(p, [o.x, o.y], 0.0185, b.metal);
    else if (o.v === 'prsten') {
      // The near strap runs in front of the body, up from the hand.
      crta(p, [o.x, o.y + 0.1], [o.x, o.y + 0.75], 0.014, b.metal, false);
      prsten(p, [o.x, o.y + 0.045], 0.07, 0.02, b.sredina);
    }
    if (o.v === 'sipka' && !o.trup && !o.na) krug(p, m, 0.0265, b.pod);
  }
}

/** The near end of a bar comes towards you, over the closed hand. */
export function krajSipki(p: Platno, z: Tijelo, oprema: readonly Oprema[], b: Boje) {
  for (const o of oprema) {
    const m: Tocka | null = o.v === 'sipka' ? mjestoSipke(z, o) : o.v === 'precka' && !o.uz ? [o.x, o.y] : o.v === 'kabel' && o.rucka === 'sipka' ? z.ruka.hvat : null;
    if (!m) continue;
    krug(p, m, 0.0265, b.pod);
    krug(p, m, 0.0215, b.metal);
    krug(p, m, 0.01, b.sredina);
  }
}

/** How far the equipment reaches, for the size of the picture. */
export function opsegOpreme(z: Tijelo, oprema: readonly Oprema[]): Tocka[] {
  const o: Tocka[] = [];
  const oko = ([x, y]: Tocka, r: number) => o.push([x - r, y - r], [x + r, y + r]);
  for (const q of oprema) {
    if (q.v === 'sipka') oko(mjestoSipke(z, q), q.r ?? 0.225);
    else if (q.v === 'sipkaUz') { const x = (z.ruka.hvat[0] + z.daljaRuka.hvat[0]) / 2, y = z.ruka.hvat[1]; o.push([x - 0.64, y - 0.2], [x + 0.64, y + 0.2]); }
    else if (q.v === 'stup') o.push([q.x - 0.1, 0], [q.x + 0.1, 1.74]);
    else if (q.v === 'ploca') oko(q.trup ? naTrupu(z, q.trup) : q.lezi ? z.noga.koljeno : z.ruka.hvat, q.r ?? 0.16);
    else if (q.v === 'bucica') oko(q.na ? uzStopalo(z) : z.ruka.hvat, q.uz ? 0.15 : 0.07);
    else if (q.v === 'girja') oko(z.ruka.hvat, 0.17);
    else if (q.v === 'medicinka') oko(z.ruka.hvat, q.r ?? 0.13);
    else if (q.v === 'kotac') oko(z.ruka.hvat, 0.1);
    else if (q.v === 'lopta') oko(lopta(z, q), q.r ?? 0.3);
    else if (q.v === 'valjak') oko([q.x, q.y], q.r);
    else if (q.v === 'klupa') { oko(q.od, 0.04); oko(q.do, 0.04); }
    else if (q.v === 'kutija') o.push([q.x - q.w / 2, 0], [q.x + q.w / 2, q.h]);
    else if (q.v === 'precka') o.push([q.x - (q.uz ?? 0.26) / 2 - 0.04, q.y], [q.x + (q.uz ?? 0.26) / 2 + 0.04, q.y + (q.uz ? 0 : 0.175)]);
    else if (q.v === 'prsten') oko([q.x, q.y], 0.12);
    else if (q.v === 'zid') o.push([q.x, 0], [q.x + 0.06, 1.7]);
    else if (q.v === 'traka' || q.v === 'landmine') oko(q.od, 0.03);
    else if (q.v === 'smith') o.push([q.x - 0.27, 0], [q.x + 0.27, 2.11]);
    else if (q.v === 'trx') oko(q.od, 0.1);
    else if (q.v === 'kabel') { const { x, s } = stupKabela(q); o.push([x + s * 0.32, 0], [x, 2.09]); oko(q.od, 0.05); }
  }
  return o;
}
