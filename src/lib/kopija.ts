/** A backup is every table as it is, in one JSON file. Ids are kept, so sets still point at their workouts. */
export const VERZIJA_KOPIJE = 1;
export const TABLICE = ['profil', 'plan', 'vlastiteVjezbe', 'treninzi', 'serije', 'mjerenja', 'testovi', 'xp', 'znacke'] as const;
export type Tablica = (typeof TABLICE)[number];

export interface Kopija {
  aplikacija: 'rangiraj';
  verzija: number;
  napravljena: string;
  podaci: Record<Tablica, unknown[]>;
}

/** Checks a backup file before anything is replaced. Errors are written for the user. */
export function procitajKopiju(tekst: string): Kopija {
  let k: Partial<Kopija> | null;
  try {
    k = JSON.parse(tekst);
  } catch {
    throw new Error('Ovo nije datoteka sigurnosne kopije.');
  }
  if (!k || k.aplikacija !== 'rangiraj' || typeof k.podaci !== 'object' || k.podaci === null) throw new Error('Ovo nije sigurnosna kopija ove aplikacije.');
  if (typeof k.verzija !== 'number' || k.verzija > VERZIJA_KOPIJE) throw new Error('Kopija je iz novije verzije aplikacije. Osvježi aplikaciju pa pokušaj ponovo.');
  const podaci = k.podaci as Record<string, unknown>;
  const profil = podaci.profil as { id?: unknown }[] | undefined;
  if (TABLICE.some((t) => !Array.isArray(podaci[t])) || profil?.length !== 1 || profil[0]?.id !== 'ja') {
    throw new Error('Kopija je oštećena ili nepotpuna.');
  }
  return k as Kopija;
}

export const imeKopije = (datum = new Date()) => `gorila-kopija-${datum.toISOString().slice(0, 10)}.json`;
