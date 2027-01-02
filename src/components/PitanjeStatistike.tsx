import { useLocation } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { dokument } from '../lib/pristanak';
import { odgovori, useOdgovor } from '../lib/statistika';
import { praviTreninzi } from '../stanje';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/**
 * Asks once whether opened screens may be counted. On the quiet screens only: never over Today's Start, a workout or what
 * it earned, and not before someone has trained with the app. Both answers weigh the same, and it can wait.
 */
export function PitanjeStatistike() {
  const { p } = useStanje();
  const { pathname } = useLocation();
  if (useOdgovor() !== null || !/^\/(napredak|povijest|liga|profil)\/?$/.test(pathname) || praviTreninzi(p).length === 0) return null;
  return (
    <section className="pitanje-statistike" aria-label={prevedi('Statistics')}>
      <strong>{prevedi('May I count which screens get opened?')}</strong>
      <p>{prevediRedak('It shows me what to improve. No cookies, no names, nothing from your workouts. <0>More about it</0>', (x) => <a href={dokument('cookies')}>{x}</a>)}</p>
      <div className="red" style={{ gap: 8 }}>
        <button type="button" className="gumb" onClick={() => odgovori(false)}>{prevedi('No')}</button>
        <button type="button" className="gumb" onClick={() => odgovori(true)}>{prevedi('Yes')}</button>
      </div>
    </section>
  );
}
