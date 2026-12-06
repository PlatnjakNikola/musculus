import { db } from './db';
import { rekordiUTreningu } from './lib/analiza';
import { idVlastite, prepoznajVjezbu, tipIzSerija, type RezultatUvoza } from './lib/csv';
import { napraviPlan } from './lib/plan';
import { kljucTjedna } from './lib/vrijeme';
import { XP, xpZaTrening } from './lib/xp';
import { izracunajPregled, mapaVjezbi, osvojeneZnacke, type Podaci } from './stanje';
import type { Mjerenje, Ocjena, Profil, Serija, Test, Trening, Vjezba } from './types';

const sad = () => new Date().toISOString();

export async function spremiProfilIPlan(profil: Profil): Promise<void> {
  const vlastite = await db.vlastiteVjezbe.toArray();
  await db.transaction('rw', db.profil, db.plan, async () => {
    await db.profil.put(profil);
    await db.plan.put(napraviPlan(profil, vlastite));
  });
}

export async function azurirajProfil(promjene: Partial<Profil>, noviPlan = false, splitId?: string): Promise<void> {
  const stari = await db.profil.get('ja');
  if (!stari) return;
  const profil = { ...stari, ...promjene };
  await db.profil.put(profil);
  if (noviPlan) {
    const vlastite = await db.vlastiteVjezbe.toArray();
    await db.plan.put(napraviPlan(profil, vlastite, splitId));
  }
}

export async function zapocniTrening(p: Podaci, danIndex: number | null): Promise<number> {
  if (p.aktivni?.id) return p.aktivni.id;
  const dan = danIndex !== null && p.plan ? p.plan.dani[danIndex] : null;
  return (await db.treninzi.add({
    datum: sad(),
    danNaziv: dan?.naziv ?? 'Slobodni trening',
    izPlana: dan !== null,
    vjezbe: dan ? dan.vjezbe.map((v) => ({ ...v })) : [],
    zagrijavanje: false,
    zglobovi: false,
    istezanje: false
  })) as number;
}

export async function azurirajTrening(id: number, promjene: Partial<Trening>): Promise<void> {
  await db.treninzi.update(id, promjene);
}

export async function spremiSeriju(s: Omit<Serija, 'id' | 'datum'> & { id?: number }): Promise<number> {
  if (s.id) {
    await db.serije.update(s.id, s);
    return s.id;
  }
  return (await db.serije.add({ ...s, datum: sad() })) as number;
}

export async function ocijeniSeriju(id: number, ocjena: Ocjena | undefined): Promise<void> {
  await db.serije.update(id, { ocjena });
}

export async function obrisiSeriju(id: number): Promise<void> {
  await db.serije.delete(id);
}

/** Swap an exercise in the running workout, keeping its sets and reps. */
export async function zamijeniVjezbu(t: Trening, staraId: string, novaId: string): Promise<void> {
  const vjezbe = t.vjezbe.map((v) => (v.vjezbaId === staraId ? { ...v, vjezbaId: novaId } : v));
  await db.treninzi.update(t.id!, { vjezbe });
}

export async function dodajVjezbuUTrening(t: Trening, vjezbaId: string): Promise<void> {
  await db.treninzi.update(t.id!, { vjezbe: [...t.vjezbe, { vjezbaId, serije: 3, repMin: 8, repMax: 12 }] });
}

export async function odustaniOdTreninga(id: number): Promise<void> {
  await db.transaction('rw', db.treninzi, db.serije, async () => {
    await db.serije.where('treningId').equals(id).delete();
    await db.treninzi.delete(id);
  });
}

/** Finish: score XP, mark records and award new badges. Everything is stored, so the summary survives a refresh. */
export async function zavrsiTrening(p: Podaci, id: number): Promise<void> {
  const t = await db.treninzi.get(id);
  if (!t || t.zavrseno) return;
  const kraj = new Date();
  const serije = await db.serije.where('treningId').equals(id).toArray();
  const radne = serije.filter((s) => !s.zagrijavanje);
  const trajanjeMin = (kraj.getTime() - new Date(t.datum).getTime()) / 60000;

  const vjezbe = p.vjezbe;
  const sveSerije = [...p.serije.filter((s) => s.treningId !== id), ...serije];
  const rekordi = rekordiUTreningu(id, sveSerije, vjezbe);

  const danas = kraj.toDateString();
  const vecDanas = p.xp
    .filter((x) => new Date(x.datum).toDateString() === danas && x.tip !== 'tjedni_cilj')
    .reduce((a, x) => a + x.xp, 0);
  const tjedan = kljucTjedna(kraj);
  const uTjednu = p.treninzi.filter((x) => kljucTjedna(new Date(x.datum)) === tjedan).length + 1;
  const imaTrup = radne.some((s) => vjezbe.get(s.vjezbaId)?.kategorija === 'trup');

  const stavke = radne.length === 0 ? [] : xpZaTrening({
    izPlana: t.izPlana,
    trajanjeMin,
    zagrijavanjeIZglobovi: t.zagrijavanje && t.zglobovi,
    imaTrup,
    brojRekorda: rekordi.length,
    vecDanas,
    ispunjavaTjedniCilj: uTjednu === p.profil.daniTjedno
  });
  const ukupnoXp = stavke.reduce((a, s) => a + s.xp, 0);

  await db.transaction('rw', db.treninzi, db.xp, async () => {
    await db.treninzi.update(id, { zavrseno: kraj.toISOString(), xp: ukupnoXp });
    for (const s of stavke) await db.xp.add({ datum: kraj.toISOString(), tip: s.tip, xp: s.xp, treningId: id });
  });
  await dodijeliZnacke(id);
}

/** Award any badge the current data has earned and that is not stored yet. */
export async function dodijeliZnacke(treningId?: number): Promise<string[]> {
  const [profil, plan, vlastite, treninzi, serije, mjerenja, testovi, xp, znacke] = await Promise.all([
    db.profil.get('ja'), db.plan.get('aktivni'), db.vlastiteVjezbe.toArray(), db.treninzi.orderBy('datum').toArray(),
    db.serije.toArray(), db.mjerenja.orderBy('datum').toArray(), db.testovi.orderBy('datum').toArray(), db.xp.toArray(), db.znacke.toArray()
  ]);
  if (!profil) return [];
  const p: Podaci = {
    profil, plan, vlastite, vjezbe: mapaVjezbi(vlastite),
    treninzi: treninzi.filter((t) => t.zavrseno), aktivni: treninzi.find((t) => !t.zavrseno),
    serije, mjerenja, testovi, xp, znacke
  };
  const imaju = new Set(znacke.map((z) => z.id));
  const nove = osvojeneZnacke(izracunajPregled(p).kontekstZnacki).filter((id) => !imaju.has(id));
  const datum = sad();
  await db.znacke.bulkPut(nove.map((id) => ({ id, datum, treningId })));
  return nove;
}

export async function obrisiTrening(id: number): Promise<void> {
  await db.transaction('rw', db.treninzi, db.serije, db.xp, db.znacke, async () => {
    await db.serije.where('treningId').equals(id).delete();
    await db.xp.where('treningId').equals(id).delete();
    await db.treninzi.delete(id);
  });
}

export async function dodajMjerenje(m: Omit<Mjerenje, 'id'>): Promise<void> {
  const tjedan = kljucTjedna(new Date(m.datum));
  const vec = (await db.xp.toArray()).filter((x) => x.tip === 'mjerenje');
  await db.mjerenja.add(m);
  if (!vec.some((x) => kljucTjedna(new Date(x.datum)) === tjedan)) {
    await db.xp.add({ datum: m.datum, tip: 'mjerenje', xp: XP.mjerenje });
  }
  await dodijeliZnacke();
}

export async function obrisiMjerenje(id: number): Promise<void> {
  await db.mjerenja.delete(id);
}

export async function dodajTest(t: Omit<Test, 'id'>): Promise<void> {
  await db.testovi.add(t);
  await db.xp.add({ datum: t.datum, tip: 'test', xp: XP.test });
  await dodijeliZnacke();
}

export async function spremiVlastituVjezbu(v: Vjezba): Promise<void> {
  await db.vlastiteVjezbe.put({ ...v, vlastita: true });
}

/** Only exercises without saved sets can go, so history never points at a missing exercise. */
export async function obrisiVlastituVjezbu(id: string): Promise<boolean> {
  if ((await db.serije.where('vjezbaId').equals(id).count()) > 0) return false;
  await db.vlastiteVjezbe.delete(id);
  const profil = await db.profil.get('ja');
  const plan = await db.plan.get('aktivni');
  if (profil && plan?.dani.some((d) => d.vjezbe.some((v) => v.vjezbaId === id))) {
    await db.plan.put(napraviPlan(profil, await db.vlastiteVjezbe.toArray(), plan.splitId));
  }
  return true;
}

/** Bring in a Hevy or Strong history. Unknown exercises become custom ones (they never count for rank). */
export async function uvezi(r: RezultatUvoza): Promise<{ treninga: number; serija: number; preskoceno: number; nepoznate: string[] }> {
  const nepoznate = new Map<string, Vjezba>();
  let serija = 0;
  let treninga = 0;
  // Importing the same file twice must not double the history.
  const vecPostoji = new Set((await db.treninzi.toArray()).map((t) => t.datum));
  await db.transaction('rw', [db.treninzi, db.serije, db.vlastiteVjezbe], async () => {
    for (const t of r.treninzi) {
      if (vecPostoji.has(t.datum.toISOString())) continue;
      treninga++;
      const vjezbeUTreningu: string[] = [];
      const kraj = new Date(t.datum.getTime() + t.trajanjeMin * 60000);
      const id = (await db.treninzi.add({
        datum: t.datum.toISOString(), zavrseno: kraj.toISOString(), danNaziv: t.naziv, izPlana: false,
        vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, xp: 0
      })) as number;
      const redni = new Map<string, number>();
      for (const s of t.serije) {
        let vjezbaId = prepoznajVjezbu(s.vjezba);
        if (!vjezbaId) {
          vjezbaId = idVlastite(s.vjezba);
          if (!nepoznate.has(vjezbaId)) {
            const sveSerije = r.treninzi.flatMap((x) => x.serije).filter((x) => x.vjezba === s.vjezba);
            nepoznate.set(vjezbaId, { id: vjezbaId, naziv: s.vjezba, kategorija: 'ostalo', tip: tipIzSerija(sveSerije), oprema: 'bez', opterecuje: [], standard: null, faktor: 1, vlastita: true });
          }
        }
        if (!vjezbeUTreningu.includes(vjezbaId)) vjezbeUTreningu.push(vjezbaId);
        const n = (redni.get(vjezbaId) ?? 0) + 1;
        redni.set(vjezbaId, n);
        await db.serije.add({ treningId: id, vjezbaId, redni: n, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, datum: t.datum.toISOString() });
        serija++;
      }
      await db.treninzi.update(id, { vjezbe: vjezbeUTreningu.map((v) => ({ vjezbaId: v, serije: redni.get(v) ?? 3, repMin: 8, repMax: 12 })) });
    }
    const postojece = new Set((await db.vlastiteVjezbe.toArray()).map((v) => v.id));
    await db.vlastiteVjezbe.bulkPut([...nepoznate.values()].filter((v) => !postojece.has(v.id)));
  });
  await dodijeliZnacke();
  return { treninga, serija, preskoceno: r.treninzi.length - treninga, nepoznate: [...nepoznate.values()].map((v) => v.naziv) };
}

export async function obrisiSve(): Promise<void> {
  await db.delete();
  await db.open();
}
