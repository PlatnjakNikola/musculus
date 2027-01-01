/** The quiet gap before the hold is done, so the buzz that says "done" stands apart from the hold itself. */
const STANKA_PRIJE_KRAJA = 90;

/**
 * One steady buzz for the whole time a button is held, ending just before the hold does. A web app can't set how
 * strong a vibration is, only how long, and short pulses are too faint to feel on most phones, so it stays on.
 */
export const uzorakDrzanja = (trajanje: number): number => Math.max(0, trajanje - STANKA_PRIJE_KRAJA);

/** Two short buzzes when a hold is done. Alternating on/off in ms, as navigator.vibrate takes it. */
export const VIBRACIJA_GOTOVO = [45, 70, 45];

/**
 * What the workout feels like under the finger: a tick for a digit, a firmer one for the next step, long and deep for a set
 * that is done, longer still for a record. An iPhone has one tick for all of them (components/Tipka.tsx).
 */
export const DODIR = { znamenka: 24, dalje: 34, prag: 22, gotovo: [40, 45, 120], rekord: [40, 45, 40, 45, 200] };

let smije = true;
/** From Settings, as the app opens and whenever it changes. */
export const dopustiVibraciju = (da: boolean): void => { smije = da; };
export const smijeVibrirati = (): boolean => smije;

/** Vibrates where the phone lets a web app do it (Android) and the person didn't turn it off; does nothing elsewhere (iPhone doesn't allow it). */
export function vibriraj(uzorak: number | number[]): void {
  if (!smije && uzorak !== 0) return;
  try { navigator.vibrate?.(uzorak); } catch { /* not allowed here */ }
}
