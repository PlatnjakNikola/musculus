import type { Polje } from '../lib/tipkovnica';
import { Ikona } from './Ikona';

/**
 * The workout's own number pad: plain digits on lines, the same lines as under the numbers they go into. The phone's
 * covers half the screen and has no Next on an iPhone. The box keeps the cursor while its keys are tapped.
 */
export function Tipkovnica({ polje, onTipka, zadnja }: {
  polje: Polje;
  onTipka: (tipka: string) => void;
  /** The key in the corner: on to the next step, or Save where nothing comes after it. */
  zadnja: { naziv: string; opis?: string; moze: boolean; radi: () => void };
}) {
  const zadrzi = (e: { preventDefault: () => void }) => e.preventDefault();
  const tipka = (t: string) => <button key={t} type="button" onClick={() => onTipka(t)} disabled={t === '.' && !polje.decimale}>{t}</button>;
  return (
    <div className="tipke" role="group" aria-label="Number pad" onPointerDown={zadrzi} onMouseDown={zadrzi}>
      {['1', '2', '3'].map(tipka)}
      <button type="button" aria-label="Delete a digit" onClick={() => onTipka('brisi')}><Ikona ime="brisi" velicina={24} /></button>
      {['4', '5', '6', '7', '8', '9', '.', '0'].map(tipka)}
      <button type="button" className="zadnja" aria-label={zadnja.opis} disabled={!zadnja.moze} onClick={zadnja.radi}>{zadnja.naziv}</button>
    </div>
  );
}
