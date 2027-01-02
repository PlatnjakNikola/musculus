import { useEffect, useRef, useState } from 'react';
import { Ikona } from './Ikona';
import { prevedi } from '../lib/jezik';

/**
 * A search box whose words are also kept outside, in the address. The box itself holds what is typed: the address is only
 * as new as the last drawing, so on a slow phone a box that read from it lost the letters typed in between.
 */
export function Trazilica({ vrijednost, onChange, ime, primjer, fokus, onFokus }: { vrijednost: string; onChange: (v: string) => void; ime: string; primjer: string; fokus?: boolean; onFokus?: () => void }) {
  const [tekst, setTekst] = useState(vrijednost);
  /** Written but not yet seen coming back. */
  const poslano = useRef<string[]>([]);
  useEffect(() => {
    const i = poslano.current.indexOf(vrijednost);
    if (i >= 0) poslano.current.splice(0, i + 1);
    else {
      // Changed by something else, like a tap on the tab at the bottom, which opens the screen without a search.
      poslano.current = [];
      setTekst(vrijednost);
    }
  }, [vrijednost]);
  const upisi = (v: string) => {
    poslano.current.push(v);
    setTekst(v);
    onChange(v);
  };
  return (
    <label className="trazilica">
      <Ikona ime="trazi" velicina={19} />
      <input type="text" autoFocus={fokus} enterKeyHint="search" autoComplete="off" value={tekst} aria-label={ime} placeholder={primjer} onFocus={onFokus} onChange={(e) => upisi(e.target.value)} />
      {tekst && <button type="button" aria-label={prevedi('Clear search')} onClick={() => upisi('')}><Ikona ime="zatvori" velicina={18} /></button>}
    </label>
  );
}
