import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Citat } from '../data/citati';
import { useNatrag } from '../lib/android';
import { lokala } from '../lib/jezik';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const DAN = new Intl.DateTimeFormat(lokala, { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * The first opening of the day starts with today's quote: a real line from a philosopher, then the same idea in gym
 * terms a beat later. A tap anywhere (or Enter, or Escape) goes on into the app.
 * The quotes load only now (they are the bulk of it), so they don't slow down every other start of the app.
 */
export function CitatDana({ onDalje }: { onDalje: () => void }) {
  const [c, setC] = useState<Citat | null>(null);
  useEffect(() => {
    let vazi = true;
    import('../data/citati').then((m) => { if (vazi) setC(m.citatDana()); }).catch(() => { if (vazi) onDalje(); });
    return () => { vazi = false; };
  }, []);
  const rijeci = c ? c.tekst.split(' ') : [];
  // After the last word has appeared, the gym line follows.
  const poslije = 0.5 + rijeci.length * 0.045 + 0.5;
  const [odlazi, setOdlazi] = useState(false);
  const okvir = useRef<HTMLDivElement>(null);

  function dalje() {
    if (odlazi) return;
    setOdlazi(true);
    const mirno = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(onDalje, mirno ? 0 : 320);
  }

  useNatrag(true, dalje);

  // Focus moves into the dialog (for screen readers and keys) without a focus ring on the button.
  useEffect(() => { okvir.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const tipka = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') dalje(); };
    window.addEventListener('keydown', tipka);
    return () => window.removeEventListener('keydown', tipka);
  });

  return (
    <div ref={okvir} tabIndex={-1} className={`citat${odlazi ? ' odlazi' : ''}`} role="dialog" aria-modal="true" aria-labelledby="citat-oznaka" onClick={dalje}>
      {/* The paper is up at once; the words follow as soon as the quotes are in (from the phone's own cache). */}
      {c && (<>
      <div className="citat-sadrzaj">
        <span className="citat-oznaka" id="citat-oznaka">{prevediRedak('Quote of the day{0}{1}', <span aria-hidden="true"> · </span>, <span className="citat-datum">{DAN.format(new Date())}</span>)}</span>
        <span className="citat-navodnik" aria-hidden="true">“</span>
        <blockquote className="citat-tekst" aria-label={c.tekst}>
          {rijeci.flatMap((r, k) => [k ? ' ' : null, <span key={k} aria-hidden="true" style={{ '--k': k } as CSSProperties}>{r}</span>])}
        </blockquote>
        <div className="citat-autor" style={{ '--p': `${poslije - 0.35}s` } as CSSProperties}>
          <strong>{c.autor}</strong>
          <span>{c.izvor}</span>
        </div>
        {c.prijevod && (
          <p className="citat-prijevod" style={{ '--p': `${poslije}s` } as CSSProperties}>
            <span className="citat-prijevod-oznaka">{prevedi('In plain gym')}</span>
            {c.prijevod}
          </p>
        )}
      </div>
      <div className="citat-dno" style={{ '--p': `${poslije + 0.3}s` } as CSSProperties}>
        <button type="button" className="citat-gumb" onClick={(e) => { e.stopPropagation(); dalje(); }}>{prevedi('Let\'s go')}</button>
        <span>{prevedi('or tap anywhere')}</span>
      </div>
      </>)}
    </div>
  );
}
