import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { pohranaPrijeSpajanja } from '../akcije';
import { spremiDatoteku } from '../lib/datoteka';
import { imeKopije, type Kopija } from '../lib/kopija';
import { obrisiRacun, odjavi, uskladiSad, useOblak } from '../lib/oblak';
import { useRacun } from '../lib/racun';
import { Ikona } from './Ikona';
import { PrijavaGumb } from './PrijavaGumb';
import { SpajanjeIzbor } from './SpajanjeIzbor';

const kada = (iso: string | null | undefined) => {
  if (!iso) return null;
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

/** For a month after the first merge: both sides as they were before it. */
function PrijeSpajanja() {
  const p = useLiveQuery(pohranaPrijeSpajanja, []);
  if (!p?.ovdje) return null;
  const spremi = (k: Kopija, ime: string) => void spremiDatoteku(new Blob([JSON.stringify(k)], { type: 'application/json' }), imeKopije(new Date(p.kad)).replace('backup', ime));
  return (
    <details>
      <summary className="sporedno mali">Something missing?</summary>
      <div className="stup" style={{ gap: 8, paddingTop: 8 }}>
        <span className="sporedno mali">Both sides as they were before they were put together on {new Date(p.kad).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, kept for 30 days. Save one and restore it under Backup file.</span>
        <div className="red" style={{ gap: 8 }}>
          <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => spremi(p.ovdje!, 'this-phone')}>Phone</button>
          {p.oblak && <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => spremi(p.oblak!, 'account')}>Account</button>}
        </div>
      </div>
    </details>
  );
}

/** Settings → Account: sign in with Google, see how the cloud copy is doing, sign out or delete the account. */
export function RacunPostavke() {
  const o = useOblak();
  const r = useRacun();
  const [brisanje, setBrisanje] = useState(false);

  if (!o.spreman && r.email) return <span className="sporedno mali">Checking your account…</span>;

  if (!o.korisnik && r.email && !r.prekinuto) {
    return (
      <>
        <strong>{r.ime ?? r.email}</strong>
        <span className="sporedno" role="status" style={{ fontSize: 14 }}>Offline. You're still signed in: your workouts are saved to your account when you're back online.</span>
      </>
    );
  }

  if (!o.korisnik) {
    return (
      <>
        <span className="sporedno" style={{ fontSize: 14 }}>
          {r.prekinuto
            ? 'You were signed out, so your workouts are no longer backed up. Sign in again to carry on.'
            : 'Sign in to keep a copy of your workouts in the cloud and get them back on any phone. Your weights, bodyweight and measurements are never shown to anyone.'}
        </span>
        <PrijavaGumb tekst={r.prekinuto ? 'Sign in again' : 'Sign in with Google'} />
      </>
    );
  }

  const stanje = {
    mirno: r.zadnje ? `Backed up ${kada(r.zadnje)}.` : 'Backed up.',
    sprema: 'Syncing…',
    'ceka-mrezu': 'Offline. It saves when you\'re back online.',
    greska: `Couldn't save: ${o.greska ?? 'unknown error'}`,
    sukob: 'One question before your workouts are backed up.'
  }[o.sinkronizacija];

  return (
    <>
      <div className="stup" style={{ gap: 0 }}>
        <strong>{o.korisnik.ime ?? o.korisnik.email}</strong>
        {o.korisnik.ime && <span className="sporedno mali">{o.korisnik.email}</span>}
      </div>
      <Link to="/liga#ime" className="gumb"><Ikona ime="olovka" velicina={18} />Your name in leagues</Link>
      <span className="mali" role="status" style={{ color: o.sinkronizacija === 'greska' ? 'var(--danger)' : 'var(--text2)' }}>{stanje}</span>
      {o.sukob && <SpajanjeIzbor />}
      {o.radi === 'vracanje' && <span className="sporedno mali" role="status">Bringing your workouts back…</span>}
      {o.greska && !o.sukob && o.sinkronizacija !== 'greska' && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{o.greska}</span>}
      {!o.sukob && (
        <>
          <button type="button" className="gumb" disabled={!!o.radi || o.sinkronizacija === 'sprema'} onClick={() => void uskladiSad()}>Sync now</button>
          <span className="sporedno mali">Two phones? Sign in on both and they share the same workouts.</span>
          <PrijeSpajanja />
        </>
      )}
      <button type="button" className="gumb" disabled={!!o.radi} onClick={() => void odjavi().catch(() => undefined)}>Sign out</button>
      <span className="sporedno mali">Signing out keeps your workouts on this phone; the cloud copy stays for when you sign in again.</span>
      {brisanje ? (
        <div className="stup" style={{ gap: 8 }}>
          <span style={{ fontSize: 14 }}>Delete your account and the copy in the cloud? Friend leagues you run are deleted too, for everyone in them. This phone keeps its workouts.</span>
          <div className="red">
            <button type="button" className="gumb" style={{ flex: 1 }} onClick={() => setBrisanje(false)}>Cancel</button>
            <button type="button" className="gumb opasan" style={{ flex: 1 }} disabled={!!o.radi}
              onClick={() => void obrisiRacun().then(() => setBrisanje(false), () => undefined)}>Delete account</button>
          </div>
        </div>
      ) : (
        <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start', color: 'var(--danger)' }} onClick={() => setBrisanje(true)}>Delete account</button>
      )}
    </>
  );
}
