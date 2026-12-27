import { useState } from 'react';
import { NAZIV_MISICA } from '../data/vjezbe';
import { minutaIstezanja, type Istezanje } from '../lib/istezanje';
import { vibriraj } from '../lib/vibracija';
import { Krug } from './Krug';
import { PunEkran } from './PunEkran';

/** Stretching after the last set, for the muscles that worked today: one flow on the whole screen, then the finish. */
export function IstezanjeEkran({ istezanja, gumb = 'Done, finish the workout', onGotovo, onPreskoci, onNatrag }: {
  istezanja: Istezanje[];
  /** What Done says, when it isn't the end yet. */
  gumb?: string;
  onGotovo: () => void;
  onPreskoci: () => void;
  onNatrag: () => void;
}) {
  const misici = [...new Set(istezanja.flatMap((i) => i.misici.slice(0, 1)))].map((m) => NAZIV_MISICA[m].toLowerCase());
  const [gotova, setGotova] = useState<ReadonlySet<string>>(new Set());
  const prebaci = (id: string) => {
    const nova = new Set(gotova);
    if (!nova.delete(id)) { nova.add(id); vibriraj(20); }
    setGotova(nova);
  };
  return (
    <PunEkran oznaka={`Cool-down · about ${minutaIstezanja(istezanja)} min`} naslov="Stretch"
      uvod={`${misici.join(', ').replace(/^./, (c) => c.toUpperCase())}. Breathe out slowly and ease in, never into pain.`}
      gumb={gumb} preskoci="Skip stretching" onGotovo={onGotovo} onPreskoci={onPreskoci} onNatrag={onNatrag}>
      <ol className="priprema-popis istezanja" aria-label="Stretches">
        {istezanja.map((i, k) => (
          <li key={i.id}>
            <button type="button" className="korak-red" role="checkbox" aria-checked={gotova.has(i.id)} onClick={() => prebaci(i.id)}>
              <span className="stup" style={{ gap: 0 }}>
                <span className="red razmak" style={{ gap: 12, alignItems: 'baseline' }}>
                  <strong>{k + 1}. {i.naziv}</strong>
                  <span className="istezanje-vrijeme">{i.sekunde} s{i.straneObje ? ' each side' : ''}</span>
                </span>
                <span className="sporedno">{i.kako}</span>
              </span>
              <Krug gotov={gotova.has(i.id)} />
            </button>
          </li>
        ))}
      </ol>
    </PunEkran>
  );
}
