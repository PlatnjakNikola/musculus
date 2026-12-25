import { useId, type CSSProperties, type ReactNode } from 'react';
import { razinaZnacke, type Razina, type Znacka } from '../lib/znacke';
import { putIkone } from './Ikona';

/** Flat metal, no shine: the relief comes from a light edge and a dark one, the way a struck coin shows it. */
interface Kov { rub: string; polje: string; vrh: string; svijetlo: string; tamno: string }
export const KOV: Record<Razina, Kov> = {
  bronca: { rub: '#8A4B22', polje: '#A9622F', vrh: '#CB8851', svijetlo: '#F0C49A', tamno: '#552B10' },
  srebro: { rub: '#6F7983', polje: '#8B949D', vrh: '#B9C0C7', svijetlo: '#F4F6F8', tamno: '#424A53' },
  zlato: { rub: '#97700F', polje: '#BC8D1E', vrh: '#E0B54A', svijetlo: '#FFF0BC', tamno: '#614305' },
  dijamant: { rub: '#30469A', polje: '#445FBC', vrh: '#8199E8', svijetlo: '#E6ECFF', tamno: '#192862' }
};

const krug = (r: number, kut: number) => [Math.cos(kut) * r, Math.sin(kut) * r].map((x) => x.toFixed(2)) as [string, string];
const potez = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Anton sits on its baseline with capitals .73 of the size tall. */
const Broj = ({ t, vel, y = 0 }: { t: string; vel: number; y?: number }) => (
  <text x="0" y={y + vel * 0.365} textAnchor="middle" fontFamily="Anton, Impact, sans-serif" fontSize={vel}>{t}</text>
);

const Sipka = () => (
  <g>
    <rect x="-33" y="-1.7" width="66" height="3.4" rx="1.7" />
    {[-1, 1].map((s) => <g key={s} transform={`scale(${s} 1)`}><rect x="17" y="-11.5" width="5.6" height="23" rx="1.8" /><rect x="24" y="-8" width="4.4" height="16" rx="1.6" /></g>)}
  </g>
);

/** The app's own mark, a dumbbell with ears and a tail. */
const Mis = () => (
  <g transform="translate(-1 1) scale(.74) translate(-52 -50.5)">
    <circle cx="17" cy="33" r="7.5" /><circle cx="33" cy="33" r="7.5" />
    <rect x="13" y="36" width="24" height="30" rx="7" /><rect x="37" y="47" width="26" height="8" /><rect x="63" y="36" width="24" height="30" rx="7" />
    <path d="M87 58c9 1 10 13 2 15" {...potez} strokeWidth="4" />
  </g>
);

/** A laurel with seven leaves on each side, one for every day of a full week. */
const Lovor = ({ t }: { t: string }) => (
  <g>
    {[-1, 1].map((s) => (
      <g key={s} transform={`scale(${s} 1)`}>
        <path d="M2 29 A29 29 0 0 0 20 -21" {...potez} strokeWidth="1.6" />
        {Array.from({ length: 7 }, (_, i) => {
          const kut = 1.36 - i * 0.345, van = i % 2 ? 1 : -1;
          const [x, y] = krug(29 + van * 2.6, kut);
          return <ellipse key={i} rx="2.7" ry="6.4" transform={`translate(${x} ${y}) rotate(${((kut * 180) / Math.PI + van * 24).toFixed(1)})`} />;
        })}
      </g>
    ))}
    <Broj t={t} vel={t.length > 2 ? 25 : t.length > 1 ? 31 : 36} />
  </g>
);

/** A chain closed into a ring: a streak holds as long as no week is missing. */
const Lanac = ({ t }: { t: string }) => (
  <g>
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 45}) translate(0 -26.5)`}>
        {i % 2 ? <rect x="-9.6" y="-1.9" width="19.2" height="3.8" rx="1.9" /> : <rect x="-8.6" y="-4.6" width="17.2" height="9.2" rx="4.6" {...potez} strokeWidth="3.4" />}
      </g>
    ))}
    <Broj t={t} vel={t.length > 1 ? 27 : 31} />
  </g>
);

/** Chin over the bar, feet off the floor. */
const Zgib = () => (
  <g>
    <path d="M-30 29 V-16 H30 V29 M-34 29 H-26 M26 29 H34" {...potez} strokeWidth="3.6" />
    <circle cx="0" cy="-25" r="6.4" />
    {[-1, 1].map((s) => (
      <g key={s} transform={`scale(${s} 1)`} {...potez}>
        <path d="M7.5 -7.5 L17 1 L15.5 -15" strokeWidth="5" /><path d="M13.6 -17.4 h4" strokeWidth="5.6" />
        <path d="M3.4 10 L5.4 18.5" strokeWidth="6" /><path d="M5.4 18.5 L2.2 22.5" strokeWidth="4.6" />
      </g>
    ))}
    <path d="M-10 -10 Q0 -14 10 -10 L6 11 L-6 11 Z" />
  </g>
);

/** Warm before the first set: a kettlebell that is also a kettle. */
const Kotao = () => (
  <g>
    <path d="M-9.5 4 C-15 -9 -8 -11.5 0 -11.5 S15 -9 9.5 4" {...potez} strokeWidth="5.6" />
    <path d="M0 -1 C10.5 -1 16.5 6.5 16.5 14.5 C16.5 21 13.5 26 10 29 L-10 29 C-13.5 26 -16.5 21 -16.5 14.5 C-16.5 6.5 -10.5 -1 0 -1 Z" />
    {[-9, 0, 9].map((x, i) => <path key={x} d={`M${x} ${i === 1 ? -18 : -17} q-3.4 -3.4 0 -6.8 t0 -6.8`} {...potez} strokeWidth="3" />)}
  </g>
);

/** What is struck on the coin. The first badges people win have a drawing of their own, the rest a number or a sign. */
function motiv(z: Znacka): ReactNode {
  const n = Number(/_(\d+)$/.exec(z.id)?.[1]);
  if (z.id === 'prvi_trening') return <Mis />;
  if (z.id === 'prvi_tjedan') return <Lovor t="7" />;
  if (z.id.startsWith('niz_')) return <Lanac t={String(n)} />;
  if (z.id === 'treninga_10') return <g transform="scale(1.02)"><g transform="rotate(45)"><Sipka /></g><g transform="rotate(-45)"><Sipka /></g></g>;
  if (z.id.startsWith('treninga_')) return <Lovor t={String(n)} />;
  if (z.ikona === 'zgib') return <Zgib />;
  if (z.id === 'uvijek_zagrijan') return <Kotao />;
  if (z.id === 'dvostruko_mrtvo') return <g>{[-14, 14].map((y) => <g key={y} transform={`translate(0 ${y})`}><Sipka /></g>)}</g>;
  if (z.ikona === 'sipka') return n ? <g><g transform="translate(0 -15) scale(.9)"><Sipka /></g><Broj t={String(n)} vel={32} y={14} /></g> : <Sipka />;
  if (z.id.startsWith('zbroj_')) return <g><Broj t={String(n)} vel={35} y={-5} /><Broj t="KG" vel={14} y={22} /></g>;
  if (z.ikona === 'broj') return <Broj t={z.tekstIkone ?? ''} vel={(z.tekstIkone ?? '').length > 2 ? 33 : 42} />;
  return <g transform="scale(2.1) translate(-12 -12)"><path d={putIkone(z.ikona)} {...potez} strokeWidth="2" /></g>;
}

const REBRA = Array.from({ length: 72 }, (_, i) => { const k = (i / 72) * Math.PI * 2, [a, b] = krug(47.4, k), [c, d] = krug(49.6, k); return `M${a} ${b}L${c} ${d}`; }).join('');
const PERLE = Array.from({ length: 52 }, (_, i) => krug(42.4, (i / 52) * Math.PI * 2));

/** One face of a coin: the milled edge, a raised rim with beads inside it, and the relief. */
function Lice({ k, prazan, sitan, natpis, children }: { k: Kov; prazan?: boolean; sitan: boolean; natpis?: [string, string]; children: ReactNode }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="-50 -50 100 100" width="100%" height="100%" aria-hidden="true">
      <circle r="50" fill={k.rub} />
      <path d={REBRA} stroke={k.tamno} strokeWidth="1.1" opacity=".55" />
      <circle r="46.4" fill={prazan ? 'var(--surface)' : k.polje} stroke={prazan ? k.rub : k.svijetlo} strokeWidth="1.4" />
      {!sitan && !prazan && PERLE.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.15" fill={k.vrh} />)}
      {natpis && !prazan && (
        <g fill={k.svijetlo} fontFamily="Anton, Impact, sans-serif" fontSize="6.6" letterSpacing="1.5" textAnchor="middle">
          <path id={`g${id}`} d="M-34.2 0 A34.2 34.2 0 0 1 34.2 0" fill="none" /><path id={`d${id}`} d="M-38.6 0 A38.6 38.6 0 0 0 38.6 0" fill="none" />
          <text><textPath href={`#g${id}`} startOffset="50%">{natpis[0]}</textPath></text>
          <text><textPath href={`#d${id}`} startOffset="50%">{natpis[1]}</textPath></text>
        </g>
      )}
      <g transform={natpis && !prazan ? 'scale(.8)' : 'scale(1.1)'} fill="currentColor">
        {prazan ? <g color="var(--text2)">{children}</g> : (
          <>
            <g color={k.tamno} transform="translate(1.1 1.3)">{children}</g>
            <g color={k.svijetlo} transform="translate(-.8 -.9)">{children}</g>
            <g color={k.vrh}>{children}</g>
          </>
        )}
      </g>
    </svg>
  );
}

/**
 * A badge as a struck coin in the metal of its rarity. A locked one is a blank with the motif only marked on it, and a
 * ring around it fills with the progress towards unlocking. Up close it carries the mint's name and the year it was won.
 * Diamond has a rainbow rim and a star. They stand still, and move only when the badge is won or the coin is spun.
 */
export function Medalja({ z, velicina = 56, zakljucana = false, napredak, sjaj = false, godina }: {
  z: Znacka; velicina?: number; zakljucana?: boolean; napredak?: number; sjaj?: boolean; godina?: number;
}) {
  const razina = razinaZnacke(z.id);
  return (
    <span className={`medalja${sjaj ? ' sjaj' : ''}${razina === 'dijamant' && !zakljucana ? ' dijamant' : ''}`} style={{ width: velicina, height: velicina }} aria-hidden="true">
      {zakljucana && napredak !== undefined && napredak > 0 && (
        <span className="medalja-napredak" style={{ '--p': `${Math.min(1, napredak) * 360}deg` } as CSSProperties} />
      )}
      <Lice k={KOV[razina]} prazan={zakljucana} sitan={velicina < 50} natpis={velicina >= 90 && godina ? ['MUSCULUS', String(godina)] : undefined}>{motiv(z)}</Lice>
      {razina === 'dijamant' && !zakljucana && <span className="medalja-zvijezda" />}
    </span>
  );
}

/** The other side of every coin: the app's mark. */
export function Nalicje({ z, velicina }: { z: Znacka; velicina: number }) {
  return <span className={`medalja${razinaZnacke(z.id) === 'dijamant' ? ' dijamant' : ''}`} style={{ width: velicina, height: velicina }} aria-hidden="true"><Lice k={KOV[razinaZnacke(z.id)]} sitan={false}><Mis /></Lice></span>;
}
