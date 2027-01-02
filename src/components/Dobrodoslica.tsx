import type { CSSProperties } from 'react';
import { usePozivnica } from '../lib/pozivnica';
import { dokument } from '../lib/pristanak';
import { useRacun } from '../lib/racun';
import { PrijavaGumb } from './PrijavaGumb';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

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
        <span className="dd-naljepnica">{prevedi('No account needed')}</span>
      </header>
      <p className="dd-latinski">{prevediRedak('<0>mus·cu·lus</0> <1>Latin.</1> A muscle. Literally: a little mouse.', (x) => <span className="dd-rijec">{x}</span>, (x) => <i>{x}</i>)}</p>

      <div className="dd-sredina">
        <h1 className="dd-naslov">
          <span className="dd-red"><span style={k(0)}>{prevedi('Heavy things')}</span></span>
          <span className="dd-red"><span style={k(1)}>{prevedi('don\'t lift')}</span></span>
          <span className="dd-red"><span className="dd-zar" style={k(2)}>{prevedi('themselves.')}</span></span>
        </h1>
        <p className="dd-opis">{prevedi('Your plan. A rank for every muscle. Leagues with friends.')}</p>
      </div>

      <div className="dd-dno">
        <button type="button" className="dd-start" onClick={onStart}>
          <span>{prevedi('Start')}</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dd-sitno" role="status">{racun.email
          ? prevedi('Signed in as {0}. You\'re new here: answer 8 quick questions, and everything you log is backed up.', racun.email)
          : pozivnica
            ? prevedi('You\'re invited to a league. Set up first (8 quick questions) or sign in, then join it from the League tab.')
            : prevedi('8 quick questions, then your plan. Everything stays on this phone.')}</span>
        {/* On a new phone the account or a backup file brings everything back, so there is nothing to answer. */}
        {!racun.email && (
          <PrijavaGumb className="dd-prijava" tekst={prevedi('Sign in or sign up with Google')} naslov={prevedi('Sign in with Google')}
            uvod={prevedi('Signed in before? Everything comes back: workouts, plan and ranks. New here? Your account keeps a backup of all of it.')}
            naNovom={onStart} />
        )}
        <span className="dd-sitno">{prevediRedak('By starting you accept the <0>terms</0> and <1>privacy policy</1>', (x) => <a href={dokument('terms')}>{x}</a>, (x) => <a href={dokument('privacy')}>{x}</a>)}.</span>
        <button type="button" className="dd-kopija" onClick={onKopija}>{prevedi('Restore backup')}</button>
        {greska && <p role="alert" className="dd-greska">{greska}</p>}
      </div>
    </main>
  );
}
