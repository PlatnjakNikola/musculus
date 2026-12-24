import { useState } from 'react';
import { APK_VERZIJA, useApk } from '../lib/apk';
import { GumbAzuriranja, KoraciApka } from './NovaVerzija';

/** Which version of the Android app is on this phone, and the newest one to install by hand. */
export function AplikacijaPostavke() {
  const { uAppu, verzija, star, sam, mozda } = useApk();
  const [dozvola, setDozvola] = useState(() => (typeof Notification === 'undefined' ? null : Notification.permission));
  const [skida, setSkida] = useState(false);
  const ima = uAppu || verzija !== null;
  return (
    <section className="kartica" style={{ gap: 14 }}>
      <div className="stup" style={{ gap: 4 }}>
        <h3>{!ima ? 'You\'re in the browser' : verzija ? `You have version ${verzija}` : mozda ? 'This may be an older app' : 'You have an older version'}</h3>
        <span className="sporedno">{!ima
          ? 'It\'s always up to date and works the same. The app adds its own icon and opens without the address bar.'
          : mozda
            ? `If you installed it from a file, update it to ${APK_VERZIJA} over this one: your workouts, rank and league stay. If you added it from your browser's menu, it's always up to date.`
          : star
            ? `The newest is ${APK_VERZIJA}. Update it over this one, don't uninstall first: your workouts, rank and league stay.`
            : 'It\'s the newest one. Everything inside the app updates by itself when you open it.'}</span>
      </div>
      {(star || !ima) && (
        <>
          <GumbAzuriranja skida={skida} onSkida={() => setSkida(true)} sam={ima && sam} natpis={ima ? 'Update now' : 'Get the app'} />
          {!(ima && sam) && <KoraciApka skida={skida} prvi={!ima} />}
        </>
      )}
      {uAppu && sam && dozvola !== null && (dozvola === 'granted'
        ? <span className="sporedno mali">When there's a new version, a notification tells you.</span>
        : (
          <div className="stup" style={{ gap: 8 }}>
            <span className="sporedno mali">{dozvola === 'denied'
              ? 'Notifications are off in your phone\'s settings, so a new version only shows when you open the app.'
              : 'Want a notification when there\'s a new version?'}</span>
            {dozvola === 'default' && <button type="button" className="gumb" onClick={async () => setDozvola(await Notification.requestPermission())}>Turn on notifications</button>}
          </div>
        ))}
    </section>
  );
}
