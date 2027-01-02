import { danasKljuc } from './vrijeme';
import { prevedi } from './jezik';

/** A backup is every table as it is, in one JSON file. Ids are kept, so sets still point at their workouts. */
export const VERZIJA_KOPIJE = 1;
export const TABLICE = ['profil', 'plan', 'vlastiteVjezbe', 'treninzi', 'serije', 'mjerenja', 'testovi', 'xp', 'znacke'] as const;
export type Tablica = (typeof TABLICE)[number];

export interface Kopija {
  aplikacija: 'rangiraj';
  verzija: number;
  napravljena: string;
  podaci: Record<Tablica, unknown[]>;
  /** What was deleted and when ('table|mark' → ms), so another phone deletes it too. Missing in older backups. */
  obrisano?: Record<string, number>;
}

/** Checks a backup file before anything is replaced. Errors are written for the user. */
export function procitajKopiju(tekst: string): Kopija {
  let k: Partial<Kopija> | null;
  try {
    k = JSON.parse(tekst);
  } catch {
    throw new Error(prevedi('This isn\'t a backup file.'));
  }
  return provjeriKopiju(k);
}

/** The same checks for a backup that is already an object (the cloud copy). */
export function provjeriKopiju(k: Partial<Kopija> | null): Kopija {
  if (!k || k.aplikacija !== 'rangiraj' || typeof k.podaci !== 'object' || k.podaci === null) throw new Error(prevedi('This isn\'t a backup from this app.'));
  if (typeof k.verzija !== 'number' || k.verzija > VERZIJA_KOPIJE) throw new Error(prevedi('This backup is from a newer version of the app. Refresh the app and try again.'));
  const podaci = k.podaci as Record<string, unknown>;
  const profil = podaci.profil as { id?: unknown }[] | undefined;
  if (TABLICE.some((t) => !Array.isArray(podaci[t])) || profil?.length !== 1 || profil[0]?.id !== 'ja') {
    throw new Error(prevedi('The backup is damaged or incomplete.'));
  }
  return k as Kopija;
}

export const imeKopije = (datum = new Date()) => `musculus-backup-${danasKljuc(datum)}.json`;
