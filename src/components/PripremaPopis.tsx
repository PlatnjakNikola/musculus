import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatVrijeme } from '../lib/format';
import { posteniBodovi } from '../lib/rad';
import { vibriraj } from '../lib/vibracija';
import { RAD, XP } from '../lib/xp';
import { pripremiZvuk, zvukKrajaOdmora } from '../lib/zvuk';
import { Ikona } from './Ikona';
import { Krug } from './Krug';

/** "5 min on a bike" is five minutes; without a number the usual five. */
const minuta = (tekst: string) => Math.min(60, Number(/(\d+)\s*min/.exec(tekst)?.[1]) || 5);

/**
 * Warm-up and joint mobility as the first thing on the workout's list: a timer for getting warm, and a circle to tick
 * for every move. Ticking is for keeping your place; nothing has to be ticked to go on, and any exercise can be opened first.
 */
export function PripremaPopis({ zagrijavanje, razgibavanje, otvoreno, stanje, onOtvori, onPreskoci }: {
  zagrijavanje: string;
  razgibavanje: string[];
  otvoreno: boolean;
  stanje: 'gotovo' | 'preskoceno' | null;
  onOtvori: () => void;
  onPreskoci: () => void;
}) {
  const ukupno = minuta(zagrijavanje) * 60;
  const [ugrijan, setUgrijan] = useState(false);
  const [gotovi, setGotovi] = useState<ReadonlySet<number>>(new Set());
  // Running until a moment, or paused with so many seconds left.
  const [kraj, setKraj] = useState<number | null>(null);
  const [stoji, setStoji] = useState(ukupno);
  const [, otkucaj] = useState(0);
  const ostalo = kraj ? Math.max(0, Math.ceil((kraj - Date.now()) / 1000)) : stoji;
  useEffect(() => {
    if (!kraj) return;
    const sat = window.setInterval(() => {
      if (Date.now() < kraj) return otkucaj((n) => n + 1);
      setKraj(null);
      setStoji(ukupno);
      setUgrijan(true);
      zvukKrajaOdmora();
    }, 250);
    return () => window.clearInterval(sat);
  }, [kraj, ukupno]);
  const prebaci = (i: number) => {
    const novi = new Set(gotovi);
    if (!novi.delete(i)) { novi.add(i); vibriraj(20); }
    setGotovi(novi);
  };

  // Closed it's one row like any exercise; the timer goes on and the ticks wait.
  if (!otvoreno) {
    return (
      <button type="button" className={`vj-red${stanje ? ' gotova' : ''}`} onClick={onOtvori}>
        <span className="vj-ikona"><Ikona ime="plamen" velicina={26} /></span>
        <span className="vj-ime"><strong>Warm-up</strong><span className="sporedno">{stanje === 'gotovo' ? 'Done' : stanje ? 'Skipped' : kraj ? `${formatVrijeme(ostalo)} left` : 'About 9 min'}</span></span>
        <Krug gotov={stanje === 'gotovo'} preskocen={stanje === 'preskoceno'} />
      </button>
    );
  }
  return (
    <section className="vj-otvorena" aria-label="Warm-up">
      <div className="vj-glava">
        <span className="vj-ikona"><Ikona ime="plamen" velicina={26} /></span>
        <div className="vj-ime">
          <h1>Warm up</h1>
          <span className="sporedno">About 9 min · {posteniBodovi() ? `+${RAD.zagrijavanje * 100}% XP` : `+${XP.zagrijavanje} XP`}</span>
        </div>
        <button type="button" className="tekst-gumb" aria-label="Skip warm-up" onClick={onPreskoci}>Skip</button>
      </div>
      <div className="priprema-grijanje">
        <button type="button" className="korak-red" role="checkbox" aria-checked={ugrijan} onClick={() => setUgrijan(!ugrijan)}>
          <Krug gotov={ugrijan} />
          <span className="stup" style={{ gap: 0 }}><strong>{zagrijavanje}</strong><span className="sporedno">Easy pace, breathing a bit faster.</span></span>
        </button>
        <button type="button" className="gumb mali mjerac" aria-label={kraj ? `Pause, ${formatVrijeme(ostalo)} left` : `Start the timer, ${formatVrijeme(ostalo)}`}
          onClick={() => { pripremiZvuk(); if (kraj) { setStoji(ostalo); setKraj(null); } else setKraj(Date.now() + stoji * 1000); }}>
          {formatVrijeme(ostalo)} <span>{kraj ? 'Pause' : stoji < ukupno ? 'Go on' : 'Start'}</span>
        </button>
      </div>
      <ol className="priprema-popis" aria-label="Joint mobility moves">
        {razgibavanje.map((k, i) => {
          const [dio, ...ostatak] = k.split(':');
          const opis = ostatak.join(':').trim();
          return (
            <li key={k}>
              <button type="button" className="korak-red" role="checkbox" aria-checked={gotovi.has(i)} onClick={() => prebaci(i)}>
                <Krug gotov={gotovi.has(i)} />
                <span className="stup" style={{ gap: 0 }}><strong>{ostatak.length ? dio : k}</strong>{opis && <span className="sporedno">{opis.charAt(0).toUpperCase() + opis.slice(1)}</span>}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <Link to="/postavke/zagrijavanje" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }}>Change your warm-up in Settings</Link>
    </section>
  );
}
