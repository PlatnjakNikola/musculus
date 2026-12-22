import { useEffect, useState, type CSSProperties } from 'react';
import { NAZIV_RAZINE, razinaZnacke, type Znacka } from '../lib/znacke';
import { useNatrag } from '../lib/android';
import { zvukZnacke } from '../lib/zvuk';
import { Medalja } from './Medalja';

/** Sparks that burst from the coin when it lands, at fixed angles so every reveal looks the same. */
const ISKRE = Array.from({ length: 16 }, (_, i) => {
  const kut = (i / 16) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
  const daljina = 120 + (i % 3) * 34;
  return { dx: Math.cos(kut) * daljina, dy: Math.sin(kut) * daljina, vel: 8 + (i % 4) * 4, kasni: (i % 5) * 0.03 };
});

/**
 * The moment a badge is won: the coin drops in spinning, slows down, lands face up with a chime and a burst,
 * then light sweeps over it. Tapping the coin spins it again.
 */
export function OtkrivanjeZnacke({ z, redni, ukupno, onDalje }: { z: Znacka; redni: number; ukupno: number; onDalje: () => void }) {
  const razina = razinaZnacke(z.id);
  const [okret, setOkret] = useState(0);
  useNatrag(true, onDalje);
  useEffect(() => {
    // The chime lands with the coin, not when the screen opens.
    const t = setTimeout(zvukZnacke, 1900);
    return () => clearTimeout(t);
  }, [z.id]);

  return (
    <main className="ekran bez-nav otkrivanje" style={{ alignItems: 'center', gap: 18 }}>
      <span className="sporedno mali" style={{ alignSelf: 'flex-end' }}>{ukupno > 1 ? `${redni} of ${ukupno}` : ''}</span>
      <div className="otkrivanje-scena">
        <span className={`zrake ${razina}`} />
        <span className="otkrivanje-sjaj" />
        {ISKRE.map((k, i) => (
          <span key={i} className={`iskra ${razina}`} style={{ '--dx': `${k.dx}px`, '--dy': `${k.dy}px`, width: k.vel, height: k.vel, animationDelay: `${1.85 + k.kasni}s` } as CSSProperties} />
        ))}
        <button type="button" className="novcic-gumb" aria-label="Spin the badge" onClick={() => setOkret((o) => o + 1)}>
          <span key={okret} className={`novcic${okret ? ' ponovno' : ''}`}>
            <span className="novcic-strana">
              <Medalja z={z} velicina={176} sjaj />
            </span>
            <span className={`novcic-strana straznja medalja ${razina}`} style={{ width: 176, height: 176 }}>
              <span className="medalja-lice novcic-upitnik">?</span>
            </span>
          </span>
        </button>
      </div>
      <div className="stup otkrivanje-tekst" style={{ alignItems: 'center', textAlign: 'center', gap: 6 }}>
        <span className={`oznaka razina-${razina}`} style={{ letterSpacing: '0.14em' }}>{NAZIV_RAZINE[razina]} badge</span>
        <h1 style={{ fontSize: 36, lineHeight: 1.1 }}>{z.naziv}</h1>
        <span className="sporedno" style={{ maxWidth: 300 }}>{z.opis}</span>
      </div>
      <div className="dno">
        <button type="button" className="gumb glavni" onClick={onDalje}>{redni < ukupno ? 'Next badge' : 'Continue'}</button>
      </div>
    </main>
  );
}
