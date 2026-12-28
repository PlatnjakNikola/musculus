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
import { parseBroj } from '../../lib/format';
import { izKg, jedinicaZa, tezina, uKg } from '../../lib/jedinice';
import { glavniCilj } from '../../lib/plan';
import { cestaSipka, obicnaSipka, POLJE_SIPKE } from '../../lib/ploce';
import { PREDLOZENO_ZAGRIJAVANJE } from '../../lib/zagrijavanje';
import type { Cilj, Jedinica, TipUnosa } from '../../types';

export const CILJEVI: [Cilj, string][] = [['snaga', 'Strength'], ['misici', 'Muscle'], ['mrsavljenje', 'Weight loss'], ['zdravlje', 'Health']];
const TRAJANJA = [30, 45, 60, 75];
const TIPOVI: [TipUnosa, string][] = [['kg', 'Weight and reps'], ['ponavljanja', 'Reps only'], ['vrijeme', 'Time']];

/** Saves a change the plan is built from. A plan changed by hand is built again from scratch, so it asks first. */
function usePlanPromjena() {
  const { p } = useStanje();
  return async (promjene: Parameters<typeof azurirajProfil>[0]) => {
    if (p.plan?.uredjen && !(await pitaj({ naslov: 'Rebuild the plan?', tekst: 'Your own edits (order, added and removed exercises, sets) are lost, but exercise swaps stay.', da: 'Rebuild', opasno: true }))) return;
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
      <p className="sporedno">Changes here rebuild your plan. History and ranks stay.</p>
      <section className="kartica">
        <h3>Goal</h3>
        <Cipovi oznaka="Goal" opcije={CILJEVI} vrijednost={prof.ciljevi ?? [prof.cilj]} onChange={(c) => {
          // One or more goals; the last one picked can't be taken away.
          const sada = prof.ciljevi ?? [prof.cilj];
          const nova = sada.includes(c) ? sada.filter((x) => x !== c) : [...sada, c];
          if (nova.length) plan({ ciljevi: nova, cilj: glavniCilj(nova) });
        }} />
      </section>
      <section className="kartica">
        <h3>Workout length (min)</h3>
        <Cipovi oznaka="Workout length" jedinica="min" opcije={TRAJANJA.map((m) => [m, m === 75 ? '75+' : String(m)] as [number, string])} vrijednost={prof.trajanje} onChange={(trajanje) => plan({ trajanje })} />
      </section>
      <section className="kartica">
        <h3>Training days</h3>
        <PostavkeDana />
      </section>
      <section className="kartica">
        <h3>Where you train</h3>
        <Cipovi oznaka="Places" opcije={MJESTA} vrijednost={mjesta} onChange={(m) => {
          const nova = mjesta.includes(m) ? mjesta.filter((x) => x !== m) : [...mjesta, m];
          if (nova.length) plan(glavnoIDrugo(nova));
        }} />
        <span className="sporedno mali">Pick the other place on Today.</span>
        {prof.oprema === 'teretana' && prof.drugoMjesto && (
          <Prekidac naziv="Abs and core at home" opis="A separate short workout" vrijednost={!!prof.trupDoma} onChange={(trupDoma) => plan({ trupDoma })} />
        )}
      </section>
      <section className="kartica">
        <h3>What bothers you?</h3>
        <Cipovi oznaka="What bothers you" opcije={PROBLEMI} vrijednost={problemi} onChange={(z) => plan({ problemi: problemi.includes(z) ? problemi.filter((x) => x !== z) : [...problemi, z] })} />
        <span className="sporedno mali">The plan goes around it.</span>
        {skriveni.length > 0 && (
          <div className="red razmak">
            <span className="sporedno">Hidden tips: {skriveni.length}</span>
            <button type="button" className="tekst-gumb" onClick={() => azurirajProfil({ skriveniSavjeti: [] })}>Show again</button>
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
        <h3>Your own{p.vlastite.length > 0 && ` (${p.vlastite.length})`}</h3>
        {p.vlastite.length > 0 && (
          <ul className="popis">
            {p.vlastite.map((v) => (
              <li key={v.id} className="popis-red">
                <span className="stup" style={{ gap: 0, minWidth: 0, overflowWrap: 'anywhere' }}><span>{v.naziv}</span><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]} · {TIPOVI.find((t) => t[0] === v.tip)?.[1]}</span></span>
                <button type="button" className="ikona-gumb tihi" aria-label={`Delete ${v.naziv}`} onClick={async () => {
                  const koristi = await obrisiVlastituVjezbu(v.id);
                  setPoruka(koristi === 'plan' ? `${v.naziv} is in your plan. Take it out of the plan first.`
                    : koristi ? `${v.naziv} is already used in workouts, so it stays and your history keeps its data.` : `${v.naziv} deleted.`);
                }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        )}
        <Poruka tekst={poruka} />
        {nova ? (
          <NovaVjezba onOdustani={() => setNova(false)} onSpremljena={() => { setNova(false); setPoruka('Exercise added. You can put it in your plan or add it to any workout.'); }} />
        ) : (
          <button type="button" className="gumb" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />New exercise</button>
        )}
      </section>
      <section className="kartica">
        <h3>Excluded{prof.iskljuceneVjezbe.length > 0 && ` (${prof.iskljuceneVjezbe.length})`}</h3>
        {prof.iskljuceneVjezbe.length === 0 ? <span className="sporedno">None. You can exclude an exercise from its page in All exercises.</span> : (
          <ul className="popis">
            {prof.iskljuceneVjezbe.map((id) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id}</span>
                <button type="button" className="tekst-gumb" onClick={() => void vratiVjezbu(id)}>Restore</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {zamijenjene.length > 0 && (
        <section className="kartica">
          <h3>Swapped in the plan ({zamijenjene.length})</h3>
          <ul className="popis">
            {zamijenjene.map(([izvorna, nova]) => (
              <li key={izvorna} className="popis-red">
                <span>{p.vjezbe.get(izvorna)?.naziv ?? izvorna} → {p.vjezbe.get(nova)?.naziv ?? nova}</span>
                <button type="button" className="tekst-gumb" onClick={() => zamijeniUPlanu(nova, izvorna)}>Undo</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/**
 * A bar that weighs different from place to place: a Smith machine's anything from 6 to 20 kg, so the workout asks for it
 * once, and an EZ bar 7 to 12, taken as 10. A chip for the usual ones, or type it.
 */
function DrugaSipka({ vrsta, kg }: { vrsta: 'smith' | 'ez'; kg?: number }) {
  const jed = jedinicaZa();
  const [naziv, OBICNE] = vrsta === 'smith' ? ['Smith machine bar', jed === 'lbs' ? [15, 20, 25, 30, 45] : [8, 10, 13, 15, 20]] as const
    : ['EZ bar', jed === 'lbs' ? [15, 20, 25, 30] : [7, 8, 10, 12]] as const;
  const obicne: readonly number[] = OBICNE;
  const postavi = (n: number) => void azurirajProfil({ [POLJE_SIPKE[vrsta]]: uKg(n, jed) });
  const sada = kg !== undefined ? izKg(kg, jed) : vrsta === 'ez' ? izKg(cestaSipka('ez', jed), jed) : undefined;
  const spremi = (s: string) => {
    const n = parseBroj(s);
    if (n != null && n > 0 && uKg(n, jed) <= 40) postavi(n);
  };
  return (
    <section className="kartica">
      <h3>{naziv} ({jed})</h3>
      <Cipovi oznaka={naziv} jedinica={jed} opcije={obicne.map((n) => [n, String(n)] as [number, string])} vrijednost={sada ?? -1} onChange={postavi} />
      <label className="polje"><span>Other weight ({jed})</span>
        <PoljeKojePamti key={kg ?? 'nema'} aria-label={`${naziv}, other weight (${jed})`} inputMode="decimal" pocetno={sada !== undefined && !obicne.includes(sada) ? String(sada) : ''} placeholder={sada !== undefined ? String(sada) : vrsta === 'smith' ? 'e.g. 6' : 'e.g. 9'} onSpremi={spremi} />
      </label>
      <span className="sporedno mali">{vrsta === 'ez' ? 'Type the total, bar included.' : `${kg === undefined ? 'Not set. You\'ll be asked before the first set; left empty, it\'s ' + tezina(cestaSipka('smith', jed)) + '.' : `Your Smith bar weighs ${tezina(kg)}.`} Type only the plates in a workout. Old workouts stay as they are.`}</span>
    </section>
  );
}

/** How sets are written down: unit, effort, the bars, and the rest week. */
export function PostavkeUpisa() {
  const { p } = useStanje();
  const prof = p.profil;
  const jed = prof.jedinica ?? 'kg';
  const drugacije = Object.entries(prof.jedinicaVjezbi ?? {}).filter(([, j]) => j !== jed);
  const sipke = jed === 'lbs' ? [45, 35, 25] : [20, 15, 10];
  return (
    <>
      <section className="kartica">
        <h3>Weights in</h3>
        <Cipovi oznaka="Weights in" opcije={[['kg', 'Kilos (kg)'], ['lbs', 'Pounds (lbs)']] as [Jedinica, string][]} vrijednost={jed}
          onChange={(j) => azurirajProfil({ jedinica: j === 'kg' ? undefined : j, jedinicaVjezbi: Object.fromEntries(Object.entries(prof.jedinicaVjezbi ?? {}).filter(([, x]) => x !== j)) })} />
        <span className="sporedno mali">Only one machine in {jed === 'kg' ? 'lbs' : 'kg'}? Set it in that exercise's menu.</span>
        {drugacije.length > 0 && (
          <ul className="popis" aria-label={`Exercises in ${jed === 'kg' ? 'lbs' : 'kg'}`}>
            {drugacije.map(([id, j]) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id} <span className="sporedno">in {j}</span></span>
                <button type="button" className="tekst-gumb" onClick={() => void postaviJedinicuVjezbe(id, jed)}>Back to {jed}</button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="kartica">
        <h3>Rate each set by</h3>
        <Cipovi oznaka="Rate sets by" opcije={[['osjecaj', 'Feel'], ['rir', 'Reps in reserve'], ['rpe', 'RPE'], ['bez', 'Off']]} vrijednost={prof.ocjenjivanje ?? 'osjecaj'} onChange={(ocjenjivanje) => azurirajProfil({ ocjenjivanje })} />
        <span className="sporedno mali">{prof.ocjenjivanje === 'rir' ? 'How many more reps you could have done.' : prof.ocjenjivanje === 'rpe' ? '10 is all-out, 9 is one rep left, 8 is two.' : prof.ocjenjivanje === 'bez' ? 'Only the weight and the reps. The weight goes up once every set reaches its top reps.' : 'Two easy sets in a row and the weight goes up next time.'}</span>
      </section>
      <section className="kartica">
        <h3>Barbell ({jed})</h3>
        <Cipovi oznaka="Barbell weight" jedinica={jed} opcije={sipke.map((n) => [n, String(n)] as [number, string])} vrijednost={izKg(prof.sipka ?? obicnaSipka(jed), jed)} onChange={(n) => azurirajProfil({ sipka: uKg(n, jed) })} />
        <span className="sporedno mali">Type the total, bar included.</span>
      </section>
      <DrugaSipka key={`smith-${jed}`} vrsta="smith" kg={prof.smithSipka} />
      <DrugaSipka key={`ez-${jed}`} vrsta="ez" kg={prof.ezSipka} />
      <section className="kartica">
        <Prekidac naziv="Rest week after 8 weeks" opis="Your streak stays." vrijednost={prof.tjedanOdmora !== false} onChange={(da) => azurirajProfil({ tjedanOdmora: da })} />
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
        <Prekidac naziv="Warm-up sets before compound lifts" opis="3 lighter sets: 40%, 60% and 80%" vrijednost={prof.zagSerije !== false} onChange={(da) => azurirajProfil({ zagSerije: da ? undefined : false })} />
      </section>
      <section className="kartica">
        <h3>One more, when you need it</h3>
        <span className="sporedno">Tap a set's number and a light warm-up set, marked W, is added over it. Tap the W to take it away. It won't count for rank.</span>
      </section>
      <section className="kartica">
        <h3>Before the first set</h3>
        <label className="polje">
          <span>General warm-up</span>
          <PoljeKojePamti key={`z-${prof.zagrijavanje ?? ''}`} pocetno={prof.zagrijavanje ?? PREDLOZENO_ZAGRIJAVANJE} maxLength={120}
            onSpremi={(s) => { const t = s.trim(); void azurirajProfil({ zagrijavanje: t && t !== PREDLOZENO_ZAGRIJAVANJE ? t : undefined }); }} />
        </label>
        <label className="polje">
          <span>Your own joint mobility, one step per line</span>
          <PoljeKojePamti kao="textarea" style={{ padding: '12px 16px', lineHeight: 1.5, resize: 'vertical' }} key={`r-${(prof.razgibavanje ?? []).join('|')}`} rows={5} pocetno={(prof.razgibavanje ?? []).join('\n')} maxLength={900}
            placeholder={'Left empty, the app picks the moves for the exercises of the day.\nHips: standing circles, 10 each way'}
            onSpremi={(s) => { const koraci = s.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12); void azurirajProfil({ razgibavanje: koraci.length ? koraci : undefined }); }} />
        </label>
        {(prof.zagrijavanje || prof.razgibavanje) && (
          <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start' }} onClick={() => azurirajProfil({ zagrijavanje: undefined, razgibavanje: undefined })}>Back to the suggested warm-up</button>
        )}
      </section>
    </>
  );
}
