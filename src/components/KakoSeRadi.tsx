import { useEffect, useState } from 'react';
import type { OpisVjezbe } from '../data/opisi/tip';
import { naYouTubeu } from '../lib/youtube';
import type { Vjezba } from '../types';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';
import { prevedeniOpisi } from '../lib/ucitajJezik';

/** People showing the exercise on YouTube, then its steps and key point. Own exercises have only the first. */
export function KakoSeRadi({ v }: { v: Vjezba }) {
  const [u, setU] = useState<{ opis?: OpisVjezbe } | null>(null);
  useEffect(() => {
    let vazi = true;
    void Promise.all([import('../data/opisi'), prevedeniOpisi()]).then(([{ OPISI }, prevedeni]) => {
      const svoj = prevedeni[v.id];
      if (vazi) setU({ opis: svoj ? { koraci: svoj.slice(0, -1), savjet: svoj.at(-1)! } : OPISI[v.id] });
    }, () => undefined);
    return () => {
      vazi = false;
    };
  }, [v.id]);
  return (
    <div className="stup" style={{ gap: 16 }}>
      <a className="gumb" href={naYouTubeu(v)} target="_blank" rel="noreferrer"><Ikona ime="igraj" velicina={16} />{prevedi('Watch on YouTube')}</a>
      {/* Something on screen at once while the descriptions load (a moment, the first time only). */}
      {!u && !v.vlastita && <div className="stup" aria-busy="true" style={{ gap: 8 }}>{[92, 80, 86].map((w) => <span key={w} className="kostur" style={{ width: `${w}%` }} />)}</div>}
      {u?.opis && (
        <div className="stup" style={{ gap: 12 }}>
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {u.opis.koraci.map((k) => <li key={k}>{k}</li>)}
          </ol>
          <p style={{ margin: 0 }}><strong>{prevedi('Key point:')}</strong> {u.opis.savjet}</p>
        </div>
      )}
    </div>
  );
}
