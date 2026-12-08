export type Spol = 'm' | 'z';
export type Cilj = 'snaga' | 'misici' | 'mrsavljenje' | 'zdravlje';
export type Oprema = 'teretana' | 'doma' | 'bez';
export type Zglob = 'koljeno' | 'ledja' | 'rame' | 'lakat';
export type Tema = 'auto' | 'svijetla' | 'tamna';

/** Six rank categories plus accessories that never count for rank. */
export type Kategorija = 'noge' | 'kuk' | 'potisak' | 'iznad' | 'vuca' | 'trup' | 'ostalo';
export type RangKategorija = Exclude<Kategorija, 'ostalo'>;

/** The lift whose bodyweight standards an exercise is measured against. */
export type Standard = 'bench' | 'squat' | 'deadlift' | 'ohp' | 'row' | 'pullups' | 'plank';

/** How a set is logged: weight and reps, reps only, or seconds. */
export type TipUnosa = 'kg' | 'ponavljanja' | 'vrijeme';

export type OpremaVjezbe = 'sipka' | 'bucice' | 'sprava' | 'kabel' | 'bez' | 'sipka_zgibovi' | 'kettlebell';

export interface Vjezba {
  id: string;
  naziv: string;
  kategorija: Kategorija;
  tip: TipUnosa;
  oprema: OpremaVjezbe;
  /** Joints the exercise loads heavily; used by "Nešto boli?" and by plan generation. */
  opterecuje: Zglob[];
  /** Standard to compare against; null means the exercise never counts for rank. */
  standard: Standard | null;
  /** Multiplier from this exercise's 1RM (or reps/seconds) to the standard lift's equivalent. */
  faktor: number;
  /** Weight is logged per dumbbell. */
  poRuci?: boolean;
  /** Lower-body and hip lifts progress in 5 kg steps, upper-body in 2.5 kg. */
  donjiDio?: boolean;
  vlastita?: boolean;
}

export interface Profil {
  id: 'ja';
  ime: string;
  spol: Spol;
  godinaRodjenja: number;
  visina: number;
  cilj: Cilj;
  daniTjedno: number;
  trajanje: number;
  oprema: Oprema;
  problemi: Zglob[];
  iskljuceneVjezbe: string[];
  /** Months of training before the app, so trophies and staž start from the right place. */
  stazPrijeMjeseci: number;
  tema: Tema;
  sakrijKilazu: boolean;
  kreirano: string;
  /** Exercises swapped in the plan: original id → chosen id. They survive a new plan. */
  zamjene?: Record<string, string>;
  /** Sound and vibration when a rest ends. On unless turned off. */
  zvukOdmora?: boolean;
  /** When the last backup file was made. */
  zadnjaKopija?: string;
}

export interface PlanVjezba {
  vjezbaId: string;
  serije: number;
  repMin: number;
  repMax: number;
}

export interface PlanDan {
  naziv: string;
  vjezbe: PlanVjezba[];
}

export interface Plan {
  id: 'aktivni';
  splitId: string;
  splitNaziv: string;
  dani: PlanDan[];
}

export type Ocjena = 'lako' | 'taman' | 'tesko';

export interface Trening {
  id?: number;
  datum: string; // ISO timestamp of start
  zavrseno?: string; // ISO timestamp of finish; missing while the workout is running
  danNaziv: string;
  izPlana: boolean;
  /** Exercises in the order they are done, after any swaps. */
  vjezbe: PlanVjezba[];
  zagrijavanje: boolean;
  zglobovi: boolean;
  istezanje: boolean;
  xp?: number;
}

export interface Serija {
  id?: number;
  treningId: number;
  vjezbaId: string;
  redni: number;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  zagrijavanje: boolean;
  ocjena?: Ocjena;
  datum: string;
}

export interface Mjerenje {
  id?: number;
  datum: string;
  kg?: number;
  struk?: number;
  vrat?: number;
  bokovi?: number;
}

export type TipTesta = 'milja' | '5km' | 'sklekovi';

export interface Test {
  id?: number;
  datum: string;
  tip: TipTesta;
  /** Seconds for runs, repetitions for push-ups. */
  vrijednost: number;
}

export type TipXp = 'trening' | 'dodatni' | 'zagrijavanje' | 'trup' | 'rekord' | 'tjedni_cilj' | 'mjerenje' | 'test';

export interface XpDogadaj {
  id?: number;
  datum: string;
  tip: TipXp;
  xp: number;
  treningId?: number;
}

export interface OsvojenaZnacka {
  id: string;
  datum: string;
  treningId?: number;
}
