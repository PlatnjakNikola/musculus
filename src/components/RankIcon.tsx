import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Rang } from '../lib/rang';

const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'champion'];

/** Each rank's metal: highlight, body, shadow, deepest edge. */
const METAL: Record<Rang, [string, string, string, string]> = {
  bronze: ['#FFD9B5', '#D08B55', '#8A4E26', '#4A250E'],
  silver: ['#FFFFFF', '#C9D2DD', '#7D8899', '#3B4452'],
  gold: ['#FFF7C7', '#F5C942', '#B07D0A', '#5C3F00'],
  platinum: ['#F2FFFF', '#8FE3EA', '#2B8F98', '#0C3F44'],
  emerald: ['#E3FFF1', '#4FD69A', '#138A55', '#04351F'],
  diamond: ['#FFFFFF', '#B8C7FF', '#6A6FE0', '#231B7A'],
  champion: ['#FFF4C9', '#F7C948', '#B98A12', '#4F3500']
};

/** The cut stone in the middle: light, body, deep. */
const KAMEN: Record<Rang, [string, string, string]> = {
  bronze: ['#FFE1C2', '#E08A48', '#9A4A18'],
  silver: ['#FFFFFF', '#CFE0F2', '#7F95AE'],
  gold: ['#FFF6B0', '#FFC21A', '#B26F00'],
  platinum: ['#E9FFFF', '#33D6E6', '#06717D'],
  emerald: ['#D9FFE9', '#16C46E', '#04683A'],
  diamond: ['#FFFFFF', '#A78BFF', '#4B2BD6'],
  champion: ['#FFD6DC', '#F0304D', '#86061C']
};

const OKVIR = 'M60 10 95 24v38q0 26-35 46-35-20-35-46V24z';
const PLOCA = 'M60 18 88 29v32q0 22-28 38-28-16-28-38V29z';
const ISKRA = 'M0-8 1.8-1.8 8 0 1.8 1.8 0 8-1.8 1.8-8 0-1.8-1.8z';

/** Blades fanning out behind the crest: none for bronze, more and longer up the ranks. */
const OSTRICE: number[][] = [[], [-90], [-90, 90], [-90, 90, 0, 180], [-90, 90, -30, -150, 30, 150], [-90, 90, -20, -160, 20, 160, -55, -125], [-90, 90, -15, -165, 15, 165, -45, -135, 45, 135]];
const DULJINE = [0, 50, 54, 56, 58, 60, 62];

function ostrica(kut: number, duljina: number, fill: string, rub: string): ReactNode {
  const a = (kut * Math.PI) / 180;
  const t = (r: number, d: number) => `${(60 + Math.cos(a + d) * r).toFixed(1)} ${(60 + Math.sin(a + d) * r).toFixed(1)}`;
  return <path key={kut} d={`M${t(26, 0.28)}L${t(duljina, 0)}L${t(26, -0.28)}z`} fill={fill} stroke={rub} strokeWidth="1.2" strokeLinejoin="round" />;
}

function krilo(s: 1 | -1, fill: string, rub: string): ReactNode {
  return [0, 1, 2, 3].map((k) => {
    const y = 38 + k * 11;
    const x0 = 60 + s * 26;
    const x1 = 60 + s * (58 - k * 6);
    return <path key={`${s}${k}`} d={`M${x0} ${y}Q${60 + s * 46} ${y - 18 + k * 3} ${x1} ${y - 14 + k * 2}Q${60 + s * 44} ${y + 4} ${x0} ${y + 9}z`} fill={fill} stroke={rub} strokeWidth="1.1" strokeLinejoin="round" />;
  });
}

/** A brilliant cut from above: a bright table and eight facets lit from the top left. */
function Kamen({ rang, gradijent, sjena }: { rang: Rang; gradijent: string; sjena?: string }) {
  const [svijetli, srednji, tamni] = KAMEN[rang];
  const [cx, cy, ro, rt] = [60, 55, 19, 9.5];
  const tocka = (r: number, k: number) => {
    const a = ((k * 45 - 67.5) * Math.PI) / 180;
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  };
  const prsten = (r: number) => Array.from({ length: 8 }, (_, k) => tocka(r, k)).join(' ');
  return (
    <g filter={sjena}>
      <polygon points={prsten(ro)} fill={srednji} stroke={tamni} strokeWidth="1.4" />
      {Array.from({ length: 8 }, (_, k) => {
        const svjetlo = Math.cos(((k * 45 - 45) * Math.PI) / 180 + (135 * Math.PI) / 180);
        return (
          <polygon key={k} points={`${tocka(ro, k)} ${tocka(ro, k + 1)} ${tocka(rt, k + 1)} ${tocka(rt, k)}`}
            fill={svjetlo > 0.3 ? svijetli : svjetlo > -0.3 ? srednji : tamni} fillOpacity={svjetlo > 0.3 ? 0.85 : 0.92} stroke={tamni} strokeWidth=".6" strokeOpacity=".6" />
        );
      })}
      <polygon points={prsten(rt)} fill={gradijent} stroke={svijetli} strokeWidth=".8" />
      <path className="rang-bljesak" d="M54 48l1.5 3.9 3.9 1.5-3.9 1.5-1.5 3.9-1.5-3.9-3.9-1.5 3.9-1.5z" fill="#fff" />
    </g>
  );
}

/**
 * A rank emblem: a struck metal crest with a cut stone in the middle, lit from the top left. The higher the rank, the
 * more blades fan out behind it; diamond adds wings and an aura, champion a crown. Pips show I, II or III.
 * From 40 px up it comes alive: light sweeps across, the stone glints, the top ranks pulse and sparkle.
 */
export function RankIcon({ rang, size = 48, stupanj, ziv }: { rang: Rang; size?: number; stupanj?: number; ziv?: boolean }) {
  const id = useId().replace(/:/g, '');
  const razina = RED.indexOf(rang);
  const [svijetla, osnovna, tamna, rub] = METAL[rang];
  const kamen = KAMEN[rang];
  const animirano = ziv ?? size >= 40;
  // Lighting filters are heavy; tiny icons in lists get the same drawing without them.
  const detaljno = size >= 36;
  const metal = `url(#${id}m)`;
  const sjena = detaljno ? `url(#${id}d)` : undefined;

  return (
    <svg width={size} height={size} viewBox="-6 -10 132 132" aria-hidden="true" className={`rang-ikona ${rang}${animirano ? ' ziv' : ''}`}
      style={{ flex: 'none', display: 'block', overflow: 'visible', '--metal': kamen[1] } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2=".4" y2="1">
          <stop offset="0" stopColor={svijetla} />
          <stop offset=".35" stopColor={osnovna} />
          <stop offset=".75" stopColor={tamna} />
          <stop offset="1" stopColor={osnovna} />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={tamna} />
          <stop offset="1" stopColor={rub} />
        </linearGradient>
        <radialGradient id={`${id}k`} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor={kamen[0]} />
          <stop offset=".45" stopColor={kamen[1]} />
          <stop offset="1" stopColor={kamen[2]} />
        </radialGradient>
        <radialGradient id={`${id}z`} cx=".5" cy=".46" r=".5">
          <stop offset="0" stopColor={kamen[1]} stopOpacity=".55" />
          <stop offset="1" stopColor={kamen[1]} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}a`}>
          <stop offset=".3" stopColor={kamen[1]} stopOpacity=".55" />
          <stop offset="1" stopColor={kamen[1]} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".8" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}c`}><path d={OKVIR} /></clipPath>
        {detaljno && (
          <>
            {/* A real bevel: the outline blurred into a height map, lit by a point light above the top left. */}
            <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="v" />
              <feSpecularLighting in="v" surfaceScale="3.5" specularConstant="1.2" specularExponent="18" lightingColor="#fff" result="s">
                <fePointLight x="20" y="-40" z="90" />
              </feSpecularLighting>
              <feComposite in="s" in2="SourceAlpha" operator="in" result="u" />
              <feComposite in="SourceGraphic" in2="u" operator="arithmetic" k1="0" k2="1" k3=".85" k4="0" />
            </filter>
            <filter id={`${id}d`} x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="3" stdDeviation="2.5" floodColor="#000" floodOpacity=".35" />
            </filter>
          </>
        )}
      </defs>

      {razina >= 5 && <circle className="rang-aura" cx="60" cy="62" r="60" fill={`url(#${id}a)`} />}
      <g filter={sjena}>
        {OSTRICE[razina].map((k) => ostrica(k, k === -90 ? DULJINE[razina] + 4 : DULJINE[razina] - (Math.abs(Math.abs(k) - 90) > 50 ? 8 : 0), metal, rub))}
        {razina >= 5 && <>{krilo(-1, metal, rub)}{krilo(1, metal, rub)}</>}
      </g>
      <g filter={sjena}>
        <g filter={detaljno ? `url(#${id}b)` : undefined}><path d={OKVIR} fill={metal} stroke={rub} strokeWidth="1.5" /></g>
      </g>
      <path d={PLOCA} fill={`url(#${id}p)`} />
      <path d={PLOCA} fill={`url(#${id}z)`} />
      <path d={PLOCA} fill="none" stroke={svijetla} strokeOpacity=".55" strokeWidth="1" />
      <Kamen rang={rang} gradijent={`url(#${id}k)`} sjena={sjena} />
      <path d="M33 30 60 19l27 11v18q-27-8-54 4z" fill={`url(#${id}g)`} opacity=".5" />

      {stupanj !== undefined && size >= 28 && [0, 1, 2].map((k) => (
        <polygon key={k} points={`${50 + k * 10},84 ${53.5 + k * 10},87.5 ${50 + k * 10},91 ${46.5 + k * 10},87.5`}
          fill={k <= stupanj ? '#fff' : 'none'} stroke="#fff" strokeOpacity=".85" strokeWidth="1.2" />
      ))}

      {razina === 6 && (
        <>
          <g filter={detaljno ? `url(#${id}b)` : undefined}>
            <path d="M38 20 34 0l14 10L60-4l12 14 14-10-4 20z" fill={metal} stroke={rub} strokeWidth="1.2" strokeLinejoin="round" />
          </g>
          <circle cx="60" cy="6" r="3.2" fill="#FF3B5C" stroke="#fff" strokeWidth=".8" />
          <circle cx="45" cy="11" r="2.2" fill="#38E1F0" />
          <circle cx="75" cy="11" r="2.2" fill="#38E1F0" />
        </>
      )}

      {animirano && (
        <g clipPath={`url(#${id}c)`}>
          <rect className="rang-odsjaj" x="-10" y="-10" width="28" height="130" fill={`url(#${id}s)`} />
        </g>
      )}
      {animirano && razina >= 3 && (
        <g fill="#fff">
          {[[104, 8, 0], [8, 80, 0.9], [110, 84, 1.7], ...(razina >= 5 ? [[14, 6, 2.3], [60, 118, 1.2]] : [])].map(([x, y, d], i) => (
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
