import { Fragment, useMemo, useState } from 'react';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { RANG_KATEGORIJE } from '../lib/analiza';
import { RANG_NAZIVI, rangIzBodova, STUPNJEVI } from '../lib/rang';
import { povijestRanga } from '../lib/rangCilj';
import { serijeGotovih } from '../stanje';
import type { RangKategorija } from '../types';
import { BOJA_RANGA, ISPUNA_RANGA, RankIcon } from './RankIcon';

const W = 320;
const LIJEVO = 54;
const mjesec = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: '2-digit' }) });

/** Where the rank has been: a line over bands in the ranks' own colours, for the overall rank or one group, close up. */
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
      <h2>Rank over time</h2>
      <div className="cipovi klizni" role="group" aria-label="Which rank">
        {imaUkupno && <button type="button" className="cip" aria-pressed={sto === 'ukupno'} onClick={() => setSto('ukupno')}>Overall</button>}
        {skupine.map((k) => <button key={k} type="button" className="cip" aria-pressed={sto === k} onClick={() => setSto(k)}>{KATEGORIJE_NAZIVI[k]}</button>)}
      </div>
      {tocke.length > 1 && <Crta tocke={tocke} opis={opis()} />}
      {tocke.length < 2 && <span className="sporedno">{opis()}</span>}
    </section>
  );
}

/** Up to this many steps are drawn one by one; years of climbing show whole ranks. */
const NAJVISE_KORAKA = 6;

function Crta({ tocke, opis }: { tocke: { datum: Date; b: number }[]; opis: string }) {
  // Close up: the rank you're in with its three steps, and only as much more as the line has been through.
  const [dno, vrh] = [Math.min(...tocke.map((t) => t.b)), Math.max(...tocke.map((t) => t.b))];
  const sad = Math.floor(Math.floor(tocke.at(-1)!.b) / 3) * 3;
  const [odKoraka, doKoraka] = [Math.min(sad, Math.floor(dno)), Math.max(sad + 3, Math.floor(vrh) + 1)];
  const poRangu = doKoraka - odKoraka > NAJVISE_KORAKA;
  const korak = poRangu ? 3 : 1;
  const od = poRangu ? Math.floor(odKoraka / 3) * 3 : odKoraka;
  const n = Math.ceil((doKoraka - od) / korak);
  const pojas = Math.max(32, 160 / n);
  const H = pojas * n;
  const [t0, t1] = [tocke[0].datum.getTime(), tocke.at(-1)!.datum.getTime()];
  const x = (d: Date) => LIJEVO + 8 + ((d.getTime() - t0) / (t1 - t0)) * (W - LIJEVO - 20);
  const y = (b: number) => H - ((b - od) / (n * korak)) * H;
  const put = tocke.map((t, i) => `${i ? 'L' : 'M'}${x(t.datum).toFixed(1)} ${y(t.b).toFixed(1)}`).join(' ');
  const zadnja = tocke.at(-1)!;
  // A step nobody had taken before: the days worth remembering.
  let najbolje = Math.floor(tocke[0].b);
  const novi = tocke.slice(1).filter((t) => { const k = Math.floor(t.b); if (k <= najbolje) return false; najbolje = k; return true; });
  const visina = (i: number) => `${((H - (i + 0.5) * pojas) / (H + 20)) * 100}%`;
  const pojasevi = Array.from({ length: n }, (_, i) => rangIzBodova(od + i * korak));
  return (
    <div className="stup" style={{ gap: 8 }}>
      <div className="graf-ranga" role="img" aria-label={opis}>
        <svg viewBox={`0 0 ${W} ${H + 20}`} width="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
          {pojasevi.map((r, i) => <rect key={i} x={LIJEVO} y={H - (i + 1) * pojas} width={W - LIJEVO} height={pojas} fill={ISPUNA_RANGA[r.rang]} opacity={i % 2 ? 0.22 : 0.12} />)}
          <path d={put} fill="none" stroke="var(--text)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          {novi.map((t) => <circle key={t.datum.getTime()} cx={x(t.datum)} cy={y(t.b)} r="5" fill="var(--gold-fill)" stroke="var(--surface)" strokeWidth="2" />)}
          <circle cx={x(zadnja.datum)} cy={y(zadnja.b)} r="6" fill={BOJA_RANGA[rangIzBodova(zadnja.b).rang]} stroke="var(--surface)" strokeWidth="2.5" />
          <text x={LIJEVO} y={H + 16} fontSize="12" fill="var(--text2)">{mjesec(tocke[0].datum)}</text>
          <text x={W} y={H + 16} fontSize="12" textAnchor="end" fill="var(--text2)">Now</text>
        </svg>
        {/* A crest once for its whole rank, a numeral for each of its steps. */}
        {pojasevi.map((r, i) => {
          const isti = pojasevi.map((x, j) => (x.rang === r.rang ? j : -1)).filter((j) => j >= 0);
          const sredina = (isti[0] + isti.at(-1)!) / 2;
          return (
            <Fragment key={i}>
              {isti[0] === i && <span className="graf-ranga-grb" style={{ top: visina(sredina) }} title={RANG_NAZIVI[r.rang]}><RankIcon rang={r.rang} size={28} /></span>}
              {!poRangu && <b className="graf-ranga-grb" style={{ left: 36, top: visina(i) }}>{STUPNJEVI[r.stupanj]}</b>}
            </Fragment>
          );
        })}
      </div>
      {novi.length > 0 && <span className="graf-kljuc"><i aria-hidden="true" />New best</span>}
    </div>
  );
}
