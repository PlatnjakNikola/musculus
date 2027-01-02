import { opisSerije } from '../lib/format';
import type { Sumnja, Vrijednosti } from '../lib/sumnja';
import type { Vjezba } from '../types';
import { Sheet } from './Sheet';
import { prevedi } from '../lib/jezik';

/** Asked once when a set looks mistyped, before it can hand out a rank: fix it, take the likely number, or it's right. */
export function PotvrdaUnosa({ sumnja, v, onIspravi, onPrijedlog, onTocno }: {
  sumnja: Sumnja; v: Vjezba; onIspravi: () => void; onPrijedlog: (x: Vrijednosti) => void; onTocno: () => void;
}) {
  return (
    <Sheet naslov={`${sumnja.broj}?`} onZatvori={onIspravi}>
      <p>{prevedi('{0}. {1} Is this right?', v.naziv, sumnja.razlog)}</p>
      {sumnja.prijedlog && <button type="button" className="gumb glavni" onClick={() => onPrijedlog(sumnja.prijedlog!)}>{prevedi('I meant {0}', opisSerije(sumnja.prijedlog, v))}</button>}
      <button type="button" className={sumnja.prijedlog ? 'gumb' : 'gumb glavni'} onClick={onIspravi}>{prevedi('Fix it')}</button>
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center' }} onClick={onTocno}>{prevedi('It\'s right, save it')}</button>
    </Sheet>
  );
}
