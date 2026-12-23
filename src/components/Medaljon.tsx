import { useId } from 'react';
import { ZVIJERI_PUTEVI } from '../data/zivotinje';
import { KOSTI, kristaliFan, MEMBRANA, pero, perjeKrila, plamenD, PLAMENOVI, pol, ZLATO, type Metal } from './Grb';

/** What grows around a league's medallion; every league adds something to the one before. */
interface Oprema {
  /** Curved blades on each side of the rim: how many, long and short tip radius, how far the tips sweep up in degrees. */
  ostrice: [number, number, number, number];
  /** Claw marks burning through the face. */
  kandze?: boolean;
  kristali?: number;
  perja?: number;
  krila?: number;
  sismis?: boolean;
  kruna?: boolean;
  plamen?: boolean | 'jak';
  rogovi?: boolean;
  munje?: boolean;
  aureola?: number;
  zrake?: number;
  mjerilo: number;
}

const OPREMA: Oprema[] = [
  { ostrice: [4, 79, 75, 10], mjerilo: 1.16 },
  { ostrice: [5, 90, 79, 20], mjerilo: 1.05 },
  { ostrice: [6, 94, 80, 18], kandze: true, mjerilo: 1.01 },
  { ostrice: [6, 95, 80, 18], kandze: true, perja: 4, krila: 1, munje: true, aureola: 1, mjerilo: 0.97 },
  { ostrice: [7, 95, 82, 16], kandze: true, kristali: 7, aureola: 1, zrake: 12, mjerilo: 0.95 },
  { ostrice: [7, 96, 82, 18], kandze: true, perja: 5, krila: 2, kruna: true, aureola: 2, zrake: 16, mjerilo: 0.92 },
  { ostrice: [8, 96, 83, 16], kandze: true, perja: 5, krila: 3, kruna: true, plamen: true, aureola: 2, zrake: 20, mjerilo: 0.9 },
  { ostrice: [8, 98, 84, 18], kandze: true, perja: 5, krila: 3, sismis: true, kruna: true, plamen: 'jak', rogovi: true, aureola: 3, zrake: 24, mjerilo: 0.87 }
];

/**
 * Where each animal sits on the face: the point of its 512 grid that lands in the middle, and its scale. Set by its
 * weight, not its box: a head cut at the neck grows out of the rim, the gorilla stands on the plate with the lights.
 */
const MJESTA: { x: number; y: number; s: number; oci: [number, number, number][] }[] = [
  { x: 258, y: 268, s: 0.17, oci: [[404, 372, 11]] },
  { x: 252, y: 246, s: 0.183, oci: [[352, 262, 15], [440, 262, 15]] },
  { x: 262, y: 258, s: 0.186, oci: [[294, 158, 17]] },
  { x: 244, y: 260, s: 0.192, oci: [[352, 114, 17]] },
  { x: 256, y: 258, s: 0.206, oci: [[290, 194, 17]] },
  { x: 252, y: 248, s: 0.18, oci: [[456, 104, 10]] },
  { x: 236, y: 242, s: 0.194, oci: [[343, 202, 17]] },
  { x: 258, y: 248, s: 0.188, oci: [[322, 182, 18]] }
];

/** One curved blade: its base on the rim around angle `a`, its tip swept by `zanos` degrees; a lit and a shaded half. */
function ostrica(a: number, sirina: number, vrh: number, zanos: number) {
  const r0 = 61, rm = (r0 + vrh) / 2;
  const T = pol(vrh, a + zanos), C = pol(r0 - 3, a), S = pol(rm, a + zanos * 0.3);
  return {
    svijetla: `M${pol(r0, a - sirina)} Q${pol(rm - 1, a - sirina * 0.55 + zanos * 0.2)} ${T} Q${S} ${C} Z`,
    tamna: `M${C} Q${S} ${T} Q${pol(rm + 2, a + sirina * 0.9 + zanos * 0.35)} ${pol(r0, a + sirina)} Z`
  };
}

/** The right side's blades from under the top spike down to the lights, long and short in turn. */
function ostrice([n, dugi, kratki, zanos]: Oprema['ostrice']) {
  let svijetle = '', tamne = '';
  for (let i = 0; i < n; i++) {
    const a = -66 + (i * 122) / Math.max(1, n - 1);
    const o = ostrica(a, 61 / n + 1.5, i % 2 ? kratki : dugi, -zanos);
    svijetle += `${o.svijetla} `;
    tamne += `${o.tamna} `;
  }
  return { svijetle, tamne };
}

/** Three claw marks across the face, torn at both ends. */
const KANDZE = 'M-44,-20 C-22,-10 2,12 20,46 C-2,20 -24,2 -44,-20 Z M-34,-38 C-8,-24 20,4 36,38 C12,10 -12,-14 -34,-38 Z M-14,-48 C10,-38 34,-14 46,14 C26,-10 6,-28 -14,-48 Z';

/** A league's medallion: a forged ring with curved blades, a face of embers with the animal in black against it, and three
 * lights for the division. Under 36 px only the ring and the animal, or everything around them would turn to specks. */
export function Medaljon({ liga, m, svjetla, velicina, miran = false }: { liga: number; m: Metal; svjetla?: number; velicina: number; miran?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const u = (ime: string) => `url(#${ime}${id})`;
  const malen = velicina < 36;
  // Glows are the costly part to draw: a still one (a locked league, grey anyway) goes without.
  const detalji = velicina >= 40 && !miran;
  const o = OPREMA[liga];
  const { perja = 0, krila = 0, kristali = 0, aureola = 0, zrake = 0, sismis } = o;
  const jak = o.plamen === 'jak';
  const b = ostrice(o.ostrice);
  const kristal = kristali ? kristaliFan(kristali) : null;
  const z = MJESTA[liga];
  // Without the lights the animal has the whole face to itself.
  const zs = z.s * (svjetla === undefined ? 1.06 : 1);
  const vrh = o.ostrice[1];
  return (
    <svg viewBox="-100 -100 200 200" width="100%" height="100%" className="rang-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`k${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={m.svijetla} /><stop offset=".2" stopColor={m.srednja} /><stop offset=".44" stopColor={m.tamna} />
          <stop offset=".56" stopColor={m.srednja} /><stop offset=".66" stopColor={m.svijetla} /><stop offset=".8" stopColor={m.srednja} /><stop offset="1" stopColor={m.tamna} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={m.srednja} /><stop offset="1" stopColor={m.tamna} /></linearGradient>
        <linearGradient id={`sv${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={m.svijetla} /><stop offset="1" stopColor={m.srednja} /></linearGradient>
        <linearGradient id={`t${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={m.tamna} /><stop offset=".5" stopColor={m.dubina} /><stop offset="1" stopColor={m.tamna} /></linearGradient>
        <radialGradient id={`d${id}`} cx=".5" cy=".46" r=".56">
          <stop offset="0" stopColor="#fff" /><stop offset=".26" stopColor={m.svijetla} /><stop offset={malen ? '.7' : '.58'} stopColor={m.srednja} />
          <stop offset={malen ? '1' : '.86'} stopColor={m.tamna} />{!malen && <stop offset="1" stopColor={m.dubina} />}
        </radialGradient>
        <radialGradient id={`j${id}`}><stop offset="0" stopColor={m.sjaj} stopOpacity=".95" /><stop offset=".45" stopColor={m.sjaj} stopOpacity=".5" /><stop offset="1" stopColor={m.sjaj} stopOpacity="0" /></radialGradient>
        <radialGradient id={`oko${id}`}><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor={OCI[liga]} /><stop offset=".55" stopColor={OCI[liga]} stopOpacity=".55" /><stop offset="1" stopColor={OCI[liga]} stopOpacity="0" /></radialGradient>
        <radialGradient id={`zr${id}`}><stop offset=".2" stopColor={m.sjaj} stopOpacity=".55" /><stop offset="1" stopColor={m.sjaj} stopOpacity="0" /></radialGradient>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={ZLATO.svijetla} /><stop offset=".3" stopColor={ZLATO.srednja} /><stop offset=".55" stopColor="#FFF0B0" /><stop offset=".75" stopColor={ZLATO.srednja} /><stop offset="1" stopColor={ZLATO.tamna} /></linearGradient>
        <linearGradient id={`p${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={jak ? '#C01400' : m.sjaj} /><stop offset=".45" stopColor={jak ? '#FF5A10' : m.svijetla} /><stop offset=".8" stopColor={jak ? '#FFC840' : '#fff'} stopOpacity=".6" /><stop offset="1" stopColor="#FFE890" stopOpacity="0" /></linearGradient>
        <linearGradient id={`pj${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#FFF6C8" /><stop offset=".6" stopColor="#FFD84A" /><stop offset="1" stopColor="#FFD84A" stopOpacity="0" /></linearGradient>
        <linearGradient id={`ks${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={m.tamna} /><stop offset="1" stopColor={m.dubina} /></linearGradient>
        <linearGradient id={`mb${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={m.srednja} /><stop offset=".5" stopColor={m.tamna} /><stop offset="1" stopColor={m.dubina} /></linearGradient>
        <linearGradient id={`kr${id}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={m.srednja} /><stop offset=".6" stopColor={m.svijetla} /><stop offset="1" stopColor="#fff" /></linearGradient>
        <linearGradient id={`o${id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".7" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id={`lice${id}`}><circle r={malen ? 57 : 51.5} /></clipPath>
        <clipPath id={`cijeli${id}`}><circle r="66" /></clipPath>
        {detalji && <filter id={`f${id}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b" /><feFlood floodColor={m.sjaj} /><feComposite in2="b" operator="in" /></filter>}
        {detalji && <filter id={`fs${id}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9" /></filter>}
        <g id={`obris${id}`}>
          {!malen && kristal && (
            <g>
              <path d={kristal.svijetli} fill={u('kr')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />
              <path d={kristal.tamni} fill={u('s')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />
            </g>
          )}
          {o.rogovi && [1, -1].map((strana) => (
            <g key={strana} transform={`scale(${strana} 1)`}>
              <path d="M34,-52 C56,-64 74,-84 66,-106 C88,-88 86,-56 56,-34 Z" fill={u('s')} stroke={m.dubina} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M42,-52 C60,-64 73,-80 69,-98" fill="none" stroke={m.svijetla} strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          ))}
          {!malen && [1, -1].map((strana) => (
            <g key={strana} transform={`scale(${strana} 1)`} stroke={m.dubina} strokeWidth="1.5" strokeLinejoin="round">
              <path d={b.tamne} fill={u('s')} />
              <path d={b.svijetle} fill={u('sv')} />
            </g>
          ))}
          {!malen && (
            <g stroke={m.dubina} strokeWidth="1.5" strokeLinejoin="round">
              {/* The spearhead at the top and the fang at the bottom hold the ring. */}
              <path d={`M0,${-vrh - 2} L9,-68 L0,-60 Z`} fill={u('s')} /><path d={`M0,${-vrh - 2} L-9,-68 L0,-60 Z`} fill={u('sv')} />
              <path d={`M0,${Math.min(98, vrh + 1)} L11,64 L0,58 Z`} fill={u('s')} /><path d={`M0,${Math.min(98, vrh + 1)} L-11,64 L0,58 Z`} fill={u('sv')} />
            </g>
          )}
          <circle r="66" fill={u('k')} stroke={m.dubina} strokeWidth={malen ? 5 : 3} />
        </g>
      </defs>
      <g transform={`scale(${malen ? 1.42 : o.mjerilo})`}>
        {zrake > 0 && detalji && (
          <g className="ri-zrake-okvir"><g className="ri-zrake">
            {Array.from({ length: zrake }, (_, i) => { const kut = (i * 360) / zrake; return <path key={i} d={`M0,0 L${pol(112, kut - 3.2)} L${pol(112, kut + 3.2)} Z`} fill={u('zr')} />; })}
          </g></g>
        )}
        {detalji && Array.from({ length: aureola }, (_, i) => (
          <circle key={i} className={`ri-aureola${i % 2 ? ' obrnuto' : ''}`} r={80 + i * 9} fill="none" stroke={m.sjaj} strokeOpacity={0.75 - i * 0.18} strokeWidth={i === 0 ? 2.2 : 1.4}
            strokeDasharray={i === 0 ? '18 6 2 6' : i === 1 ? '3 7' : '40 10 4 10'} style={{ animationDuration: `${14 + i * 6}s` }} />
        ))}
        {aureola >= 2 && detalji && [0, 1].map((i) => <circle key={i} className="ri-val" r="62" fill="none" stroke={m.sjaj} strokeWidth={aureola >= 3 ? 3 : 2} style={{ animationDelay: `${i * 1.6}s` }} />)}
        {detalji && <use href={`#obris${id}`} filter={u('f')} className="ri-zar" />}
        {!malen && perja > 0 && [1, -1].map((strana) => (
          <g key={strana} transform={`scale(${strana} 1) translate(${sismis ? 40 : 42} ${sismis ? -14 : -10}) scale(${sismis ? 0.86 + krila * 0.06 : 1})`}>
            <g className="ri-krilo" style={{ animationDelay: strana > 0 ? '0s' : '.05s' }}>
              {sismis ? (
                <>
                  <path d={MEMBRANA} fill={u('mb')} stroke={m.sjaj} strokeOpacity=".8" strokeWidth="1.4" strokeLinejoin="round" />
                  <path d={KOSTI} fill="none" stroke={m.dubina} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d={KOSTI} fill="none" stroke={u('k')} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </>
              ) : (
                <>
                  {krila >= 2 && perjeKrila(perja, krila, true).map((p, i) => <path key={`z${i}`} d={pero(p.l)} transform={`translate(${p.x} ${p.y}) rotate(${p.kut})`} fill={u('ks')} stroke={krila >= 3 ? m.sjaj : m.dubina} strokeWidth="1.2" strokeLinejoin="round" />)}
                  {perjeKrila(perja, krila, false).reverse().map((p, i) => (
                    <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.kut})`}>
                      <path d={pero(p.l)} fill={u('k')} stroke={m.dubina} strokeWidth="1.3" strokeLinejoin="round" />
                      <path d={`M${p.l * 0.2},0 L${p.l * 0.9},${-p.l * 0.03}`} stroke={m.svijetla} strokeOpacity=".75" strokeWidth="1.1" strokeLinecap="round" />
                    </g>
                  ))}
                </>
              )}
            </g>
          </g>
        ))}
        {!malen && o.plamen && PLAMENOVI.map(({ x, visina, kasni }, i) => {
          const l = visina * (jak ? 76 : 56);
          return (
            <g key={i} transform={`translate(${x} ${-38 + Math.abs(x) * 0.32}) rotate(${x * 0.6})`}>
              <path className="ri-plamen" d={plamenD(l, 10)} fill={u('p')} style={{ animationDelay: `${kasni}s` }} />
              {jak && <path className="ri-plamen" d={plamenD(l * 0.62, 5)} fill={u('pj')} style={{ animationDelay: `${kasni}s` }} />}
            </g>
          );
        })}
        {o.munje && detalji && [1, -1].map((strana) => (
          <polyline key={strana} className="ri-munja" points="0,-6 8,-16 4,-18 14,-30 9,-31 20,-46" transform={`scale(${strana} 1) translate(62 -18)`}
            fill="none" stroke={m.svijetla} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" style={{ animationDelay: strana > 0 ? '0s' : '.9s' }} />
        ))}
        <use href={`#obris${id}`} />
        {!malen && (
          <>
            {/* The ring: a bright edge, a dark band with cut notches and studs, and a line of heat around the face. */}
            <circle r="63.6" fill="none" stroke={m.svijetla} strokeOpacity=".75" strokeWidth="1" />
            <circle r="58" fill="none" stroke={u('t')} strokeWidth="7.4" />
            {detalji && Array.from({ length: 24 }, (_, i) => {
              const kut = -90 + i * 15;
              if (svjetla !== undefined && kut > 40 && kut < 140) return null;
              return i % 3 === 0
                ? <path key={i} d="M0,-3.6 L3.2,0 L0,3.6 L-3.2,0 Z" transform={`translate(${pol(58, kut)}) rotate(${kut})`} fill={m.svijetla} stroke={m.dubina} strokeWidth=".8" />
                : <path key={i} d={`M${pol(55.6, kut)} L${pol(60.4, kut + 1.6)}`} stroke={m.srednja} strokeOpacity=".8" strokeWidth="1.5" strokeLinecap="round" />;
            })}
          </>
        )}
        <circle r={malen ? 59 : 53} fill={u('d')} stroke={m.dubina} strokeWidth="2.4" />
        <g clipPath={u('lice')}>
          {!malen && o.kandze && <path d={KANDZE} fill={m.dubina} fillOpacity=".5" transform="translate(1.4 1.6)" />}
          {!malen && o.kandze && <path d={KANDZE} fill="#fff" fillOpacity=".85" />}
          <g transform={`scale(${malen ? zs * 1.12 : zs}) translate(${-z.x} ${-z.y})`}>
            {detalji && <path d={ZVIJERI_PUTEVI[liga]} fill={m.svijetla} fillOpacity=".95" stroke={m.svijetla} strokeWidth="12" filter={u('fs')} />}
            <path d={ZVIJERI_PUTEVI[liga]} fill="#0D0907" stroke="#0D0907" strokeWidth={malen ? 10 : 4} strokeLinejoin="round" />
            {!malen && z.oci.map(([x, y, r], i) => (
              <g key={i}>
                <circle className={detalji ? 'ri-jezgra' : undefined} cx={x} cy={y} r={r * 3.2} fill={u('oko')} />
                <circle cx={x} cy={y} r={r * 0.6} fill="#fff" />
              </g>
            ))}
          </g>
        </g>
        {!malen && <circle r="52.6" fill="none" stroke={m.sjaj} strokeWidth="1.6" className={detalji ? 'ri-jezgra' : undefined} />}
        {!malen && <path d="M-43.5,-27.5 A51.5,51.5 0 0 1 23,-46" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.6" strokeLinecap="round" />}
        {!malen && o.kruna && (
          <g className="ri-kruna-okvir"><g className="ri-kruna">
            <path d="M-32,-56 L-38,-86 L-20,-72 L-9,-98 L0,-78 L9,-98 L20,-72 L38,-86 L32,-56 Z" fill={u('c')} stroke={ZLATO.dubina} strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M-32,-62 H32" stroke={ZLATO.dubina} strokeWidth="1.6" />
            <path d="M-30,-60 L-34,-82 M30,-60 L34,-82" stroke="#FFF6D0" strokeOpacity=".6" strokeWidth="1.2" />
            {[[-38, -86], [-9, -98], [9, -98], [38, -86]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.2" fill="#FFF3C4" stroke={ZLATO.dubina} strokeWidth="1" />)}
            <path className="ri-dragulj-sjaj" d="M0,-76 L6,-66 L0,-57 L-6,-66 Z" fill={m.sjaj} stroke={ZLATO.dubina} strokeWidth="1" />
          </g></g>
        )}
        {detalji && <g clipPath={u('cijeli')}><rect className="ri-svjetlo" x="-20" y="-110" width="40" height="220" fill={u('o')} transform="translate(-200 0) skewX(-18)" /></g>}
        {svjetla !== undefined && (
          <g>
            {/* The plate with the lights, its ends drawn out into fangs. */}
            <path d={`M${pol(78, 146)} L${pol(66, 132)} A66,66 0 0 0 ${pol(66, 48)} L${pol(78, 34)} L${pol(54, 41)} L${pol(47, 50)} A47,47 0 0 1 ${pol(47, 130)} L${pol(54, 139)} Z`}
              fill={m.dubina} stroke={u('k')} strokeWidth="2.6" strokeLinejoin="round" />
            {[116, 90, 64].map((kut, i) => {
              const [x, y] = pol(56.5, kut).split(',');
              const gori = i <= svjetla;
              return (
                <g key={kut} transform={`translate(${x} ${y})`}>
                  {gori && <circle r="13" fill={u('j')} className={i === svjetla ? 'ri-jezgra' : undefined} />}
                  <path d="M0,-7.6 L6.8,0 L0,7.6 L-6.8,0 Z" fill={gori ? m.sjaj : '#000'} fillOpacity={gori ? 1 : 0.55} stroke={gori ? '#fff' : m.srednja} strokeOpacity={gori ? 0.95 : 0.6} strokeWidth="1.5" strokeLinejoin="round" />
                  {gori && <path d="M0,-5 L3.6,-0.6 L0,0 L-3.6,-0.6 Z" fill="#fff" fillOpacity=".85" />}
                </g>
              );
            })}
          </g>
        )}
      </g>
    </svg>
  );
}

/** Each league's eyes: red burns on the cold metals, the hot ones get white gold. */
const OCI = ['#FF3B1F', '#FF2A2A', '#FF3A12', '#FF2D2D', '#FF2D3C', '#FF1E3C', '#FF2A00', '#FFD84A'];
