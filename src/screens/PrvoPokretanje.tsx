import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { dodajMjerenje, spremiProfilIPlan, uvezi, uveziPlan, vratiKopiju } from '../akcije';
import { Ikona } from '../components/Ikona';
import { SipkaNapretka } from '../components/SipkaNapretka';
import { Dobrodoslica } from '../components/Dobrodoslica';
import { PocetniZaslon } from '../components/PocetniZaslon';
import { glavnoIDrugo, PROBLEMI } from '../data/vjezbe';
import { db } from '../db';
import { procitajKopiju } from '../lib/kopija';
import { glavniCilj, SPLITOVI, trajanjePlana, UVEZENO } from '../lib/plan';
import { useNatrag, vrsteDatoteka } from '../lib/android';
import { naVrh } from '../lib/naVrh';
import { ponudiPocetniZaslon, type Dodavanje } from '../lib/pocetniZaslon';
import { usePozivnica } from '../lib/pozivnica';
import { NAJMANJE_GODINA, prihvaceniUvjeti } from '../lib/pristanak';
import { mapaVjezbi } from '../stanje';
import type { Jedinica, Cilj, Oprema, Problem, Profil, Spol } from '../types';
import { izKg, uKg } from '../lib/jedinice';
import { odrezi } from '../lib/tekst';
import type { UvezenPlan } from './UvozPlana';
import { kratkiNaziv } from '../lib/baza';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

// Only someone who brings their own plan needs the reader, so it loads when they pick that.
const UvozTijek = lazy(() => import('./UvozPlana').then((m) => ({ default: m.UvozTijek })));

interface Odgovori {
  ime: string;
  spol: Spol | null;
  godinaRodjenja: string;
  visina: string;
  kilaza: string;
  jedinica: Jedinica;
  ciljevi: Cilj[];
  splitId: string | null;
  trajanje: number | null;
  mjesta: Oprema[];
  trupDoma: boolean;
  stazPrijeMjeseci: number | null;
  problemi: Problem[];
  /** The doctor's warning on the last question, ticked as read. */
  procitano: boolean;
  ocjenjivanje: NonNullable<Profil['ocjenjivanje']> | null;
}

/** The questions in the cover's voice, each with a line under it. */
const PITANJA = [
  [prevedi('Who\'s lifting?'), prevedi('Be honest. Your ranks depend on it.')], [prevedi('What\'s it for?'), prevedi('Pick one or more. Beach counts.')], [prevedi('How often?'), prevedi('The plan you\'ll keep wins.')],
  [prevedi('How long a workout?'), prevedi('Not counting the mirror.')], [prevedi('Where?'), prevedi('Pick every place you train.')], [prevedi('Been lifting long?'), prevedi('Roughly is fine.')],
  [prevedi('How will you rate a set?'), prevedi('It helps the app pick your next weight.')], [prevedi('Anything hurt?'), prevedi('The plan goes around it.')]
];
const KORACI = PITANJA.length;

/** Big tappable cards: one answer, or several when `vise` is set. */
function Izbor<T extends string | number>({ opcije, vrijednost, onChange, vise }: { opcije: { v: T; naziv: string; opis?: string; dana?: number }[]; vrijednost: T | T[] | null; onChange: (v: T) => void; vise?: boolean }) {
  const odabrana = (v: T) => (Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v);
  return (
    <div className="stup" role={vise ? 'group' : 'radiogroup'}>
      {opcije.map((o) => (
        <button key={String(o.v)} type="button" role={vise ? 'checkbox' : 'radio'} aria-checked={odabrana(o.v)} onClick={() => onChange(o.v)}
          className="opcija" aria-label={o.dana ? `${o.naziv}. ${o.opis}` : undefined}>
          <span className="stup" style={{ gap: 0, minWidth: 0 }}>
            <strong style={{ fontWeight: 600 }}>{o.dana ? kratkiNaziv(o.naziv) : o.naziv}</strong>
            {o.opis && <span className="sporedno">{o.opis}</span>}
          </span>
          {/* The days are what people compare, so they stand in one line down the right side. */}
          {o.dana && <span className="opcija-dana">{prevediRedak('{0}days', <b>{o.dana}</b>)}</span>}
        </button>
      ))}
    </div>
  );
}

const NAZIV_MJESTA: Record<Oprema, string> = { teretana: prevedi('at the gym'), doma: prevedi('at home'), bez: prevedi('without equipment') };

export function PrvoPokretanje() {
  const [korak, setKorak] = useState(-1);
  const [o, setO] = useState<Odgovori>({ ime: '', spol: null, godinaRodjenja: '', visina: '', kilaza: '', jedinica: 'kg', ciljevi: [], splitId: null, trajanje: null, mjesta: [], trupDoma: false, stazPrijeMjeseci: null, problemi: [], procitano: false, ocjenjivanje: null });
  const [sprema, setSprema] = useState(false);
  // Their own plan, checked, waiting for the last questions; saved with the profile at the end.
  const [uvoz, setUvoz] = useState<UvezenPlan | null>(null);
  const uvozi = o.splitId === UVEZENO;
  const vlastite = useLiveQuery(() => db.vlastiteVjezbe.toArray(), []);
  const vjezbe = useMemo(() => mapaVjezbi(vlastite ?? []), [vlastite]);
  const postavi = (p: Partial<Odgovori>) => setO((s) => ({ ...s, ...p }));
  // Each question starts at the top, also after a long list scrolled down to its last option.
  useEffect(() => { naVrh(); }, [korak]);
  // Android's back goes one question back; before, it closed the app and every answer was gone.
  useNatrag(korak >= 0 && !sprema, () => setKorak((k) => k - 1));
  const godina = new Date().getFullYear();

  const kilazaKg = uKg(Number(o.kilaza.replace(',', '.')), o.jedinica);
  const rodjen = Number(o.godinaRodjenja), visina = Number(o.visina), granicaKg = (kg: number) => Math.round(izKg(kg, o.jedinica));
  /** What is missing or can't be right on the first question, in the order the boxes stand. */
  const oSebi: { polje: 'spol' | 'godina' | 'visina' | 'kilaza'; kaze: string } | null =
    !o.spol ? { polje: 'spol', kaze: prevedi('Pick male or female: strength is compared with people like you.') }
      : !(rodjen > godina - 100 && rodjen <= godina) ? { polje: 'godina', kaze: o.godinaRodjenja ? prevedi('Check your year of birth.') : prevedi('Type your year of birth.') }
        : godina - rodjen < NAJMANJE_GODINA ? { polje: 'godina', kaze: prevedi('Musculus is for people aged {0} and over.', NAJMANJE_GODINA) }
          : !(visina >= 120 && visina <= 230) ? { polje: 'visina', kaze: o.visina ? prevedi('Your height in cm, from 120 to 230.') : prevedi('Type your height.') }
            : !(kilazaKg >= 30 && kilazaKg <= 250) ? { polje: 'kilaza', kaze: o.kilaza ? prevedi('Your weight in {0}, from {1} to {2}.', o.jedinica, granicaKg(30), granicaKg(250)) : prevedi('Type your bodyweight.') } : null;
  /** Why this question can't be left yet; null when it can. */
  const fali: string | null = [
    oSebi?.kaze ?? null, o.ciljevi.length ? null : prevedi('Pick at least one.'), o.splitId ? null : prevedi('Pick one to start with. You can change it any time.'), (uvozi ? uvoz : o.trajanje) ? null : prevedi('Pick how long you have.'),
    o.mjesta.length ? null : prevedi('Pick at least one place.'), o.stazPrijeMjeseci !== null ? null : prevedi('Pick the closest one.'), o.ocjenjivanje ? null : prevedi('Pick one, or No rating.'), o.procitano ? null : prevedi('Read the box at the top and tick it first.')
  ][korak] ?? null;
  // Said only once someone tries to go on, and gone as soon as it's put right.
  const [probao, setProbao] = useState(-1);
  const kaze = probao === korak ? fali : null;
  const krivo = (polje: NonNullable<typeof oSebi>['polje']) => kaze !== null && oSebi?.polje === polje || undefined;

  const mjesta = glavnoIDrugo(o.mjesta);
  // Core can only move home when the main place is the gym and there is a home to move it to.
  const mozeTrupDoma = mjesta.oprema === 'teretana' && !!mjesta.drugoMjesto;

  async function zavrsi() {
    setSprema(true);
    const profil: Profil = {
      id: 'ja', ime: o.ime.trim(), spol: o.spol!, godinaRodjenja: Number(o.godinaRodjenja), visina: Number(o.visina),
      cilj: glavniCilj(o.ciljevi), ciljevi: o.ciljevi, daniTjedno: uvoz && uvozi ? uvoz.plan.dani.length : SPLITOVI.find((s) => s.id === o.splitId)!.dani.length,
      trajanje: uvoz && uvozi ? trajanjePlana(uvoz.plan) : o.trajanje!, ...mjesta, ...(mozeTrupDoma && o.trupDoma ? { trupDoma: true } : {}),
      problemi: o.problemi, ocjenjivanje: o.ocjenjivanje!, iskljuceneVjezbe: [], stazPrijeMjeseci: o.stazPrijeMjeseci!, tema: 'auto', sakrijKilazu: false,
      ...(o.jedinica === 'lbs' ? { jedinica: 'lbs' as const } : {}), kreirano: new Date().toISOString(), pristanak: prihvaceniUvjeti()
    };
    // A Hevy or Strong history goes in before the profile, which is what opens the app.
    if (uvoz && uvozi && uvoz.povijest) await uvezi(uvoz.povijest);
    await dodajMjerenje({ datum: new Date().toISOString(), kg: kilazaKg });
    // The app opens on the proposed plan, to accept or change it before the first workout; first the bar gets its last plates.
    history.replaceState(null, '', '/plan?prvi=1&slaze=1');
    if (uvoz && uvozi) await uveziPlan(uvoz.plan, uvoz.nove, profil);
    else await spremiProfilIPlan(profil, o.splitId!);
  }

  const datotekaKopije = useRef<HTMLInputElement>(null);
  const [greskaKopije, setGreskaKopije] = useState<string | null>(null);
  const [zaslon, setZaslon] = useState<Dodavanje | null>(null);
  const pozvan = !!usePozivnica();

  if (korak === -1) {
    return (
      <>
        <Dobrodoslica onStart={() => { const nacin = ponudiPocetniZaslon(); if (nacin) setZaslon(nacin); else setKorak(0); }} onKopija={() => datotekaKopije.current?.click()} greska={greskaKopije} />
        {zaslon && <PocetniZaslon nacin={zaslon} pozvan={pozvan} onZatvori={() => setZaslon(null)} onPreglednik={() => { setZaslon(null); setKorak(0); }} />}
        <input ref={datotekaKopije} type="file" accept={vrsteDatoteka('.json,application/json')} hidden onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            await vratiKopiju(procitajKopiju(await f.text()));
          } catch (greska) {
            setGreskaKopije((greska as Error).message);
          }
        }} />
      </>
    );
  }

  const zadnji = korak === KORACI - 1;
  const vrh = (natrag: () => void, naslov: string, ispod?: string) => (
    <>
      <div className="red" style={{ gap: 12 }}>
        <button type="button" className="ikona-gumb" aria-label={prevedi('Back')} onClick={natrag}><Ikona ime="natrag" velicina={20} /></button>
        <SipkaNapretka key={korak} n={korak + 1} />
        <span className="sporedno" style={{ whiteSpace: 'nowrap' }}>{prevedi('{0} of {1}', korak + 1, KORACI)}</span>
      </div>
      <div className="stup" style={{ gap: 4 }}>
        <h1 className={ispod ? 'pitanje' : undefined}>{naslov}</h1>
        {ispod && <p className="pitanje-ispod">{ispod}</p>}
      </div>
    </>
  );
  // Bringing their own plan is its own step in place of the workout length. It stays mounted (hidden) after,
  // so going back shows what they checked instead of an empty box.
  const uvozKorak = uvozi && (
    <div hidden={korak !== 3} data-bez-osvjezavanja>
      <Suspense fallback={null}>
        <UvozTijek vjezbe={vjezbe} problemi={o.problemi} mojaJedinica={o.jedinica} vrh={vrh} onNatrag={() => setKorak(2)} aktivan={korak === 3}
          onGotovo={(u) => { setUvoz(u); setKorak(4); }} />
      </Suspense>
    </div>
  );
  return (
    <>
      {uvozKorak}
      {!(uvozi && korak === 3) && (
        <main className="ekran bez-nav" data-bez-osvjezavanja>
          {vrh(() => setKorak(korak - 1), PITANJA[korak][0], zadnji && uvozi ? prevedi('You get a tip on every exercise that is hard on it.') : PITANJA[korak][1])}

          {korak === 0 && (
            <>
              <label className="polje"><span>{prevedi('Name (optional)')}</span><input value={o.ime} onChange={(e) => postavi({ ime: odrezi(e.target.value, 30) })} autoComplete="given-name" /></label>
              <div className="polje">
                <span>{prevedi('Sex')}</span>
                <div className="cipovi">
                  <button type="button" id="o-spol" className="cip" aria-pressed={o.spol === 'm'} onClick={() => postavi({ spol: 'm' })}>{prevedi('Male')}</button>
                  <button type="button" className="cip" aria-pressed={o.spol === 'z'} onClick={() => postavi({ spol: 'z' })}>{prevedi('Female')}</button>
                </div>
              </div>
              <div className="mreza2">
                <label className="polje"><span>{prevedi('Year of birth')}</span><input id="o-godina" aria-invalid={krivo('godina')} autoComplete="off" inputMode="numeric" value={o.godinaRodjenja} onChange={(e) => postavi({ godinaRodjenja: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="1995" /></label>
                <label className="polje"><span>{prevedi('Height (cm)')}</span><input id="o-visina" aria-invalid={krivo('visina')} autoComplete="off" inputMode="numeric" value={o.visina} onChange={(e) => postavi({ visina: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="180" /></label>
              </div>
              {o.godinaRodjenja.length === 4 && godina - rodjen < NAJMANJE_GODINA && !kaze && <p role="alert" className="mali" style={{ color: 'var(--danger)' }}>{prevedi('Musculus is for people aged {0} and over.', NAJMANJE_GODINA)}</p>}
              <div className="red" style={{ alignItems: 'flex-end' }}>
                <label className="polje" style={{ flex: 1, minWidth: 0 }}><span>{prevedi('Bodyweight ({0}', o.jedinica)})</span><input id="o-kilaza" aria-invalid={krivo('kilaza')} autoComplete="off" inputMode="decimal" value={o.kilaza} onChange={(e) => postavi({ kilaza: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} placeholder={o.jedinica === 'lbs' ? '175' : '80'} /></label>
                <div className="segmenti" role="group" aria-label={prevedi('Unit for weights')} style={{ flex: 'none', width: 128 }}>
                  {(['kg', 'lbs'] as const).map((j) => <button key={j} type="button" aria-pressed={o.jedinica === j} onClick={() => postavi({ jedinica: j })}>{j}</button>)}
                </div>
              </div>
            </>
          )}

          {korak === 1 && (
            <>
              <Izbor vise vrijednost={o.ciljevi} onChange={(c) => postavi({ ciljevi: o.ciljevi.includes(c) ? o.ciljevi.filter((x) => x !== c) : [...o.ciljevi, c] })} opcije={[
                { v: 'snaga', naziv: prevedi('Strength') },
                { v: 'misici', naziv: prevedi('Muscle') },
                { v: 'mrsavljenje', naziv: prevedi('Weight loss') },
                { v: 'zdravlje', naziv: prevedi('Health and fitness') }
              ]} />
            </>
          )}

          {korak === 2 && (
            <>
              <Izbor vrijednost={o.splitId} onChange={(splitId) => postavi({ splitId })} opcije={[
                ...SPLITOVI.map((s) => ({ v: s.id, naziv: s.naziv, opis: s.opis, dana: s.dani.length })),
                { v: UVEZENO, naziv: prevedi('I already have my own plan'), opis: prevedi('Bring it in from notes, Excel or Sheets, Hevy or Strong, a PDF or a photo') }
              ]} />
            </>
          )}

          {korak === 3 && (
            <>
              <Izbor vrijednost={o.trajanje} onChange={(trajanje) => postavi({ trajanje })} opcije={[
                { v: 30, naziv: prevedi('30 minutes') },
                { v: 45, naziv: prevedi('45 minutes') },
                { v: 60, naziv: prevedi('60 minutes') },
                { v: 75, naziv: prevedi('75 minutes or more') }
              ]} />
            </>
          )}

          {korak === 4 && (
            <>
              <Izbor vise vrijednost={o.mjesta} onChange={(m) => postavi({ mjesta: o.mjesta.includes(m) ? o.mjesta.filter((x) => x !== m) : [...o.mjesta, m] })} opcije={[
                { v: 'teretana', naziv: prevedi('At the gym'), opis: prevedi('Barbells, machines, cables') },
                { v: 'doma', naziv: prevedi('At home with dumbbells'), opis: prevedi('Dumbbells, kettlebell, ab roller') },
                { v: 'bez', naziv: prevedi('No equipment'), opis: prevedi('Just bodyweight, at home or outside') }
              ]} />
              {mjesta.drugoMjesto && (
                <p className="sporedno">{prevedi('The plan is built for training {0}. On days you train {1}, pick that on the home screen and the exercises adjust.', NAZIV_MJESTA[mjesta.oprema], NAZIV_MJESTA[mjesta.drugoMjesto])}</p>
              )}
              {mozeTrupDoma && (
                <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <input type="checkbox" checked={o.trupDoma} onChange={(e) => postavi({ trupDoma: e.target.checked })} />
                  <span className="stup" style={{ gap: 4 }}>
                    <strong>{prevedi('I do abs and core at home')}</strong>
                    <span className="sporedno">{prevedi('Core becomes its own 10-minute workout at home.')}</span>
                  </span>
                </label>
              )}
            </>
          )}

          {korak === 5 && (
            <>
              <Izbor vrijednost={o.stazPrijeMjeseci} onChange={(m) => postavi({ stazPrijeMjeseci: m })} opcije={[
                { v: 0, naziv: prevedi('Just starting') },
                { v: 6, naziv: prevedi('About half a year') },
                { v: 12, naziv: prevedi('About a year') },
                { v: 24, naziv: prevedi('Two years') },
                { v: 36, naziv: prevedi('Three years or more') }
              ]} />
            </>
          )}

          {korak === 6 && (
            <>
              <Izbor vrijednost={o.ocjenjivanje} onChange={(ocjenjivanje) => postavi({ ocjenjivanje })} opcije={[
                { v: 'osjecaj', naziv: prevedi('By feel'), opis: prevedi('Easy, Just right or Hard. Good for starting out.') },
                { v: 'rir', naziv: prevedi('Reps in reserve (RIR)'), opis: prevedi('How many more reps you could have done.') },
                { v: 'rpe', naziv: prevedi('Effort from 1 to 10 (RPE)'), opis: prevedi('10 is all-out, 9 means one rep left, 8 two.') },
                { v: 'bez', naziv: prevedi('No rating'), opis: prevedi('Only the weight and the reps. You can turn it on in Settings.') }
              ]} />
            </>
          )}

          {korak === 7 && (
            <>
              <section className="upozorenje" aria-labelledby="upozorenje-naslov">
                <h2 id="upozorenje-naslov"><Ikona ime="upozorenje" velicina={24} debljina={2} />{prevedi('Before you start')}</h2>
                <p>{prevedi('Strong pain, a heart condition, another illness, a fresh injury or a pregnancy: ask your doctor first.')}</p>
                <p>{prevedi('The plan goes easy on sore joints. It can\'t work around an illness, and it isn\'t medical advice.')}</p>
                <label><input type="checkbox" checked={o.procitano} onChange={(e) => postavi({ procitano: e.target.checked })} /><span>{prevedi('I\'ve read this')}</span></label>
              </section>
              <div className="cipovi" role="group" aria-label={prevedi('What hurts')}>
                {PROBLEMI.map(([z, n]) => (
                  <button key={z} type="button" className="cip" aria-pressed={o.problemi.includes(z)}
                    onClick={() => postavi({ problemi: o.problemi.includes(z) ? o.problemi.filter((x) => x !== z) : [...o.problemi, z] })}>{n}</button>
                ))}
              </div>
            </>
          )}

          <div className="dno">
            {/* Over the button, where it is seen on a small phone too. */}
            {korak === 7 && <p role="status" className="boli-novo">{o.problemi.length > 0 && prevedi('Strong or new pain? See a doctor first.')}</p>}
            <p role="alert" className="fali">{kaze}</p>
            <button type="button" className="gumb glavni" disabled={sprema} aria-disabled={fali !== null || undefined}
              onClick={() => { if (fali !== null) { setProbao(korak); if (oSebi && korak === 0) document.getElementById(`o-${oSebi.polje}`)?.focus(); } else if (zadnji) void zavrsi(); else setKorak(korak + 1); }}>
              {zadnji ? (uvozi ? prevedi('Save my plan') : prevedi('Build my plan')) : prevedi('Next')}
            </button>
          </div>
        </main>
      )}
    </>
  );
}
