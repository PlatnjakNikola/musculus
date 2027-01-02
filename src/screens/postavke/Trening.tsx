import { useState } from 'react';
import { azurirajProfil, obrisiVlastituVjezbu, postaviJedinicuVjezbe, vratiVjezbu, zamijeniUPlanu } from '../../akcije';
import { pitaj } from '../../components/Potvrda';
import { NovaVjezba } from '../../components/BiracVjezbe';
import { Cipovi, Poruka, Prekidac } from '../../components/Cipovi';
import { PostavkeDana } from '../../components/DaniTreninga';
import { Ikona } from '../../components/Ikona';
import { PoljeKojePamti } from '../../components/PoljeKojePamti';
import { glavnoIDrugo, misicVjezbe, MJESTA, NAZIV_MISICA, PROBLEMI, razvijeniProblemi } from '../../data/vjezbe';
import { useStanje } from '../../kontekst';
import { glavniCilj } from '../../lib/plan';
import { PREDLOZENO_ZAGRIJAVANJE } from '../../lib/zagrijavanje';
import type { Cilj, Jedinica, TipUnosa } from '../../types';
import { prevedi } from '../../lib/jezik';

export const CILJEVI: [Cilj, string][] = [['snaga', prevedi('Strength')], ['misici', prevedi('Muscle')], ['mrsavljenje', prevedi('Weight loss')], ['zdravlje', prevedi('Health')]];
const TRAJANJA = [30, 45, 60, 75];
const TIPOVI: [TipUnosa, string][] = [['kg', prevedi('Weight and reps')], ['ponavljanja', prevedi('Reps only')], ['vrijeme', prevedi('Time')]];

/** Saves a change the plan is built from. A plan changed by hand is built again from scratch, so it asks first. */
function usePlanPromjena() {
  const { p } = useStanje();
  return async (promjene: Parameters<typeof azurirajProfil>[0]) => {
    if (p.plan?.uredjen && !(await pitaj({ naslov: prevedi('Rebuild the plan?'), tekst: prevedi('Your own edits (order, added and removed exercises, sets) are lost, but exercise swaps stay.'), da: prevedi('Rebuild'), opasno: true }))) return;
    return azurirajProfil(promjene, true);
  };
}

/** Everything the plan is built from: goal, length, days, places and what hurts. */
export function PostavkePlana() {
  const { p } = useStanje();
  const prof = p.profil;
  const plan = usePlanPromjena();
  const mjesta = prof.drugoMjesto ? [prof.oprema, prof.drugoMjesto] : [prof.oprema];
  const problemi = razvijeniProblemi(prof.problemi);
  const skriveni = prof.skriveniSavjeti ?? [];
  return (
    <>
      <p className="sporedno">{prevedi('Changes here rebuild your plan. History and ranks stay.')}</p>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Goal')}</h3>
        <Cipovi oznaka={prevedi('Goal')} opcije={CILJEVI} vrijednost={prof.ciljevi ?? [prof.cilj]} onChange={(c) => {
          // One or more goals; the last one picked can't be taken away.
          const sada = prof.ciljevi ?? [prof.cilj];
          const nova = sada.includes(c) ? sada.filter((x) => x !== c) : [...sada, c];
          if (nova.length) plan({ ciljevi: nova, cilj: glavniCilj(nova) });
        }} />
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Workout length (min)')}</h3>
        <Cipovi oznaka={prevedi('Workout length')} jedinica="min" opcije={TRAJANJA.map((m) => [m, m === 75 ? '75+' : String(m)] as [number, string])} vrijednost={prof.trajanje} onChange={(trajanje) => plan({ trajanje })} />
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Training days')}</h3>
        <PostavkeDana />
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Where you train')}</h3>
        <Cipovi oznaka={prevedi('Places')} opcije={MJESTA} vrijednost={mjesta} onChange={(m) => {
          const nova = mjesta.includes(m) ? mjesta.filter((x) => x !== m) : [...mjesta, m];
          if (nova.length) plan(glavnoIDrugo(nova));
        }} />
        <span className="sporedno mali">{prevedi('Pick the other place on Today.')}</span>
        {prof.oprema === 'teretana' && prof.drugoMjesto && (
          <Prekidac naziv={prevedi('Abs and core at home')} opis={prevedi('A separate short workout')} vrijednost={!!prof.trupDoma} onChange={(trupDoma) => plan({ trupDoma })} />
        )}
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('What bothers you?')}</h3>
        <Cipovi oznaka={prevedi('What bothers you')} opcije={PROBLEMI} vrijednost={problemi} onChange={(z) => plan({ problemi: problemi.includes(z) ? problemi.filter((x) => x !== z) : [...problemi, z] })} />
        <span className="sporedno mali">{prevedi('The plan goes around it.')}</span>
        {skriveni.length > 0 && (
          <div className="red razmak">
            <span className="sporedno">{prevedi('Hidden tips: {0}', skriveni.length)}</span>
            <button type="button" className="tekst-gumb" onClick={() => azurirajProfil({ skriveniSavjeti: [] })}>{prevedi('Show again')}</button>
          </div>
        )}
      </section>
    </>
  );
}

/** Exercises left out of plans, swapped in the plan, and your own. */
export function PostavkeVjezbi() {
  const { p } = useStanje();
  const prof = p.profil;
  const [nova, setNova] = useState(false);
  const [poruka, setPoruka] = useState<string | null>(null);
  const zamijenjene = Object.entries(prof.zamjene ?? {});
  return (
    <>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Your own')}{p.vlastite.length > 0 && ` (${p.vlastite.length})`}</h3>
        {p.vlastite.length > 0 && (
          <ul className="popis">
            {p.vlastite.map((v) => (
              <li key={v.id} className="popis-red">
                <span className="stup" style={{ gap: 0, minWidth: 0, overflowWrap: 'anywhere' }}><span>{v.naziv}</span><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]} · {TIPOVI.find((t) => t[0] === v.tip)?.[1]}</span></span>
                <button type="button" className="ikona-gumb tihi" aria-label={prevedi('Delete {0}', v.naziv)} onClick={async () => {
                  const koristi = await obrisiVlastituVjezbu(v.id);
                  setPoruka(koristi === 'plan' ? prevedi('{0} is in your plan. Take it out of the plan first.', v.naziv)
                    : koristi ? prevedi('{0} is already used in workouts, so it stays and your history keeps its data.', v.naziv) : prevedi('{0} deleted.', v.naziv));
                }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        )}
        <Poruka tekst={poruka} />
        {nova ? (
          <NovaVjezba onOdustani={() => setNova(false)} onSpremljena={() => { setNova(false); setPoruka(prevedi('Exercise added. You can put it in your plan or add it to any workout.')); }} />
        ) : (
          <button type="button" className="gumb" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />{prevedi('New exercise')}</button>
        )}
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Excluded')}{prof.iskljuceneVjezbe.length > 0 && ` (${prof.iskljuceneVjezbe.length})`}</h3>
        {prof.iskljuceneVjezbe.length === 0 ? <span className="sporedno">{prevedi('None. You can exclude an exercise from its page in All exercises.')}</span> : (
          <ul className="popis">
            {prof.iskljuceneVjezbe.map((id) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id}</span>
                <button type="button" className="tekst-gumb" onClick={() => void vratiVjezbu(id)}>{prevedi('Restore')}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {zamijenjene.length > 0 && (
        <section className="kartica">
          <h3 aria-level={2}>{prevedi('Swapped in the plan ({0}', zamijenjene.length)})</h3>
          <ul className="popis">
            {zamijenjene.map(([izvorna, nova]) => (
              <li key={izvorna} className="popis-red">
                <span>{p.vjezbe.get(izvorna)?.naziv ?? izvorna} → {p.vjezbe.get(nova)?.naziv ?? nova}</span>
                <button type="button" className="tekst-gumb" onClick={() => zamijeniUPlanu(nova, izvorna)}>{prevedi('Undo')}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** How sets are written down: unit, effort, and the rest week. */
export function PostavkeUpisa() {
  const { p } = useStanje();
  const prof = p.profil;
  const jed = prof.jedinica ?? 'kg';
  const drugacije = Object.entries(prof.jedinicaVjezbi ?? {}).filter(([, j]) => j !== jed);
  return (
    <>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Weights in')}</h3>
        <Cipovi oznaka={prevedi('Weights in')} opcije={[['kg', prevedi('Kilos (kg)')], ['lbs', prevedi('Pounds (lbs)')]] as [Jedinica, string][]} vrijednost={jed}
          onChange={(j) => azurirajProfil({ jedinica: j === 'kg' ? undefined : j, jedinicaVjezbi: Object.fromEntries(Object.entries(prof.jedinicaVjezbi ?? {}).filter(([, x]) => x !== j)) })} />
        <span className="sporedno mali">{prevedi('Only one machine in {0}? Set it in that exercise\'s menu.', jed === 'kg' ? 'lbs' : 'kg')}</span>
        {drugacije.length > 0 && (
          <ul className="popis" aria-label={prevedi('Exercises in {0}', jed === 'kg' ? 'lbs' : 'kg')}>
            {drugacije.map(([id, j]) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id} <span className="sporedno">{prevedi('in {0}', j)}</span></span>
                <button type="button" className="tekst-gumb" onClick={() => void postaviJedinicuVjezbe(id, jed)}>{prevedi('Back to {0}', jed)}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Rate each set by')}</h3>
        <Cipovi oznaka={prevedi('Rate sets by')} opcije={[['osjecaj', prevedi('Feel')], ['rir', prevedi('Reps in reserve')], ['rpe', 'RPE'], ['bez', prevedi('Off')]]} vrijednost={prof.ocjenjivanje ?? 'osjecaj'} onChange={(ocjenjivanje) => azurirajProfil({ ocjenjivanje })} />
        <span className="sporedno mali">{prof.ocjenjivanje === 'rir' ? prevedi('How many more reps you could have done.') : prof.ocjenjivanje === 'rpe' ? prevedi('10 is all-out, 9 is one rep left, 8 is two.') : prof.ocjenjivanje === 'bez' ? prevedi('Only the weight and the reps. The weight goes up once every set reaches its top reps.') : prevedi('Two easy sets in a row and the weight goes up next time.')}</span>
      </section>
      <section className="kartica">
        <Prekidac naziv={prevedi('Rest week after 8 weeks')} opis={prevedi('Your streak stays.')} vrijednost={prof.tjedanOdmora !== false} onChange={(da) => azurirajProfil({ tjedanOdmora: da })} />
      </section>
    </>
  );
}

/** What happens before the first set. */
export function PostavkeZagrijavanja() {
  const { p } = useStanje();
  const prof = p.profil;
  return (
    <>
      <section className="kartica">
        <Prekidac naziv={prevedi('Warm-up sets before compound lifts')} opis={prevedi('3 lighter sets: 40%, 60% and 80%')} vrijednost={prof.zagSerije !== false} onChange={(da) => azurirajProfil({ zagSerije: da ? undefined : false })} />
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('One more, when you need it')}</h3>
        <span className="sporedno">{prevedi('Tap a set\'s number and a light warm-up set, marked W, is added over it. Tap the W to take it away. It won\'t count for rank.')}</span>
      </section>
      <section className="kartica">
        <h3 aria-level={2}>{prevedi('Before the first set')}</h3>
        <label className="polje">
          <span>{prevedi('General warm-up')}</span>
          <PoljeKojePamti key={`z-${prof.zagrijavanje ?? ''}`} pocetno={prof.zagrijavanje ?? PREDLOZENO_ZAGRIJAVANJE} maxLength={120}
            onSpremi={(s) => { const t = s.trim(); void azurirajProfil({ zagrijavanje: t && t !== PREDLOZENO_ZAGRIJAVANJE ? t : undefined }); }} />
        </label>
        <label className="polje">
          <span>{prevedi('Your own joint mobility, one step per line')}</span>
          <PoljeKojePamti kao="textarea" style={{ padding: '12px 16px', lineHeight: 1.5, resize: 'vertical' }} key={`r-${(prof.razgibavanje ?? []).join('|')}`} rows={5} pocetno={(prof.razgibavanje ?? []).join('\n')} maxLength={900}
            placeholder={prevedi('Left empty, the app picks the moves for the exercises of the day.\nHips: standing circles, 10 each way')}
            onSpremi={(s) => { const koraci = s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12); void azurirajProfil({ razgibavanje: koraci.length ? koraci : undefined }); }} />
        </label>
        {(prof.zagrijavanje || prof.razgibavanje) && (
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={() => azurirajProfil({ zagrijavanje: undefined, razgibavanje: undefined })}>{prevedi('Back to the suggested warm-up')}</button>
        )}
      </section>
    </>
  );
}
