import { useEffect, useMemo, useState } from 'react';
import { useStanje } from '../kontekst';
import { mn, tisuce } from '../lib/format';
import type { MojaSezona } from '../lib/liga';
import { useRacun } from '../lib/racun';
import type { Sezona } from '../lib/rangLiga';
import { dodajDane } from '../lib/vrijeme';
import { prosleSezone } from '../stanje';
import { Ikona } from './Ikona';
import { LIGE } from './LigaDijelovi';
import { GrbLige, Mjesto, redni } from './LigaPrikaz';
import { Sheet } from './Sheet';
import { lokala } from '../lib/jezik';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

const mjesec = (d: Date) => d.toLocaleDateString(lokala, { month: 'short' });
/** "Jul to Dec 2027", and "Dec 2026 to Jun 2027" for the first one. */
function kada({ od, do: doo }: Sezona): string {
  const zadnji = dodajDane(doo, -1);
  return prevedi('{0}{1} to {2} {3}', mjesec(od), od.getFullYear() === zadnji.getFullYear() ? '' : ` ${od.getFullYear()}`, mjesec(zadnji), zadnji.getFullYear());
}

/** A row in the League from the first season that ended on: where you finished each time. Out of sight until then. */
export function ProsleSezone() {
  const { p } = useStanje();
  const sezone = useMemo(() => prosleSezone(p), [p]);
  const [otvoreno, setOtvoreno] = useState(false);
  if (!sezone.length) return null;
  return (
    <li>
      <button type="button" className="popis-red postavka" onClick={() => setOtvoreno(true)}>
        <span className="postavka-ikona" style={{ width: 32 }}><Ikona ime="povijest" velicina={22} /></span>
        <span className="postavka-naziv">{prevedi('Past seasons')}</span>
        <span className="sporedno postavka-sada">{prevedi('best {0}', LIGE[Math.max(...sezone.map((s) => s.najbolje.liga))][0])}</span>
        <Ikona ime="strelica" velicina={16} />
      </button>
      {otvoreno && (
        <Sheet naslov={prevedi('Past seasons')} onZatvori={() => setOtvoreno(false)}>
          <Popis sezone={sezone} />
        </Sheet>
      )}
    </li>
  );
}

function Popis({ sezone }: { sezone: ReturnType<typeof prosleSezone> }) {
  const racun = useRacun();
  const prijavljen = !!racun.email && !racun.prekinuto;
  // The league and the workouts are on this phone; only the place among everyone comes from the server, and without it the rest stands.
  const [mjesta, setMjesta] = useState<MojaSezona[]>([]);
  useEffect(() => {
    if (!prijavljen) return;
    let zivo = true;
    void import('../lib/liga').then((l) => l.mojeSezone()).then((m) => { if (zivo) setMjesta(m); }, () => undefined);
    return () => { zivo = false; };
  }, [prijavljen]);
  return (
    <ul className="popis">
      {sezone.map((s) => {
        const m = mjesta.find((x) => x.sezona === s.sezona.broj), treninga = mn(s.treninga, 'workout');
        return (
          <li key={s.sezona.broj} className="prosla-sezona">
            <GrbLige liga={s.liga} velicina={52} />
            <span className="stup" style={{ gap: 2 }}>
              <strong><Mjesto liga={s.liga} divizija={s.divizija} velicina={8} /></strong>
              <span className="sporedno mali">{prevediRedak('Season {0}{1}{2}', s.sezona.broj, <br />, kada(s.sezona))}</span>
            </span>
            <span className="stup" style={{ gap: 2 }}>
              {m ? <><strong>{prevedi('{0} of {1}#place', redni(m.mjesto), tisuce(m.od))}</strong><span className="sporedno mali">{treninga}</span></> : <strong>{treninga}</strong>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
