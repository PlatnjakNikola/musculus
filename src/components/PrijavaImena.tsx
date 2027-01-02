import { useState } from 'react';
import { createPortal } from 'react-dom';
import { KONTAKT } from '../lib/pristanak';
import { Cipovi } from './Cipovi';
import { Sheet } from './Sheet';

/** Someone on a ladder: two can have the same name, so the place and the score say which one. */
export interface Prijavljeni { ime: string; mjesto: number; rezultat: string }

const STO = ['The name', 'Impossible score'] as const;

/** A quiet way to say that a name is out of line or a score can't be real. It opens an email with everything needed already in it. */
export function PrijavaImena({ ljestvica, ljudi }: { ljestvica: string; ljudi: Prijavljeni[] }) {
  const [otvoreno, setOtvoreno] = useState(false);
  const [mjesto, setMjesto] = useState<number | null>(null);
  const [sto, setSto] = useState<(typeof STO)[number] | null>(null);
  if (!ljudi.length) return null;
  const tko = ljudi.find((x) => x.mjesto === mjesto);
  const zatvori = () => { setOtvoreno(false); setMjesto(null); setSto(null); };
  const tekst = tko && sto && [`Who: ${tko.ime}, place ${tko.mjesto}, ${tko.rezultat}`, `Where: ${ljestvica}`, `What's wrong: ${sto}`, '', 'Anything to add:', ''].join('\r\n');
  return (
    <>
      <button type="button" className="tekst-gumb mali prijava-imena" aria-haspopup="dialog" onClick={() => setOtvoreno(true)}>Report a name or a score</button>
      {otvoreno && createPortal(
        <Sheet naslov="Report" onZatvori={zatvori}>
          <span className="sporedno">Who is it about?</span>
          <Cipovi oznaka="Who is it about?" opcije={ljudi.map((x) => [x.mjesto, x.ime])} vrijednost={mjesto ?? -1} onChange={setMjesto} />
          <span className="sporedno">What's wrong?</span>
          <Cipovi oznaka="What's wrong?" opcije={STO.map((x) => [x, x])} vrijednost={sto ?? ''} onChange={(x) => setSto(x as (typeof STO)[number])} />
          {tekst
            ? <a className="gumb glavni" href={`mailto:${KONTAKT}?subject=${encodeURIComponent('Musculus league report')}&body=${encodeURIComponent(tekst)}`} onClick={() => setTimeout(zatvori, 0)}>Write the email</a>
            : <button type="button" className="gumb glavni" disabled>{tko ? 'Pick what\'s wrong' : 'Pick who it is'}</button>}
          <span className="sporedno mali">Opens your mail app, to {KONTAKT}. Nobody in the league sees it.</span>
        </Sheet>,
        document.body
      )}
    </>
  );
}
