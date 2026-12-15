import { lazy, Suspense, useState, type CSSProperties } from 'react';
import { MojDots } from '../components/LigaDijelovi';
import { bojaLige, GrbLige, Odbrojavanje, PravilaLige } from '../components/LigaPrikaz';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { useStanje } from '../kontekst';
import { usePozivnica } from '../lib/pozivnica';
import { useRacun } from '../lib/racun';

// The live league (groups, friend leagues, the DOTS ladder) loads only for someone signed in.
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
      <section className="kartica" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 18 }}>{pozivnica ? 'You\'re invited to a league' : prekinuto ? 'Sign in again to stay in the league' : 'Leagues need a Google account'}</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {pozivnica && 'Sign in and you can join it right here. '}
          Others in your league see your name, rank and weekly XP. Never your weights, bodyweight, age or measurements. Signing in also backs up your workouts.
        </span>
        <PrijavaGumb />
      </section>
      <div className="segmenti" role="tablist" aria-label="League type">
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Global league</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>Strength (DOTS)</button>
      </div>
      {kartica === 'tjedna' && (
        <>
          <section className="liga-hero" style={{ '--liga': bojaLige(0) } as CSSProperties}>
            <GrbLige liga={0} velicina={104} sjaj />
            <span className="liga-hero-naziv">Mouse League</span>
            <span style={{ fontSize: 15, maxWidth: 300 }}>Your first league. Sign in, finish a workout and you're in a group of up to 20 people racing for XP this week.</span>
            <div className="liga-hero-stat"><span><strong>{pr.xpOvajTjedan}</strong> XP this week</span><Odbrojavanje /></div>
          </section>
          <PravilaLige gost />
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
    </main>
  );
}
