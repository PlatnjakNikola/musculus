import type { CSSProperties } from 'react';
import { mn, tisuce } from '../lib/format';
import { rijec } from '../lib/jezik';
import { ZADNJA_LIGA, type Boss, type StanjeRanga } from '../lib/rangLiga';
import { bojaLige, Mjesto } from './LigaPrikaz';
import { prevedi } from '../lib/jezik';

const BROJKE = ['', prevedi('One'), prevedi('Two'), prevedi('Three')];

/** What is still needed, in one line: "Two more new PRs in the next 5 workouts", and at the end "Last workout: one more new PR". */
export function stoTreba(b: Boss): string {
  const fali = b.potrebno - b.pr.length, ostalo = b.rok - b.treninga;
  const sto = `${BROJKE[fali] ?? fali} ${b.pr.length ? rijec(fali, prevedi('more new PR')) : rijec(fali, 'new PR')}`;
  return ostalo === 1 ? prevedi('Last workout: {0}{1}', sto[0].toLowerCase(), sto.slice(1)) : prevedi('{0} in the next {1}', sto, mn(ostalo, 'workout'));
}

/** One stamp for every PR the boss takes, gold once it's done. */
export function Pecati({ od, imam }: { od: number; imam: number }) {
  return (
    <span className="boss-pecati" role="img" aria-label={prevedi('{0} of {1} PRs', imam, od)}>
      {Array.from({ length: od }, (_, i) => <b key={i} aria-hidden="true" className={i < imam ? 'da' : undefined}>PR</b>)}
    </span>
  );
}

/** A dash for every workout the boss waits for: they fill from the left as the workouts are done, and the last one left is red. */
export function CrticeTreninga({ od, ostalo }: { od: number; ostalo: number }) {
  return (
    <span className="boss-treninzi" aria-hidden="true">
      {Array.from({ length: od }, (_, i) => <i key={i} className={i < od - ostalo ? 'prosao' : ostalo === 1 ? 'zadnji' : undefined} />)}
    </span>
  );
}

/** The league's bar with what it leads to. */
export function TrakaLige({ r }: { r: Pick<StanjeRanga, 'liga' | 'divizija' | 'xp' | 'velicina'> }) {
  const vrh = r.liga === ZADNJA_LIGA && r.divizija === 2;
  const posto = vrh ? 100 : Math.min(100, (r.xp / r.velicina) * 100);
  return (
    <div className="rang-traka-okvir" style={{ '--liga': bojaLige(r.liga) } as CSSProperties}>
      <div className="rang-traka"><span style={{ width: `${posto}%` }} /></div>
      <div className="red razmak rang-traka-tekst">
        <span><strong>{tisuce(r.xp)}</strong>{vrh ? prevedi(' XP · no top here') : ` / ${tisuce(r.velicina)} XP`}</span>
        {!vrh && <span>{r.divizija < 2 ? <>{prevedi('Next:')}{' '}<Mjesto liga={r.liga} divizija={r.divizija + 1} velicina={7} /></> : prevedi('to the boss')}</span>}
      </div>
    </div>
  );
}
