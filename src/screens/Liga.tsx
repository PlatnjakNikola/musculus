import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { BOJA_RANGA, RankIcon } from '../components/RankIcon';
import { useStanje } from '../kontekst';
import { useRacun } from '../lib/racun';
import { dodajDane, kljucTjedna, kratkiDatum, pocetakTjedna } from '../lib/vrijeme';

const LIGE = [
  ['Mouse', 'var(--bronze)'], ['Rabbit', 'var(--silver)'], ['Fox', 'var(--gold)'],
  ['Wolf', 'var(--platinum)'], ['Bear', 'var(--emerald)'], ['Gorilla', 'var(--diamond)']
] as const;

export function Liga() {
  const { p, pr } = useStanje();
  const [kartica, setKartica] = useState<'tjedna' | 'dots'>('tjedna');
  const racun = useRacun();
  const prijavljen = !!racun.email && !racun.prekinuto;

  const sada = new Date();
  const pocetak = pocetakTjedna(sada);
  const tjedni = Array.from({ length: 8 }, (_, i) => {
    const od = dodajDane(pocetak, -7 * (7 - i));
    const k = kljucTjedna(od);
    const xp = p.xp.filter((x) => kljucTjedna(new Date(x.datum)) === k).reduce((a, x) => a + x.xp, 0);
    return { od, xp, ovaj: i === 7 };
  });
  const max = Math.max(150, ...tjedni.map((t) => t.xp));
  const preostaloDana = 7 - Math.floor((sada.getTime() - pocetak.getTime()) / 864e5);
  const najbolji = Math.max(...tjedni.slice(0, 7).map((t) => t.xp));
  const dots = pr.dots;

  return (
    <main className="ekran">
      <h1>League</h1>
      {prijavljen ? (
        <section className="kartica uska" style={{ gap: 4 }}>
          <strong>You're in</strong>
          <span className="sporedno mali">Signed in as {racun.email}. Leagues start soon, and you'll be placed in your first one then.</span>
          {racun.sukob && <Link to="/postavke#racun" className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>Your cloud backup needs you: pick a copy</Link>}
        </section>
      ) : (
        <section className="kartica" style={{ gap: 10 }}>
          <h2 style={{ fontSize: 18 }}>{racun.prekinuto ? 'Sign in again to stay in the league' : 'Leagues need a Google account'}</h2>
          <span className="sporedno" style={{ fontSize: 14 }}>Others in your league see your name, rank and weekly XP. Never your weights, bodyweight, age or measurements. Signing in also backs up your workouts.</span>
          <PrijavaGumb />
        </section>
      )}
      <div className="segmenti" role="tablist" aria-label="League type">
        <button type="button" role="tab" aria-selected={kartica === 'tjedna'} onClick={() => setKartica('tjedna')}>Weekly league</button>
        <button type="button" role="tab" aria-selected={kartica === 'dots'} onClick={() => setKartica('dots')}>Strength (DOTS)</button>
      </div>

      {kartica === 'tjedna' && (
        <>
          <section className="kartica">
            <div className="red razmak">
              <span className="sporedno mali">This week</span>
              <span className="sporedno mali">{preostaloDana === 1 ? 'Last day' : `${preostaloDana} days left`}</span>
            </div>
            <span className="broj" style={{ fontSize: 36, color: 'var(--reward)' }}>{pr.xpOvajTjedan} XP</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 96 }} role="img" aria-label={`XP over the last 8 weeks: ${tjedni.map((t) => t.xp).join(', ')}`}>
              {tjedni.map((t, i) => (
                <div key={i} className="stup" style={{ gap: 4, alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                  <span style={{ width: '100%', maxWidth: 28, height: `${Math.max(4, (t.xp / max) * 76)}px`, borderRadius: 6, background: t.ovaj ? 'var(--reward)' : 'var(--primary)', opacity: t.ovaj ? 1 : 0.35 + (i / 7) * 0.4 }} />
                  <span className="sporedno" style={{ fontSize: 10 }}>{kratkiDatum(t.od)}</span>
                </div>
              ))}
            </div>
            <span className="sporedno mali">{najbolji > 0 ? `Best week in the last 2 months: ${najbolji} XP.` : 'Every workout, warm-up, core block and PR earns XP.'}</span>
          </section>

          <section className="kartica">
            <h2 style={{ fontSize: 18 }}>How the league works</h2>
            <ol className="stup" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
              {LIGE.map(([n, boja], i) => (
                <li key={n} className="red" style={{ gap: 10 }}>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: boja }} />
                  <span style={{ fontWeight: i === 0 ? 700 : 500 }}>{n}</span>
                  {i === 0 && <span className="sporedno mali">everyone starts here</span>}
                </li>
              ))}
            </ol>
            <p className="sporedno" style={{ fontSize: 14 }}>Every week you're matched with about 20 people who train at a similar pace. The top 5 by XP move up a league, the bottom 5 move down. XP has a daily max, so consistency wins, not whoever spends the most hours in the gym.</p>
          </section>
        </>
      )}

      {kartica === 'dots' && (
        <>
          <section className="kartica red" style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            {pr.ukupno && <RankIcon rang={pr.ukupno.rang} size={52} />}
            <div className="stup" style={{ gap: 4 }}>
              <span className="sporedno mali">Your DOTS score</span>
              <span className="broj" style={{ fontSize: 32 }}>{dots ? Math.round(dots) : '–'}</span>
              {pr.ukupno && <span style={{ fontWeight: 600, color: BOJA_RANGA[pr.ukupno.rang] }}>{pr.ukupno.naziv}</span>}
            </div>
          </section>
          <p className="sporedno" style={{ fontSize: 14 }}>
            DOTS is your estimated 1RM in the bench, squat and deadlift added up and adjusted for bodyweight, so lighter and heavier people can be compared fairly. Men and women are ranked separately, and your bodyweight is never shown to anyone.
          </p>
          {!dots && <p className="sporedno" style={{ fontSize: 14 }}>For DOTS you need your bodyweight and a result in all three lifts (bench, squat and deadlift, or their variations) in the last 12 weeks.</p>}
          {dots && (
            <section className="kartica">
              <span className="sporedno mali">Roughly where you stand</span>
              <span style={{ fontSize: 15 }}>{dots < 200 ? 'Getting started. Most recreational lifters are between 200 and 300.' : dots < 300 ? 'A typical recreational lifter who trains regularly.' : dots < 400 ? 'Very good, above most people in the gym.' : 'Competition level.'}</span>
            </section>
          )}
          <span className="oznaka plava">Friends and city leaderboards are coming</span>
        </>
      )}
    </main>
  );
}
