import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ikona } from './Ikona';
import { mn } from '../lib/format';
import { obrisiRacun, odjavi, rijesiSukob, spremiSad, useOblak, type OblakMeta, type Sazetak } from '../lib/oblak';
import { useRacun } from '../lib/racun';
import { PrijavaGumb } from './PrijavaGumb';

const kada = (iso: string | null | undefined) => {
  if (!iso) return null;
  const d = new Date(iso);
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  return d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function Strana({ naslov, s, napomena }: { naslov: string; s: Partial<Sazetak>; napomena?: string }) {
  return (
    <div className="stup" style={{ gap: 2, flex: 1, minWidth: 0, padding: 12, borderRadius: 12, background: 'var(--bg)' }}>
      <strong style={{ fontSize: 14 }}>{naslov}</strong>
      <span className="mali">{mn(s.treninga ?? 0, 'workout')}</span>
      <span className="sporedno mali">{s.zadnjiTrening ? `Last on ${new Date(s.zadnjiTrening).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'No workouts yet'}</span>
      {napomena && <span className="sporedno mali">{napomena}</span>}
    </div>
  );
}

function Sukob({ ovdje, oblak }: { ovdje: Sazetak; oblak: OblakMeta }) {
  const { radi } = useOblak();
  return (
    <div className="stup" style={{ gap: 10, padding: 14, borderRadius: 14, border: '1.5px solid var(--reward)' }} role="group" aria-label="Choose which copy to keep">
      <strong>This phone and the cloud copy differ</strong>
      <span className="sporedno" style={{ fontSize: 14 }}>Another phone saved since this one last did, or you signed in where data already was. Pick the one to keep; the other is replaced.</span>
      <div className="red" style={{ gap: 8, alignItems: 'stretch' }}>
        <Strana naslov="This phone" s={ovdje} />
        <Strana naslov="Cloud copy" s={oblak.sazetak} napomena={`Saved ${kada(oblak.spremljeno)}${oblak.uredaj ? ` from ${oblak.uredaj}` : ''}`} />
      </div>
      <button type="button" className="gumb" disabled={!!radi} onClick={() => void rijesiSukob('ovdje').catch(() => undefined)}>Keep this phone's</button>
      <button type="button" className="gumb" disabled={!!radi} onClick={() => void rijesiSukob('oblak').catch(() => undefined)}>Use the cloud copy</button>
    </div>
  );
}

/** Settings → Account: sign in with Google, see how the cloud copy is doing, sign out or delete the account. */
export function RacunPostavke() {
  const o = useOblak();
  const r = useRacun();
  const [brisanje, setBrisanje] = useState(false);

  if (!o.spreman && r.email) return <span className="sporedno mali">Checking your account…</span>;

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
    sprema: 'Saving…',
    'ceka-mrezu': 'Offline. It saves when you\'re back online.',
    greska: `Couldn't save: ${o.greska ?? 'unknown error'}`,
    sukob: 'Waiting for you to pick a copy.'
  }[o.sinkronizacija];

  return (
    <>
      <div className="stup" style={{ gap: 0 }}>
        <strong>{o.korisnik.ime ?? o.korisnik.email}</strong>
        {o.korisnik.ime && <span className="sporedno mali">{o.korisnik.email}</span>}
      </div>
      <Link to="/liga#ime" className="gumb"><Ikona ime="olovka" velicina={18} />Change your name in leagues</Link>
      <span className="mali" role="status" style={{ color: o.sinkronizacija === 'greska' ? 'var(--danger)' : 'var(--text2)' }}>{stanje}</span>
      {o.sukob && <Sukob ovdje={o.sukob.ovdje} oblak={o.sukob.oblak} />}
      {o.radi === 'vracanje' && <span className="sporedno mali" role="status">Bringing your workouts back…</span>}
      {o.greska && o.sinkronizacija !== 'greska' && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{o.greska}</span>}
      {!o.sukob && (
        <button type="button" className="gumb" disabled={!!o.radi || o.sinkronizacija === 'sprema'} onClick={() => void spremiSad()}>Back up now</button>
      )}
      <button type="button" className="gumb" disabled={!!o.radi} onClick={() => void odjavi().catch(() => undefined)}>Sign out</button>
      <span className="sporedno mali">Signing out keeps your workouts on this phone; the cloud copy stays for when you sign in again.</span>
      {brisanje ? (
        <div className="stup" style={{ gap: 8 }}>
          <span style={{ fontSize: 14 }}>Delete your account and the copy in the cloud? This phone keeps its workouts.</span>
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
