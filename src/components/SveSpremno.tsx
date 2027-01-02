import { useEffect } from 'react';
import { useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { SPLITOVI } from '../lib/plan';
import { PROGRAMI } from '../lib/programi';
import { SipkaNapretka } from './SipkaNapretka';
import { useNatrag } from '../lib/android';
import { zvukZnacke } from '../lib/zvuk';
import { kratkiNaziv } from '../lib/baza';
import { prevedi } from '../lib/jezik';

/**
 * The end of the first setup, made to feel like a win: the bar the questions were loading is full, and the plan they
 * just made is summed up in a few lines. People remember how something ends, so the first impression ends on a high.
 */
export function SveSpremno({ onZatvori }: { onZatvori: () => void }) {
  const { p } = useStanje();
  useNatrag(true, onZatvori);
  useEffect(() => {
    const sat = setTimeout(() => zvukZnacke(), 300);
    return () => clearTimeout(sat);
  }, []);
  const plan = p.plan;
  const naziv = PROGRAMI.find((x) => x.id === plan?.programId)?.naziv ?? SPLITOVI.find((x) => x.id === plan?.splitId)?.naziv ?? plan?.splitNaziv ?? prevedi('Your plan');
  const prvi = plan?.dani[0];
  return (
    <div className="sve-spremno" role="dialog" aria-modal="true" aria-labelledby="sve-spremno-naslov">
      <div className="sve-spremno-sredina">
      <SipkaNapretka puna />
      <h1 id="sve-spremno-naslov">{prevedi('Your plan is ready{0}', p.profil.ime ? `, ${p.profil.ime}` : '')}.</h1>
      <p className="sporedno">{prevedi('Now somebody has to lift.')}</p>
      <ul className="sve-spremno-popis">
        <li><span>{prevedi('Plan')}</span><strong>{kratkiNaziv(naziv)}</strong></li>
        <li><span>{prevedi('Every week')}</span><strong>{mn(p.profil.daniTjedno, 'workout')}</strong></li>
        {prvi && <li><span>{prevedi('First up')}</span><strong>{prvi.naziv} · {mn(prvi.vjezbe.length, 'exercise')}</strong></li>}
      </ul>
      </div>
      <button type="button" className="gumb glavni" style={{ alignSelf: 'stretch' }} onClick={onZatvori}>{prevedi('Let\'s go')}</button>
    </div>
  );
}
