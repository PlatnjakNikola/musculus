import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RANG_NAZIVI, RANGOVI } from '../lib/rang';
import { usePozivnica } from '../lib/pozivnica';
import { dokument } from '../lib/pristanak';
import { useRacun } from '../lib/racun';
import { PrijavaGumb } from './PrijavaGumb';
import { napraviZvukPenjanja, type ZvukPenjanja } from '../lib/zvukNaslovne';
import { BOJA_RANGA, RankIcon, SJAJ_RANGA } from './RankIcon';

// Google's button and the account code load only after someone asks to sign in.

// The ring around the emblem: one flat segment per rank, in the rank's own colour once the sweep reaches it.
const BOJE = RANGOVI.map((r) => SJAJ_RANGA[r]);
const R = 76;
const OPSEG = 2 * Math.PI * R;
const RAZMAK = 8;
const ODSJECAK = OPSEG / RANGOVI.length - RAZMAK;
const ZADNJI = RANGOVI.length - 1;
// The climb: a short pause, then one smooth sweep that starts gently and lands softly on Titan.
const KASNI = 500;
const TRAJANJE = 6000;
// Ease-in-out on a sine: gentle at both ends without rushing the middle ranks.
const glatko = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
// How much of a segment the turn of the medal takes; it starts the moment the sweep hits the end of a segment.
const OKRET = 0.42;
// Height of one rank name in the rolling counter.
const RED = 20;
const smooth = (q: number) => q * q * (3 - 2 * q);

/**
 * Where the sweep hits the end of each segment, like a bullet hitting a wall: a white flash and debris thrown back
 * against the direction of the sweep. p is the point of the sweep (0 to 1) at the end of segment k.
 */
const UDARCI = RANGOVI.map((_, k) => {
  const p = ((k + 1) * (ODSJECAK + RAZMAK) - RAZMAK / 2) / OPSEG;
  const kut = p * 2 * Math.PI - Math.PI / 2;
  // The sweep runs clockwise, so debris flies back the way it came and out to both sides.
  const natrag = Math.atan2(-Math.cos(kut), Math.sin(kut));
  const zadnji = k === RANGOVI.length - 1;
  const slucaj = (i: number, n: number) => { const x = Math.sin((k + 1) * 97.13 + i * 41.7 + n * 13.3) * 43758.5453; return x - Math.floor(x); };
  const krhotine = Array.from({ length: zadnji ? 18 : 12 }, (_, i) => {
    const smjer = natrag + (slucaj(i, 1) - 0.5) * (zadnji ? Math.PI * 2 : Math.PI * 1.4);
    const daleko = (zadnji ? 20 : 12) + slucaj(i, 2) * (zadnji ? 26 : 18);
    return { dx: Math.cos(smjer) * daleko, dy: Math.sin(smjer) * daleko, r: 0.8 + slucaj(i, 3) * (zadnji ? 1.7 : 1.3), t: 300 + slucaj(i, 4) * 300, boja: slucaj(i, 5) < 0.25 ? BOJE[k] : '#fff' };
  });
  // Sparks: short streaks flying out along their own path, like the ones off a bullet hitting a wall.
  const iskre = Array.from({ length: zadnji ? 9 : 6 }, (_, i) => {
    const smjer = natrag + (slucaj(i + 50, 1) - 0.5) * (zadnji ? Math.PI * 2 : Math.PI * 1.1);
    const daleko = (zadnji ? 22 : 15) + slucaj(i + 50, 2) * (zadnji ? 22 : 14);
    return { dx: Math.cos(smjer) * daleko, dy: Math.sin(smjer) * daleko, duzina: 0.28 + slucaj(i + 50, 3) * 0.2, t: 220 + slucaj(i + 50, 4) * 160 };
  });
  return { p, x: 90 + R * Math.cos(kut), y: 90 + R * Math.sin(kut), zadnji, krhotine, iskre };
});

/**
 * Where the climb is at sweep p: which rank shows, how far the medal has turned, and how far the name has rolled.
 * The medal holds still through its segment; when the sweep hits the segment's end it is knocked over to the next.
 */
function stanje(p: number) {
  const r = p * RANGOVI.length;
  const k = Math.floor(r) - 1;
  if (k < 0) return { rang: 0, kut: 0, kotrlja: 0 };
  if (k >= ZADNJI) return { rang: ZADNJI, kut: 0, kotrlja: ZADNJI };
  const e = r - (k + 1);
  if (e < OKRET) {
    // Quick off the hit, easing as it lands: the old medal turns edge-on, then the next turns in from the other side.
    const q = 1 - (1 - e / OKRET) ** 2;
    return q < 0.5 ? { rang: k, kut: q * 180, kotrlja: k + smooth(q) } : { rang: k + 1, kut: (q - 1) * 180, kotrlja: k + smooth(q) };
  }
  return { rang: k + 1, kut: 0, kotrlja: k + 1 };
}

/**
 * The very first screen, in the app's paper, ink and ember: what the name means, a big emblem climbing the seven
 * ranks inside a ring, and the line that stays with you. Without motion (reduced motion) it opens on Titan.
 */
export function Dobrodoslica({ onStart, onKopija, greska }: { onStart: () => void; onKopija: () => void; greska: string | null }) {
  const mirno = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const racun = useRacun();
  const pozivnica = usePozivnica();
  const [gotovo, setGotovo] = useState(mirno);
  const maska = useRef<SVGCircleElement>(null);
  const vrh = useRef<SVGGElement>(null);
  const grbovi = useRef<(HTMLSpanElement | null)[]>([]);
  const sjena = useRef<HTMLSpanElement>(null);
  const imena = useRef<HTMLSpanElement>(null);
  const broj = useRef<HTMLSpanElement>(null);
  const udarci = useRef<(SVGGElement | null)[]>([]);
  const trzaj = useRef<HTMLSpanElement>(null);
  const bljesak = useRef<HTMLSpanElement>(null);
  // Sound: on where the browser allows it from the start, otherwise from the speaker button (which replays the climb).
  const zvuk = useRef<ZvukPenjanja | null>(null);
  const zvukUkljucen = useRef(false);
  const [saZvukom, setSaZvukom] = useState(false);
  const ispocetka = useRef<() => void>(() => {});

  useEffect(() => {
    if (mirno) return;
    const z = napraviZvukPenjanja();
    zvuk.current = z;
    void z?.ukljuci().then((ok) => {
      if (ok && zvuk.current === z) { zvukUkljucen.current = true; setSaZvukom(true); }
    });
    return () => { z?.utisaj(); z?.zatvori(); zvuk.current = null; };
  }, [mirno]);

  async function prebaciZvuk() {
    const z = zvuk.current;
    if (!z) return;
    if (zvukUkljucen.current) {
      zvukUkljucen.current = false;
      setSaZvukom(false);
      z.utisaj();
      return;
    }
    if (!(await z.ukljuci())) return;
    zvukUkljucen.current = true;
    setSaZvukom(true);
    ispocetka.current();
  }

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
    // Restarts a CSS animation on an element (remove the class, let the browser notice, add it back).
    const ponovi = (el: Element | null | undefined, klasa: string) => {
      if (!el) return;
      el.classList.remove(klasa);
      void (el as HTMLElement).getBoundingClientRect();
      el.classList.add(klasa);
    };
    let udareno = 0;
    let pocetak = 0;
    let id = 0;
    const okvir = (t: number) => {
      if (!pocetak) pocetak = t;
      const x = Math.min(1, Math.max(0, (t - pocetak - KASNI) / TRAJANJE));
      const p = glatko(x);
      postavi(p);
      const z = zvukUkljucen.current ? zvuk.current : null;
      if (z && x > 0 && udareno < UDARCI.length) {
        const k = Math.min(ZADNJI, Math.floor(p * RANGOVI.length));
        z.puni(k, p * RANGOVI.length - k);
      }
      // Each segment the sweep has just filled: the hit at its end, and the medal takes the knock.
      while (udareno < UDARCI.length && p >= UDARCI[udareno].p) {
        ponovi(udarci.current[udareno], 'aktivan');
        ponovi(trzaj.current, UDARCI[udareno].zadnji ? 'veliki-trzaj' : 'trzaj');
        ponovi(bljesak.current, 'aktivan');
        z?.udarac(udareno, UDARCI[udareno].zadnji);
        udareno += 1;
      }
      if (x < 1) id = requestAnimationFrame(okvir);
      else { setGotovo(true); z?.utisaj(); }
    };
    // From the top: everything back to the start, then the climb again (also for the speaker button).
    const pokreni = () => {
      cancelAnimationFrame(id);
      udareno = 0;
      pocetak = 0;
      for (const u of udarci.current) u?.classList.remove('aktivan');
      trzaj.current?.classList.remove('trzaj', 'veliki-trzaj');
      setGotovo(false);
      postavi(0);
      id = requestAnimationFrame(okvir);
    };
    ispocetka.current = pokreni;
    pokreni();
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

      {/* The stage is decoration, piece by piece, so the speaker button in it stays reachable. */}
      <div className="dd-scena">
        <svg className="dd-prsten" viewBox="0 0 180 180" aria-hidden="true">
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
          {UDARCI.map((u, k) => (
            <g key={k} ref={(el) => { udarci.current[k] = el; }} className={`dd-udar${u.zadnji ? ' zadnji' : ''}`} transform={`translate(${u.x.toFixed(2)} ${u.y.toFixed(2)})`} style={{ color: BOJE[k] }}>
              <g className="dd-udar-bljesak"><circle className="dd-sjaj-udarca" r={u.zadnji ? 9 : 7} fill="#fff" filter="url(#dd-mekano)" /><circle r={u.zadnji ? 4 : 3} fill="#fff" /></g>
              {u.iskre.map((c, i) => (
                <line key={`i${i}`} className="dd-iskra-udarca" x1="0" y1="0" x2={(c.dx * c.duzina).toFixed(1)} y2={(c.dy * c.duzina).toFixed(1)}
                  style={{ '--dx': c.dx.toFixed(1), '--dy': c.dy.toFixed(1), '--t': `${Math.round(c.t)}ms` } as CSSProperties} />
              ))}
              {u.krhotine.map((c, i) => (
                <circle key={i} className={`dd-krhotina${c.boja === '#fff' ? ' bijela' : ''}`} r={c.r.toFixed(2)} fill={c.boja}
                  style={{ '--dx': c.dx.toFixed(1), '--dy': c.dy.toFixed(1), '--t': `${Math.round(c.t)}ms` } as CSSProperties} />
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
        {gotovo && !mirno && <span className="dd-val" aria-hidden="true" />}
        {!mirno && (
          <button type="button" className="dd-zvuk" aria-pressed={saZvukom} aria-label={saZvukom ? 'Sound off' : 'Play with sound'} onClick={prebaciZvuk}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" />
              {saZvukom ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
            </svg>
          </button>
        )}
        <span ref={sjena} className="dd-sjena" aria-hidden="true" />
        <span ref={bljesak} className="dd-bljesak" aria-hidden="true" />
        <span ref={trzaj} className="dd-trzaj" aria-hidden="true">
          <span className={`dd-grbovi${gotovo && !mirno ? ' prvak' : ''}`}>
            {RANGOVI.map((r, n) => (
              <span key={r} ref={(el) => { grbovi.current[n] = el; }} className="dd-grb" style={pocetno(n)}><RankIcon rang={r} size={100} /></span>
            ))}
          </span>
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

      <p className="dd-opis">Log every set and climb from Beginner to Titan, scored fairly for your bodyweight, sex and age.</p>

      <div className="dd-dno">
        <button type="button" className="dd-start" onClick={onStart}>
          <span>Start</span>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="dd-sitno" role="status">{racun.email
          ? `Signed in as ${racun.email}. You're new here: answer 8 quick questions, and everything you log is backed up.`
          : pozivnica
            ? 'You\'re invited to a league. Set up first (8 quick questions) or sign in, then join it from the League tab.'
            : '8 quick questions, then your plan. Everything stays on this phone.'}</span>
        <span className="dd-sitno">By starting you accept the <a href={dokument('terms')}>terms</a>. How your data is kept: <a href={dokument('privacy')}>privacy</a>.</span>
        {/* On a new phone the account or a backup file brings everything back, so there is nothing to answer. */}
        {!racun.email && (
          <PrijavaGumb className="dd-kopija" ikona={false} tekst="Already have an account? Sign in" naslov="Welcome back"
            uvod="Use the Google account you signed in with before, and everything comes back: workouts, plan and ranks."
            naNovom={onStart} />
        )}
        <button type="button" className="dd-kopija" onClick={onKopija}>Have a backup file? Restore it</button>
        {greska && <p role="alert" className="dd-greska">{greska}</p>}
      </div>
    </main>
  );
}
