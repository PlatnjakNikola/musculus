import { NAZIV_MISICA } from '../data/vjezbe';
import type { Misic, Problem, Serija, Vjezba } from '../types';
import { zaVjezbe } from './razgibavanje';
import { prevedi } from './jezik';

/** A static stretch for after the workout: what it stretches, how to get into it, and how long to hold. */
export interface Istezanje {
  id: string;
  naziv: string;
  kako: string;
  /** Seconds to hold, on each side when `straneObje`. */
  sekunde: number;
  straneObje?: boolean;
  /** The muscles it reaches, the main one first. */
  misici: Misic[];
  /** Done standing, or down on the floor; standing ones come first so nobody goes up and down. */
  naPodu?: boolean;
  /** Pulls the knee into a deep bend; left out for sore knees (the hip flexor stretch reaches the quads instead). */
  koljena?: boolean;
}

/** A short list of classic static stretches, one or two per muscle group. */
export const ISTEZANJA: Istezanje[] = [
  { id: 'prsa_vrata', naziv: prevedi('Doorway chest stretch'), kako: prevedi('Forearm on a door frame at shoulder height, step through until the chest opens.'), sekunde: 30, straneObje: true, misici: ['prsa', 'prednje_rame'] },
  { id: 'biceps_zid', naziv: prevedi('Wall biceps stretch'), kako: prevedi('Palm flat on a wall behind you, arm straight, turn your body away.'), sekunde: 30, straneObje: true, misici: ['biceps', 'prednje_rame', 'podlaktice'] },
  { id: 'triceps_iznad', naziv: prevedi('Overhead triceps stretch'), kako: prevedi('Hand down your back, the other hand eases the elbow back.'), sekunde: 30, straneObje: true, misici: ['triceps', 'lats'] },
  { id: 'rame_preko', naziv: prevedi('Cross-body shoulder stretch'), kako: prevedi('Pull the straight arm across your chest, just above the elbow.'), sekunde: 30, straneObje: true, misici: ['straznje_rame', 'bocno_rame', 'gornja_ledja'] },
  { id: 'lats_stalak', naziv: prevedi('Lat stretch on a rack'), kako: prevedi('Hold a rack or bench at hip height, sit the hips back, let the arms and back lengthen.'), sekunde: 30, misici: ['lats', 'gornja_ledja'] },
  { id: 'gornja_ledja', naziv: prevedi('Upper back hug'), kako: prevedi('Hug your shoulders, round the upper back and breathe into it.'), sekunde: 30, misici: ['gornja_ledja', 'straznje_rame', 'trapez'] },
  { id: 'trapez_vrat', naziv: prevedi('Neck and trap stretch'), kako: prevedi('Ear toward the shoulder, the other arm reaching down to the floor.'), sekunde: 20, straneObje: true, misici: ['trapez'] },
  { id: 'podlaktica', naziv: prevedi('Forearm stretch'), kako: prevedi('Arm straight, palm up, gently pull the fingers back.'), sekunde: 20, straneObje: true, misici: ['podlaktice'] },
  { id: 'kvadriceps', naziv: prevedi('Standing quad stretch'), kako: prevedi('Hold the ankle behind you, knees together, hips pushed forward.'), sekunde: 30, straneObje: true, misici: ['kvadriceps'], koljena: true },
  { id: 'pregibaci', naziv: prevedi('Standing hip flexor stretch'), kako: prevedi('Long split stance, back heel up, tuck the hips and lean forward a little.'), sekunde: 30, straneObje: true, misici: ['donja_ledja', 'kvadriceps'] },
  { id: 'loza', naziv: prevedi('Hamstring stretch'), kako: prevedi('Heel on a low bench, leg straight, hinge forward with a flat back.'), sekunde: 30, straneObje: true, misici: ['loza', 'listovi'] },
  { id: 'listovi', naziv: prevedi('Wall calf stretch'), kako: prevedi('Hands on a wall, back leg straight, heel down on the floor.'), sekunde: 30, straneObje: true, misici: ['listovi', 'tibijalis'] },
  { id: 'gluteus', naziv: prevedi('Figure-four glute stretch'), kako: prevedi('On your back, ankle over the other knee, pull the bottom thigh in.'), sekunde: 30, straneObje: true, misici: ['gluteus', 'abduktori'], naPodu: true },
  { id: 'aduktori', naziv: prevedi('Butterfly stretch'), kako: prevedi('Sit with the soles together, knees out, lean forward from the hips.'), sekunde: 30, misici: ['aduktori'], naPodu: true },
  { id: 'donja_ledja', naziv: prevedi('Knees to chest'), kako: prevedi('On your back, hug both knees in and let the lower back relax.'), sekunde: 30, misici: ['donja_ledja', 'gluteus'], naPodu: true },
  { id: 'trbuh', naziv: prevedi('Sphinx stretch'), kako: prevedi('Face down on your forearms, hips stay on the floor, chest lifts.'), sekunde: 30, misici: ['trbuh'], naPodu: true },
  { id: 'kosi', naziv: prevedi('Seated twist'), kako: prevedi('Sit tall, one leg crossed over, turn toward the bent knee.'), sekunde: 30, straneObje: true, misici: ['kosi', 'donja_ledja'], naPodu: true }
];

/** How hard each muscle worked today: a working set counts 1 for the main muscle and half for the helpers. */
export function opterecenje(serije: Serija[], vjezbe: Map<string, Vjezba>): Map<Misic, number> {
  const m = new Map<Misic, number>();
  for (const s of serije) {
    if (s.zagrijavanje) continue;
    const v = vjezbe.get(s.vjezbaId);
    if (!v?.misic || v.misic === 'kardio' || v.istezanje) continue;
    m.set(v.misic, (m.get(v.misic) ?? 0) + 1);
    for (const x of v.sporedni ?? []) if (x !== 'kardio') m.set(x, (m.get(x) ?? 0) + 0.5);
  }
  return m;
}

/**
 * The stretches for what was trained: each next one is the stretch that reaches the most work not yet stretched,
 * until what was trained is covered (at most six). Standing ones first, then the floor.
 */
export function istezanjaZa(serije: Serija[], vjezbe: Map<string, Vjezba>, problemi: Problem[] = []): Istezanje[] {
  const ostalo = opterecenje(serije, vjezbe);
  const ukupno = [...ostalo.values()].reduce((a, b) => a + b, 0);
  if (!ukupno) return [];
  const losaKoljena = problemi.some((p) => p.startsWith('koljeno'));
  const ponuda = ISTEZANJA.filter((i) => !(losaKoljena && i.koljena));
  const odabrana: Istezanje[] = [];
  const vrijednost = (i: Istezanje) => i.misici.reduce((z, mis, k) => z + (ostalo.get(mis) ?? 0) * (k === 0 ? 1 : 0.5), 0);
  while (odabrana.length < 6) {
    const kandidati = ponuda.filter((i) => !odabrana.includes(i)).map((i) => ({ i, v: vrijednost(i) })).sort((a, b) => b.v - a.v);
    const najbolji = kandidati[0];
    if (!najbolji || najbolji.v <= 0) break;
    // Past three, only stretches that still reach a real share of today's work.
    if (odabrana.length >= 3 && najbolji.v < ukupno * 0.08) break;
    odabrana.push(najbolji.i);
    for (const mis of najbolji.i.misici) ostalo.set(mis, 0);
  }
  return odabrana.sort((a, b) => Number(!!a.naPodu) - Number(!!b.naPodu));
}

/** "Chest, after Incline Press and Pec Deck Fly": the exercises that worked what this stretches. */
export function zastoIstezanje(i: Istezanje, vjezbe: Vjezba[]): string {
  const radile = (f: (v: Vjezba) => boolean) => vjezbe.filter((v) => !v.istezanje && v.misic !== 'kardio' && f(v));
  const [glavni] = i.misici, bas = radile((v) => v.misic === glavni);
  const nakon = bas.length ? bas : radile((v) => !!v.misic && i.misici.includes(v.misic) || (v.sporedni ?? []).includes(glavni));
  return nakon.length ? prevedi('{0}, after {1}', NAZIV_MISICA[glavni], zaVjezbe(nakon)) : NAZIV_MISICA[glavni];
}

/** About how long the stretches take, in minutes. */
export const minutaIstezanja = (popis: Istezanje[]) =>
  Math.max(1, Math.round(popis.reduce((z, i) => z + i.sekunde * (i.straneObje ? 2 : 1) + 10, 0) / 60));
