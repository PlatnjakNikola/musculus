import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ImeVjezbe } from './ImeVjezbe';
import { LikoviDana } from './KarticaDana';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';
import { rijecimaDana, serijeIPonavljanja, type MisiciDana } from '../lib/danas';
import { grupa } from '../lib/tok';
import { ciljKardija } from '../lib/daljina';
import { imeIOprema, mn, uMinutama } from '../lib/format';
import type { PlanVjezba, Vjezba } from '../types';
import { rijec } from '../lib/jezik';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

/**
 * The whole workout before it starts: every exercise, with supersets and drop sets marked, then one button that starts it.
 * Supersets get the same letters as in the workout (A, B, ...). Today's workout also has its muscles, in words and on the body.
 */
export function PregledTreninga({ naziv, vjezbe, minuta, opis, spremno, katalog, biljeska, misici, krece, dno, bezPlana, onNatrag, onKreni, onZatvori }: {
  naziv: string;
  /** The note written at the end of the last workout of this day, shown only when there was one. */
  biljeska?: string;
  vjezbe: PlanVjezba[];
  minuta?: number;
  /** The line under the title instead of the time and count (a walk says how long and how fast). */
  opis?: string;
  /** The line above the button: rest-day activities have no warm-up to mention. */
  spremno?: string;
  katalog: Map<string, Vjezba>;
  /** Today's workout: its muscles, drawn on the body. */
  misici?: MisiciDana;
  krece: boolean;
  /** Other buttons than the one that starts it: a workout that is only being picked. */
  dno?: ReactNode;
  bezPlana?: boolean;
  /** Back to the list it was opened from. */
  onNatrag?: () => void;
  onKreni?: () => void;
  onZatvori: () => void;
}) {
  const slovo = (pocetak: number) => {
    let n = 0;
    for (let k = 0; k <= pocetak; k++) if (!vjezbe[k].uz && vjezbe[k + 1]?.uz) n++;
    return String.fromCharCode(64 + n);
  };

  // The equipment is said only where the name alone would leave two rows the same.
  const imena = vjezbe.map((pv) => { const v = katalog.get(pv.vjezbaId); return v ? imeIOprema(v)[0] : pv.vjezbaId; });

  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      {onNatrag && <button type="button" className="tekst-gumb odabir-natrag" onClick={onNatrag}><Ikona ime="natrag" velicina={18} />{prevedi('Back to the list')}</button>}
      {misici ? (
        <div className="red razmak pregled-info">
          <span className="stup" style={{ gap: 6 }}>
            <strong>{rijecimaDana(vjezbe, katalog)}</strong>
            <span className="sporedno">{prevediRedak('About {0} min with warm-up', minuta)}</span>
          </span>
          <LikoviDana m={misici} />
        </div>
      ) : <span className="sporedno">{opis ?? prevedi('About {0} min · {1}', minuta, mn(vjezbe.length, 'exercise'))}</span>}
      {biljeska && (
        <section className="kartica uska" style={{ gap: 4 }} aria-label={prevedi('Note from last time')}>
          <h2>{prevedi('Note from last time')}</h2>
          <span style={{ whiteSpace: 'pre-wrap' }}>{biljeska}</span>
        </section>
      )}
      <ol className="popis" aria-label={prevedi('The whole workout')}>
        {vjezbe.map((pv, i) => {
          const g = grupa(vjezbe, i);
          const v = katalog.get(pv.vjezbaId);
          const koliko = v && serijeIPonavljanja(pv, v), cilj = v && uMinutama(v) ? ciljKardija(pv, v) : '';
          const oprema = v && imena.filter((x) => x === imena[i]).length > 1 && imeIOprema(v)[1];
          return (
            <li key={`${pv.vjezbaId}-${i}`} className="red razmak">
              <span className="stup" style={{ gap: 2, minWidth: 0 }}>
                <strong style={{ fontWeight: 600 }}>{v ? <ImeVjezbe v={v} /> : pv.vjezbaId}</strong>
                {pv.napomena && <span className="sporedno mali">{pv.napomena}</span>}
                {(oprema || g.length > 1 || pv.dropset) && (
                  <span className="red sporedno" style={{ gap: 8, flexWrap: 'wrap' }}>
                    {oprema}
                    {g.length > 1 && <span className="pregled-oznaka ss">{prevedi('Superset {0}', slovo(g[0]))}</span>}
                    {pv.dropset && <span className="pregled-oznaka">{prevedi('Drop set')}</span>}
                  </span>
                )}
              </span>
              {cilj && <span className="sporedno pregled-serije"><b>{cilj}</b></span>}
              {koliko && <span className="sporedno pregled-serije"><b>{koliko.serija}</b> {rijec(koliko.serija, 'set')} · <b>{koliko.ponavljanja === 'hold' ? prevedi('hold') : koliko.ponavljanja}</b>{koliko.ponavljanja === 'hold' ? '' : ` ${prevedi('reps')}`}</span>}
            </li>
          );
        })}
      </ol>
      {misici && !bezPlana && <Link to="/plan" className="tekst-gumb mali" style={{ alignSelf: 'center', display: 'inline-flex', alignItems: 'center' }}>{prevedi('Change your plan')}</Link>}
      {spremno && <span className="sporedno" style={{ textAlign: 'center' }}>{spremno}</span>}
      <div className="pregled-dno">
        {dno ?? <button type="button" className="gumb glavni" disabled={krece} onClick={onKreni}><Ikona ime="igraj" velicina={18} />{prevedi('Let\'s go')}</button>}
        {!misici && !dno && <button type="button" className="tekst-gumb mali" onClick={onZatvori}>{prevedi('Not now')}</button>}
      </div>
    </Sheet>
  );
}
