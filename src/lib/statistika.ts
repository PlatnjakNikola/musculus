import { useSyncExternalStore } from 'react';
import { obrazacAdrese } from './adrese';

/**
 * Counting which screens get opened, with Vercel Web Analytics. Off until someone says yes: before that its script isn't
 * even loaded, and after a "no" nothing asks again. It gets the kind of screen ("/vjezba/:id"), never which exercise.
 */
const KLJUC = 'musculus-statistika';
const slusaci = new Set<() => void>();

export type Odgovor = 'da' | 'ne' | null;
export function odgovor(): Odgovor {
  try {
    const x = localStorage.getItem(KLJUC);
    return x === 'da' || x === 'ne' ? x : null;
  } catch {
    // Nowhere to keep an answer: not counted, and not asked on every screen.
    return 'ne';
  }
}

/** What goes to the server for one opened screen. */
export function bezOsobnog<T extends { url: string }>(e: T): T | null {
  if (odgovor() !== 'da') return null;
  const u = new URL(e.url);
  return { ...e, url: u.origin + (obrazacAdrese(u.pathname) ?? '/404') };
}

let pokrenuta = false;
/** Starts the counting where it was agreed to. A blocked or missing script changes nothing for the app. */
export function pokreniStatistiku(): void {
  if (pokrenuta || odgovor() !== 'da') return;
  pokrenuta = true;
  void import('@vercel/analytics').then((m) => m.inject({ beforeSend: bezOsobnog, debug: false })).catch(() => { pokrenuta = false; });
}

export function odgovori(da: boolean): void {
  try {
    localStorage.setItem(KLJUC, da ? 'da' : 'ne');
  } catch {
    // Stays unanswered, and off.
  }
  slusaci.forEach((f) => f());
  pokreniStatistiku();
}

export const useOdgovor = (): Odgovor => useSyncExternalStore((f) => { slusaci.add(f); return () => { slusaci.delete(f); }; }, odgovor);
