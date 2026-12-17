import { useId } from 'react';

/** A crest's metal: highlight, body, shadow, the glow around it and the dark of the recess. */
export interface Metal { svijetla: string; srednja: string; tamna: string; sjaj: string; dubina: string }

/** What a crest has: its outline and what grows around it. Ranks and leagues each have their own set. */
export interface OpisGrba {
  /** The shield's outline on a 200 x 200 grid centred on 0. */
  oblik: string;
  /** Blades over the top: how many, long and short length, half-width at the base in degrees. */
  siljci?: [number, number, number, number];
  /** Laurel leaves per side. */
  lovor?: number;
  /** Feathers per wing, and how big the wings are (0 to 3). */
  perja?: number;
  krila?: number;
  kruna?: boolean;
  plamen?: boolean;
  rogovi?: boolean;
  munje?: boolean;
  dragulj?: { svijetla: string; srednja: string; tamna: string };
  /** Crests with less around them are drawn a little bigger to fill the same space. */
  mjerilo: number;
  /** The animal, on a 512 grid. */
  zivotinja: string;
  /** Leagues: a bright face with the animal in black ink. Ranks: a dark recess with the animal in light metal. */
  svijetloLice?: boolean;
}

export const ZLATO: Metal = { svijetla: '#FFF3C4', srednja: '#FFB01E', tamna: '#8A3000', sjaj: '#FF8A2A', dubina: '#260A00' };

export const pol = (r: number, kut: number) => {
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

/** Flame tongues behind the top half. */
const PLAMENOVI = [-176, -156, -136, -116, -100, -80, -64, -44, -24, -4].map((kut, i) => ({ kut, l: i % 2 ? 42 : 58, kasni: (i * 0.17) % 1 }));

const STUPNJEVI = ['I', 'II', 'III'];

/**
 * A crest, all vector: blades, laurels, wings, crown, horns and flames around a bevelled metal shield, with an animal
 * in the middle (game-icons.net, CC BY 3.0). With `detalji` (40 px and up) it gets its glow, light sweep, lightning
 * and the division ribbon; the CSS animates them.
 */
export function Grb({ opis, m, stupanj, detalji }: { opis: OpisGrba; m: Metal; stupanj?: number; detalji: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const u = (ime: string) => `url(#${ime}${id})`;
  const { oblik, siljci, lovor = 0, perja = 0, krila = 0, dragulj } = opis;
  const svijetlo = !!opis.svijetloLice;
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
        <radialGradient id={`d${id}`} cx=".5" cy=".35" r=".75">
          <stop offset="0" stopColor={svijetlo ? '#fff' : m.tamna} />
          <stop offset={svijetlo ? '.45' : '0'} stopColor={svijetlo ? m.svijetla : m.tamna} />
          <stop offset="1" stopColor={svijetlo ? m.srednja : m.dubina} />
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
        {dragulj && (
          <radialGradient id={`g${id}`} cx=".35" cy=".3" r=".8">
            <stop offset="0" stopColor={dragulj.svijetla} />
            <stop offset=".45" stopColor={dragulj.srednja} />
            <stop offset="1" stopColor={dragulj.tamna} />
          </radialGradient>
        )}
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
        <clipPath id={`clip${id}`}><path d={oblik} /></clipPath>
        {detalji && (
          <filter id={`f${id}`} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b" />
            <feFlood floodColor={m.sjaj} />
            <feComposite in2="b" operator="in" />
          </filter>
        )}
        <g id={`obris${id}`}>
          {siljci && <path d={putSiljaka(siljci)} fill={u('k')} stroke={m.dubina} strokeWidth="1.6" strokeLinejoin="round" />}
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
                const kut = -38 + i * (62 / Math.max(1, perja - 1));
                const l = 52 - i * 6 + krila * 4;
                return <path key={i} d={pero(l)} transform={`translate(40 ${-4 + i * 6}) rotate(${kut})`} fill={u('k')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />;
              })}
            </g>
          ))}
          {opis.rogovi && [1, -1].map((strana) => (
            <path key={strana} transform={`scale(${strana} 1)`} d="M40,-52 C62,-70 70,-88 62,-100 C78,-86 80,-62 56,-40 Z" fill={u('s')} stroke={m.dubina} strokeWidth="1.5" strokeLinejoin="round" />
          ))}
          <path d={oblik} fill={u('k')} stroke={m.dubina} strokeWidth="3" strokeLinejoin="round" />
          {opis.kruna && (
            <path d="M-30,-58 L-36,-84 L-18,-71 L-8,-94 L0,-76 L8,-94 L18,-71 L36,-84 L30,-58 Z" fill={u('c')} stroke={ZLATO.dubina} strokeWidth="2" strokeLinejoin="round" />
          )}
        </g>
      </defs>
      <g transform={`scale(${opis.mjerilo})`}>
        {detalji && <use href={`#obris${id}`} filter={u('f')} className="ri-zar" />}
        {opis.plamen && PLAMENOVI.map(({ kut, l, kasni }, i) => (
          <g key={i} transform={`rotate(${kut + 90}) translate(0 -46)`}>
            <path className="ri-plamen" d={`M-9,0 C-10,-${l * 0.45} -3,-${l * 0.7} 0,-${l} C3,-${l * 0.7} 10,-${l * 0.45} 9,0 Z`} fill={u('p')} style={{ animationDelay: `${kasni}s` }} />
          </g>
        ))}
        {opis.munje && detalji && [1, -1].map((strana) => (
          <polyline key={strana} className="ri-munja" points="0,-6 8,-16 4,-18 14,-30 9,-31 20,-46" transform={`scale(${strana} 1) translate(52 -14)`}
            fill="none" stroke={m.svijetla} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" style={{ animationDelay: strana > 0 ? '0s' : '.9s' }} />
        ))}
        <use href={`#obris${id}`} />
        {/* The bevel: a bright edge on the top of the rim, a groove, and the recess the animal sits in. */}
        <path d={oblik} fill="none" stroke={u('r')} strokeWidth="2.2" transform="scale(.95)" />
        <path d={oblik} fill="none" stroke={m.dubina} strokeOpacity=".5" strokeWidth="1.5" transform="translate(0 1.5) scale(.88)" />
        <path d={oblik} fill={u('d')} stroke={m.tamna} strokeWidth="2" transform="translate(0 3) scale(.8)" />
        <path d={oblik} fill="none" stroke={svijetlo ? '#fff' : m.svijetla} strokeOpacity={svijetlo ? 0.7 : 0.5} strokeWidth="1.2" transform="translate(0 3) scale(.76)" />
        <g transform="translate(-42 -46) scale(.164)">
          {svijetlo ? (
            <>
              <path d={opis.zivotinja} fill="#fff" fillOpacity=".5" transform="translate(0 14)" />
              <path d={opis.zivotinja} fill="#120E0A" />
            </>
          ) : (
            <>
              <path d={opis.zivotinja} fill="#000" fillOpacity=".6" transform="translate(16 20)" />
              <path d={opis.zivotinja} fill={u('z')} />
            </>
          )}
        </g>
        {dragulj && (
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
