import { useId, type CSSProperties } from 'react';
import type { Rang } from '../lib/rang';

/** Highlight, body, shadow and outline of each rank's metal. */
const METAL: Record<Rang, [string, string, string, string]> = {
  bronze: ['#FBD3AE', '#CD8550', '#7A4523', '#5E3218'],
  silver: ['#FFFFFF', '#B9C3D0', '#6B7787', '#4A5563'],
  gold: ['#FFF6C2', '#F2C230', '#A87400', '#7A5300'],
  platinum: ['#E8FDFF', '#66CDD6', '#0D6971', '#0A4F55'],
  emerald: ['#C9FBE3', '#2DBE7E', '#0A6340', '#064A30'],
  diamond: ['#F1EEFF', '#8B79FF', '#3F2DB0', '#2B1E80'],
  champion: ['#FFD0D6', '#E0384F', '#8E1426', '#6A0E1C']
};
const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'champion'];

const STIT = 'M50 8 82 20v26c0 22-14 38-32 46-18-8-32-24-32-46V20z';
const STIT_LICE = 'M50 14 76 24v22c0 18-11 32-26 39-15-7-26-21-26-39V24z';
const STIT_SVJETLO = 'M50 14 24 24v22c0 18 11 32 26 39z';
const HEKS = 'M50 5 87 26v48L50 95 13 74V26z';
const HEKS_LICE = 'M50 14 79 31v38L50 86 21 69V31z';
const DIJAMANT = 'M27 16h46l20 24-43 54L7 40z';
const ZVIJEZDA = 'M50 28l5.6 11.6 12.8 1.4-9.6 8.6 2.8 12.6L50 55.8l-11.6 6.4 2.8-12.6-9.6-8.6 12.8-1.4z';
const KRILA = [
  'M21 30C9 28 1 36 1 48c5-4 10-5 16-5z',
  'M20 44C9 45 3 52 4 62c4-4 9-6 14-6z',
  'M22 57c-9 3-13 9-11 17 3-4 7-6 12-6z'
];
const KRUNA = 'M30 22 26 4l12 9L50 1l12 12 12-9-4 18z';
const ISKRA = 'M0-7 1.6-1.6 7 0 1.6 1.6 0 7-1.6 1.6-7 0-1.6-1.6z';

/** The outline that the shine and holographic layers are clipped to. */
const OBRIS: Record<Rang, string> = {
  bronze: STIT, silver: STIT, gold: STIT, platinum: STIT, emerald: HEKS, diamond: DIJAMANT, champion: STIT
};

const LIST = 'M0-9C5-4 5 4 0 9-5 4-5-4 0-9z';

/** A laurel branch up each side of the badge, for gold and emerald: a stem with pointed leaves along it. */
function Lovor({ boja, tamna }: { boja: string; tamna: string }) {
  const tocka = (a: number) => [50 + 41 * Math.cos(a), 50 + 45 * Math.sin(a)];
  const kutovi = Array.from({ length: 6 }, (_, k) => ((98 + k * 17) * Math.PI) / 180);
  const stabljika = kutovi.map((a, k) => `${k ? 'L' : 'M'}${tocka(a).map((v) => v.toFixed(1)).join(' ')}`).join('');
  const listovi = kutovi.flatMap((a, k) => {
    const [x, y] = tocka(a);
    const tangenta = (Math.atan2(45 * Math.cos(a), -41 * Math.sin(a)) * 180) / Math.PI;
    const strana = k % 2 ? 1 : -1;
    const nx = -Math.sin((tangenta * Math.PI) / 180) * 4.5 * strana;
    const ny = Math.cos((tangenta * Math.PI) / 180) * 4.5 * strana;
    return [`translate(${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)}) rotate(${(tangenta + 90 + strana * 28).toFixed(0)})`];
  });
  const grana = (
    <>
      <path d={stabljika} fill="none" stroke={tamna} strokeWidth="1.6" strokeLinecap="round" />
      {listovi.map((t) => <path key={t} d={LIST} transform={t} fill={boja} stroke={tamna} strokeWidth="1.1" />)}
    </>
  );
  return (
    <g>
      {grana}
      <g transform="matrix(-1 0 0 1 100 0)">{grana}</g>
    </g>
  );
}

/**
 * A rank badge. Each rank has its own shape and ornaments (a plain shield for bronze up to a winged, crowned shield for
 * champion), so they differ without colour too. Larger badges come alive: light sweeps over the metal, the top ranks
 * glow, sparkle and shimmer like a hologram. Pips under the emblem show I, II or III when given.
 */
export function RankIcon({ rang, size = 48, stupanj, ziv }: { rang: Rang; size?: number; stupanj?: number; ziv?: boolean }) {
  const id = useId().replace(/:/g, '');
  const [svijetla, osnovna, tamna, rub] = METAL[rang];
  const razina = RED.indexOf(rang);
  const animirano = ziv ?? size >= 40;
  const m = `url(#${id}m)`;
  const lice = `url(#${id}l)`;
  const obris = OBRIS[rang];

  const amblem = (() => {
    switch (rang) {
      case 'bronze': return <path d="M36 42h28M39 54h22" stroke={rub} strokeWidth="4.5" strokeLinecap="round" />;
      case 'silver': return <path d="M35 37l15 11 15-11M35 51l15 11 15-11" fill="none" stroke={rub} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />;
      case 'emerald': return <path d="M50 30l13 7v15l-13 8-13-8V37z" fill={svijetla} fillOpacity=".55" stroke={rub} strokeWidth="2.4" strokeLinejoin="round" />;
      case 'diamond': return <path d="M7 40h86M27 16l12 24 11 54M73 16 61 40 50 94M39 40l11-24 11 24" fill="none" stroke={rub} strokeWidth="2" strokeLinejoin="round" strokeOpacity=".75" />;
      default: return <path d={ZVIJEZDA} fill="#FFFDF4" stroke={rub} strokeWidth="2.6" strokeLinejoin="round" />;
    }
  })();

  return (
    <svg width={size} height={size} viewBox="-6 -6 112 112" aria-hidden="true" className={`rang-ikona ${rang}${animirano ? ' ziv' : ''}`}
      style={{ flex: 'none', display: 'block', overflow: 'visible', '--metal': osnovna } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={svijetla} />
          <stop offset=".38" stopColor={osnovna} />
          <stop offset=".72" stopColor={tamna} />
          <stop offset="1" stopColor={osnovna} />
        </linearGradient>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={svijetla} />
          <stop offset=".55" stopColor={osnovna} />
          <stop offset="1" stopColor={tamna} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2=".4">
          <stop offset="0" stopColor="#FF7EB3" />
          <stop offset=".2" stopColor="#FFD36E" />
          <stop offset=".4" stopColor="#7AFCFF" />
          <stop offset=".6" stopColor="#A98BFF" />
          <stop offset=".8" stopColor="#7AFCFF" />
          <stop offset="1" stopColor="#FF7EB3" />
        </linearGradient>
        <radialGradient id={`${id}o`}>
          <stop offset=".45" stopColor={osnovna} stopOpacity=".45" />
          <stop offset="1" stopColor={osnovna} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}c`}><path d={obris} /></clipPath>
      </defs>

      {/* Ornaments behind the badge grow with the rank. */}
      {(rang === 'platinum' || rang === 'champion') && (
        <g fill={m} stroke={rub} strokeWidth="2" strokeLinejoin="round">
          {KRILA.map((d) => <path key={d} d={d} />)}
          <g transform="matrix(-1 0 0 1 100 0)">{KRILA.map((d) => <path key={d} d={d} />)}</g>
        </g>
      )}
      {rang === 'diamond' && (
        <>
          <circle cx="50" cy="52" r="50" fill={`url(#${id}o)`} />
          <path d="M50-4v14M50 96v8M-4 40h12M92 40h12M8 4l9 9M92 4l-9 9" stroke={svijetla} strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {(rang === 'gold' || rang === 'emerald') && <Lovor boja={rang === 'gold' ? '#E3B027' : '#2DBE7E'} tamna={rub} />}
      {rang === 'champion' && (
        <>
          <path d={KRUNA} fill="#F2C230" stroke="#7A5300" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="50" cy="9" r="3.4" fill="#7AFCFF" stroke="#7A5300" strokeWidth="1.3" />
          <circle cx="37" cy="13" r="2.4" fill="#FF7EB3" stroke="#7A5300" strokeWidth="1.2" />
          <circle cx="63" cy="13" r="2.4" fill="#FF7EB3" stroke="#7A5300" strokeWidth="1.2" />
        </>
      )}

      {/* The badge: metal rim, a face, light from the top left. */}
      {rang === 'emerald' ? (
        <>
          <path d={HEKS} fill={m} stroke={rub} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={HEKS_LICE} fill={lice} stroke={rub} strokeOpacity=".5" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M50 5 13 26v48l37 21z" fill="#fff" fillOpacity=".18" />
          <path d="M50 5v9M87 26l-8 5M87 74l-8-5M50 95v-9M13 74l8-5M13 26l8 5" stroke={rub} strokeWidth="1.4" />
        </>
      ) : rang === 'diamond' ? (
        <>
          <path d={DIJAMANT} fill={m} stroke={rub} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M27 16l12 24H7zM50 16l-11 24h22z" fill="#fff" fillOpacity=".45" />
          <path d="M73 16 93 40H61z" fill="#fff" fillOpacity=".15" />
        </>
      ) : (
        <>
          <path d={STIT} fill={m} stroke={rub} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={STIT_LICE} fill={lice} stroke={rub} strokeOpacity=".45" strokeWidth="1.5" strokeLinejoin="round" />
          <path d={STIT_SVJETLO} fill="#fff" fillOpacity=".2" />
        </>
      )}
      <g transform={stupanj !== undefined && size >= 28 ? 'translate(0 -4)' : undefined}>{amblem}</g>

      {/* Light: a sweep across the metal, and a hologram on the two top ranks. */}
      <g clipPath={`url(#${id}c)`}>
        {razina >= 5 && <rect className="rang-holo" x="-100" y="0" width="300" height="100" fill={`url(#${id}h)`} opacity={rang === 'champion' ? 0.32 : 0.6} style={{ mixBlendMode: 'overlay' }} />}
        {animirano && <rect className="rang-odsjaj" x="-40" y="-10" width="26" height="120" fill={`url(#${id}s)`} />}
      </g>

      {stupanj !== undefined && size >= 28 && (
        <g>
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${40 + i * 10} ${rang === 'diamond' ? 64 : 72}l3.6 3.6-3.6 3.6-3.6-3.6z`}
              fill={i <= stupanj ? '#FFFDF4' : 'none'} stroke={i <= stupanj ? rub : '#FFFDF4'} strokeOpacity={i <= stupanj ? 1 : 0.7} strokeWidth="1.4" />
          ))}
        </g>
      )}

      {animirano && razina >= 4 && (
        <g fill="#FFFDF4">
          {[[92, 8, 0], [4, 66, 0.9], [96, 70, 1.7], ...(razina >= 6 ? [[10, 6, 2.4]] : [])].map(([x, y, d], i) => (
            <g key={i} transform={`translate(${x} ${y})`}><path className="rang-iskra" d={ISKRA} style={{ animationDelay: `${d}s` }} /></g>
          ))}
        </g>
      )}
    </svg>
  );
}

export const BOJA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver)',
  gold: 'var(--gold)',
  platinum: 'var(--platinum)',
  emerald: 'var(--emerald)',
  diamond: 'var(--diamond)',
  champion: 'var(--champion)'
};

export const ISPUNA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver-fill)',
  gold: 'var(--gold-fill)',
  platinum: 'var(--platinum-fill)',
  emerald: 'var(--emerald)',
  diamond: 'var(--diamond)',
  champion: 'var(--champion)'
};
