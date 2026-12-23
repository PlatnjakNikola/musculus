import { useId } from 'react';
import { STUPNJEVI } from '../lib/rang';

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
  /** Feathers per wing, and how big the wings are (0 to 3). From size 2 the wings get a second, darker row behind. */
  perja?: number;
  krila?: number;
  /** Bat wings (membrane on bones) instead of feathers, for the demonic tiers. */
  sismis?: boolean;
  /** Wings in gold whatever the crest's metal. */
  zlatnaKrila?: boolean;
  kruna?: boolean;
  /** Flames behind the top: true for a ring of them, 'jak' for a taller double ring. */
  plamen?: boolean | 'jak';
  rogovi?: boolean;
  munje?: boolean;
  dragulj?: { svijetla: string; srednja: string; tamna: string };
  /** Crystal shards fanning up behind the shield. */
  kristali?: number;
  /** Turning rings of light behind the crest (0 to 3). */
  aureola?: number;
  /** Rays of light behind everything, slowly turning. */
  zrake?: number;
  /** The face glows from inside like a core of energy instead of sitting dark. */
  jezgra?: boolean;
  /** Crests with less around them are drawn a little bigger to fill the same space. */
  mjerilo: number;
  /** The animal or symbol, on a 512 grid. */
  zivotinja: string;
  /** Leagues: a round medallion instead of a shield, with blades all the way round, a beaded rim and three lights for the division. */
  medaljon?: boolean;
  /** Leagues: a bright face with the animal in black ink. Ranks: a dark recess with the symbol in light metal. */
  svijetloLice?: boolean;
}

export const ZLATO: Metal = { svijetla: '#FFF3C4', srednja: '#FFB01E', tamna: '#8A3000', sjaj: '#FF8A2A', dubina: '#260A00' };

export const pol = (r: number, kut: number) => {
  const a = (kut * Math.PI) / 180;
  return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
};

/** A fan of blades over the top of the shield, the middle one longest; each split in a lit and a shaded facet. */
function siljciFan([n, dugi, kratki, sirina]: [number, number, number, number]): { svijetli: string; tamni: string } {
  let svijetli = '';
  let tamni = '';
  for (let i = 0; i < n; i++) {
    const kut = -90 + (i - (n - 1) / 2) * (200 / (n - 1));
    const r = (i % 2 ? kratki : dugi) - Math.abs(kut + 90) * 0.12;
    svijetli += `M${pol(36, kut - sirina)} L${pol(r, kut)} L${pol(30, kut)} Z `;
    tamni += `M${pol(30, kut)} L${pol(r, kut)} L${pol(36, kut + sirina)} Z `;
  }
  return { svijetli, tamni };
}

/** Broad sun rays all round a medallion, their bases side by side on its rim. */
function zrakeUkrug([n, dugi, kratki]: [number, number, number, number]): { svijetli: string; tamni: string } {
  let svijetli = '';
  let tamni = '';
  for (let i = 0; i < n; i++) {
    const kut = -90 + i * (360 / n);
    const r = i % 2 ? kratki : dugi;
    const pola = 180 / n * (i % 2 ? 0.86 : 1.08);
    svijetli += `M${pol(60, kut - pola)} L${pol(r, kut)} L${pol(58, kut)} Z `;
    tamni += `M${pol(58, kut)} L${pol(r, kut)} L${pol(60, kut + pola)} Z `;
  }
  return { svijetli, tamni };
}

/** Crystal shards fanning up behind the shield: long thin prisms, each with a lit and a shaded face. */
function kristaliFan(n: number): { svijetli: string; tamni: string } {
  let svijetli = '';
  let tamni = '';
  for (let i = 0; i < n; i++) {
    const kut = -90 + (i - (n - 1) / 2) * (124 / Math.max(1, n - 1));
    const r = 106 - Math.abs(kut + 90) * 0.32 - (i % 2) * 16;
    const sirina = 8;
    svijetli += `M${pol(40, kut - sirina)} L${pol(r - 14, kut - sirina * 0.6)} L${pol(r, kut)} L${pol(44, kut)} Z `;
    tamni += `M${pol(44, kut)} L${pol(r, kut)} L${pol(r - 14, kut + sirina * 0.6)} L${pol(40, kut + sirina)} Z `;
  }
  return { svijetli, tamni };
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

/** One feather of a wing, pointing right from its root: a long blade with a hooked tip. */
const pero = (l: number) => {
  const w = Math.max(4.5, l * 0.085);
  return `M0,${-w} C${l * 0.3},${-w * 2.1} ${l * 0.72},${-w * 2.2} ${l},${-w * 0.5} C${l * 0.86},${w * 0.6} ${l * 0.55},${w * 1.25} ${l * 0.25},${w * 1.1} C${l * 0.1},${w} 0,${w} 0,${w} Z`;
};

/** A spread wing of feathers, right side, root at 0,0: long flight feathers sweeping up, shorter ones out and down. */
function perjeKrila(perja: number, krila: number, zadnji: boolean) {
  const osnova = (58 + krila * 7) * (zadnji ? 1.1 : 1);
  return Array.from({ length: perja }, (_, i) => {
    const t = perja > 1 ? i / (perja - 1) : 0;
    return { kut: -70 + t * 85 - (zadnji ? 9 : 0), l: osnova * (1 - t * 0.45), x: 4 - t * 4, y: -6 + t * 14 };
  });
}

/** A bat wing, right side, root at 0,0: the membrane between the finger bones, scalloped at the edge. */
const MEMBRANA = 'M0,0 L22,-50 L62,-70 Q48,-50 66,-34 Q50,-26 54,-4 Q40,-6 32,16 Q16,6 0,14 Z';
const KOSTI = 'M0,0 L22,-50 L62,-70 M22,-50 L66,-34 M22,-50 L54,-4 M22,-50 L32,16';

/** A flame tongue standing on 0,0, curling at the tip. */
const plamenD = (l: number, w: number) => `M${-w},0 C${-w * 1.3},${-l * 0.4} ${-w * 0.2},${-l * 0.55} ${w * 0.1},${-l} C${w * 0.5},${-l * 0.7} ${w * 1.4},${-l * 0.45} ${w},0 Z`;
/** Where the flames rise from behind the top of the shield: tallest in the middle, leaning out. */
const PLAMENOVI = [-64, -52, -40, -28, -16, -5, 5, 16, 28, 40, 52, 64].map((x, i) => ({ x, visina: (1 - (Math.abs(x) / 64) * 0.25) * (i % 2 ? 0.78 : 1), kasni: ((i * 0.37) % 1).toFixed(2) }));

/**
 * A crest, all vector. Behind it, by tier: rays of light, turning rings, flames, crystal shards, blades, laurels and
 * wings; in front a bevelled chrome shield with the animal or symbol in its face (game-icons.net, CC BY 3.0), a crown,
 * horns and a cut gem. With `detalji` (40 px and up) it gets its glow, light sweep, lightning, the glowing core and the
 * division ribbon; the CSS animates them.
 */
export function Grb({ opis, m, stupanj, svjetla, detalji }: { opis: OpisGrba; m: Metal; stupanj?: number; svjetla?: number; detalji: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const u = (ime: string) => `url(#${ime}${id})`;
  const { oblik, siljci, lovor = 0, perja = 0, krila = 0, dragulj, kristali = 0, aureola = 0, zrake = 0, sismis } = opis;
  const mk = opis.zlatnaKrila ? ZLATO : m;
  const svijetlo = !!opis.svijetloLice;
  const jezgra = !!opis.jezgra && detalji;
  const jakPlamen = opis.plamen === 'jak';
  const fan = siljci ? (opis.medaljon ? zrakeUkrug : siljciFan)(siljci) : null;
  const kristal = kristali ? kristaliFan(kristali) : null;
  return (
    <svg viewBox="-100 -100 200 200" width="100%" height="100%" className="rang-svg" aria-hidden="true">
      <defs>
        {/* Chrome: two bright bands across the metal, not one soft fade. */}
        <linearGradient id={`k${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.svijetla} />
          <stop offset=".2" stopColor={m.srednja} />
          <stop offset=".44" stopColor={m.tamna} />
          <stop offset=".56" stopColor={m.srednja} />
          <stop offset=".66" stopColor={m.svijetla} />
          <stop offset=".8" stopColor={m.srednja} />
          <stop offset="1" stopColor={m.tamna} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.srednja} />
          <stop offset="1" stopColor={m.tamna} />
        </linearGradient>
        <linearGradient id={`sv${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.svijetla} />
          <stop offset="1" stopColor={m.srednja} />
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
        <radialGradient id={`j${id}`} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor={m.sjaj} stopOpacity=".95" />
          <stop offset=".45" stopColor={m.sjaj} stopOpacity=".5" />
          <stop offset="1" stopColor={m.sjaj} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`z${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset=".35" stopColor={m.svijetla} />
          <stop offset="1" stopColor={jezgra ? m.svijetla : m.srednja} />
        </linearGradient>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ZLATO.svijetla} />
          <stop offset=".3" stopColor={ZLATO.srednja} />
          <stop offset=".55" stopColor="#FFF0B0" />
          <stop offset=".75" stopColor={ZLATO.srednja} />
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
          <stop offset="0" stopColor={jakPlamen ? '#C01400' : m.sjaj} />
          <stop offset=".45" stopColor={jakPlamen ? '#FF5A10' : m.svijetla} />
          <stop offset=".8" stopColor={jakPlamen ? '#FFC840' : '#fff'} stopOpacity=".6" />
          <stop offset="1" stopColor="#FFE890" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`pj${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#FFF6C8" />
          <stop offset=".6" stopColor="#FFD84A" />
          <stop offset="1" stopColor="#FFD84A" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`kk${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mk.svijetla} />
          <stop offset=".22" stopColor={mk.srednja} />
          <stop offset=".6" stopColor={mk.srednja} />
          <stop offset="1" stopColor={mk.tamna} />
        </linearGradient>
        <linearGradient id={`ks${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={mk.tamna} />
          <stop offset="1" stopColor={mk.dubina} />
        </linearGradient>
        <linearGradient id={`mb${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.srednja} />
          <stop offset=".5" stopColor={m.tamna} />
          <stop offset="1" stopColor={m.dubina} />
        </linearGradient>
        <linearGradient id={`kr${id}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={m.srednja} />
          <stop offset=".6" stopColor={m.svijetla} />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <radialGradient id={`zr${id}`} cx=".5" cy=".5" r=".5">
          <stop offset=".2" stopColor={m.sjaj} stopOpacity=".55" />
          <stop offset="1" stopColor={m.sjaj} stopOpacity="0" />
        </radialGradient>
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
        {detalji && (
          <filter id={`fs${id}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        )}
        <g id={`obris${id}`}>
          {fan && (
            <g>
              <path d={fan.svijetli} fill={u('sv')} stroke={m.dubina} strokeWidth="1.4" strokeLinejoin="round" />
              <path d={fan.tamni} fill={u('s')} stroke={m.dubina} strokeWidth="1.4" strokeLinejoin="round" />
            </g>
          )}
          {kristal && (
            <g>
              <path d={kristal.svijetli} fill={u('kr')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />
              <path d={kristal.tamni} fill={u('s')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />
            </g>
          )}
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
          {opis.rogovi && [1, -1].map((strana) => (
            <g key={strana} transform={`scale(${strana} 1)`}>
              <path d="M36,-50 C58,-62 74,-84 66,-104 C86,-88 84,-58 56,-36 Z" fill={u('s')} stroke={m.dubina} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M42,-50 C60,-62 72,-80 68,-96" fill="none" stroke={m.svijetla} strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          <path d={oblik} fill={m.dubina} stroke={m.dubina} strokeWidth="7" strokeLinejoin="round" />
          <path d={oblik} fill={u('k')} stroke={m.dubina} strokeWidth="2" strokeLinejoin="round" />
        </g>
      </defs>
      <g transform={`scale(${opis.mjerilo})`}>
        {zrake > 0 && detalji && (
          <g className="ri-zrake-okvir">
            <g className="ri-zrake">
              {Array.from({ length: zrake }, (_, i) => {
                const kut = (i * 360) / zrake;
                return <path key={i} d={`M0,0 L${pol(112, kut - 3.2)} L${pol(112, kut + 3.2)} Z`} fill={u('zr')} />;
              })}
            </g>
          </g>
        )}
        {aureola > 0 && detalji && Array.from({ length: aureola }, (_, i) => (
          <circle key={i} className={`ri-aureola${i % 2 ? ' obrnuto' : ''}`} cx="0" cy="0" r={74 + i * 11} fill="none" stroke={m.sjaj}
            strokeOpacity={0.75 - i * 0.18} strokeWidth={i === 0 ? 2.2 : 1.4} strokeDasharray={i === 0 ? '18 6 2 6' : i === 1 ? '3 7' : '40 10 4 10'}
            style={{ animationDuration: `${14 + i * 6}s` }} />
        ))}
        {aureola >= 2 && detalji && [0, 1].map((i) => (
          <circle key={`v${i}`} className="ri-val" cx="0" cy="0" r="58" fill="none" stroke={m.sjaj} strokeWidth={aureola >= 3 ? 3 : 2}
            style={{ animationDelay: `${i * 1.6}s` }} />
        ))}
        {detalji && <use href={`#obris${id}`} filter={u('f')} className="ri-zar" />}
        {perja > 0 && [1, -1].map((strana) => (
          <g key={strana} transform={`scale(${strana} 1) translate(${sismis ? 36 : 38} ${sismis ? -10 : -6}) scale(${sismis ? 0.84 + krila * 0.06 : 1})`}>
            <g className="ri-krilo" style={{ animationDelay: strana > 0 ? '0s' : '.05s' }}>
              {sismis ? (
                <>
                  <path d={MEMBRANA} fill={u('mb')} stroke={m.sjaj} strokeOpacity=".8" strokeWidth="1.4" strokeLinejoin="round" />
                  <path d={KOSTI} fill="none" stroke={m.dubina} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={KOSTI} fill="none" stroke={u('kk')} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M19,-50 L15,-64 L26,-53 Z M60,-70 L72,-76 L64,-66 Z" fill={u('kk')} stroke={m.dubina} strokeWidth="1" strokeLinejoin="round" />
                </>
              ) : (
                <>
                  {krila >= 2 && perjeKrila(perja, krila, true).map((p, i) => (
                    <path key={`z${i}`} d={pero(p.l)} transform={`translate(${p.x} ${p.y}) rotate(${p.kut})`} fill={u('ks')} stroke={krila >= 3 ? m.sjaj : mk.dubina} strokeOpacity={krila >= 3 ? 0.8 : 1} strokeWidth="1.2" strokeLinejoin="round" />
                  ))}
                  {perjeKrila(perja, krila, false).reverse().map((p, i) => (
                    <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.kut})`}>
                      <path d={pero(p.l)} fill={u('kk')} stroke={mk.dubina} strokeWidth="1.3" strokeLinejoin="round" />
                      <path d={`M${p.l * 0.2},0 L${p.l * 0.9},${-p.l * 0.03}`} stroke={mk.svijetla} strokeOpacity=".75" strokeWidth="1.1" strokeLinecap="round" />
                    </g>
                  ))}
                </>
              )}
            </g>
          </g>
        ))}
        {opis.plamen && PLAMENOVI.map(({ x, visina, kasni }, i) => {
          const l = visina * (jakPlamen ? 78 : 54);
          return (
            <g key={i} transform={`translate(${x} ${-34 + Math.abs(x) * 0.25}) rotate(${x * 0.6})`}>
              <path className="ri-plamen" d={plamenD(l, 10)} fill={u('p')} style={{ animationDelay: `${kasni}s` }} />
              {jakPlamen && <path className="ri-plamen" d={plamenD(l * 0.62, 5)} fill={u('pj')} style={{ animationDelay: `${kasni}s` }} />}
            </g>
          );
        })}
        {opis.munje && detalji && [1, -1].map((strana) => (
          <polyline key={strana} className="ri-munja" points="0,-6 8,-16 4,-18 14,-30 9,-31 20,-46" transform={`scale(${strana} 1) translate(52 -14)`}
            fill="none" stroke={m.svijetla} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" style={{ animationDelay: strana > 0 ? '0s' : '.9s' }} />
        ))}
        <use href={`#obris${id}`} />
        {/* The bevel: a bright edge on the top of the rim, a groove, and the face the animal or symbol sits in. */}
        <path d={oblik} fill="none" stroke={u('r')} strokeWidth="2.4" transform="scale(.95)" />
        <path d={oblik} fill="none" stroke={m.dubina} strokeOpacity=".55" strokeWidth="1.6" transform="translate(0 1.5) scale(.88)" />
        <path d={oblik} fill={u('d')} stroke={m.tamna} strokeWidth="2" transform="translate(0 3) scale(.8)" />
        {jezgra && <circle className="ri-jezgra" cx="0" cy="2" r="44" fill={u('j')} clipPath={u('clip')} />}
        <path d={oblik} fill="none" stroke={svijetlo ? '#fff' : jezgra ? m.sjaj : m.svijetla} strokeOpacity={svijetlo ? 0.7 : jezgra ? 0.9 : 0.5} strokeWidth="1.3" transform="translate(0 3) scale(.76)" />
        <g transform={opis.medaljon ? (svjetla !== undefined ? 'translate(-41 -50) scale(.16)' : 'translate(-46 -46) scale(.18)') : 'translate(-42 -46) scale(.164)'}>
          {svijetlo ? (
            <>
              <path d={opis.zivotinja} fill="#fff" fillOpacity=".5" transform="translate(0 14)" />
              <path d={opis.zivotinja} fill="#120E0A" />
            </>
          ) : (
            <>
              {jezgra && <path d={opis.zivotinja} fill="#000" fillOpacity=".7" filter={u('fs')} transform="translate(0 10)" />}
              <path d={opis.zivotinja} fill="#000" fillOpacity=".6" transform="translate(16 20)" />
              <path d={opis.zivotinja} fill="none" stroke={m.dubina} strokeWidth={jezgra ? 30 : 22} strokeLinejoin="round" />
              <path d={opis.zivotinja} fill={u('z')} />
            </>
          )}
        </g>
        {opis.kruna && (
          <g className="ri-kruna-okvir">
            <g className="ri-kruna">
              <path d="M-32,-56 L-38,-86 L-20,-72 L-9,-98 L0,-78 L9,-98 L20,-72 L38,-86 L32,-56 Z" fill={u('c')} stroke={ZLATO.dubina} strokeWidth="2.2" strokeLinejoin="round" />
              <path d="M-32,-62 H32" stroke={ZLATO.dubina} strokeWidth="1.6" />
              <path d="M-30,-60 L-34,-82 M30,-60 L34,-82" stroke="#FFF6D0" strokeOpacity=".6" strokeWidth="1.2" />
              {[[-38, -86], [-9, -98], [9, -98], [38, -86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.2" fill="#FFF3C4" stroke={ZLATO.dubina} strokeWidth="1" />)}
              <path className="ri-dragulj-sjaj" d="M0,-74 L5,-66 L0,-58 L-5,-66 Z" fill={dragulj ? u('g') : m.sjaj} stroke={ZLATO.dubina} strokeWidth="1" />
            </g>
          </g>
        )}
        {dragulj && (
          <g transform={`translate(0 ${stupanj !== undefined && detalji ? 44 : 52})`}>
            {detalji && <circle className="ri-jezgra" cx="0" cy="1" r="14" fill={u('j')} />}
            <path d="M0,-11 L10,-1 L0,13 L-10,-1 Z" fill={u('g')} stroke={dragulj.tamna} strokeWidth="1.2" />
            <path d="M0,-11 L10,-1 L0,1 Z" fill="#fff" fillOpacity=".25" />
            <path d="M0,-11 L5,-3 L0,-1 L-5,-3 Z" fill="#fff" fillOpacity=".8" />
            <path d="M-10,-1 L0,1 L0,13 Z" fill="#000" fillOpacity=".25" />
            {detalji && <path className="ri-dragulj-sjaj" d="M7,-12 L8,-8 L12,-7 L8,-6 L7,-2 L6,-6 L2,-7 L6,-8 Z" fill="#fff" />}
          </g>
        )}
        {detalji && (
          <g clipPath={u('clip')}>
            <rect className="ri-svjetlo" x="-20" y="-110" width="40" height="220" fill={u('o')} transform="translate(-200 0) skewX(-18)" />
          </g>
        )}
        {opis.medaljon && detalji && (
          <g>
            {Array.from({ length: 40 }, (_, i) => {
              const kut = 90 + (i * 360) / 40;
              if (svjetla !== undefined && Math.abs(kut - 90) < 42 || svjetla !== undefined && kut > 408) return null;
              const [x, y] = pol(57.5, kut).split(',');
              return <circle key={i} cx={x} cy={y} r="1.9" fill={m.svijetla} stroke={m.dubina} strokeWidth=".7" />;
            })}
          </g>
        )}
        {opis.medaljon && svjetla !== undefined && detalji && (
          <g>
            <path d={`M${pol(66, 132)} A66,66 0 0 0 ${pol(66, 48)} L${pol(47, 48)} A47,47 0 0 1 ${pol(47, 132)} Z`} fill={m.dubina} stroke={u('k')} strokeWidth="2.6" strokeLinejoin="round" />
            {[116, 90, 64].map((kut, i) => {
              const [x, y] = pol(56.5, kut).split(',');
              const gori = i <= svjetla;
              return (
                <g key={kut} transform={`translate(${x} ${y})`}>
                  {gori && <circle r="12" fill={u('j')} className={i === svjetla ? 'ri-jezgra' : undefined} />}
                  <circle r="6.4" fill={gori ? m.sjaj : '#000'} fillOpacity={gori ? 1 : 0.55} stroke={gori ? '#fff' : m.srednja} strokeOpacity={gori ? 0.9 : 0.7} strokeWidth="1.5" />
                  {gori && <circle cx="-1.8" cy="-2" r="2" fill="#fff" fillOpacity=".9" />}
                </g>
              );
            })}
          </g>
        )}
        {stupanj !== undefined && detalji && (
          <g transform="translate(0 70)">
            <path d="M-44,-6 L-60,-6 L-53,3 L-60,12 L-40,12 Z M44,-6 L60,-6 L53,3 L60,12 L40,12 Z" fill={m.tamna} stroke={m.dubina} strokeWidth="1.2" />
            <path d="M-42,-10 H42 L47,0 L42,10 H-42 L-47,0 Z" fill={m.dubina} stroke={u('k')} strokeWidth="2.4" />
            <text x="0" y="6" textAnchor="middle" fill={m.svijetla} fontSize="17" fontWeight="700" fontFamily="'Space Grotesk', sans-serif" letterSpacing="2">{STUPNJEVI[stupanj]}</text>
          </g>
        )}
      </g>
    </svg>
  );
}
