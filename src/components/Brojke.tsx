import { useMemo, useState } from 'react';
import { useStanje } from '../kontekst';
import { mn, opisSerije } from '../lib/format';
import { brojke, DANA, type Dana } from '../lib/brojke';
import { Ikona } from './Ikona';
import { ImeVjezbe } from './ImeVjezbe';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

/** Four numbers for the last 30, 60 or 90 days, then the best set of every exercise. How it went over time is on the graphs. */
function Brojke() {
  const { p, pr } = useStanje();
  const [dana, setDana] = useState<Dana>(30);
  const [sve, setSve] = useState(false);
  const s = useMemo(() => brojke(p, dana, pr.kilaza), [p, dana, pr.kilaza]);
  const redovi = [
    [prevedi('Workouts'), s.treninga], [prevedi('Working sets'), s.serija], [prevedi('Time'), s.minuta < 60 ? `${s.minuta} min` : `${Math.round(s.minuta / 60)} h`], [prevedi('New PRs'), s.rekorda]
  ] as const;
  return (
    <>
      <div className="segmenti" role="group" aria-label={prevedi('Period')}>
        {DANA.map((d) => <button key={d} type="button" aria-pressed={dana === d} onClick={() => setDana(d)}>{prevedi('{0} days', d)}</button>)}
      </div>
      <dl className="zbroj-brojke">
        {redovi.map(([naziv, n]) => <div key={naziv}><dt>{naziv}</dt><dd>{n}</dd></div>)}
      </dl>
      {s.najbolje.length > 0 && (
        <section className="stup" style={{ gap: 0 }}>
          <h3>{prevedi('Best sets')}</h3>
          <ul className="popis">
            {(sve ? s.najbolje : s.najbolje.slice(0, 4)).map(({ v, serija }) => (
              <li key={v.id} className="red razmak zbroj-vjezba"><span><ImeVjezbe v={v} /></span><strong className="tablicni">{opisSerije(serija, v)}</strong></li>
            ))}
          </ul>
          {s.najbolje.length > 4 && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} aria-expanded={sve} onClick={() => setSve(!sve)}>{sve ? prevedi('Show fewer') : prevedi('All {0} exercises', s.najbolje.length)}</button>}
        </section>
      )}
    </>
  );
}

/** One quiet row on Strength: how many workouts in the last 30 days, and the rest of the numbers in a window. */
export function BrojkeRed() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const { treninga } = useMemo(() => brojke(p, 30, pr.kilaza), [p, pr.kilaza]);
  return (
    <>
      <button type="button" className="popis-red postavka" onClick={() => setOtvoreno(true)}>
        <span className="postavka-ikona" style={{ width: 32 }}><Ikona ime="kalendar" velicina={22} /></span>
        <span className="postavka-naziv">{prevedi('Last 30 days')}</span>
        <span className="sporedno postavka-sada">{mn(treninga, 'workout')}</span>
        <Ikona ime="strelica" velicina={16} />
      </button>
      {otvoreno && <Sheet naslov={prevedi('Your numbers')} onZatvori={() => setOtvoreno(false)}><Brojke /></Sheet>}
    </>
  );
}
