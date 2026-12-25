import { useEffect, useState, type ReactNode } from 'react';
import { useNatrag } from '../lib/android';
import { Ikona } from './Ikona';

/**
 * A step of the workout on the whole screen (warm-up before, stretching after), so nothing else shows. It reads as one
 * page from top to bottom and is done in one go, not logged move by move. Done or skipped, it slides away.
 */
export function PunEkran({ oznaka, naslov, uvod, children, gumb, napomena, preskoci, onGotovo, onPreskoci, onNatrag }: {
  oznaka: string;
  naslov: string;
  uvod?: string;
  children: ReactNode;
  gumb: string;
  napomena?: string;
  preskoci: string;
  onGotovo: () => void;
  onPreskoci: () => void;
  /** Back (the button on top, or Android's): to the workout under it, neither done nor skipped. Without it back leaves the workout screen. */
  onNatrag?: () => void;
}) {
  useNatrag(!!onNatrag, () => onNatrag?.());
  const [odlazi, setOdlazi] = useState(false);
  useEffect(() => {
    const prije = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prije; };
  }, []);
  const zatvori = (dalje: () => void) => {
    if (odlazi) return;
    setOdlazi(true);
    setTimeout(dalje, 280);
  };

  return (
    <div className={`priprema-ekran${odlazi ? ' odlazi' : ''}`} role="dialog" aria-modal="true" aria-label={naslov}>
      <div className="priprema-sadrzaj">
        {/* The way back is there because an iPhone has no back button of its own, and Finish is easy to tap by accident. */}
        <div className="stup" style={{ gap: 8 }}>
          <span className="oznaka">{oznaka}</span>
          <div className="red zaglavlje">
            {onNatrag && <button type="button" className="ikona-gumb" aria-label="Back to the workout" onClick={() => zatvori(onNatrag)}><Ikona ime="natrag" velicina={20} /></button>}
            <h1>{naslov}</h1>
          </div>
          {uvod && <span className="sporedno">{uvod}</span>}
        </div>
        {children}
      </div>
      <div className="priprema-dno">
        <button type="button" className="gumb glavni" onClick={() => zatvori(onGotovo)}>{gumb}</button>
        {napomena && <span className="sporedno mali" style={{ textAlign: 'center' }}>{napomena}</span>}
        <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={() => zatvori(onPreskoci)}>{preskoci}</button>
      </div>
    </div>
  );
}
