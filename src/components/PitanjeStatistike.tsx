import { useLocation } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { dokument } from '../lib/pristanak';
import { odgovori, useOdgovor } from '../lib/statistika';
import { praviTreninzi } from '../stanje';

/**
 * Asks once whether opened screens may be counted. On the quiet screens only: never over Today's Start, a workout or what
 * it earned, and not before someone has trained with the app. Both answers weigh the same, and it can wait.
 */
export function PitanjeStatistike() {
  const { p } = useStanje();
  const { pathname } = useLocation();
  if (useOdgovor() !== null || !/^\/(napredak|povijest|liga|profil)\/?$/.test(pathname) || praviTreninzi(p).length === 0) return null;
  return (
    <section className="pitanje-statistike" aria-label="Statistics">
      <strong>May I count which screens get opened?</strong>
      <p>It shows me what to improve. No cookies, no names, nothing from your workouts. <a href={dokument('cookies')}>More about it</a></p>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb" onClick={() => odgovori(false)}>No</button>
        <button type="button" className="gumb" onClick={() => odgovori(true)}>Yes</button>
      </div>
    </section>
  );
}
