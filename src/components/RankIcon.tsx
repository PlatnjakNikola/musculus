import { useEffect, useId, useState, type CSSProperties, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { ZVIJERI_RANGOVA } from '../data/zivotinje';
import { RANG_NAZIVI, type Rang } from '../lib/rang';

interface Metal { svijetla: string; srednja: string; tamna: string; sjaj: string; dubina: string }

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
const ZLATO: Metal = METALI.legend;
const RED: Rang[] = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'emerald', 'master', 'legend', 'mythic'];
const STUPNJEVI = ['I', 'II', 'III'];
const ZVIJERI = ['Rat', 'Cobra', 'Lynx', 'Wolf', 'Eagle', 'Bear', 'Gorilla', 'Lion', 'Dragon'];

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

/** Spikes behind the shield: how many, how long (two lengths, alternating) and how wide at the base. */
const SILJCI: [number, number, number, number][] = [
  [0, 0, 0, 0], [5, 86, 74, 13], [7, 92, 78, 12], [9, 96, 82, 10], [9, 98, 84, 10], [11, 96, 84, 9], [11, 98, 86, 9], [13, 100, 88, 8], [15, 102, 90, 7]
];
/** Lower ranks have less around the shield, so they are drawn a little bigger to fill the same space. */
const MJERILO = [1.24, 1.12, 1.06, 1.02, 1, 0.98, 0.96, 0.94, 0.92];

const pol = (r: number, kut: number) => {
  const a = (kut * Math.PI) / 180;
  return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
};

/** A fan of blades over the top of the shield, the middle one longest. */
function putSiljaka([n, dugi, kratki, sirina]: [number, number, number, number]): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const kut = -90 + (i - (n - 1) / 2) * (200 / (n - 1));
    const r = (i % 2 ? kratki : dugi) - Math.abs(kut + 90) * 0.12;
    d += `M${pol(36, kut - sirina)} L${pol(r, kut)} L${pol(36, kut + sirina)} Z `;
  }
  return d;
}

/** A laurel branch on the right, curving up from the bottom of the shield. */
function lovorGrana(n: number): { d: string; listovi: { x: number; y: number; kut: number }[] } {
  const listovi = Array.from({ length: n }, (_, i) => {
    const kut = 84 - i * (86 / n);
    const [x, y] = pol(66, kut).split(',').map(Number);
    return { x, y: y + 8, kut: kut - 70 };
  });
  const [x0, y0] = pol(66, 92).split(',').map(Number);
  const [x1, y1] = pol(66, 84 - (n - 0.5) * (86 / n)).split(',').map(Number);
  return { d: `M${x0},${y0 + 8} A66,66 0 0 0 ${x1},${y1 + 8}`, listovi };
}
const LIST = 'M0,0 C6,-7 17,-8 24,0 C17,8 6,7 0,0 Z';

/** One feather of a wing, pointing right from its root. */
const pero = (l: number) => `M0,-5 C${l * 0.35},-13 ${l * 0.75},-11 ${l},0 C${l * 0.7},5 ${l * 0.35},8 0,6 Z`;

/** Flame tongues behind the top half (Legend and Mythic). */
const PLAMENOVI = [-176, -156, -136, -116, -100, -80, -64, -44, -24, -4].map((kut, i) => ({ kut, l: i % 2 ? 42 : 58, kasni: (i * 0.17) % 1 }));

interface SvgProps { rang: Rang; stupanj?: number; detalji: boolean }

/**
 * The emblem itself, all vector: spikes, wings and crown grow up the ranks around a bevelled metal shield, with the
 * rank's animal in the recess (game-icons.net, CC BY 3.0). Usable on its own (the share card draws it to a canvas).
 */
export function RankSvg({ rang, stupanj, detalji }: SvgProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const t = RED.indexOf(rang);
  const m = METALI[rang];
  const u = (ime: string) => `url(#${ime}${id})`;
  const stit = STITOVI[t];
  const perja = t >= 5 ? [3, 4, 5, 5][t - 5] : 0;
  const lovor = t >= 1 && t <= 4 ? 3 + Math.min(2, t - 1) : 0;
  const zivotinja = ZVIJERI_RANGOVA[t];
  const dragulj = t === 7 ? { svijetla: '#FFD0C8', srednja: '#FF2A2A', tamna: '#6A0000' } : t === 8 ? { svijetla: '#FFF6B0', srednja: '#FFB020', tamna: '#A01800' } : m;
  return (
    <svg viewBox="-100 -100 200 200" width="100%" height="100%" className="rang-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`k${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.svijetla} />
          <stop offset=".28" stopColor={m.srednja} />
          <stop offset=".5" stopColor={m.tamna} />
          <stop offset=".72" stopColor={m.srednja} />
          <stop offset="1" stopColor={m.tamna} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.srednja} />
          <stop offset="1" stopColor={m.tamna} />
        </linearGradient>
        <linearGradient id={`r${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".95" />
          <stop offset=".55" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`d${id}`} cx=".5" cy=".4" r=".7">
          <stop offset="0" stopColor={m.tamna} />
          <stop offset="1" stopColor={m.dubina} />
        </radialGradient>
        <linearGradient id={`z${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor={m.svijetla} />
          <stop offset="1" stopColor={m.srednja} />
        </linearGradient>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ZLATO.svijetla} />
          <stop offset=".45" stopColor={ZLATO.srednja} />
          <stop offset="1" stopColor={ZLATO.tamna} />
        </linearGradient>
        <radialGradient id={`g${id}`} cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor={dragulj.svijetla} />
          <stop offset=".45" stopColor={dragulj.srednja} />
          <stop offset="1" stopColor={dragulj.tamna} />
        </radialGradient>
        <linearGradient id={`p${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={m.sjaj} />
          <stop offset=".55" stopColor="#FFD84A" />
          <stop offset="1" stopColor="#FFF4C0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`o${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={`clip${id}`}><path d={stit} /></clipPath>
        {detalji && (
          <filter id={`f${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b" />
            <feFlood floodColor={m.sjaj} />
            <feComposite in2="b" operator="in" />
          </filter>
        )}
        <g id={`obris${id}`}>
          {t > 0 && <path d={putSiljaka(SILJCI[t])} fill={u('k')} stroke={m.dubina} strokeWidth="1.6" strokeLinejoin="round" />}
          {lovor > 0 && [1, -1].map((strana) => {
            const g = lovorGrana(lovor);
            return (
              <g key={strana} transform={`scale(${strana} 1)`}>
                <path d={g.d} fill="none" stroke={m.tamna} strokeWidth="2.5" strokeLinecap="round" />
                {g.listovi.map((l, i) => (
                  <g key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.kut - 50})`}>
                    <path d={LIST} fill={u('k')} stroke={m.dubina} strokeWidth="1.1" />
                    <path d={LIST} fill={u('k')} stroke={m.dubina} strokeWidth="1.1" transform="rotate(-80) scale(.85)" />
                  </g>
                ))}
              </g>
            );
          })}
          {perja > 0 && [1, -1].map((strana) => (
            <g key={strana} transform={`scale(${strana} 1)`}>
              {Array.from({ length: perja }, (_, i) => {
                const kut = -38 + i * (62 / (perja - 1));
                const l = 52 - i * 6 + (t - 5) * 4;
                return <path key={i} d={pero(l)} transform={`translate(40 ${-4 + i * 6}) rotate(${kut})`} fill={u('k')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />;
              })}
            </g>
          ))}
          <path d={stit} fill={u('k')} stroke={m.dubina} strokeWidth="3" strokeLinejoin="round" />
          {t === 8 && [1, -1].map((strana) => (
            <path key={strana} transform={`scale(${strana} 1)`} d="M40,-52 C62,-70 70,-88 62,-100 C78,-86 80,-62 56,-40 Z" fill={u('s')} stroke={m.dubina} strokeWidth="1.5" strokeLinejoin="round" />
          ))}
          {t >= 6 && (
            <path d="M-30,-58 L-36,-84 L-18,-71 L-8,-94 L0,-76 L8,-94 L18,-71 L36,-84 L30,-58 Z" fill={u('c')} stroke={ZLATO.dubina} strokeWidth="2" strokeLinejoin="round" />
          )}
        </g>
      </defs>
      <g transform={`scale(${MJERILO[t]})`}>
      {detalji && <use href={`#obris${id}`} filter={u('f')} className="ri-zar" />}
      {t >= 7 && PLAMENOVI.map(({ kut, l, kasni }, i) => (
        <g key={i} transform={`rotate(${kut + 90}) translate(0 -46)`}>
          <path className="ri-plamen" d={`M-9,0 C-10,-${l * 0.45} -3,-${l * 0.7} 0,-${l} C3,-${l * 0.7} 10,-${l * 0.45} 9,0 Z`} fill={u('p')} style={{ animationDelay: `${kasni}s` }} />
        </g>
      ))}
      {(t === 1 || t === 3 || t === 4) && detalji && [1, -1].map((strana) => (
        <polyline key={strana} className="ri-munja" points="0,-6 8,-16 4,-18 14,-30 9,-31 20,-46" transform={`scale(${strana} 1) translate(52 -14)`}
          fill="none" stroke={m.svijetla} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" style={{ animationDelay: strana > 0 ? '0s' : '.9s' }} />
      ))}
      <use href={`#obris${id}`} />
      {/* The bevel: a bright edge on the top of the rim, and the dark recess the animal sits in. */}
      <path d={stit} fill="none" stroke={u('r')} strokeWidth="2.2" transform="scale(.95)" />
      <path d={stit} fill="none" stroke={m.dubina} strokeOpacity=".5" strokeWidth="1.5" transform="translate(0 1.5) scale(.88)" />
      <path d={stit} fill={u('d')} stroke={m.tamna} strokeWidth="2" transform="translate(0 3) scale(.8)" />
      <path d={stit} fill="none" stroke={m.svijetla} strokeOpacity=".5" strokeWidth="1.2" transform="translate(0 3) scale(.76)" />
      <g transform="translate(-42 -46) scale(.164)">
        <path d={zivotinja} fill="#000" fillOpacity=".6" transform="translate(16 20)" />
        <path d={zivotinja} fill={u('z')} />
      </g>
      {t >= 3 && (
        <g transform={`translate(0 ${stupanj !== undefined && detalji ? 44 : 52})`}>
          <path d="M0,-10 L9,0 L0,12 L-9,0 Z" fill={u('g')} stroke={dragulj.tamna} strokeWidth="1.2" />
          <path d="M0,-10 L4,-2 L0,0 L-4,-2 Z" fill="#fff" fillOpacity=".75" />
        </g>
      )}
      {detalji && (
        <g clipPath={u('clip')}>
          <rect className="ri-svjetlo" x="-20" y="-110" width="40" height="220" fill={u('o')} transform="translate(-200 0) skewX(-18)" />
        </g>
      )}
      {stupanj !== undefined && detalji && (
        <g transform="translate(0 70)">
          <path d="M-44,-6 L-60,-6 L-53,3 L-60,12 L-40,12 Z M44,-6 L60,-6 L53,3 L60,12 L40,12 Z" fill={m.tamna} stroke={m.dubina} strokeWidth="1.2" />
          <path d="M-42,-10 H42 L47,0 L42,10 H-42 L-47,0 Z" fill={m.dubina} stroke={m.srednja} strokeWidth="2" />
          <text x="0" y="6" textAnchor="middle" fill={m.svijetla} fontSize="17" fontWeight="700" fontFamily="'Space Grotesk', sans-serif" letterSpacing="2">{STUPNJEVI[stupanj]}</text>
        </g>
      )}
      </g>
    </svg>
  );
}

/** Where the rising embers start, as % of the emblem. */
const CESTICE: [number, number][] = [[22, 70], [74, 64], [42, 84], [84, 46], [14, 48], [58, 76], [30, 58], [66, 88], [50, 62], [80, 80], [24, 82]];

/**
 * A rank emblem. From 40 px up it is alive: a glow that follows its outline breathes, light sweeps across the shield,
 * embers rise and sparks flash (more up the ranks), Legend and Mythic burn, and big ones sway in 3D.
 * Tapping one anywhere opens it big (`klik`: 'prikaz', the default); 'vrti' spins it in place instead, a function
 * replaces both, and false leaves it still.
 */
export function RankIcon({ rang, size = 48, stupanj, ziv, klik = 'prikaz', odabran }: {
  rang: Rang; size?: number; stupanj?: number; ziv?: boolean; klik?: 'prikaz' | 'vrti' | false | (() => void); odabran?: boolean;
}) {
  const t = RED.indexOf(rang);
  const animirano = ziv ?? size >= 40;
  const veliko = animirano && size >= 90;
  const [vrti, setVrti] = useState(false);
  const [otvoren, setOtvoren] = useState(false);
  const cestica = animirano ? Math.min(CESTICE.length, 2 + t) : 0;
  const naKlik = klik === false ? undefined : (e: MouseEvent) => {
    // Inside a link or a row, the emblem's tap is its own.
    e.preventDefault();
    e.stopPropagation();
    if (typeof klik === 'function') klik();
    else if (klik === 'vrti') setVrti(true);
    else setOtvoren(true);
  };
  return (
    <>
      <span aria-hidden="true" className={`rang-ikona${animirano ? ' ziv' : ''}${veliko ? ' velika' : ''}${vrti ? ' vrti' : ''}${naKlik ? ' klik' : ''}${odabran ? ' odabran' : ''}`}
        style={{ width: size, height: size, '--sjaj': METALI[rang].sjaj, '--vel': `${size}px` } as CSSProperties}
        onClick={naKlik} onAnimationEnd={(e) => { if (e.animationName === 'riVrti') setVrti(false); }}>
        <RankSvg rang={rang} stupanj={size >= 40 ? stupanj : undefined} detalji={size >= 40} />
        {Array.from({ length: cestica }, (_, i) => (
          <span key={i} className="ri-cestica" style={{ left: `${CESTICE[i][0]}%`, top: `${CESTICE[i][1]}%`, animationDelay: `${((i * 0.41) % 3).toFixed(2)}s`, animationDuration: `${(2.6 + (i % 3) * 0.5).toFixed(1)}s` }} />
        ))}
        {animirano && [[14, 22, 0], [80, 28, 1.1], [74, 70, 2]].slice(0, 1 + Math.floor(t / 3)).map(([x, y, d], i) => (
          <span key={`i${i}`} className="ri-iskra" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
        ))}
      </span>
      {otvoren && <PrikazRanga rang={rang} stupanj={stupanj} onZatvori={() => setOtvoren(false)} />}
    </>
  );
}

/**
 * A rank up close: the emblem spins in big, with its name and its place among the nine. Tap the emblem to spin it,
 * tap another rank below to look at that one, tap anywhere else to close.
 */
function PrikazRanga({ rang, stupanj, onZatvori }: { rang: Rang; stupanj?: number; onZatvori: () => void }) {
  const [prikazan, setPrikazan] = useState(rang);
  const t = RED.indexOf(prikazan);
  useEffect(() => {
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape') onZatvori(); };
    window.addEventListener('keydown', tipka);
    return () => window.removeEventListener('keydown', tipka);
  }, [onZatvori]);
  const svoj = prikazan === rang;
  return createPortal(
    // Events from a portal still bubble through the emblem's parents (a link, a row), so they stop here.
    <div className="prikaz-ranga" role="dialog" aria-modal="true" aria-label={`${RANG_NAZIVI[prikazan]} rank`}
      style={{ '--sjaj': METALI[prikazan].sjaj } as CSSProperties}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); onZatvori(); }}>
      <div className="pr-grb" key={prikazan} onClick={(e) => e.stopPropagation()}>
        <RankIcon rang={prikazan} size={220} stupanj={svoj ? stupanj : undefined} klik="vrti" ziv />
      </div>
      <h2 className="pr-ime">{RANG_NAZIVI[prikazan]}{svoj && stupanj !== undefined ? ` ${STUPNJEVI[stupanj]}` : ''}</h2>
      <span className="pr-opis">{ZVIJERI[t]} · rank {t + 1} of {RED.length}{svoj ? '' : ` · yours is ${RANG_NAZIVI[rang]}`}</span>
      <div className="pr-ljestvica" onClick={(e) => e.stopPropagation()}>
        {RED.map((r) => (
          <RankIcon key={r} rang={r} size={32} klik={() => setPrikazan(r)} odabran={r === prikazan} />
        ))}
      </div>
      <span className="pr-zatvori">Tap the emblem to spin it · tap anywhere to close</span>
    </div>,
    document.body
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
