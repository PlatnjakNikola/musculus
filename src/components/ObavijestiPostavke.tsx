import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { useApk } from '../lib/apk';
import { dopusti, podrska, posaljiProbnu, useObavijesti, zapisiObavijesti } from '../lib/obavijesti';
import { dodavanje } from '../lib/pocetniZaslon';
import { podsjetnici } from '../lib/podsjetnici';
import { useRacun } from '../lib/racun';
import { praviTreninzi } from '../stanje';
import { Prekidac } from './Cipovi';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const ODBIJENO = prevedi('Notifications for Musculus are blocked. Turn them on in your phone\'s settings, then come back.');
const NIJE_USPJELO = prevedi('That didn\'t work. Check your connection and try again.');

/** Turns messages about friends on or off on this phone; returns what to tell the person, null when it simply worked. */
export async function prijateljiObavijesti(da: boolean): Promise<string | null> {
  if (!da) {
    // The app tells the server itself, and again on the next start if it couldn't now (App).
    zapisiObavijesti({ prijatelji: false });
    return null;
  }
  const ishod = await dopusti();
  if (ishod !== 'da') return ishod === 'odbijeno' ? ODBIJENO : NIJE_USPJELO;
  const s = await (await import('../lib/podsjetniciServer')).javiPrijatelje(true);
  if (s !== 'da') return s === 'nije-postavljeno' ? prevedi('Messages about friends aren\'t set up on the server yet.') : NIJE_USPJELO;
  zapisiObavijesti({ prijatelji: true });
  return null;
}

/** Settings: what this phone may be told about, and a test to see that it really comes. */
export function ObavijestiPostavke() {
  const { p, pr } = useStanje();
  const o = useObavijesti();
  const racun = useRacun();
  const [poruka, setPoruka] = useState<string | null>(null);
  const [radi, setRadi] = useState(false);
  const moze = podrska();
  const prijavljen = !!racun.email && !racun.prekinuto;

  async function promijeni(vrsta: 'odmor' | 'trening' | 'prijatelji', da: boolean) {
    setPoruka(null);
    if (vrsta === 'prijatelji') {
      setRadi(true);
      setPoruka(await prijateljiObavijesti(da));
      setRadi(false);
      return;
    }
    if (!da) { zapisiObavijesti({ [vrsta]: false }); return; }
    setRadi(true);
    const ishod = await dopusti();
    if (ishod === 'da' && vrsta === 'trening') {
      // Checked at once, so the switch never says on while nothing would come.
      const s = await (await import('../lib/podsjetniciServer')).objaviPodsjetnike(podsjetnici({ profil: p.profil, plan: p.plan, pravi: praviTreninzi(p), sljedeciDan: pr.sljedeciDan, niz: pr.niz }, o.sat, new Date()));
      if (s === 'da') zapisiObavijesti({ trening: true });
      else setPoruka(s === 'nije-postavljeno' ? prevedi('Workout reminders aren\'t set up on the server yet.') : NIJE_USPJELO);
    } else if (ishod === 'da') zapisiObavijesti({ odmor: true });
    else setPoruka(ishod === 'odbijeno' ? ODBIJENO : NIJE_USPJELO);
    setRadi(false);
  }

  async function proba() {
    setRadi(true);
    setPoruka(prevedi('Lock your phone now: it comes in about 5 seconds.'));
    const r = await posaljiProbnu();
    setPoruka(r.ishod === 'poslano' ? prevedi('Sent. If nothing showed up, check that your phone\'s settings allow notifications for Musculus and that no Focus is on.')
      : r.ishod === 'ne-znam' ? prevedi('Didn\'t get it? Send it again and stay on this screen.')
        : r.ishod === 'odbijeno' ? prevedi('It couldn\'t be delivered ({0}). Try again in a few minutes.', r.razlog)
          : prevedi('The test couldn\'t be sent. Check your connection and try again.'));
    setRadi(false);
  }

  return (
    <div className="stup" id="obavijesti" style={{ gap: 12 }}>
      {moze === 'dodaj' ? (
        <p className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('On an iPhone they work once Musculus is on your Home Screen: {0}, then Add to Home Screen, and open it from there.', dodavanje(navigator.userAgent, navigator.maxTouchPoints) === 'novi' ? prevedi('tap ••• next to the address, then Share') : prevedi('tap Share in Safari'))}</p>
      ) : moze === 'ne' ? (
        <p className="sporedno" style={{ fontSize: '.875rem' }}>{prevedi('This browser doesn\'t support notifications.')}</p>
      ) : (
        <>
          <Prekidac naziv={prevedi('End of a rest')} opis={prevedi('For rests up to 4:45')} vrijednost={o.odmor} onemogucen={radi} onChange={(da) => void promijeni('odmor', da)} />
          <Prekidac naziv={prevedi('Workout reminder')} opis={prijavljen ? prevedi('On your training days') : <>{prevediRedak('Needs an account: <0>sign in</0> first', (x) => <Link to="/postavke/racun" className="poveznica" style={{ color: 'var(--text)', fontWeight: 600 }}>{x}</Link>)}</>}
            vrijednost={o.trening && prijavljen} onemogucen={radi || !prijavljen} onChange={(da) => void promijeni('trening', da)} />
          {o.trening && prijavljen && (
            <label className="polje"><span>{prevedi('Remind me at')}</span>
              <input type="time" value={o.sat} onChange={(e) => { if (e.target.value) zapisiObavijesti({ sat: e.target.value }); }} />
            </label>
          )}
          <Prekidac naziv={prevedi('Friends')} opis={prijavljen ? prevedi('Duels, moves up and 👊') : prevedi('Needs an account too')}
            vrijednost={o.prijatelji && prijavljen} onemogucen={radi || !prijavljen} onChange={(da) => void promijeni('prijatelji', da)} />
          {(o.odmor || o.trening || o.prijatelji) && o.pretplata && <button type="button" className="gumb" disabled={radi} onClick={() => void proba()}>{prevedi('Send a test')}</button>}
          {poruka && <p role="status" style={{ fontSize: '.875rem' }}>{poruka}</p>}
        </>
      )}
    </div>
  );
}

/** On Today, once there has been a workout: offers the rest notification, until it's taken or turned down. */
export function PonudaObavijesti() {
  const o = useObavijesti();
  // The Android app, from 1.6 on, says in the same way that there's a new version of it.
  const { uAppu, sam } = useApk();
  const [poruka, setPoruka] = useState<string | null>(null);
  const nudi = podrska() === 'moze' && Notification.permission === 'default' && !o.odmor && !o.odbijeno;
  if (!nudi && !poruka) return null;
  return (
    <section className="kartica uska" style={{ gap: 12 }}>
      <span className="red" style={{ gap: 12 }}>
        <span className="opcija-ikona"><Ikona ime="zvono" velicina={18} /></span>
        <span className="stup" style={{ gap: 4, flex: 1 }}>
          <strong>{poruka ?? prevedi('Get a notification when your rest is over{0}.', uAppu && sam ? prevedi(', and when there\'s a new version of the app') : '')}</strong>
        </span>
      </span>
      {!poruka && (
        <span className="red" style={{ gap: 8 }}>
          <button type="button" className="gumb mali" style={{ flex: 1 }} onClick={async () => {
            const ishod = await dopusti();
            if (ishod === 'da') zapisiObavijesti({ odmor: true });
            else { setPoruka(ishod === 'odbijeno' ? prevedi('All right, no notifications. You can turn them on later in Settings.') : NIJE_USPJELO); zapisiObavijesti({ odbijeno: true }); }
          }}>{prevedi('Turn on')}</button>
          <button type="button" className="gumb mali" style={{ flex: 1 }} onClick={() => zapisiObavijesti({ odbijeno: true })}>{prevedi('Not now')}</button>
        </span>
      )}
    </section>
  );
}
