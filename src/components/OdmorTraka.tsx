import { br, formatVrijeme } from '../lib/format';
import { RIR_OPCIJE, RPE_OPCIJE, type Napor, type NacinOcjene } from '../lib/rpe';
import type { Ocjena } from '../types';

/** The rest, big and in sight whatever is open over it. */
export function OdmorTraka({ preostalo, ukupno, poslije, onPomak, onKraj }: {
  preostalo: number; ukupno: number;
  /** The set that comes after it. */
  poslije: string | null;
  onPomak: (s: number) => void; onKraj: () => void;
}) {
  const traje = preostalo > 0;
  return (
    <div className={`odmor${traje ? '' : ' gotov'}`}>
      <span className="odmor-broj" aria-label={traje ? `Rest ${formatVrijeme(preostalo)}` : 'Rest is over'}>{traje ? formatVrijeme(preostalo) : 'Go'}</span>
      <span className="odmor-oznaka" role="status">{traje ? (poslije ? `Then ${poslije}` : 'Rest') : 'Rest is over'}</span>
      {traje && (<>
        <button type="button" className="odmor-gumb" aria-label="15 seconds less" onClick={() => onPomak(-15)}>−15</button>
        <button type="button" className="odmor-gumb" aria-label="15 seconds more" onClick={() => onPomak(15)}>+15</button>
      </>)}
      <button type="button" className="odmor-gumb" onClick={onKraj}>{traje ? 'Skip' : 'Close'}</button>
      <div className="odmor-traka"><span style={{ transform: `scaleX(${traje ? preostalo / ukupno : 0})` }} /></div>
    </div>
  );
}

const OSJECAJ: [Ocjena, string][] = [['lako', 'Easy'], ['taman', 'Just right'], ['tesko', 'Hard']];
const PITANJE: Record<NacinOcjene, string> = { osjecaj: 'How did it feel?', rir: 'How many reps in reserve?', rpe: 'What RPE was that?' };

/** How hard a set was, asked the moment the rest begins: the next set waits for the answer. */
export function OcjenaSerije({ nacin, serija, odabrano, onOcijeni }: {
  nacin: NacinOcjene;
  /** The set it asks about, as text, when the rest over the question doesn't make it plain. */
  serija: string | null;
  odabrano: Napor | null; onOcijeni: (n: Napor) => void;
}) {
  const je = (n: Napor) => !!odabrano && JSON.stringify(odabrano) === JSON.stringify(n);
  return (
    <div className={`napor-kutija ${nacin}`} role="group" aria-label={PITANJE[nacin]}>
      <span>{nacin === 'osjecaj' ? <>How was {serija ? <b>{serija}</b> : 'it'}?</> : nacin === 'rir' ? (serija ? <><b>{serija}</b>, reps in reserve?</> : 'Reps in reserve?') : <>What RPE was {serija ? <b>{serija}</b> : 'that'}?</>}</span>
      <div className="napor-izbor">
        {nacin === 'rir' ? RIR_OPCIJE.map((o) => (
          <button key={o.v} type="button" className="cip" title={o.opis} aria-label={`${o.naziv} RIR: ${o.opis}`} aria-pressed={je({ rir: o.v })} onClick={() => onOcijeni({ rir: o.v })}>{o.naziv}</button>
        )) : nacin === 'rpe' ? RPE_OPCIJE.map((o) => (
          <button key={o.v} type="button" className="cip" title={o.opis} aria-label={`RPE ${o.v}: ${o.opis}`} aria-pressed={je({ rpe: o.v })} onClick={() => onOcijeni({ rpe: o.v })}>{br(o.v)}</button>
        )) : OSJECAJ.map(([o, naziv]) => (
          <button key={o} type="button" className="cip" aria-pressed={je({ ocjena: o })} onClick={() => onOcijeni({ ocjena: o })}>{naziv}</button>
        ))}
      </div>
    </div>
  );
}
