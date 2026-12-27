import { Link } from 'react-router-dom';

/** An address with nothing behind it: a mistyped one, or an old link. The server has the same page (public/404.html). */
export function NemaStranice() {
  return (
    <main className="ekran nema-stranice">
      <span className="heroj-broj" aria-hidden="true">404</span>
      <h1>This page skipped leg day</h1>
      <p className="sporedno">There is nothing at this address. Your workouts are where you left them.</p>
      <Link to="/" replace className="gumb glavni">Go to Today</Link>
    </main>
  );
}
