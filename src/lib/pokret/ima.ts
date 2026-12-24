import { misicVjezbe } from '../../data/vjezbe';
import type { Vjezba } from '../../types';

/** Whether an exercise can have its positions drawn, known without loading any: of the machines only those in `tasks/sprave.md` that are done, cardio never. */
export const mozdaPokret = (v: Vjezba) => !v.vlastita && misicVjezbe(v) !== 'kardio' && (v.oprema !== 'sprava' || /smith|trx/.test(v.id));
