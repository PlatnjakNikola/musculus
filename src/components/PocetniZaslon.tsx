import type { Dodavanje } from '../lib/pocetniZaslon';
import { Sheet } from './Sheet';

/** Before the first question on an iPhone: what is started in the browser stays there, so the Home Screen comes first. */
export function PocetniZaslon({ nacin, pozvan, onPreglednik, onZatvori }: {
  nacin: Dodavanje;
  /** Came by a friend's invitation, which the app on the Home Screen won't know of. */
  pozvan: boolean;
  onPreglednik: () => void; onZatvori: () => void;
}) {
  return (
    <Sheet naslov="First, your Home Screen" onZatvori={onZatvori}>
      {nacin === 'tudi'
        ? <p>This page is open inside another app, and only a browser can add it. Open it in Safari: look for the compass or "Open in browser" in the menu.</p>
        : (
          <ol className="koraci-zaslon">
            <li>{nacin === 'novi'
              ? <span>Tap <b role="img" aria-label="the three dots">•••</b> next to the address, then <b>Share</b></span>
              : <span>Tap <b>Share</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3.5M8 7l4-4 4 4M8 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-2" /></svg> in the browser's bar</span>}</li>
            <li><span>Scroll down to <b>Add to Home Screen</b>, then <b>Add</b></span></li>
            <li><span>Open Musculus from its new icon and tap <b>Start</b></span></li>
            {pozvan && <li><span>In <b>League</b>, tap <b>A friend invited you?</b> and paste their link</span></li>}
          </ol>
        )}
      <span className="sporedno mali">An iPhone keeps the browser and the Home Screen apart, workouts too. Notifications come only from the Home Screen.</span>
      <button type="button" className="gumb glavni" onClick={onZatvori}>Got it</button>
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center' }} onClick={onPreglednik}>Start in the browser</button>
    </Sheet>
  );
}
