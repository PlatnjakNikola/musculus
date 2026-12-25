import { useEffect, useState, type CSSProperties } from 'react';
import { NAZIV_RAZINE, razinaZnacke, type Znacka } from '../lib/znacke';
import { useNatrag } from '../lib/android';
import { usePozornica } from '../lib/pozornica';
import { zvukZnacke } from '../lib/zvuk';
import { Medalja } from './Medalja';

/** Sparks that burst from the coin when it lands, at fixed angles so every reveal looks the same. */
const ISKRE = Array.from({ length: 16 }, (_, i) => {
  const kut = (i / 16) * Math.PI * 2 + (i % 2 ? 0.2 : 0);
  const daljina = 120 + (i % 3) * 34;
  return { dx: Math.cos(kut) * daljina, dy: Math.sin(kut) * daljina, vel: 8 + (i % 4) * 4, kasni: (i % 5) * 0.03 };
});

/**
 * The moment a badge is won, on the same dark stage as a new rank: the coin drops in spinning, lands face up with a
 * chime and a burst, then light sweeps over it once. Tapping the coin spins it again.
 */
export function OtkrivanjeZnacke({ z, opis, onDalje }: { z: Znacka; opis: string; onDalje: () => void }) {
  const razina = razinaZnacke(z.id);
  const [okret, setOkret] = useState(0);
  useNatrag(true, onDalje);
  usePozornica();
  useEffect(() => {
    // The chime lands with the coin, not when the screen opens.
    const t = setTimeout(zvukZnacke, 1200);
    return () => clearTimeout(t);
  }, [z.id]);

  return (
    <main className="ekran bez-nav ploca otkrivanje" style={{ alignItems: 'center', gap: 16 }}>
      <div className="otkrivanje-scena">
        <span className={`zrake ${razina}`} />
        <span className="otkrivanje-sjaj" />
        {ISKRE.map((k, i) => (
          <span key={i} className={`iskra ${razina}`} style={{ '--dx': `${k.dx}px`, '--dy': `${k.dy}px`, width: k.vel, height: k.vel, animationDelay: `${1.15 + k.kasni}s` } as CSSProperties} />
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
      <div className="stup otkrivanje-tekst" style={{ alignItems: 'center', textAlign: 'center', gap: 8 }}>
        <span className={`oznaka razina-${razina}`}>{NAZIV_RAZINE[razina]} badge</span>
        <h1>{z.naziv}</h1>
        <span className="sporedno" style={{ maxWidth: 300 }}>{opis}</span>
      </div>
      <div className="dno">
        <button type="button" className="gumb glavni" onClick={onDalje}>Continue</button>
      </div>
    </main>
  );
}
