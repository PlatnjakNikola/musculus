import { misicVjezbe } from '../../data/vjezbe';
import type { Vjezba } from '../../types';

/** Whether an exercise can have its movement drawn, known without loading any: machines and cables come later (tasks/sprave.md), cardio never. */
export const mozdaPokret = (v: Vjezba) => !v.vlastita && v.oprema !== 'sprava' && v.oprema !== 'kabel' && misicVjezbe(v) !== 'kardio';
