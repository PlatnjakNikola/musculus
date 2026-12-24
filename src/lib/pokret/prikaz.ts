import { POKRETI, SPRIJEDA } from '../../data/pokreti';
import { crtajBok, type BojaMisica, type Boje, type Platno } from './bok';
import { okvirPokreta, type Okvir } from './okvir';
import type { OpremaPrednja } from './opremaPrednja';
import { sloziPrednji, type PokretPrednji } from './pozaPrednja';
import { crtajPrednji, sprijeda, type Strana, type TijeloPrednje } from './prednji';
import type { Pokret, Tocka } from './tipovi';
import { okreni, pozaU, slozi, trajanje, type Tijelo } from './zglobovi';

export type { Boje, BojaMisica, Platno };
export type Pogled = 'bok' | Strana;

export interface Crtac {
  okvir: Pick<Okvir, 'x0' | 'x1' | 'y0' | 'y1'>;
  /** No floor under a body seen from above. */
  tlo: boolean;
  /** Draws the body at a part x (0 to 1) of a repetition. */
  crtaj: (p: Platno, x: number, boje: Boje, misic: BojaMisica) => void;
}
export interface Prikaz {
  pogledi: Partial<Record<Pogled, Crtac>>;
  /** The side the movement is clearest from. */
  pocetni: Pogled;
  trajanje: number;
}

const UZORAKA = 14;
const faze = (p: { krug?: boolean }) => Array.from({ length: UZORAKA }, (_, i) => (p.krug ? i / UZORAKA : i / (2 * (UZORAKA - 1))));

function okvirPrednji(tijela: TijeloPrednje[], oprema: readonly OpremaPrednja[]) {
  const o = { x0: Infinity, x1: -Infinity, y0: 0, y1: -Infinity };
  const oko = ([x, y]: Tocka, r: number, dolje = r) => {
    o.x0 = Math.min(o.x0, x - r);
    o.x1 = Math.max(o.x1, x + r);
    o.y0 = Math.min(o.y0, y - dolje);
    o.y1 = Math.max(o.y1, y + r);
  };
  const uRuci = oprema.some((q) => q.v !== 'klupa' && q.v !== 'kutija' && q.v !== 'okvir');
  for (const z of tijela) {
    oko(z.zdjelica, 0.17, 0.12);
    oko(z.vrat, 0.12);
    // The head is a little wider than the line to its top.
    oko([z.glava[0] + (z.vrat[0] - z.glava[0]) * 0.3, z.glava[1] + (z.vrat[1] - z.glava[1]) * 0.3], 0.1);
    for (const u of [z.l, z.d]) {
      oko(u.koljeno, 0.07);
      // The sole is this far under the ankle when standing; a lying foot and a knee on the floor take less.
      const gx = Math.abs(u.koljeno[0] - u.glezanj[0]), gy = Math.abs(u.koljeno[1] - u.glezanj[1]);
      oko(u.glezanj, 0.1, Math.hypot(gx, gy) < 0.09 ? 0.05 : gx > gy ? 0.06 : 0.12);
      oko(u.lakat, 0.05);
      oko(u.saka, uRuci ? 0.15 : 0.12);
    }
    for (const q of oprema) {
      if (q.v === 'sipka') oko([0, (z.l.saka[1] + z.d.saka[1]) / 2], 0.24);
      if (q.v === 'sipka') { o.x0 = Math.min(o.x0, -0.73); o.x1 = Math.max(o.x1, 0.73); }
      if (q.v === 'stanica') { o.x0 = Math.min(o.x0, q.x - (q.x < 0 ? 0.36 : 0)); o.x1 = Math.max(o.x1, q.x + (q.x > 0 ? 0.36 : 0)); o.y1 = Math.max(o.y1, 2.09); }
      if (q.v === 'trx') oko(q.od, 0.1);
      if (q.v === 'klupa' || q.v === 'kutija') { o.x0 = Math.min(o.x0, q.x - q.w / 2); o.x1 = Math.max(o.x1, q.x + q.w / 2); }
    }
  }
  return o;
}

/** How far in front of the trunk the near hand is. */
const ispredTrupa = (t: Tijelo) => okreni([t.ruka.hvat[0] - t.kuk[0], t.ruka.hvat[1] - t.kuk[1]], -(t.t + t.b))[0];
const naTrupu = (t: Tijelo, [f, s]: Tocka) => t.kuk[1] + okreni([f, s], t.t + t.b)[1];

/** What the hands hold and what the body sits on, for the front and the back; null when a part can't be shown from there. */
function opremaSprijeda(p: Pokret, z: Tijelo, iza: boolean): OpremaPrednja[] | null {
  const o: OpremaPrednja[] = [];
  const zajedno = z.ruka.zh < 0.1;
  for (const q of p.oprema ?? []) {
    if (q.v === 'sipka') o.push({ v: 'sipka', r: q.r, iza: q.trup ? q.trup[0] < 0 : iza, ...(q.trup ? { na: naTrupu(z, q.trup) - z.vrat[1] } : {}) });
    else if (q.v === 'bucica' && !q.na) {
      if (zajedno) o.push({ v: 'uObje', sto: 'bucica' });
      else if (q.uz && q.kut === undefined && faze(p).some((x) => Math.abs(Math.sin((slozi(pozaU(p, x)).ruka.k3 * Math.PI) / 180)) > 0.5)) return null;
      else o.push({ v: 'bucica', os: q.uz ? 'o' : 'x', ...(q.jedna ? { ruka: q.jedna === 'dalja' ? ('d' as const) : ('l' as const) } : {}) });
    } else if (q.v === 'girja') o.push(zajedno ? { v: 'uObje', sto: 'girja' } : { v: 'girja', gore: q.kut !== undefined, ...(q.jedna ? { ruka: q.jedna === 'dalja' ? ('d' as const) : ('l' as const) } : {}) });
    else if (q.v === 'ploca' && !q.trup) o.push({ v: 'uObje', sto: 'ploca' });
    else if (q.v === 'klupa' && p.poze[0].kuk && q.noge !== 'stup') {
      // The back pad is hidden behind the body; the seat isn't.
      if (q.noge !== false) o.push({ v: 'klupa', x: 0, w: 0.46, y: 0.46 });
    } else if (q.v === 'smith') o.push({ v: 'okvir', w: 0.5 });
    else if (q.v === 'stup') continue;
    else if (q.v === 'precka' && !q.uz) o.push({ v: 'precka', y: q.y });
    else return null;
  }
  return o;
}

/** The front and the back of a side movement: only of a body that stays upright, so nothing points straight at you. */
function odBoka(p: Pokret): Partial<Record<Strana, Crtac>> {
  const tijela = faze(p).map((x) => slozi(pozaU(p, x)));
  const uspravno = tijela.every((t) => Math.abs(t.t) <= 42 && Math.abs(t.t + t.b) <= 45 && [t.noga, t.dalja].every((n) => n.k1 > -50 && n.k1 < 108 && n.k2 > -62 && n.k2 < 62));
  if (!uspravno) return {};
  const naprijed = tijela.map(ispredTrupa), najvise = naprijed.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
  const iza = najvise < -0.04;
  if (!opremaSprijeda(p, tijela[0], iza)) return {};
  const dlan = !!p.poze[0].a.dlan;
  const strana = (s: Strana): Crtac => ({
    tlo: true,
    okvir: okvirPrednji(tijela.map((t) => sprijeda(t, s)), opremaSprijeda(p, tijela[0], iza) ?? []),
    crtaj: (pl, x, boje, misic) => {
      const t = slozi(pozaU(p, x));
      crtajPrednji(pl, sprijeda(t, s), s, boje, misic, { dlan, oprema: opremaSprijeda(p, t, iza) ?? [], rukeIza: s === 'prednji' ? iza : najvise > 0.12 });
    }
  });
  return { prednji: strana('prednji'), straznji: strana('straznji') };
}

const zrcalo = (z: TijeloPrednje): TijeloPrednje => {
  const m = ([x, y]: Tocka): Tocka => [-x, y];
  const u = (s: TijeloPrednje['l']): TijeloPrednje['l'] => ({ kuk: m(s.kuk), koljeno: m(s.koljeno), glezanj: m(s.glezanj), rame: m(s.rame), lakat: m(s.lakat), saka: m(s.saka) });
  return { l: u(z.d), d: u(z.l), zdjelica: m(z.zdjelica), struk: m(z.struk), vrat: m(z.vrat), glava: m(z.glava) };
};
const zrcaloOpreme = (o: OpremaPrednja): OpremaPrednja => {
  const q = { ...o } as Record<string, unknown>;
  if (q.ruka) q.ruka = q.ruka === 'l' ? 'd' : 'l';
  if (q.na === 'l' || q.na === 'd') q.na = q.na === 'l' ? 'd' : 'l';
  if (typeof q.x === 'number') q.x = -q.x;
  if (Array.isArray(q.od)) q.od = [-q.od[0], q.od[1]];
  return q as unknown as OpremaPrednja;
};
/** A movement drawn for the front (or the back), also from the other side unless it is seen from above. */
function odPrednjeg(p: PokretPrednji): Partial<Record<Strana, Crtac>> {
  const o: Partial<Record<Strana, Crtac>> = {};
  for (const s of ['prednji', 'straznji'] as const) {
    const druga = s !== p.pogled;
    if (druga && p.odozgo) continue;
    const z = (x: number) => (druga ? zrcalo(sloziPrednji(pozaU(p, x))) : sloziPrednji(pozaU(p, x)));
    const oprema = druga ? (p.oprema ?? []).map(zrcaloOpreme) : p.oprema ?? [];
    o[s] = {
      tlo: !p.odozgo,
      okvir: okvirPrednji(faze(p).map(z), oprema),
      crtaj: (pl, x, boje, misic) => crtajPrednji(pl, z(x), s, boje, misic, { dlan: p.dlan, oprema, rukeIza: druga ? !p.rukeIza : p.rukeIza, nogeIza: p.nogeIza, bezStopala: p.bezStopala })
    };
  }
  return o;
}

/** One still picture of an exercise, at the far end of its movement, for a list. */
export interface Slicica { okvir: Crtac['okvir']; crtaj: (p: Platno, boje: Boje, misic: BojaMisica) => void }
export function slicica(id: string): Slicica | null {
  const s = SPRIJEDA[id], p = POKRETI[id];
  if (s && !p) {
    const z = sloziPrednji(pozaU(s, s.krug ? 0.25 : 0.5)), oprema = s.oprema ?? [];
    return { okvir: okvirPrednji([z], oprema), crtaj: (p, boje, misic) => crtajPrednji(p, z, s.pogled, boje, misic, { dlan: s.dlan, oprema, rukeIza: s.rukeIza, nogeIza: s.nogeIza, bezStopala: s.bezStopala }) };
  }
  if (!p) return null;
  const poza = pozaU(p, p.krug ? 0 : 0.5), okvir = okvirPokreta({ ...p, krug: undefined, poze: [poza] }), z = slozi(poza);
  return { okvir, crtaj: (pl, boje, misic) => crtajBok(pl, z, p.oprema ?? [], boje, misic, okvir.daleko) };
}

/** How an exercise is shown moving; null for one that has no movement drawn (machines, cardio, a few yoga poses). */
export function prikaz(id: string): Prikaz | null {
  const s = SPRIJEDA[id], p = POKRETI[id];
  if (!p) return s ? { pogledi: odPrednjeg(s), pocetni: s.pogled, trajanje: trajanje(s) } : null;
  const okvir = okvirPokreta(p);
  const bok: Crtac = { okvir, tlo: true, crtaj: (pl, x, boje, misic) => crtajBok(pl, slozi(pozaU(p, x)), p.oprema ?? [], boje, misic, okvir.daleko) };
  // A few are drawn both ways: how far the arms go shows from the side, where the cable pulls from the front.
  if (s) return { pocetni: 'bok', trajanje: trajanje(p), pogledi: { ...odPrednjeg(s), bok } };
  return { pocetni: 'bok', trajanje: trajanje(p), pogledi: { ...odBoka(p), bok } };
}
