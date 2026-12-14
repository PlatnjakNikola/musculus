import { lazy, Suspense, useState } from 'react';
import { GoogleIkona } from './GoogleIkona';

// Google's button and the account code load only after someone taps to sign in.
const GoogleGumb = lazy(() => import('./GoogleGumb').then((m) => ({ default: m.GoogleGumb })));

/** "Sign in with Google" in the app's own style; tapping it brings up Google's button to pick the account. */
export function PrijavaGumb({ tekst = 'Sign in with Google' }: { tekst?: string }) {
  const [aktivno, setAktivno] = useState(false);
  if (aktivno) return <Suspense fallback={<span className="sporedno mali">Loading…</span>}><GoogleGumb /></Suspense>;
  return <button type="button" className="gumb" onClick={() => setAktivno(true)}><GoogleIkona />{tekst}</button>;
}
