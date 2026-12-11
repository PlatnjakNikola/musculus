import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RANG_NAZIVI, RANGOVI } from '../lib/rang';
import { BOJA_RANGA, RankIcon } from './RankIcon';

// The ring around the emblem: one flat segment per rank, in the rank's own colour once the sweep reaches it.
const BOJE = ['#CD8550', '#B9C3D0', '#F2C230', '#66CDD6', '#2DBE7E', '#8B79FF', '#E0384F'];
const R = 76;
const OPSEG = 2 * Math.PI * R;
const RAZMAK = 8;
const ODSJECAK = OPSEG / RANGOVI.length - RAZMAK;
const ZADNJI = RANGOVI.length - 1;
// The climb: a short pause, then one smooth sweep that starts gently and lands softly on Champion.
const KASNI = 450;
const TRAJANJE = 3000;
// Ease-in-out on a sine: gentle at both ends without rushing the middle ranks.
const glatko = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;

/**
 * The very first screen, in the app's paper, ink and ember: what the name means, a big emblem climbing the seven
 * ranks inside a ring, and the line that stays with you. Without motion (reduced motion) it opens on Champion.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const mirno = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [gotovo, setGotovo] = useState(mirno);
  const maska = useRef<SVGCircleElement>(null);
  const grbovi = useRef<(HTMLSpanElement | null)[]>([]);
  const imena = useRef<(HTMLSpanElement | null)[]>([]);
  const broj = useRef<HTMLSpanElement>(null);

  // Drawn frame by frame straight onto the elements (no re-render per frame): the ring fills in one sweep, and each
  // emblem and rank name fades and grows into the next one as the sweep crosses its segment.
  useEffect(() => {
    const postavi = (p: number) => {
      maska.current?.style.setProperty('stroke-dashoffset', String(OPSEG * (1 - p)));
      const r = Math.min(ZADNJI, Math.max(0, p * RANGOVI.length - 0.5));
      for (let k = 0; k <= ZADNJI; k++) {
        const o = Math.max(0, 1 - Math.abs(r - k));
        const g = grbovi.current[k];
        if (g) { g.style.opacity = String(o); g.style.transform = `scale(${0.82 + 0.18 * o})`; }
        const n = imena.current[k];
        // Names hand over faster than the emblems, so two words never sit on top of each other for long.
        if (n) { n.style.opacity = String(Math.max(0, 1 - Math.abs(r - k) * 2)); n.style.transform = `translateY(${(k - r) * 10}px)`; }
      }
      if (broj.current) broj.current.textContent = `${Math.round(r) + 1} of ${RANGOVI.length}`;
    };
    if (mirno) { postavi(1); return; }
    postavi(0);
    let pocetak = 0;
    let id = 0;
    const okvir = (t: number) => {
      if (!pocetak) pocetak = t;
      const x = Math.min(1, Math.max(0, (t - pocetak - KASNI) / TRAJANJE));
      postavi(glatko(x));
      if (x < 1) id = requestAnimationFrame(okvir);
      else setGotovo(true);
    };
    id = requestAnimationFrame(okvir);
    return () => cancelAnimationFrame(id);
  }, [mirno]);

  const k = (n: number) => ({ '--k': n }) as CSSProperties;
  const pocetno = (n: number) => ({ opacity: n === (mirno ? ZADNJI : 0) ? 1 : 0 });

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
          <defs>
            <mask id="dd-maska" maskUnits="userSpaceOnUse" x="0" y="0" width="180" height="180">
              <circle ref={maska} cx="90" cy="90" r={R} fill="none" stroke="#fff" strokeWidth="14" strokeDasharray={OPSEG}
                strokeDashoffset={mirno ? 0 : OPSEG} transform="rotate(-90 90 90)" />
            </mask>
          </defs>
          <circle cx="90" cy="90" r="60" fill="none" className="dd-prsten-unutra" />
          {[false, true].map((upaljen) => (
            <g key={String(upaljen)} mask={upaljen ? 'url(#dd-maska)' : undefined}>
              {RANGOVI.map((r, n) => (
                <circle key={r} cx="90" cy="90" r={R} fill="none" stroke={upaljen ? BOJE[n] : 'currentColor'} strokeOpacity={upaljen ? 1 : 0.12} strokeWidth="7"
                  strokeDasharray={`${ODSJECAK} ${OPSEG - ODSJECAK}`} strokeDashoffset={-(n * (ODSJECAK + RAZMAK)) + OPSEG / 4 - RAZMAK / 2} />
              ))}
            </g>
          ))}
        </svg>
        {gotovo && !mirno && <span className="dd-val" />}
        <span className={`dd-grbovi${gotovo && !mirno ? ' prvak' : ''}`}>
          {RANGOVI.map((r, n) => (
            <span key={r} ref={(el) => { grbovi.current[n] = el; }} className="dd-grb" style={pocetno(n)}><RankIcon rang={r} size={100} /></span>
          ))}
        </span>
      </div>
      <div className="dd-rang" aria-hidden="true">
        <span className="dd-rang-imena">
          {RANGOVI.map((r, n) => (
            <span key={r} ref={(el) => { imena.current[n] = el; }} style={{ ...pocetno(n), color: BOJA_RANGA[r] }}>{RANG_NAZIVI[r]}</span>
          ))}
        </span>
        <span ref={broj} className="dd-rang-br">{mirno ? RANGOVI.length : 1} of {RANGOVI.length}</span>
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
