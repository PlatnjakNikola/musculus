import type { Oprema, OpremaVjezbe, Vjezba, Zglob } from '../types';

/**
 * Built-in exercises.
 *
 * `faktor` converts this exercise's estimated 1RM (or reps / seconds) into the
 * equivalent of its `standard` lift, so a dumbbell press can move the bench rank.
 * The factors are rough training-floor ratios meant to be calibrated with real data.
 */
export const VJEZBE: Vjezba[] = [
  // Noge
  { id: 'cucanj', naziv: 'Čučanj sa šipkom', kategorija: 'noge', tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'ledja'], standard: 'squat', faktor: 1, donjiDio: true },
  { id: 'cucanj_klupa', naziv: 'Čučanj na klupu', kategorija: 'noge', tip: 'kg', oprema: 'sipka', opterecuje: [], standard: 'squat', faktor: 1.05, donjiDio: true },
  { id: 'prednji_cucanj', naziv: 'Prednji čučanj', kategorija: 'noge', tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno'], standard: 'squat', faktor: 1.2, donjiDio: true },
  { id: 'goblet_cucanj', naziv: 'Goblet čučanj', kategorija: 'noge', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: 'squat', faktor: 2, donjiDio: true },
  { id: 'hack_cucanj', naziv: 'Hack čučanj', kategorija: 'noge', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: 'squat', faktor: 0.8, donjiDio: true },
  { id: 'leg_press', naziv: 'Nožna preša', kategorija: 'noge', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: 'squat', faktor: 0.5, donjiDio: true },
  { id: 'iskorak_bucice', naziv: 'Iskoraci s bučicama', kategorija: 'noge', tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], standard: 'squat', faktor: 2.2, poRuci: true, donjiDio: true },
  { id: 'step_up', naziv: 'Penjanje na klupu s bučicama', kategorija: 'noge', tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], standard: 'squat', faktor: 2.4, poRuci: true, donjiDio: true },
  { id: 'cucanj_tt', naziv: 'Čučanj bez tereta', kategorija: 'noge', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'zidni_cucanj', naziv: 'Zidni čučanj', kategorija: 'noge', tip: 'vrijeme', oprema: 'bez', opterecuje: ['koljeno'], standard: null, faktor: 1 },
  { id: 'ekstenzija_nogu', naziv: 'Ekstenzija nogu', kategorija: 'noge', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: null, faktor: 1, donjiDio: true },
  { id: 'pregib_nogu', naziv: 'Pregib nogu', kategorija: 'noge', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'list', naziv: 'Podizanje na prste', kategorija: 'noge', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'list_tt', naziv: 'Podizanje na prste bez tereta', kategorija: 'noge', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },

  // Kuk
  { id: 'mrtvo', naziv: 'Mrtvo dizanje', kategorija: 'kuk', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'trap_bar', naziv: 'Mrtvo s trap šipkom', kategorija: 'kuk', tip: 'kg', oprema: 'sipka', opterecuje: [], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'rumunjsko', naziv: 'Rumunjsko mrtvo dizanje', kategorija: 'kuk', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'deadlift', faktor: 1.3, donjiDio: true },
  { id: 'rdl_bucice', naziv: 'Rumunjsko mrtvo s bučicama', kategorija: 'kuk', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: 'deadlift', faktor: 2.8, poRuci: true, donjiDio: true },
  { id: 'hip_thrust', naziv: 'Hip thrust', kategorija: 'kuk', tip: 'kg', oprema: 'sipka', opterecuje: [], standard: 'deadlift', faktor: 0.75, donjiDio: true },
  { id: 'most_bucica', naziv: 'Most na podu s bučicom', kategorija: 'kuk', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'most_tt', naziv: 'Most na podu', kategorija: 'kuk', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'kb_swing', naziv: 'Zamah kettlebellom', kategorija: 'kuk', tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja'], standard: null, faktor: 1, donjiDio: true },
  { id: 'hiperekstenzija', naziv: 'Hiperekstenzija', kategorija: 'kuk', tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], standard: null, faktor: 1 },

  // Potisak
  { id: 'bench', naziv: 'Bench press', kategorija: 'potisak', tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], standard: 'bench', faktor: 1 },
  { id: 'bench_kosi', naziv: 'Kosi bench press', kategorija: 'potisak', tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], standard: 'bench', faktor: 1.18 },
  { id: 'bucice_ravna', naziv: 'Potisak bučicama, ravna klupa', kategorija: 'potisak', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: 'bench', faktor: 2.5, poRuci: true },
  { id: 'bucice_kosa', naziv: 'Potisak bučicama, kosa klupa', kategorija: 'potisak', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: 'bench', faktor: 2.8, poRuci: true },
  { id: 'sprava_prsa', naziv: 'Potisak na spravi za prsa', kategorija: 'potisak', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: 'bench', faktor: 0.9 },
  { id: 'sklekovi', naziv: 'Sklekovi', kategorija: 'potisak', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'propadanja', naziv: 'Propadanja', kategorija: 'potisak', tip: 'ponavljanja', oprema: 'sprava', opterecuje: ['rame', 'lakat'], standard: null, faktor: 1 },
  { id: 'letenje_kabel', naziv: 'Letenje na kabelu', kategorija: 'potisak', tip: 'kg', oprema: 'kabel', opterecuje: ['rame'], standard: null, faktor: 1 },

  // Iznad glave
  { id: 'vojnicki', naziv: 'Vojnički potisak', kategorija: 'iznad', tip: 'kg', oprema: 'sipka', opterecuje: ['rame', 'ledja'], standard: 'ohp', faktor: 1 },
  { id: 'bucice_iznad', naziv: 'Potisak bučicama iznad glave', kategorija: 'iznad', tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 2.4, poRuci: true },
  { id: 'arnold', naziv: 'Arnold potisak', kategorija: 'iznad', tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 2.6, poRuci: true },
  { id: 'landmine', naziv: 'Landmine potisak', kategorija: 'iznad', tip: 'kg', oprema: 'sipka', opterecuje: [], standard: null, faktor: 1 },
  { id: 'pike_sklek', naziv: 'Pike sklekovi', kategorija: 'iznad', tip: 'ponavljanja', oprema: 'bez', opterecuje: ['rame'], standard: null, faktor: 1 },
  { id: 'lateralno', naziv: 'Lateralno podizanje', kategorija: 'iznad', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, poRuci: true },

  // Vuča
  { id: 'zgibovi', naziv: 'Zgibovi', kategorija: 'vuca', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], standard: 'pullups', faktor: 1 },
  { id: 'chin_up', naziv: 'Zgibovi pothvatom', kategorija: 'vuca', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['lakat'], standard: 'pullups', faktor: 0.9 },
  { id: 'lat_pull', naziv: 'Lat pulldown', kategorija: 'vuca', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'veslanje_sipka', naziv: 'Veslanje sa šipkom', kategorija: 'vuca', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'row', faktor: 1 },
  { id: 'veslanje_bucica', naziv: 'Veslanje bučicom', kategorija: 'vuca', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: 'row', faktor: 1.75, poRuci: true },
  { id: 'veslanje_kabel', naziv: 'Veslanje na kabelu', kategorija: 'vuca', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'australsko', naziv: 'Australsko veslanje', kategorija: 'vuca', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'face_pull', naziv: 'Face pull', kategorija: 'vuca', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1 },

  // Trup
  { id: 'plank', naziv: 'Plank', kategorija: 'trup', tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: 'plank', faktor: 1 },
  { id: 'bocni_plank', naziv: 'Bočni plank', kategorija: 'trup', tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: 'plank', faktor: 1.6 },
  { id: 'ab_wheel', naziv: 'Ab wheel (roller)', kategorija: 'trup', tip: 'ponavljanja', oprema: 'bucice', opterecuje: ['ledja'], standard: null, faktor: 1 },
  { id: 'podizanje_nogu', naziv: 'Podizanje nogu u visu', kategorija: 'trup', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], standard: null, faktor: 1 },
  { id: 'dead_bug', naziv: 'Dead bug', kategorija: 'trup', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'bird_dog', naziv: 'Bird dog', kategorija: 'trup', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'pallof', naziv: 'Pallof potisak', kategorija: 'trup', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1 },

  // Ostalo (ruke)
  { id: 'biceps', naziv: 'Pregib za biceps', kategorija: 'ostalo', tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], standard: null, faktor: 1, poRuci: true },
  { id: 'cekic', naziv: 'Čekić pregib', kategorija: 'ostalo', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, poRuci: true },
  { id: 'triceps_kabel', naziv: 'Potisak za triceps na kabelu', kategorija: 'ostalo', tip: 'kg', oprema: 'kabel', opterecuje: ['lakat'], standard: null, faktor: 1 },
  { id: 'triceps_iznad', naziv: 'Triceps bučicom iznad glave', kategorija: 'ostalo', tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], standard: null, faktor: 1 },
  { id: 'dijamant_sklek', naziv: 'Uski sklekovi', kategorija: 'ostalo', tip: 'ponavljanja', oprema: 'bez', opterecuje: ['lakat'], standard: null, faktor: 1 }
];

const OPREMA_PO_PROFILU: Record<Oprema, OpremaVjezbe[]> = {
  teretana: ['sipka', 'bucice', 'sprava', 'kabel', 'bez', 'sipka_zgibovi', 'kettlebell'],
  doma: ['bucice', 'bez', 'kettlebell'],
  bez: ['bez']
};

export function dostupna(v: Vjezba, oprema: Oprema): boolean {
  return v.vlastita === true || OPREMA_PO_PROFILU[oprema].includes(v.oprema);
}

export const KATEGORIJE_NAZIVI: Record<string, string> = {
  noge: 'Noge',
  kuk: 'Kuk',
  potisak: 'Potisak',
  iznad: 'Iznad glave',
  vuca: 'Vuča',
  trup: 'Trup',
  ostalo: 'Ostalo'
};

export const OPREMA_NAZIVI: Record<OpremaVjezbe, string> = {
  sipka: 'Šipka',
  bucice: 'Bučice i mala oprema',
  sprava: 'Sprava',
  kabel: 'Kabel',
  bez: 'Bez opreme',
  sipka_zgibovi: 'Šipka za zgibove',
  kettlebell: 'Kettlebell'
};

/** Joints the plan can spare, as the user picks them. */
export const ZGLOBOVI: [Zglob, string][] = [['koljeno', 'Koljena'], ['ledja', 'Leđa'], ['rame', 'Ramena'], ['lakat', 'Laktovi']];

/** Where the user trains. */
export const MJESTA: [Oprema, string][] = [['teretana', 'Teretana'], ['doma', 'Doma s bučicama'], ['bez', 'Bez opreme']];
