import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { VJEZBE } from './data/vjezbe';
import { db } from './db';
import {
  najboljiStandardi,
  najslabija,
  rangoviKategorija,
  ukupniRang,
  PROZOR_DANA,
  type RangKategorije
} from './lib/analiza';
import { bodoviTesta } from './lib/kondicija';
import { rangIzBodova, type RangInfo } from './lib/rang';
import { omjerStrukVisina, prosjekKilaze, prvaVrijednost, zadnjaVrijednost } from './lib/tijelo';
import { dob, kljucTjedna, nizTjedana, stazMjeseci } from './lib/vrijeme';
import { ZNACKE, type ZnackaKontekst } from './lib/znacke';
import type { Mjerenje, OsvojenaZnacka, Plan, Profil, RangKategorija, Serija, Test, TipTesta, Trening, Vjezba, XpDogadaj } from './types';

export interface Podaci {
  profil: Profil;
  plan: Plan | undefined;
  vjezbe: Map<string, Vjezba>;
  vlastite: Vjezba[];
  treninzi: Trening[]; // finished, oldest first
  aktivni: Trening | undefined;
  serije: Serija[];
  mjerenja: Mjerenje[];
  testovi: Test[];
  xp: XpDogadaj[];
  znacke: OsvojenaZnacka[];
}

export function mapaVjezbi(vlastite: Vjezba[]): Map<string, Vjezba> {
  return new Map([...VJEZBE, ...vlastite].map((v) => [v.id, v]));
}

/** Loads everything; null while loading, undefined profil means onboarding is needed. */
export function usePodaci(): Podaci | null | 'nema-profila' {
  const r = useLiveQuery(async () => {
    const [profil, plan, vlastite, treninzi, serije, mjerenja, testovi, xp, znacke] = await Promise.all([
      db.profil.get('ja'),
      db.plan.get('aktivni'),
      db.vlastiteVjezbe.toArray(),
      db.treninzi.orderBy('datum').toArray(),
      db.serije.toArray(),
      db.mjerenja.orderBy('datum').toArray(),
      db.testovi.orderBy('datum').toArray(),
      db.xp.toArray(),
      db.znacke.toArray()
    ]);
    return { profil, plan, vlastite, treninzi, serije, mjerenja, testovi, xp, znacke };
  });
  return useMemo(() => {
    if (!r) return null;
    if (!r.profil) return 'nema-profila';
    return {
      profil: r.profil,
      plan: r.plan,
      vjezbe: mapaVjezbi(r.vlastite),
      vlastite: r.vlastite,
      treninzi: r.treninzi.filter((t) => t.zavrseno),
      aktivni: r.treninzi.find((t) => !t.zavrseno),
      serije: r.serije,
      mjerenja: r.mjerenja,
      testovi: r.testovi,
      xp: r.xp,
      znacke: r.znacke
    };
  }, [r]);
}

export interface Pregled {
  kilaza: number | null;
  dob: number;
  kategorije: Partial<Record<RangKategorija, RangKategorije>>;
  ukupno: RangInfo | null;
  najslabija: RangKategorije | null;
  kondicija: { ukupno: RangInfo | null; testovi: Partial<Record<TipTesta, { vrijednost: number; info: RangInfo }>> };
  niz: number;
  staz: number;
  ovajTjedan: number;
  daniOvajTjedan: number[]; // 0 = Monday
  xpOvajTjedan: number;
  sljedeciDan: number;
  kontekstZnacki: ZnackaKontekst;
}

export function izracunajPregled(p: Podaci, sada = new Date()): Pregled {
  const kilaza = prosjekKilaze(p.mjerenja);
  const godine = dob(p.profil.godinaRodjenja, sada);
  const serijeZavrsenih = serijeGotovih(p);
  const kategorije = rangoviKategorija(serijeZavrsenih, p.vjezbe, p.profil, kilaza, sada);
  const ukupno = ukupniRang(kategorije);

  const od = new Date(sada.getTime() - PROZOR_DANA * 864e5);
  const testovi: Pregled['kondicija']['testovi'] = {};
  for (const t of p.testovi) {
    if (new Date(t.datum) < od) continue;
    const b = bodoviTesta(t.tip, t.vrijednost, p.profil.spol, godine);
    if (!testovi[t.tip] || b > testovi[t.tip]!.info.bodovi) testovi[t.tip] = { vrijednost: t.vrijednost, info: rangIzBodova(b) };
  }
  const tv = Object.values(testovi);
  const kondicija = { ukupno: tv.length ? rangIzBodova(tv.reduce((a, t) => a + t!.info.bodovi, 0) / tv.length) : null, testovi };

  const datumi = p.treninzi.map((t) => new Date(t.datum));
  const tjedan = kljucTjedna(sada);
  const ovaj = p.treninzi.filter((t) => kljucTjedna(new Date(t.datum)) === tjedan);
  const daniOvajTjedan = [...new Set(ovaj.map((t) => (new Date(t.datum).getDay() + 6) % 7))];
  const xpOvajTjedan = p.xp.filter((x) => kljucTjedna(new Date(x.datum)) === tjedan).reduce((a, x) => a + x.xp, 0);

  const izPlana = p.treninzi.filter((t) => t.izPlana).length;
  const sljedeciDan = p.plan ? izPlana % p.plan.dani.length : 0;

  const struk = zadnjaVrijednost(p.mjerenja, 'struk');
  const prviStruk = prvaVrijednost(p.mjerenja, 'struk');
  const najboljiTest: ZnackaKontekst['najboljiTest'] = {};
  for (const t of p.testovi) {
    if (t.tip === 'sklekovi') najboljiTest.sklekovi = Math.max(najboljiTest.sklekovi ?? 0, t.vrijednost);
    else najboljiTest[t.tip] = Math.min(najboljiTest[t.tip] ?? Infinity, t.vrijednost);
  }
  const tjedniCiljIspunjen = (() => {
    const poTjednu = new Map<string, number>();
    for (const t of p.treninzi) poTjednu.set(kljucTjedna(new Date(t.datum)), (poTjednu.get(kljucTjedna(new Date(t.datum))) ?? 0) + 1);
    return [...poTjednu.values()].some((n) => n >= p.profil.daniTjedno);
  })();
  const niz = nizTjedana(datumi, sada).tjedana;

  const kontekstZnacki: ZnackaKontekst = {
    brojTreninga: p.treninzi.length,
    treninziSaZagrijavanjem: p.treninzi.filter((t) => t.zagrijavanje && t.zglobovi).length,
    nizTjedana: niz,
    tjedniCiljIspunjen,
    imaMjerenjeStruka: struk !== null,
    strukPad: struk !== null && prviStruk !== null ? prviStruk - struk : null,
    omjerStrukVisina: struk !== null ? omjerStrukVisina(struk, p.profil.visina) : null,
    najbolje: najboljiStandardi(serijeZavrsenih, p.vjezbe),
    kilaza,
    najboljiTest,
    bodoviSnage: ukupno?.bodovi ?? null,
    bodoviKondicije: kondicija.ukupno?.bodovi ?? null
  };

  return {
    kilaza,
    dob: godine,
    kategorije,
    ukupno,
    najslabija: najslabija(kategorije),
    kondicija,
    niz,
    staz: stazMjeseci(datumi, p.profil.stazPrijeMjeseci),
    ovajTjedan: ovaj.length,
    daniOvajTjedan,
    xpOvajTjedan,
    sljedeciDan,
    kontekstZnacki
  };
}

/** Sets that belong to finished workouts (the running one does not count yet). */
export function serijeGotovih(p: Pick<Podaci, 'serije' | 'aktivni'>): Serija[] {
  return p.aktivni ? p.serije.filter((s) => s.treningId !== p.aktivni!.id) : p.serije;
}

export function osvojeneZnacke(k: ZnackaKontekst): string[] {
  return ZNACKE.filter((z) => z.osvojena(k)).map((z) => z.id);
}
