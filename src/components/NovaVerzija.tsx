import { useEffect, useRef, useState } from 'react';
import { useNatrag } from '../lib/android';
import { APK_VERZIJA, AZURIRAJ_SAM, odgodiApk, ovoNijeApp, useApk } from '../lib/apk';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const APK = prevedi('Musculus-{0}.apk', APK_VERZIJA);
const ZIP = prevedi('Musculus-{0}.zip', APK_VERZIJA);
/** What was tapped: the app that updates itself, the file, or the same file in a ZIP, for phones that won't open it otherwise. */
export type Preuzeto = 'sam' | 'apk' | 'zip';

/** How an APK from outside the store gets onto the phone. */
export function KoraciApka({ skida, prvi = false }: { skida: Preuzeto | null; /** Nothing to update yet. */ prvi?: boolean }) {
  const zavrsi = prvi ? prevedi('Install') : prevedi('Update');
  if (skida === 'zip') {
    return (
      <ol className="nova-verzija-koraci" data-korak={2}>
        <li><span>{prevediRedak('Tap <0>Get the ZIP</0>', (x) => <strong>{x}</strong>)}</span></li>
        <li><span>{prevediRedak('Open your phone\'s <0>Files</0> app, find {1} in Downloads, tap it and choose <2>Extract</2>. If it opens like a folder, hold the file inside, then tap {3} and <4>Extract to…</4>', (x) => <strong>{x}</strong>, <strong className="datoteka">{ZIP}</strong>, (x) => <strong>{x}</strong>, <strong>⋮</strong>, (x) => <strong>{x}</strong>)}</span></li>
        <li><span>{prevediRedak('Tap {0} that comes out, then {1}. If Android asks about Files, turn on <2>Allow from this source</2> and go back', <strong className="datoteka">{APK}</strong>, <strong>{zavrsi}</strong>, (x) => <strong>{x}</strong>)}</span></li>
      </ol>
    );
  }
  return (
    <ol className="nova-verzija-koraci" data-korak={skida ? 2 : 1}>
      <li><span>{prevediRedak('Tap {0}. If Chrome says the file might be harmful, choose <1>Download anyway</1>: it says that about every app from outside Google Play', <strong>{prvi ? prevedi('Get the app') : prevedi('Update now')}</strong>, (x) => <strong>{x}</strong>)}</span></li>
      <li><span>{prevediRedak('Tap <0>Open</0> at the top, then {1} if you get a list. It\'s in your notifications too', (x) => <strong>{x}</strong>, <strong className="datoteka">{APK}</strong>)}</span></li>
      <li><span>{prevediRedak('Tap {0}. The first time, Android asks about Chrome: tap <1>Settings</1>, turn on <2>Allow from this source</2> and go back', <strong>{zavrsi}</strong>, (x) => <strong>{x}</strong>, (x) => <strong>{x}</strong>)}</span></li>
    </ol>
  );
}

/** "Update now": the app updates itself where it can (1.6 and newer), otherwise the browser downloads the file, as it is or in a ZIP. */
export function GumbiAzuriranja({ skida, onSkida, sam, natpis }: { skida: Preuzeto | null; onSkida: (sto: Preuzeto) => void; sam: boolean; natpis: string }) {
  const datoteke = !sam || skida !== null;
  return (
    <>
      {sam && <a className="gumb glavni" href={AZURIRAJ_SAM} onClick={() => onSkida('sam')}>{natpis}</a>}
      {sam && datoteke && <span className="sporedno mali" style={{ textAlign: 'center' }}>{prevedi('Nothing opened? Download it instead.')}</span>}
      {datoteke && <a className={sam ? 'gumb' : 'gumb glavni'} href="/Musculus.apk" download={APK} onClick={() => onSkida('apk')}>{sam ? prevedi('Get the file') : skida === 'apk' ? prevedi('Download again') : natpis}</a>}
      {datoteke && <a className="gumb" href="/Musculus.zip" download={ZIP} onClick={() => onSkida('zip')}>{skida === 'zip' ? prevedi('Get the ZIP again') : sam ? prevedi('Get the ZIP') : prevedi('Won\'t install? Get the ZIP')}</a>}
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
        <h1 id="nova-verzija-naslov">{preuzima ? prevedi('Almost there') : prevedi('Time to update')}</h1>
        <p className="sporedno">{preuzima
          ? prevedi('It\'s downloading. Steps 2 and 3 are all that\'s left.')
          : mozda
            ? prevedi('Did you install Musculus from a file? Update it to {0}: your workouts, rank and league stay. If you added it from your browser\'s menu, it\'s always up to date and you don\'t need this.', APK_VERZIJA)
            : prevedi('Musculus {0} is out. Your workouts, rank and league stay exactly as they are.', APK_VERZIJA)}</p>
        {sam && !preuzima
          ? <p className="sporedno">{prevedi('One tap and it updates itself, in a few seconds.')}</p>
          : <KoraciApka skida={skida} />}
      </div>
      <div className="stup" style={{ gap: 8 }}>
        <GumbiAzuriranja skida={skida} onSkida={setSkida} sam={sam} natpis={prevedi('Update now')} />
        {mozda && <button type="button" className="gumb" onClick={() => { ovoNijeApp(); onKasnije(); }}>{prevedi('I added it from the browser')}</button>}
        <button type="button" className="gumb" onClick={kasnije}>{prevedi('Later')}</button>
      </div>
    </div>
  );
}
