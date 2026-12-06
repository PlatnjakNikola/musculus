import Dexie, { type EntityTable } from 'dexie';
import type { Mjerenje, OsvojenaZnacka, Plan, Profil, Serija, Test, Trening, Vjezba, XpDogadaj } from './types';

/** Everything lives on the device, in IndexedDB. No account, no server. */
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
  }
}

export const db = new Baza();
