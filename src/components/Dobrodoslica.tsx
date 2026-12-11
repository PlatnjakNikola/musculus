import { useEffect, useState, type CSSProperties } from 'react';
import { RANG_NAZIVI, RANGOVI } from '../lib/rang';
import { RankIcon } from './RankIcon';

const BOJE = ['#CD8550', '#B9C3D0', '#F2C230', '#66CDD6', '#2DBE7E', '#8B79FF', '#E0384F'];
const R = 74;
const OPSEG = 2 * Math.PI * R;
const RAZMAK = 7;
const ODSJECAK = OPSEG / RANGOVI.length - RAZMAK;

/**
 * The very first screen: the ranks climb from Bronze to Champion under a spotlight, then the line that stays with
 * you. Always dark, like a stage. Without motion (reduced motion) it opens straight on Champion.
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
      if (n < RANGOVI.length - 1) t = window.setTimeout(korak, 200 + n * 40);
    };
    t = window.setTimeout(korak, 450);
    return () => clearTimeout(t);
  }, [mirno]);

  // The phone's status bar matches the stage while this screen is up.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const prije = meta?.getAttribute('content');
    meta?.setAttribute('content', '#09090B');
    return () => { if (prije) meta?.setAttribute('content', prije); };
  }, []);

  const rang = RANGOVI[i];
  const prvak = i === RANGOVI.length - 1;

  return (
    <main className="dd">
      <div className="dd-pozadina" aria-hidden="true">
        <span className="dd-reflektor" />
        <span className="dd-dim a" /><span className="dd-dim b" />
        {Array.from({ length: 14 }, (_, k) => <span key={k} className="dd-iskra" style={{ '--x': `${(k * 37) % 100}%`, '--d': `${(k * 0.73) % 6}s`, '--t': `${6 + (k % 5)}s` } as CSSProperties} />)}
        <span className="dd-zrno" />
      </div>

      <div className="dd-vrh">
        <span className="dd-ime">Musculus</span>
        <span className="dd-lat">Latin for muscle.<br />Literally: little mouse.</span>
      </div>

      <div className="dd-scena" aria-hidden="true">
        <svg className="dd-prsten" viewBox="0 0 180 180">
          {RANGOVI.map((r, k) => (
            <circle key={r} cx="90" cy="90" r={R} fill="none" stroke={k <= i ? BOJE[k] : 'rgba(242,238,230,.1)'} strokeWidth="5" strokeLinecap="round"
              strokeDasharray={`${ODSJECAK} ${OPSEG - ODSJECAK}`} strokeDashoffset={-(k * (ODSJECAK + RAZMAK)) + OPSEG / 4 - RAZMAK / 2}
              style={{ transition: 'stroke .25s ease', filter: k <= i ? `drop-shadow(0 0 6px ${BOJE[k]})` : undefined }} />
          ))}
        </svg>
        <span className={`dd-sjaj${prvak ? ' prvak' : ''}`} style={{ '--boja': BOJE[i] } as CSSProperties} />
        {prvak && !mirno && <span className="dd-val" />}
        <span key={rang} className="dd-grb"><RankIcon rang={rang} size={104} /></span>
      </div>
      <div className="dd-rang" aria-hidden="true">
        <span key={rang} className="dd-rang-ime" style={{ color: BOJE[i] }}>{RANG_NAZIVI[rang]}</span>
        <span className="dd-rang-br">{i + 1} / {RANGOVI.length}</span>
      </div>

      <h1 className="dd-naslov">
        <span className="dd-red"><span style={{ '--k': 0 } as CSSProperties}>Heavy things</span></span>
        <span className="dd-red"><span style={{ '--k': 1 } as CSSProperties}>don&apos;t lift</span></span>
        <span className="dd-red"><span className="dd-obrub" style={{ '--k': 2 } as CSSProperties}>themselves.</span></span>
      </h1>
      <p className="dd-punch">We checked.<svg viewBox="0 0 150 14" aria-hidden="true"><path d="M3 9c28-5 62-7 96-5 14 1 31 2 48 4" /></svg></p>

      <p className="dd-opis">Log every set and climb seven ranks, from Bronze to Champion. Scored for your bodyweight, sex and age, so it&apos;s fair for everyone.</p>

      <div className="dd-dno">
        <button type="button" className="dd-start" onClick={onStart}>
          <span>Start</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dd-sitno">8 quick questions · your data stays on this phone</span>
        {/* On a new phone the backup brings everything back, so there is nothing to answer. */}
        <button type="button" className="dd-kopija" onClick={onKopija}>Have a backup? Restore it</button>
        {greska && <p role="alert" className="dd-greska">{greska}</p>}
      </div>
    </main>
  );
}
