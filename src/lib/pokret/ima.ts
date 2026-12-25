import { misicVjezbe } from '../../data/vjezbe';
import type { Vjezba } from '../../types';

/** Whether an exercise can have its positions drawn, known without loading any: machines come later, one by one, cardio never. */
export const mozdaPokret = (v: Vjezba) => !v.vlastita && misicVjezbe(v) !== 'kardio' && (v.oprema !== 'sprava' || /smith|trx/.test(v.id));
