import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MisUteg } from '../components/MisUteg';
import { prevedi } from '../lib/jezik';

const SALE = [prevedi('This page skipped leg day'), prevedi('A mouse carried this page off to the gym'), prevedi('Somebody didn\'t re-rack this page'), prevedi('I looked under every plate. Nothing.'),
  prevedi('This page is resting. It said ten more minutes.'), prevedi('Zero reps, zero page')];

/**
 * An address with nothing behind it: a mistyped one, or an old link. The server answers such an address with this same
 * app (404.html, see vite.config.ts). `prvi`: for someone who hasn't started yet, where the app has no other screens.
 */
export function NemaStranice({ prvi }: { prvi?: boolean }) {
  const [sala, setSala] = useState(0);
  return (
    <main className={`ekran nema-stranice${prvi ? ' bez-nav' : ''}`}>
      <button type="button" className="nema-mis" aria-label={prevedi('404. Tap the mouse for another joke')} onClick={() => setSala((n) => (n + 1) % SALE.length)}><MisUteg /></button>
      <h1 aria-live="polite">{SALE[sala]}</h1>
      <p className="sporedno">{prevedi('There is nothing at this address. {0}', prvi ? prevedi('The app is where it always was.') : prevedi('Your workouts are where you left them.'))}</p>
      {prvi ? <a href="/" className="gumb glavni">{prevedi('Open Musculus')}</a> : <Link to="/" replace className="gumb glavni">{prevedi('Back to training')}</Link>}
    </main>
  );
}
