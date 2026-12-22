import { NAZIV_MISICA } from '../data/vjezbe';
import { minutaIstezanja, type Istezanje } from '../lib/istezanje';
import { PunEkran } from './PunEkran';

/** Stretching after the last set, for the muscles that worked today: one flow on the whole screen, then the finish. */
export function IstezanjeEkran({ istezanja, onGotovo, onPreskoci, onNatrag }: {
  istezanja: Istezanje[];
  onGotovo: () => void;
  onPreskoci: () => void;
  onNatrag: () => void;
}) {
  const misici = [...new Set(istezanja.flatMap((i) => i.misici.slice(0, 1)))].map((m) => NAZIV_MISICA[m].toLowerCase());
  return (
    <PunEkran oznaka={`Cool-down · about ${minutaIstezanja(istezanja)} min`} naslov="Stretch"
      uvod={`For what worked today: ${misici.join(', ')}. One after another, no breaks. Breathe out slowly and ease in, never into pain.`}
      gumb="Done, finish the workout" preskoci="Skip stretching" onGotovo={onGotovo} onPreskoci={onPreskoci} onNatrag={onNatrag}>
      <ol className="priprema-popis istezanja" aria-label="Stretches">
        {istezanja.map((i, k) => (
          <li key={i.id}>
            <span className="red razmak" style={{ gap: 10, alignItems: 'baseline' }}>
              <strong>{k + 1}. {i.naziv}</strong>
              <span className="istezanje-vrijeme">{i.sekunde} s{i.straneObje ? ' each side' : ''}</span>
            </span>
            <span className="sporedno">{i.kako}</span>
          </li>
        ))}
      </ol>
    </PunEkran>
  );
}
