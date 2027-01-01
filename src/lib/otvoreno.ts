import { odradjeniTreninzi, type Podaci } from '../stanje';

/** Workouts before the league opens. The rank opens with the first one. */
export const TRENINGA_ZA_LIGU = 3;
/** What you last saw of the ladder (components/RangLige.tsx). Once it has been seen on this phone, the league never closes again. */
export const LIGA_VIDJENA = 'rang-vidjen';

export function ligaVidjena(): boolean {
  try { return localStorage.getItem(LIGA_VIDJENA) !== null; } catch { return false; }
}

export interface Otvoreno {
  /** Workouts done so far, the short ones and those brought from another app too. */
  treninga: number;
  rang: boolean;
  liga: boolean;
}

/**
 * What a new person meets only once there is something in it: the rank after the first workout, the league after the third.
 * `ligaPrije`: it was open already, or a friend's invite opens it at once.
 */
export function stoJeOtvoreno(p: Pick<Podaci, 'treninzi' | 'serije'>, ligaPrije: boolean): Otvoreno {
  const treninga = odradjeniTreninzi(p).length;
  return { treninga, rang: treninga > 0, liga: ligaPrije || treninga >= TRENINGA_ZA_LIGU };
}
