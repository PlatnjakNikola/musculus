import { useEffect, useState } from 'react';
import { db } from '../db';
import type { RezultatPrijave } from '../lib/oblak';
import { dokument, prihvaceniUvjeti, stoTraziti, zapisiPristanak } from '../lib/pristanak';
import { GoogleGumb } from './GoogleGumb';
import { GoogleIkona } from './GoogleIkona';
import { Ikona } from './Ikona';
import { PristanakKvacice } from './Pristanak';
import { SpajanjeIzbor } from './SpajanjeIzbor';
import { prevedi } from '../lib/jezik';

const ZAVRSETAK: Record<RezultatPrijave, string> = {
  spremljeno: prevedi('Your workouts are backed up, and every change from now on is saved on its own.'),
  nova: prevedi('There\'s no backup in this account yet. Everything you log from now on is backed up.'),
  vraceno: prevedi('Your workouts are back on this phone.'), // the sheet closes on its own
  spojeno: prevedi('This phone and your account now have the same workouts, and stay the same from now on.'),
  sukob: '' // the sheet asks instead
};

function Stavka({ children }: { children: string }) {
  return (
    <li className="red" style={{ gap: 12, alignItems: 'flex-start' }}>
      <span style={{ color: 'var(--text)', flex: 'none', marginTop: 1 }}><Ikona ime="kvacica" velicina={18} debljina={2.2} /></span>
      <span style={{ fontSize: '1rem' }}>{children}</span>
    </li>
  );
}

/** Google's button, once the backup is agreed to. Until then Google isn't contacted either. */
function UzPristanak({ onPrijava }: { onPrijava: (r: RezultatPrijave) => void }) {
  // Asked once, when the sheet opens: ticking a box writes it down, and that must not take the box away.
  const [traziti, setTraziti] = useState<{ uvjeti: boolean; zdravlje: boolean } | null>(null);
  const [uvjeti, setUvjeti] = useState(false);
  const [zdravlje, setZdravlje] = useState(false);
  useEffect(() => { void db.profil.get('ja').then((p) => setTraziti(stoTraziti(p, true))); }, []);
  const sve = !!traziti && (!traziti.uvjeti || uvjeti) && (!traziti.zdravlje || zdravlje);
  useEffect(() => {
    if (sve && traziti && (traziti.uvjeti || traziti.zdravlje)) void zapisiPristanak({ ...(traziti.uvjeti ? prihvaceniUvjeti() : {}), ...(traziti.zdravlje ? { zdravlje: new Date().toISOString() } : {}) });
  }, [sve, traziti]);
  if (!traziti) return null;
  return (
    <>
      <PristanakKvacice traziti={traziti} uvjeti={uvjeti} zdravlje={zdravlje} onUvjeti={setUvjeti} onZdravlje={setZdravlje} />
      {sve ? <GoogleGumb onPrijava={onPrijava} /> : <button type="button" className="gumb" disabled><GoogleIkona />{prevedi('Continue with Google')}</button>}
    </>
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
  // From the welcome screen, with a Google account that has nothing saved here: that's a new member, not a return.
  if (rezultat === 'nova' && naNovom) {
    return (
      <div className="stup" style={{ gap: 16 }} role="status">
        <span className="sporedno" style={{ fontSize: '1rem' }}>{prevedi('Nothing is saved in this Google account yet. Answer 8 quick questions and get your plan.')}</span>
        <button type="button" className="gumb glavni" onClick={() => { onGotovo(); naNovom(); }}>{prevedi('Let\'s start')}</button>
      </div>
    );
  }

  if (rezultat === 'sukob') return <SpajanjeIzbor onGotovo={() => onRezultat('spojeno')} />;

  if (rezultat) {
    return (
      <div className="stup" style={{ gap: 16 }} role="status">
        <span className="sporedno" style={{ fontSize: '1rem' }}>{ZAVRSETAK[rezultat]}</span>
        <button type="button" className="gumb glavni" onClick={onGotovo}>{prevedi('Done')}</button>
      </div>
    );
  }

  return (
    <div className="stup" style={{ gap: 16 }}>
      {uvod && <span className="sporedno" style={{ fontSize: '1rem' }}>{uvod}</span>}
      <ul className="stup" style={{ gap: 12, listStyle: 'none', margin: 0, padding: 0 }}>
        <Stavka>{prevedi('Your workouts are backed up on their own and stay the same on every phone you sign in on.')}</Stavka>
        <Stavka>{prevedi('Others in the league see your name, rank, place and strength score. Never your weights, bodyweight, age or measurements.')}</Stavka>
      </ul>
      <UzPristanak onPrijava={onRezultat} />
      <a className="sporedno mali" href={dokument('privacy')} style={{ alignSelf: 'center' }}>{prevedi('How your data is kept')}</a>
    </div>
  );
}
