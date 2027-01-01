import { useState } from 'react';
import { KATEGORIJE_NAZIVI } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { RANG_KATEGORIJE } from '../lib/analiza';
import { tezina } from '../lib/jedinice';
import { potrebnoZaBodove, RANG_NAZIVI, RANGOVI, type Rang } from '../lib/rang';
import { Ikona } from './Ikona';
import { RankIcon } from './RankIcon';
import { Sheet } from './Sheet';
import { UsporedbaRed } from './Usporedba';

/** The seven ranks from the lowest, yours bigger and those above it still grey: the same picture as the leagues have. */
function PutRangova({ rang }: { rang: Rang | null }) {
  const moj = rang ? RANGOVI.indexOf(rang) : -1;
  return (
    <div className="put-liga put-rangova" role="img" aria-label={`Ranks from lowest: ${RANGOVI.map((r) => RANG_NAZIVI[r]).join(', ')}.${rang ? ` You're ${RANG_NAZIVI[rang]}.` : ''}`}>
      {RANGOVI.map((r, i) => (
        <div key={r} className={`put-liga-korak${i === moj ? ' tvoja' : ''}${i > moj ? ' iznad' : ''}`}>
          <RankIcon rang={r} size={i === moj ? 60 : 48} ziv={i === moj} />
          <span>{RANG_NAZIVI[r]}</span>
        </div>
      ))}
    </div>
  );
}

/** At the end of Strength, each one tap away: the last 30 days beside the ones before, then the seven ranks and what decides them. */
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
      <li><UsporedbaRed /></li>
      <li>
        <button type="button" className="popis-red postavka" onClick={() => setOtvoreno(true)}>
          <RankIcon rang={rang ?? 'gold'} size={32} />
          <span className="postavka-naziv">Ranks and rules</span>
          {rang && <span className="sporedno postavka-sada">{RANGOVI.indexOf(rang) + 1} of {RANGOVI.length}</span>}
          <Ikona ime="strelica" velicina={16} />
        </button>
      </li>
      {otvoreno && (
        <Sheet naslov="How ranks work" onZatvori={() => setOtvoreno(false)}>
          <PutRangova rang={rang} />
          <ul className="pravila-popis">
            <li>A rank shows how strong you are: your best sets against your bodyweight and sex{pr.dob > 40 ? ', with your age counted in' : ''}.</li>
            <li>Every rank has three steps: III, II, then I, the strongest.</li>
            {pr.kilaza && !p.profil.sakrijKilazu && (
              <li>For you, one rep of {benchZa('gold')} on the bench is {RANG_NAZIVI.gold}, {benchZa('platinum')} is {RANG_NAZIVI.platinum} and {benchZa('mythic')} is {RANG_NAZIVI.mythic}. Lighter sets count too, up to 10 reps.</li>
            )}
            <li>{RANG_KATEGORIJE.slice(0, -1).map((k) => KATEGORIJE_NAZIVI[k]).join(', ')} and {KATEGORIJE_NAZIVI[RANG_KATEGORIJE.at(-1)!]} each have a rank, from the best exercise in the group.</li>
            <li>Your overall rank is the average of the groups. It needs at least three.</li>
            <li>Only the last 12 weeks count, so a rank can drop. Today tells you before it does.</li>
          </ul>
          <button type="button" className="gumb" onClick={() => setOtvoreno(false)}>Got it</button>
        </Sheet>
      )}
    </ul>
  );
}
