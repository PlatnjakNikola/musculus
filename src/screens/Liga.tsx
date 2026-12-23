import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { MojDots } from '../components/LigaDijelovi';
import { PutIPravila, RangHero } from '../components/RangLige';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { useStanje } from '../kontekst';
import { usePozivnica } from '../lib/pozivnica';
import { useRacun } from '../lib/racun';

// Your place on the ladder works on this phone for everyone; the standings, friend leagues and DOTS ladder load only for someone signed in.
const LigaRacun = lazy(() => import('./LigaRacun'));

export function Liga() {
  const racun = useRacun();
  const prijavljen = !!racun.email && !racun.prekinuto;
  if (prijavljen) {
    return (
      <Suspense fallback={<main className="ekran"><h1>League</h1><span className="sporedno">Loading your league…</span></main>}>
        <LigaRacun />
      </Suspense>
    );
  }
  return <LigaBezRacuna prekinuto={racun.prekinuto} />;
}

function LigaBezRacuna({ prekinuto }: { prekinuto: boolean }) {
  const { pr } = useStanje();
  const [kartica, setKartica] = useState<'tjedna' | 'dots'>('tjedna');
  const pozivnica = usePozivnica();
  return (
    <main className="ekran">
      <h1>League</h1>
      <p className="sporedno" style={{ marginTop: -8 }}>How much you train. How strong you are is your <Link to="/napredak" style={{ color: 'var(--primary)', fontWeight: 600 }}>rank</Link>.</p>
      <div className="segmenti" role="tablist" aria-label="League type">
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Global league</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>Strength (DOTS)</button>
      </div>
      {kartica === 'tjedna' && (
        <>
          <RangHero r={pr.rangLige} />
          <PutIPravila liga={pr.rangLige.liga} />
        </>
      )}
      {kartica === 'dots' && (
        <>
          <MojDots />
          {pr.dots && (
            <section className="kartica">
              <span className="sporedno mali">Roughly where you stand</span>
              <span style={{ fontSize: 15 }}>{pr.dots < 200 ? 'Getting started. Most recreational lifters are between 200 and 300.' : pr.dots < 300 ? 'A typical recreational lifter who trains regularly.' : pr.dots < 400 ? 'Very good, above most people in the gym.' : 'Competition level.'}</span>
            </section>
          )}
          <span className="sporedno mali">Sign in to see where you stand among everyone, and to compare with your friends.</span>
        </>
      )}
      <section className="kartica" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>{pozivnica ? 'You\'re invited to a league' : prekinuto ? 'Sign in again to stay in the standings' : 'See where you stand among everyone'}</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {pozivnica && 'Sign in and you can join it right here. '}
          Your league above counts already. Sign in with Google for the season's standings and friend leagues: others see your name, rank and league, never your weights, bodyweight, age or measurements. It also backs up your workouts.
        </span>
        <PrijavaGumb />
      </section>
    </main>
  );
}
