/** The quiet gap before the hold is done, so the buzz that says "done" stands apart from the hold itself. */
const STANKA_PRIJE_KRAJA = 90;

/**
 * One steady buzz for the whole time a button is held, ending just before the hold does. A web app can't set how
 * strong a vibration is, only how long, and short pulses are too faint to feel on most phones, so it stays on.
 */
export const uzorakDrzanja = (trajanje: number): number => Math.max(0, trajanje - STANKA_PRIJE_KRAJA);

/** Two short buzzes when a hold is done. Alternating on/off in ms, as navigator.vibrate takes it. */
export const VIBRACIJA_GOTOVO = [45, 70, 45];

/** Vibrates where the phone lets a web app do it (Android); does nothing elsewhere (iPhone doesn't allow it). */
export function vibriraj(uzorak: number | number[]): void {
  try { navigator.vibrate?.(uzorak); } catch { /* not allowed here */ }
}
