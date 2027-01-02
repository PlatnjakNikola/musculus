import { POKRETI, SPRIJEDA } from '../../data/pokreti';
import { HLADJENJE } from '../../data/pokreti/hladjenje';
import { RAZGIBAVANJE_CRTEZI } from '../../data/pokreti/razgibavanje';
import { NAIZMJENCE, SLIKE } from '../../data/pokreti/slike';
import { crtajBok, pomakDaljih, type BojaMisica, type Boje, type Platno } from './bok';
import { okvirBok, type Okvir } from './okvir';
import type { OpremaPrednja } from './opremaPrednja';
import { sloziPrednji, type PokretPrednji, type PozaPrednja } from './pozaPrednja';
import { crtajPrednji, sprijeda, type Strana, type TijeloPrednje } from './prednji';
import type { Pokret, Tocka } from './tipovi';
import { okreni, slozi, type Tijelo } from './zglobovi';
import { prevedi } from '../jezik';

export type { Boje, BojaMisica, Platno };
export type Pogled = 'bok' | Strana;

/** One position of the body in an exercise. */
export interface Slika {
  okvir: Okvir;
  /** No floor under a body seen from above. */
  tlo: boolean;
  crtaj: (p: Platno, boje: Boje, misic: BojaMisica) => void;
}
/** An exercise in still pictures: where it starts and where it ends, from every side it can be shown from. */
export interface Prikaz {
  pogledi: Partial<Record<Pogled, Slika[]>>;
  /** The side the exercise is clearest from. */
  pocetni: Pogled;
  /** What each picture is; empty for a hold. */
  oznake: string[];
}
const oznake = (id: string, n: number) => {
  if (n === 1) return [''];
  const [a, b, c] = NAIZMJENCE.has(id) ? [prevedi('One way'), prevedi('Middle'), prevedi('Other way')] : [prevedi('Start#pose'), prevedi('Halfway'), prevedi('End')];
  return n === 3 ? [a, b, c] : [a, c];
};

/** The poses that show an exercise: the first and the last, unless `SLIKE` says otherwise. */
const pokazane = <T>(id: string, poze: readonly T[]): T[] => (SLIKE[id] ?? [0, poze.length - 1]).map((i) => poze[i]);

/** The room a body takes from the front, with what it uses and the floor. */
function okvirPrednji(z: TijeloPrednje, oprema: readonly OpremaPrednja[]): Slika['okvir'] {
  const o = { x0: Infinity, x1: -Infinity, y0: 0, y1: -Infinity };
  const oko = ([x, y]: Tocka, r: number, dolje = r) => {
    o.x0 = Math.min(o.x0, x - r);
    o.x1 = Math.max(o.x1, x + r);
    o.y0 = Math.min(o.y0, y - dolje);
    o.y1 = Math.max(o.y1, y + r);
  };
  const uRuci = oprema.some((q) => q.v !== 'klupa' && q.v !== 'kutija' && q.v !== 'okvir');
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
  return o;
}

/** How far in front of the trunk the near hand is. */
const ispredTrupa = (t: Tijelo) => okreni([t.ruka.hvat[0] - t.kuk[0], t.ruka.hvat[1] - t.kuk[1]], -(t.t + t.b))[0];
const naTrupu = (t: Tijelo, [f, s]: Tocka) => t.kuk[1] + okreni([f, s], t.t + t.b)[1];

/** What the hands hold and what the body sits on, for the front and the back; null when a part can't be shown from there. */
function opremaSprijeda(p: Pokret, z: Tijelo, iza: boolean, tijela: Tijelo[]): OpremaPrednja[] | null {
  const o: OpremaPrednja[] = [];
  const zajedno = z.ruka.zh < 0.1;
  for (const q of p.oprema ?? []) {
    // One weight in both hands overhead: from the front it would hang on one of them.
    if ('jedna' in q && q.jedna && !zajedno && !p.poze[0].e && z.ruka.k1 > 150) return null;
    if (q.v === 'sipka') o.push({ v: 'sipka', r: q.r, iza: q.trup ? q.trup[0] < 0 : iza, ...(q.trup ? { na: naTrupu(z, q.trup) - z.vrat[1] } : {}) });
    else if (q.v === 'bucica' && !q.na) {
      if (zajedno) o.push({ v: 'uObje', sto: 'bucica' });
      else if (q.uz && q.kut === undefined && tijela.some((t) => Math.abs(Math.sin((t.ruka.k3 * Math.PI) / 180)) > 0.5)) return null;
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

/** The front and the back of an exercise drawn from the side: only of a body that stays upright, so nothing points straight at you. */
function odBoka(p: Pokret, tijela: Tijelo[]): Partial<Record<Strana, Slika[]>> {
  const uspravno = tijela.every((t) => Math.abs(t.t) <= 42 && Math.abs(t.t + t.b) <= 45 && [t.noga, t.dalja].every((n) => n.k1 > -50 && n.k1 < 108 && n.k2 > -62 && n.k2 < 62));
  if (!uspravno) return {};
  const najvise = tijela.map(ispredTrupa).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)), iza = najvise < -0.04;
  if (!opremaSprijeda(p, tijela[0], iza, tijela)) return {};
  const dlan = !!p.poze[0].a.dlan;
  const strana = (s: Strana) => tijela.map((t): Slika => {
    const z = sprijeda(t, s), oprema = opremaSprijeda(p, t, iza, tijela) ?? [];
    return { tlo: true, okvir: okvirPrednji(z, oprema), crtaj: (pl, boje, misic) => crtajPrednji(pl, z, s, boje, misic, { dlan, oprema, rukeIza: s === 'prednji' ? iza : najvise > 0.12 }) };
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
/** An exercise drawn for the front (or the back), also from the other side unless it is seen from above. */
function odPrednjeg(p: PokretPrednji, poze: PozaPrednja[]): Partial<Record<Strana, Slika[]>> {
  const strana = (s: Strana) => poze.map((q): Slika => {
    const druga = s !== p.pogled, z = druga ? zrcalo(sloziPrednji(q)) : sloziPrednji(q);
    const oprema = druga ? (p.oprema ?? []).map(zrcaloOpreme) : p.oprema ?? [];
    return {
      tlo: !p.odozgo, okvir: okvirPrednji(z, oprema),
      crtaj: (pl, boje, misic) => crtajPrednji(pl, z, s, boje, misic, { dlan: p.dlan, oprema, rukeIza: druga ? !p.rukeIza : p.rukeIza, nogeIza: p.nogeIza, bezStopala: p.bezStopala })
    };
  });
  return p.odozgo ? { [p.pogled]: strana(p.pogled) } : { prednji: strana('prednji'), straznji: strana('straznji') };
}

function odStrane(p: Pokret, tijela: Tijelo[]): Slika[] {
  const daleko = pomakDaljih(p.poze[0].t), oprema = p.oprema ?? [];
  return tijela.map((z) => ({ tlo: true, okvir: okvirBok(z, oprema), crtaj: (pl, boje, misic) => crtajBok(pl, z, oprema, boje, misic, daleko) }));
}

/** How an exercise is shown; null for one that isn't drawn (machines, cardio, a few yoga poses). */
export function prikaz(id: string): Prikaz | null {
  const s = SPRIJEDA[id], p = POKRETI[id];
  if (!s && !p) return null;
  const tijela = p ? pokazane(id, p.poze).map(slozi) : [];
  // A few are drawn both ways: how far the arms go shows from the side, where the cable pulls from the front.
  const pogledi: Prikaz['pogledi'] = { ...(s ? odPrednjeg(s, pokazane(id, s.poze)) : odBoka(p, tijela)), ...(p ? { bok: odStrane(p, tijela) } : {}) };
  const pocetni = p ? 'bok' : s.pogled;
  return { pogledi, pocetni, oznake: oznake(id, pogledi[pocetni]!.length) };
}

/** How much of a standing body the small picture shows, in metres: half of one, with what the exercise works. */
const POLA = 1.15;
/** The one picture for a list: the end of the exercise. `noge`: what to come closer to when the body stands tall and thin. */
export function slicica(id: string, noge = false): Slika | null {
  const p = prikaz(id), s = p?.pogledi[p.pocetni]?.at(-1);
  if (!s) return null;
  const { x0, x1, y0, y1 } = s.okvir;
  if (y1 - y0 <= POLA || (x1 - x0) / (y1 - y0) > 0.42) return s;
  return { ...s, okvir: noge ? { ...s.okvir, y1: y0 + POLA } : { ...s.okvir, y0: y1 - POLA } };
}

/** A move of the warm-up or a stretch after the workout, at its far end. */
export function slikaPokreta(id: string): Slika | null {
  const f = HLADJENJE[id] ?? RAZGIBAVANJE_CRTEZI[id];
  if (!f) return null;
  if (typeof f === 'string') {
    const p = prikaz(f);
    return p?.pogledi[p.pocetni]?.at(-1) ?? null;
  }
  return ('bok' in f ? odStrane(f.bok, f.bok.poze.map(slozi)) : odPrednjeg(f.sprijeda, [...f.sprijeda.poze])[f.sprijeda.pogled]!).at(-1) ?? null;
}
