import Dexie, { type EntityTable } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';
import { uidTreninga } from './oznake';
import type { Trening } from '../types';
import { prevedi } from './jezik';

/**
 * Photos of workouts. In a database of their own, so no backup, no cloud copy and no merge of two phones can ever pick
 * one up: a photo never leaves the phone by itself.
 */
export interface SlikaTreninga {
  /** The permanent mark of its workout (lib/oznake), the same after a backup is restored. */
  trening: string;
  /** Bytes, not a Blob: older Safari loses blobs kept in a database. */
  podaci: ArrayBuffer;
  vrsta: string;
  kad: number;
}

class BazaSlika extends Dexie {
  slike!: EntityTable<SlikaTreninga, 'trening'>;
  constructor() {
    super('musculus-slike');
    this.version(1).stores({ slike: 'trening' });
  }
}
const baza = new BazaSlika();

type Oznacen = Pick<Trening, 'uid' | 'datum'>;
const kljuc = (t: Oznacen) => t.uid ?? uidTreninga(t);

/** The longer side of a kept photo, in pixels: sharp on any phone, a few hundred kilobytes each. */
const NAJDULJA = 1600;

/** The size a photo is kept in. Never made bigger. */
export function velicinaSlike(sirina: number, visina: number, najvise = NAJDULJA): [number, number] {
  const k = Math.min(1, najvise / Math.max(sirina, visina));
  return [Math.max(1, Math.round(sirina * k)), Math.max(1, Math.round(visina * k))];
}

/** Turned the right way up and made smaller. Drawn anew, it also loses where and with what it was taken. */
async function pripremi(datoteka: Blob): Promise<Blob> {
  const url = URL.createObjectURL(datoteka);
  try {
    const slika = new Image();
    slika.src = url;
    await slika.decode();
    const platno = document.createElement('canvas');
    [platno.width, platno.height] = velicinaSlike(slika.naturalWidth, slika.naturalHeight);
    platno.getContext('2d')!.drawImage(slika, 0, 0, platno.width, platno.height);
    return await new Promise<Blob>((da, ne) => platno.toBlob((b) => (b ? da(b) : ne(new Error(prevedi('No picture')))), 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Keeps a photo with its workout, in place of the one before it. */
export async function spremiSliku(t: Oznacen, datoteka: Blob): Promise<void> {
  const b = await pripremi(datoteka);
  await baza.slike.put({ trening: kljuc(t), podaci: await b.arrayBuffer(), vrsta: b.type, kad: Date.now() });
  // Asks the phone not to clear the app's data when it runs out of room. It answers by itself or not at all.
  void navigator.storage?.persist?.().catch(() => undefined);
}

export const obrisiSliku = (t: Oznacen): Promise<void> => baza.slike.delete(kljuc(t)).catch(() => undefined);
export const obrisiSveSlike = (): Promise<void> => baza.slike.clear().catch(() => undefined);

/**
 * Lets go of photos whose workout is gone: deleted on the other phone, replaced by a backup or by another account.
 * The state from before a merge can still be brought back for a month, so its photos wait as long.
 */
export async function pocistiSlike(): Promise<void> {
  try {
    const kljucevi = await baza.slike.toCollection().primaryKeys();
    if (!kljucevi.length) return;
    const zivi = new Set((await db.treninzi.toArray()).map(kljuc));
    for (const x of await db.pohrana.toArray()) for (const k of [x.ovdje, x.oblak]) for (const t of (k?.podaci.treninzi ?? []) as Trening[]) zivi.add(kljuc(t));
    await baza.slike.bulkDelete(kljucevi.filter((k) => !zivi.has(k)));
  } catch {
    // Storage blocked, or a phone without room: next time.
  }
}

export interface Slika { url: string; blob: Blob }

/** The photo of a workout: undefined while it's being read, null when there is none. */
export function useSlika(t: Oznacen | undefined): Slika | null | undefined {
  const k = t && kljuc(t);
  const zapis = useLiveQuery(() => (k ? baza.slike.get(k).then((x) => x ?? null, () => null) : null), [k]);
  const [slika, setSlika] = useState<Slika | null | undefined>(undefined);
  useEffect(() => {
    if (!zapis) { setSlika(zapis); return; }
    const blob = new Blob([zapis.podaci], { type: zapis.vrsta });
    const url = URL.createObjectURL(blob);
    setSlika({ url, blob });
    // The picture before it stays on the screen until the new one is drawn.
    return () => { setTimeout(() => URL.revokeObjectURL(url), 2000); };
  }, [zapis]);
  return slika;
}
