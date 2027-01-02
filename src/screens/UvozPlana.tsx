import { odrezi } from '../lib/tekst';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { uvezi, uveziPlan } from '../akcije';
import { BiracVjezbe } from '../components/BiracVjezbe';
import { Ikona } from '../components/Ikona';
import { useStanje } from '../kontekst';
import { idVlastite, type RezultatUvoza, type UvezenaSerija } from '../lib/csv';
import { procitajTekst } from '../lib/datoteka';
import { ciljKardija } from '../lib/daljina';
import { mn, uMinutama } from '../lib/format';
import { novaVjezba, procitajPlan, MOZDA, pronadiVjezbu, SIGURNO, uPlan, vjezbaIzAplikacije, type ProcitaniPlan, type StavkaPlana } from '../lib/uvozPlana';
import { useNatrag, vrsteDatoteka } from '../lib/android';
import { naVrh } from '../lib/naVrh';
import type { Jedinica, Plan, Problem, Vjezba } from '../types';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

type Izvor = 'biljeske' | 'tablica' | 'aplikacija' | 'slika';

const IZVORI: [Izvor, string][] = [['biljeske', prevedi('Notes or a message')], ['tablica', prevedi('Excel or Sheets')], ['aplikacija', prevedi('Another app')], ['slika', prevedi('PDF or photo')]];

const SAVJETI: Record<Izvor, string> = {
  biljeske: prevedi('One exercise per line, like "Squat 4x6-8". Each day\'s name on its own line.'),
  tablica: prevedi('Select the cells with the exercises, the header row too if there is one, then copy and paste them below. Or download the sheet as CSV and choose the file.'),
  aplikacija: prevedi('Hevy or Strong: export your data as CSV in that app\'s settings and choose the file. Your latest workouts become the plan, and your history can come along. Other apps: share a workout as text and paste it, or try their CSV.'),
  slika: prevedi('iPhone: open the photo or PDF, press and hold on the text, tap Select All, then Copy. Android: open it with Google Lens, tap Text, select all and copy. Then paste it below.')
};

const PRIMJER = `Day 1 Push
Bench press 4x8-10
Incline dumbbell press 3x10-12
Lateral raise 3x15

Day 2 Pull
Pull-ups 4x6-8
Barbell row 3x8`;

interface Red {
  kljuc: number;
  stavka: StavkaPlana;
  vjezbaId: string | null;
  sigurnost: number;
}

interface Dan {
  kljuc: number;
  naziv: string;
  redovi: Red[];
}

/** A checked plan, ready to save: the exercises the app doesn't know yet, and a Hevy or Strong history if it comes along. */
export interface UvezenPlan {
  plan: Plan;
  nove: Vjezba[];
  povijest?: RezultatUvoza;
}

/** The sets of this exercise in a history that came with the plan. */
const odradene = (r: ProcitaniPlan | null, s: StavkaPlana): UvezenaSerija[] =>
  (r?.povijest?.treninzi ?? []).flatMap((t) => t.serije).filter((x) => idVlastite(x.vjezba) === idVlastite(s.naziv));

const shema = (s: StavkaPlana, naVrijeme: boolean, v?: Vjezba) =>
  uMinutama(v) ? ciljKardija(s.sekunde ? { ...s, repMin: s.sekunde, repMax: s.sekunde } : s, v!) : `${s.serije} × ${s.sekunde ? `${s.sekunde} s` : naVrijeme ? prevedi('hold') : s.repMin === s.repMax ? s.repMin : `${s.repMin}–${s.repMax}`}${s.amrap ? '+' : ''}${s.posto ? ` @ ${s.posto}%` : ''}`;

/**
 * Opened from the plan screen after the first questions (?prvi=1) and from Settings: saves the checked plan over
 * the current one.
 */
export function UvozPlana() {
  const { p } = useStanje();
  const navigate = useNavigate();
  const [parametri] = useSearchParams();
  const prvi = parametri.has('prvi');
  return (
    <UvozTijek vjezbe={p.vjezbe} problemi={p.profil.problemi} mojaJedinica={p.profil.jedinica} onNatrag={() => navigate(-1)}
      napomena={prvi ? undefined : prevedi('This replaces your current plan. Your history and ranks stay.')}
      onGotovo={async (u) => {
        await uveziPlan(u.plan, u.nove);
        if (u.povijest) await uvezi(u.povijest);
        navigate(prvi ? '/plan?prvi=1' : '/plan', { replace: true, state: { uvezen: true } });
      }} />
  );
}

/** Nothing was read: which line it stumbled over, and how to write it so that it goes. */
const nijeProcitano = (linije: string[]): string => prevedi('I couldn\'t find any exercises in that.{0} Write one exercise or sport per line, with how much of it: “Bench press 4x8”, “Swimming 1 km” or “Run 30 min”. A name on its own line above them starts a day.', linije.length ? prevedi(' I can\'t read “{0}”{1}.', odrezi(linije[0], 60), linije.length > 1 ? prevedi(' and {0} more like it', linije.length - 1) : '') : '');

/**
 * Brings in a plan someone already has: pasted text or a file is read into days and exercises, each matched to
 * the library, and nothing is saved here: the checked plan goes to onGotovo. Works without a profile, so the
 * first questions can offer it as their own step.
 */
export function UvozTijek({ vjezbe, problemi, mojaJedinica = 'kg', vrh, onNatrag, napomena, onGotovo, aktivan = true }: {
  vjezbe: Map<string, Vjezba>;
  problemi?: Problem[];
  /** The unit of the app: what a file that doesn't say is most likely in. */
  mojaJedinica?: Jedinica;
  /** Replaces the back button row, given what back does right now (the first questions show their progress here). */
  vrh?: (natrag: () => void, naslov: string) => ReactNode;
  /** Back from the paste step. */
  onNatrag: () => void;
  napomena?: string;
  onGotovo: (u: UvezenPlan) => Promise<void> | void;
  /** On screen now; the first questions keep it mounted but hidden after its step. */
  aktivan?: boolean;
}) {
  const datoteka = useRef<HTMLInputElement>(null);
  const [izvor, setIzvor] = useState<Izvor>('biljeske');
  const [tekst, setTekst] = useState('');
  const [imeDatoteke, setImeDatoteke] = useState<string | undefined>();
  const [jedinica, setJedinica] = useState<Jedinica>(mojaJedinica);
  const [greska, setGreska] = useState<string | null>(null);
  const [procitan, setProcitan] = useState<ProcitaniPlan | null>(null);
  const [dani, setDani] = useState<Dan[]>([]);
  const [naziv, setNaziv] = useState('');
  const [sPovijesti, setSPovijesti] = useState(true);
  const [bira, setBira] = useState<{ dan: number; red: number } | null>(null);
  const [spremam, setSpremam] = useState(false);
  // In the first questions the unit can still change before a file is read.
  useEffect(() => { if (!procitan) setJedinica(mojaJedinica); }, [mojaJedinica]); // eslint-disable-line react-hooks/exhaustive-deps
  const sve = useMemo(() => [...vjezbe.values()].filter((v) => !v.ukinuta), [vjezbe]);
  // Android's back from the check goes to the pasted text, like the arrow, and never throws the plan away.
  useNatrag(aktivan && !!procitan && !bira, () => setProcitan(null));

  const zaglavlje = (natrag: () => void, naslov: string) => (vrh ? (
    <>
      {vrh(natrag, naslov)}
    </>
  ) : (
    <div className="red zaglavlje">
      <button type="button" className="ikona-gumb" aria-label={prevedi('Back')} onClick={natrag}><Ikona ime="natrag" velicina={20} /></button>
      <h1>{naslov}</h1>
    </div>
  ));

  function procitaj(t: string, ime?: string, j = jedinica) {
    setGreska(null);
    const r = procitajPlan(t, sve, { datoteka: ime, jedinica: j });
    if (r.dani.length === 0) {
      setGreska(r.povijest?.bezDatuma ? prevedi('The dates in this {0} file can\'t be read. Set {1} to English, export again and choose the new file.', r.izvor, r.izvor) : nijeProcitano(r.preskoceno));
      return;
    }
    const izAplikacije = r.izvor === 'Hevy' || r.izvor === 'Strong';
    let k = 0;
    setDani(r.dani.map((d) => ({
      kljuc: k++,
      naziv: d.naziv,
      redovi: d.vjezbe.map((s) => {
        if (s.vjezbaId && vjezbe.has(s.vjezbaId)) return { kljuc: k++, stavka: s, vjezbaId: s.vjezbaId, sigurnost: s.pogodjeno ? MOZDA : 1 };
        const pg = izAplikacije ? vjezbaIzAplikacije(s.naziv, sve, odradene(r, s)) : pronadiVjezbu(s.naziv, sve);
        return { kljuc: k++, stavka: s, vjezbaId: pg.vjezba?.id ?? null, sigurnost: pg.sigurnost };
      })
    })));
    setNaziv(izAplikacije ? prevedi('{0} routine', r.izvor) : ime ? odrezi(ime.replace(/\.[a-z]+$/i, ''), 40) : prevedi('My plan'));
    setProcitan(r);
    naVrh();
  }

  async function ucitaj(f: File) {
    setGreska(null);
    const pocetak = new Uint8Array(await f.slice(0, 5).arrayBuffer());
    const zaglavlje = String.fromCharCode(...pocetak);
    if (f.type.startsWith('image/') || zaglavlje.startsWith('%PDF')) {
      setGreska(prevedi('A PDF or a photo can\'t be read directly. Open it, copy the text out of it (see "PDF or photo" above) and paste it here.'));
      return;
    }
    if (zaglavlje.startsWith('PK')) {
      setGreska(prevedi('That\'s an Excel file. Open it, select the cells and copy them here, or save it as CSV and choose that.'));
      return;
    }
    const t = await procitajTekst(f);
    setTekst(t);
    setImeDatoteke(f.name);
    procitaj(t, f.name);
  }

  function promijeniRed(d: number, i: number, f: (r: Red) => Red | null) {
    setDani((ds) => ds.map((x, j) => (j !== d ? x : { ...x, redovi: x.redovi.flatMap((r, n) => (n !== i ? [r] : (f(r) ?? []))) })));
  }

  async function spremi() {
    setSpremam(true);
    const nove = new Map<string, Vjezba>();
    const plan = uPlan(naziv, dani.map((d) => ({
      naziv: d.naziv,
      vjezbe: d.redovi.map((r) => {
        if (r.vjezbaId) return { stavka: r.stavka, vjezbaId: r.vjezbaId };
        const v = novaVjezba(r.stavka, odradene(procitan, r.stavka), vjezbe.values());
        if (!vjezbe.has(v.id) && !nove.has(v.id)) nove.set(v.id, v);
        return { stavka: r.stavka, vjezbaId: v.id };
      })
    })));
    try {
      if (plan.dani.length) await onGotovo({ plan, nove: [...nove.values()], ...(procitan?.povijest && sPovijesti ? { povijest: procitan.povijest } : {}) });
    } finally {
      setSpremam(false);
    }
  }

  if (procitan) {
    const redova = dani.reduce((s, d) => s + d.redovi.length, 0);
    const pitanja = dani.reduce((s, d) => s + d.redovi.filter((r) => r.stavka.nejasno !== undefined).length, 0);
    const provjeri = dani.reduce((s, d) => s + d.redovi.filter((r) => !r.vjezbaId || r.sigurnost < SIGURNO).length, 0);
    const povijest = procitan.povijest;
    const odabraniRed = bira ? dani[bira.dan]?.redovi[bira.red] : undefined;
    return (
      <main className="ekran bez-nav">
        {zaglavlje(() => setProcitan(null), prevedi('Check your plan'))}
        <p className="sporedno">
          {prevediRedak('{0}, {1}.{2} Tap an exercise to change it.', mn(dani.length, 'day'), mn(redova, 'exercise'), provjeri > 0 ? <> <strong style={{ color: 'var(--reward)' }}>{prevedi('{0} to check.', provjeri)}</strong></> : prevedi(' Everything matched.'))}
        </p>
        <label className="polje"><span>{prevedi('Plan name')}</span><input autoComplete="off" value={naziv} maxLength={40} onChange={(e) => setNaziv(e.target.value)} /></label>

        {(procitan.samoPrviTjedan || procitan.skraceno) && (
          <p className="sporedno mali kartica">
            {procitan.samoPrviTjedan ? prevedi('Your plan has more than one week written out. Only the first came in; how it changes week to week can be set under Phases. ') : ''}
            {procitan.skraceno ? prevedi('A plan here has at most 7 days and 15 exercises a day, so the rest was left out.') : ''}
          </p>
        )}

        {dani.map((d, di) => (
          <section key={d.kljuc} className="kartica" style={{ gap: 8 }}>
            <div className="red razmak">
              <input autoComplete="off" aria-label={prevedi('Name of day {0}', di + 1)} value={d.naziv} maxLength={30}
                onChange={(e) => setDani((ds) => ds.map((x, j) => (j === di ? { ...x, naziv: e.target.value } : x)))}
                style={{ font: '800 1rem/1.5 var(--f)', textTransform: 'uppercase', border: 0, background: 'transparent', padding: '4px 0', flex: 1, minWidth: 0 }} />
              <span className="sporedno" style={{ flex: 'none', display: 'inline-flex' }} aria-hidden="true"><Ikona ime="olovka" velicina={16} /></span>
            </div>
            <ul className="popis">
              {d.redovi.map((r, ri) => {
                const v = r.vjezbaId ? vjezbe.get(r.vjezbaId) : undefined;
                const nesigurno = !!v && r.sigurnost < SIGURNO;
                const ime = v?.naziv ?? r.stavka.naziv;
                return (
                  <li key={r.kljuc} className="red" style={{ gap: 4, flexWrap: 'wrap' }}>
                    <button type="button" className="popis-red" style={{ flex: 1, minWidth: 0 }} onClick={() => setBira({ dan: di, red: ri })}>
                      <span className="stup" style={{ gap: 0, minWidth: 0 }}>
                        {r.stavka.uz && ri > 0 && <span className="mali" style={{ color: 'var(--ss)', fontWeight: 600 }}>{prevedi('↳ superset with previous')}</span>}
                        <span>{ime}</span>
                        {r.stavka.napomena && <span className="sporedno mali" style={{ overflowWrap: 'anywhere' }}>{r.stavka.napomena}</span>}
                        {v && !r.stavka.vjezbaId && v.naziv.toLowerCase() !== r.stavka.naziv.toLowerCase() && <span className="sporedno mali" style={{ overflowWrap: 'anywhere' }}>“{r.stavka.naziv}”</span>}
                        {!v && <span className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>{prevedi('New: added as your own exercise')}</span>}
                        {nesigurno && <span className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>{prevedi('Best guess, tap to check')}</span>}
                        {r.stavka.zadano && <span className="sporedno mali">{prevedi('No sets written, starts at 3 × 8–12')}</span>}
                      </span>
                      <span className="sporedno mali" style={{ flex: 'none' }}>{shema(r.stavka, v?.tip === 'vrijeme', v)}</span>
                    </button>
                    <button type="button" className="ikona-gumb" aria-label={prevedi('Remove {0}', ime)} style={{ color: 'var(--text2)', flex: 'none', border: 0, background: 'transparent' }}
                      onClick={() => promijeniRed(di, ri, () => null)}>
                      <Ikona ime="zatvori" velicina={18} />
                    </button>
                    {r.stavka.nejasno !== undefined && (
                      <div className="cipovi" role="group" aria-label={prevedi('{0}: what is {1}?', ime, r.stavka.nejasno)} style={{ width: '100%', alignItems: 'center', paddingBottom: 10 }}>
                        <span className="mali" style={{ color: 'var(--reward)', fontWeight: 600 }}>{prevedi('Is {0}', r.stavka.nejasno)} m</span>
                        {(['minutes', 'metres'] as const).map((x) => (
                          <button key={x} type="button" className="cip" onClick={() => promijeniRed(di, ri, (y) => {
                            const { nejasno, ...s } = y.stavka;
                            return { ...y, stavka: { ...s, ...(x === 'minutes' ? { sekunde: nejasno! * 60 } : { metara: nejasno }) } };
                          })}>{x === 'minutes' ? prevedi('minutes') : prevedi('metres')}</button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {d.redovi.length === 0 && <span className="sporedno mali">{prevedi('Empty days are left out.')}</span>}
            <button type="button" className="tekst-gumb" style={{ alignSelf: 'flex-start', color: 'var(--text2)' }}
              onClick={() => setDani((ds) => ds.filter((_, j) => j !== di))}>{prevedi('Remove this day')}</button>
          </section>
        ))}

        {povijest && (
          <section className="kartica" style={{ gap: 8 }}>
            <label className="red" style={{ gap: 12, alignItems: 'flex-start' }}>
              <input type="checkbox" checked={sPovijesti} onChange={(e) => setSPovijesti(e.target.checked)} />
              <span className="stup" style={{ gap: 4 }}>
                <span>{prevedi('Bring in my history too')}</span>
                <span className="sporedno mali">
                  {prevedi('{0}, {1} from {2}. Your ranks and weights start from your real numbers.', mn(povijest.treninzi.length, 'workout'), mn(povijest.treninzi.reduce((s, t) => s + t.serije.length, 0), 'set'), procitan.izvor)}
                </span>
                {povijest.bezDatuma && <span className="sporedno mali">{prevedi('Left out: {0} with a date that can\'t be read.', mn(povijest.bezDatuma, 'set'))}</span>}
              </span>
            </label>
            {procitan.izvor === 'Strong' && !povijest.jedinica && (
              <div className="cipovi" role="group" aria-label={prevedi('Unit in the file')}>
                {(['kg', 'lbs'] as const).map((u) => (
                  <button key={u} type="button" className="cip" aria-pressed={jedinica === u} onClick={() => { setJedinica(u); procitaj(tekst, imeDatoteke, u); }}>{u === 'kg' ? prevedi('Weights in kg') : prevedi('Weights in lbs')}</button>
                ))}
              </div>
            )}
          </section>
        )}

        {procitan.preskoceno.length > 0 && (
          <details className="kartica">
            <summary className="sporedno mali" style={{ cursor: 'pointer' }}>{prevedi('Lines left out ({0}): warm-ups, stretching, notes', procitan.preskoceno.length)}</summary>
            <ul className="sporedno mali" style={{ margin: '8px 0 0', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {procitan.preskoceno.map((l, i) => <li key={i} style={{ overflowWrap: 'anywhere' }}>{l}</li>)}
            </ul>
          </details>
        )}

        <div className="dno">
          <button type="button" className="gumb glavni" disabled={spremam || redova === 0 || pitanja > 0} onClick={spremi}>{pitanja > 0 ? prevedi('Say minutes or metres first') : prevedi('Use this plan')}</button>
          {napomena && <span className="sporedno mali" style={{ textAlign: 'center' }}>{napomena}</span>}
        </div>

        {bira && odabraniRed && (
          <BiracVjezbe
            naslov={prevedi('Instead of: {0}', odabraniRed.stavka.naziv)}
            trenutna={odabraniRed.vjezbaId ? vjezbe.get(odabraniRed.vjezbaId) : undefined}
            oprema="teretana"
            iskoristene={[]}
            vjezbe={vjezbe}
            problemi={problemi}
            noviNaziv={odabraniRed.stavka.naziv}
            onZatvori={() => setBira(null)}
            onOdaberi={(v) => {
              // A sport changed for a gym exercise has no distance, and starts at the usual sets.
              promijeniRed(bira.dan, bira.red, ({ stavka: { metara, najmanje, nejasno, ...s }, ...r }) => ({
                ...r, vjezbaId: v.id, sigurnost: 1, stavka: uMinutama(v) || !s.vjezbaId ? { ...s, metara, najmanje, nejasno, ...(s.vjezbaId ? { vjezbaId: v.id } : {}) }
                  : { ...s, vjezbaId: undefined, sekunde: undefined, serije: 3, repMin: 8, repMax: 12 }
              }));
              setBira(null);
            }}
          />
        )}
      </main>
    );
  }

  return (
    <main className="ekran bez-nav">
      {zaglavlje(onNatrag, prevedi('Import your workout'))}
      <p className="sporedno">{prevedi('Paste your plan or choose a file. You check it before it\'s saved.')}</p>

      <span className="sporedno mali">{prevedi('Where is it now?')}</span>
      <div className="cipovi" role="group" aria-label={prevedi('Where it is now')}>
        {IZVORI.map(([k, n]) => <button key={k} type="button" className="cip" aria-pressed={izvor === k} onClick={() => setIzvor(k)}>{n}</button>)}
      </div>
      <p className="sporedno" style={{ fontSize: '.875rem' }}>{SAVJETI[izvor]}</p>

      <label className="polje"><span>{prevedi('Your workout')}</span>
        <textarea className="uvoz-tekst" value={tekst} placeholder={PRIMJER} spellCheck={false} autoCapitalize="sentences"
          onChange={(e) => { setTekst(e.target.value); setImeDatoteke(undefined); setGreska(null); }} />
      </label>
      <input ref={datoteka} type="file" accept={vrsteDatoteka('.txt,.csv,.tsv,text/plain,text/csv,text/tab-separated-values')} hidden
        onChange={(e) => { const f = e.target.files?.[0]; if (f) ucitaj(f); e.target.value = ''; }} />
      <button type="button" className="gumb" onClick={() => datoteka.current?.click()}><Ikona ime="uvoz" velicina={18} />{prevedi('Choose a file (.txt or .csv)')}</button>
      {greska && <p role="alert" style={{ color: 'var(--danger)', fontSize: '.875rem' }}>{greska}</p>}

      <div className="dno">
        <button type="button" className="gumb glavni" disabled={!tekst.trim()} onClick={() => procitaj(tekst, imeDatoteke)}>{prevedi('Read my workout')}</button>
      </div>
    </main>
  );
}
