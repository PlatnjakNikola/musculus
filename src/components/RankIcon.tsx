import { useState, type CSSProperties, type MouseEvent } from 'react';
import { ZVIJERI_RANGOVA } from '../data/zivotinje';
import type { Rang } from '../lib/rang';
import { Grb, type Metal, type OpisGrba } from './Grb';

/** Each rank's metal: highlight, body, shadow, the glow around it and the dark of the recess. */
const METALI: Record<Rang, Metal> = {
  bronze: { svijetla: '#FFDDB8', srednja: '#D47F3E', tamna: '#6A3212', sjaj: '#FF8A3D', dubina: '#241006' },
  silver: { svijetla: '#FFFFFF', srednja: '#B3BFD2', tamna: '#465166', sjaj: '#DCE8FF', dubina: '#11151D' },
  gold: { svijetla: '#FFF7C9', srednja: '#F2B51B', tamna: '#7A4800', sjaj: '#FFC53D', dubina: '#241600' },
  platinum: { svijetla: '#EAFDFF', srednja: '#5ED1E8', tamna: '#0C5468', sjaj: '#3CCBFF', dubina: '#031C25' },
  diamond: { svijetla: '#E3ECFF', srednja: '#4C7BFF', tamna: '#13298A', sjaj: '#3C7BFF', dubina: '#050C30' },
  emerald: { svijetla: '#DCFFE9', srednja: '#26C966', tamna: '#064F29', sjaj: '#22E06B', dubina: '#02180C' },
  master: { svijetla: '#F4E0FF', srednja: '#A55CFF', tamna: '#3A0D78', sjaj: '#B04BFF', dubina: '#12032A' },
  legend: { svijetla: '#FFF3C4', srednja: '#FFB01E', tamna: '#8A3000', sjaj: '#FF8A2A', dubina: '#260A00' },
  mythic: { svijetla: '#FFD6C4', srednja: '#FF4824', tamna: '#5C0905', sjaj: '#FF3B2A', dubina: '#160101' }
};
const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'emerald', 'master', 'legend', 'mythic'];
export const ZVIJERI_RANGA = ['Rat', 'Cobra', 'Lynx', 'Wolf', 'Eagle', 'Bear', 'Gorilla', 'Lion', 'Dragon'];

/** The colour each rank glows in. */
export const SJAJ_RANGA = Object.fromEntries(RED.map((r) => [r, METALI[r].sjaj])) as Record<Rang, string>;

/** The shield of each rank, on a 200 x 200 grid centred on 0. Each rank has its own outline, more pointed up the ranks. */
const STITOVI = [
  'M-48,-56 H48 V-8 C48,30 27,54 0,70 C-27,54 -48,30 -48,-8 Z',
  'M-48,-50 L-18,-56 L0,-68 L18,-56 L48,-50 V-6 C48,31 27,55 0,71 C-27,55 -48,31 -48,-6 Z',
  'M-56,-64 L-34,-52 L0,-60 L34,-52 L56,-64 L50,-30 V-4 C50,33 27,57 0,72 C-27,57 -50,33 -50,-4 V-30 Z',
  'M0,-68 L38,-54 L58,-60 L48,-30 L52,0 C48,35 25,59 0,74 C-25,59 -48,35 -52,0 L-48,-30 L-58,-60 L-38,-54 Z',
  'M0,-70 L30,-58 L54,-42 L50,4 L28,46 L0,76 L-28,46 L-50,4 L-54,-42 L-30,-58 Z',
  'M-54,-58 Q-27,-48 0,-64 Q27,-48 54,-58 L48,-6 C46,33 25,57 0,74 C-25,57 -46,33 -48,-6 Z',
  'M0,-64 L24,-56 L52,-62 L46,-34 L52,-8 C48,32 27,57 0,76 C-27,57 -48,32 -52,-8 L-46,-34 L-52,-62 L-24,-56 Z',
  'M0,-66 L20,-58 L42,-64 L56,-54 L48,-32 L54,-6 C50,33 27,59 0,78 C-27,59 -50,33 -54,-6 L-48,-32 L-56,-54 L-42,-64 L-20,-58 Z',
  'M0,-58 L14,-70 L26,-54 L48,-70 L45,-42 L62,-34 L49,-16 L55,4 C49,37 26,61 0,82 C-26,61 -49,37 -55,4 L-49,-16 L-62,-34 L-45,-42 L-48,-70 L-26,-54 L-14,-70 Z'
];

/** Blades over the shield: how many, how long (two lengths, alternating) and how wide at the base. */
const SILJCI: [number, number, number, number][] = [
  [0, 0, 0, 0], [5, 86, 74, 13], [7, 92, 78, 12], [9, 96, 82, 10], [9, 98, 84, 10], [11, 96, 84, 9], [11, 98, 86, 9], [13, 100, 88, 8], [15, 102, 90, 7]
];
/** Lower ranks have less around the shield, so they are drawn a little bigger to fill the same space. */
const MJERILO = [1.24, 1.12, 1.06, 1.02, 1, 0.98, 0.96, 0.94, 0.92];

/** What grows around each rank's shield: blades from Silver, laurels to Diamond, wings from Emerald, a crown from Master. */
function opisRanga(t: number): OpisGrba {
  return {
    oblik: STITOVI[t],
    siljci: t > 0 ? SILJCI[t] : undefined,
    lovor: t >= 1 && t <= 4 ? 3 + Math.min(2, t - 1) : 0,
    perja: t >= 5 ? [3, 4, 5, 5][t - 5] : 0,
    krila: Math.max(0, t - 5),
    kruna: t >= 6,
    plamen: t >= 7,
    rogovi: t === 8,
    munje: t === 1 || t === 3 || t === 4,
    dragulj: t < 3 ? undefined : t === 7 ? { svijetla: '#FFD0C8', srednja: '#FF2A2A', tamna: '#6A0000' } : t === 8 ? { svijetla: '#FFF6B0', srednja: '#FFB020', tamna: '#A01800' } : METALI[RED[t]],
    mjerilo: MJERILO[t],
    zivotinja: ZVIJERI_RANGOVA[t]
  };
}

/** The emblem on its own, as an SVG (the share card draws it to a canvas). */
export function RankSvg({ rang, stupanj, detalji }: { rang: Rang; stupanj?: number; detalji: boolean }) {
  return <Grb opis={opisRanga(RED.indexOf(rang))} m={METALI[rang]} stupanj={stupanj} detalji={detalji} />;
}

/** Where the rising embers start, as % of the emblem. */
export const CESTICE: [number, number][] = [[22, 70], [74, 64], [42, 84], [84, 46], [14, 48], [58, 76], [30, 58], [66, 88], [50, 62], [80, 80], [24, 82]];

/** Embers and sparks over an emblem: more of them for higher tiers. */
export function Iskre({ razina }: { razina: number }) {
  return (
    <>
      {Array.from({ length: Math.min(CESTICE.length, 2 + razina) }, (_, i) => (
        <span key={i} className="ri-cestica" style={{ left: `${CESTICE[i][0]}%`, top: `${CESTICE[i][1]}%`, animationDelay: `${((i * 0.41) % 3).toFixed(2)}s`, animationDuration: `${(2.6 + (i % 3) * 0.5).toFixed(1)}s` }} />
      ))}
      {[[14, 22, 0], [80, 28, 1.1], [74, 70, 2]].slice(0, 1 + Math.floor(razina / 3)).map(([x, y, d], i) => (
        <span key={`i${i}`} className="ri-iskra" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
      ))}
    </>
  );
}

/**
 * A rank emblem. From 40 px up it is alive: a glow that follows its outline breathes, light sweeps across the shield,
 * embers rise and sparks flash (more up the ranks), Legend and Mythic burn, and big ones sway in 3D.
 * `klik`: 'vrti' spins it when tapped; a function makes it a button for something else.
 */
export function RankIcon({ rang, size = 48, stupanj, ziv, klik, odabran }: {
  rang: Rang; size?: number; stupanj?: number; ziv?: boolean; klik?: 'vrti' | (() => void); odabran?: boolean;
}) {
  const t = RED.indexOf(rang);
  const animirano = ziv ?? size >= 40;
  const veliko = animirano && size >= 90;
  const [vrti, setVrti] = useState(false);
  const naKlik = !klik ? undefined : (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (klik === 'vrti') setVrti(true);
    else klik();
  };
  return (
    <span aria-hidden="true" className={`rang-ikona${animirano ? ' ziv' : ''}${veliko ? ' velika' : ''}${vrti ? ' vrti' : ''}${naKlik ? ' klik' : ''}${odabran ? ' odabran' : ''}`}
      style={{ width: size, height: size, '--sjaj': METALI[rang].sjaj, '--vel': `${size}px` } as CSSProperties}
      onClick={naKlik} onAnimationEnd={(e) => { if (e.animationName === 'riVrti') setVrti(false); }}>
      <RankSvg rang={rang} stupanj={size >= 40 ? stupanj : undefined} detalji={size >= 40} />
      {animirano && <Iskre razina={t} />}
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
