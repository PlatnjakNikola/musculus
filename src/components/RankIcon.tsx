import { useState, type CSSProperties, type MouseEvent } from 'react';
import { SIMBOLI_RANGOVA } from '../data/zivotinje';
import type { Rang } from '../lib/rang';
import { Grb, type Metal, type OpisGrba } from './Grb';

/**
 * Each rank's metal: highlight, body, shadow, the glow around it and the dark of the recess. Seven hues that stay apart
 * even small on the muscle map: bronze, silver, gold, icy platinum, diamond blue, violet, and red with gold for Titan.
 */
const METALI: Record<Rang, Metal> = {
  bronze: { svijetla: '#FFDDB8', srednja: '#D47F3E', tamna: '#6A3212', sjaj: '#FF8A3D', dubina: '#241006' },
  silver: { svijetla: '#FFFFFF', srednja: '#B3BFD2', tamna: '#465166', sjaj: '#DCE8FF', dubina: '#11151D' },
  gold: { svijetla: '#FFF7C9', srednja: '#F2B51B', tamna: '#7A4800', sjaj: '#FFC53D', dubina: '#241600' },
  platinum: { svijetla: '#EAFDFF', srednja: '#5ED1E8', tamna: '#0C5468', sjaj: '#3CCBFF', dubina: '#031C25' },
  diamond: { svijetla: '#E3ECFF', srednja: '#4C7BFF', tamna: '#13298A', sjaj: '#3C7BFF', dubina: '#050C30' },
  master: { svijetla: '#F4E0FF', srednja: '#A55CFF', tamna: '#3A0D78', sjaj: '#B04BFF', dubina: '#12032A' },
  mythic: { svijetla: '#FFE9A8', srednja: '#E8322A', tamna: '#5C0905', sjaj: '#FF4A2A', dubina: '#160101' }
};
const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'mythic'];

/** The colour each rank glows in. */
export const SJAJ_RANGA = Object.fromEntries(RED.map((r) => [r, METALI[r].sjaj])) as Record<Rang, string>;

/** The shield of each rank, on a 200 x 200 grid centred on 0. Each rank has its own outline, more pointed up the ranks. */
const STITOVI = [
  'M-48,-56 H48 V-8 C48,30 27,54 0,70 C-27,54 -48,30 -48,-8 Z',
  'M-48,-50 L-18,-56 L0,-68 L18,-56 L48,-50 V-6 C48,31 27,55 0,71 C-27,55 -48,31 -48,-6 Z',
  'M-56,-64 L-34,-52 L0,-60 L34,-52 L56,-64 L50,-30 V-4 C50,33 27,57 0,72 C-27,57 -50,33 -50,-4 V-30 Z',
  'M0,-68 L38,-54 L58,-60 L48,-30 L52,0 C48,35 25,59 0,74 C-25,59 -48,35 -52,0 L-48,-30 L-58,-60 L-38,-54 Z',
  'M0,-70 L30,-58 L54,-42 L50,4 L28,46 L0,76 L-28,46 L-50,4 L-54,-42 L-30,-58 Z',
  'M0,-58 L14,-70 L26,-54 L48,-70 L45,-42 L62,-34 L49,-16 L55,4 C49,37 26,61 0,82 C-26,61 -49,37 -55,4 L-49,-16 L-62,-34 L-45,-42 L-48,-70 L-26,-54 L-14,-70 Z',
  'M0,-66 L20,-58 L42,-64 L56,-54 L48,-32 L54,-6 C50,33 27,59 0,78 C-27,59 -50,33 -54,-6 L-48,-32 L-56,-54 L-42,-64 L-20,-58 Z'
];

/** Blades over the shield: how many, how long (two lengths, alternating) and how wide at the base. */
const SILJCI: [number, number, number, number][] = [
  [0, 0, 0, 0], [5, 86, 74, 13], [7, 92, 78, 12], [9, 96, 82, 10], [11, 98, 84, 9], [13, 100, 88, 8], [15, 102, 90, 7]
];
/** Lower ranks have less around the shield, so they are drawn a little bigger to fill the same space. */
const MJERILO = [1.24, 1.12, 1.06, 1.0, 0.96, 0.9, 0.86];

/**
 * What each rank carries. In the middle a symbol: a kettlebell for Beginner, a flexed arm for Rookie, an overhead lift
 * for Athlete, a Spartan helmet for Elite, a laurel trophy for Veteran, claw marks for Beast and a figure of force for
 * Titan. Around it the crest grows with every rank, so the difference shows at a glance:
 * - Beginner: a plain bronze shield.
 * - Rookie: blades and a laurel, a spark of lightning.
 * - Athlete: more blades, a full laurel, a gem.
 * - Elite: crystal shards, small wings, a ring of light and a face that glows from inside.
 * - Veteran: more crystal, wings, rays behind.
 * - Beast: demonic: horns, bat wings, violet flames, two rings.
 * - Titan: everything at full: huge gold wings in two rows, a gold crown in a wall of fire, three rings and a crown of rays.
 */
function opisRanga(t: number): OpisGrba {
  const OPISI: Omit<OpisGrba, 'oblik' | 'mjerilo' | 'zivotinja'>[] = [
    {},
    { siljci: SILJCI[1], lovor: 3, munje: true },
    { siljci: SILJCI[2], lovor: 4, dragulj: METALI.gold },
    { siljci: SILJCI[3], kristali: 5, perja: 3, krila: 0, munje: true, aureola: 1, jezgra: true, dragulj: METALI.platinum },
    { siljci: SILJCI[4], kristali: 7, perja: 4, krila: 1, munje: true, aureola: 1, zrake: 12, jezgra: true, dragulj: METALI.diamond },
    { siljci: SILJCI[5], perja: 5, krila: 2, sismis: true, rogovi: true, plamen: true, aureola: 2, zrake: 16, jezgra: true, dragulj: METALI.master },
    { siljci: SILJCI[6], perja: 6, krila: 3, zlatnaKrila: true, kruna: true, plamen: 'jak', aureola: 3, zrake: 24, jezgra: true, dragulj: { svijetla: '#FFF6B0', srednja: '#FFB020', tamna: '#A01800' } }
  ];
  return { ...OPISI[t], oblik: STITOVI[t], mjerilo: MJERILO[t], zivotinja: SIMBOLI_RANGOVA[t] };
}

/** Under 40 px the same shield, metal and symbol, without the blades and wings: they only blur the shape at that size. */
const mali = (t: number): OpisGrba => ({ oblik: STITOVI[t], mjerilo: 1.24, zivotinja: SIMBOLI_RANGOVA[t], sitan: true });

/** The emblem on its own, as an SVG (the share card draws it to a canvas). */
export function RankSvg({ rang, stupanj, detalji }: { rang: Rang; stupanj?: number; detalji: boolean }) {
  const t = RED.indexOf(rang);
  return <Grb opis={detalji ? opisRanga(t) : mali(t)} m={METALI[rang]} stupanj={stupanj} detalji={detalji} />;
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
 * embers rise and sparks flash (more up the ranks), Titan burns, and big ones sway in 3D.
 * Smaller ones are the plain shield with its symbol.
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
  master: 'var(--master)',
  mythic: 'var(--mythic)'
};

export const ISPUNA_RANGA: Record<Rang, string> = {
  bronze: 'var(--bronze)',
  silver: 'var(--silver-fill)',
  gold: 'var(--gold-fill)',
  platinum: 'var(--platinum-fill)',
  diamond: 'var(--diamond)',
  master: 'var(--master)',
  mythic: 'var(--mythic)'
};
