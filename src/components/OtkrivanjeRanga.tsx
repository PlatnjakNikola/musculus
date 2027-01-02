import type { CSSProperties, ReactNode } from 'react';
import { useEffect } from 'react';
import { useNatrag } from '../lib/android';
import { usePozornica } from '../lib/pozornica';
import { vibriraj } from '../lib/vibracija';
import { zvukRanga } from '../lib/zvuk';
import type { RangInfo } from '../lib/rang';
import { Ikona } from './Ikona';
import { LIGE } from './LigaDijelovi';
import { bojaLige, GrbLige } from './LigaPrikaz';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon, SJAJ_RANGA } from './RankIcon';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const mirnije = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

interface Scena {
  /** The glow, the disc behind the emblem and the name's colour. */
  sjaj: string;
  ispuna: string;
  boja: string;
  grb: ReactNode;
  oznaka: string;
  ime: ReactNode;
  children?: ReactNode;
  onZatvori: () => void;
  onPodijeli?: () => void;
  greskaDijeljenja?: boolean;
}

/**
 * The one big reveal after a workout, on a dark stage in either theme. The new emblem shows in shadow, energy gathers
 * into it, a flash with a deep hit, and it stands there in full colour with its name. Without motion it simply shows the result.
 */
function Otkrivanje({ sjaj, ispuna, boja, grb, oznaka, ime, children, onZatvori, onPodijeli, greskaDijeljenja }: Scena) {
  useNatrag(true, onZatvori);
  usePozornica();
  useEffect(() => {
    // The hit lands with the flash.
    const sat = setTimeout(() => { zvukRanga(); vibriraj([30, 40, 30, 40, 220]); }, mirnije() ? 0 : 1050);
    return () => clearTimeout(sat);
  }, []);
  const iskrice = [[-118, -92, sjaj, 18], [110, -104, 'var(--primary)', 14], [128, 18, sjaj, 16], [-126, 34, 'var(--primary)', 12], [-70, 118, '#fff', 14], [80, 112, sjaj, 18]] as const;
  return (
    <main className="ekran bez-nav ploca otkrivanje-ranga" style={{ alignItems: 'center', gap: 20, '--sjaj': sjaj } as CSSProperties}>
      <span className="or-zatamni" aria-hidden="true" />
      <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'flex-end' }}>
        <button type="button" className="ikona-gumb" aria-label={prevedi('Close')} onClick={onZatvori}><Ikona ime="zatvori" velicina={18} /></button>
      </div>
      <div className="or-scena" style={{ position: 'relative', width: 280, height: 280, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="zrake" style={{ '--zraka': `color-mix(in srgb, ${sjaj} 30%, transparent)`, animationDelay: '1.05s, 1.05s' } as CSSProperties} />
        <span className="otkrivanje-sjaj" style={{ animationDelay: '1.05s' }} />
        <span className="or-pozadina" style={{ position: 'absolute', width: 220, height: 220, borderRadius: '50%', background: `color-mix(in srgb, ${ispuna} 18%, transparent)` }} />
        <span className="or-krug" style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: `2px solid ${sjaj}`, animation: 'rankRing 1.8s ease-out 1.1s infinite' }} />
        <span className="or-krug" style={{ position: 'absolute', width: 170, height: 170, borderRadius: '50%', border: '2px solid var(--primary)', animation: 'rankRing 1.8s ease-out 2s infinite' }} />
        {Array.from({ length: 12 }, (_, i) => {
          const kut = (i / 12) * Math.PI * 2;
          const d = 120 + (i % 3) * 18;
          return <span key={`e${i}`} className="or-energija" style={{ '--dx': `${(Math.cos(kut) * d).toFixed(1)}px`, '--dy': `${(Math.sin(kut) * d).toFixed(1)}px`, animationDelay: `${(0.25 + (i % 4) * 0.12).toFixed(2)}s` } as CSSProperties} />;
        })}
        {iskrice.map(([dx, dy, boja, vel], i) => (
          <svg key={i} width={vel} height={vel} viewBox="0 0 24 24" aria-hidden="true" style={{ position: 'absolute', color: boja, ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px`, animation: `rankSpark .9s var(--ease-out) ${1.05 + i * 0.03}s both` }}>
            <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor" />
          </svg>
        ))}
        <div className="or-grb">
          {grb}
        </div>
        <span className="or-bljesak" aria-hidden="true" />
      </div>
      <div className="stup" style={{ alignItems: 'center', textAlign: 'center', gap: 8, position: 'relative', animation: 'rankRise .5s var(--ease-out) 1.3s both' }}>
        <span className="oznaka zlatna">{oznaka}</span>
        <h1 className="or-ime" style={{ color: boja }}>{ime}</h1>
        {children}
      </div>
      <div className="dno">
        <button type="button" className="gumb glavni" onClick={onZatvori}>{prevedi('Continue')}</button>
        {onPodijeli && <button type="button" className="tekst-gumb" onClick={onPodijeli}>{prevedi('Share')}</button>}
        {greskaDijeljenja && <span role="alert" className="sporedno" style={{ textAlign: 'center' }}>{prevedi('Sharing didn\'t work. Try again.')}</span>}
      </div>
    </main>
  );
}

type Kraj = Pick<Scena, 'onZatvori' | 'onPodijeli' | 'greskaDijeljenja'>;

export function OtkrivanjeRanga({ naziv, prije, poslije, fali, ...kraj }: Kraj & {
  /** What ranked up: "Overall rank", "Push", "Chest". */
  naziv: string;
  prije: RangInfo | null;
  poslije: RangInfo;
  fali?: { cilj: string; tekst: string } | null;
}) {
  return (
    <Otkrivanje sjaj={SJAJ_RANGA[poslije.rang]} ispuna={ISPUNA_RANGA[poslije.rang]} boja={BOJA_RANGA[poslije.rang]} oznaka={prevedi('New rank')} ime={poslije.naziv}
      grb={<RankIcon rang={poslije.rang} size={190} stupanj={poslije.stupanj} ziv klik="vrti" />} {...kraj}>
      <span style={{ fontWeight: 600, fontSize: '1rem' }}>{naziv}</span>
      {prije && <span className="sporedno">{prevedi('Before: {0}', prije.naziv)}</span>}
      {fali && <span className="sporedno" style={{ marginTop: 8, maxWidth: 320 }}>{prevediRedak('Next: {0}. {1}', <strong>{fali.cilj}</strong>, fali.tekst)}</span>}
    </Otkrivanje>
  );
}

/** The workout that opens the league: the first crest comes out of the dark it stood in until now. */
export function OtkrivanjeLige({ liga, onZatvori }: { liga: number; onZatvori: () => void }) {
  const boja = bojaLige(liga);
  return (
    <Otkrivanje sjaj={boja} ispuna={boja} boja={boja} oznaka={prevedi('The league is open')} ime={LIGE[liga][0]} grb={<GrbLige liga={liga} velicina={200} sjaj />} onZatvori={onZatvori}>
      <span style={{ fontWeight: 600, fontSize: '1rem' }}>{prevedi('League {0} of {1}', liga + 1, LIGE.length)}</span>
      <span className="sporedno" style={{ marginTop: 8, maxWidth: 300, textWrap: 'balance' }}>{prevedi('The more you train, the higher you climb. Your workouts so far already count.')}</span>
    </Otkrivanje>
  );
}
