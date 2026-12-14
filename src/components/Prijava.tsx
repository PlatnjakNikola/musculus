import type { RezultatPrijave } from '../lib/oblak';
import { GoogleGumb } from './GoogleGumb';
import { Ikona } from './Ikona';

const ZAVRSETAK: Record<RezultatPrijave, { naslov: string; tekst: string }> = {
  spremljeno: { naslov: 'You\'re signed in', tekst: 'Your workouts are backed up, and every change from now on is saved on its own.' },
  nova: { naslov: 'You\'re signed in', tekst: 'There\'s no backup in this account yet. Everything you log from now on is backed up.' },
  vraceno: { naslov: 'Welcome back', tekst: 'Your workouts are back on this phone.' }, // the sheet closes on its own
  sukob: { naslov: 'Pick which copy to keep', tekst: 'This phone and your cloud backup are different. Nothing was replaced; choose the one to keep in Settings.' }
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
export default function Prijava({ uvod, rezultat, onRezultat, onGotovo }: {
  uvod?: string;
  rezultat: RezultatPrijave | null;
  onRezultat: (r: RezultatPrijave) => void;
  onGotovo: () => void;
}) {
  if (rezultat) {
    const z = ZAVRSETAK[rezultat];
    return (
      <div className="stup" style={{ gap: 14 }} role="status">
        <div className="red" style={{ gap: 12, alignItems: 'center' }}>
          <span style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', flex: 'none', background: rezultat === 'sukob' ? 'var(--reward)' : 'var(--primary)', color: '#fff' }}>
            <Ikona ime={rezultat === 'sukob' ? 'zastava' : 'kvacica'} velicina={20} debljina={2.4} />
          </span>
          <strong style={{ fontSize: 17 }}>{z.naslov}</strong>
        </div>
        <span className="sporedno" style={{ fontSize: 15 }}>{z.tekst}</span>
        {rezultat === 'sukob'
          // A plain link: the sheet also opens on the welcome screen, which has no router.
          ? <a href="/postavke#racun" className="gumb glavni">Open Settings</a>
          : <button type="button" className="gumb glavni" onClick={onGotovo}>Done</button>}
      </div>
    );
  }

  return (
    <div className="stup" style={{ gap: 16 }}>
      {uvod && <span className="sporedno" style={{ fontSize: 15 }}>{uvod}</span>}
      <ul className="stup" style={{ gap: 10, listStyle: 'none', margin: 0, padding: 0 }}>
        <Stavka>Your workouts are backed up on their own and come back on any phone.</Stavka>
        <Stavka>Your league sees your name, rank and weekly XP. Never your weights, bodyweight, age or measurements.</Stavka>
      </ul>
      <GoogleGumb onPrijava={onRezultat} />
      <a className="sporedno mali" href="/privacy.html" style={{ alignSelf: 'center' }}>How your data is kept</a>
    </div>
  );
}
