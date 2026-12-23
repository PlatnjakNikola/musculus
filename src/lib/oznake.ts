import type { Mjerenje, Profil, Serija, Test, Trening } from '../types';

/**
 * The permanent marks two phones recognise the same record by. Ids in the database are numbers each phone hands out on
 * its own, so workout 12 on one is not workout 12 on the other; `uid` is the same on both.
 */

/** A mark for something made just now. */
export function noviUid(): string {
  return [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
}

/** A short mark made from what the record says (53-bit hash): the same text gives the same mark on every phone. */
export function uidIz(tekst: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < tekst.length; i++) {
    const c = tekst.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return `s${(4294967296 * (2097151 & b) + (a >>> 0)).toString(36)}`;
}

export const uidTreninga = (t: Pick<Trening, 'datum'>) => uidIz(`t|${t.datum}`);
export const uidSerije = (s: Pick<Serija, 'datum' | 'vjezbaId' | 'redni'>) => uidIz(`s|${s.datum}|${s.vjezbaId}|${s.redni}`);

/** What records from before the marks are told apart by: when they were made, which no edit ever changes. */
const STARE = {
  treninzi: (x: unknown) => uidTreninga(x as Trening),
  serije: (x: unknown) => uidSerije(x as Serija),
  mjerenja: (x: unknown) => uidIz(`m|${(x as Mjerenje).datum}`),
  testovi: (x: unknown) => uidIz(`o|${(x as Test).datum}|${(x as Test).tip}`)
};
export type OznacenaTablica = keyof typeof STARE;
export const OZNACENE = Object.keys(STARE) as OznacenaTablica[];

/**
 * Gives a mark to every record without one, and a new one to a record that repeats a mark. Two phones with the same old
 * history get the same marks, because they are made from it, in the order it was written. Returns the records changed.
 */
export function dodajOznake<T extends { id?: number; uid?: string }>(tablica: OznacenaTablica, redci: T[]): T[] {
  const zauzete = new Set<string>();
  const promijenjeni: T[] = [];
  for (const r of [...redci].sort((a, b) => (a.id ?? 0) - (b.id ?? 0))) {
    const osnova = r.uid || STARE[tablica](r);
    let uid = osnova;
    for (let n = 2; zauzete.has(uid); n++) uid = `${osnova}-${n}`;
    zauzete.add(uid);
    if (r.uid === uid) continue;
    r.uid = uid;
    promijenjeni.push(r);
  }
  return promijenjeni;
}

/** Fields of the profile that hold one value per exercise: two phones can each add a note and both stay. */
export const PO_VJEZBI = ['zamjene', 'maksimumi', 'biljeske', 'jedinicaVjezbi'] as const;
const poVjezbi = (polje: string) => (PO_VJEZBI as readonly string[]).includes(polje);

const isto = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Which parts of the profile a write changes, as 'field' or 'field/exercise'. `promjene` is Dexie's list of changes, by path. */
export function promijenjenaPolja(stari: Partial<Profil>, promjene: Record<string, unknown>): string[] {
  const s = stari as Record<string, unknown>;
  const rez = new Set<string>();
  for (const [put, vrijednost] of Object.entries(promjene)) {
    const [polje, ...dalje] = put.split('.');
    if (polje === 'izmjene' || polje === 'id') continue;
    if (!poVjezbi(polje)) {
      if (dalje.length || !isto(s[polje], vrijednost)) rez.add(polje);
      continue;
    }
    if (dalje.length) {
      rez.add(`${polje}/${dalje.join('.')}`);
      continue;
    }
    const prije = (s[polje] ?? {}) as Record<string, unknown>;
    const poslije = (vrijednost ?? {}) as Record<string, unknown>;
    for (const k of new Set([...Object.keys(prije), ...Object.keys(poslije)])) if (!isto(prije[k], poslije[k])) rez.add(`${polje}/${k}`);
  }
  return [...rez];
}
