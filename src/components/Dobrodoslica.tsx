import type { CSSProperties } from 'react';
import { usePozivnica } from '../lib/pozivnica';
import { dokument } from '../lib/pristanak';
import { useRacun } from '../lib/racun';
import { PrijavaGumb } from './PrijavaGumb';

// Google's button and the account code load only after someone asks to sign in.

/**
 * The very first screen, in the app's paper, ink and yellow: what the app is in one line, and two ways in, both in sight
 * on a small phone without scrolling.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const racun = useRacun();
  const pozivnica = usePozivnica();
  const k = (n: number) => ({ '--k': n }) as CSSProperties;

  return (
    <main className="dd">
      <header className="dd-vrh">
        <span className="dd-ime"><img src="/favicon.svg" alt="" width="34" height="34" />Musculus</span>
        <span className="dd-naljepnica">No account needed</span>
      </header>
      <p className="dd-latinski"><span className="dd-rijec">mus·cu·lus</span> <i>Latin.</i> A muscle. Literally: a little mouse.</p>

      <div className="dd-sredina">
        <h1 className="dd-naslov">
          <span className="dd-red"><span style={k(0)}>Heavy things</span></span>
          <span className="dd-red"><span style={k(1)}>don&apos;t lift</span></span>
          <span className="dd-red"><span className="dd-zar" style={k(2)}>themselves.</span></span>
        </h1>
        <p className="dd-opis">Your plan. A rank for every muscle. Leagues with friends.</p>
      </div>

      <div className="dd-dno">
        <button type="button" className="dd-start" onClick={onStart}>
          <span>Start</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dd-sitno" role="status">{racun.email
          ? `Signed in as ${racun.email}. You're new here: answer 8 quick questions, and everything you log is backed up.`
          : pozivnica
            ? 'You\'re invited to a league. Set up first (8 quick questions) or sign in, then join it from the League tab.'
            : '8 quick questions, then your plan. Everything stays on this phone.'}</span>
        {/* On a new phone the account or a backup file brings everything back, so there is nothing to answer. */}
        {!racun.email && (
          <PrijavaGumb className="dd-prijava" tekst="Sign in or sign up with Google" naslov="Sign in with Google"
            uvod="Signed in before? Everything comes back: workouts, plan and ranks. New here? Your account keeps a backup of all of it."
            naNovom={onStart} />
        )}
        <span className="dd-sitno">By starting you accept the <a href={dokument('terms')}>terms</a> and <a href={dokument('privacy')}>privacy policy</a>.</span>
        <button type="button" className="dd-kopija" onClick={onKopija}>Restore backup</button>
        {greska && <p role="alert" className="dd-greska">{greska}</p>}
      </div>
    </main>
  );
}
