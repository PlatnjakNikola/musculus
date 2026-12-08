import type { Kategorija, Misic, Oprema, OpremaVjezbe, Problem, Vjezba, Zglob } from '../types';

/**
 * Built-in exercises.
 *
 * `faktor` converts this exercise's estimated 1RM (or reps / seconds) into the
 * equivalent of its `standard` lift, so a dumbbell press can move the bench rank.
 * The factors are rough training-floor ratios meant to be calibrated with real data.
 */
export const VJEZBE: Vjezba[] = [
  // Noge
  { id: 'cucanj', naziv: 'Čučanj sa šipkom', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'ledja'], oprez: ['kuk', 'gleznjac'], standard: 'squat', faktor: 1, donjiDio: true },
  { id: 'cucanj_klupa', naziv: 'Čučanj na klupu', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['koljeno', 'ledja'], standard: 'squat', faktor: 1.05, donjiDio: true },
  { id: 'prednji_cucanj', naziv: 'Prednji čučanj', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sipka', opterecuje: ['koljeno', 'zapesce'], oprez: ['ledja', 'gleznjac'], standard: 'squat', faktor: 1.2, donjiDio: true },
  { id: 'goblet_cucanj', naziv: 'Goblet čučanj', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'kuk', 'gleznjac'], standard: 'squat', faktor: 2, donjiDio: true },
  { id: 'hack_cucanj', naziv: 'Hack čučanj', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], standard: 'squat', faktor: 0.8, donjiDio: true },
  { id: 'leg_press', naziv: 'Nožna preša', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], oprez: ['ledja', 'kuk'], standard: 'squat', faktor: 0.5, donjiDio: true },
  { id: 'iskorak_bucice', naziv: 'Iskoraci s bučicama', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'bucice', opterecuje: ['koljeno'], oprez: ['kuk', 'gleznjac'], jednostrano: true, standard: 'squat', faktor: 2.2, poRuci: true, donjiDio: true },
  { id: 'step_up', naziv: 'Penjanje na klupu s bučicama', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['koljeno', 'gleznjac'], jednostrano: true, standard: 'squat', faktor: 2.4, poRuci: true, donjiDio: true },
  { id: 'cucanj_tt', naziv: 'Čučanj bez tereta', kategorija: 'noge', misic: 'kvadriceps', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'zidni_cucanj', naziv: 'Zidni čučanj', kategorija: 'noge', misic: 'kvadriceps', tip: 'vrijeme', oprema: 'bez', opterecuje: [], oprez: ['koljeno'], standard: null, faktor: 1 },
  { id: 'ekstenzija_nogu', naziv: 'Ekstenzija nogu', kategorija: 'noge', misic: 'kvadriceps', tip: 'kg', oprema: 'sprava', opterecuje: ['koljeno'], raspon: [12, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'pregib_nogu', naziv: 'Pregib nogu', kategorija: 'noge', misic: 'loza', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['koljeno'], raspon: [10, 15], standard: null, faktor: 1, donjiDio: true },
  { id: 'list', naziv: 'Podizanje na prste', kategorija: 'noge', misic: 'listovi', tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], raspon: [12, 20], standard: null, faktor: 1, donjiDio: true },
  { id: 'list_tt', naziv: 'Podizanje na prste bez tereta', kategorija: 'noge', misic: 'listovi', tip: 'ponavljanja', oprema: 'bez', opterecuje: ['gleznjac'], raspon: [15, 25], standard: null, faktor: 1 },

  // Kuk
  { id: 'mrtvo', naziv: 'Mrtvo dizanje', kategorija: 'kuk', misic: 'loza', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], oprez: ['kuk'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'trap_bar', naziv: 'Mrtvo s trap šipkom', kategorija: 'kuk', misic: 'loza', tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['ledja', 'koljeno'], standard: 'deadlift', faktor: 1, donjiDio: true },
  { id: 'rumunjsko', naziv: 'Rumunjsko mrtvo dizanje', kategorija: 'kuk', misic: 'loza', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'deadlift', faktor: 1.3, donjiDio: true },
  { id: 'rdl_bucice', naziv: 'Rumunjsko mrtvo s bučicama', kategorija: 'kuk', misic: 'loza', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['ledja'], standard: 'deadlift', faktor: 2.8, poRuci: true, donjiDio: true },
  { id: 'hip_thrust', naziv: 'Hip thrust', kategorija: 'kuk', misic: 'gluteus', tip: 'kg', oprema: 'sipka', opterecuje: [], standard: 'deadlift', faktor: 0.75, donjiDio: true },
  { id: 'most_bucica', naziv: 'Most na podu s bučicom', kategorija: 'kuk', misic: 'gluteus', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, donjiDio: true },
  { id: 'most_tt', naziv: 'Most na podu', kategorija: 'kuk', misic: 'gluteus', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'kb_swing', naziv: 'Zamah kettlebellom', kategorija: 'kuk', misic: 'gluteus', tip: 'kg', oprema: 'kettlebell', opterecuje: ['ledja'], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true },
  { id: 'hiperekstenzija', naziv: 'Hiperekstenzija', kategorija: 'kuk', misic: 'donja_ledja', tip: 'ponavljanja', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },

  // Potisak
  { id: 'bench', naziv: 'Bench press', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce', 'lakat'], standard: 'bench', faktor: 1 },
  { id: 'bench_kosi', naziv: 'Kosi bench press', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'sipka', opterecuje: ['rame'], oprez: ['zapesce'], standard: 'bench', faktor: 1.18 },
  { id: 'bucice_ravna', naziv: 'Potisak bučicama, ravna klupa', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 2.5, poRuci: true },
  { id: 'bucice_kosa', naziv: 'Potisak bučicama, kosa klupa', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 2.8, poRuci: true },
  { id: 'sprava_prsa', naziv: 'Potisak na spravi za prsa', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: 'bench', faktor: 0.9 },
  { id: 'sklekovi', naziv: 'Sklekovi', kategorija: 'potisak', misic: 'prsa', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['zapesce', 'rame'], standard: null, faktor: 1 },
  { id: 'propadanja', naziv: 'Propadanja', kategorija: 'potisak', misic: 'prsa', tip: 'ponavljanja', oprema: 'sprava', opterecuje: ['rame', 'lakat'], oprez: ['zapesce'], pomoc: true, standard: null, faktor: 1 },
  { id: 'letenje_kabel', naziv: 'Letenje na kabelu', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'kabel', opterecuje: ['rame'], raspon: [12, 15], standard: null, faktor: 1 },

  // Iznad glave
  { id: 'vojnicki', naziv: 'Vojnički potisak', kategorija: 'iznad', misic: 'prednje_rame', tip: 'kg', oprema: 'sipka', opterecuje: ['rame', 'ledja'], oprez: ['zapesce'], standard: 'ohp', faktor: 1 },
  { id: 'bucice_iznad', naziv: 'Potisak bučicama iznad glave', kategorija: 'iznad', misic: 'prednje_rame', tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 2.4, poRuci: true },
  { id: 'arnold', naziv: 'Arnold potisak', kategorija: 'iznad', misic: 'prednje_rame', tip: 'kg', oprema: 'bucice', opterecuje: ['rame'], standard: 'ohp', faktor: 2.6, poRuci: true },
  { id: 'landmine', naziv: 'Landmine potisak', kategorija: 'iznad', misic: 'prednje_rame', tip: 'kg', oprema: 'sipka', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'pike_sklek', naziv: 'Pike sklekovi', kategorija: 'iznad', misic: 'prednje_rame', tip: 'ponavljanja', oprema: 'bez', opterecuje: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'lateralno', naziv: 'Lateralno podizanje', kategorija: 'iznad', misic: 'bocno_rame', tip: 'kg', oprema: 'bucice', opterecuje: [], oprez: ['rame'], raspon: [12, 20], standard: null, faktor: 1, poRuci: true },

  // Vuča
  { id: 'zgibovi', naziv: 'Zgibovi', kategorija: 'vuca', misic: 'lats', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame', 'lakat'], pomoc: true, standard: 'pullups', faktor: 1 },
  { id: 'chin_up', naziv: 'Zgibovi pothvatom', kategorija: 'vuca', misic: 'lats', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: ['lakat'], oprez: ['rame', 'zapesce'], pomoc: true, standard: 'pullups', faktor: 0.9 },
  { id: 'lat_pull', naziv: 'Lat pulldown', kategorija: 'vuca', misic: 'lats', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'veslanje_sipka', naziv: 'Veslanje sa šipkom', kategorija: 'vuca', misic: 'gornja_ledja', tip: 'kg', oprema: 'sipka', opterecuje: ['ledja'], standard: 'row', faktor: 1 },
  { id: 'veslanje_bucica', naziv: 'Veslanje bučicom', kategorija: 'vuca', misic: 'lats', tip: 'kg', oprema: 'bucice', opterecuje: [], jednostrano: true, standard: 'row', faktor: 1.75, poRuci: true },
  { id: 'veslanje_kabel', naziv: 'Veslanje na kabelu', kategorija: 'vuca', misic: 'gornja_ledja', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'australsko', naziv: 'Australsko veslanje', kategorija: 'vuca', misic: 'gornja_ledja', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'face_pull', naziv: 'Face pull', kategorija: 'vuca', misic: 'straznje_rame', tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [15, 20], standard: null, faktor: 1 },

  // Trup
  { id: 'plank', naziv: 'Plank', kategorija: 'trup', misic: 'trbuh', tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: 'plank', faktor: 1 },
  { id: 'bocni_plank', naziv: 'Bočni plank', kategorija: 'trup', misic: 'kosi', tip: 'vrijeme', oprema: 'bez', opterecuje: [], standard: 'plank', faktor: 1.6 },
  { id: 'ab_wheel', naziv: 'Ab wheel (roller)', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'bucice', opterecuje: ['ledja'], oprez: ['rame', 'zapesce'], standard: null, faktor: 1 },
  { id: 'podizanje_nogu', naziv: 'Podizanje nogu u visu', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'dead_bug', naziv: 'Dead bug', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'bird_dog', naziv: 'Bird dog', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'pallof', naziv: 'Pallof potisak', kategorija: 'trup', misic: 'kosi', tip: 'kg', oprema: 'kabel', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1 },

  // Sprave i sajle iz pravih planova
  { id: 'smith_kosi', naziv: 'Kosi potisak na Smithu', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: 'bench', faktor: 1.2 },
  { id: 'letenje_sprava', naziv: 'Letenje na spravi (chest fly)', kategorija: 'potisak', misic: 'prsa', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'potisak_iznad_sprava', naziv: 'Potisak iznad glave na spravi', kategorija: 'iznad', misic: 'prednje_rame', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'lateralno_sprava', naziv: 'Odručenje na spravi', kategorija: 'iznad', misic: 'bocno_rame', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [12, 20] },
  { id: 'lateralno_kabel', naziv: 'Odručenje na sajli jednoručno', kategorija: 'iznad', misic: 'bocno_rame', tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1, raspon: [12, 20], jednostrano: true },
  { id: 'veslanje_oslonac', naziv: 'Veslanje na spravi s osloncem prsa', kategorija: 'vuca', misic: 'gornja_ledja', tip: 'kg', oprema: 'sprava', opterecuje: [], standard: 'row', faktor: 0.9 },
  { id: 'obrnuto_razvlacenje', naziv: 'Obrnuto razvlačenje na sajli', kategorija: 'vuca', misic: 'straznje_rame', tip: 'kg', oprema: 'kabel', opterecuje: [], standard: null, faktor: 1, raspon: [12, 15] },
  { id: 'dead_hang', naziv: 'Vis na šipki (dead hang)', kategorija: 'ostalo', misic: 'podlaktice', tip: 'vrijeme', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['rame'], standard: null, faktor: 1 },
  { id: 'adukcija', naziv: 'Adukcija na spravi', kategorija: 'noge', misic: 'aduktori', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 15] },
  { id: 'abdukcija', naziv: 'Abdukcija na spravi', kategorija: 'noge', misic: 'abduktori', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['kuk'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 20] },
  { id: 'list_sjedeci', naziv: 'Podizanje na prste sjedeći', kategorija: 'noge', misic: 'listovi', tip: 'kg', oprema: 'sprava', opterecuje: ['gleznjac'], standard: null, faktor: 1, donjiDio: true, raspon: [12, 20] },
  { id: 'trbusnjaci_sprava', naziv: 'Trbušnjaci na spravi ili sajli', kategorija: 'trup', misic: 'trbuh', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'rotacija_kabel', naziv: 'Rotacija na sajli (woodchop)', kategorija: 'trup', misic: 'kosi', tip: 'kg', oprema: 'kabel', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1, raspon: [12, 15], jednostrano: true },
  { id: 'podizanje_koljena', naziv: 'Podizanje koljena u visu', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'sipka_zgibovi', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },
  { id: 'mcgill', naziv: 'McGill trbušnjak', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], standard: null, faktor: 1 },
  { id: 'obrnuti_trbusnjaci', naziv: 'Obrnuti trbušnjaci', kategorija: 'trup', misic: 'trbuh', tip: 'ponavljanja', oprema: 'bez', opterecuje: [], oprez: ['ledja'], standard: null, faktor: 1 },

  // Ostalo (ruke)
  { id: 'biceps', naziv: 'Pregib za biceps', kategorija: 'ostalo', misic: 'biceps', tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], oprez: ['zapesce'], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'cekic', naziv: 'Čekić pregib', kategorija: 'ostalo', misic: 'biceps', tip: 'kg', oprema: 'bucice', opterecuje: [], raspon: [10, 15], standard: null, faktor: 1, poRuci: true },
  { id: 'triceps_kabel', naziv: 'Potisak za triceps na kabelu', kategorija: 'ostalo', misic: 'triceps', tip: 'kg', oprema: 'kabel', opterecuje: ['lakat'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'triceps_iznad', naziv: 'Triceps bučicom iznad glave', kategorija: 'ostalo', misic: 'triceps', tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], oprez: ['rame'], raspon: [10, 15], standard: null, faktor: 1 },
  { id: 'biceps_kosa', naziv: 'Pregib bučicama na kosoj klupi', kategorija: 'ostalo', misic: 'biceps', tip: 'kg', oprema: 'bucice', opterecuje: ['lakat'], standard: null, faktor: 1, poRuci: true, raspon: [8, 12] },
  { id: 'pregib_sprava', naziv: 'Pregib na spravi (arm curl, preacher)', kategorija: 'ostalo', misic: 'biceps', tip: 'kg', oprema: 'sprava', opterecuje: [], oprez: ['lakat'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'triceps_iznad_kabel', naziv: 'Triceps iznad glave na sajli', kategorija: 'ostalo', misic: 'triceps', tip: 'kg', oprema: 'kabel', opterecuje: ['lakat'], oprez: ['rame'], standard: null, faktor: 1, raspon: [10, 15] },
  { id: 'dijamant_sklek', naziv: 'Uski sklekovi', kategorija: 'ostalo', misic: 'triceps', tip: 'ponavljanja', oprema: 'bez', opterecuje: ['lakat', 'zapesce'], standard: null, faktor: 1 }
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

/** Joints, as "Nešto boli?" asks about them. */
export const ZGLOBOVI: [Zglob, string][] = [
  ['koljeno', 'Koljena'], ['ledja', 'Donja leđa'], ['kuk', 'Kukovi'], ['gleznjac', 'Gležnjevi'], ['rame', 'Ramena'], ['lakat', 'Laktovi'], ['zapesce', 'Zapešća']
];

/** What the profile can mark as sore: the same joints, with each knee on its own. */
export const PROBLEMI: [Problem, string][] = [
  ['koljeno_l', 'Lijevo koljeno'], ['koljeno_d', 'Desno koljeno'], ...ZGLOBOVI.filter(([z]) => z !== 'koljeno')
];

/** The joint behind a marked problem. */
export const zglobProblema = (p: Problem): Zglob => (p === 'koljeno_l' || p === 'koljeno_d' ? 'koljeno' : p);

/** Older profiles stored one 'koljeno' for both knees; the screens show it as two. */
export const razvijeniProblemi = (problemi: Problem[]): Problem[] =>
  [...new Set(problemi.flatMap((p): Problem[] => (p === 'koljeno' ? ['koljeno_l', 'koljeno_d'] : [p])))];

/** Where the user trains, from most to least equipment. */
export const MJESTA: [Oprema, string][] = [['teretana', 'Teretana'], ['doma', 'Doma s bučicama'], ['bez', 'Bez opreme']];

/** The best-equipped place picked is the main one; the next one is where a day can be moved. */
export function glavnoIDrugo(mjesta: Oprema[]): { oprema: Oprema; drugoMjesto?: Oprema } {
  const redom = MJESTA.map(([m]) => m).filter((m) => mjesta.includes(m));
  return { oprema: redom[0], drugoMjesto: redom[1] };
}

/** Muscles in the groups people look for them in, each group with its parts. */
export const SKUPINE_MISICA: { naziv: string; misici: [Misic, string][] }[] = [
  { naziv: 'Prsa', misici: [['prsa', 'Prsa']] },
  { naziv: 'Leđa', misici: [['lats', 'Široki leđni'], ['gornja_ledja', 'Gornja leđa'], ['donja_ledja', 'Donja leđa']] },
  { naziv: 'Ramena', misici: [['prednje_rame', 'Prednje rame'], ['bocno_rame', 'Bočno rame'], ['straznje_rame', 'Stražnje rame']] },
  { naziv: 'Ruke', misici: [['biceps', 'Biceps'], ['triceps', 'Triceps'], ['podlaktice', 'Podlaktice i stisak']] },
  { naziv: 'Noge', misici: [['kvadriceps', 'Kvadriceps'], ['loza', 'Stražnja loža'], ['gluteus', 'Stražnjica'], ['listovi', 'Listovi'], ['aduktori', 'Aduktori'], ['abduktori', 'Abduktori']] },
  { naziv: 'Trup', misici: [['trbuh', 'Trbuh'], ['kosi', 'Kosi trbušni']] }
];

export const NAZIV_MISICA = Object.fromEntries(SKUPINE_MISICA.flatMap((g) => g.misici)) as Record<Misic, string>;

/** Custom exercises from before muscles existed: the closest muscle for their old category. */
const MISIC_KATEGORIJE: Record<Kategorija, Misic> = {
  noge: 'kvadriceps', kuk: 'gluteus', potisak: 'prsa', iznad: 'prednje_rame', vuca: 'lats', trup: 'trbuh', ostalo: 'biceps'
};

export const misicVjezbe = (v: Vjezba): Misic => v.misic ?? MISIC_KATEGORIJE[v.kategorija];

/** A custom exercise's movement category, for swaps and rank grouping, from the muscle picked. */
export const KATEGORIJA_MISICA: Record<Misic, Kategorija> = {
  prsa: 'potisak', lats: 'vuca', gornja_ledja: 'vuca', donja_ledja: 'kuk', prednje_rame: 'iznad', bocno_rame: 'iznad', straznje_rame: 'vuca',
  biceps: 'ostalo', triceps: 'ostalo', podlaktice: 'ostalo', kvadriceps: 'noge', loza: 'kuk', gluteus: 'kuk', listovi: 'noge', aduktori: 'noge', abduktori: 'noge',
  trbuh: 'trup', kosi: 'trup'
};
