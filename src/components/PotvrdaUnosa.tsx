import { opisSerije } from '../lib/format';
import type { Sumnja, Vrijednosti } from '../lib/sumnja';
import type { Vjezba } from '../types';
import { Sheet } from './Sheet';

/** Asked once when a set looks mistyped, before it can hand out a rank: fix it, take the likely number, or it's right. */
export function PotvrdaUnosa({ sumnja, v, onIspravi, onPrijedlog, onTocno }: {
  sumnja: Sumnja; v: Vjezba; onIspravi: () => void; onPrijedlog: (x: Vrijednosti) => void; onTocno: () => void;
}) {
  return (
    <Sheet naslov={`${sumnja.broj}?`} onZatvori={onIspravi}>
      <p>{v.naziv}. {sumnja.razlog} Is this right?</p>
      {sumnja.prijedlog && <button type="button" className="gumb glavni" onClick={() => onPrijedlog(sumnja.prijedlog!)}>I meant {opisSerije(sumnja.prijedlog, v)}</button>}
      <button type="button" className={sumnja.prijedlog ? 'gumb' : 'gumb glavni'} onClick={onIspravi}>Fix it</button>
      <button type="button" className="tekst-gumb" style={{ alignSelf: 'center' }} onClick={onTocno}>It's right, save it</button>
    </Sheet>
  );
}
