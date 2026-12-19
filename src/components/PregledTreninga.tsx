import { useMemo } from 'react';
import { Ikona } from './Ikona';
import { Sheet } from './Sheet';
import { prijedlog } from '../lib/progresija';
import { mn } from '../lib/format';
import type { PlanVjezba, Serija, Trening, Vjezba } from '../types';

/**
 * The whole workout before it starts: warm-up, every exercise with its sets, reps and today's weight, core and
 * stretching, then one button that starts it. Today's weight comes from the same progression the workout screen uses,
 * from the last three times the exercise was done.
 */
export function PregledTreninga({ naziv, glavne, trup, minuta, vjezbe, treninzi, serije, krece, onKreni, onZatvori }: {
  naziv: string;
  glavne: PlanVjezba[];
  trup: PlanVjezba[];
  minuta: number;
  vjezbe: Map<string, Vjezba>;
  treninzi: Trening[];
  serije: Serija[];
  krece: boolean;
  onKreni: () => void;
  onZatvori: () => void;
}) {
  // Working sets per exercise and workout, built once: the history can hold thousands of sets.
  const poVjezbi = useMemo(() => {
    const m = new Map<string, Map<number, Serija[]>>();
    for (const s of serije) {
      if (s.zagrijavanje) continue;
      const t = m.get(s.vjezbaId) ?? new Map<number, Serija[]>();
      t.set(s.treningId, [...(t.get(s.treningId) ?? []), s]);
      m.set(s.vjezbaId, t);
    }
    return m;
  }, [serije]);

  const cilj = (pv: PlanVjezba, v: Vjezba | undefined): string => {
    if (!v) return '';
    if (pv.posto) return `${pv.posto} % of 1RM`;
    const poTreningu = poVjezbi.get(pv.vjezbaId);
    const prosli: Serija[][] = [];
    for (let i = treninzi.length - 1; i >= 0 && prosli.length < 3 && poTreningu; i--) {
      const s = poTreningu.get(treninzi[i].id!);
      if (s?.length) prosli.push([...s].sort((a, b) => a.id! - b.id!).filter((x) => !x.drop));
    }
    if (!prosli[0]?.length) return v.tip === 'ponavljanja' ? 'bodyweight' : '';
    const danaOdZadnjeg = Math.floor((Date.now() - new Date(prosli[0][0].datum).getTime()) / 864e5);
    const pr = prijedlog(v, pv, prosli[0], { ranije: prosli.slice(1), danaOdZadnjeg });
    if (pr.sekunde) return `${pr.sekunde} s`;
    if (pr.pomoc) return `${pr.pomoc} kg help`;
    if (pr.kg) return `${pr.kg} kg`;
    return v.tip === 'ponavljanja' ? 'bodyweight' : '';
  };

  const red = (pv: PlanVjezba, i: number) => {
    const v = vjezbe.get(pv.vjezbaId);
    const reps = v?.tip === 'vrijeme' ? 'hold' : pv.repMin === pv.repMax ? `${pv.repMin}` : `${pv.repMin}–${pv.repMax}`;
    const dodaci = [pv.amrap && 'last set all-out', pv.dropset && 'drop set', pv.uz && 'superset with the one above'].filter(Boolean);
    const kg = cilj(pv, v);
    return (
      <li key={`${pv.vjezbaId}-${i}`} className="red razmak" style={{ gap: 12, minHeight: 48, padding: '6px 0' }}>
        <span className="stup" style={{ gap: 2, minWidth: 0 }}>
          <strong style={{ fontWeight: 600 }}>{v?.naziv ?? pv.vjezbaId}</strong>
          <span className="sporedno mali">{pv.serije} × {reps}{pv.amrap ? '+' : ''}{dodaci.length ? ` · ${dodaci.join(' · ')}` : ''}</span>
        </span>
        {kg && <span style={{ flex: 'none', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{kg}</span>}
      </li>
    );
  };

  const korak = (ime: string, min: number) => (
    <li className="red razmak sporedno" style={{ minHeight: 40 }}>
      <span>{ime}</span><span>{min} min</span>
    </li>
  );

  return (
    <Sheet naslov={naziv} onZatvori={onZatvori}>
      <span className="sporedno" style={{ marginTop: -8 }}>about {minuta} min · {mn(glavne.length, 'exercise')}{trup.length ? ` · ${trup.length} for core` : ''}</span>
      <ol className="popis pregled-treninga" aria-label="The whole workout">
        {korak('Warm-up', 5)}
        {korak('Joint mobility', 4)}
        {glavne.map(red)}
        {trup.length > 0 && <li className="oznaka" style={{ paddingTop: 14, paddingBottom: 4 }}>Core</li>}
        {trup.map(red)}
        {korak('Stretching', 5)}
      </ol>
      <span className="sporedno" style={{ textAlign: 'center' }}>Ready? You start with the warm-up.</span>
      <button type="button" className="gumb glavni" disabled={krece} onClick={onKreni}><Ikona ime="igraj" velicina={18} />Let's go</button>
      <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'center' }} onClick={onZatvori}>Not now</button>
    </Sheet>
  );
}
