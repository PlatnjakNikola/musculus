import { useMemo, useState } from 'react';
import { useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { izKg, jedinicaZa } from '../lib/jedinice';
import { DANA, usporedi, type Dana, type Razdoblje } from '../lib/usporedba';
import { formatDatum } from '../lib/vrijeme';
import { Ikona } from './Ikona';
import { ImeVjezbe } from './ImeVjezbe';
import { Sheet } from './Sheet';

const sati = (min: number) => (min < 60 ? `${min} min` : `${Math.round(min / 60)} h`);
/** Only records are good news by themselves: more sets or hours are not, so they stay without a colour. */
const REDOVI: [keyof Razdoblje, string, (n: number) => string, boolean?][] = [
  ['treninga', 'Workouts', String], ['serija', 'Working sets', String], ['minuta', 'Time', sati], ['rekorda', 'New PRs', String, true]
];

/** The last 30, 60 or 90 days beside as many before them: two bars for each number, then what got stronger. */
function Usporedba() {
  const { p, pr } = useStanje();
  const [dana, setDana] = useState<Dana>(30);
  const [sve, setSve] = useState(false);
  const u = useMemo(() => usporedi(p, dana, pr.kilaza), [p, dana, pr.kilaza]);
  return (
    <>
      <div className="segmenti" role="group" aria-label="Period">
        {DANA.map((d) => <button key={d} type="button" aria-pressed={dana === d} onClick={() => setDana(d)}>{d} days</button>)}
      </div>
      <dl className="usporedba">
        {REDOVI.map(([k, naziv, oblik, boja]) => {
          const sada = u.sada[k], prije = u.prije?.[k] ?? null, najvise = Math.max(sada, prije ?? 0, 1), razlika = prije === null ? 0 : sada - prije;
          return (
            <div key={k}>
              <dt>{naziv}</dt>
              <dd><strong>{oblik(sada)}</strong>{prije !== null && <span className={boja && razlika > 0 ? 'gore' : undefined}>{razlika ? `${razlika > 0 ? '+' : '−'}${oblik(Math.abs(razlika))}` : 'same'}<span className="sr"> compared with the {dana} days before</span></span>}</dd>
              {prije !== null && <dd className="usp-trake" aria-hidden="true"><i className="sada" style={{ width: `${(sada / najvise) * 100}%` }} /><i style={{ width: `${(prije / najvise) * 100}%` }} /></dd>}
            </div>
          );
        })}
      </dl>
      {u.prije ? <span className="usp-legenda sporedno mali"><i className="sada" />last {dana} days<i />the {dana} before</span>
        : <span className="sporedno mali">{u.odKada ? `There will be ${dana} days to compare with from ${formatDatum(u.odKada)}.` : 'Nothing to compare yet.'}</span>}
      {u.snaga.length > 0 && (
        <section className="stup" style={{ gap: 0 }}>
          <div className="red razmak"><h3>Strength</h3><span className="sporedno mali">estimated 1RM, best set</span></div>
          <ul className="popis">
            {(sve ? u.snaga : u.snaga.slice(0, 4)).map(({ v, prije, sada }) => {
              // An estimate, so whole kilos; the difference is the one between the two numbers shown.
              const j = jedinicaZa(v), [a, b] = [Math.round(izKg(prije, j)), Math.round(izKg(sada, j))], d = b - a;
              return (
                <li key={v.id} className="red razmak usp-vjezba">
                  <span><ImeVjezbe v={v} /></span>
                  <span className="tablicni"><span className="sporedno">{a}</span> <Ikona ime="strelica" velicina={13} /> <strong>{b} {j}</strong></span>
                  <span className={d > 0 ? 'gore' : undefined}>{d ? `${d > 0 ? '+' : '−'}${Math.abs(d)} ${j}` : 'same'}</span>
                </li>
              );
            })}
          </ul>
          {u.snaga.length > 4 && <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} aria-expanded={sve} onClick={() => setSve(!sve)}>{sve ? 'Show fewer' : `All ${u.snaga.length} exercises`}</button>}
        </section>
      )}
    </>
  );
}

/** One quiet row on Strength: how the last 30 days went, and the whole comparison in a window. */
export function UsporedbaRed() {
  const { p, pr } = useStanje();
  const [otvoreno, setOtvoreno] = useState(false);
  const u = useMemo(() => usporedi(p, 30, pr.kilaza), [p, pr.kilaza]);
  const razlika = u.prije ? u.sada.treninga - u.prije.treninga : 0;
  return (
    <>
      <button type="button" className="popis-red postavka" onClick={() => setOtvoreno(true)}>
        <span className="postavka-ikona" style={{ width: 32 }}><Ikona ime="kalendar" velicina={22} /></span>
        <span className="postavka-naziv">Last 30 days</span>
        <span className="sporedno postavka-sada">{mn(u.sada.treninga, 'workout')}{razlika ? `, ${Math.abs(razlika)} ${razlika > 0 ? 'more' : 'fewer'}` : ''}</span>
        <Ikona ime="strelica" velicina={16} />
      </button>
      {otvoreno && <Sheet naslov="Then and now" onZatvori={() => setOtvoreno(false)}><Usporedba /></Sheet>}
    </>
  );
}
