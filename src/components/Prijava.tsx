import type { RezultatPrijave } from '../lib/oblak';
import { GoogleGumb } from './GoogleGumb';
import { Ikona } from './Ikona';

const ZAVRSETAK: Record<RezultatPrijave, string> = {
  spremljeno: 'Your workouts are backed up, and every change from now on is saved on its own.',
  nova: 'There\'s no backup in this account yet. Everything you log from now on is backed up.',
  vraceno: 'Your workouts are back on this phone.', // the sheet closes on its own
  sukob: 'This phone and your cloud backup are different. Nothing was replaced; choose the one to keep in Settings.'
};

function Stavka({ children }: { children: string }) {
  return (
    <li className="red" style={{ gap: 10, alignItems: 'flex-start' }}>
      <span style={{ color: 'var(--primary)', flex: 'none', marginTop: 1 }}><Ikona ime="kvacica" velicina={18} debljina={2.2} /></span>
      <span style={{ fontSize: 15 }}>{children}</span>
    </li>
  );
}

/** What's inside the sign-in sheet: what signing in does, Google's button, then how it went. */
export default function Prijava({ uvod, rezultat, naNovom, onRezultat, onGotovo }: {
  uvod?: string;
  rezultat: RezultatPrijave | null;
  naNovom?: () => void;
  onRezultat: (r: RezultatPrijave) => void;
  onGotovo: () => void;
}) {
  // "Already have an account?" with a Google account that has nothing saved here: that's a new member, not a return.
  if (rezultat === 'nova' && naNovom) {
    return (
      <div className="stup" style={{ gap: 14 }} role="status">
        <span className="sporedno" style={{ fontSize: 15 }}>There's nothing saved in this Google account yet, so you're starting fresh. Answer 8 quick questions and get your plan. Everything you log is backed up from the first set.</span>
        <button type="button" className="gumb glavni" onClick={() => { onGotovo(); naNovom(); }}>Let's start</button>
      </div>
    );
  }

  if (rezultat) {
    return (
      <div className="stup" style={{ gap: 14 }} role="status">
        <span className="sporedno" style={{ fontSize: 15 }}>{ZAVRSETAK[rezultat]}</span>
        {rezultat === 'sukob'
          // A plain link: the sheet also opens on the welcome screen, which has no router.
          ? <a href="/postavke/racun" className="gumb glavni">Open Settings</a>
          : <button type="button" className="gumb glavni" onClick={onGotovo}>Done</button>}
      </div>
    );
  }

  return (
    <div className="stup" style={{ gap: 16 }}>
      {uvod && <span className="sporedno" style={{ fontSize: 15 }}>{uvod}</span>}
      <ul className="stup" style={{ gap: 10, listStyle: 'none', margin: 0, padding: 0 }}>
        <Stavka>Your workouts are backed up on their own and come back on any phone.</Stavka>
        <Stavka>Others in the league see your name, rank, place and strength score. Never your weights, bodyweight, age or measurements.</Stavka>
      </ul>
      <GoogleGumb onPrijava={onRezultat} />
      <a className="sporedno mali" href="/privacy.html" style={{ alignSelf: 'center' }}>How your data is kept</a>
    </div>
  );
}
