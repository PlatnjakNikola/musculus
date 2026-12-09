import { DIO_1 } from './dio1';
import { DIO_2 } from './dio2';
import { DIO_3 } from './dio3';
import { DIO_4 } from './dio4';
import type { OpisVjezbe } from './tip';

/** How to do every built-in exercise. Loaded only when someone opens it, so the app starts as fast as before. */
export const OPISI: Record<string, OpisVjezbe> = { ...DIO_1, ...DIO_2, ...DIO_3, ...DIO_4 };
export { VIDEI } from './videi';
export type { OpisVjezbe };
