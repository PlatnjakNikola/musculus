import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { pohranaPrijeSpajanja } from '../akcije';
import { spremiDatoteku } from '../lib/datoteka';
import { imeKopije, type Kopija } from '../lib/kopija';
import { obrisiRacun, odjavi, porukaGreske, uskladiSad, useOblak } from '../lib/oblak';
import { useRacun } from '../lib/racun';
import { DrziGumb } from './DrziGumb';
import { Ikona } from './Ikona';
import { PrijavaGumb } from './PrijavaGumb';
import { SpajanjeIzbor } from './SpajanjeIzbor';
import { lokala } from '../lib/jezik';
import { prevedi } from '../lib/jezik';

const kada = (iso: string | null | undefined) => {
  if (!iso) return null;
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return prevedi('just now');
  if (min < 60) return prevedi('{0} min ago', min);
  return d.toLocaleString(lokala, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** For a month after the first merge: both sides as they were before it. */
function PrijeSpajanja() {
  const p = useLiveQuery(pohranaPrijeSpajanja, []);
  if (!p?.ovdje) return null;
  const spremi = (k: Kopija, ime: string) => void spremiDatoteku(new Blob([JSON.stringify(k)], { type: 'application/json' }), imeKopije(new Date(p.kad)).replace('backup', ime));
  return (
    <details>
      <summary className="sporedno mali">{prevedi('Something missing?')}</summary>
      <div className="stup" style={{ gap: 8, paddingTop: 8 }}>
        <span className="sporedno mali">{prevedi('Both sides as they were before they were put together on {0}, kept for 30 days. Save one and restore it under Backup file.', new Date(p.kad).toLocaleDateString(lokala, { day: 'numeric', month: 'short' }))}</span>
        <div className="red" style={{ gap: 8 }}>
          <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => spremi(p.ovdje!, 'this-phone')}>{prevedi('Phone')}</button>
          {p.oblak && <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => spremi(p.oblak!, 'account')}>{prevedi('Account')}</button>}
        </div>
      </div>
    </details>
  );
}

/** What opens at the bottom of a full window would otherwise open below its edge. */
const uVidno = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' });

/** Settings → Account: sign in with Google, see how the cloud copy is doing, sign out or delete the account. */
export function RacunPostavke({ onObrisan }: { onObrisan: () => void }) {
  const o = useOblak();
  const r = useRacun();
  const [brisanje, setBrisanje] = useState(false);
  const [greskaBrisanja, setGreskaBrisanja] = useState<string | null>(null);
  /** A button that was held to the end can't be held again, so every try gets a new one. */
  const [pokusaj, setPokusaj] = useState(0);
  const obrisi = () => {
    setGreskaBrisanja(null);
    void obrisiRacun().then(onObrisan, (e: unknown) => { setGreskaBrisanja(porukaGreske(e)); setPokusaj((n) => n + 1); });
  };

  if (!o.spreman && r.email) return <span className="sporedno mali">{prevedi('Checking your account…')}</span>;

  if (!o.korisnik && r.email && !r.prekinuto) {
    return (
      <>
        <strong>{r.ime ?? r.email}</strong>
        <span className="sporedno" role="status" style={{ fontSize: '.875rem' }}>{prevedi('Offline. You\'re still signed in: your workouts are saved to your account when you\'re back online.')}</span>
      </>
    );
  }

  if (!o.korisnik) {
    return (
      <>
        <span className="sporedno" style={{ fontSize: '.875rem' }}>
          {r.prekinuto
            ? prevedi('You were signed out, so your workouts are no longer backed up. Sign in again to carry on.')
            : prevedi('Optional. Keeps a copy of your workouts in the cloud. Your weights, bodyweight and measurements are never shown to anyone.')}
        </span>
        <PrijavaGumb tekst={r.prekinuto ? prevedi('Sign in again') : prevedi('Sign in with Google')} />
      </>
    );
  }

  const stanje = {
    mirno: r.zadnje ? prevedi('Backed up {0}.', kada(r.zadnje)) : prevedi('Backed up.'),
    sprema: prevedi('Syncing…'),
    'ceka-mrezu': prevedi('Offline. It saves when you\'re back online.'),
    greska: prevedi('Couldn\'t save: {0}', o.greska ?? prevedi('unknown error')),
    sukob: prevedi('One question before your workouts are backed up.')
  }[o.sinkronizacija];

  return (
    <>
      <div className="stup" style={{ gap: 0 }}>
        <strong>{o.korisnik.ime ?? o.korisnik.email}</strong>
        {o.korisnik.ime && <span className="sporedno mali">{o.korisnik.email}</span>}
      </div>
      <Link to="/liga#ime" className="gumb"><Ikona ime="olovka" velicina={18} />{prevedi('Your name in leagues')}</Link>
      <span className="mali" role="status" style={{ color: o.sinkronizacija === 'greska' ? 'var(--danger)' : 'var(--text2)' }}>{stanje}</span>
      {o.sukob && <SpajanjeIzbor />}
      {o.radi === 'vracanje' && <span className="sporedno mali" role="status">{prevedi('Bringing your workouts back…')}</span>}
      {o.greska && !greskaBrisanja && !o.sukob && o.sinkronizacija !== 'greska' && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{o.greska}</span>}
      {!o.sukob && (
        <>
          <button type="button" className="gumb" disabled={!!o.radi || o.sinkronizacija === 'sprema'} onClick={() => void uskladiSad()}>{prevedi('Sync now')}</button>
          <PrijeSpajanja />
        </>
      )}
      <button type="button" className="gumb" disabled={!!o.radi} onClick={() => void odjavi().catch(() => undefined)}>{prevedi('Sign out')}</button>
      <span className="sporedno mali">{prevedi('Your workouts stay on this phone and in the cloud.')}</span>
      {brisanje ? (
        <div className="stup" ref={uVidno} style={{ gap: 8 }}>
          <span style={{ fontSize: '.875rem' }}>{prevedi('Delete your account and the copy in the cloud? Friend leagues you run are deleted too, for everyone in them. This phone keeps its workouts.')}</span>
          {greskaBrisanja && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{greskaBrisanja}</span>}
          {o.radi ? <button type="button" className="gumb opasan" disabled>{o.radi === 'brisanje' ? prevedi('Deleting…') : prevedi('Hold to delete account')}</button>
            : <DrziGumb key={pokusaj} onPotvrdi={obrisi}>{prevedi('Hold to delete account')}</DrziGumb>}
          <button type="button" className="gumb" disabled={!!o.radi} onClick={() => { setBrisanje(false); setGreskaBrisanja(null); }}>{prevedi('Cancel')}</button>
        </div>
      ) : (
        <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start', color: 'var(--danger)' }} onClick={() => setBrisanje(true)}>{prevedi('Delete account')}</button>
      )}
    </>
  );
}
