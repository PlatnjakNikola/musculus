import { useId, type CSSProperties, type ReactNode } from 'react';

/**
 * Rank emblems, eight tiers from bronze to mythic. Each tier is a new status, not just a brighter colour:
 * bronze to gold are clean metal shields (copper with scratches, cold silver with crystal edges, polished gold),
 * then crystals and energy (icy blue, emerald), wings (purple), a crown with sun rays and a red crystal, and finally
 * mythic, which isn't a shield at all. From 40 px up they move: the aura breathes, light crosses the crystal,
 * particles rise, rings of energy turn, the crown and halo float.
 */

interface Tier {
  ime: string;
  /** Metal: highlight, body, shadow, deepest edge. */
  metal: [string, string, string, string];
  /** Crystal: light, body, deep. */
  kamen: [string, string, string];
  /** The colour of its light. */
  sjaj: string;
}

export const TIRovi: Tier[] = [
  { ime: 'Bronze', metal: ['#FFD3A8', '#C97A42', '#7A3E16', '#3A1C08'], kamen: ['#FFE0B8', '#F08A2C', '#8A3A08'], sjaj: '#FF8A3D' },
  { ime: 'Silver', metal: ['#FFFFFF', '#CDD5E0', '#7C8798', '#2F3744'], kamen: ['#FFFFFF', '#D6E6F7', '#7D93AD'], sjaj: '#DCE8FF' },
  { ime: 'Gold', metal: ['#FFF8CF', '#FFCB3D', '#B37A00', '#4D3300'], kamen: ['#FFF7B0', '#FFC21A', '#A86400'], sjaj: '#FFC53D' },
  { ime: 'Platinum', metal: ['#F4FBFF', '#B9D4E6', '#6C8BA3', '#1F3346'], kamen: ['#E8FFFF', '#3CD9FF', '#0A6E9E'], sjaj: '#3CCBFF' },
  { ime: 'Emerald', metal: ['#F0FFF4', '#A9DDBC', '#3E8A5C', '#0E3320'], kamen: ['#D6FFE4', '#1FD46A', '#036B33'], sjaj: '#22E06B' },
  { ime: 'Diamond', metal: ['#FFFFFF', '#CFC8F6', '#7B6FC9', '#2A2163'], kamen: ['#F1E6FF', '#A35BFF', '#4A15A8'], sjaj: '#A35BFF' },
  { ime: 'Champion', metal: ['#FFF6C9', '#F7C540', '#B07A08', '#4A3100'], kamen: ['#FFD0D6', '#FF2A44', '#7A0414'], sjaj: '#FF6A2A' },
  { ime: 'Mythic', metal: ['#FFF1D6', '#F2B14A', '#A85A12', '#3A1206'], kamen: ['#FFE0F0', '#FF3D9A', '#7A0645'], sjaj: '#FF3D9A' }
];

/** Each tier's own outline. */
const OBRIS = [
  'M100 36 148 52v44q0 40-48 66-48-26-48-66V52z',
  'M100 34l36 12 12 12v38q0 40-48 66-48-26-48-66V58l12-12z',
  'M100 26l20 18 30-2-4 14v40q0 40-46 66-46-26-46-66V56l-4-14 30 2z',
  'M100 24l50 26v46l-50 72-50-72V50z',
  'M100 22l28 18 30-6-10 26v36q0 36-48 72-48-36-48-72V60L42 34l30 6z',
  'M100 26l40 16 12 16-8 12v26q0 38-44 70-44-32-44-70V70l-8-12 12-16z',
  'M100 40q14-12 28-5 12-7 24 4v57q0 40-52 68-52-28-52-68V39q12-11 24-4 14-7 28 5z',
  'M100 8l30 50-8 56-22 66-22-66-8-56z'
];
/** Where the plate sits inside the frame, and how large. */
const PLOCA: [number, number, number][] = [
  [100, 96, 0.78], [100, 96, 0.78], [100, 94, 0.76], [100, 94, 0.74], [100, 96, 0.74], [100, 96, 0.76], [100, 98, 0.78], [100, 92, 0.78]
];
const SREDISTE_KAMENA: [number, number][] = [[100, 92], [100, 92], [100, 92], [100, 90], [100, 92], [100, 92], [100, 94], [100, 86]];

const ISKRA = 'M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2z';
const t = (n: number) => n.toFixed(1);

/** A round brilliant from the front: girdle, star and table facets, each shaded by where it faces. */
function Briljant({ cx, cy, r, kamen, id }: { cx: number; cy: number; r: number; kamen: Tier['kamen']; id: string }) {
  const [svijetli, srednji, tamni] = kamen;
  const tocka = (rr: number, kut: number) => [cx + Math.cos(kut) * rr, cy + Math.sin(kut) * rr];
  const k = (i: number) => ((i * 45 - 67.5) * Math.PI) / 180;
  const ton = (kut: number) => {
    const s = Math.cos(kut + (135 * Math.PI) / 180);
    return s > 0.5 ? svijetli : s > -0.1 ? srednji : tamni;
  };
  const fasete: ReactNode[] = [];
  for (let i = 0; i < 8; i++) {
    const o1 = tocka(r, k(i));
    const o2 = tocka(r, k(i + 1));
    const z = tocka(r * 0.7, k(i + 0.5));
    const t1 = tocka(r * 0.45, k(i));
    const t2 = tocka(r * 0.45, k(i + 1));
    const kut = k(i + 0.5);
    fasete.push(<polygon key={`g${i}`} points={[o1, o2, z].map((p) => p.map(t).join(',')).join(' ')} fill={ton(kut + 0.3)} fillOpacity=".95" stroke={svijetli} strokeOpacity=".45" strokeWidth=".6" strokeLinejoin="round" />);
    fasete.push(<polygon key={`k${i}`} points={[o1, z, t1].map((p) => p.map(t).join(',')).join(' ')} fill={ton(kut - 0.4)} fillOpacity=".9" stroke={svijetli} strokeOpacity=".45" strokeWidth=".6" strokeLinejoin="round" />);
    fasete.push(<polygon key={`d${i}`} points={[o2, t2, z].map((p) => p.map(t).join(',')).join(' ')} fill={ton(kut + 0.5)} fillOpacity=".85" stroke={svijetli} strokeOpacity=".45" strokeWidth=".6" strokeLinejoin="round" />);
    fasete.push(<polygon key={`s${i}`} points={[z, t2, t1].map((p) => p.map(t).join(',')).join(' ')} fill={ton(kut)} fillOpacity=".8" stroke={svijetli} strokeOpacity=".45" strokeWidth=".6" strokeLinejoin="round" />);
  }
  const stol = Array.from({ length: 8 }, (_, i) => tocka(r * 0.45, k(i)).map(t).join(',')).join(' ');
  return (
    <g>
      <circle cx={cx} cy={cy} r={r * 1.5} fill={`url(#${id}zk)`} />
      <polygon points={Array.from({ length: 8 }, (_, i) => tocka(r, k(i)).map(t).join(',')).join(' ')} fill={tamni} stroke={tamni} strokeWidth="2" strokeLinejoin="round" />
      {fasete}
      <polygon points={stol} fill={`url(#${id}k)`} stroke={svijetli} strokeWidth=".8" strokeOpacity=".8" />
      <g clipPath={`url(#${id}kc)`}>
        <rect className="am-sjaj-kamena" x={cx - r * 2.4} y={cy - r * 1.2} width={r * 0.5} height={r * 2.4} fill="#fff" fillOpacity=".7" transform={`skewX(-20)`} />
      </g>
      <g transform={`translate(${t(cx - r * 0.32)} ${t(cy - r * 0.34)}) scale(${(r / 30).toFixed(2)})`}><path className="am-bljesak" d={ISKRA} fill="#fff" /></g>
    </g>
  );
}

/** A long crystal, pointed at both ends, for the winged tiers. */
function Kristal({ cx, cy, v, s, kamen, id }: { cx: number; cy: number; v: number; s: number; kamen: Tier['kamen']; id: string }) {
  const [svijetli, srednji, tamni] = kamen;
  const vrh = [cx, cy - v];
  const dno = [cx, cy + v];
  const gl = [cx - s, cy - v * 0.35];
  const gd = [cx + s, cy - v * 0.35];
  const dl = [cx - s, cy + v * 0.35];
  const dd = [cx + s, cy + v * 0.35];
  const sl = [cx - s * 0.35, cy];
  const sd = [cx + s * 0.35, cy];
  const p = (...pp: number[][]) => pp.map((q) => q.map(t).join(',')).join(' ');
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={s * 2.2} ry={v * 1.2} fill={`url(#${id}zk)`} />
      <polygon points={p(vrh, gd, dd, dno, dl, gl)} fill={tamni} stroke={tamni} strokeWidth="2" strokeLinejoin="round" />
      <polygon points={p(vrh, gl, sl)} fill={svijetli} />
      <polygon points={p(vrh, sl, sd)} fill={svijetli} fillOpacity=".8" />
      <polygon points={p(vrh, sd, gd)} fill={srednji} />
      <polygon points={p(gl, dl, sl)} fill={srednji} fillOpacity=".95" />
      <polygon points={p(sl, dl, dno, sd)} fill={srednji} fillOpacity=".85" />
      <polygon points={p(sd, dno, dd)} fill={tamni} fillOpacity=".8" />
      <polygon points={p(gd, sd, dd)} fill={tamni} fillOpacity=".55" />
      <polygon points={p(sl, sd, [cx, cy - v * 0.55])} fill={`url(#${id}k)`} />
      <g clipPath={`url(#${id}kc)`}>
        <rect className="am-sjaj-kamena" x={cx - s * 4} y={cy - v} width={s * 0.7} height={v * 2} fill="#fff" fillOpacity=".75" transform="skewX(-20)" />
      </g>
      <g transform={`translate(${t(cx - s * 0.4)} ${t(cy - v * 0.45)}) scale(${(s / 22).toFixed(2)})`}><path className="am-bljesak" d={ISKRA} fill="#fff" /></g>
    </g>
  );
}

/** Feathered wings: layered blades, longest on top. */
function Krila({ tier, metal, rub, tamna }: { tier: number; metal: string; rub: string; tamna?: string }) {
  const pera = tier === 6 ? 5 : 6;
  const [y0, korak, pocetak, najdulje, uspon] = tier === 7 ? [46, 15, 18, 94, 36] : tier === 5 ? [48, 13, 36, 98, 34] : [58, 13, 40, 86, 26];
  const jedno = (s: 1 | -1) => Array.from({ length: pera }, (_, k) => {
    const y = y0 + k * korak;
    const x0 = 100 + s * pocetak;
    const duljina = najdulje - k * 9;
    const x1 = 100 + s * duljina;
    const y1 = y - uspon + k * 5;
    return (
      <path key={`${s}${k}`} d={`M${x0} ${y}Q${100 + s * (duljina - 18)} ${y - 26 + k * 4} ${t(x1)} ${t(y1)}Q${100 + s * (duljina - 22)} ${y + 6} ${x0} ${y + 14}z`}
        fill={k % 2 && tamna ? tamna : metal} stroke={rub} strokeWidth="1.3" strokeLinejoin="round" />
    );
  });
  return <g className="am-krila">{jedno(-1)}{jedno(1)}</g>;
}

/** Crystal shards fanning out around the shield. */
function Krhotine({ broj, r0, r1, boja, rub, kut0 = -90, raspon = 300 }: { broj: number; r0: number; r1: number; boja: string; rub: string; kut0?: number; raspon?: number }) {
  return (
    <g>
      {Array.from({ length: broj }, (_, i) => {
        const kut = ((kut0 - raspon / 2 + (raspon / (broj - 1)) * i) * Math.PI) / 180;
        const duljina = r1 - (i % 2) * 12;
        const w = 0.09;
        const a = [100 + Math.cos(kut - w) * r0, 98 + Math.sin(kut - w) * r0];
        const b = [100 + Math.cos(kut) * duljina, 98 + Math.sin(kut) * duljina];
        const c = [100 + Math.cos(kut + w) * r0, 98 + Math.sin(kut + w) * r0];
        const m = [100 + Math.cos(kut) * (r0 + 4), 98 + Math.sin(kut) * (r0 + 4)];
        return <polygon key={i} points={[a, b, c, m].map((p) => p.map(t).join(',')).join(' ')} fill={boja} fillOpacity=".9" stroke={rub} strokeWidth="1" strokeLinejoin="round" />;
      })}
    </g>
  );
}

export function RangAmblem({ tier, size = 96, ziv }: { tier: number; size?: number; ziv?: boolean }) {
  const id = useId().replace(/:/g, '');
  const T = TIRovi[tier];
  const [svijetla, osnovna, tamna, rub] = T.metal;
  const animirano = ziv ?? size >= 40;
  const detaljno = size >= 36;
  const metal = `url(#${id}m)`;
  const [px, py, ps] = PLOCA[tier];
  const [kx, ky] = SREDISTE_KAMENA[tier];
  const bevel = detaljno ? `url(#${id}b)` : undefined;
  const cestica = Math.min(14, 2 + tier * 2);

  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true" className={`am t${tier}${animirano ? ' ziv' : ''}`}
      style={{ flex: 'none', display: 'block', overflow: 'visible', '--sjaj': T.sjaj } as CSSProperties}>
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2=".45" y2="1">
          <stop offset="0" stopColor={svijetla} />
          <stop offset=".3" stopColor={osnovna} />
          <stop offset=".55" stopColor={tamna} />
          <stop offset=".8" stopColor={osnovna} />
          <stop offset="1" stopColor={tamna} />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={T.kamen[2]} />
          <stop offset="1" stopColor="#0A0608" />
        </linearGradient>
        <linearGradient id={`${id}k`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={T.kamen[0]} />
          <stop offset=".6" stopColor={T.kamen[1]} />
          <stop offset="1" stopColor={T.kamen[2]} />
        </linearGradient>
        <radialGradient id={`${id}zr`} gradientUnits="userSpaceOnUse" cx="100" cy="98" r="100">
          <stop offset=".25" stopColor={tier === 7 ? '#FFC46B' : '#FFE08A'} stopOpacity=".95" />
          <stop offset="1" stopColor={tier === 7 ? '#FF3D9A' : '#FF8A2A'} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}zk`}>
          <stop offset="0" stopColor={T.sjaj} stopOpacity=".6" />
          <stop offset="1" stopColor={T.sjaj} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}a`}>
          <stop offset="0" stopColor={T.sjaj} stopOpacity={0.25 + tier * 0.07} />
          <stop offset=".55" stopColor={T.sjaj} stopOpacity={0.08 + tier * 0.03} />
          <stop offset="1" stopColor={T.sjaj} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}z`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={T.sjaj} stopOpacity=".9" />
          <stop offset="1" stopColor={T.sjaj} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${id}c`}><path d={OBRIS[tier]} /></clipPath>
        <clipPath id={`${id}kc`}><circle cx={kx} cy={ky} r={tier >= 5 ? 44 : 28} /></clipPath>
        {detaljno && (
          <>
            <filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="v" />
              <feSpecularLighting in="v" surfaceScale="4.5" specularConstant={tier === 2 || tier === 6 ? 1.5 : 1.15} specularExponent={tier === 2 || tier === 6 ? 28 : 16} lightingColor="#fff" result="s">
                <fePointLight x="40" y="-60" z="140" />
              </feSpecularLighting>
              <feComposite in="s" in2="SourceAlpha" operator="in" result="u" />
              <feComposite in="SourceGraphic" in2="u" operator="arithmetic" k1="0" k2="1" k3=".9" k4="0" result="l" />
              {tier === 0 && (
                <>
                  {/* Copper: fine scratches across the metal. */}
                  <feTurbulence type="fractalNoise" baseFrequency=".03 .9" numOctaves="2" seed="7" result="n" />
                  <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 .86  0 0 0 0 .72  0 0 0 -3 1.55" result="o0" />
                  <feComponentTransfer in="o0" result="o"><feFuncA type="linear" slope=".28" /></feComponentTransfer>
                  <feComposite in="o" in2="SourceAlpha" operator="in" result="oi" />
                  <feBlend in="oi" in2="l" mode="screen" />
                </>
              )}
            </filter>
            <filter id={`${id}g`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3.5" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
            <filter id={`${id}d`} x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity=".45" />
            </filter>
          </>
        )}
      </defs>

      {/* Light behind: an aura that grows with the tier, rays for the two highest, a beam from above. */}
      <circle className="am-aura" cx="100" cy="98" r={70 + tier * 4} fill={`url(#${id}a)`} />
      {tier >= 6 && (
        <g className="am-zrake" opacity=".8" fill={`url(#${id}zr)`}>
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const w = i % 2 ? 0.03 : 0.06;
            const d = i % 2 ? 84 : 100;
            return <polygon key={i} points={`100,98 ${t(100 + Math.cos(a - w) * d)},${t(98 + Math.sin(a - w) * d)} ${t(100 + Math.cos(a + w) * d)},${t(98 + Math.sin(a + w) * d)}`} />;
          })}
        </g>
      )}
      {tier >= 3 && <rect className="am-snop" x="97.5" y={tier === 7 ? -12 : 0} width="5" height="40" fill={`url(#${id}z)`} filter={detaljno ? `url(#${id}g)` : undefined} />}
      {tier >= 3 && <ellipse cx="100" cy="182" rx={44 + tier * 3} ry="8" fill={`url(#${id}zk)`} />}

      {/* What grows around the shield. */}
      <g filter={detaljno ? `url(#${id}d)` : undefined}>
        {tier === 1 && (
          <g filter={detaljno ? `url(#${id}g)` : undefined}>
            <Krhotine broj={5} r0={44} r1={74} boja="#F2F8FF" rub="#8FA7C4" kut0={180} raspon={80} />
            <Krhotine broj={5} r0={44} r1={74} boja="#F2F8FF" rub="#8FA7C4" kut0={0} raspon={80} />
          </g>
        )}
        {tier === 2 && <Krhotine broj={5} r0={46} r1={70} boja={metal} rub={rub} kut0={-90} raspon={100} />}
        {tier === 3 && <Krhotine broj={11} r0={46} r1={80} boja={T.kamen[1]} rub={T.kamen[2]} kut0={-90} raspon={300} />}
        {tier === 4 && <Krhotine broj={13} r0={48} r1={84} boja={T.kamen[1]} rub={T.kamen[2]} kut0={-90} raspon={320} />}
        {tier === 5 && <Krila tier={5} metal={`url(#${id}w)`} rub="#2A1068" />}
        {tier === 6 && <Krila tier={6} metal={metal} rub={rub} />}
        {tier === 7 && <Krila tier={7} metal={`url(#${id}w)`} rub="#3A0820" tamna={`url(#${id}mt)`} />}
        {tier === 7 && (
          <g fill={metal} stroke={rub} strokeWidth="1.4" strokeLinejoin="round">
            <path d="M74 70 38 52l26 30zM126 70l36-18-26 30z" />
            <path d="M80 120 56 150l30-16zM120 120l24 30-30-16z" />
          </g>
        )}
      </g>
      <defs>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tier === 7 ? '#FFB3D9' : '#E7D9FF'} />
          <stop offset=".5" stopColor={tier === 7 ? '#E0287A' : '#9A63FF'} />
          <stop offset="1" stopColor={tier === 7 ? '#5A0A33' : '#3E1696'} />
        </linearGradient>
        <linearGradient id={`${id}mt`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7A2A4A" />
          <stop offset="1" stopColor="#1A0710" />
        </linearGradient>
      </defs>

      {/* A ring of energy around the base, turning. */}
      {tier >= 3 && (
        <ellipse className="am-prsten" cx="100" cy="150" rx={66 + tier * 2} ry="16" fill="none" stroke={T.sjaj} strokeWidth="2.6" strokeLinecap="round"
          strokeDasharray="70 24 10 24" filter={detaljno ? `url(#${id}g)` : undefined} opacity=".9" />
      )}

      {/* The frame, its plate and the crystal. */}
      <g filter={detaljno ? `url(#${id}d)` : undefined}>
        <g filter={bevel}><path d={OBRIS[tier]} fill={metal} stroke={rub} strokeWidth="2" strokeLinejoin="round" /></g>
      </g>
      <g transform={`translate(${px} ${py}) scale(${ps}) translate(${-px} ${-py})`}>
        <path d={OBRIS[tier]} fill={`url(#${id}p)`} />
        <path d={OBRIS[tier]} fill="none" stroke={svijetla} strokeOpacity=".6" strokeWidth="2" />
      </g>
      {tier <= 4
        ? <Briljant cx={kx} cy={ky} r={tier === 4 ? 27 : 25} kamen={T.kamen} id={id} />
        : <Kristal cx={kx} cy={ky} v={tier === 7 ? 38 : 36} s={tier === 7 ? 16 : 19} kamen={T.kamen} id={id} />}
      {/* Pips under the crystal, like a rank's divisions. */}
      {tier <= 4 && [0, 1, 2].map((k) => (
        <polygon key={k} points={`${88 + k * 12},128 ${92.5 + k * 12},132.5 ${88 + k * 12},137 ${83.5 + k * 12},132.5`} fill="#fff" fillOpacity=".9" />
      ))}

      {tier === 6 && (
        <g className="am-kruna" filter={detaljno ? `url(#${id}d)` : undefined}>
          <g filter={bevel}><path d="M72 34 66 6l18 14 16-20 16 20 18-14-6 28z" fill={metal} stroke={rub} strokeWidth="1.6" strokeLinejoin="round" /></g>
          <circle cx="100" cy="14" r="4.6" fill="#FF2A44" stroke="#fff" strokeWidth="1" />
          <circle cx="83" cy="23" r="3" fill="#3CD9FF" />
          <circle cx="117" cy="23" r="3" fill="#3CD9FF" />
        </g>
      )}
      {tier === 7 && (
        <g className="am-halo">
          <ellipse cx="100" cy="-6" rx="30" ry="8" fill="none" stroke="#FFD27A" strokeWidth="4" filter={detaljno ? `url(#${id}g)` : undefined} />
          <ellipse cx="100" cy="-6" rx="30" ry="8" fill="none" stroke="#FFF4D6" strokeWidth="1.4" />
        </g>
      )}

      {/* Light crossing the metal, and particles rising around the emblem. */}
      {animirano && (
        <g clipPath={`url(#${id}c)`}>
          <rect className="am-odsjaj" x="20" y="0" width="34" height="200" fill={`url(#${id}s)`} />
        </g>
      )}
      {animirano && tier >= 1 && (
        <g fill={T.sjaj} filter={detaljno ? `url(#${id}g)` : undefined}>
          {Array.from({ length: cestica }, (_, i) => {
            const x = 30 + ((i * 53) % 140);
            const y = 120 + ((i * 37) % 60);
            return <circle key={i} className="am-cestica" cx={x} cy={y} r={1.4 + (i % 3) * 0.7} style={{ animationDelay: `${(i * 0.37) % 3}s`, animationDuration: `${2.6 + (i % 4) * 0.5}s` }} />;
          })}
        </g>
      )}
      {animirano && tier >= 2 && (
        <g fill="#fff">
          {[[36, 40, 0], [168, 58, 1.1], [160, 150, 2], ...(tier >= 5 ? [[30, 140, 0.6], [100, 186, 1.6]] : [])].map(([x, y, d], i) => (
            <g key={i} transform={`translate(${x} ${y})`}><path className="am-iskra" d={ISKRA} style={{ animationDelay: `${d}s` }} /></g>
          ))}
        </g>
      )}
    </svg>
  );
}
