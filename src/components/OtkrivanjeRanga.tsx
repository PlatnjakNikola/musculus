import type { CSSProperties, ReactNode } from 'react';
import { useEffect } from 'react';
import { useNatrag } from '../lib/android';
import { usePozornica } from '../lib/pozornica';
import { vibriraj } from '../lib/vibracija';
import { zvukRanga } from '../lib/zvuk';
import type { RangInfo } from '../lib/rang';
import { Ikona } from './Ikona';
import { LIGE } from './LigaDijelovi';
import { bojaLige, GrbLige, Mjesto } from './LigaPrikaz';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon, SJAJ_RANGA } from './RankIcon';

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
        <button type="button" className="ikona-gumb" aria-label="Close" onClick={onZatvori}><Ikona ime="zatvori" velicina={18} /></button>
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
        <span className="oznaka nagrada">{oznaka}</span>
        <h1 className="or-ime" style={{ color: boja }}>{ime}</h1>
        {children}
      </div>
      <div className="dno">
        <button type="button" className="gumb glavni" onClick={onZatvori}>Continue</button>
        {onPodijeli && <button type="button" className="tekst-gumb" onClick={onPodijeli}>Share</button>}
        {greskaDijeljenja && <span role="alert" className="sporedno" style={{ textAlign: 'center' }}>Sharing didn't work. Try again.</span>}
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
    <Otkrivanje sjaj={SJAJ_RANGA[poslije.rang]} ispuna={ISPUNA_RANGA[poslije.rang]} boja={BOJA_RANGA[poslije.rang]} oznaka="New rank" ime={poslije.naziv}
      grb={<RankIcon rang={poslije.rang} size={190} stupanj={poslije.stupanj} ziv klik="vrti" />} {...kraj}>
      <span style={{ fontWeight: 600, fontSize: 16 }}>{naziv}</span>
      {prije && <span className="sporedno">Before: {prije.naziv}</span>}
      {fali && <span className="sporedno" style={{ marginTop: 8, maxWidth: 320 }}>Next: <strong>{fali.cilj}</strong>. {fali.tekst}</span>}
    </Otkrivanje>
  );
}

/** Up a league: its medallion in place of a rank's shield. */
export function OtkrivanjeLige({ liga, divizija, prije, ...kraj }: Kraj & { liga: number; divizija: number; prije: number }) {
  return (
    <Otkrivanje sjaj={bojaLige(liga)} ispuna={bojaLige(liga)} boja="var(--text)" oznaka="New league" ime={LIGE[liga][0]}
      grb={<GrbLige liga={liga} divizija={divizija} velicina={236} sjaj vrti />} {...kraj}>
      <span style={{ fontWeight: 600, fontSize: 16 }}>Boss beaten</span>
      <span className="sporedno">From {LIGE[prije][0]}, league {liga + 1} of {LIGE.length}</span>
      {liga < LIGE.length - 1 && <span className="sporedno" style={{ marginTop: 8 }}>Fill the bar to reach <Mjesto liga={liga} divizija={Math.min(2, divizija + 1)} velicina={7} /></span>}
    </Otkrivanje>
  );
}
