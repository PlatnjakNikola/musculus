import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNatrag } from '../lib/android';
import { vibriraj } from '../lib/vibracija';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';

export const ISKRE = ['var(--gold)', 'var(--primary)', 'var(--emerald)', 'var(--diamond)', 'var(--platinum)', 'var(--mythic)'];

/** The whole reveal, from the tap until the crest sits in the details: lift (0.35 s), the show (to 1.45 s), the landing. */
const TRAJANJE = 2200;
/** The flying crest is drawn this big and scaled to every place it passes, so it stays sharp in the middle. */
const VEL_LETA = 240;
/** Short buzzes closer and closer together while the energy gathers, a strong one at the flash (1.13 s), a tick as it lands. */
const VIBRACIJA_OTKRIVANJA = [15, 335, 20, 140, 25, 110, 30, 90, 35, 70, 40, 55, 45, 40, 50, 30, 260, 520, 25];

const mirnije = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const preko = (q: { x: number; y: number; w: number }) => `translate(${q.x}px, ${q.y}px) scale(${q.w / VEL_LETA})`;
const kvadrat = (d: DOMRect) => ({ x: d.left, y: d.top, w: d.width });

/** The show around the crest in the middle: the dark, the rays, energy pulled in, the flash, shock waves and sparks. */
function Efekti() {
  return (
    <>
      <span className="ot-zastor" />
      <span className="ot-centar">
        <span className="ot-zrake-okvir"><span className="ot-zrake" /></span>
        <span className="ot-sjaj" />
        {Array.from({ length: 22 }, (_, i) => {
          const kut = (i / 22) * Math.PI * 2 + (i % 2) * 0.12;
          const d = 190 + (i % 4) * 36;
          return <span key={`e${i}`} className="ot-energija" style={{ '--dx': `${(Math.cos(kut) * d).toFixed(1)}px`, '--dy': `${(Math.sin(kut) * d).toFixed(1)}px`, animationDelay: `${(0.36 + (i % 6) * 0.09).toFixed(2)}s` } as CSSProperties} />;
        })}
        {[1.12, 1.2, 1.32].map((t, i) => <span key={`v${i}`} className="ot-val" style={{ animationDelay: `${t}s` }} />)}
        {ISKRE.concat(ISKRE, ISKRE, ISKRE, ISKRE).map((c, i) => {
          const kut = (i / 30) * Math.PI * 2;
          const d = 130 + (i % 5) * 38;
          return <span key={`i${i}`} className="ot-iskra" style={{ '--dx': `${(Math.cos(kut) * d).toFixed(1)}px`, '--dy': `${(Math.sin(kut) * d).toFixed(1)}px`, '--c': c, '--r': `${((kut * 180) / Math.PI).toFixed(0)}deg`, animationDelay: `${(1.1 + (i % 4) * 0.03).toFixed(2)}s` } as CSSProperties} />;
        })}
      </span>
      <span className="ot-bljesak" />
    </>
  );
}

/**
 * A crest up close, full screen, every time it's tapped: it flies out of the page to the middle, energy gathers into it, it
 * spins as a silhouette, a flash, and it lands in the header while the details build up around it. Closing flies it back.
 * `grb` draws it in a given size, in flight or standing in its place; `izvor` is where on the page it came from.
 */
export function Prizor({ oznaka, boja, izvor, onZatvori, velicina, grb, naslov, podnaslov, children, klasa = '', odmah = false }: {
  /** Straight to the details, when the person comes back to them. */
  odmah?: boolean;
  oznaka: string; boja: string; izvor: () => DOMRect | null; onZatvori: () => void; velicina: number;
  grb: (velicina: number, stoji: boolean) => ReactNode; naslov: ReactNode; podnaslov: ReactNode; children: ReactNode; klasa?: string;
}) {
  // ulaz: the crest flies to the middle, puts on the show and lands in the header while the screen builds around it.
  // otvoreno: the details, with the crest in its place. izlaz: the screen comes apart and the crest flies home.
  const [faza, setFaza] = useState<'ulaz' | 'otvoreno' | 'izlaz'>(() => (odmah || mirnije() ? 'otvoreno' : 'ulaz'));
  const let_ = useRef<HTMLDivElement>(null);
  const mjestoGrba = useRef<HTMLDivElement>(null);
  const zatvoriGumb = useRef<HTMLButtonElement>(null);
  const zatvori = () => { if (mirnije()) onZatvori(); else setFaza((f) => (f === 'izlaz' ? f : 'izlaz')); };
  const zatvoriRef = useRef(zatvori);
  zatvoriRef.current = zatvori;
  useNatrag(true, zatvori);

  useEffect(() => {
    const prije = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    zatvoriGumb.current?.focus({ preventScroll: true });
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape') zatvoriRef.current(); };
    window.addEventListener('keydown', tipka);
    return () => { document.body.style.overflow = prije; window.removeEventListener('keydown', tipka); };
  }, []);

  useLayoutEffect(() => {
    if (faza === 'otvoreno') return;
    const el = let_.current;
    const cilj = mjestoGrba.current?.getBoundingClientRect();
    const odakle = izvor();
    if (!el || !cilj || !odakle) { if (faza === 'ulaz') setFaza('otvoreno'); else onZatvori(); return; }
    let a: Animation;
    // If the phone never says the flight is over, the screen must not hang in the show: this opens it anyway.
    let rezerva: ReturnType<typeof setTimeout>;
    if (faza === 'ulaz') {
      vibriraj(VIBRACIJA_OTKRIVANJA);
      const sredina = { x: window.innerWidth / 2 - VEL_LETA / 2, y: window.innerHeight * 0.42 - VEL_LETA / 2, w: VEL_LETA };
      a = el.animate([
        { transform: preko(kvadrat(odakle)), easing: 'cubic-bezier(.2, .85, .25, 1)' },
        { transform: preko(sredina), offset: 0.16 },
        { transform: preko(sredina), offset: 0.66, easing: 'cubic-bezier(.6, 0, .25, 1)' },
        { transform: preko(kvadrat(cilj)) }
      ], { duration: TRAJANJE, fill: 'both' });
      const otvori = () => setFaza('otvoreno');
      a.onfinish = otvori;
      rezerva = setTimeout(otvori, TRAJANJE + 1500);
    } else {
      a = el.animate([{ transform: preko(kvadrat(cilj)) }, { transform: preko(kvadrat(odakle)) }], { duration: 440, easing: 'cubic-bezier(.5, 0, .2, 1)', fill: 'both' });
      a.onfinish = () => onZatvori();
      rezerva = setTimeout(onZatvori, 1500);
    }
    return () => { clearTimeout(rezerva); a.cancel(); };
  }, [faza]); // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <div className={`ot faza-${faza}${klasa}`} role="dialog" aria-modal="true" aria-label={oznaka} style={{ '--liga': boja } as CSSProperties}>
      <div className="ot-pozadina" />
      <div className="ot-ekran">
        <div className="ot-traka">
          <button ref={zatvoriGumb} type="button" className="ikona-gumb" aria-label={prevedi('Close')} onClick={zatvori}><Ikona ime="zatvori" velicina={18} /></button>
        </div>
        <div className="ot-zaglavlje">
          <div className="ot-mjesto" ref={mjestoGrba} style={{ width: velicina, height: velicina }}>{faza === 'otvoreno' && grb(velicina, true)}</div>
          <h2 className="ot-naslov">{naslov}</h2>
          <span className="sporedno mali">{podnaslov}</span>
        </div>
        <div className="rd">{children}</div>
        <button type="button" className="gumb ot-zatvori" onClick={zatvori}>{prevedi('Close')}</button>
      </div>
      {faza !== 'otvoreno' && (
        <div className="ot-scena" aria-hidden="true">
          {faza === 'ulaz' && <Efekti />}
          <div className="ot-let" ref={let_}>
            <div className={faza === 'ulaz' ? 'ot-grb' : undefined}>{grb(VEL_LETA, false)}</div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
