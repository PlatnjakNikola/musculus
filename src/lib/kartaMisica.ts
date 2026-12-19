import type { Misic } from '../types';

export type SpolCrteza = 'muski' | 'zenski';
export type PogledCrteza = 'prednji' | 'straznji';

/** Which of our muscles a part of the drawing is (by its index on the left side); null for head, hands, feet, knees. */
export function misicDijela(spol: SpolCrteza, pogled: PogledCrteza, dio: string, i: number): Misic | null {
  switch (dio) {
    case 'chest': return 'prsa';
    case 'obliques': return 'kosi';
    case 'abs': return 'trbuh';
    case 'biceps': return 'biceps';
    case 'triceps': return 'triceps';
    case 'neck': return 'vrat';
    case 'trapezius': return 'trapez';
    case 'deltoids': return pogled === 'straznji' ? 'straznje_rame' : spol === 'zenski' && i === 0 ? 'bocno_rame' : 'prednje_rame';
    case 'upper-back': return i === 1 ? 'lats' : 'gornja_ledja';
    case 'lower-back': return 'donja_ledja';
    case 'forearm': return 'podlaktice';
    case 'gluteal': return i === 0 ? 'abduktori' : 'gluteus';
    case 'adductors': return 'aduktori';
    case 'quadriceps': return 'kvadriceps';
    case 'hamstring': return 'loza';
    case 'calves': return 'listovi';
    case 'tibialis': return 'tibijalis';
    default: return null;
  }
}

/** A shoulder drawn as one cap gets its outer part as the side delt: front cap → front/side, rear cap → rear/side. */
export const SIRINA_BOCNOG = 0.42;

/**
 * The shoulder blade (the first upper-back part on the back): its outer part, toward the shoulder, is the rotator cuff
 * (infraspinatus and teres minor), the rest the upper back. Horizontal extent of that part in each drawing.
 */
export const LOPATICA: Record<SpolCrteza, [number, number]> = { muski: [962, 1028], zenski: [1028, 1084] };
export const SIRINA_ROTATORA = 0.45;

/** Every muscle the body map can colour: the parts above plus the side delts and the rotator cuff cut out of a part. */
export const NA_KARTI: ReadonlySet<Misic> = new Set<Misic>([
  'prsa', 'kosi', 'trbuh', 'biceps', 'triceps', 'vrat', 'trapez', 'prednje_rame', 'bocno_rame', 'straznje_rame', 'lats', 'gornja_ledja',
  'rotatori', 'donja_ledja', 'podlaktice', 'abduktori', 'gluteus', 'aduktori', 'kvadriceps', 'loza', 'listovi', 'tibijalis'
]);
