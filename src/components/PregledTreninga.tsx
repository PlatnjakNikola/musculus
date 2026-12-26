import { Link } from 'react-router-dom';
import { bojaDana } from './PlakatDana';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';
import { TijeloKarta } from './TijeloKarta';
import { NAZIV_MISICA } from '../data/vjezbe';
import { opisPlana, teretDana, type MisiciDana, type StavkaDana } from '../lib/danas';
import { grupa } from '../lib/tok';
import { mn } from '../lib/format';
import type { PlanVjezba, Vjezba } from '../types';

/**
 * The whole workout before it starts: every exercise, with supersets and drop sets marked, then one button that starts it.
 * Supersets get the same letters as in the workout (A, B, ...). For today's workout also the weights and both sides of the
 * body with its muscles.
 */
export function PregledTreninga({ naziv, vjezbe, minuta, opis, spremno = 'The warm-up comes first.', katalog, biljeska, danas, krece, onKreni, onZatvori }: {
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
  /** Today's workout, opened from its poster. */
  danas?: { misici: MisiciDana; stavke: StavkaDana[] };
  krece: boolean;
  onKreni: () => void;
  onZatvori: () => void;
}) {
  const slovo = (pocetak: number) => {
    let n = 0;
    for (let k = 0; k <= pocetak; k++) if (!vjezbe[k].uz && vjezbe[k + 1]?.uz) n++;
    return String.fromCharCode(64 + n);
  };

  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      <span className="sporedno" style={{ marginTop: -8 }}>{opis ?? `about ${minuta} min · ${mn(vjezbe.length, 'exercise')}`}</span>
      {biljeska && (
        <section className="kartica uska" style={{ gap: 4 }} aria-label="Note from last time">
          <h2>Note from last time</h2>
          <span style={{ whiteSpace: 'pre-wrap' }}>{biljeska}</span>
        </section>
      )}
      {danas && danas.misici.glavni.size > 0 && (
        <div className="pregled-tijelo">
          <TijeloKarta boja={bojaDana(danas.misici)}
            opis={(m) => `${NAZIV_MISICA[m]}${danas.misici.glavni.has(m) ? ': main' : danas.misici.pomocni.has(m) ? ': helping' : ''}`}
            legenda={[['var(--misic)', 'Main'], ...(danas.misici.pomocni.size ? [['var(--misic2)', 'Helping'] as [string, string]] : [])]} />
        </div>
      )}
      <ol className="popis" aria-label="The whole workout">
        {vjezbe.map((pv, i) => {
          const g = grupa(vjezbe, i);
          const v = katalog.get(pv.vjezbaId);
          const stavka = danas?.stavke.find((s) => s.pv === pv);
          const teret = stavka && teretDana(stavka);
          return (
            <li key={`${pv.vjezbaId}-${i}`} className="red razmak" style={{ gap: 12, minHeight: danas ? 60 : 48 }}>
              <span className="stup" style={{ gap: 0, minWidth: 0 }}>
                <strong style={{ fontWeight: 600 }}>{v?.naziv ?? pv.vjezbaId}</strong>
                {danas && v && <span className="sporedno">{opisPlana(pv, v)}</span>}
              </span>
              <span className="red" style={{ gap: 8, flex: 'none' }}>
                {g.length > 1 && <span className="pregled-oznaka ss">Superset {slovo(g[0])}</span>}
                {pv.dropset && <span className="pregled-oznaka">Drop set</span>}
                {teret && <strong className="tablicni">{teret}</strong>}
              </span>
            </li>
          );
        })}
      </ol>
      <span className="sporedno" style={{ textAlign: 'center' }}>{spremno}</span>
      <button type="button" className="gumb glavni" disabled={krece} onClick={onKreni}><Ikona ime="igraj" velicina={18} />{danas ? 'Start' : "Let's go"}</button>
      {danas
        ? <Link to="/plan" className="tekst-gumb mali" style={{ alignSelf: 'center' }}>Change your plan</Link>
        : <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={onZatvori}>Not now</button>}
    </Sheet>
  );
}
