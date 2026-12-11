import { useEffect, useState, type CSSProperties } from 'react';
import { RANGOVI } from '../lib/rang';
import { RankIcon } from './RankIcon';

/**
 * The very first screen, set like a printed poster in the same paper-and-ink look as the quote of the day: what the
 * name means, the seven ranks lighting up one after another, and the line that stays with you.
 * Without motion (reduced motion) it opens with every rank lit.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const mirno = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [i, setI] = useState(mirno ? RANGOVI.length - 1 : -1);

  useEffect(() => {
    if (mirno) return;
    let n = -1;
    let t: number;
    const korak = () => {
      n += 1;
      setI(n);
      // Each rank a little slower than the last, so the climb lands on Champion with weight.
      if (n < RANGOVI.length - 1) t = window.setTimeout(korak, 170 + n * 35);
    };
    t = window.setTimeout(korak, 650);
    return () => clearTimeout(t);
  }, [mirno]);

  const red = (k: number) => ({ '--k': k }) as CSSProperties;

  return (
    <main className="dd">
      <div className="citat-pozadina" aria-hidden="true"><span className="a" /><span className="b" /><span className="dd-zrno" /></div>

      <header className="dd-vrh">
        <span className="dd-ime"><img src="/favicon.svg" alt="" width="30" height="30" />Musculus</span>
        <span className="dd-naljepnica">No account needed</span>
      </header>

      <section className="dd-rjecnik" aria-label="Musculus: Latin, noun. 1. A muscle. 2. Literally, a little mouse.">
        <p className="dd-natuknica" aria-hidden="true">
          <span className="dd-rijec">{['mus', 'cu', 'lus'].map((s, k) => <span key={s} style={red(k)}>{k ? '·' : ''}{s}</span>)}</span>
          <span className="dd-vrsta">Latin, noun</span>
        </p>
        <ol className="dd-znacenja" aria-hidden="true">
          <li style={red(0)}><b>1</b><span>a muscle.</span></li>
          <li style={red(1)}><b>2</b><span><em>literally:</em> a little mouse.</span></li>
        </ol>
      </section>

      <div className="dd-ljestve" aria-hidden="true">
        <div className="dd-stitovi">
          {RANGOVI.map((r, k) => (
            <span key={r} className={`dd-stit${k <= i ? ' da' : ''}${k === i ? ' sad' : ''}`}><RankIcon rang={r} size={34} /></span>
          ))}
        </div>
        <div className="dd-ravnalo">
          {RANGOVI.map((r) => <span key={r} />)}
          <i style={{ left: `${((Math.max(i, 0) + 0.5) / RANGOVI.length) * 100}%`, opacity: i < 0 ? 0 : 1 }} />
        </div>
        <div className="dd-ljestve-oznake"><span>Bronze</span><span>Seven ranks</span><span>Champion</span></div>
      </div>

      <h1 className="dd-naslov">
        <span className="dd-red"><span style={red(0)}>Heavy things</span></span>
        <span className="dd-red"><span style={red(1)}>don&apos;t lift</span></span>
        <span className="dd-red"><span className="dd-zar" style={red(2)}>themselves.</span></span>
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
