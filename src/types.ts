export type Spol = 'm' | 'z';
export type Cilj = 'snaga' | 'misici' | 'mrsavljenje' | 'zdravlje';
export type Oprema = 'teretana' | 'doma' | 'bez';
/** Joints an exercise loads. 'ledja' is the lower back. */
export type Zglob = 'koljeno' | 'ledja' | 'kuk' | 'gleznjac' | 'rame' | 'lakat' | 'zapesce';
/** What the user can mark as sore: a joint, or one knee. A plain 'koljeno' (older profiles) means both. */
export type Problem = Zglob | 'koljeno_l' | 'koljeno_d';
export type Tema = 'auto' | 'svijetla' | 'tamna';

/** The muscle an exercise mainly works, for finding and grouping exercises. Rank still goes by movement (Kategorija). */
export type Misic =
  | 'prsa'
  | 'lats' | 'gornja_ledja' | 'donja_ledja'
  | 'prednje_rame' | 'bocno_rame' | 'straznje_rame'
  | 'biceps' | 'triceps' | 'podlaktice'
  | 'kvadriceps' | 'loza' | 'gluteus' | 'listovi' | 'aduktori' | 'abduktori'
  | 'trbuh' | 'kosi';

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
  /** Main muscle; custom exercises from before muscles existed fall back to their category. */
  misic?: Misic;
  tip: TipUnosa;
  oprema: OpremaVjezbe;
  /** Joints the exercise loads heavily: the plan leaves it out for anyone sore there. */
  opterecuje: Zglob[];
  /** Joints it loads moderately: the plan may keep it, and the workout shows a short tip. */
  oprez?: Zglob[];
  /** Can be done with help (a band or an assisted machine): the set also logs kilos of help. */
  pomoc?: boolean;
  /** Done one side at a time, so a weaker side can lead. */
  jednostrano?: boolean;
  /** Fixed rep range for isolation work, whatever the goal (small muscles like more reps). */
  raspon?: [number, number];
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
  /** Main place: the plan is built for it. */
  oprema: Oprema;
  /** A second place (usually home); the day's workout can be switched to it on Danas. */
  drugoMjesto?: Oprema;
  /** Core is done at home as its own short session, not at the end of gym days. */
  trupDoma?: boolean;
  problemi: Problem[];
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
  /** Exercises whose joint tip the user chose to stop seeing. */
  skriveniSavjeti?: string[];
}

export interface PlanVjezba {
  vjezbaId: string;
  serije: number;
  repMin: number;
  repMax: number;
  /** Done as a superset with the exercise before it: one set of each, then the rest. */
  uz?: boolean;
  /** After the last set, one more with about 20 % less weight, to failure. */
  dropset?: boolean;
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
  /** The short core session done at home, when the profile asks for it. */
  trup?: PlanDan;
  /** Changed by hand in the plan editor; building it again from the profile loses those changes. */
  uredjen?: boolean;
}

export type Ocjena = 'lako' | 'taman' | 'tesko';

export interface Trening {
  id?: number;
  datum: string; // ISO timestamp of start
  zavrseno?: string; // ISO timestamp of finish; missing while the workout is running
  danNaziv: string;
  izPlana: boolean;
  /** Where it was done, when not at the main place. */
  mjesto?: Oprema;
  /** 'trup' is the short core session at home: small XP, not a workout for the weekly goal. */
  vrsta?: 'trup';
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
  /** Kilos of help on an assisted set (band or machine); less help is progress. */
  pomoc?: number;
  zagrijavanje: boolean;
  /** The drop set after the last planned set: lighter, to failure, does not move the progression. */
  drop?: boolean;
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
