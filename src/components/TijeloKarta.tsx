import { NAZIV_MISICA } from '../data/vjezbe';
import { stanjeVolumena, type StanjeVolumena } from '../lib/volumen';
import type { Misic } from '../types';

/** Muscle regions as ellipses on a simple figure, mirrored left and right: [muscle, cx, cy, rx, ry]. */
type Regija = [Misic, number, number, number, number];

const SPRIJEDA: Regija[] = [
  ['bocno_rame', 50, 84, 8, 13], ['prednje_rame', 63, 78, 12, 11],
  ['prsa', 84, 100, 18, 14],
  ['biceps', 50, 122, 8, 18], ['podlaktice', 45, 166, 7, 22],
  ['kosi', 78, 148, 7, 22],
  ['abduktori', 70, 202, 6, 14], ['kvadriceps', 84, 240, 13, 38], ['aduktori', 95, 222, 5, 22],
  ['listovi', 84, 322, 9, 30]
];
const STRAGA: Regija[] = [
  ['straznje_rame', 62, 80, 11, 10], ['triceps', 50, 120, 8, 18], ['podlaktice', 45, 166, 7, 22],
  ['lats', 81, 126, 13, 28], ['donja_ledja', 92, 166, 9, 13],
  ['gluteus', 87, 202, 14, 15], ['loza', 85, 252, 12, 32], ['listovi', 85, 320, 11, 28]
];
/** Regions in the middle of the body, drawn once: [muscle, x, y, width, height]. */
const SREDINA_SPRIJEDA: [Misic, number, number, number, number][] = [['trbuh', 89, 116, 22, 62]];
const SREDINA_STRAGA: [Misic, number, number, number, number][] = [['gornja_ledja', 74, 70, 52, 34]];

export const BOJA_VOLUMENA: Record<StanjeVolumena, string> = {
  nista: 'var(--track)',
  malo: 'color-mix(in srgb, var(--primary) 40%, var(--track))',
  taman: 'var(--primary)',
  puno: 'var(--reward)'
};

/** The outline both views share: head, torso, arms and legs as soft shapes. */
function Obris() {
  return (
    <g fill="var(--surface)" stroke="var(--border)" strokeWidth="1.5">
      <circle cx="100" cy="30" r="17" />
      <path d="M58 66 Q100 52 142 66 L150 110 Q146 140 136 170 L132 196 Q100 210 68 196 L64 170 Q54 140 50 110 Z" />
      <path d="M44 86 Q38 130 40 190 L52 190 Q56 140 60 96 Z" />
      <path d="M156 86 Q162 130 160 190 L148 190 Q144 140 140 96 Z" />
      <path d="M70 196 Q68 270 74 352 L94 352 Q98 280 100 210 Q102 280 106 352 L126 352 Q132 270 130 196 Z" />
    </g>
  );
}

function Pogled({ naslov, regije, sredina, boja, opis }: {
  naslov: string; regije: Regija[]; sredina: [Misic, number, number, number, number][]; boja: (m: Misic) => string; opis: (m: Misic) => string;
}) {
  return (
    <figure style={{ margin: 0, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <svg viewBox="0 0 200 360" width="100%" style={{ maxWidth: 170 }} role="img" aria-label={`${naslov}: ${[...new Set([...regije.map((r) => r[0]), ...sredina.map((r) => r[0])])].map(opis).join(', ')}`}>
        <Obris />
        {regije.flatMap(([m, cx, cy, rx, ry]) => [
          <ellipse key={`${m}-l-${cx}`} cx={cx} cy={cy} rx={rx} ry={ry} fill={boja(m)} opacity={0.92}><title>{opis(m)}</title></ellipse>,
          <ellipse key={`${m}-d-${cx}`} cx={200 - cx} cy={cy} rx={rx} ry={ry} fill={boja(m)} opacity={0.92}><title>{opis(m)}</title></ellipse>
        ])}
        {sredina.map(([m, x, y, w, h]) => <rect key={m} x={x} y={y} width={w} height={h} rx={9} fill={boja(m)} opacity={0.92}><title>{opis(m)}</title></rect>)}
      </svg>
      <figcaption className="sporedno mali">{naslov}</figcaption>
    </figure>
  );
}

/** Front and back of a body, each muscle coloured by `boja`, with a legend of what the colours mean. */
export function TijeloKarta({ boja, opis, legenda }: { boja: (m: Misic) => string; opis: (m: Misic) => string; legenda: [string, string][] }) {
  return (
    <div className="stup" style={{ gap: 8 }}>
      <div className="red" style={{ gap: 8, alignItems: 'flex-start' }}>
        <Pogled naslov="Front" regije={SPRIJEDA} sredina={SREDINA_SPRIJEDA} boja={boja} opis={opis} />
        <Pogled naslov="Back" regije={STRAGA} sredina={SREDINA_STRAGA} boja={boja} opis={opis} />
      </div>
      <div className="red" style={{ gap: '6px 12px', flexWrap: 'wrap', justifyContent: 'center', fontSize: 12, color: 'var(--text2)' }}>
        {legenda.map(([b, n]) => (
          <span key={n} className="red" style={{ gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: b }} />{n}</span>
        ))}
      </div>
    </div>
  );
}

/** Sets a muscle got in a week against what it needs. */
export const kartaVolumena = (tjedno: Partial<Record<Misic, number>>) => ({
  boja: (m: Misic) => BOJA_VOLUMENA[stanjeVolumena(m, tjedno[m] ?? 0)],
  opis: (m: Misic) => { const n = Math.round((tjedno[m] ?? 0) * 2) / 2; return `${NAZIV_MISICA[m]}: ${n} ${n === 1 ? 'set' : 'sets'}`; },
  legenda: ([['nista', 'None'], ['malo', 'Under target'], ['taman', 'On target'], ['puno', 'Above target']] as [StanjeVolumena, string][])
    .map(([s, n]) => [BOJA_VOLUMENA[s], n] as [string, string])
});
