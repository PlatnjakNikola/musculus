import type { Dodavanje } from '../lib/pocetniZaslon';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/** Before the first question on an iPhone: what is started in the browser stays there, so the Home Screen comes first. */
export function PocetniZaslon({ nacin, pozvan, onPreglednik, onZatvori }: {
  nacin: Dodavanje;
  /** Came by a friend's invitation, which the app on the Home Screen won't know of. */
  pozvan: boolean;
  onPreglednik: () => void; onZatvori: () => void;
}) {
  return (
    <Sheet naslov={prevedi('First, your Home Screen')} onZatvori={onZatvori}>
      {nacin === 'tudi'
        ? <p>{prevedi('This page is open inside another app, and only a browser can add it. Open it in Safari: look for the compass or "Open in browser" in the menu.')}</p>
        : (
          <ol className="koraci-zaslon">
            <li>{nacin === 'novi'
              ? <span>{prevediRedak('Tap {0} next to the address, then <1>Share</1>', <b role="img" aria-label={prevedi('the three dots')}>•••</b>, (x) => <b>{x}</b>)}</span>
              : <span>{prevediRedak('Tap <0>Share</0>', (x) => <b>{x}</b>)} <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M8 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-2" /></svg>{' '}{prevedi('in the browser\'s bar')}</span>}</li>
            <li><span>{prevediRedak('Scroll down to <0>Add to Home Screen</0>, then <1>Add</1>', (x) => <b>{x}</b>, (x) => <b>{x}</b>)}</span></li>
            <li><span>{prevediRedak('Open Musculus from its new icon and tap <0>Start</0>', (x) => <b>{x}</b>)}</span></li>
            {pozvan && <li><span>{prevediRedak('In <0>League</0>, tap <1>A friend invited you?</1> and paste their link', (x) => <b>{x}</b>, (x) => <b>{x}</b>)}</span></li>}
          </ol>
        )}
      <span className="sporedno mali">{prevedi('An iPhone keeps the browser and the Home Screen apart, workouts too. Notifications come only from the Home Screen.')}</span>
      <button type="button" className="gumb glavni" onClick={onZatvori}>{prevedi('Got it')}</button>
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center' }} onClick={onPreglednik}>{prevedi('Start in the browser')}</button>
    </Sheet>
  );
}
