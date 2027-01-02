import { useState } from 'react';
import { APK_VERZIJA, useApk } from '../lib/apk';
import { GumbiAzuriranja, KoraciApka, type Preuzeto } from './NovaVerzija';
import { prevedi } from '../lib/jezik';

/** Which version of the Android app is on this phone, and the newest one to install by hand. */
export function AplikacijaPostavke() {
  const { uAppu, verzija, star, sam, mozda } = useApk();
  const [dozvola, setDozvola] = useState(() => (typeof Notification === 'undefined' ? null : Notification.permission));
  const [skida, setSkida] = useState<Preuzeto | null>(null);
  const ima = uAppu || verzija !== null;
  return (
    <section className="kartica" style={{ gap: 16 }}>
      <div className="stup" style={{ gap: 4 }}>
        <h3 aria-level={2}>{!ima ? prevedi('You\'re in the browser') : verzija ? prevedi('You have version {0}', verzija) : mozda ? prevedi('This may be an older app') : prevedi('You have an older version')}</h3>
        <span className="sporedno">{!ima
          ? prevedi('It works the same and is always up to date.')
          : mozda
            ? prevedi('If you installed it from a file, update it to {0} over this one: your workouts, rank and league stay. If you added it from your browser\'s menu, it\'s always up to date.', APK_VERZIJA)
          : star
            ? prevedi('The newest is {0}. Update it over this one, don\'t uninstall first: your workouts, rank and league stay.', APK_VERZIJA)
            : prevedi('It\'s the newest one.')}</span>
      </div>
      {(star || !ima) && (
        <>
          <GumbiAzuriranja skida={skida} onSkida={setSkida} sam={ima && sam} natpis={ima ? prevedi('Update now') : prevedi('Get the app')} />
          {(!(ima && sam) || skida === 'apk' || skida === 'zip') && <KoraciApka skida={skida} prvi={!ima} />}
        </>
      )}
      {uAppu && sam && dozvola !== null && (dozvola === 'granted'
        ? <span className="sporedno mali">{prevedi('New versions come as a notification.')}</span>
        : (
          <div className="stup" style={{ gap: 8 }}>
            <span className="sporedno mali">{dozvola === 'denied'
              ? prevedi('Notifications are off in your phone\'s settings, so a new version only shows when you open the app.')
              : prevedi('Want a notification when there\'s a new version?')}</span>
            {dozvola === 'default' && <button type="button" className="gumb" onClick={async () => setDozvola(await Notification.requestPermission())}>{prevedi('Turn on notifications')}</button>}
          </div>
        ))}
    </section>
  );
}
