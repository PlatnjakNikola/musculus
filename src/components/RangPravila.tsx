import { useState } from 'react';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { RANG_KATEGORIJE } from '../lib/analiza';
import { tezina } from '../lib/jedinice';
import { potrebnoZaBodove, RANG_NAZIVI, RANGOVI, type Rang } from '../lib/rang';
import { Ikona } from './Ikona';
import { RankIcon } from './RankIcon';
import { Sheet } from './Sheet';
import { BrojkeRed } from './Brojke';
import { prevedi } from '../lib/jezik';

/** The seven ranks from the lowest, yours bigger and those above it still grey: the same picture as the leagues have. */
function PutRangova({ rang }: { rang: Rang | null }) {
  const moj = rang ? RANGOVI.indexOf(rang) : -1;
  return (
    <div className="put-liga put-rangova" role="img" aria-label={prevedi('Ranks from lowest: {0}.{1}', RANGOVI.map((r) => RANG_NAZIVI[r]).join(', '), rang ? ` ${prevedi('You\'re {0}.', RANG_NAZIVI[rang])}` : '')}>
      {RANGOVI.map((r, i) => (
        <div key={r} className={`put-liga-korak${i === moj ? ' tvoja' : ''}${i > moj ? ' iznad' : ''}`}>
          <RankIcon rang={r} size={i === moj ? 60 : 48} ziv={i === moj} />
          <span>{RANG_NAZIVI[r]}</span>
        </div>
      ))}
    </div>
  );
}

/** At the end of Strength, each one tap away: the numbers of the last 30 days, then the seven ranks and what decides them. */
export function RangPravila() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const rang = pr.ukupno?.rang ?? null;
  const benchZa = (r: Rang) => {
    const kg = potrebnoZaBodove('bench', RANGOVI.indexOf(r) * 3, p.profil.spol, pr.kilaza, pr.dob);
    return kg === null ? '' : tezina(kg, null, 0);
  };
  return (
    <ul className="popis kartica postavke-popis">
      <li><BrojkeRed /></li>
      <li>
        <button type="button" className="popis-red postavka" onClick={() => setOtvoreno(true)}>
          <RankIcon rang={rang ?? 'gold'} size={32} />
          <span className="postavka-naziv">{prevedi('Ranks and rules')}</span>
          {rang && <span className="sporedno postavka-sada">{prevedi('{0} of {1}', RANGOVI.indexOf(rang) + 1, RANGOVI.length)}</span>}
          <Ikona ime="strelica" velicina={16} />
        </button>
      </li>
      {otvoreno && (
        <Sheet naslov={prevedi('How ranks work')} onZatvori={() => setOtvoreno(false)}>
          <PutRangova rang={rang} />
          <ul className="pravila-popis">
            <li>{prevedi('A rank shows how strong you are: your best sets against your bodyweight and sex{0}', pr.dob > 40 ? prevedi(', with your age counted in') : '')}.</li>
            <li>{prevedi('Every rank has three steps: III, II, then I, the strongest.')}</li>
            {pr.kilaza && !p.profil.sakrijKilazu && (
              <li>{prevedi('For you, one rep of {0} on the bench is {1}, {2} is {3} and {4} is {5}. Lighter sets count too, up to 10 reps.', benchZa('gold'), RANG_NAZIVI.gold, benchZa('platinum'), RANG_NAZIVI.platinum, benchZa('mythic'), RANG_NAZIVI.mythic)}</li>
            )}
            <li>{prevedi('{0} and {1} each have a rank, from the best exercise in the group.', RANG_KATEGORIJE.slice(0, -1).map((k) => KATEGORIJE_NAZIVI[k]).join(', '), KATEGORIJE_NAZIVI[RANG_KATEGORIJE.at(-1)!])}</li>
            <li>{prevedi('Your overall rank is the average of the groups. It needs at least three.')}</li>
            <li>{prevedi('Only the last 12 weeks count, so a rank can drop. Today tells you before it does.')}</li>
          </ul>
          <button type="button" className="gumb" onClick={() => setOtvoreno(false)}>{prevedi('Got it')}</button>
        </Sheet>
      )}
    </ul>
  );
}
