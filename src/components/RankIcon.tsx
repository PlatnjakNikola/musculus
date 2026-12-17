import type { CSSProperties } from 'react';
import type { Rang } from '../lib/rang';

/** The colour each rank's emblem glows in. */
export const SJAJ_RANGA: Record<Rang, string> = {
  bronze: '#FF8A3D',
  silver: '#DCE8FF',
  gold: '#FFC53D',
  platinum: '#3CCBFF',
  diamond: '#3C7BFF',
  emerald: '#22E06B',
  master: '#B04BFF',
  legend: '#FF8A2A',
  mythic: '#FF3B2A'
};

const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'emerald', 'master', 'legend', 'mythic'];
const STUPNJEVI = ['I', 'II', 'III'];

/** Where the rising particles start, as % of the emblem. */
const CESTICE: [number, number][] = [[18, 70], [74, 64], [42, 84], [86, 46], [10, 48], [58, 74], [30, 58], [66, 88], [50, 62], [80, 80], [24, 80]];

/** The emblem's image: the painted crest of each rank, from mouse to dragon. */
export const slikaRanga = (rang: Rang) => `/rangovi/${rang}.webp`;

/**
 * A rank emblem: the rank's painted crest (mouse, cobra, lynx, wolf, eagle, bear, gorilla, lion, dragon). From 40 px up
 * it comes alive: a glow breathes behind it, light sweeps across, particles rise and sparks flash, more of them up the
 * ranks, and from Platinum a ring of energy turns at its base. The division (I, II, III) shows as a small tag.
 */
export function RankIcon({ rang, size = 48, stupanj, ziv }: { rang: Rang; size?: number; stupanj?: number; ziv?: boolean }) {
  const razina = RED.indexOf(rang);
  const animirano = ziv ?? size >= 40;
  const cestica = animirano ? Math.min(CESTICE.length, 2 + razina) : 0;
  return (
    <span aria-hidden="true" className={`rang-ikona${animirano ? ' ziv' : ''}`}
      style={{ width: size, height: size, '--sjaj': SJAJ_RANGA[rang], '--vel': `${size}px` } as CSSProperties}>
      {animirano && <span className="ri-aura" />}
      {animirano && razina >= 3 && <span className="ri-prsten" />}
      <img src={slikaRanga(rang)} alt="" width={size} height={size} decoding="async" draggable={false} />
      {animirano && <span className="ri-odsjaj" />}
      {Array.from({ length: cestica }, (_, i) => (
        <span key={i} className="ri-cestica" style={{ left: `${CESTICE[i][0]}%`, top: `${CESTICE[i][1]}%`, animationDelay: `${((i * 0.41) % 3).toFixed(2)}s`, animationDuration: `${(2.6 + (i % 3) * 0.5).toFixed(1)}s` }} />
      ))}
      {animirano && [[12, 18, 0], [80, 26, 1.1], [76, 74, 2]].slice(0, 1 + Math.floor(razina / 3)).map(([x, y, d], i) => (
        <span key={`i${i}`} className="ri-iskra" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
      ))}
      {stupanj !== undefined && size >= 40 && <span className="ri-stupanj">{STUPNJEVI[stupanj]}</span>}
    </span>
  );
}

export const BOJA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver)',
  gold: 'var(--gold)',
  platinum: 'var(--platinum)',
  diamond: 'var(--diamond)',
  emerald: 'var(--emerald)',
  master: 'var(--master)',
  legend: 'var(--legend)',
  mythic: 'var(--mythic)'
};

export const ISPUNA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver-fill)',
  gold: 'var(--gold-fill)',
  platinum: 'var(--platinum-fill)',
  diamond: 'var(--diamond)',
  emerald: 'var(--emerald)',
  master: 'var(--master)',
  legend: 'var(--legend)',
  mythic: 'var(--mythic)'
};
