import { VJEZBE, dostupna, misicVjezbe, zglobProblema } from '../data/vjezbe';
import type { Cilj, Oprema, Plan, PlanDan, PlanVjezba, Problem, Profil, Vjezba, Zglob } from '../types';
import { prevedi } from './jezik';

/** The split id of a plan brought in from elsewhere (notes, a sheet, another app). */
export const UVEZENO = 'uvezeno';

/** Workout length a plan takes, for a plan that wasn't built from one: about two and a half minutes a set. */
export function trajanjePlana(plan: Pick<Plan, 'dani'>): number {
  const serija = plan.dani.reduce((s, d) => s + d.vjezbe.reduce((a, v) => a + v.serije, 0), 0) / Math.max(1, plan.dani.length);
  return [30, 45, 60, 75].reduce((a, b) => (Math.abs(b - serija * 2.5) < Math.abs(a - serija * 2.5) ? b : a));
}

export type Uloga = 'glavna' | 'pomocna' | 'trup';

interface Slot {
  /** Exercise ids in order of preference; the first that fits the equipment and joints is used. */
  izbor: string[];
  uloga: Uloga;
  /** Sets, when the template wants other than 3 (heavy first lift 4, side delts 3, high-frequency splits 2). */
  serije?: number;
  /** Superset with the slot before it; together they take the time of one exercise. */
  uz?: boolean;
}

/** The slot done as a superset with the one before it. */
const sa = (s: Slot): Slot => ({ ...s, uz: true });

const gl = (izbor: string[], serije?: number): Slot => ({ izbor, uloga: 'glavna', serije });
const po = (izbor: string[], serije?: number): Slot => ({ izbor, uloga: 'pomocna', serije });
const tr = (izbor: string[]): Slot => ({ izbor, uloga: 'trup' });

// Fallback chains, best first. Each ends in something a home or bodyweight setup can still do.
const CUCANJ = ['cucanj', 'cucanj_klupa', 'hack_cucanj', 'leg_press', 'goblet_cucanj', 'iskorak_bucice', 'cucanj_tt'];
const GOBLET = ['goblet_cucanj', 'leg_press', 'cucanj_klupa', 'step_up', 'cucanj_tt'];
const PRESA = ['leg_press', 'goblet_cucanj', 'cucanj_klupa', 'step_up', 'cucanj_tt'];
const HACK = ['hack_cucanj', 'leg_press', 'goblet_cucanj', 'cucanj_klupa', 'step_up', 'cucanj_tt'];
const RDL = ['rumunjsko', 'rdl_bucice', 'hip_thrust', 'most_bucica', 'most_tt'];
const RDL_BUCICE = ['rdl_bucice', 'rumunjsko', 'most_bucica', 'most_tt'];
const GUZA = ['hip_thrust', 'most_bucica', 'most_tt'];
const STRAZNJA = ['pregib_nogu', 'rdl_bucice', 'most_tt'];
const EKSTENZIJA = ['ekstenzija_nogu'];
const LIST = ['list', 'list_tt'];
const LIST_SJEDECI = ['list_sjedeci', 'list', 'list_tt'];
const BENCH = ['bench', 'bucice_ravna', 'sprava_prsa', 'sklekovi'];
const BUCICE_RAVNA = ['bucice_ravna', 'bench', 'sprava_prsa', 'sklekovi'];
const KOSI = ['bucice_kosa', 'bench_kosi', 'smith_kosi', 'sprava_prsa', 'sklekovi'];
const SMITH_KOSI = ['smith_kosi', 'bucice_kosa', 'bench_kosi', 'sprava_prsa', 'sklekovi'];
const SPRAVA_PRSA = ['sprava_prsa', 'bucice_ravna', 'sklekovi'];
const LETENJE = ['letenje_sprava', 'letenje_kabel', 'bucice_ravna', 'sklekovi'];
const IZNAD = ['bucice_iznad', 'potisak_iznad_sprava', 'arnold', 'landmine', 'pike_sklek'];
const IZNAD_SPRAVA = ['potisak_iznad_sprava', 'bucice_iznad', 'arnold', 'landmine', 'pike_sklek'];
const VOJNICKI = ['vojnicki', 'bucice_iznad', 'potisak_iznad_sprava', 'arnold', 'landmine', 'pike_sklek'];
const ODRUCENJE = ['lateralno', 'lateralno_sprava', 'lateralno_kabel'];
const ODRUCENJE_SPRAVA = ['lateralno_sprava', 'lateralno_kabel', 'lateralno'];
const ODRUCENJE_SAJLA = ['lateralno_kabel', 'lateralno_sprava', 'lateralno'];
const ZGIBOVI = ['zgibovi', 'lat_pull', 'veslanje_bucica', 'australsko'];
const LAT = ['lat_pull', 'zgibovi', 'veslanje_bucica', 'australsko'];
const VESLANJE_OSLONAC = ['veslanje_oslonac', 'veslanje_kabel', 'veslanje_bucica', 'australsko'];
const VESLANJE_SAJLA = ['veslanje_kabel', 'veslanje_oslonac', 'veslanje_bucica', 'australsko'];
const VESLANJE_BUCICA = ['veslanje_bucica', 'veslanje_kabel', 'australsko'];
const VESLANJE_SIPKA = ['veslanje_sipka', 'veslanje_oslonac', 'veslanje_bucica', 'australsko'];
const STRAZNJE_RAME = ['obrnuto_razvlacenje', 'face_pull', 'lateralno'];
const FACE_PULL = ['face_pull', 'obrnuto_razvlacenje', 'bird_dog'];
const BICEPS = ['biceps', 'pregib_sprava', 'cekic'];
const BICEPS_KOSA = ['biceps_kosa', 'biceps', 'pregib_sprava', 'cekic'];
const CEKIC = ['cekic', 'biceps'];
const TRICEPS = ['triceps_kabel', 'triceps_iznad', 'dijamant_sklek'];
const TRICEPS_IZNAD = ['triceps_iznad_kabel', 'triceps_iznad', 'dijamant_sklek'];
const VIS = ['dead_hang'];

interface PredlozakDana {
  naziv: string;
  /** Main work first; trimmed from the end to fit the session length. Core is always kept. */
  slotovi: Slot[];
  trup: Slot[];
}

// Full body, 2 or 3 days: the plan I started with. Goblet squat and dumbbells first, easy to learn.
const FB_A: PredlozakDana = {
  naziv: prevedi('Full body A'),
  slotovi: [gl(GOBLET), po(BUCICE_RAVNA), po(VESLANJE_BUCICA), po(RDL_BUCICE), po(ODRUCENJE), po(LIST)],
  trup: [tr(['dead_bug', 'plank']), tr(['bocni_plank', 'bird_dog'])]
};
const FB_B: PredlozakDana = {
  naziv: prevedi('Full body B'),
  slotovi: [gl(PRESA), po(LAT), po(IZNAD), po(KOSI), po(STRAZNJA), po(BICEPS), po(TRICEPS), po(LIST_SJEDECI)],
  trup: [tr(['bird_dog', 'dead_bug']), tr(['pallof', 'bocni_plank'])]
};
const FB_C: PredlozakDana = {
  naziv: prevedi('Full body C'),
  slotovi: [gl(GUZA), po(SPRAVA_PRSA), po(VESLANJE_SAJLA), po(FACE_PULL), po(CEKIC), po(LIST)],
  trup: [tr(['mcgill', 'dead_bug']), tr(['obrnuti_trbusnjaci', 'plank'])]
};

// Push, Pull, Legs, Upper and Lower: my own split. A heavy first lift for 4 sets, the rest 2 hard sets,
// side delts 3 sets with many reps, calves between sets, core on leg days.
const BICEPS_SPRAVA = ['pregib_sprava', 'biceps', 'cekic'];
const PUSH: PredlozakDana = {
  naziv: prevedi('Push'),
  slotovi: [gl(SMITH_KOSI, 3), po(ODRUCENJE_SPRAVA, 3), po(LETENJE, 2), sa(po(BICEPS_SPRAVA, 2)), po(IZNAD_SPRAVA, 2), sa(po(BICEPS_KOSA, 2)), po(CEKIC, 2), po(LIST)],
  trup: []
};
const PULL: PredlozakDana = {
  naziv: prevedi('Pull'),
  slotovi: [gl(ZGIBOVI, 3), po(VESLANJE_OSLONAC, 2), po(LAT, 2), po(STRAZNJE_RAME, 2), sa(po(TRICEPS, 2)), po(TRICEPS_IZNAD, 2), po(ODRUCENJE_SPRAVA, 3), po(VIS, 3), po(LIST)],
  trup: []
};
const NOGE_30: PredlozakDana = {
  naziv: prevedi('Legs and core'),
  slotovi: [gl(HACK, 4), po(EKSTENZIJA, 2), sa(po(STRAZNJA, 2)), po(['adukcija'], 2)],
  trup: [tr(['podizanje_nogu', 'podizanje_koljena', 'obrnuti_trbusnjaci']), tr(['rotacija_kabel', 'pallof', 'bocni_plank'])]
};
const GORNJI: PredlozakDana = {
  naziv: prevedi('Upper'),
  slotovi: [gl(BENCH, 4), po(ZGIBOVI, 3), po(KOSI, 2), po(VESLANJE_SAJLA, 2), po(ODRUCENJE_SPRAVA, 3), sa(po(CEKIC, 3)), po(FACE_PULL, 2), po(BICEPS_KOSA, 2), sa(po(TRICEPS_IZNAD, 2))],
  trup: []
};
const DONJI: PredlozakDana = {
  naziv: prevedi('Lower and core'),
  slotovi: [gl(RDL, 4), po(EKSTENZIJA, 2), sa(po(STRAZNJA, 2)), po(LIST_SJEDECI, 3), po(VIS, 2)],
  trup: [tr(['trbusnjaci_sprava', 'dead_bug']), tr(['podizanje_koljena', 'podizanje_nogu', 'obrnuti_trbusnjaci']), tr(['rotacija_kabel', 'pallof', 'bocni_plank'])]
};

// Upper and lower, 4 days: the two days above plus a second pair built on the other main lifts.
const GORNJI_B: PredlozakDana = {
  naziv: prevedi('Upper B'),
  slotovi: [gl(VOJNICKI, 4), po(VESLANJE_OSLONAC, 3), po(SMITH_KOSI, 2), po(LAT, 2), po(ODRUCENJE_SAJLA, 3), po(TRICEPS, 2), po(BICEPS, 2)],
  trup: []
};
const DONJI_B: PredlozakDana = {
  naziv: prevedi('Lower and core B'),
  slotovi: [gl(CUCANJ, 4), po(GUZA, 3), po(STRAZNJA, 2), po(['adukcija'], 2), po(LIST, 3)],
  trup: [tr(['plank', 'dead_bug']), tr(['bocni_plank', 'pallof'])]
};

// Push, Pull, Legs over 3 or 6 days: each day trains its muscles fully, so 3 sets on everything.
const PUSH_B: PredlozakDana = {
  naziv: prevedi('Push B'),
  slotovi: [gl(BENCH, 4), po(IZNAD, 3), po(KOSI, 3), po(ODRUCENJE_SAJLA, 3), po(TRICEPS, 3), po(TRICEPS_IZNAD, 2)],
  trup: [tr(['plank', 'dead_bug'])]
};
const PULL_B: PredlozakDana = {
  naziv: prevedi('Pull B'),
  slotovi: [gl(VESLANJE_SIPKA, 4), po(LAT, 3), po(VESLANJE_BUCICA, 3), po(FACE_PULL, 3), po(BICEPS, 3), po(CEKIC, 2)],
  trup: [tr(['podizanje_koljena', 'podizanje_nogu', 'obrnuti_trbusnjaci'])]
};
const NOGE: PredlozakDana = {
  naziv: prevedi('Legs'),
  slotovi: [gl(CUCANJ, 4), po(RDL, 3), po(PRESA, 3), po(STRAZNJA, 3), po(LIST_SJEDECI, 3)],
  trup: [tr(['trbusnjaci_sprava', 'dead_bug']), tr(['rotacija_kabel', 'pallof', 'bocni_plank'])]
};
const PUSH_3: PredlozakDana = {
  naziv: prevedi('Push'),
  slotovi: [gl(BENCH, 4), po(SMITH_KOSI, 3), po(ODRUCENJE_SPRAVA, 3), po(IZNAD_SPRAVA, 3), po(TRICEPS, 3), po(TRICEPS_IZNAD, 2)],
  trup: [tr(['plank', 'dead_bug'])]
};
const PULL_3: PredlozakDana = {
  naziv: prevedi('Pull'),
  slotovi: [gl(ZGIBOVI, 4), po(VESLANJE_OSLONAC, 3), po(LAT, 3), po(STRAZNJE_RAME, 3), po(BICEPS_KOSA, 3), po(CEKIC, 2)],
  trup: [tr(['podizanje_koljena', 'podizanje_nogu', 'obrnuti_trbusnjaci'])]
};

export interface Split {
  id: string;
  naziv: string;
  dani: PredlozakDana[];
  opis: string;
}

export const SPLITOVI: Split[] = [
  { id: 'fb2', naziv: prevedi('Full body, 2 days'), dani: [FB_A, FB_B], opis: prevedi('For beginners and people short on time') },
  { id: 'fb3', naziv: prevedi('Full body, 3 days'), dani: [FB_A, FB_B, FB_C], opis: prevedi('The best start for most people') },
  { id: 'ppl3', naziv: prevedi('Push, Pull, Legs, 3 days'), dani: [PUSH_3, PULL_3, NOGE], opis: prevedi('One group a day, everything once a week') },
  { id: 'ul4', naziv: prevedi('Upper and lower, 4 days'), dani: [GORNJI, DONJI, GORNJI_B, DONJI_B], opis: prevedi('For intermediates, everything twice a week') },
  { id: 'pplul5', naziv: prevedi('Push, Pull, Legs + Upper and Lower, 5 days'), dani: [PUSH, PULL, NOGE_30, GORNJI, DONJI], opis: prevedi('Short, hard sessions, for those with more time') },
  { id: 'ppl6', naziv: prevedi('Push, Pull, Legs twice, 6 days'), dani: [PUSH, PULL, NOGE, PUSH_B, PULL_B, { ...NOGE_30, naziv: prevedi('Legs B') }], opis: prevedi('For experienced lifters') }
];

/** Every exercise id the templates name, so a test can catch a typo that would quietly drop a fallback. */
export const idsPredlozaka = (): string[] =>
  [...new Set([...SPLITOVI.flatMap((s) => s.dani.flatMap((d) => [...d.slotovi, ...d.trup])), ...TRUP_DOMA].flatMap((sl) => sl.izbor))];

export function splitZaDane(dani: number): Split {
  if (dani <= 2) return SPLITOVI[0];
  if (dani === 3) return SPLITOVI[1];
  if (dani === 4) return SPLITOVI[3];
  if (dani === 5) return SPLITOVI[4];
  return SPLITOVI[5];
}

/** With several goals, the one the lifting is built around: muscle or strength shape the sets; weight loss and health ride along. */
export function glavniCilj(ciljevi: Cilj[]): Cilj {
  if (ciljevi.includes('misici')) return 'misici';
  if (ciljevi.includes('snaga')) return 'snaga';
  if (ciljevi.includes('mrsavljenje')) return 'mrsavljenje';
  return 'zdravlje';
}

export function rasponPonavljanja(cilj: Cilj, uloga: Uloga, v: Vjezba, ciljevi: Cilj[] = [cilj]): [number, number] {
  // Isolation work has its own range: shoulders, calves and arms grow on more reps whatever the goal.
  if (v.raspon) return v.raspon;
  if (uloga === 'trup') return [8, 15];
  // Strength and muscle together: the main lifts a little heavier than for muscle alone, the rest in between.
  const obje = ciljevi.includes('snaga') && ciljevi.includes('misici');
  const [od, doo]: [number, number] =
    obje ? (uloga === 'glavna' ? [5, 8] : [8, 12])
    : cilj === 'snaga' ? (uloga === 'glavna' ? [4, 6] : [8, 10])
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

/** The plan's view of a profile, at its main place or at another one. */
export function kontekstIz(p: Pick<Profil, 'oprema' | 'problemi' | 'iskljuceneVjezbe' | 'zamjene'>, vlastite: Vjezba[], mjesto: Oprema = p.oprema): Kontekst {
  return { oprema: mjesto, problemi: zgloboviIz(p.problemi), iskljucene: p.iskljuceneVjezbe, vlastite, zamjene: p.zamjene };
}

export const zgloboviIz = (problemi: Problem[]): Zglob[] => [...new Set(problemi.map(zglobProblema))];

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

type ProfilPlana = Pick<Profil, 'daniTjedno' | 'trajanje' | 'cilj' | 'ciljevi' | 'oprema' | 'problemi' | 'iskljuceneVjezbe' | 'zamjene' | 'drugoMjesto' | 'trupDoma'>;

/** Core goes home only from the gym, and only when there is a home to go to. */
const trupIde = (p: ProfilPlana) => !!p.trupDoma && p.oprema === 'teretana' && !!p.drugoMjesto && p.drugoMjesto !== p.oprema;

/**
 * The plan for the main place. With "core at home" the days skip core and a short core session
 * is built for the second place instead.
 */
export function napraviPlan(p: ProfilPlana, vlastite: Vjezba[] = [], splitId?: string): Plan {
  const plan = sloziDane(p, kontekstIz(p, vlastite), splitId, !trupIde(p));
  if (!trupIde(p)) return plan;
  const k = kontekstIz(p, vlastite, p.drugoMjesto);
  const iskoristene = new Set<string>();
  const vjezbe: PlanVjezba[] = [];
  for (const slot of TRUP_DOMA) {
    const v = odaberi(slot.izbor, k, iskoristene);
    if (!v) continue;
    iskoristene.add(v.id);
    const [repMin, repMax] = rasponPonavljanja(p.cilj, 'trup', v, p.ciljevi);
    vjezbe.push({ vjezbaId: v.id, serije: 3, repMin, repMax });
  }
  return { ...plan, trup: { naziv: prevedi('Home core'), vjezbe } };
}

/** The plan's home core session: my own, about 12 minutes. */
const TRUP_DOMA: Slot[] = [tr(['mcgill', 'dead_bug', 'plank']), tr(['bird_dog', 'dead_bug']), tr(['bocni_plank', 'plank'])];

/** The same days for the second place, core included: a day at home is a whole workout. */
export function planZaMjesto(p: ProfilPlana, vlastite: Vjezba[], splitId: string | undefined, mjesto: Oprema): Plan {
  return sloziDane(p, kontekstIz(p, vlastite, mjesto), splitId, true);
}

function sloziDane(p: ProfilPlana, k: Kontekst, splitId: string | undefined, sTrupom: boolean): Plan {
  const split = SPLITOVI.find((s) => s.id === splitId) ?? splitZaDane(p.daniTjedno);
  const n = brojVjezbi(p.trajanje);
  const dani: PlanDan[] = split.dani.map((d) => {
    const iskoristene = new Set<string>();
    const vjezbe: PlanVjezba[] = [];
    // The session length counts blocks: a superset pair takes the time of one exercise.
    // A superset partner only links when the slot before it made it into the day, and never to the same muscle:
    // a fallback can turn a chest + biceps pair into biceps + biceps, and then they stay two separate exercises.
    let blokova = 0;
    let prethodna: Vjezba | null = null;
    for (const slot of d.slotovi) {
      if (!(slot.uz && prethodna) && blokova >= n) break;
      const v = odaberi(slot.izbor, k, iskoristene);
      const spojen = !!slot.uz && !!prethodna && !!v && misicVjezbe(v) !== misicVjezbe(prethodna);
      prethodna = v;
      if (!v) continue;
      iskoristene.add(v.id);
      if (!spojen) blokova++;
      const [repMin, repMax] = rasponPonavljanja(p.cilj, slot.uloga, v, p.ciljevi);
      vjezbe.push({ vjezbaId: v.id, serije: slot.serije ?? 3, repMin, repMax, ...(spojen ? { uz: true } : {}) });
    }
    const trupSlotova = !sTrupom ? 0 : p.trajanje <= 30 ? 1 : d.trup.length;
    for (const slot of d.trup.slice(0, trupSlotova)) {
      const v = odaberi(slot.izbor, k, iskoristene);
      if (!v) continue;
      iskoristene.add(v.id);
      const [repMin, repMax] = rasponPonavljanja(p.cilj, 'trup', v, p.ciljevi);
      vjezbe.push({ vjezbaId: v.id, serije: v.tip === 'vrijeme' ? 3 : 2, repMin, repMax });
    }
    return { naziv: d.naziv, vjezbe };
  });
  return { id: 'aktivni', splitId: split.id, splitNaziv: split.naziv, dani };
}

/** Everything else that fits the equipment and the joints and isn't excluded. */
const moguceUmjesto = (vjezbaId: string, k: Kontekst, bolniZglob?: Zglob) => sveVjezbe(k.vlastite).filter((v) => v.id !== vjezbaId
  && !v.rucno && dostupna(v, k.oprema) && !k.iskljucene.includes(v.id) && !opterecuje(v, bolniZglob ? [bolniZglob, ...k.problemi] : k.problemi));

/**
 * The same, best first, for when nobody is there to choose: the same exercise with other equipment, then a big lift for
 * a big lift (a pull-up by a row, not by a pullover for the same muscle) and an isolation exercise by another one for its
 * muscle, or by one where that muscle helps.
 */
export function najblize(vjezbaId: string, k: Kontekst): Vjezba[] {
  const izvorna = sveVjezbe(k.vlastite).find((v) => v.id === vjezbaId);
  if (!izvorna) return [];
  const isti = (v: Vjezba) => misicVjezbe(v) === misicVjezbe(izvorna);
  const pomaze = (v: Vjezba) => !!v.sporedni?.includes(misicVjezbe(izvorna));
  const pokret = (v: Vjezba) => v.kategorija === izvorna.kategorija;
  const ime = (v: Vjezba) => v.naziv.split(' (')[0];
  const slicnost = (v: Vjezba) => (ime(v) === ime(izvorna) ? 2 : 0) + (isti(v) ? 2 : pomaze(v) ? 1 : 0) + (pokret(v) ? 1 : 0) + (izvorna.standard && v.standard ? 2 : 0) + (!v.raspon === !izvorna.raspon ? 1 : 0);
  return moguceUmjesto(vjezbaId, k).filter((v) => isti(v) || pomaze(v) || (pokret(v) && izvorna.kategorija !== 'ostalo')).sort((a, b) => slicnost(b) - slicnost(a));
}

/**
 * Exercises that can stand in for another: same muscle (or movement group), fit the equipment, not excluded, not already in use,
 * and easy on the joints in the profile (plus the one that hurts right now, if any). Rank-carrying ones first.
 */
export function zamjene(vjezbaId: string, k: Kontekst, iskoristene: string[], bolniZglob?: Zglob): Vjezba[] {
  const izvorna = sveVjezbe(k.vlastite).find((v) => v.id === vjezbaId);
  if (!izvorna) return [];
  const moguce = moguceUmjesto(vjezbaId, k, bolniZglob).filter((v) => !iskoristene.includes(v.id));
  // The same muscle is the real stand-in; the same movement group only when no exercise for that muscle fits.
  const isti = moguce.filter((v) => misicVjezbe(v) === misicVjezbe(izvorna));
  return (isti.length ? isti : moguce.filter((v) => v.kategorija === izvorna.kategorija))
    .sort((a, b) => Number(b.standard !== null) - Number(a.standard !== null));
}

/**
 * Taking exercise i out of its place: the one after it, if it was linked to i as the head of a superset,
 * would otherwise join the superset before. It stands alone instead.
 */
export function bezVeze(vs: PlanVjezba[], i: number): PlanVjezba[] {
  return vs.map((x, j) => (j === i + 1 && x.uz && !vs[i].uz ? { ...x, uz: false } : x));
}

/**
 * One exercise of a day replaced by the first stand-in that isn't in the day already, or taken out when there is none.
 * Its sets stay; the reps too, unless the new one is counted differently or has a range of its own. A percentage of a
 * maximum means nothing without a weight, so those go with it.
 */
function zamijeniUDanu(d: PlanDan, i: number, izbor: Vjezba[], p: Pick<Profil, 'cilj' | 'ciljevi'>, stara: Vjezba | undefined, trup: boolean): PlanDan {
  const nova = izbor.find((v) => !d.vjezbe.some((x) => x.vjezbaId === v.id));
  if (!nova) return { ...d, vjezbe: bezVeze(d.vjezbe, i).filter((_, j) => j !== i) };
  const svojRaspon = nova.raspon || nova.tip !== stara?.tip;
  const [repMin, repMax] = rasponPonavljanja(p.cilj, trup || nova.kategorija === 'trup' ? 'trup' : i === 0 ? 'glavna' : 'pomocna', nova, p.ciljevi);
  const nove = (x: PlanVjezba): PlanVjezba => {
    const { posto, tjedni, amrap, dropset, ...ostalo } = x;
    return { ...(nova.tip === 'kg' ? x : ostalo), vjezbaId: nova.id, ...(svojRaspon ? { repMin, repMax } : {}) };
  };
  return { ...d, vjezbe: d.vjezbe.map((x, j) => (j === i ? nove(x) : x)) };
}

/**
 * The plan with one exercise swapped everywhere (or, without `novaId`, for the best stand-in), and nothing else touched.
 * A day that already has the chosen one stays as it is: nothing of it is lost.
 */
export function zamijeniUDanima(plan: Plan, p: Profil, vlastite: Vjezba[], staraId: string, novaId?: string): Plan {
  const sve = sveVjezbe(vlastite);
  const stara = sve.find((v) => v.id === staraId);
  const uDanu = (d: PlanDan, trup: boolean): PlanDan => {
    const i = d.vjezbe.findIndex((x) => x.vjezbaId === staraId);
    if (i < 0 || d.vjezbe.some((x) => x.vjezbaId === novaId)) return d;
    const izbor = novaId ? sve.filter((v) => v.id === novaId) : najblize(staraId, kontekstIz(p, vlastite, trup ? p.drugoMjesto ?? p.oprema : p.oprema));
    return zamijeniUDanu(d, i, izbor, p, stara, trup);
  };
  return { ...plan, dani: plan.dani.map((d) => uDanu(d, false)), ...(plan.trup ? { trup: uDanu(plan.trup, true) } : {}) };
}

/** An earlier plan taken up again: exercises excluded since then get a stand-in, and own ones deleted since then are gone. */
export function vratiPlanUUpotrebu(plan: Plan, p: Profil, vlastite: Vjezba[]): Plan {
  const zna = new Set(sveVjezbe(vlastite).map((v) => v.id));
  const cisti = (d: PlanDan): PlanDan => ({ ...d, vjezbe: d.vjezbe.reduce<PlanVjezba[]>((r, x, i) => (zna.has(x.vjezbaId) ? [...r, x.uz && !zna.has(d.vjezbe[i - 1]?.vjezbaId) ? { ...x, uz: false } : x] : r), []) });
  return p.iskljuceneVjezbe.reduce((pl, id) => zamijeniUDanima(pl, p, vlastite, id), { ...plan, dani: plan.dani.map(cisti), ...(plan.trup ? { trup: cisti(plan.trup) } : {}) });
}

/** A day of the plan with another place's equipment: what can't be done there gets a stand-in for the same muscle. */
export function prilagodiDan(dan: PlanDan, p: Profil, vlastite: Vjezba[], mjesto: Oprema): PlanDan {
  const sve = sveVjezbe(vlastite);
  const k = kontekstIz(p, vlastite, mjesto);
  let d = dan;
  for (const { vjezbaId } of dan.vjezbe) {
    const v = sve.find((x) => x.id === vjezbaId);
    if (v && dostupna(v, mjesto)) continue;
    d = zamijeniUDanu(d, d.vjezbe.findIndex((x) => x.vjezbaId === vjezbaId), najblize(vjezbaId, k), p, v, false);
  }
  return d;
}

/**
 * A plan's day at the second place, under its own name, so the days still go in order. The app's own split has a version
 * for that equipment; a program, or a plan made or edited by hand, has its exercises swapped one by one.
 */
export function danZaMjesto(plan: Plan, i: number, p: Profil, vlastite: Vjezba[], mjesto: Oprema): PlanDan | undefined {
  const dan = plan.dani[i];
  if (!dan) return undefined;
  const tamo = plan.uredjen || plan.programId ? undefined : planZaMjesto(p, vlastite, plan.splitId, mjesto).dani[i];
  return tamo ? { ...tamo, naziv: dan.naziv } : prilagodiDan(dan, p, vlastite, mjesto);
}
