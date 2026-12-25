import { useEffect, useRef, useState } from 'react';
import { useNatrag } from '../lib/android';
import { APK_VERZIJA, AZURIRAJ_SAM, odgodiApk, ovoNijeApp, useApk } from '../lib/apk';

const APK = `Musculus-${APK_VERZIJA}.apk`;
const ZIP = `Musculus-${APK_VERZIJA}.zip`;
/** What was tapped: the app that updates itself, the file, or the same file in a ZIP, for phones that won't open it otherwise. */
export type Preuzeto = 'sam' | 'apk' | 'zip';

/** How an APK from outside the store gets onto the phone. */
export function KoraciApka({ skida, prvi = false }: { skida: Preuzeto | null; /** Nothing to update yet. */ prvi?: boolean }) {
  const zavrsi = prvi ? 'Install' : 'Update';
  if (skida === 'zip') {
    return (
      <ol className="nova-verzija-koraci" data-korak={2}>
        <li><span>Tap <strong>Get the ZIP</strong></span></li>
        <li><span>Open your phone's <strong>Files</strong> app, find <strong className="datoteka">{ZIP}</strong> in Downloads, tap it and choose <strong>Extract</strong>. If it opens like a folder, hold the file inside, then tap <strong>⋮</strong> and <strong>Extract to…</strong></span></li>
        <li><span>Tap <strong className="datoteka">{APK}</strong> that comes out, then <strong>{zavrsi}</strong>. If Android asks about Files, turn on <strong>Allow from this source</strong> and go back</span></li>
      </ol>
    );
  }
  return (
    <ol className="nova-verzija-koraci" data-korak={skida ? 2 : 1}>
      <li><span>Tap <strong>{prvi ? 'Get the app' : 'Update now'}</strong>. If Chrome says the file might be harmful, choose <strong>Download anyway</strong>: it says that about every app from outside Google Play</span></li>
      <li><span>Tap <strong>Open</strong> at the top, then <strong className="datoteka">{APK}</strong> if you get a list. It's in your notifications too</span></li>
      <li><span>Tap <strong>{zavrsi}</strong>. The first time, Android asks about Chrome: tap <strong>Settings</strong>, turn on <strong>Allow from this source</strong> and go back</span></li>
    </ol>
  );
}

/** "Update now": the app updates itself where it can (1.6 and newer), otherwise the browser downloads the file, as it is or in a ZIP. */
export function GumbiAzuriranja({ skida, onSkida, sam, natpis }: { skida: Preuzeto | null; onSkida: (sto: Preuzeto) => void; sam: boolean; natpis: string }) {
  const datoteke = !sam || skida !== null;
  return (
    <>
      {sam && <a className="gumb glavni" href={AZURIRAJ_SAM} onClick={() => onSkida('sam')}>{natpis}</a>}
      {sam && datoteke && <span className="sporedno mali" style={{ textAlign: 'center' }}>Nothing opened? Download it instead.</span>}
      {datoteke && <a className={sam ? 'gumb' : 'gumb glavni'} href="/Musculus.apk" download={APK} onClick={() => onSkida('apk')}>{sam ? 'Get the file' : skida === 'apk' ? 'Download again' : natpis}</a>}
      {datoteke && <a className="gumb" href="/Musculus.zip" download={ZIP} onClick={() => onSkida('zip')}>{skida === 'zip' ? 'Get the ZIP again' : sam ? 'Get the ZIP' : 'Won\'t install? Get the ZIP'}</a>}
    </>
  );
}

/**
 * Over the whole app when the Android shell is older than the one on the site: one tap downloads the new file, Android
 * installs it over the old one. It comes back on every opening until that's done; "Later" is there so that a phone
 * that won't install it can still be trained with.
 */
export function NovaVerzija({ onKasnije }: { onKasnije: () => void }) {
  const [skida, setSkida] = useState<Preuzeto | null>(null);
  const { sam, mozda } = useApk();
  const okvir = useRef<HTMLDivElement>(null);
  const preuzima = skida === 'apk' || skida === 'zip';
  const kasnije = () => { odgodiApk(); onKasnije(); };
  useNatrag(true, kasnije);
  useEffect(() => { okvir.current?.focus({ preventScroll: true }); }, []);
  return (
    <div className="nova-verzija" role="dialog" aria-modal="true" aria-labelledby="nova-verzija-naslov" tabIndex={-1} ref={okvir}>
      <div className="nova-verzija-sadrzaj">
        <img src="/icon-192.png" alt="" width={88} height={88} />
        <h1 id="nova-verzija-naslov">{preuzima ? 'Almost there' : 'Time to update'}</h1>
        <p className="sporedno">{preuzima
          ? 'It\'s downloading. Steps 2 and 3 are all that\'s left.'
          : mozda
            ? `Did you install Musculus from a file? Update it to ${APK_VERZIJA}: your workouts, rank and league stay. If you added it from your browser's menu, it's always up to date and you don't need this.`
            : `Musculus ${APK_VERZIJA} is out. Your workouts, rank and league stay exactly as they are.`}</p>
        {sam && !preuzima
          ? <p className="sporedno">One tap and it updates itself, in a few seconds.</p>
          : <KoraciApka skida={skida} />}
      </div>
      <div className="stup" style={{ gap: 8 }}>
        <GumbiAzuriranja skida={skida} onSkida={setSkida} sam={sam} natpis="Update now" />
        {mozda && <button type="button" className="gumb" onClick={() => { ovoNijeApp(); onKasnije(); }}>I added it from the browser</button>}
        <button type="button" className="gumb" onClick={kasnije}>Later</button>
      </div>
    </div>
  );
}
