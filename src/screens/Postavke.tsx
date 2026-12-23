import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { azurirajProfil, napraviKopiju, obrisiSve, obrisiVlastituVjezbu, oznaciKopiju, uvezi, vratiKopiju, zamijeniUPlanu } from '../akcije';
import { NovaVjezba } from '../components/BiracVjezbe';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { Ikona } from '../components/Ikona';
import { PostavkeDana } from '../components/DaniTreninga';
import { Natrag } from '../components/Natrag';
import { glavnoIDrugo, misicVjezbe, MJESTA, NAZIV_MISICA, PROBLEMI, razvijeniProblemi } from '../data/vjezbe';
import { useStanje } from '../kontekst';
import { izveziCsv, uveziCsv, type RezultatUvoza } from '../lib/csv';
import { br, lokalnoVrijeme, mn, OCJENA_NAZIV, parseBroj } from '../lib/format';
import { ObavijestiPostavke } from '../components/ObavijestiPostavke';
import { vrsteDatoteka } from '../lib/android';
import { spremiDatoteku } from '../lib/datoteka';
import { imeKopije, procitajKopiju, type Kopija } from '../lib/kopija';
import { ucitajOblak, useRacun } from '../lib/racun';
import { glavniCilj } from '../lib/plan';
import { formatDatum } from '../lib/vrijeme';
import { PREDLOZENO_RAZGIBAVANJE, PREDLOZENO_ZAGRIJAVANJE } from '../lib/zagrijavanje';
import type { Cilj, Tema, TipUnosa, Trening } from '../types';

const CILJEVI: [Cilj, string][] = [['snaga', 'Strength'], ['misici', 'Muscle'], ['mrsavljenje', 'Weight loss'], ['zdravlje', 'Health']];
const TRAJANJA = [30, 45, 60, 75];
const TEME: [Tema, string][] = [['auto', 'Same as phone'], ['svijetla', 'Light'], ['tamna', 'Dark']];
const TIPOVI: [TipUnosa, string][] = [['kg', 'Weight and reps'], ['ponavljanja', 'Reps only'], ['vrijeme', 'Time']];

/**
 * The Smith machine's bar: they weigh anything from 6 to 20 kg, so it's asked. A chip for the usual ones, or type it.
 * Sets are logged as the total, bar and plates, like a barbell.
 */
function SmithSipka({ kg }: { kg?: number }) {
  const OBICNE = [8, 10, 13, 15, 20];
  const [unos, setUnos] = useState(kg !== undefined && !OBICNE.includes(kg) ? String(kg) : '');
  const spremi = (s: string) => {
    const n = parseBroj(s);
    if (n != null && n > 0 && n <= 40) void azurirajProfil({ smithSipka: n });
  };
  return (
    <>
      <span className="sporedno mali" style={{ marginTop: 6 }}>Smith machine bar</span>
      <Cipovi oznaka="Smith machine bar" opcije={OBICNE.map((n) => [n, `${n} kg`] as [number, string])} vrijednost={kg ?? -1}
        onChange={(n) => { setUnos(''); void azurirajProfil({ smithSipka: n }); }} />
      <label className="polje"><span>Other weight (kg)</span>
        <input inputMode="decimal" value={unos} placeholder={kg !== undefined ? String(kg) : 'e.g. 6'} onChange={(e) => setUnos(e.target.value)} onBlur={(e) => spremi(e.target.value)} />
      </label>
      <span className="sporedno mali">{kg === undefined ? 'Not set yet. It is often on a sticker on the machine, or ask at the gym.' : `Your Smith bar weighs ${br(kg)} kg.`} Smith sets are written as the total too, and the plates per side are worked out for you.</span>
    </>
  );
}

function Cipovi<T extends string | number>({ opcije, vrijednost, onChange, oznaka }: { opcije: [T, string][]; vrijednost: T | T[]; onChange: (v: T) => void; oznaka: string }) {
  return (
    <div className="cipovi" role="group" aria-label={oznaka}>
      {opcije.map(([v, n]) => (
        <button key={String(v)} type="button" className="cip" aria-pressed={Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v} onClick={() => onChange(v)}>{n}</button>
      ))}
    </div>
  );
}

// The account part brings Supabase and Google's button, so it loads for someone signed in or about to sign in.
const RacunPostavke = lazy(() => import('../components/RacunPostavke').then((m) => ({ default: m.RacunPostavke })));

export function Postavke() {
  const { p } = useStanje();
  const { hash } = useLocation();
  const prof = p.profil;
  const racun = useRacun();
  const [ime, setIme] = useState(prof.ime);
  const [godina, setGodina] = useState(String(prof.godinaRodjenja));
  const [visina, setVisina] = useState(String(prof.visina));
  const [nova, setNova] = useState(false);
  const [poruka, setPorukaStanje] = useState<{ gdje: string; tekst: string } | null>(null);
  const setPoruka = (tekst: string | null, gdje = 'vrh') => setPorukaStanje(tekst ? { gdje, tekst } : null);
  const porukaZa = (gdje: string) => (poruka?.gdje === gdje ? <p role="status" className="sporedno" style={{ fontSize: 14, color: 'var(--text)' }}>{poruka.tekst}</p> : null);
  const [jedinica, setJedinica] = useState<'kg' | 'lbs'>('kg');
  const [uvoz, setUvoz] = useState<RezultatUvoza | null>(null);
  const [brisanje, setBrisanje] = useState(0);
  const [uvozim, setUvozim] = useState(false);
  const datoteka = useRef<HTMLInputElement>(null);
  const datotekaKopije = useRef<HTMLInputElement>(null);
  const [kopija, setKopija] = useState<Kopija | null>(null);
  const zamijenjene = Object.entries(prof.zamjene ?? {});
  const mjesta = prof.drugoMjesto ? [prof.oprema, prof.drugoMjesto] : [prof.oprema];
  const problemi = razvijeniProblemi(prof.problemi);
  const skriveni = prof.skriveniSavjeti ?? [];

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  // A plan changed by hand is built again from scratch, so ask first.
  const plan = (promjene: Parameters<typeof azurirajProfil>[0]) => {
    if (p.plan?.uredjen && !confirm('This rebuilds the plan from scratch. Your manual edits (order, added and removed exercises, sets) are lost, but exercise swaps stay. Continue?')) return;
    return azurirajProfil(promjene, true);
  };

  async function spremiOsnovno() {
    const g = Number(godina);
    const v = Number(visina);
    const ok = g > new Date().getFullYear() - 100 && g < new Date().getFullYear() - 10 && v >= 120 && v <= 230;
    if (!ok) { setPoruka('Check your year of birth and height.', 'osnovno'); return; }
    await azurirajProfil({ ime: ime.trim(), godinaRodjenja: g, visina: v });
    setPoruka('Saved.', 'osnovno');
  }

  async function ucitajDatoteku(f: File) {
    setPoruka(null);
    const r = uveziCsv(await f.text(), jedinica);
    if (!r || r.treninzi.length === 0) { setPoruka('This doesn\'t look like a Hevy or Strong export.', 'podaci'); setUvoz(null); return; }
    setUvoz(r);
  }

  async function kopiraj() {
    if (await spremiDatoteku(await napraviKopiju(), imeKopije())) {
      await oznaciKopiju();
      setPoruka('Backup created. Keep a copy off your phone, in Drive or in an email.', 'kopija');
    }
  }

  async function ucitajKopiju(f: File) {
    try {
      setKopija(procitajKopiju(await f.text()));
      setPoruka(null);
    } catch (e) {
      setKopija(null);
      setPoruka((e as Error).message, 'kopija');
    }
  }

  function izvezi() {
    const redovi = p.treninzi.flatMap((t) => p.serije.filter((s) => s.treningId === t.id).sort((a, b) => a.id! - b.id!).map((s) => ({
      datum: lokalnoVrijeme(t.datum), trening: t.danNaziv, vjezba: p.vjezbe.get(s.vjezbaId)?.naziv ?? s.vjezbaId,
      serija: s.redni, kg: s.kg, ponavljanja: s.ponavljanja, sekunde: s.sekunde, zagrijavanje: s.zagrijavanje, ocjena: s.ocjena && OCJENA_NAZIV[s.ocjena]
    })));
    spremiDatoteku(new Blob([izveziCsv(redovi)], { type: 'text/csv' }), `musculus-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  return (
    <main className="ekran">
      <div className="red">
        <Natrag />
        <h1 style={{ fontSize: 24 }}>Settings</h1>
      </div>

      <section className="kartica" id="plan">
        <h2 style={{ fontSize: 18 }}>Plan</h2>
        <Link to="/plan" className="popis-red" style={{ borderTop: 0 }}>
          <span className="stup" style={{ gap: 0 }}>
            <strong style={{ color: 'var(--primary)' }}>View and edit plan</strong>
            <span className="sporedno mali">{p.plan?.splitNaziv}{p.plan?.uredjen ? ' · your edits' : ''}</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
        <Link to="/uvoz" className="popis-red">
          <span className="stup" style={{ gap: 0 }}>
            <strong style={{ color: 'var(--primary)' }}>Import your own workout</strong>
            <span className="sporedno mali">From notes, Excel or Sheets, Hevy or Strong, a PDF or a photo</span>
          </span>
          <Ikona ime="strelica" velicina={18} />
        </Link>
        <span className="sporedno mali">Goal</span>
        <Cipovi oznaka="Goal" opcije={CILJEVI} vrijednost={prof.ciljevi ?? [prof.cilj]} onChange={(c) => {
          // One or more goals; the last one picked can't be taken away.
          const sada = prof.ciljevi ?? [prof.cilj];
          const nova = sada.includes(c) ? sada.filter((x) => x !== c) : [...sada, c];
          if (nova.length) plan({ ciljevi: nova, cilj: glavniCilj(nova) });
        }} />
        <span className="sporedno mali">Workout length</span>
        <Cipovi oznaka="Workout length" opcije={TRAJANJA.map((m) => [m, m === 75 ? '75+ min' : `${m} min`] as [number, string])} vrijednost={prof.trajanje} onChange={(trajanje) => plan({ trajanje })} />
        <span className="sporedno mali">Changing your goal, workout length, places or joints rebuilds the plan from scratch. History and ranks stay.</span>
        <span className="sporedno mali" style={{ marginTop: 6 }}>Training days</span>
        <PostavkeDana />
      </section>

      <section className="kartica" id="oprema">
        <h2 style={{ fontSize: 18 }}>Where you train and what bothers you</h2>
        <span className="sporedno mali">Places (one or more). The plan is for the best-equipped one, and you pick the other on the home screen.</span>
        <Cipovi oznaka="Places" opcije={MJESTA} vrijednost={mjesta} onChange={(m) => {
          const nova = mjesta.includes(m) ? mjesta.filter((x) => x !== m) : [...mjesta, m];
          if (nova.length) plan(glavnoIDrugo(nova));
        }} />
        {prof.oprema === 'teretana' && prof.drugoMjesto && (
          <label className="red" style={{ minHeight: 44 }}>
            <input type="checkbox" checked={!!prof.trupDoma} onChange={(e) => plan({ trupDoma: e.target.checked })} style={{ width: 20, height: 20 }} />
            <span>I do abs and core at home <span className="sporedno">(a separate short workout)</span></span>
          </label>
        )}
        <span className="sporedno mali" style={{ marginTop: 6 }}>What bothers you? The plan avoids exercises that are hard on it, and for the rest you get a tip during the workout.</span>
        <Cipovi oznaka="What bothers you" opcije={PROBLEMI} vrijednost={problemi} onChange={(z) => plan({ problemi: problemi.includes(z) ? problemi.filter((x) => x !== z) : [...problemi, z] })} />
        {skriveni.length > 0 && (
          <div className="red razmak">
            <span className="sporedno" style={{ fontSize: 14 }}>Hidden tips: {skriveni.length}</span>
            <button type="button" className="tekst-gumb" onClick={() => azurirajProfil({ skriveniSavjeti: [] })}>Show again</button>
          </div>
        )}
      </section>

      <section className="kartica" id="vjezbe">
        <h2 style={{ fontSize: 18 }}>Exercises</h2>
        <span className="sporedno mali">Excluded ({prof.iskljuceneVjezbe.length})</span>
        {prof.iskljuceneVjezbe.length === 0 ? <span className="sporedno" style={{ fontSize: 14 }}>None. You can exclude an exercise from its page in History.</span> : (
          <ul className="popis">
            {prof.iskljuceneVjezbe.map((id) => (
              <li key={id} className="popis-red">
                <span>{p.vjezbe.get(id)?.naziv ?? id}</span>
                <button type="button" className="tekst-gumb" onClick={() => plan({ iskljuceneVjezbe: prof.iskljuceneVjezbe.filter((x) => x !== id) })}>Restore</button>
              </li>
            ))}
          </ul>
        )}
        {zamijenjene.length > 0 && (
          <>
            <span className="sporedno mali" style={{ marginTop: 8 }}>Swapped in the plan ({zamijenjene.length})</span>
            <ul className="popis">
              {zamijenjene.map(([izvorna, nova]) => (
                <li key={izvorna} className="popis-red">
                  <span>{p.vjezbe.get(izvorna)?.naziv ?? izvorna} → {p.vjezbe.get(nova)?.naziv ?? nova}</span>
                  <button type="button" className="tekst-gumb" onClick={() => zamijeniUPlanu(nova, izvorna)}>Undo</button>
                </li>
              ))}
            </ul>
          </>
        )}
        <span className="sporedno mali" style={{ marginTop: 8 }}>Custom ({p.vlastite.length})</span>
        {p.vlastite.length > 0 && (
          <ul className="popis">
            {p.vlastite.map((v) => (
              <li key={v.id} className="popis-red">
                <span className="stup" style={{ gap: 0 }}><span>{v.naziv}</span><span className="sporedno mali">{NAZIV_MISICA[misicVjezbe(v)]} · {TIPOVI.find((t) => t[0] === v.tip)?.[1]}</span></span>
                <button type="button" className="ikona-gumb" aria-label={`Delete ${v.naziv}`} onClick={async () => {
                  setPoruka(await obrisiVlastituVjezbu(v.id) ? `${v.naziv} deleted.` : `${v.naziv} is already used in workouts, so it stays and your history keeps its data.`, 'vjezbe');
                }}><Ikona ime="kanta" velicina={18} /></button>
              </li>
            ))}
          </ul>
        )}
        {porukaZa('vjezbe')}
        {nova ? (
          <NovaVjezba onOdustani={() => setNova(false)} onSpremljena={() => { setNova(false); setPoruka('Exercise added. You can put it in your plan or add it to any workout.', 'vjezbe'); }} />
        ) : (
          <button type="button" className="gumb mekan" onClick={() => setNova(true)}><Ikona ime="plus" velicina={18} />New exercise</button>
        )}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>About you</h2>
        <label className="polje"><span>Name</span><input value={ime} onChange={(e) => setIme(e.target.value.slice(0, 30))} /></label>
        <div className="mreza2">
          <label className="polje"><span>Year of birth</span><input inputMode="numeric" value={godina} onChange={(e) => setGodina(e.target.value.replace(/\D/g, '').slice(0, 4))} /></label>
          <label className="polje"><span>Height (cm)</span><input inputMode="numeric" value={visina} onChange={(e) => setVisina(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
        </div>
        {porukaZa('osnovno')}
        <button type="button" className="gumb" onClick={spremiOsnovno}>Save</button>
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Look and sound</h2>
        <Cipovi oznaka="Theme" opcije={TEME} vrijednost={prof.tema} onChange={(tema) => azurirajProfil({ tema })} />
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Hide bodyweight</span><span className="sporedno mali">Shows ••• instead of the number on the Body tab</span></span>
          <input type="checkbox" checked={prof.sakrijKilazu} onChange={(e) => azurirajProfil({ sakrijKilazu: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Sound when rest ends</span><span className="sporedno mali">Two short beeps and a vibration (vibration doesn't work on iPhone)</span></span>
          <input type="checkbox" checked={prof.zvukOdmora !== false} onChange={(e) => azurirajProfil({ zvukOdmora: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}><span>Quote of the day</span><span className="sporedno mali">A short line from a philosopher, once a day the first time you open the app (never in the middle of a workout)</span></span>
          <input type="checkbox" checked={prof.citatDana !== false} onChange={(e) => azurirajProfil({ citatDana: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
      </section>

      <ObavijestiPostavke />

      <section className="kartica" id="zagrijavanje">
        <h2 style={{ fontSize: 18 }}>Warm-up</h2>
        <span className="sporedno mali">What you do before the first set. The app suggests one; write your own if you warm up differently.</span>
        <label className="red razmak" style={{ minHeight: 48 }}>
          <span className="stup" style={{ gap: 0 }}>
            <span>Warm-up sets before compound lifts</span>
            <span className="sporedno mali">3 lighter sets ready to tick off: 40%, 60% and 80% of the working weight, for 10, 5 and 3 reps</span>
          </span>
          <input type="checkbox" checked={prof.zagSerije !== false} onChange={(e) => azurirajProfil({ zagSerije: e.target.checked ? undefined : false })} style={{ width: 22, height: 22 }} />
        </label>
        <label className="polje" style={{ marginTop: 6 }}>
          <span>General warm-up</span>
          <input key={`z-${prof.zagrijavanje ?? ''}`} defaultValue={prof.zagrijavanje ?? PREDLOZENO_ZAGRIJAVANJE} maxLength={120}
            onBlur={(e) => { const t = e.target.value.trim(); void azurirajProfil({ zagrijavanje: t && t !== PREDLOZENO_ZAGRIJAVANJE ? t : undefined }); }} />
        </label>
        <label className="polje">
          <span>Joint mobility, one step per line</span>
          <textarea style={{ padding: '10px 14px', lineHeight: 1.5, resize: 'vertical' }} key={`r-${(prof.razgibavanje ?? []).join('|')}`} rows={6} defaultValue={(prof.razgibavanje ?? PREDLOZENO_RAZGIBAVANJE).join('\n')} maxLength={600}
            onBlur={(e) => {
              const koraci = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12);
              void azurirajProfil({ razgibavanje: koraci.length && koraci.join('|') !== PREDLOZENO_RAZGIBAVANJE.join('|') ? koraci : undefined });
            }} />
        </label>
        {(prof.zagrijavanje || prof.razgibavanje) && (
          <button type="button" className="tekst-gumb mali" style={{ alignSelf: 'flex-start' }} onClick={() => azurirajProfil({ zagrijavanje: undefined, razgibavanje: undefined })}>Back to the suggested warm-up</button>
        )}
        <span className="sporedno mali">Any other set can be a warm-up too: tap its number before you finish it and it turns into W. For a ramp on any exercise, open its menu and tap "Add warm-up sets".</span>
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Workout</h2>
        <span className="sporedno mali">Rate each set by</span>
        <Cipovi oznaka="Rate sets by" opcije={[['osjecaj', 'Feel'], ['rir', 'Reps in reserve'], ['rpe', 'RPE']]} vrijednost={prof.ocjenjivanje ?? 'osjecaj'} onChange={(ocjenjivanje) => azurirajProfil({ ocjenjivanje })} />
        <span className="sporedno mali">{prof.ocjenjivanje === 'rir' ? 'With each set, pick how many more reps you could have done.' : prof.ocjenjivanje === 'rpe' ? 'RPE 10 is all-out, 9 is one rep left, 8 is two, and so on.' : 'Easy, Just right or Hard. Two easy sets in a row and the weight goes up next time.'}</span>
        <span className="sporedno mali" style={{ marginTop: 6 }}>Barbell weight, for the plates per side. Write every barbell and Smith set as the total, bar plus plates: that keeps your 1RM, ranks and the league fair whatever bar your gym has.</span>
        <Cipovi oznaka="Barbell weight" opcije={[[20, '20 kg'], [15, '15 kg'], [10, '10 kg']]} vrijednost={prof.sipka ?? 20} onChange={(sipka) => azurirajProfil({ sipka })} />
        <SmithSipka kg={prof.smithSipka} />
        <label className="red razmak" style={{ minHeight: 48, marginTop: 6 }}>
          <span className="stup" style={{ gap: 0 }}><span>Rest week after 8 weeks</span><span className="sporedno mali">After 8 weeks of training in a row you get a week off. Your streak stays.</span></span>
          <input type="checkbox" checked={prof.tjedanOdmora !== false} onChange={(e) => azurirajProfil({ tjedanOdmora: e.target.checked })} style={{ width: 22, height: 22 }} />
        </label>
      </section>

      <section className="kartica" id="racun">
        <h2 style={{ fontSize: 18 }}>Account</h2>
        {racun.email ? (
          <Suspense fallback={<span className="sporedno mali">Loading…</span>}><RacunPostavke /></Suspense>
        ) : (
          <>
            <span className="sporedno" style={{ fontSize: 14 }}>Optional. Sign in to keep a copy of your workouts in the cloud and get them back on any phone. Your weights, bodyweight and measurements are never shown to anyone.</span>
            <PrijavaGumb />
          </>
        )}
      </section>

      <section className="kartica" id="podaci">
        <h2 style={{ fontSize: 18 }}>Backup</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>{racun.email
          ? 'Your account keeps a copy in the cloud. A backup file is an extra copy you hold yourself: save it to Drive or send it to yourself.'
          : 'Everything is saved only on this device. A backup is one file: save it to Drive or send it to yourself, and it brings everything back on a new phone.'}</span>
        <span className="sporedno mali">{prof.zadnjaKopija ? `Last backup: ${formatDatum(new Date(prof.zadnjaKopija))}` : 'No backup yet.'}</span>
        <button type="button" className="gumb glavni" onClick={kopiraj}>Create backup</button>
        <button type="button" className="gumb" onClick={() => datotekaKopije.current?.click()}>Restore from backup</button>
        <input ref={datotekaKopije} type="file" accept={vrsteDatoteka('.json,application/json')} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitajKopiju(f); e.target.value = ''; }} />
        {kopija && (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: 14 }}>
              Backup from {formatDatum(new Date(kopija.napravljena))}: {mn((kopija.podaci.treninzi as Trening[]).filter((t) => t.zavrseno).length, 'workout')}.
              It replaces everything that's on this device now.
            </span>
            <div className="red">
              <button type="button" className="gumb opasan" style={{ flex: 1 }} onClick={async () => { await vratiKopiju(kopija); location.assign('/'); }}>Restore backup</button>
              <button type="button" className="gumb" onClick={() => setKopija(null)}>Cancel</button>
            </div>
          </div>
        )}
        {porukaZa('kopija')}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Excel, Hevy and Strong</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>All your sets as a table for Excel. To move to a new phone, use a backup.</span>
        <button type="button" className="gumb" disabled={p.treninzi.length === 0} onClick={izvezi}>Export CSV</button>
        <span className="sporedno mali" style={{ marginTop: 8 }}>Import your history from Hevy or Strong (Settings → Export data in that app)</span>
        <Cipovi oznaka="Unit in the file" opcije={[['kg', 'kg'], ['lbs', 'lbs']]} vrijednost={jedinica} onChange={setJedinica} />
        {porukaZa('podaci')}
        <input ref={datoteka} data-datoteka="csv" type="file" accept={vrsteDatoteka('.csv,text/csv')} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitajDatoteku(f); e.target.value = ''; }} />
        {uvoz ? (
          <div className="stup" style={{ gap: 8 }}>
            <span style={{ fontSize: 14 }}>{uvoz.izvor}: {mn(uvoz.treninzi.length, 'workout')}, {mn(uvoz.treninzi.reduce((a, t) => a + t.serije.length, 0), 'set')}.</span>
            <div className="red">
              <button type="button" className="gumb glavni" style={{ flex: 1 }} disabled={uvozim} onClick={async () => {
                setUvozim(true);
                const r = await uvezi(uvoz);
                setUvozim(false);
                setUvoz(null);
                setPoruka(`Imported: ${mn(r.treninga, 'workout')}, ${mn(r.serija, 'set')}.${r.preskoceno ? ` Skipped because they already exist: ${r.preskoceno}.` : ''}${r.nepoznate.length ? ` Added as custom exercises: ${r.nepoznate.slice(0, 6).join(', ')}${r.nepoznate.length > 6 ? '…' : ''}.` : ''}`, 'podaci');
              }}>Import</button>
              <button type="button" className="gumb" onClick={() => setUvoz(null)}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="gumb" onClick={() => datoteka.current?.click()}><Ikona ime="uvoz" velicina={18} />Choose CSV</button>
        )}
      </section>

      <section className="kartica">
        <h2 style={{ fontSize: 18 }}>Start over</h2>
        <span className="sporedno" style={{ fontSize: 14 }}>Deletes your profile and all workouts, measurements and badges from this device. This can't be undone.{racun.email ? ' You are signed out here first; the cloud copy stays.' : ''}</span>
        <button type="button" className="gumb opasan" onClick={async () => {
          if (brisanje === 0) { setBrisanje(1); return; }
          // Signed out first, so starting over here never replaces the cloud copy; signing in again brings it back.
          if (racun.email) await (await ucitajOblak()).odjavi().catch(() => undefined);
          await obrisiSve();
          location.assign('/');
        }}>{brisanje === 0 ? 'Delete all data' : 'Really delete everything'}</button>
      </section>
      <section className="kartica" id="privatnost">
        <h2 style={{ fontSize: 18 }}>Privacy and health</h2>
        <ul className="stup" style={{ margin: 0, paddingLeft: 18, gap: 8, fontSize: 14 }}>
          <li>Everything you enter stays on this phone. If you sign in with Google, a copy is also kept in the cloud (Supabase, in Frankfurt) so it comes back on any phone, and only your account can read it.</li>
          <li>No tracking, no ads, no cookies. Google is contacted only when you choose to sign in. <a href="/privacy.html">Full privacy policy</a></li>
          <li>A backup is a file you save yourself; whoever has that file can read it.</li>
          <li>Plans, exercise steps, ranks and standards are general guidance, not medical advice. Stop an exercise that hurts, and see a doctor or physiotherapist about pain or an injury.</li>
          <li>Videos open on YouTube and belong to their creators.</li>
          <li>League animals: icons made by Delapouite, Lorc and others, available on <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a> under <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>. Body map drawings: react-native-body-highlighter (MIT).</li>
        </ul>
      </section>
      <p className="sporedno mali" style={{ textAlign: 'center' }}>Musculus · Latin for muscle, literally "little mouse" · no account needed</p>

    </main>
  );
}
