import { VJEZBE, dostupna } from '../data/vjezbe';
import type { Cilj, Oprema, Plan, PlanDan, PlanVjezba, Profil, Vjezba, Zglob } from '../types';

type Uloga = 'glavna' | 'pomocna' | 'trup';

interface Slot {
  /** Exercise ids in order of preference. */
  izbor: string[];
  uloga: Uloga;
}

const S = {
  nogeGlavna: { izbor: ['cucanj', 'cucanj_klupa', 'hack_cucanj', 'leg_press', 'goblet_cucanj', 'iskorak_bucice', 'cucanj_tt'], uloga: 'glavna' },
  nogeLaksa: { izbor: ['goblet_cucanj', 'cucanj_klupa', 'leg_press', 'step_up', 'iskorak_bucice', 'cucanj_tt'], uloga: 'pomocna' },
  kukGlavna: { izbor: ['mrtvo', 'trap_bar', 'rumunjsko', 'rdl_bucice', 'hip_thrust', 'most_tt'], uloga: 'glavna' },
  kukPomocna: { izbor: ['rumunjsko', 'hip_thrust', 'rdl_bucice', 'most_bucica', 'most_tt'], uloga: 'pomocna' },
  potisakGlavna: { izbor: ['bench', 'bucice_ravna', 'sprava_prsa', 'sklekovi'], uloga: 'glavna' },
  potisakPomocna: { izbor: ['bucice_kosa', 'bench_kosi', 'sprava_prsa', 'sklekovi'], uloga: 'pomocna' },
  iznad: { izbor: ['vojnicki', 'bucice_iznad', 'arnold', 'landmine', 'pike_sklek'], uloga: 'glavna' },
  iznadPomocna: { izbor: ['bucice_iznad', 'landmine', 'arnold', 'pike_sklek'], uloga: 'pomocna' },
  vucaVertikalna: { izbor: ['zgibovi', 'lat_pull', 'chin_up', 'veslanje_bucica', 'australsko'], uloga: 'glavna' },
  vucaHorizontalna: { izbor: ['veslanje_sipka', 'veslanje_kabel', 'veslanje_bucica', 'australsko'], uloga: 'glavna' },
  vucaPomocna: { izbor: ['veslanje_kabel', 'veslanje_bucica', 'lat_pull', 'australsko'], uloga: 'pomocna' },
  ramenaZdravlje: { izbor: ['face_pull', 'lateralno', 'bird_dog'], uloga: 'pomocna' },
  straznjaNoge: { izbor: ['pregib_nogu', 'rdl_bucice', 'most_tt'], uloga: 'pomocna' },
  list: { izbor: ['list', 'list_tt'], uloga: 'pomocna' },
  biceps: { izbor: ['biceps', 'cekic'], uloga: 'pomocna' },
  triceps: { izbor: ['triceps_kabel', 'triceps_iznad', 'dijamant_sklek'], uloga: 'pomocna' },
  trupA: { izbor: ['plank', 'dead_bug'], uloga: 'trup' },
  trupB: { izbor: ['ab_wheel', 'podizanje_nogu', 'bocni_plank', 'bird_dog'], uloga: 'trup' },
  trupC: { izbor: ['pallof', 'bocni_plank', 'dead_bug'], uloga: 'trup' }
} satisfies Record<string, Slot>;

interface PredlozakDana {
  naziv: string;
  /** Main work first; trimmed from the end to fit the session length. Core is always kept. */
  slotovi: Slot[];
  trup: Slot[];
}

const FB_A: PredlozakDana = { naziv: 'Cijelo tijelo A', slotovi: [S.nogeGlavna, S.potisakGlavna, S.vucaHorizontalna, S.iznadPomocna, S.straznjaNoge, S.biceps], trup: [S.trupA, S.trupB] };
const FB_B: PredlozakDana = { naziv: 'Cijelo tijelo B', slotovi: [S.kukGlavna, S.potisakPomocna, S.vucaVertikalna, S.nogeLaksa, S.ramenaZdravlje, S.triceps], trup: [S.trupC, S.trupA] };
const FB_C: PredlozakDana = { naziv: 'Cijelo tijelo C', slotovi: [S.nogeLaksa, S.iznad, S.vucaPomocna, S.kukPomocna, S.potisakPomocna, S.list], trup: [S.trupB, S.trupC] };

const GORNJI_A: PredlozakDana = { naziv: 'Gornji dio A', slotovi: [S.potisakGlavna, S.vucaHorizontalna, S.iznadPomocna, S.vucaVertikalna, S.triceps, S.biceps], trup: [S.trupA] };
const DONJI_A: PredlozakDana = { naziv: 'Donji dio A', slotovi: [S.nogeGlavna, S.kukPomocna, S.nogeLaksa, S.straznjaNoge, S.list], trup: [S.trupB, S.trupC] };
const GORNJI_B: PredlozakDana = { naziv: 'Gornji dio B', slotovi: [S.iznad, S.vucaVertikalna, S.potisakPomocna, S.vucaPomocna, S.ramenaZdravlje, S.biceps], trup: [S.trupC] };
const DONJI_B: PredlozakDana = { naziv: 'Donji dio B', slotovi: [S.kukGlavna, S.nogeLaksa, S.straznjaNoge, S.list], trup: [S.trupA, S.trupB] };

const PUSH: PredlozakDana = { naziv: 'Push', slotovi: [S.potisakGlavna, S.iznad, S.potisakPomocna, S.ramenaZdravlje, S.triceps], trup: [S.trupA] };
const PULL: PredlozakDana = { naziv: 'Pull', slotovi: [S.vucaVertikalna, S.vucaHorizontalna, S.vucaPomocna, S.ramenaZdravlje, S.biceps], trup: [S.trupB] };
const LEGS: PredlozakDana = { naziv: 'Noge', slotovi: [S.nogeGlavna, S.kukPomocna, S.nogeLaksa, S.straznjaNoge, S.list], trup: [S.trupC, S.trupA] };
const PUSH_B: PredlozakDana = { ...PUSH, naziv: 'Push B', slotovi: [S.iznad, S.potisakPomocna, S.potisakGlavna, S.ramenaZdravlje, S.triceps] };
const PULL_B: PredlozakDana = { ...PULL, naziv: 'Pull B', slotovi: [S.vucaHorizontalna, S.vucaVertikalna, S.kukPomocna, S.ramenaZdravlje, S.biceps] };
const LEGS_B: PredlozakDana = { ...LEGS, naziv: 'Noge B', slotovi: [S.kukGlavna, S.nogeLaksa, S.straznjaNoge, S.list] };

export interface Split {
  id: string;
  naziv: string;
  dani: PredlozakDana[];
  opis: string;
}

export const SPLITOVI: Split[] = [
  { id: 'fb2', naziv: 'Cijelo tijelo, 2 dana', dani: [FB_A, FB_B], opis: 'Za početnike i ljude s malo vremena' },
  { id: 'fb3', naziv: 'Cijelo tijelo, 3 dana', dani: [FB_A, FB_B, FB_C], opis: 'Najbolji start za većinu ljudi' },
  { id: 'ul4', naziv: 'Gornji i donji dio, 4 dana', dani: [GORNJI_A, DONJI_A, GORNJI_B, DONJI_B], opis: 'Za srednje iskusne' },
  { id: 'pplul5', naziv: 'Push, Pull, Noge + Gornji i Donji, 5 dana', dani: [PUSH, PULL, LEGS, GORNJI_A, DONJI_B], opis: 'Za one s više vremena' },
  { id: 'ppl6', naziv: 'Push, Pull, Noge dvaput, 6 dana', dani: [PUSH, PULL, LEGS, PUSH_B, PULL_B, LEGS_B], opis: 'Za iskusne' }
];

export function splitZaDane(dani: number): Split {
  if (dani <= 2) return SPLITOVI[0];
  if (dani === 3) return SPLITOVI[1];
  if (dani === 4) return SPLITOVI[2];
  if (dani === 5) return SPLITOVI[3];
  return SPLITOVI[4];
}

function rasponPonavljanja(cilj: Cilj, uloga: Uloga, v: Vjezba): [number, number] {
  if (uloga === 'trup') return [8, 15];
  const [od, doo]: [number, number] =
    cilj === 'snaga' ? (uloga === 'glavna' ? [4, 6] : [8, 10])
      : cilj === 'misici' ? (uloga === 'glavna' ? [6, 10] : [10, 12])
        : uloga === 'glavna' ? [8, 12] : [10, 15];
  // Sets above 10 reps do not count for rank, so lifts that carry a rank stay at 10 or fewer.
  return v.standard && v.tip === 'kg' && doo > 10 ? [Math.min(od, 8), 10] : [od, doo];
}

function brojVjezbi(trajanje: number): number {
  if (trajanje <= 30) return 3;
  if (trajanje <= 45) return 4;
  if (trajanje <= 60) return 5;
  return 6;
}

export interface Kontekst {
  oprema: Oprema;
  problemi: Zglob[];
  iskljucene: string[];
  vlastite: Vjezba[];
  /** The user's own swaps in the plan: original id → chosen id. */
  zamjene?: Record<string, string>;
}

export function sveVjezbe(vlastite: Vjezba[]): Vjezba[] {
  return [...VJEZBE, ...vlastite];
}

/** Whether an exercise loads a joint that already hurts. */
const opterecuje = (v: Vjezba, zglobovi: Zglob[]) => v.opterecuje.some((z) => zglobovi.includes(z));

/**
 * First exercise from the list that the equipment allows, is not excluded and spares sore joints.
 * None when nothing fits: an empty slot is better than a sore knee.
 */
export function odaberi(izbor: string[], k: Kontekst, iskoristene: Set<string>): Vjezba | null {
  const sve = sveVjezbe(k.vlastite);
  // A swap the user chose comes first; if it no longer fits (other equipment, a sore joint), the original takes its place.
  return izbor
    .flatMap((id) => (k.zamjene?.[id] ? [k.zamjene[id], id] : [id]))
    .map((id) => sve.find((v) => v.id === id))
    .find((v): v is Vjezba => !!v && dostupna(v, k.oprema) && !k.iskljucene.includes(v.id) && !iskoristene.has(v.id) && !opterecuje(v, k.problemi)) ?? null;
}

export function napraviPlan(p: Pick<Profil, 'daniTjedno' | 'trajanje' | 'cilj' | 'oprema' | 'problemi' | 'iskljuceneVjezbe' | 'zamjene'>, vlastite: Vjezba[] = [], splitId?: string): Plan {
  const split = SPLITOVI.find((s) => s.id === splitId) ?? splitZaDane(p.daniTjedno);
  const k: Kontekst = { oprema: p.oprema, problemi: p.problemi, iskljucene: p.iskljuceneVjezbe, vlastite, zamjene: p.zamjene };
  const n = brojVjezbi(p.trajanje);
  const dani: PlanDan[] = split.dani.map((d) => {
    const iskoristene = new Set<string>();
    const vjezbe: PlanVjezba[] = [];
    for (const slot of d.slotovi) {
      if (vjezbe.length >= n) break;
      const v = odaberi(slot.izbor, k, iskoristene);
      if (!v) continue;
      iskoristene.add(v.id);
      const [repMin, repMax] = rasponPonavljanja(p.cilj, slot.uloga, v);
      vjezbe.push({ vjezbaId: v.id, serije: 3, repMin, repMax });
    }
    const trupSlotova = p.trajanje <= 30 ? 1 : d.trup.length;
    for (const slot of d.trup.slice(0, trupSlotova)) {
      const v = odaberi(slot.izbor, k, iskoristene);
      if (!v) continue;
      iskoristene.add(v.id);
      const [repMin, repMax] = rasponPonavljanja(p.cilj, 'trup', v);
      vjezbe.push({ vjezbaId: v.id, serije: v.tip === 'vrijeme' ? 3 : 2, repMin, repMax });
    }
    return { naziv: d.naziv, vjezbe };
  });
  return { id: 'aktivni', splitId: split.id, splitNaziv: split.naziv, dani };
}

/**
 * Exercises that can stand in for another: same group, fit the equipment, not excluded, not already in use,
 * and easy on the joints in the profile (plus the one that hurts right now, if any). Rank-carrying ones first.
 */
export function zamjene(vjezbaId: string, k: Kontekst, iskoristene: string[], bolniZglob?: Zglob): Vjezba[] {
  const sve = sveVjezbe(k.vlastite);
  const izvorna = sve.find((v) => v.id === vjezbaId);
  if (!izvorna) return [];
  const izbjegni = bolniZglob ? [bolniZglob, ...k.problemi] : k.problemi;
  return sve
    .filter((v) => v.id !== vjezbaId && v.kategorija === izvorna.kategorija)
    .filter((v) => dostupna(v, k.oprema) && !k.iskljucene.includes(v.id) && !iskoristene.includes(v.id))
    .filter((v) => !opterecuje(v, izbjegni))
    .sort((a, b) => Number(b.standard !== null) - Number(a.standard !== null));
}
