import { useMemo, useState } from 'react';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { RANG_KATEGORIJE } from '../lib/analiza';
import { RANG_NAZIVI, RANGOVI, rangIzBodova } from '../lib/rang';
import { povijestRanga } from '../lib/rangCilj';
import { serijeGotovih } from '../stanje';
import type { RangKategorija } from '../types';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from './RankIcon';

const W = 320;
const LIJEVO = 34;
const mjesec = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: '2-digit' }) });

/** Where the rank has been: a line over bands in the ranks' own colours, for the overall rank or one group. */
export function GrafRanga() {
  const { p } = useStanje();
  const [odabrano, setSto] = useState<'ukupno' | RangKategorija | null>(null);
  const povijest = useMemo(() => povijestRanga(serijeGotovih(p), p.vjezbe, p.profil, p.mjerenja), [p]);
  const skupine = RANG_KATEGORIJE.filter((k) => povijest.some((t) => t.kategorije[k] !== undefined));
  const crta = (k: 'ukupno' | RangKategorija) => povijest.flatMap((t) => { const b = k === 'ukupno' ? t.ukupno : t.kategorije[k]; return b === null || b === undefined ? [] : [{ datum: t.datum, b }]; });
  const imaUkupno = crta('ukupno').length > 0;
  // Opens on the overall rank, or on the group with the longest line until there is one.
  const sto = odabrano ?? (crta('ukupno').length > 1 || !skupine.length ? 'ukupno' : [...skupine].sort((a, b) => crta(b).length - crta(a).length)[0]);
  const tocke = crta(sto);
  // One point is not a story yet; with nothing at all the card stays away.
  if (!povijest.some((t, i) => i > 0 && t.ukupno !== null) && skupine.length === 0) return null;

  const opis = () => {
    if (tocke.length < 2) return 'The line starts after a week or two of training.';
    const [prva, zadnja] = [rangIzBodova(tocke[0].b), rangIzBodova(tocke.at(-1)!.b)];
    const vrh = tocke.reduce((a, t) => (t.b > a.b ? t : a));
    const od = `${prva.naziv} in ${tocke[0].datum.toLocaleDateString('en-GB', { month: 'long' })}`;
    if (prva.naziv === zadnja.naziv) return `${zadnja.naziv} since ${tocke[0].datum.toLocaleDateString('en-GB', { month: 'long' })}.`;
    return `From ${od} to ${zadnja.naziv} now.${Math.floor(vrh.b) > Math.floor(tocke.at(-1)!.b) ? ` Best so far: ${rangIzBodova(vrh.b).naziv}.` : ''}`;
  };
  return (
    <section className="kartica" style={{ gap: 12 }}>
      <h2 style={{ fontSize: 18 }}>Your rank over time</h2>
      <div className="cipovi klizni" role="group" aria-label="Which rank">
        {imaUkupno && <button type="button" className="cip" aria-pressed={sto === 'ukupno'} onClick={() => setSto('ukupno')}>Overall</button>}
        {skupine.map((k) => <button key={k} type="button" className="cip" aria-pressed={sto === k} onClick={() => setSto(k)}>{KATEGORIJE_NAZIVI[k]}</button>)}
      </div>
      {tocke.length > 1 && <Crta tocke={tocke} opis={opis()} />}
      <span className="sporedno">{opis()}</span>
    </section>
  );
}

function Crta({ tocke, opis }: { tocke: { datum: Date; b: number }[]; opis: string }) {
  // Whole ranks only, at least two of them, so a small step never looks like a cliff.
  let od = Math.floor(Math.min(...tocke.map((t) => t.b)) / 3);
  const doRanga = Math.min(RANGOVI.length, Math.max(od + 2, Math.floor(Math.max(...tocke.map((t) => t.b)) / 3) + 1));
  od = Math.max(0, Math.min(od, doRanga - 2));
  const n = doRanga - od;
  const pojas = Math.max(38, 190 / n);
  const H = pojas * n;
  const [t0, t1] = [tocke[0].datum.getTime(), tocke.at(-1)!.datum.getTime()];
  const x = (d: Date) => LIJEVO + 6 + ((d.getTime() - t0) / (t1 - t0)) * (W - LIJEVO - 18);
  const y = (b: number) => H - ((b - od * 3) / (n * 3)) * H;
  const put = tocke.map((t, i) => `${i ? 'L' : 'M'}${x(t.datum).toFixed(1)} ${y(t.b).toFixed(1)}`).join(' ');
  const zadnja = tocke.at(-1)!;
  const rang = rangIzBodova(zadnja.b).rang;
  return (
    <div className="graf-ranga" role="img" aria-label={opis}>
      <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
        {Array.from({ length: n }, (_, i) => {
          const r = RANGOVI[od + i];
          return <rect key={r} x={LIJEVO} y={H - (i + 1) * pojas} width={W - LIJEVO} height={pojas} fill={ISPUNA_RANGA[r]} opacity={i % 2 ? 0.16 : 0.1} />;
        })}
        {Array.from({ length: n - 1 }, (_, i) => <line key={i} x1={LIJEVO} x2={W} y1={H - (i + 1) * pojas} y2={H - (i + 1) * pojas} stroke="var(--border)" />)}
        <path d={`${put} L${x(zadnja.datum).toFixed(1)} ${H} L${x(tocke[0].datum).toFixed(1)} ${H} Z`} fill="var(--text)" opacity=".05" />
        <path d={put} fill="none" stroke="var(--text)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(zadnja.datum)} cy={y(zadnja.b)} r="6" fill={BOJA_RANGA[rang]} stroke="var(--surface)" strokeWidth="2.5" />
        <text x={LIJEVO} y={H + 16} fontSize="12.5" fill="var(--text2)">{mjesec(tocke[0].datum)}</text>
        <text x={W} y={H + 16} fontSize="12.5" textAnchor="end" fill="var(--text2)">Now</text>
      </svg>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="graf-ranga-grb" style={{ top: `${((H - (i + 0.5) * pojas) / (H + 20)) * 100}%` }} title={RANG_NAZIVI[RANGOVI[od + i]]}><RankIcon rang={RANGOVI[od + i]} size={26} /></span>
      ))}
    </div>
  );
}
