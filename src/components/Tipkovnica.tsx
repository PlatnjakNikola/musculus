import type { ReactNode } from 'react';
import { br } from '../lib/format';
import type { Polje } from '../lib/tipkovnica';
import { Ikona } from './Ikona';

const BROJEVI = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];

/**
 * The workout's own number pad. The phone's covers half the screen, has no Next on an iPhone and can't add a plate;
 * this one has Save always under the thumb. The box keeps the cursor while its keys are tapped.
 */
export function Tipkovnica({ polje, info, onTipka, onPomak, onDalje, spremi, onZatvori }: {
  polje: Polje;
  /** The plates and what the set can bring, over the keys. */
  info?: ReactNode;
  onTipka: (tipka: string) => void;
  onPomak: (za: number) => void;
  /** On to the next box, when there is one. */
  onDalje?: () => void;
  spremi: { naziv: string; opis: string; moze: boolean; radi: () => void };
  onZatvori: () => void;
}) {
  const zadrzi = (e: { preventDefault: () => void }) => e.preventDefault();
  const tipka = (t: string) => <button key={t} type="button" onClick={() => onTipka(t)} disabled={t === '.' && !polje.decimale}>{t}</button>;
  return (
    <div className="tipke" role="group" aria-label="Number pad" onPointerDown={zadrzi} onMouseDown={zadrzi}>
      <div className="tipke-vrh">
        {info}
        <button type="button" className="tipke-zatvori" aria-label="Close the number pad" onClick={onZatvori}><Ikona ime="dolje2" velicina={20} /></button>
      </div>
      <div className="tipke-mreza">
        {BROJEVI[0].map(tipka)}
        <button type="button" className="uz" aria-label={`${br(polje.korak, 2)} less`} onClick={() => onPomak(-polje.korak)}>−{br(polje.korak, 2)}</button>
        {BROJEVI[1].map(tipka)}
        <button type="button" className="uz" aria-label={`${br(polje.korak, 2)} more`} onClick={() => onPomak(polje.korak)}>+{br(polje.korak, 2)}</button>
        {BROJEVI[2].map(tipka)}
        <button type="button" className="uz" aria-label="Delete a digit" onClick={() => onTipka('brisi')}><Ikona ime="brisi" velicina={22} /></button>
        {tipka('.')}{tipka('0')}
        {onDalje && <button type="button" className="uz" onClick={onDalje}>Next</button>}
        <button type="button" className={`spremi${onDalje ? '' : ' siroko'}`} aria-label={spremi.opis} disabled={!spremi.moze} onClick={spremi.radi}>{spremi.naziv}</button>
      </div>
    </div>
  );
}
