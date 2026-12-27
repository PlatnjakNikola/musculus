import { type ReactNode, type Ref } from 'react';
import { br } from '../lib/format';
import { RIR_OPCIJE, RPE_OPCIJE, type Napor, type NacinOcjene } from '../lib/rpe';
import type { Ocjena } from '../types';

const OSJECAJ: [Ocjena, string][] = [['lako', 'Easy'], ['taman', 'Just right'], ['tesko', 'Hard']];
const PITANJE: Record<NacinOcjene, string> = { osjecaj: 'How did it feel?', rir: 'How many more could you do?', rpe: 'How hard was it?' };

/** How hard the set was, in the place of the number pad: the last thing about a set, and the answer saves it. From easy to hard, whichever way sets are rated. */
export function OcjenaSerije({ nacin, odabrano, miruje, kreni, uputa, onOcijeni, ref }: {
  nacin: NacinOcjene;
  odabrano: Napor | null;
  /** Already answered: it stands a moment longer, so the answer is seen. */
  miruje: boolean;
  /** The rest is over. */
  kreni: boolean;
  uputa?: ReactNode;
  onOcijeni: (n: Napor) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  const gumb = (n: Napor, naziv: string, oznaka?: string) => (
    <button key={naziv} type="button" title={oznaka?.split(': ')[1]} aria-label={oznaka} disabled={miruje} onClick={() => onOcijeni(n)}
      aria-pressed={!!odabrano && JSON.stringify(odabrano) === JSON.stringify(n)}>{naziv}</button>
  );
  const rpe = (cijele: boolean) => RPE_OPCIJE.filter((o) => Number.isInteger(o.v) === cijele).map((o) => gumb({ rpe: o.v }, br(o.v), `RPE ${o.v}: ${o.opis}`));
  return (
    <div className={`ocjena ${nacin}`} role="group" aria-label={PITANJE[nacin]} tabIndex={-1} ref={ref}>
      <p className="ocjena-pitanje"><span>{PITANJE[nacin]}</span>{kreni && <strong role="status">Rest is over</strong>}</p>
      {nacin === 'osjecaj' ? <div className="ocjena-red">{OSJECAJ.map(([o, naziv]) => gumb({ ocjena: o }, naziv))}</div>
        : nacin === 'rir' ? <div className="ocjena-red">{[...RIR_OPCIJE].reverse().map((o) => gumb({ rir: o.v }, o.naziv, `${o.naziv} RIR: ${o.opis}`))}</div>
          : <><div className="ocjena-red">{rpe(true)}</div><div className="ocjena-red pola">{rpe(false)}</div></>}
      {uputa && <p className="ocjena-uputa">{uputa}</p>}
    </div>
  );
}
