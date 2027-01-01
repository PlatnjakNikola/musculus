import { DIO_1 } from './dio1';
import { DIO_2 } from './dio2';
import { DIO_3 } from './dio3';
import { DIO_4 } from './dio4';
import { DIO_5 } from './dio5';
import { DIO_6 } from './dio6';
import { DIO_7 } from './dio7';
import { DIO_8 } from './dio8';
import { DIO_9 } from './dio9';
import { DIO_10 } from './dio10';
import { DIO_11 } from './dio11';
import { DIO_12 } from './dio12';
import type { OpisVjezbe } from './tip';

/** How to do every built-in exercise. Loaded only when someone opens it, so the app starts as fast as before. */
export const OPISI: Record<string, OpisVjezbe> = { ...DIO_1, ...DIO_2, ...DIO_3, ...DIO_4, ...DIO_5, ...DIO_6, ...DIO_7, ...DIO_8, ...DIO_9, ...DIO_10, ...DIO_11, ...DIO_12 };
export type { OpisVjezbe };
