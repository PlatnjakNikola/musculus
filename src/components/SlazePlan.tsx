import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNatrag } from '../lib/android';
import { SipkaNapretka } from './SipkaNapretka';

/** As long as the plates take to land (styles.css). The plan itself is ready at once, so there is nothing longer to wait for. */
const TRAJE = 2500;

/**
 * Right after the last question: the bar the questions were loading fills up to the end while the plan comes together.
 * A tap skips it; with reduced motion there is only the message.
 */
export function SlazePlan({ uvezen, onDalje }: { uvezen: boolean; onDalje: () => void }) {
  const [gotovo, setGotovo] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const naslov = useRef<HTMLHeadingElement>(null);
  useNatrag(true, onDalje);
  useEffect(() => {
    if (gotovo) { naslov.current?.focus(); return; }
    const sat = setTimeout(() => setGotovo(true), TRAJE);
    return () => clearTimeout(sat);
  }, [gotovo]);
  const redci = uvezen ? ['Reading your plan', 'Matching the exercises', 'Setting up your week'] : ['Reading your answers', 'Picking the exercises', 'Setting the sets and reps'];
  return (
    <div className={`sve-spremno slaze${gotovo ? ' da' : ''}`} role="dialog" aria-modal="true" aria-label="Putting your plan together" onClick={() => setGotovo(true)}>
      <div className="sve-spremno-sredina">
        <SipkaNapretka puna />
        <div className="slaze-tekst">
          {gotovo ? (
            <>
              <h1 ref={naslov} tabIndex={-1}>The bar is loaded.</h1>
              <p className="sporedno">The weights won&apos;t lift themselves.</p>
            </>
          ) : redci.map((r, i) => <p key={r} className="sporedno" style={{ '--i': i } as CSSProperties}>{r}</p>)}
        </div>
      </div>
      <button type="button" className="gumb glavni" style={{ alignSelf: 'stretch', visibility: gotovo ? undefined : 'hidden' }} onClick={onDalje}>See my plan</button>
    </div>
  );
}
