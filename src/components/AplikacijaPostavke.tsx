import { useState } from 'react';
import { APK_VERZIJA, useApk } from '../lib/apk';
import { KoraciApka } from './NovaVerzija';

/** Which version of the Android app is on this phone, and the newest one to install by hand. */
export function AplikacijaPostavke() {
  const { uAppu, verzija, star } = useApk();
  const [skida, setSkida] = useState(false);
  const ima = uAppu || verzija !== null;
  return (
    <section className="kartica" style={{ gap: 14 }}>
      <div className="stup" style={{ gap: 4 }}>
        <h3>{!ima ? 'You\'re in the browser' : verzija ? `You have version ${verzija}` : 'You have an older version'}</h3>
        <span className="sporedno">{!ima
          ? 'It\'s always up to date and works the same. The app adds its own icon and opens without the address bar.'
          : star
            ? `The newest is ${APK_VERZIJA}. Update it over this one, don't uninstall first: your workouts, rank and league stay.`
            : 'It\'s the newest one. Everything inside the app updates by itself when you open it.'}</span>
      </div>
      {(star || !ima) && (
        <>
          <a className="gumb glavni" href="/Musculus.apk" download={`Musculus-${APK_VERZIJA}.apk`} onClick={() => setSkida(true)}>{skida ? 'Download again' : ima ? 'Update now' : 'Get the app'}</a>
          <KoraciApka skida={skida} prvi={!ima} />
        </>
      )}
    </section>
  );
}
