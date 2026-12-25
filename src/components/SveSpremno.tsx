import { useEffect } from 'react';
import { useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { SPLITOVI } from '../lib/plan';
import { PROGRAMI } from '../lib/programi';
import { useNatrag } from '../lib/android';
import { zvukZnacke } from '../lib/zvuk';

/**
 * The end of the first setup, made to feel like a win: a tick draws itself, and the plan they just made is
 * summed up in a few lines. People remember how something ends, so the first impression ends on a high.
 */
export function SveSpremno({ onZatvori }: { onZatvori: () => void }) {
  const { p } = useStanje();
  useNatrag(true, onZatvori);
  useEffect(() => {
    const sat = setTimeout(() => zvukZnacke(), 700);
    return () => clearTimeout(sat);
  }, []);
  const plan = p.plan;
  const naziv = PROGRAMI.find((x) => x.id === plan?.programId)?.naziv ?? SPLITOVI.find((x) => x.id === plan?.splitId)?.naziv ?? plan?.splitNaziv ?? 'Your plan';
  const prvi = plan?.dani[0];
  return (
    <div className="sve-spremno" role="dialog" aria-modal="true" aria-labelledby="sve-spremno-naslov">
      <div className="sve-spremno-sredina">
      <svg className="sve-spremno-kvacica" viewBox="0 0 96 96" width="96" height="96" aria-hidden="true">
        <circle cx="48" cy="48" r="44" pathLength={1} />
        <path d="M30 49l12 12 25-26" pathLength={1} />
      </svg>
      <h1 id="sve-spremno-naslov">You&apos;re all set{p.profil.ime ? `, ${p.profil.ime}` : ''}!</h1>
      <ul className="sve-spremno-popis">
        <li><span>Plan</span><strong>{naziv.replace(/, \d days?$/, '')}</strong></li>
        <li><span>Every week</span><strong>{mn(p.profil.daniTjedno, 'workout')}</strong></li>
        {prvi && <li><span>First up</span><strong>{prvi.naziv} · {mn(prvi.vjezbe.length, 'exercise')}</strong></li>}
      </ul>
      <p className="sporedno" style={{ textAlign: 'center', maxWidth: 320 }}>
        In your first workout you pick the weights. From then on the app fills them in and raises them as you get stronger.
      </p>
      </div>
      <button type="button" className="gumb glavni" style={{ alignSelf: 'stretch' }} onClick={onZatvori}>Let&apos;s go</button>
    </div>
  );
}
