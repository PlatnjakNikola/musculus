/**
 * A rumble that builds while a button is held: short pulses, far apart at first and closer and longer toward the end,
 * so it feels like something filling up in your hand. Alternating on/off in ms, as navigator.vibrate takes it, and it
 * ends a little before `trajanje` so the stronger buzz when it's done stands out.
 */
export function uzorakDrzanja(trajanje: number): number[] {
  const r: number[] = [];
  let t = 0;
  let puls = 10;
  let razmak = 120;
  while (t + puls + razmak <= trajanje - 40) {
    r.push(puls, Math.round(razmak));
    t += puls + Math.round(razmak);
    puls = Math.min(24, puls + 1);
    razmak = Math.max(8, razmak * 0.74);
  }
  return r;
}

/** The buzz when a hold is done. */
export const VIBRACIJA_GOTOVO = 45;

/** Vibrates where the phone lets a web app do it (Android); does nothing elsewhere (iPhone doesn't allow it). */
export function vibriraj(uzorak: number | number[]): void {
  try { navigator.vibrate?.(uzorak); } catch { /* not allowed here */ }
}
