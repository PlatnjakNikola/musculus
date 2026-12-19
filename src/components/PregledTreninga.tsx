import { Ikona } from './Ikona';
import { Sheet } from './Sheet';
import { grupa } from '../lib/tok';
import { mn } from '../lib/format';
import type { PlanVjezba, Vjezba } from '../types';

/**
 * The workout's exercises before it starts, just their names, with supersets and drop sets marked, then one button that
 * starts it. Supersets get the same letters as in the workout (A, B, ...).
 */
export function PregledTreninga({ naziv, vjezbe, minuta, opis, spremno = 'Ready? The warm-up comes first.', katalog, biljeska, krece, onKreni, onZatvori }: {
  naziv: string;
  /** The note written at the end of the last workout of this day, shown only when there was one. */
  biljeska?: string;
  vjezbe: PlanVjezba[];
  minuta?: number;
  /** The line under the title instead of the time and count (a walk says how long and how fast). */
  opis?: string;
  /** The line above the button: rest-day activities have no warm-up to mention. */
  spremno?: string;
  katalog: Map<string, Vjezba>;
  krece: boolean;
  onKreni: () => void;
  onZatvori: () => void;
}) {
  const slovo = (pocetak: number) => {
    let n = 0;
    for (let k = 0; k <= pocetak; k++) if (!vjezbe[k].uz && vjezbe[k + 1]?.uz) n++;
    return String.fromCharCode(64 + n);
  };

  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      <span className="sporedno" style={{ marginTop: -8 }}>{opis ?? `about ${minuta} min · ${mn(vjezbe.length, 'exercise')}`}</span>
      {biljeska && (
        <section className="kartica uska" style={{ gap: 4 }} aria-label="Note from last time">
          <span className="oznaka plava">Note from last time</span>
          <span style={{ whiteSpace: 'pre-wrap' }}>{biljeska}</span>
        </section>
      )}
      <ol className="popis" aria-label="The whole workout">
        {vjezbe.map((pv, i) => {
          const g = grupa(vjezbe, i);
          return (
            <li key={`${pv.vjezbaId}-${i}`} className="red razmak" style={{ gap: 12, minHeight: 48 }}>
              <strong style={{ fontWeight: 600, minWidth: 0 }}>{katalog.get(pv.vjezbaId)?.naziv ?? pv.vjezbaId}</strong>
              <span className="red" style={{ gap: 6, flex: 'none' }}>
                {g.length > 1 && <span className="pregled-oznaka ss">Superset {slovo(g[0])}</span>}
                {pv.dropset && <span className="pregled-oznaka">Drop set</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <span className="sporedno" style={{ textAlign: 'center' }}>{spremno}</span>
      <button type="button" className="gumb glavni" disabled={krece} onClick={onKreni}><Ikona ime="igraj" velicina={18} />Let's go</button>
      <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={onZatvori}>Not now</button>
    </Sheet>
  );
}
