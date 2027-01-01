import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MisUteg } from '../components/MisUteg';

const SALE = ['This page skipped leg day', 'A mouse carried this page off to the gym', 'Somebody didn\'t re-rack this page', 'I looked under every plate. Nothing.',
  'This page is resting. It said ten more minutes.', 'Zero reps, zero page'];

/**
 * An address with nothing behind it: a mistyped one, or an old link. The server answers such an address with this same
 * app (404.html, see vite.config.ts). `prvi`: for someone who hasn't started yet, where the app has no other screens.
 */
export function NemaStranice({ prvi }: { prvi?: boolean }) {
  const [sala, setSala] = useState(0);
  return (
    <main className={`ekran nema-stranice${prvi ? ' bez-nav' : ''}`}>
      <button type="button" className="nema-mis" aria-label="404. Tap the mouse for another joke" onClick={() => setSala((n) => (n + 1) % SALE.length)}><MisUteg /></button>
      <h1 aria-live="polite">{SALE[sala]}</h1>
      <p className="sporedno">There is nothing at this address. {prvi ? 'The app is where it always was.' : 'Your workouts are where you left them.'}</p>
      {prvi ? <a href="/" className="gumb glavni">Open Musculus</a> : <Link to="/" replace className="gumb glavni">Back to training</Link>}
    </main>
  );
}
