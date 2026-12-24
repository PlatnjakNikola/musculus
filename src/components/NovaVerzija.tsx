import { useEffect, useRef, useState } from 'react';
import { useNatrag } from '../lib/android';
import { APK_VERZIJA, odgodiApk } from '../lib/apk';

/** How an APK from outside the store gets onto the phone. */
export function KoraciApka({ skida, prvi = false }: { skida: boolean; /** Nothing to update yet. */ prvi?: boolean }) {
  return (
    <ol className="nova-verzija-koraci" data-korak={skida ? 2 : 1}>
      <li><span>Tap <strong>{prvi ? 'Get the app' : 'Update now'}</strong>. If Chrome says the file might be harmful, choose <strong>Download anyway</strong>: it says that about every app from outside Google Play</span></li>
      <li><span>Tap <strong>Open</strong> at the top, then <strong>Musculus-{APK_VERZIJA}.apk</strong> if you get a list. It's in your notifications too</span></li>
      <li><span>Tap <strong>{prvi ? 'Install' : 'Update'}</strong>. The first time, Android asks about Chrome: tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong> and go back</span></li>
    </ol>
  );
}

/**
 * Over the whole app when the Android shell is older than the one on the site: one tap downloads the new file, Android
 * installs it over the old one. It comes back on every opening until that's done; "Later" is there so that a phone
 * that won't install it can still be trained with.
 */
export function NovaVerzija({ onKasnije }: { onKasnije: () => void }) {
  const [skida, setSkida] = useState(false);
  const okvir = useRef<HTMLDivElement>(null);
  const kasnije = () => { odgodiApk(); onKasnije(); };
  useNatrag(true, kasnije);
  useEffect(() => { okvir.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="nova-verzija" role="dialog" aria-modal="true" aria-labelledby="nova-verzija-naslov" tabIndex={-1} ref={okvir}>
      <div className="nova-verzija-sadrzaj">
        <img src="/icon-192.png" alt="" width={88} height={88} />
        <h1 id="nova-verzija-naslov">{skida ? 'Almost there' : 'Time to update'}</h1>
        <p className="sporedno">{skida
          ? 'It\'s downloading. Steps 2 and 3 are all that\'s left.'
          : `Musculus ${APK_VERZIJA} is out. Your workouts, rank and league stay exactly as they are.`}</p>
        <KoraciApka skida={skida} />
      </div>
      <div className="stup" style={{ gap: 8 }}>
        <a className="gumb glavni" href="/Musculus.apk" download={`Musculus-${APK_VERZIJA}.apk`} onClick={() => setSkida(true)}>{skida ? 'Download again' : 'Update now'}</a>
        <button type="button" className="gumb" onClick={kasnije}>Later</button>
      </div>
    </div>
  );
}
