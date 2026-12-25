import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatVrijeme } from '../lib/format';
import { posteniBodovi } from '../lib/rad';
import { vibriraj } from '../lib/vibracija';
import { RAD, XP } from '../lib/xp';
import { pripremiZvuk, zvukKrajaOdmora } from '../lib/zvuk';
import { Krug } from './Krug';
import { PunEkran } from './PunEkran';

/** "5 min on a bike" is five minutes; without a number the usual five. */
const minuta = (tekst: string) => Math.min(60, Number(/(\d+)\s*min/.exec(tekst)?.[1]) || 5);

/**
 * Warm-up and joint mobility before the first set, on the whole screen: a timer for getting warm, and a circle to tick
 * for every move. Ticking is for keeping your place; nothing has to be ticked to go on.
 */
export function PripremaEkran({ zagrijavanje, razgibavanje, onGotovo, onPreskoci }: {
  zagrijavanje: string;
  razgibavanje: string[];
  onGotovo: () => void;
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

  return (
    <PunEkran oznaka="Before your first set · about 9 min" naslov="Warm up" uvod="One flow, no breaks. Tick off each step as you go."
      gumb="Done, start the workout" napomena={posteniBodovi() ? `Warming up adds ${RAD.zagrijavanje * 100}% to this workout's XP.` : `Warming up earns +${XP.zagrijavanje} XP.`} preskoci="Skip warm-up" onGotovo={onGotovo} onPreskoci={onPreskoci}>
      <section className="priprema-korak">
        <div className="red razmak">
          <h3>Get warm</h3>
          <button type="button" className="gumb mali mjerac" aria-label={kraj ? `Pause, ${formatVrijeme(ostalo)} left` : `Start the timer, ${formatVrijeme(ostalo)}`}
            onClick={() => { pripremiZvuk(); if (kraj) { setStoji(ostalo); setKraj(null); } else setKraj(Date.now() + stoji * 1000); }}>
            {formatVrijeme(ostalo)} <span>{kraj ? 'Pause' : stoji < ukupno ? 'Go on' : 'Start'}</span>
          </button>
        </div>
        <button type="button" className="korak-red" role="checkbox" aria-checked={ugrijan} onClick={() => setUgrijan(!ugrijan)}>
          <span className="stup" style={{ gap: 0 }}><strong>{zagrijavanje}</strong><span className="sporedno">Easy pace: warm and breathing a bit faster, not tired.</span></span>
          <Krug gotov={ugrijan} />
        </button>
      </section>

      <section className="priprema-korak">
        <div className="red razmak">
          <h3>Joint mobility</h3>
          <span className="sporedno" role="status">{gotovi.size} of {razgibavanje.length}</span>
        </div>
        <span className="sporedno">Top to bottom, slow and controlled, never into pain.</span>
        <ol className="priprema-popis" aria-label="Joint mobility moves">
          {razgibavanje.map((k, i) => {
            const [dio, ...ostatak] = k.split(':');
            const opis = ostatak.join(':').trim();
            return (
              <li key={k}>
                <button type="button" className="korak-red" role="checkbox" aria-checked={gotovi.has(i)} onClick={() => prebaci(i)}>
                  <span className="stup" style={{ gap: 0 }}><strong>{ostatak.length ? dio : k}</strong>{opis && <span className="sporedno">{opis.charAt(0).toUpperCase() + opis.slice(1)}</span>}</span>
                  <Krug gotov={gotovi.has(i)} />
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <Link to="/postavke/zagrijavanje" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }}>Change your warm-up in Settings</Link>
    </PunEkran>
  );
}
