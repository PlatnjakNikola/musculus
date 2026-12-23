import Dexie, { type EntityTable, type Transaction } from 'dexie';
import { dodajOznake, noviUid, OZNACENE, promijenjenaPolja } from './lib/oznake';
import { oznaciPromjenu } from './lib/racun';
import type { Kopija } from './lib/kopija';
import type { Mjerenje, OsvojenaZnacka, Plan, Profil, Serija, Test, Trening, Vjezba, XpDogadaj } from './types';

/** Something deleted here, so the other phone deletes it too instead of bringing it back. */
export interface Obrisano {
  /** 'table|mark' */
  kljuc: string;
  kad: number;
}

/** Both sides as they were before the first merge with the cloud, kept for a month. */
export interface Pohrana {
  id: 'prije-spajanja';
  kad: number;
  ovdje?: Kopija;
  oblak?: Kopija;
}

/** Everything lives on the device, in IndexedDB. Works with no account and no server. */
export class Baza extends Dexie {
  profil!: EntityTable<Profil, 'id'>;
  plan!: EntityTable<Plan, 'id'>;
  vlastiteVjezbe!: EntityTable<Vjezba, 'id'>;
  treninzi!: EntityTable<Trening, 'id'>;
  serije!: EntityTable<Serija, 'id'>;
  mjerenja!: EntityTable<Mjerenje, 'id'>;
  testovi!: EntityTable<Test, 'id'>;
  xp!: EntityTable<XpDogadaj, 'id'>;
  znacke!: EntityTable<OsvojenaZnacka, 'id'>;
  obrisano!: EntityTable<Obrisano, 'kljuc'>;
  pohrana!: EntityTable<Pohrana, 'id'>;

  constructor(ime = 'rangiraj') {
    super(ime);
    this.version(1).stores({
      profil: 'id',
      plan: 'id',
      vlastiteVjezbe: 'id',
      treninzi: '++id, datum, zavrseno',
      serije: '++id, treningId, vjezbaId, datum',
      mjerenja: '++id, datum',
      testovi: '++id, datum, tip',
      xp: '++id, datum, treningId',
      znacke: 'id'
    });
    // Two phones: every record gets a permanent mark (lib/oznake), and deleting leaves a trace.
    this.version(2).stores({ obrisano: 'kljuc', pohrana: 'id' }).upgrade(async (tx) => {
      // Not changes by the user: stamped as such, the phone updated last would win over the other one everywhere.
      tihe.add(tx);
      for (const t of OZNACENE) await tx.table(t).bulkPut(dodajOznake(t, await tx.table(t).toArray()));
    });
    this.biljezi();
  }

  /**
   * Every write by the user is stamped here, in one place, so no screen can forget it: a new record gets its mark, a
   * changed one the time of the change (the profile one per field), and the account hears there is something to save.
   * Writes in a transaction marked with `bezBiljezenja` (a restore, a merge) are left as they are.
   */
  private biljezi() {
    const oznacene = new Set<string>(OZNACENE);
    for (const t of [this.profil, this.plan, this.vlastiteVjezbe, this.treninzi, this.serije, this.mjerenja, this.testovi, this.xp, this.znacke] as Dexie.Table[]) {
      t.hook('creating', (_kljuc, novi, trans) => {
        if (jeTiha(trans)) return;
        javi(trans);
        if (oznacene.has(t.name) && !(novi.uid && cuvaOznake.has(trans))) novi.uid = noviUid();
        // The first plan and profile carry no time: answers to the first questions never win over a phone in use.
        if (oznacene.has(t.name) || t.name === 'vlastiteVjezbe') novi.izmjena = Date.now();
      });
      t.hook('updating', (promjene, _kljuc, stari, trans) => {
        if (jeTiha(trans) || Object.keys(promjene).length === 0) return undefined;
        const kad = Date.now();
        if (t.name === 'profil') {
          const polja = promijenjenaPolja(stari, promjene as Record<string, unknown>);
          if (polja.length) javi(trans);
          return { izmjene: { ...stari.izmjene, ...Object.fromEntries(polja.map((p) => [p, kad])) } };
        }
        javi(trans);
        if (oznacene.has(t.name)) return { uid: stari.uid ?? novaOznaka(t.name, stari), izmjena: kad };
        return t.name === 'plan' || t.name === 'vlastiteVjezbe' ? { izmjena: kad } : undefined;
      });
      t.hook('deleting', (_kljuc, _stari, trans) => { if (!jeTiha(trans)) javi(trans); });
    }
  }
}

/** The mark a record without one gets anywhere (a phone that skipped the upgrade, a test that wrote straight in). */
function novaOznaka(tablica: string, zapis: object): string {
  const [z] = dodajOznake(tablica as (typeof OZNACENE)[number], [{ ...zapis }]) as { uid?: string }[];
  return z.uid!;
}

const tihe = new WeakSet<Transaction>();
const cuvaOznake = new WeakSet<Transaction>();
const javljene = new WeakSet<Transaction>();

function jeTiha(t: Transaction): boolean {
  for (let x: Transaction | undefined = t; x; x = (x as { parent?: Transaction }).parent) if (tihe.has(x)) return true;
  return false;
}

function javi(t: Transaction) {
  if (javljene.has(t)) return;
  javljene.add(t);
  // Now, so closing the app right after a tap can't lose the note, and again once it's written, for a save on its way.
  oznaciPromjenu();
  t.on('complete', oznaciPromjenu);
}

/** Called first inside a transaction: its writes keep the marks and times they come with. */
export function bezBiljezenja(): void {
  tihe.add(Dexie.currentTransaction);
}

/** Called first inside a transaction: new records keep a mark they come with (the same file imported on two phones). */
export function zadrziOznake(): void {
  cuvaOznake.add(Dexie.currentTransaction);
}

export const db = new Baza();
