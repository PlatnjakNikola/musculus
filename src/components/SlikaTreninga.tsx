import { useRef, useState, type ReactNode } from 'react';
import { ANDROID } from '../lib/android';
import { spremiDatoteku } from '../lib/datoteka';
import { naVrh } from '../lib/naVrh';
import { obrisiSliku, spremiSliku, type Slika } from '../lib/slike';
import { danasKljuc } from '../lib/vrijeme';
import type { Trening } from '../types';
import { Ikona } from './Ikona';
import { pitaj } from './Potvrda';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

/**
 * Picking a photo for a workout. An iPhone asks by itself whether to take one or choose one; Chrome on newer Androids
 * offers only the photos that are already there, so the app asks first.
 */
function useBiranje(t: Trening, spremljeno?: () => void) {
  const kamera = useRef<HTMLInputElement>(null);
  const galerija = useRef<HTMLInputElement>(null);
  const [pita, setPita] = useState(false);
  const [radi, setRadi] = useState(false);
  const [greska, setGreska] = useState(false);
  const polje = (ref: typeof kamera, izravno: boolean) => (
    <input ref={ref} type="file" accept="image/*" capture={izravno ? 'environment' : undefined} hidden aria-hidden="true" onChange={async (e) => {
      const f = e.target.files?.[0];
      // The same photo can be picked again.
      e.target.value = '';
      if (!f) return;
      setGreska(false);
      setRadi(true);
      try { await spremiSliku(t, f); spremljeno?.(); } catch { setGreska(true); }
      setRadi(false);
    }} />
  );
  return {
    radi,
    biraj: () => (ANDROID ? setPita(true) : galerija.current?.click()),
    ostalo: (
      <>
        {polje(galerija, false)}{ANDROID && polje(kamera, true)}
        {greska && <p role="alert" className="sporedno">{prevedi('That photo couldn\'t be kept. Try another one.')}</p>}
        {pita && (
          <Sheet naslov={prevedi('Add a photo')} onZatvori={() => setPita(false)}>
            <div className="stup" style={{ gap: 8 }}>
              <button type="button" className="gumb glavni" onClick={() => { setPita(false); kamera.current?.click(); }}><Ikona ime="kamera" />{prevedi('Take a photo')}</button>
              <button type="button" className="gumb" onClick={() => { setPita(false); galerija.current?.click(); }}>{prevedi('Choose a photo')}</button>
            </div>
          </Sheet>
        )}
      </>
    )
  };
}

/** Offers a photo, and says it's a choice: a viewfinder on the summary, a plain button later in History. */
export function DodajSliku({ t, okvir = false }: { t: Trening; okvir?: boolean }) {
  // It appears at the top of the screen, over where the finger is.
  const { radi, biraj, ostalo } = useBiranje(t, naVrh);
  return (
    <>
      {okvir ? (
        <button type="button" className="trazilo" disabled={radi} onClick={biraj}>
          <i /><i /><i /><i />
          <Ikona ime="kamera" velicina={30} />
          <strong>{radi ? prevedi('One moment') : prevedi('Add a photo')}</strong>
          <span className="sporedno">{prevedi('If you want. It stays on this phone.')}</span>
        </button>
      ) : <button type="button" className="gumb" disabled={radi} onClick={biraj}><Ikona ime="kamera" velicina={18} />{radi ? prevedi('One moment') : prevedi('Add a photo')}</button>}
      {ostalo}
    </>
  );
}

/** The photo of a workout across the whole width, with the record of the day (`children`) standing on it. */
export function SlikaTreninga({ t, slika, children }: { t: Trening; slika: Slika; children?: ReactNode }) {
  const { radi, biraj, ostalo } = useBiranje(t);
  const ime = `musculus-${danasKljuc(new Date(t.datum))}-${t.danNaziv.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'workout'}.jpg`;
  return (
    <div className="stup" style={{ gap: 4 }}>
      <div className={`slika-treninga${children ? ' s-rekordom' : ''}`}>
        <img src={slika.url} alt={prevedi('Your photo from {0}', t.danNaziv)} />
        {children}
      </div>
      <div className="vj-alati">
        {/* On Android it goes to Downloads, apart from the photos; the share sheet there has no Files. */}
        <button type="button" onClick={() => void spremiDatoteku(slika.blob, ime, ANDROID)}>{ANDROID ? prevedi('Save to Downloads') : prevedi('Save to Files')}</button>
        <button type="button" disabled={radi} onClick={biraj}>{radi ? prevedi('One moment') : prevedi('Replace')}</button>
        <button type="button" onClick={async () => { if (await pitaj({ naslov: prevedi('Delete the photo?'), tekst: prevedi('It is only on this phone.'), da: prevedi('Delete'), opasno: true })) await obrisiSliku(t); }}>{prevedi('Delete')}</button>
      </div>
      {ostalo}
    </div>
  );
}
