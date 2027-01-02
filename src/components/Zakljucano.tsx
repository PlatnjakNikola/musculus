import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { mn } from '../lib/format';
import { TRENINGA_ZA_LIGU } from '../lib/otvoreno';
import { Ikona } from './Ikona';
import { bojaLige, GrbLige } from './LigaPrikaz';
import { prevedi } from '../lib/jezik';

/** A part of the app that opens with training: what waits there, in the dark, and how far it is. */
export function Zakljucano({ grb, naslov, tekst, od, imam, children }: { grb: ReactNode; naslov: string; tekst: string; od: number; imam: number; children?: ReactNode }) {
  return (
    <section className="zakljucano">
      <span className="u-mraku" aria-hidden="true">{grb}</span>
      <h2>{naslov}</h2>
      <p className="sporedno">{tekst}</p>
      <ol className="zakljucano-broj" role="img" aria-label={prevedi('{0} of {1} done', imam, mn(od, 'workout'))}>
        {Array.from({ length: od }, (_, i) => <li key={i} className={i < imam ? 'da' : undefined}>{i < imam ? <Ikona ime="kvacica" velicina={18} debljina={3} /> : i + 1}</li>)}
      </ol>
      {children}
    </section>
  );
}

/** Under a finished workout while the league still waits: how far it is, and that the points already count. */
export function LigaCeka({ treninga, xp }: { treninga: number; xp: number }) {
  const [puni, setPuni] = useState(false);
  useEffect(() => { const t = window.setTimeout(() => setPuni(true), 300); return () => window.clearTimeout(t); }, []);
  return (
    <section className="kartica rang-nakon" style={{ gap: 8, '--liga': bojaLige(0) } as CSSProperties}>
      <div className="red razmak">
        <span className="red" style={{ gap: 12 }}>
          <span className="u-mraku" aria-hidden="true"><GrbLige liga={0} velicina={40} /></span>
          <span className="stup" style={{ gap: 0 }}>
            <span className="sporedno mali">{prevedi('League')}</span>
            <strong style={{ fontSize: '1.25rem' }}>{mn(TRENINGA_ZA_LIGU - treninga, prevedi('more workout'))}</strong>
          </span>
        </span>
        <span className="red">{xp > 0 && <strong className="rang-plus">+{xp} XP</strong>}<span className="strelica-reda"><Ikona ime="strelica" velicina={16} /></span></span>
      </div>
      <div className="rang-traka"><span style={{ width: `${((puni ? treninga : treninga - 1) / TRENINGA_ZA_LIGU) * 100}%` }} /></div>
      <span style={{ fontSize: '.875rem' }}>{xp > 0 ? prevedi('Then it opens, and these points are already in it.') : prevedi('Then it opens.')}</span>
    </section>
  );
}
