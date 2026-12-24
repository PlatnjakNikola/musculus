import { useState } from 'react';
import { useStanje } from '../kontekst';
import { dokument, prihvaceniUvjeti, stoTraziti, zapisiPristanak } from '../lib/pristanak';
import { ucitajOblak, useRacun } from '../lib/racun';
import { Sheet } from './Sheet';

function Kvacica({ da, onChange, children }: { da: boolean; onChange: (da: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="red" style={{ gap: 12, alignItems: 'flex-start', minHeight: 44, padding: '4px 0', fontSize: 15, lineHeight: 1.4 }}>
      <input type="checkbox" checked={da} onChange={(e) => onChange(e.target.checked)} style={{ width: 22, height: 22, flex: 'none', margin: 0 }} />
      <span>{children}</span>
    </label>
  );
}

/** The boxes for what still has to be agreed to. None is ticked in advance: that wouldn't count as a yes. */
export function PristanakKvacice({ traziti, uvjeti, zdravlje, onUvjeti, onZdravlje }: {
  traziti: { uvjeti: boolean; zdravlje: boolean };
  uvjeti: boolean;
  zdravlje: boolean;
  onUvjeti: (da: boolean) => void;
  onZdravlje: (da: boolean) => void;
}) {
  return (
    <div className="stup" style={{ gap: 6 }}>
      {traziti.uvjeti && <Kvacica da={uvjeti} onChange={onUvjeti}>I'm 16 or older and I accept the <a href={dokument('terms')}>terms of use</a>.</Kvacica>}
      {traziti.zdravlje && <Kvacica da={zdravlje} onChange={onZdravlje}>I agree that my bodyweight, measurements and sore spots are kept in the cloud with my backup. This is health data, and only my account can open it in the app. <a href={dokument('privacy')}>Privacy policy</a></Kvacica>}
    </div>
  );
}

// "Not now" lasts until the app is opened again.
let odgodeno = false;

/** For people who were here before the terms, or before they changed: on Today, once, until accepted. */
export function PristanakProzor() {
  const { p } = useStanje();
  const racun = useRacun();
  const [zatvoren, setZatvoren] = useState(odgodeno);
  const [uvjeti, setUvjeti] = useState(false);
  const [zdravlje, setZdravlje] = useState(false);
  const traziti = stoTraziti(p.profil, !!racun.email);
  if (zatvoren || (!traziti.uvjeti && !traziti.zdravlje)) return null;
  const kasnije = () => { odgodeno = true; setZatvoren(true); };
  return (
    <Sheet naslov="Terms and privacy" onZatvori={kasnije}>
      <p className="sporedno" style={{ fontSize: 15 }}>
        {traziti.uvjeti
          ? <>Musculus now has terms of use and a fuller <a href={dokument('privacy')}>privacy policy</a>. Your workouts stay where they are.</>
          : 'You\'re signed in, so your backup needs your yes.'}
      </p>
      <PristanakKvacice traziti={traziti} uvjeti={uvjeti} zdravlje={zdravlje} onUvjeti={setUvjeti} onZdravlje={setZdravlje} />
      <button type="button" className="gumb glavni" disabled={(traziti.uvjeti && !uvjeti) || (traziti.zdravlje && !zdravlje)}
        onClick={() => void zapisiPristanak({ ...(traziti.uvjeti ? prihvaceniUvjeti() : {}), ...(traziti.zdravlje ? { zdravlje: new Date().toISOString() } : {}) })}>Continue</button>
      {traziti.zdravlje && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={() => void ucitajOblak().then((m) => m.odjavi())}>Sign out instead</button>}
    </Sheet>
  );
}
