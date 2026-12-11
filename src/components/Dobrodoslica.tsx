import { useEffect, useState, type CSSProperties } from 'react';
import { RANG_NAZIVI, RANGOVI } from '../lib/rang';
import { BOJA_RANGA, RankIcon } from './RankIcon';

// The ring around the emblem: one flat segment per rank, in the rank's own colour once it is reached.
const BOJE = ['#CD8550', '#B9C3D0', '#F2C230', '#66CDD6', '#2DBE7E', '#8B79FF', '#E0384F'];
const R = 76;
const OPSEG = 2 * Math.PI * R;
const RAZMAK = 8;
const ODSJECAK = OPSEG / RANGOVI.length - RAZMAK;

/**
 * The very first screen, in the app's paper, ink and ember: what the name means, a big emblem climbing the seven
 * ranks inside a ring, and the line that stays with you. Without motion (reduced motion) it opens on Champion.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const mirno = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(mirno ? RANGOVI.length - 1 : 0);

  useEffect(() => {
    if (mirno) return;
    let n = 0;
    let t: number;
    const korak = () => {
      n += 1;
      setI(n);
      // Each rank a little slower than the last, so the climb lands on Champion with weight.
      if (n < RANGOVI.length - 1) t = window.setTimeout(korak, 190 + n * 40);
    };
    t = window.setTimeout(korak, 600);
    return () => clearTimeout(t);
  }, [mirno]);

  const rang = RANGOVI[i];
  const prvak = i === RANGOVI.length - 1;
  const k = (n: number) => ({ '--k': n }) as CSSProperties;

  return (
    <main className="dd">
      <div className="citat-pozadina" aria-hidden="true"><span className="a" /><span className="b" /><span className="dd-zrno" /></div>

      <header className="dd-vrh">
        <span className="dd-ime"><img src="/favicon.svg" alt="" width="34" height="34" />Musculus</span>
        <span className="dd-naljepnica">No account needed</span>
      </header>
      <p className="dd-latinski"><span className="dd-rijec">mus·cu·lus</span> <i>Latin.</i> A muscle. Literally: a little mouse.</p>

      <div className="dd-scena" aria-hidden="true">
        <svg className="dd-prsten" viewBox="0 0 180 180">
          <circle cx="90" cy="90" r="60" fill="none" className="dd-prsten-unutra" />
          {RANGOVI.map((r, n) => (
            <circle key={r} cx="90" cy="90" r={R} fill="none" stroke={n <= i ? BOJE[n] : 'currentColor'} strokeOpacity={n <= i ? 1 : 0.12} strokeWidth="7"
              strokeDasharray={`${ODSJECAK} ${OPSEG - ODSJECAK}`} strokeDashoffset={-(n * (ODSJECAK + RAZMAK)) + OPSEG / 4 - RAZMAK / 2}
              style={{ transition: 'stroke .2s ease, stroke-opacity .2s ease' }} />
          ))}
        </svg>
        {prvak && !mirno && <span className="dd-val" />}
        <span key={rang} className={`dd-grb${prvak ? ' prvak' : ''}`}><RankIcon rang={rang} size={100} /></span>
      </div>
      <div className="dd-rang" aria-hidden="true">
        <span key={rang} className="dd-rang-ime" style={{ color: BOJA_RANGA[rang] }}>{RANG_NAZIVI[rang]}</span>
        <span className="dd-rang-br">{i + 1} of {RANGOVI.length}</span>
      </div>

      <h1 className="dd-naslov">
        <span className="dd-red"><span style={k(0)}>Heavy things</span></span>
        <span className="dd-red"><span style={k(1)}>don&apos;t lift</span></span>
        <span className="dd-red"><span className="dd-zar" style={k(2)}>themselves.</span></span>
      </h1>
      <p className="dd-punch">We checked.<svg viewBox="0 0 150 14" aria-hidden="true"><path d="M3 9c28-5 62-7 96-5 14 1 31 2 48 4" /></svg></p>

      <p className="dd-opis">Log every set and climb from Bronze to Champion, scored fairly for your bodyweight, sex and age.</p>

      <div className="dd-dno">
        <button type="button" className="dd-start" onClick={onStart}>
          <span>Start</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dd-sitno">8 quick questions, then your plan. Everything stays on this phone.</span>
        {/* On a new phone the backup brings everything back, so there is nothing to answer. */}
        <button type="button" className="dd-kopija" onClick={onKopija}>Have a backup? Restore it</button>
        {greska && <p role="alert" className="dd-greska">{greska}</p>}
      </div>
    </main>
  );
}
