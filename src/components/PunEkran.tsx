import { useEffect, useState, type ReactNode } from 'react';

/**
 * A step of the workout on the whole screen (warm-up before, stretching after), so nothing else shows. It reads as one
 * page from top to bottom and is done in one go, not logged move by move. Done or skipped, it slides away.
 */
export function PunEkran({ oznaka, naslov, uvod, children, gumb, napomena, preskoci, onGotovo, onPreskoci }: {
  oznaka: string;
  naslov: string;
  uvod: string;
  children: ReactNode;
  gumb: string;
  napomena?: string;
  preskoci: string;
  onGotovo: () => void;
  onPreskoci: () => void;
}) {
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
        <div className="stup" style={{ gap: 6 }}>
          <span className="oznaka plava">{oznaka}</span>
          <h2 style={{ fontSize: 30 }}>{naslov}</h2>
          <span className="sporedno">{uvod}</span>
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
