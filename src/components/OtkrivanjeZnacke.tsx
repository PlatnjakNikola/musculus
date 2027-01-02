import { useEffect, useState, type CSSProperties } from 'react';
import { NAZIV_RAZINE, razinaZnacke, type Razina, type Znacka } from '../lib/znacke';
import { useNatrag } from '../lib/android';
import { usePozornica } from '../lib/pozornica';
import { zvukNovcica } from '../lib/zvuk';
import { KOV, Medalja, Nalicje } from './Medalja';
import { prevedi } from '../lib/jezik';

/** When the coin hits, in seconds: the flash, the rings, the sparks, the shake and the sound all start here. Matches the
 *  60 % mark of `novcicBacen` (2.2 s) in the styles. */
const PAD = 1.32;
/** The rarer the badge, the more comes out of it. */
const ISKRI: Record<Razina, number> = { bronca: 18, srebro: 22, zlato: 28, dijamant: 36 };
const DUGA = ['#FF7EB3', '#FFD36E', '#7AFCFF', '#A98BFF', '#8DFFB0', '#FFFFFF'];
const mirnije = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Everything flies at fixed angles, so every reveal looks the same. */
const rasprsi = (n: number, od: number, korak: number) => Array.from({ length: n }, (_, i) => {
  const kut = (i / n) * Math.PI * 2 + (i % 2 ? 0.13 : 0), d = od + (i % 4) * korak;
  return { x: Math.cos(kut) * d, y: Math.sin(kut) * d, i };
});
/** Glints around the coin while the screen is open, clear of its middle. */
const ODSJAJI = [[-96, -70, 26], [98, -84, 20], [108, 42, 24], [-104, 62, 18], [6, -122, 16]];

/**
 * The moment a badge is won, on the same dark stage as a new rank. Light gathers, the coin is tossed up spinning, hangs for a
 * moment and comes down hard: a flash, rings, sparks in its metal and a shake, then its name. It keeps glinting until the
 * screen closes. Tapping the coin spins it again.
 */
export function OtkrivanjeZnacke({ z, opis, onDalje }: { z: Znacka; opis: string; onDalje: () => void }) {
  const razina = razinaZnacke(z.id);
  const k = KOV[razina];
  const boje = razina === 'dijamant' ? DUGA : [k.vrh, k.svijetlo, '#FFFFFF', k.vrh];
  const [okret, setOkret] = useState(0);
  useNatrag(true, onDalje);
  usePozornica();
  useEffect(() => {
    // The sound lands with the coin, not when the screen opens.
    const t = setTimeout(zvukNovcica, mirnije() ? 0 : PAD * 1000);
    return () => clearTimeout(t);
  }, [z.id]);

  return (
    <main className={`ekran bez-nav ploca otkrivanje ${razina}`} style={{ alignItems: 'center', gap: 16, '--sjaj': k.vrh, '--pad': `${PAD}s` } as CSSProperties}>
      <div className="otkrivanje-scena">
        <span className={`zrake ${razina}`} />
        <span className="oz-aureola" />
        {rasprsi(18, 150, 16).map(({ x, y, i }) => (
          <span key={`s${i}`} className="or-energija" style={{ '--dx': `${x}px`, '--dy': `${y}px`, '--sjaj': boje[i % boje.length], animationDelay: `${0.1 + (i % 6) * 0.1}s` } as CSSProperties} />
        ))}
        {[0, 0.12, 0.3].map((t, i) => <span key={t} className="oz-prsten" style={{ borderColor: i === 1 ? '#fff' : boje[i], animationDelay: `${PAD + t}s` }} />)}
        {rasprsi(ISKRI[razina], 118, 30).map(({ x, y, i }) => (
          <span key={i} className={`iskra${i % 3 ? '' : ' zvijezda'}`} style={{ '--dx': `${x}px`, '--dy': `${y}px`, '--boja': boje[i % boje.length], '--vel': `${7 + (i % 4) * 3}px`, animationDelay: `${PAD + (i % 5) * 0.03}s` } as CSSProperties} />
        ))}
        <button type="button" className="novcic-gumb" aria-label={prevedi('Spin the badge')} onClick={() => setOkret((o) => o + 1)}>
          <span key={okret} className={`novcic${okret ? ' ponovno' : ''}`}>
            <span className="novcic-strana">
              <Medalja z={z} velicina={176} sjaj godina={new Date().getFullYear()} />
            </span>
            <span className="novcic-strana straznja"><Nalicje z={z} velicina={176} /></span>
          </span>
        </button>
        <span className="oz-bljesak" />
        {ODSJAJI.slice(0, razina === 'dijamant' ? 5 : razina === 'zlato' ? 4 : 3).map(([x, y, vel], i) => (
          <span key={i} className="oz-odsjaj" style={{ '--dx': `${x}px`, '--dy': `${y}px`, '--vel': `${vel}px`, animationDelay: `${PAD + 0.5 + i * 0.45}s` } as CSSProperties} />
        ))}
      </div>
      <div className="stup otkrivanje-tekst" style={{ alignItems: 'center', textAlign: 'center', gap: 8 }}>
        <span className={`oznaka razina-${razina}`}>{prevedi('{0} badge', NAZIV_RAZINE[razina])}</span>
        <h1 className="oz-ime">{z.naziv}</h1>
        <span className="sporedno" style={{ maxWidth: 300 }}>{opis}</span>
      </div>
      <div className="dno">
        <button type="button" className="gumb glavni" onClick={onDalje}>{prevedi('Continue')}</button>
      </div>
    </main>
  );
}
