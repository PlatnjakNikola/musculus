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
const KASNI = 500;
const TRAJANJE = 4200;
// Ease-in-out on a sine: gentle at both ends without rushing the middle ranks.
const glatko = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
// How much of each segment the turn of the medal takes, centred on the border between two ranks.
const OKRET = 0.32;
// Height of one rank name in the rolling counter.
const RED = 20;
const smooth = (q: number) => q * q * (3 - 2 * q);

/** Where the climb is at sweep p: which rank shows, how far the medal has turned, and how far the name has rolled. */
function stanje(p: number) {
  const r = Math.min(ZADNJI, Math.max(0, p * RANGOVI.length - 0.5));
  const k = Math.floor(r);
  const d = r - (k + 0.5);
  if (r >= ZADNJI) return { rang: ZADNJI, kut: 0, kotrlja: ZADNJI };
  if (Math.abs(d) < OKRET) {
    const q = smooth((d + OKRET) / (2 * OKRET));
    // First half: the old medal turns edge-on; second half: the next one turns in from the other side.
    return q < 0.5 ? { rang: k, kut: q * 180, kotrlja: k + q } : { rang: k + 1, kut: (q - 1) * 180, kotrlja: k + q };
  }
  const rang = d < 0 ? k : k + 1;
  return { rang, kut: 0, kotrlja: rang };
}

/**
 * The very first screen, in the app's paper, ink and ember: what the name means, a big emblem climbing the seven
 * ranks inside a ring, and the line that stays with you. Without motion (reduced motion) it opens on Champion.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const mirno = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [gotovo, setGotovo] = useState(mirno);
  const maska = useRef<SVGCircleElement>(null);
  const vrh = useRef<SVGGElement>(null);
  const grbovi = useRef<(HTMLSpanElement | null)[]>([]);
  const sjena = useRef<HTMLSpanElement>(null);
  const imena = useRef<HTMLSpanElement>(null);
  const broj = useRef<HTMLSpanElement>(null);

  // Drawn frame by frame straight onto the elements (no re-render per frame). The ring fills in one sweep with a
  // spark at its tip; at each border between ranks the medal turns over like a real one (darker edge-on, its shadow
  // narrowing) and shows the next rank, while the name rolls on like a counter.
  useEffect(() => {
    const postavi = (p: number) => {
      maska.current?.style.setProperty('stroke-dashoffset', String(OPSEG * (1 - p)));
      const kutVrha = p * 2 * Math.PI - Math.PI / 2;
      const v = vrh.current;
      if (v) {
        v.setAttribute('transform', `translate(${90 + R * Math.cos(kutVrha)} ${90 + R * Math.sin(kutVrha)})`);
        v.style.opacity = String(p <= 0 ? 0 : Math.min(1, p / 0.02, (1 - p) / 0.04));
        v.style.color = BOJE[Math.min(ZADNJI, Math.floor(p * RANGOVI.length))];
      }
      const { rang, kut, kotrlja } = stanje(p);
      const sin = Math.abs(Math.sin((kut * Math.PI) / 180));
      for (let n = 0; n <= ZADNJI; n++) {
        const g = grbovi.current[n];
        if (!g) continue;
        g.style.opacity = n === rang ? '1' : '0';
        if (n === rang) {
          g.style.transform = `rotateY(${kut}deg)`;
          g.style.filter = `brightness(${1 - 0.45 * sin})`;
        }
      }
      if (sjena.current) sjena.current.style.transform = `scaleX(${Math.max(0.12, 1 - sin * 0.9)})`;
      if (imena.current) imena.current.style.transform = `translateY(${-kotrlja * RED}px)`;
      if (broj.current) broj.current.textContent = `${rang + 1} of ${RANGOVI.length}`;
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
            <filter id="dd-mekano" x="-2" y="-2" width="5" height="5"><feGaussianBlur stdDeviation="3" /></filter>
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
          {/* The spark at the tip of the sweep, in the colour of the rank it is crossing. */}
          <g ref={vrh} style={{ opacity: 0 }}>
            <circle r="6.5" fill="currentColor" filter="url(#dd-mekano)" />
            <circle r="3.6" fill="currentColor" />
            <circle r="1.8" fill="#fff" />
          </g>
        </svg>
        {gotovo && !mirno && <span className="dd-val" />}
        <span ref={sjena} className="dd-sjena" />
        <span className={`dd-grbovi${gotovo && !mirno ? ' prvak' : ''}`}>
          {RANGOVI.map((r, n) => (
            <span key={r} ref={(el) => { grbovi.current[n] = el; }} className="dd-grb" style={pocetno(n)}><RankIcon rang={r} size={100} /></span>
          ))}
        </span>
      </div>
      <div className="dd-rang" aria-hidden="true">
        <span className="dd-rang-okno">
          <span ref={imena} className="dd-rang-imena" style={mirno ? { transform: `translateY(${-ZADNJI * RED}px)` } : undefined}>
            {RANGOVI.map((r) => <span key={r} style={{ color: BOJA_RANGA[r] }}>{RANG_NAZIVI[r]}</span>)}
          </span>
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
