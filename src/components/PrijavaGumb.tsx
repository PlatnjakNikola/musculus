import { lazy, Suspense, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type { RezultatPrijave } from '../lib/oblak';
import { GoogleIkona } from './GoogleIkona';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

// Google's button and the account code load only after someone taps to sign in.
const Prijava = lazy(() => import('./Prijava'));

/** After signing in, the sheet's title says how it went. */
const NASLOV_NAKON: Record<RezultatPrijave, string> = {
  spremljeno: prevedi('You\'re signed in'),
  nova: prevedi('You\'re signed in'),
  vraceno: prevedi('Welcome back'),
  spojeno: prevedi('You\'re signed in'),
  sukob: prevedi('Workouts on both sides')
};

interface Prozor { naslov: string; uvod?: string; rezultat: RezultatPrijave | null; naNovom?: () => void }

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
  /** Someone with nothing saved in their account is new here: the sheet greets them and this starts the setup. */
  naNovom?: () => void;
}

/** A sign-in button in the app's own style. It opens a sheet that says what signing in does, with Google's button. */
export function PrijavaGumb({ tekst = prevedi('Sign in with Google'), className = 'gumb', ikona = true, naslov = prevedi('Sign in'), uvod, naNovom }: Svojstva) {
  return <button type="button" className={className} onClick={() => postavi({ naslov, uvod, rezultat: null, naNovom })}>{ikona && <GoogleIkona />}{tekst}</button>;
}

/** The sign-in sheet. Mounted once, above the screens, so it outlives whatever opened it. */
export function PrijavaProzor() {
  const p = useSyncExternalStore(pretplata, () => prozor);
  if (!p) return null;
  const zatvori = () => postavi(null);
  return createPortal(
    <Sheet naslov={!p.rezultat ? p.naslov : p.rezultat === 'nova' && p.naNovom ? prevedi('Welcome to Musculus') : NASLOV_NAKON[p.rezultat]} onZatvori={zatvori}>
      <Suspense fallback={<span className="sporedno mali" style={{ minHeight: 160 }}>{prevedi('Loading…')}</span>}>
        <Prijava uvod={p.uvod} rezultat={p.rezultat} naNovom={p.naNovom} onRezultat={(r) => {
          // Workouts came back: the app is already on Today under the sheet, so there is nothing left to say.
          if (r === 'vraceno') postavi(null);
          else if (prozor) postavi({ ...prozor, rezultat: r });
        }} onGotovo={zatvori} />
      </Suspense>
    </Sheet>,
    document.body
  );
}
