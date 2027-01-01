import { waitUntil } from '@vercel/functions';

/** The app's database, the same public address and key the app itself has (.env, which a server function doesn't see). */
export const BAZA = 'https://maqbseythfxpahohhihz.supabase.co';
export const JAVNI_KLJUC = 'sb_publishable_HiFhfZF16cIx1UtrYLyEbA_BApT-A_E';

/**
 * Counts something that went wrong on the server or at a push service, in the same place as the app's own errors
 * (0011_greske.sql). Only what broke: never a phone's address, a network or a text. Nobody waits for it.
 */
export function prijavi(vrsta: 'push' | 'server', poruka: string): void {
  // Only on the live server: a test or a preview has nothing to report.
  if (process.env.VERCEL_ENV !== 'production') return;
  const tijelo = { p_vrsta: vrsta, p_poruka: poruka.slice(0, 200), p_mjesto: '', p_verzija: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? 'dev', p_platforma: 'server' };
  waitUntil(fetch(`${BAZA}/rest/v1/rpc/javi_gresku`, {
    method: 'POST', headers: { apikey: JAVNI_KLJUC, 'Content-Type': 'application/json' }, body: JSON.stringify(tijelo), signal: AbortSignal.timeout(5000)
  }).catch(() => undefined));
}
