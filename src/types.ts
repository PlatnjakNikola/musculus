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
  | 'trbuh' | 'kosi'
  | 'trapez' | 'tibijalis'
  /** Not a muscle: running, rowing machine, sports. Kept off the muscle map and the sets per muscle. */
  | 'kardio';

/** Six rank categories plus accessories that never count for rank. */
export type Kategorija = 'noge' | 'kuk' | 'potisak' | 'iznad' | 'vuca' | 'trup' | 'ostalo';
export type RangKategorija = Exclude<Kategorija, 'ostalo'>;

/** The lift whose bodyweight standards an exercise is measured against. */
export type Standard = 'bench' | 'squat' | 'deadlift' | 'ohp' | 'row' | 'pullups' | 'plank';

/** How a set is logged: weight and reps, reps only, or seconds. */
export type TipUnosa = 'kg' | 'ponavljanja' | 'vrijeme';
/** What weights are typed and shown in; they are always saved in kilos. */
export type Jedinica = 'kg' | 'lbs';

export type OpremaVjezbe = 'sipka' | 'bucice' | 'sprava' | 'kabel' | 'bez' | 'sipka_zgibovi' | 'kettlebell';

export interface Vjezba {
  id: string;
  naziv: string;
  kategorija: Kategorija;
  /** Main muscle; custom exercises from before muscles existed fall back to their category. */
  misic?: Misic;
  /** Muscles that also work, most involved first. They count half a set each on the muscle map. */
  sporedni?: Misic[];
  /** A stretch, mobility drill or yoga pose: logged as a hold, never counted as sets for a muscle. */
  istezanje?: boolean;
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
  /** Only when the user picks it: plans, programs and swap suggestions never choose it on their own. */
  rucno?: boolean;
  vlastita?: boolean;
  /** Taken out of the library: only the workouts and plans that already have it still show it. */
  ukinuta?: boolean;
  /** When it was last changed, in ms (own exercises only). */
  izmjena?: number;
}

export interface Profil {
  id: 'ja';
  ime: string;
  spol: Spol;
  godinaRodjenja: number;
  visina: number;
  /** The goal the plan is built around; with several picked, see `ciljevi`. */
  cilj: Cilj;
  /** Every goal picked, in the order picked (weight loss and muscle, say). Missing on profiles from before. */
  ciljevi?: Cilj[];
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
  /** Accepted terms: which version and when, and when they agreed to health data in the cloud (lib/pristanak.ts). */
  pristanak?: { uvjeti: string; prihvaceno: string; zdravlje?: string };
  /** The how-to before the first workout was read, so it never shows again. */
  uputaPrvogTreninga?: boolean;
  /** The window on warm-up sets (tap the set number for W) was read and ticked; it shows once, to old users too. */
  uputaZagrijavanja?: boolean;
  /** A set was saved by its rating at least once, so how that works isn't said any more. */
  uputaOcjene?: boolean;
  /** Warm-up sets added to compound lifts on their own; false turns them off. On unless turned off. */
  zagSerije?: boolean;
  /** One entry per coffee had on a rest day (tapped on Today), as "2026-12-20": the same day twice is two coffees. */
  kavaDani?: string[];
  /** A training day turned into a recovery day (the date, YYYY-MM-DD): Today shows the rest-day options instead. */
  danOporavka?: string;
  /** Another workout picked for one day (YYYY-MM-DD) instead of the plan's. */
  umjestoDanas?: { dan: string; naziv: string; vjezbe: PlanVjezba[]; mjesto?: Oprema };
  /** Plans that were replaced, the last one first, to go back to in one tap. */
  stariPlanovi?: StariPlan[];
  /** Exercises swapped in the plan: original id → chosen id. They survive a new plan. */
  zamjene?: Record<string, string>;
  /** Sound and vibration when a rest ends. On unless turned off. */
  zvukOdmora?: boolean;
  /** What the keys, a finished set and a new rank feel like; on unless turned off. */
  vibracija?: boolean;
  /** When the last backup file was made. */
  zadnjaKopija?: string;
  /** Exercises whose joint tip the user chose to stop seeing. */
  skriveniSavjeti?: string[];
  /** 1RM the user entered per exercise, for percentage-based programs. */
  maksimumi?: Record<string, number>;
  /** Weeks before this date don't count toward suggesting fewer days: set when the days per week change or the suggestion is turned down. */
  splitBrojiOd?: string;
  /** A week off after eight weeks of training in a row; on unless turned off. */
  tjedanOdmora?: boolean;
  /** A quote of the day when the app opens; on unless turned off. */
  citatDana?: boolean;
  /** How sets are rated: quick feel (default), reps in reserve, RPE, or not at all. */
  ocjenjivanje?: 'osjecaj' | 'rir' | 'rpe' | 'bez';
  /** Unit for typing and showing weights; kilos unless chosen (lib/jedinice.ts). */
  jedinica?: Jedinica;
  /** Exercises logged in the other unit, like one machine marked in pounds. */
  jedinicaVjezbi?: Record<string, Jedinica>;
  /** What the bars weigh, from when the app asked. Not used any more; kept so old backups and phones still agree. */
  sipka?: number;
  smithSipka?: number;
  ezSipka?: number;
  /** Weekdays to train, 0 = Monday. The rest are rest days on Today. Empty: no fixed days; missing: not asked yet. */
  daniTreninga?: number[];
  /**
   * The training days and weekly goal as they were set, each from its day on (YYYY-MM-DD, '' for the start), oldest
   * first. Written when they change, so a new schedule never turns past rest days into missed workouts in the league.
   */
  rasporedi?: { od: string; dani: number[] | null; tjedno: number }[];
  /** Own general warm-up, in place of the suggested one. */
  zagrijavanje?: string;
  /** Own joint mobility routine, one step per line, in place of the suggested one. */
  razgibavanje?: string[];
  /** Notes per exercise that carry over to every workout (seat height, grip, which Smith machine). */
  biljeske?: Record<string, string>;
  /** When each field was last changed, in ms ('field', or 'field/exercise' for the ones kept per exercise). */
  izmjene?: Record<string, number>;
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
  /** In a running workout: how many drops follow each other, when there is more than the one. */
  dropova?: number;
  /** The last set goes for as many reps as possible. */
  amrap?: boolean;
  /** Working weight as a percentage of the exercise's 1RM. */
  posto?: number;
  /** Target effort per set, RPE 6 to 10. */
  rpe?: number;
  /** Rest after a set, seconds; without it heavy lifts get longer rests than isolation work. */
  odmor?: number;
  /** How far to go, in metres; `najmanje`: that far or more. */
  metara?: number;
  najmanje?: boolean;
  /** What the plan said besides, in the words it was written with: "with sprints". */
  napomena?: string;
  /** A weekly wave that repeats: week 1 uses the first entry, week 2 the second, and so on. */
  tjedni?: TjedanVjezbe[];
  /** In a running workout: how many sets were planned before some were added, dropped or handed to a swap. */
  planirano?: number;
  /** Per-set targets for this workout, filled in from the week's wave when the workout starts. */
  setovi?: CiljSerije[];
  /** In a running workout: done on another machine than usual, so its weights say nothing about the usual one. */
  drugaSprava?: boolean;
}

/** One set's target: a percentage of 1RM and reps, the last one maybe as many as possible. */
export interface CiljSerije {
  posto: number;
  ponavljanja: number;
  amrap?: boolean;
}

/** One week of a wave: per-set targets, or plain sets and reps (optionally at one percentage). */
export interface TjedanVjezbe {
  setovi?: CiljSerije[];
  serije?: number;
  repMin?: number;
  repMax?: number;
  posto?: number;
}

/** A block of weeks with one purpose: building, peaking, or a lighter deload week. */
export interface Faza {
  naziv: string;
  tjedana: number;
  /** Multiplies the sets of every exercise; 0.5 is a deload. */
  serije?: number;
  /** Effort to aim for, shown with the workout, e.g. "2 reps in reserve". */
  napor?: string;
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
  /** Phases that repeat in order; without them every week is the same. */
  faze?: Faza[];
  /** When the plan started, for counting weeks and phases. */
  pocetak?: string;
  /** Set when the plan came from the program library. */
  programId?: string;
  /** When it was last changed by hand, in ms; missing on the plan from the first questions. */
  izmjena?: number;
}

/** A plan that was replaced: when, and the weekdays it had. */
export type StariPlan = Plan & { doKad: string; daniTreninga?: number[] };

export type Ocjena = 'lako' | 'taman' | 'tesko';

export interface Trening {
  id?: number;
  /** The same on every phone, unlike the id (lib/oznake). */
  uid?: string;
  /** When it was last changed, in ms; the later one wins when two phones changed it. */
  izmjena?: number;
  datum: string; // ISO timestamp of start
  zavrseno?: string; // ISO timestamp of finish; missing while the workout is running
  danNaziv: string;
  izPlana: boolean;
  /** Where it was done, when not at the main place. */
  mjesto?: Oprema;
  /** Its bars, from when the app asked what they weigh; not used any more. */
  sipka?: number;
  smithSipka?: number;
  ezSipka?: number;
  /** 'trup' is the short core session at home, 'oporavak' mobility or a walk on a rest day: small XP, not a workout
   * for the weekly goal. */
  vrsta?: 'trup' | 'oporavak';
  /** Written down afterwards, not logged set by set. */
  naknadno?: boolean;
  /** A note for this workout only. */
  biljeska?: string;
  /** Program week and phase this workout belongs to, for the header. */
  tjedan?: number;
  faza?: string;
  /** Exercises in the order they are done, after any swaps. */
  vjezbe: PlanVjezba[];
  zagrijavanje: boolean;
  zglobovi: boolean;
  /** The warm-up was skipped, so it does not open by itself again for this workout. */
  bezPripreme?: boolean;
  istezanje: boolean;
  /** The stretching screen was skipped, so finishing does not show it again. */
  bezIstezanja?: boolean;
  xp?: number;
}

export interface Serija {
  id?: number;
  /** The same on every phone, unlike the id (lib/oznake). */
  uid?: string;
  /** When it was last changed, in ms; the later one wins when two phones changed it. */
  izmjena?: number;
  treningId: number;
  vjezbaId: string;
  redni: number;
  kg?: number;
  ponavljanja?: number;
  sekunde?: number;
  /** How far it went, in metres, for a run, a swim or a ride (lib/daljina). Without a time only the distance was written down. */
  metara?: number;
  /** Kilos of help on an assisted set (band or machine); less help is progress. */
  pomoc?: number;
  /** Only on old Smith machine sets: how much of kg was the bar, when just the plates were typed. kg was always the whole weight. */
  sipka?: number;
  zagrijavanje: boolean;
  /** The drop set after the last planned set: lighter, to failure, does not move the progression. */
  drop?: boolean;
  /** Done on another machine than usual: the work counts, the weight is compared with nothing (no rank, PR or next weight). */
  drugaSprava?: boolean;
  /** Effort as reps in reserve or RPE, when the profile rates sets that way. */
  rir?: number;
  rpe?: number;
  ocjena?: Ocjena;
  datum: string;
}

export interface Mjerenje {
  id?: number;
  /** The same on every phone, unlike the id (lib/oznake). */
  uid?: string;
  /** When it was last changed, in ms; the later one wins when two phones changed it. */
  izmjena?: number;
  datum: string;
  kg?: number;
  struk?: number;
  vrat?: number;
  bokovi?: number;
}

export type TipTesta = 'milja' | '5km' | 'sklekovi';

export interface Test {
  id?: number;
  /** The same on every phone, unlike the id (lib/oznake). */
  uid?: string;
  /** When it was last changed, in ms; the later one wins when two phones changed it. */
  izmjena?: number;
  datum: string;
  tip: TipTesta;
  /** Seconds for runs, repetitions for push-ups. */
  vrijednost: number;
}

export type TipXp = 'trening' | 'dodatni' | 'rad' | 'zagrijavanje' | 'trup' | 'oporavak' | 'rekord' | 'tjedni_cilj' | 'mjerenje' | 'test';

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
