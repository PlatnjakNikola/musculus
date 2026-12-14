import { lazy, Suspense, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { RezultatPrijave } from '../lib/oblak';
import { GoogleIkona } from './GoogleIkona';
import { Sheet } from './Sheet';

// Google's button and the account code load only after someone taps to sign in.
const Prijava = lazy(() => import('./Prijava'));

interface Prozor { naslov: string; uvod?: string; rezultat: RezultatPrijave | null }

// The open sheet lives here, not in the button: signing in hides the button that opened it (the League card, the
// offer after a workout, the whole welcome screen), and the sheet has to stay to say how it went.
let prozor: Prozor | null = null;
const slusaci = new Set<() => void>();
function postavi(p: Prozor | null) {
  prozor = p;
  slusaci.forEach((f) => f());
}
function pretplata(f: () => void) {
  slusaci.add(f);
  return () => { slusaci.delete(f); };
}

interface Svojstva {
  tekst?: string;
  /** The app's button by default; the welcome screen passes its own link style. */
  className?: string;
  ikona?: boolean;
  naslov?: string;
  uvod?: string;
}

/** A sign-in button in the app's own style. It opens a sheet that says what signing in does, with Google's button. */
export function PrijavaGumb({ tekst = 'Sign in with Google', className = 'gumb', ikona = true, naslov = 'Sign in', uvod }: Svojstva) {
  return <button type="button" className={className} onClick={() => postavi({ naslov, uvod, rezultat: null })}>{ikona && <GoogleIkona />}{tekst}</button>;
}

/** The sign-in sheet. Mounted once, above the screens, so it outlives whatever opened it. */
export function PrijavaProzor() {
  const p = useSyncExternalStore(pretplata, () => prozor);
  if (!p) return null;
  const zatvori = () => postavi(null);
  return createPortal(
    <Sheet naslov={p.naslov} onZatvori={zatvori}>
      <Suspense fallback={<span className="sporedno mali" style={{ minHeight: 160 }}>Loading…</span>}>
        <Prijava uvod={p.uvod} rezultat={p.rezultat} onRezultat={(r) => {
          // Workouts came back: the app is already on Today under the sheet, so there is nothing left to say.
          if (r === 'vraceno') postavi(null);
          else if (prozor) postavi({ ...prozor, rezultat: r });
        }} onGotovo={zatvori} />
      </Suspense>
    </Sheet>,
    document.body
  );
}
