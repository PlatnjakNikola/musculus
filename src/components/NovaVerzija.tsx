import { useEffect, useRef, useState } from 'react';
import { useNatrag } from '../lib/android';
import { APK_VERZIJA, AZURIRAJ_SAM, odgodiApk, ovoNijeApp, useApk } from '../lib/apk';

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

/** "Update now": the app updates itself where it can (1.6 and newer), otherwise the browser downloads the file. */
export function GumbAzuriranja({ skida, onSkida, sam, natpis }: { skida: boolean; onSkida: () => void; sam: boolean; natpis: string }) {
  if (sam) {
    return (
      <>
        <a className="gumb glavni" href={AZURIRAJ_SAM} onClick={onSkida}>{natpis}</a>
        {skida && <span className="sporedno mali" style={{ textAlign: 'center' }}>Nothing opened? <a href="/Musculus.apk" download={`Musculus-${APK_VERZIJA}.apk`} style={{ color: 'var(--primary)', fontWeight: 600 }}>Download the file</a> instead.</span>}
      </>
    );
  }
  return <a className="gumb glavni" href="/Musculus.apk" download={`Musculus-${APK_VERZIJA}.apk`} onClick={onSkida}>{skida ? 'Download again' : natpis}</a>;
}

/**
 * Over the whole app when the Android shell is older than the one on the site: one tap downloads the new file, Android
 * installs it over the old one. It comes back on every opening until that's done; "Later" is there so that a phone
 * that won't install it can still be trained with.
 */
export function NovaVerzija({ onKasnije }: { onKasnije: () => void }) {
  const [skida, setSkida] = useState(false);
  const { sam, mozda } = useApk();
  const okvir = useRef<HTMLDivElement>(null);
  const kasnije = () => { odgodiApk(); onKasnije(); };
  useNatrag(true, kasnije);
  useEffect(() => { okvir.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="nova-verzija" role="dialog" aria-modal="true" aria-labelledby="nova-verzija-naslov" tabIndex={-1} ref={okvir}>
      <div className="nova-verzija-sadrzaj">
        <img src="/icon-192.png" alt="" width={88} height={88} />
        <h1 id="nova-verzija-naslov">{skida && !sam ? 'Almost there' : 'Time to update'}</h1>
        <p className="sporedno">{skida && !sam
          ? 'It\'s downloading. Steps 2 and 3 are all that\'s left.'
          : mozda
            ? `Did you install Musculus from a file? Update it to ${APK_VERZIJA}: your workouts, rank and league stay. If you added it from your browser's menu, it's always up to date and you don't need this.`
            : `Musculus ${APK_VERZIJA} is out. Your workouts, rank and league stay exactly as they are.`}</p>
        {sam
          ? <p className="sporedno">One tap and it updates itself, in a few seconds.</p>
          : <KoraciApka skida={skida} />}
      </div>
      <div className="stup" style={{ gap: 8 }}>
        <GumbAzuriranja skida={skida} onSkida={() => setSkida(true)} sam={sam} natpis="Update now" />
        {mozda && <button type="button" className="gumb" onClick={() => { ovoNijeApp(); onKasnije(); }}>I added it from the browser</button>}
        <button type="button" className="gumb" onClick={kasnije}>Later</button>
      </div>
    </div>
  );
}
