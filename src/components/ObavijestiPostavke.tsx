import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStanje } from '../kontekst';
import { useApk } from '../lib/apk';
import { dopusti, podrska, posaljiProbnu, useObavijesti, zapisiObavijesti } from '../lib/obavijesti';
import { podsjetnici } from '../lib/podsjetnici';
import { useRacun } from '../lib/racun';
import { praviTreninzi } from '../stanje';
import { Prekidac } from './Cipovi';
import { Ikona } from './Ikona';

const ODBIJENO = 'Notifications for Musculus are blocked. Turn them on in your phone\'s settings, then come back.';
const NIJE_USPJELO = 'That didn\'t work. Check your connection and try again.';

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
  if (s !== 'da') return s === 'nije-postavljeno' ? 'Messages about friends aren\'t set up on the server yet.' : NIJE_USPJELO;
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
      else setPoruka(s === 'nije-postavljeno' ? 'Workout reminders aren\'t set up on the server yet.' : NIJE_USPJELO);
    } else if (ishod === 'da') zapisiObavijesti({ odmor: true });
    else setPoruka(ishod === 'odbijeno' ? ODBIJENO : NIJE_USPJELO);
    setRadi(false);
  }

  async function proba() {
    setRadi(true);
    setPoruka('Lock your phone now: it comes in about 5 seconds.');
    const r = await posaljiProbnu();
    setPoruka(r.ishod === 'poslano' ? 'Sent. If nothing showed up, check that your phone\'s settings allow notifications for Musculus and that no Focus is on.'
      : r.ishod === 'ne-znam' ? 'Didn\'t get it? Send it again and stay on this screen: it will say what went wrong.'
        : r.ishod === 'odbijeno' ? `It couldn't be delivered (${r.razlog}). Try again in a few minutes.`
          : 'The test couldn\'t be sent. Check your connection and try again.');
    setRadi(false);
  }

  return (
    <section className="kartica" id="obavijesti">
      {moze === 'dodaj' ? (
        <p className="sporedno" style={{ fontSize: 14 }}>On an iPhone they work once Musculus is on your Home Screen: tap Share in Safari, then Add to Home Screen, and open it from there.</p>
      ) : moze === 'ne' ? (
        <p className="sporedno" style={{ fontSize: 14 }}>This browser doesn't support notifications.</p>
      ) : (
        <>
          <Prekidac naziv="End of a rest" opis="When your phone is locked or you're in another app, for rests up to 4:45" vrijednost={o.odmor} onemogucen={radi} onChange={(da) => void promijeni('odmor', da)} />
          <Prekidac naziv="Workout reminder" opis={prijavljen ? 'On your training days, or after a longer break if you train on any day' : <>Needs an account: <Link to="/postavke/racun" style={{ color: 'var(--primary)', fontWeight: 600 }}>sign in</Link> first</>}
            vrijednost={o.trening && prijavljen} onemogucen={radi || !prijavljen} onChange={(da) => void promijeni('trening', da)} />
          {o.trening && prijavljen && (
            <label className="polje"><span>Remind me at</span>
              <input type="time" value={o.sat} onChange={(e) => { if (e.target.value) zapisiObavijesti({ sat: e.target.value }); }} />
            </label>
          )}
          <Prekidac naziv="Friends" opis={prijavljen ? 'Duel results, friends moving up and 👊 for you' : 'Needs an account too'}
            vrijednost={o.prijatelji && prijavljen} onemogucen={radi || !prijavljen} onChange={(da) => void promijeni('prijatelji', da)} />
          {(o.odmor || o.trening || o.prijatelji) && o.pretplata && <button type="button" className="gumb" disabled={radi} onClick={() => void proba()}>Send a test</button>}
          {poruka && <p role="status" style={{ fontSize: 14 }}>{poruka}</p>}
        </>
      )}
    </section>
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
    <section className="kartica uska" style={{ gap: 10 }}>
      <span className="red" style={{ gap: 12 }}>
        <span className="opcija-ikona"><Ikona ime="zvono" velicina={18} /></span>
        <span className="stup" style={{ gap: 2, flex: 1 }}>
          <strong>Know when your rest is over</strong>
          <span className="sporedno mali">{poruka ?? `A notification when the timer ends, even with your phone locked${uAppu && sam ? ', and when there\'s a new version of the app' : ''}.`}</span>
        </span>
      </span>
      {!poruka && (
        <span className="red" style={{ gap: 8 }}>
          <button type="button" className="gumb mekan mali" style={{ flex: 1 }} onClick={async () => {
            const ishod = await dopusti();
            if (ishod === 'da') zapisiObavijesti({ odmor: true });
            else { setPoruka(ishod === 'odbijeno' ? 'All right, no notifications. You can turn them on later in Settings.' : NIJE_USPJELO); zapisiObavijesti({ odbijeno: true }); }
          }}>Turn on</button>
          <button type="button" className="gumb mali" style={{ flex: 1 }} onClick={() => zapisiObavijesti({ odbijeno: true })}>Not now</button>
        </span>
      )}
    </section>
  );
}
