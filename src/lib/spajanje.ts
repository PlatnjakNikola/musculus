import type { Mjerenje, OsvojenaZnacka, Plan, Profil, Serija, Test, Trening, Vjezba, XpDogadaj } from '../types';
import type { Kopija } from './kopija';
import { dodajOznake, PO_VJEZBI } from './oznake';
import { kljucTjedna } from './vrijeme';

/**
 * Two phones on one account: puts what is on this phone together with the cloud copy. Pure, so every case is tested.
 *
 * Records are matched by their mark (lib/oznake). What only one side has stays; what both have in different versions
 * goes to the one changed last; what was deleted after its last change stays deleted. Sets are put together inside their
 * workout, the profile field by field. Nothing depends on what the phones last agreed on, so it gives the same result
 * however often and in whichever order the phones meet.
 */

export interface TreningSve {
  t: Trening;
  serije: Map<string, Serija>;
  xp: XpDogadaj[];
}

/** One copy, by permanent marks instead of this phone's ids. */
export interface Strana {
  profil: Profil;
  plan?: Plan;
  vlastite: Map<string, Vjezba>;
  treninzi: Map<string, TreningSve>;
  mjerenja: Map<string, Mjerenje>;
  testovi: Map<string, Test>;
  /** The weekly points for measurements and tests, one per kind and week. */
  tjedniXp: Map<string, XpDogadaj>;
  znacke: Map<string, { z: OsvojenaZnacka; trening?: string }>;
  obrisano: Map<string, number>;
}

export interface Spojeno {
  strana: Strana;
  /** This phone has something the cloud copy doesn't: save after the merge. */
  slati: boolean;
  /** Marks of workouts whose points were counted without knowing about the other phone's: their weeks are counted again. */
  ponovno: Set<string>;
}

/** A trace of something deleted is kept this long; a phone not opened for over a year may bring it back. */
const TRAG_MS = 400 * 864e5;

const poUid = <T extends { uid?: string }>(redci: T[]) => new Map(redci.map((r) => [r.uid!, r]));

/** Reads a copy into marks. Copies from before the marks get theirs here, the same ones their phone will make. */
export function procitajStranu(k: Kopija): Strana {
  const red = <T extends object>(t: keyof Kopija['podaci']) => (k.podaci[t] as T[]).map((x) => ({ ...x }));
  const treninzi = red<Trening>('treninzi');
  const serije = red<Serija>('serije');
  const mjerenja = red<Mjerenje>('mjerenja');
  const testovi = red<Test>('testovi');
  dodajOznake('treninzi', treninzi);
  dodajOznake('serije', serije);
  dodajOznake('mjerenja', mjerenja);
  dodajOznake('testovi', testovi);
  const poId = new Map<number, TreningSve>(treninzi.map((t) => [t.id!, { t, serije: new Map(), xp: [] }]));
  for (const s of serije) poId.get(s.treningId)?.serije.set(s.uid!, s);
  const tjedniXp = new Map<string, XpDogadaj>();
  for (const x of red<XpDogadaj>('xp')) {
    if (x.treningId !== undefined) poId.get(x.treningId)?.xp.push(x);
    else tjedniXp.set(`${x.tip}|${kljucTjedna(new Date(x.datum))}`, x);
  }
  return {
    profil: red<Profil>('profil')[0],
    plan: red<Plan>('plan').find((p) => p.id === 'aktivni'),
    vlastite: new Map(red<Vjezba>('vlastiteVjezbe').map((v) => [v.id, v])),
    treninzi: new Map([...poId.values()].map((x) => [x.t.uid!, x])),
    mjerenja: poUid(mjerenja),
    testovi: poUid(testovi),
    tjedniXp,
    znacke: new Map(red<OsvojenaZnacka>('znacke').map((z) => [z.id, { z, trening: z.treningId === undefined ? undefined : poId.get(z.treningId)?.t.uid }])),
    obrisano: new Map(Object.entries(k.obrisano ?? {}))
  };
}

/** Same content, whatever the order of the fields; a missing field equals an undefined one. `bez` is left out at the top. */
export function isto(a: unknown, b: unknown, bez: readonly string[] = []): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!bez.includes(k) && !isto(x[k], y[k])) return false;
  return true;
}

/** What differs between phones by design: ids, and points, which follow the workouts. */
const SVOJE = ['id', 'uid', 'treningId', 'izmjena', 'xp'] as const;
const kad = (x: { izmjena?: number } | undefined) => x?.izmjena ?? 0;
const brojGotovih = (s: Strana) => [...s.treninzi.values()].filter((x) => x.t.zavrseno).length;
export const istiXp = (a: XpDogadaj[], b: XpDogadaj[]) => {
  const red = (x: XpDogadaj[]) => x.map((e) => `${e.datum}|${e.tip}|${e.xp}`).sort().join();
  return red(a) === red(b);
};

export function spoji(ovdje: Strana, oblak: Strana, sada = Date.now()): Spojeno {
  let slati = false;
  // Versions with the same time (both from before the times): the side with more training behind it is the one in use.
  const izjednaceno: 'ovdje' | 'oblak' = brojGotovih(ovdje) > brojGotovih(oblak) ? 'ovdje' : 'oblak';
  const obrisano = new Map(oblak.obrisano);
  for (const [k, v] of ovdje.obrisano) {
    if (v <= (obrisano.get(k) ?? 0)) continue;
    obrisano.set(k, v);
    slati = true;
  }

  /** The later version of a record, or nothing when it was deleted after that. */
  function novija<T extends { izmjena?: number }>(tablica: string, uid: string, a: T | undefined, b: T | undefined, zivi = false): T | undefined {
    const v = !a ? b : !b ? a : kad(a) !== kad(b) ? (kad(a) > kad(b) ? a : b) : isto(a, b, SVOJE) ? b : izjednaceno === 'ovdje' ? a : b;
    if (!v) return undefined;
    const brisano = obrisano.get(`${tablica}|${uid}`);
    if (brisano !== undefined) {
      if (kad(v) <= brisano && !zivi) return undefined;
      obrisano.delete(`${tablica}|${uid}`);
    }
    return v;
  }
  /** Joins one table; says so when this phone's version is news to the cloud. */
  function tablica<T extends { izmjena?: number }>(ime: string, a: Map<string, T>, b: Map<string, T>, zivi?: (uid: string) => boolean): Map<string, T> {
    const rez = new Map<string, T>();
    for (const uid of new Set([...b.keys(), ...a.keys()])) {
      const v = novija(ime, uid, a.get(uid), b.get(uid), zivi?.(uid));
      if (!v) continue;
      rez.set(uid, v);
      if (!b.has(uid) || !isto(v, b.get(uid), SVOJE)) slati = true;
    }
    return rez;
  }

  // Workouts, each with its sets and points.
  const treninzi = new Map<string, TreningSve>();
  const novoOvdje: Trening[] = []; // finished workouts the cloud copy didn't know in this version
  const novoUOblaku: Trening[] = [];
  const mijesani = new Set<string>();
  for (const uid of new Set([...oblak.treninzi.keys(), ...ovdje.treninzi.keys()])) {
    const a = ovdje.treninzi.get(uid);
    const b = oblak.treninzi.get(uid);
    // A workout still open on the other phone stays there until it's finished.
    if (!a && b && !b.t.zavrseno) continue;
    const zadnje = (x: TreningSve | undefined) => Math.max(kad(x?.t), ...[...(x?.serije.values() ?? [])].map(kad));
    // Finished beats still open, whichever was touched last.
    let t = !a ? b!.t : !b ? a.t : !!a.t.zavrseno !== !!b.t.zavrseno ? (a.t.zavrseno ? a.t : b.t) : undefined;
    t ??= kad(a!.t) !== kad(b!.t) ? (kad(a!.t) > kad(b!.t) ? a!.t : b!.t) : isto(a!.t, b!.t, SVOJE) ? b!.t : izjednaceno === 'ovdje' ? a!.t : b!.t;
    const brisano = obrisano.get(`treninzi|${uid}`);
    if (brisano !== undefined) {
      // Deleting it on the other phone never takes away the workout someone is in the middle of here.
      if (Math.max(zadnje(a), zadnje(b)) <= brisano && !(a && !a.t.zavrseno)) continue;
      obrisano.delete(`treninzi|${uid}`);
    }
    const serije = new Map<string, Serija>();
    let kaoOvdje = !!a && isto(t, a.t, SVOJE);
    let kaoOblak = !!b && isto(t, b.t, SVOJE);
    for (const s of new Set([...(b?.serije.keys() ?? []), ...(a?.serije.keys() ?? [])])) {
      const sa = a?.serije.get(s);
      const sb = b?.serije.get(s);
      const v = novija('serije', s, sa, sb);
      if (v) serije.set(s, v);
      if (!!sa !== !!v || (v && !isto(v, sa, SVOJE))) kaoOvdje = false;
      if (!!sb !== !!v || (v && !isto(v, sb, SVOJE))) kaoOblak = false;
    }
    if (!kaoOblak) slati = true;
    // Points: the cloud's, unless this phone's version is the one that stays.
    const xp = kaoOblak ? b! : kaoOvdje ? a! : zadnje(a) > zadnje(b) ? a! : b!;
    const rez: TreningSve = { t: { ...t }, serije, xp: xp.xp };
    if (t.zavrseno) rez.t.xp = xp.t.xp ?? t.xp;
    if (!kaoOvdje && !kaoOblak && rez.t.vjezbe.length) {
      // Sets from both phones: an exercise only one of them had is on the list too.
      const popis = new Set(rez.t.vjezbe.map((v) => v.vjezbaId));
      const nove = [...new Set([...serije.values()].map((s) => s.vjezbaId))].filter((v) => !popis.has(v));
      rez.t.vjezbe = [...rez.t.vjezbe, ...nove.map((v) => ({ vjezbaId: v, serije: [...serije.values()].filter((s) => s.vjezbaId === v && !s.zagrijavanje).length || 1, repMin: 8, repMax: 12 }))];
    }
    treninzi.set(uid, rez);
    if (!t.zavrseno) continue;
    if (!kaoOblak) novoOvdje.push(t);
    // Same workout but other points: another phone's merge counted that week again.
    if (!kaoOvdje || !istiXp(xp.xp, a!.xp)) novoUOblaku.push(t);
    if (!kaoOvdje && !kaoOblak) mijesani.add(uid);
  }

  // A workout was scored without the other phone's when the other one had news from before it: the daily limit, the
  // weekly bonus and the records may have counted twice. With news on one side only, that side knew everything.
  const ponovno = new Set<string>(mijesani);
  if (novoOvdje.length && novoUOblaku.length) {
    const prvi = (x: Trening[]) => x.reduce((m, t) => (t.datum < m ? t.datum : m), x[0].datum);
    // The same week counts whatever the order: its goal is one for both phones.
    const od = (x: Trening[]) => kljucTjedna(new Date(prvi(x)));
    const [odOvdje, odOblaka] = [od(novoOvdje), od(novoUOblaku)];
    for (const t of novoOvdje) if (kljucTjedna(new Date(t.datum)) >= odOblaka) ponovno.add(t.uid!);
    for (const t of novoUOblaku) if (kljucTjedna(new Date(t.datum)) >= odOvdje) ponovno.add(t.uid!);
  }
  if (ponovno.size) slati = true;

  const mjerenja = tablica('mjerenja', ovdje.mjerenja, oblak.mjerenja);
  const testovi = tablica('testovi', ovdje.testovi, oblak.testovi);
  const tjedniXp = new Map<string, XpDogadaj>();
  const tjedni = {
    mjerenje: new Set([...mjerenja.values()].map((m) => kljucTjedna(new Date(m.datum)))),
    test: new Set([...testovi.values()].map((t) => kljucTjedna(new Date(t.datum))))
  };
  for (const [k, x] of [...oblak.tjedniXp, ...ovdje.tjedniXp]) {
    const [tip, tjedan] = k.split('|');
    if (!tjedni[tip as 'mjerenje' | 'test']?.has(tjedan) || (tjedniXp.get(k)?.datum ?? '~') <= x.datum) continue;
    tjedniXp.set(k, x);
    if (x.datum !== oblak.tjedniXp.get(k)?.datum) slati = true;
  }

  const plan = !ovdje.plan || !oblak.plan ? oblak.plan ?? ovdje.plan
    : kad(ovdje.plan) !== kad(oblak.plan) ? (kad(ovdje.plan) > kad(oblak.plan) ? ovdje.plan : oblak.plan)
      : izjednaceno === 'ovdje' ? ovdje.plan : oblak.plan;
  if (!isto(plan, oblak.plan)) slati = true;

  // An own exercise stays as long as a set, a workout or the plan uses it, even if the other phone deleted it.
  const uUpotrebi = new Set<string>();
  for (const x of treninzi.values()) {
    for (const v of x.t.vjezbe) uUpotrebi.add(v.vjezbaId);
    for (const s of x.serije.values()) uUpotrebi.add(s.vjezbaId);
  }
  for (const d of [...(plan?.dani ?? []), ...(plan?.trup ? [plan.trup] : [])]) for (const v of d.vjezbe) uUpotrebi.add(v.vjezbaId);
  const vlastite = tablica('vlastiteVjezbe', ovdje.vlastite, oblak.vlastite, (id) => uUpotrebi.has(id));

  // Badges: the first time each was earned, unless it was taken back since or its workout is gone.
  const znacke: Strana['znacke'] = new Map();
  for (const id of new Set([...oblak.znacke.keys(), ...ovdje.znacke.keys()])) {
    const vrijede = [oblak.znacke.get(id), ovdje.znacke.get(id)].filter((x) => !!x
      && !(x.trening && !treninzi.has(x.trening))
      && Date.parse(x.z.datum) >= (obrisano.get(`znacke|${id}`) ?? 0)) as { z: OsvojenaZnacka; trening?: string }[];
    if (!vrijede.length) continue;
    const v = vrijede.reduce((m, x) => (x.z.datum < m.z.datum ? x : m));
    znacke.set(id, v);
    if (v !== oblak.znacke.get(id)) slati = slati || v.z.datum !== oblak.znacke.get(id)?.z.datum;
  }

  const profil = spojiProfil(ovdje.profil, oblak.profil, izjednaceno);
  if (!isto(profil, oblak.profil)) slati = true;

  for (const [k, v] of obrisano) if (v < sada - TRAG_MS) obrisano.delete(k);
  return { strana: { profil, plan, vlastite, treninzi, mjerenja, testovi, tjedniXp, znacke, obrisano }, slati, ponovno };
}

/** The profile field by field; notes, maxes, swaps and units exercise by exercise. */
export function spojiProfil(ovdje: Profil, oblak: Profil, izjednaceno: 'ovdje' | 'oblak'): Profil {
  const a = ovdje as unknown as Record<string, unknown>;
  const b = oblak as unknown as Record<string, unknown>;
  const [ia, ib] = [ovdje.izmjene ?? {}, oblak.izmjene ?? {}];
  const rez: Record<string, unknown> = {};
  /** Undefined from a side that has no such value and never removed one says nothing. */
  const biraj = (kljuc: string, x: unknown, y: unknown) => {
    const [tx, ty] = [ia[kljuc] ?? 0, ib[kljuc] ?? 0];
    if (tx !== ty) return tx > ty ? x : y;
    if (x === undefined || y === undefined) return x ?? y;
    return izjednaceno === 'ovdje' ? x : y;
  };
  for (const polje of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (polje === 'izmjene') continue;
    let v: unknown;
    if ((PO_VJEZBI as readonly string[]).includes(polje)) {
      const x = (a[polje] ?? {}) as Record<string, unknown>;
      const y = (b[polje] ?? {}) as Record<string, unknown>;
      const zajedno = Object.fromEntries([...new Set([...Object.keys(y), ...Object.keys(x)])]
        .map((k) => [k, biraj(`${polje}/${k}`, x[k], y[k])]).filter(([, z]) => z !== undefined));
      v = Object.keys(zajedno).length ? zajedno : undefined;
    } else v = biraj(polje, a[polje], b[polje]);
    if (v !== undefined) rez[polje] = v;
  }
  rez.kreirano = [ovdje.kreirano, oblak.kreirano].filter(Boolean).sort()[0] ?? oblak.kreirano;
  const kopije = [ovdje.zadnjaKopija, oblak.zadnjaKopija].filter(Boolean).sort();
  if (kopije.length) rez.zadnjaKopija = kopije.at(-1);
  const izmjene = { ...ia };
  for (const [k, t] of Object.entries(ib)) izmjene[k] = Math.max(t, izmjene[k] ?? 0);
  if (Object.keys(izmjene).length) rez.izmjene = izmjene;
  return rez as unknown as Profil;
}
