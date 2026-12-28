import type { Misic, Oprema, Problem, Vjezba } from '../types';
import { imeIOprema } from './format';

/** One move that gets a joint or a muscle ready, done before the first set. */
export interface Razgibavanje {
  id: string;
  naziv: string;
  kako: string;
  koliko: string;
  /** What it gets ready, in a word or two. */
  dio: string;
  /** The muscles lit on the figure, the main one first. */
  misici: Misic[];
}

interface Pokret extends Razgibavanje {
  /** How much an exercise needs it: 2 it is made for it, 1 it helps, 0 nothing to do with it. */
  za: (v: Vjezba) => number;
  /** Bends the knee as far as it goes; left out for sore knees. */
  koljena?: boolean;
  /** Needs something only a gym has. */
  teretana?: boolean;
}

const je = (v: Vjezba, ...misici: Misic[]) => !!v.misic && misici.includes(v.misic);
const pomaze = (v: Vjezba, ...misici: Misic[]) => (v.sporedni ?? []).some((m) => misici.includes(m));
/** A press or a squat, as opposed to a machine that moves one joint. */
const slozeno = (v: Vjezba) => v.kategorija !== 'ostalo' && !v.raspon;
const velika = (v: Vjezba) => slozeno(v) && v.kategorija !== 'trup';

/** In the order they are done: small joints first, then the bigger moves, and at the end the one most like the first lift. */
const POKRETI: Pokret[] = [
  { id: 'krug_koljena', naziv: 'Knee circles', kako: 'Hands on the knees, small and slow. Both ways.', koliko: '10 each way', dio: 'Knees', misici: ['kvadriceps'],
    za: (v) => (v.opterecuje.includes('koljeno') ? 2 : je(v, 'kvadriceps') ? 1.5 : je(v, 'kardio') ? 1 : 0) },
  { id: 'gleznjevi_zid', naziv: 'Ankle rocks', kako: 'Foot flat, push the knee over the toes to the wall. The heel stays down.', koliko: '10 each side', dio: 'Ankles', misici: ['listovi', 'tibijalis'],
    za: (v) => (je(v, 'listovi', 'tibijalis') || v.opterecuje.includes('gleznjac') ? 2 : je(v, 'kvadriceps', 'gluteus') && v.kategorija === 'noge' && slozeno(v) ? 1.5 : je(v, 'kardio') ? 1 : 0) },
  { id: 'zamah_naprijed', naziv: 'Front leg swings', kako: 'Hold on to something. Loose leg, a bit higher every time.', koliko: '10 each leg', dio: 'Hamstrings and hips', misici: ['loza', 'gluteus'],
    za: (v) => (je(v, 'loza') ? 2 : je(v, 'gluteus') || v.kategorija === 'kuk' ? 1.5 : je(v, 'kardio') ? 1 : 0) },
  { id: 'zamah_strana', naziv: 'Side leg swings', kako: 'Across the body, then out. Never force it.', koliko: '10 each leg', dio: 'Groin', misici: ['aduktori', 'abduktori'],
    za: (v) => (je(v, 'aduktori', 'abduktori') ? 2 : v.kategorija === 'noge' && slozeno(v) && je(v, 'kvadriceps', 'gluteus') ? 1 : 0) },
  { id: 'peta_gluteus', naziv: 'Quad pulls', kako: 'Heel to the glute for two seconds, let go, switch legs.', koliko: '8 each leg', dio: 'Quads', misici: ['kvadriceps'], koljena: true,
    za: (v) => (je(v, 'kvadriceps') ? (slozeno(v) ? 1 : 2) : 0) },
  { id: 'krug_rukama', naziv: 'Arm circles', kako: 'Start small, finish big and slow. Forward, then back.', koliko: '10 each way', dio: 'Shoulders', misici: ['bocno_rame', 'prednje_rame', 'straznje_rame'],
    za: (v) => (je(v, 'prednje_rame', 'bocno_rame', 'straznje_rame', 'rotatori') || v.opterecuje.includes('rame') ? 2 : je(v, 'prsa', 'lats', 'gornja_ledja') ? 1.5 : 0) },
  { id: 'zamah_rukama', naziv: 'Arm swings', kako: 'Open the arms wide, then hug yourself. Loose and quick.', koliko: '12', dio: 'Chest', misici: ['prsa', 'prednje_rame'],
    za: (v) => (je(v, 'prsa') ? (v.raspon ? 2 : 1) : 0) },
  { id: 'andeo_zid', naziv: 'Wall angels', kako: 'Back and arms on the wall, slide them up and down.', koliko: '8 slow', dio: 'Shoulder blades', misici: ['gornja_ledja', 'straznje_rame'],
    za: (v) => (je(v, 'gornja_ledja', 'straznje_rame', 'trapez', 'rotatori') ? 2 : je(v, 'lats', 'bocno_rame', 'prednje_rame') ? 1.25 : 0) },
  { id: 'lagani_vis', naziv: 'Easy hang', kako: 'Hang from a bar, feet can stay on the floor. Let the shoulders open.', koliko: '2 × 15 s', dio: 'Lats', misici: ['lats', 'podlaktice'], teretana: true,
    za: (v) => (je(v, 'lats') ? 2 : 0) },
  { id: 'zapesca_laktovi', naziv: 'Wrists and elbows', kako: 'Circle the wrists, then bend and straighten the elbows.', koliko: '10 each way', dio: 'Elbows', misici: ['podlaktice', 'biceps'],
    za: (v) => (je(v, 'biceps', 'triceps', 'podlaktice') || v.opterecuje.includes('lakat') || v.opterecuje.includes('zapesce') ? 2 : 0) },
  { id: 'nagib_strana', naziv: 'Side bends', kako: 'Reach over your head to one side, then the other. Slow.', koliko: '8 each side', dio: 'Waist', misici: ['kosi', 'lats'],
    za: (v) => (je(v, 'kosi') ? 2 : 0) },
  { id: 'macka', naziv: 'Cat-cow', kako: 'On all fours, round the back, then let it sink. Breathe out as you round.', koliko: '8 slow', dio: 'Back and core', misici: ['donja_ledja', 'gornja_ledja', 'trbuh'],
    za: (v) => (je(v, 'trbuh', 'donja_ledja') || v.opterecuje.includes('ledja') ? 2 : je(v, 'kosi') ? 1.5 : v.kategorija === 'kuk' ? 1 : 0) },
  { id: 'most', naziv: 'Glute bridges', kako: 'On your back, push the hips up, squeeze for a second.', koliko: '10', dio: 'Glutes', misici: ['gluteus', 'loza'],
    za: (v) => (je(v, 'gluteus') ? 2 : 0) },
  { id: 'pretklon', naziv: 'Hip hinges', kako: 'No weight. Push the hips back with a flat back, then stand tall.', koliko: '10', dio: 'Hips and lower back', misici: ['loza', 'gluteus', 'donja_ledja'],
    za: (v) => (v.kategorija === 'kuk' && !je(v, 'gluteus') ? 2 : v.kategorija === 'kuk' || v.opterecuje.includes('ledja') ? 1.5 : 0) },
  { id: 'sklek_zid', naziv: 'Wall push-ups', kako: 'Let the chest sink between the shoulder blades, then push the wall away.', koliko: '12 easy', dio: 'Chest and triceps', misici: ['prsa', 'prednje_rame', 'triceps'],
    za: (v) => (v.kategorija === 'potisak' && !v.raspon ? 2 : je(v, 'triceps') || (v.kategorija === 'iznad' && slozeno(v)) ? 1 : 0) },
  { id: 'spori_cucanj', naziv: 'Slow squats', kako: 'Three seconds down, only as deep as your knees like it.', koliko: '8 slow', dio: 'Knees and hips', misici: ['kvadriceps', 'gluteus'],
    za: (v) => (v.kategorija === 'noge' && slozeno(v) && (je(v, 'kvadriceps', 'gluteus') || pomaze(v, 'kvadriceps')) ? 2 : 0) }
];
export const RAZGIBAVANJA: Razgibavanje[] = POKRETI;

/** Before anything is known about the workout: the joints most exercises use. */
const OPCENITO = ['krug_koljena', 'zamah_naprijed', 'krug_rukama', 'macka', 'spori_cucanj'];
const NAJVISE = 6;

/** "Hack Squat and Leg Extension": what a move or a stretch is for, the two that need it most. */
export function zaVjezbe(vjezbe: Vjezba[]): string {
  return [...new Set(vjezbe.map((v) => imeIOprema(v)[0]))].slice(0, 2).join(' and ');
}

export interface OdabranoRazgibavanje extends Razgibavanje {
  /** "Shoulders, for Incline Press and Overhead Press". */
  zasto: string;
}

/**
 * The moves for the exercises of this workout and no others: each next one is the move that readies the most of what isn't
 * ready yet, so a leg day gets knees, ankles and groin, and a push day none of them. At most six, in the order of `POKRETI`.
 */
export function razgibavanjeZa(vjezbe: Vjezba[], problemi: Problem[] = [], mjesto: Oprema = 'teretana'): OdabranoRazgibavanje[] {
  const losaKoljena = problemi.some((p) => p.startsWith('koljeno'));
  const ponuda = POKRETI.filter((p) => !(losaKoljena && p.koljena) && !(p.teretana && mjesto !== 'teretana'));
  if (!vjezbe.length) return ponuda.filter((p) => OPCENITO.includes(p.id)).map((p) => ({ ...p, zasto: p.dio }));
  // How much of each exercise still waits for a move of its own. The big lifts need more than one, the first of them the most.
  const prvaVelika = vjezbe.findIndex(velika);
  const ceka = vjezbe.map((v, i) => (i === prvaVelika ? 3 : velika(v) ? 2 : v.kategorija === 'trup' ? 0.8 : 1));
  const korist = (p: Pokret) => vjezbe.reduce((z, v, i) => z + p.za(v) * ceka[i], 0);
  const odabrani: Pokret[] = [];
  while (odabrani.length < NAJVISE) {
    const najbolji = ponuda.filter((p) => !odabrani.includes(p)).map((p) => ({ p, k: korist(p) })).sort((a, b) => b.k - a.k)[0];
    // Past the third only what still does something new.
    if (!najbolji || najbolji.k <= 0 || (odabrani.length >= 3 && najbolji.k < 0.5)) break;
    odabrani.push(najbolji.p);
    vjezbe.forEach((v, i) => { ceka[i] *= 1 - najbolji.p.za(v) * 0.25; });
  }
  return POKRETI.filter((p) => odabrani.includes(p)).map((p) => {
    const kome = vjezbe.map((v) => ({ v, k: p.za(v) })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k).map((x) => x.v);
    return { ...p, zasto: `${p.dio}, for ${zaVjezbe(kome)}` };
  });
}

/** Five minutes to get warm, then something over half a minute a move. */
export const minutaPripreme = (pokreta: number, grijanje = 5) => grijanje + Math.round(pokreta * 0.65);
