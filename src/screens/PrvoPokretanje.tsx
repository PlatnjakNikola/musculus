import { useLiveQuery } from 'dexie-react-hooks';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { dodajMjerenje, spremiProfilIPlan, uvezi, uveziPlan, vratiKopiju } from '../akcije';
import { Ikona } from '../components/Ikona';
import { Dobrodoslica } from '../components/Dobrodoslica';
import { glavnoIDrugo, PROBLEMI } from '../data/vjezbe';
import { db } from '../db';
import { procitajKopiju } from '../lib/kopija';
import { glavniCilj, SPLITOVI, trajanjePlana, UVEZENO } from '../lib/plan';
import { useNatrag, vrsteDatoteka } from '../lib/android';
import { naVrh } from '../lib/naVrh';
import { NAJMANJE_GODINA, prihvaceniUvjeti } from '../lib/pristanak';
import { mapaVjezbi } from '../stanje';
import type { Jedinica, Cilj, Oprema, Problem, Profil, Spol } from '../types';
import { uKg } from '../lib/jedinice';
import { odrezi } from '../lib/tekst';
import type { UvezenPlan } from './UvozPlana';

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
  ocjenjivanje: NonNullable<Profil['ocjenjivanje']> | null;
}

const KORACI = 8;

/** Big tappable cards: one answer, or several when `vise` is set. */
function Izbor<T extends string | number>({ opcije, vrijednost, onChange, vise }: { opcije: { v: T; naziv: string; opis?: string }[]; vrijednost: T | T[] | null; onChange: (v: T) => void; vise?: boolean }) {
  const odabrana = (v: T) => (Array.isArray(vrijednost) ? vrijednost.includes(v) : vrijednost === v);
  return (
    <div className="stup" role={vise ? 'group' : 'radiogroup'}>
      {opcije.map((o) => (
        <button key={String(o.v)} type="button" role={vise ? 'checkbox' : 'radio'} aria-checked={odabrana(o.v)} onClick={() => onChange(o.v)}
          className="kartica uska" style={{ textAlign: 'left', borderColor: odabrana(o.v) ? 'var(--primary)' : undefined, boxShadow: odabrana(o.v) ? '0 0 0 3px var(--primary-soft)' : undefined, gap: 2 }}>
          <span style={{ fontWeight: 600, fontSize: 16 }}>{o.naziv}</span>
          {o.opis && <span className="sporedno">{o.opis}</span>}
        </button>
      ))}
    </div>
  );
}

const NAZIV_MJESTA: Record<Oprema, string> = { teretana: 'at the gym', doma: 'at home', bez: 'without equipment' };

export function PrvoPokretanje() {
  const [korak, setKorak] = useState(-1);
  const [o, setO] = useState<Odgovori>({ ime: '', spol: null, godinaRodjenja: '', visina: '', kilaza: '', jedinica: 'kg', ciljevi: [], splitId: null, trajanje: null, mjesta: [], trupDoma: false, stazPrijeMjeseci: null, problemi: [], ocjenjivanje: null });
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
  const valjan: boolean[] = [
    !!o.spol && Number(o.godinaRodjenja) > godina - 100 && godina - Number(o.godinaRodjenja) >= NAJMANJE_GODINA && Number(o.visina) >= 120 && Number(o.visina) <= 230 && kilazaKg >= 30 && kilazaKg <= 250,
    o.ciljevi.length > 0, !!o.splitId, uvozi ? !!uvoz : !!o.trajanje, o.mjesta.length > 0, o.stazPrijeMjeseci !== null, !!o.ocjenjivanje, true
  ];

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
    // The app opens on the proposed plan, to accept or change it before the first workout.
    history.replaceState(null, '', '/plan?prvi=1');
    if (uvoz && uvozi) await uveziPlan(uvoz.plan, uvoz.nove, profil);
    else await spremiProfilIPlan(profil, o.splitId!);
  }

  const datotekaKopije = useRef<HTMLInputElement>(null);
  const [greskaKopije, setGreskaKopije] = useState<string | null>(null);

  if (korak === -1) {
    return (
      <>
        <Dobrodoslica onStart={() => setKorak(0)} onKopija={() => datotekaKopije.current?.click()} greska={greskaKopije} />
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
  const vrh = (natrag: () => void) => (
    <>
      <div className="red razmak">
        <button type="button" className="ikona-gumb" aria-label="Back" onClick={natrag}><Ikona ime="natrag" velicina={20} /></button>
        <span className="sporedno">{korak + 1} of {KORACI}</span>
      </div>
      <div className="traka" aria-hidden="true"><span style={{ width: `${((korak + 1) / KORACI) * 100}%` }} /></div>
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
          {vrh(() => setKorak(korak - 1))}

          {korak === 0 && (
            <>
              <h1>About you</h1>
              <p className="sporedno">Your bodyweight, sex and age set how much you need to lift for each rank.</p>
              <label className="polje"><span>Name (optional)</span><input value={o.ime} onChange={(e) => postavi({ ime: odrezi(e.target.value, 30) })} autoComplete="given-name" /></label>
              <div className="polje">
                <span>Sex</span>
                <div className="cipovi">
                  <button type="button" className="cip" aria-pressed={o.spol === 'm'} onClick={() => postavi({ spol: 'm' })}>Male</button>
                  <button type="button" className="cip" aria-pressed={o.spol === 'z'} onClick={() => postavi({ spol: 'z' })}>Female</button>
                </div>
              </div>
              <div className="mreza2">
                <label className="polje"><span>Year of birth</span><input autoComplete="off" inputMode="numeric" value={o.godinaRodjenja} onChange={(e) => postavi({ godinaRodjenja: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="1995" /></label>
                <label className="polje"><span>Height (cm)</span><input autoComplete="off" inputMode="numeric" value={o.visina} onChange={(e) => postavi({ visina: e.target.value.replace(/\D/g, '').slice(0, 3) })} placeholder="180" /></label>
              </div>
              {o.godinaRodjenja.length === 4 && godina - Number(o.godinaRodjenja) < NAJMANJE_GODINA && <p role="alert" className="mali" style={{ color: 'var(--danger)' }}>Musculus is for people aged {NAJMANJE_GODINA} and over.</p>}
              <div className="red" style={{ alignItems: 'flex-end' }}>
                <label className="polje" style={{ flex: 1, minWidth: 0 }}><span>Bodyweight ({o.jedinica})</span><input autoComplete="off" inputMode="decimal" value={o.kilaza} onChange={(e) => postavi({ kilaza: e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5) })} placeholder={o.jedinica === 'lbs' ? '175' : '80'} /></label>
                <div className="segmenti" role="group" aria-label="Unit for weights" style={{ flex: 'none', width: 128 }}>
                  {(['kg', 'lbs'] as const).map((j) => <button key={j} type="button" aria-pressed={o.jedinica === j} onClick={() => postavi({ jedinica: j })}>{j}</button>)}
                </div>
              </div>
            </>
          )}

          {korak === 1 && (
            <>
              <h1>What are your goals?</h1>
              <p className="sporedno">Pick one or more.</p>
              <Izbor vise vrijednost={o.ciljevi} onChange={(c) => postavi({ ciljevi: o.ciljevi.includes(c) ? o.ciljevi.filter((x) => x !== c) : [...o.ciljevi, c] })} opcije={[
                { v: 'snaga', naziv: 'Strength', opis: 'Lift as much as you can, ranks climb fastest' },
                { v: 'misici', naziv: 'Muscle', opis: 'Bigger, firmer muscles and a better shape' },
                { v: 'mrsavljenje', naziv: 'Weight loss', opis: 'Lose kilos and get fitter' },
                { v: 'zdravlje', naziv: 'Health and fitness', opis: 'A stronger body without pain, and better posture' }
              ]} />
            </>
          )}

          {korak === 2 && (
            <>
              <h1>How do you want to train?</h1>
              <p className="sporedno">Realistic, not ideal. 3 days every week beats 5 days and then nothing. On the next screen you see every day and can change it.</p>
              <Izbor vrijednost={o.splitId} onChange={(splitId) => postavi({ splitId })} opcije={[
                ...SPLITOVI.map((s) => ({ v: s.id, naziv: s.naziv, opis: s.opis })),
                { v: UVEZENO, naziv: 'I already have my own plan', opis: 'Bring it in from notes, Excel or Sheets, Hevy or Strong, a PDF or a photo' }
              ]} />
            </>
          )}

          {korak === 3 && (
            <>
              <h1>How long is a workout?</h1>
              <Izbor vrijednost={o.trajanje} onChange={(trajanje) => postavi({ trajanje })} opcije={[
                { v: 30, naziv: '30 minutes' },
                { v: 45, naziv: '45 minutes' },
                { v: 60, naziv: '60 minutes' },
                { v: 75, naziv: '75 minutes or more' }
              ]} />
            </>
          )}

          {korak === 4 && (
            <>
              <h1>Where do you train?</h1>
              <p className="sporedno">Pick every place you train. Gym and home together works too.</p>
              <Izbor vise vrijednost={o.mjesta} onChange={(m) => postavi({ mjesta: o.mjesta.includes(m) ? o.mjesta.filter((x) => x !== m) : [...o.mjesta, m] })} opcije={[
                { v: 'teretana', naziv: 'At the gym', opis: 'Barbells, machines, cables' },
                { v: 'doma', naziv: 'At home with dumbbells', opis: 'Dumbbells, kettlebell, ab roller' },
                { v: 'bez', naziv: 'No equipment', opis: 'Just bodyweight, at home or outside' }
              ]} />
              {mjesta.drugoMjesto && (
                <p className="sporedno">The plan is built for training {NAZIV_MJESTA[mjesta.oprema]}. On days you train {NAZIV_MJESTA[mjesta.drugoMjesto]}, pick that on the home screen and the exercises adjust.</p>
              )}
              {mozeTrupDoma && (
                <label className="kartica uska red" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <input type="checkbox" checked={o.trupDoma} onChange={(e) => postavi({ trupDoma: e.target.checked })} style={{ width: 22, height: 22, flex: 'none' }} />
                  <span className="stup" style={{ gap: 2 }}>
                    <strong>I do abs and core at home</strong>
                    <span className="sporedno">Everything else happens at the gym, and core is its own short workout at home, about 10 minutes.</span>
                  </span>
                </label>
              )}
            </>
          )}

          {korak === 5 && (
            <>
              <h1>How long have you been training?</h1>
              <p className="sporedno">The yearly trophy compares you with people who have trained as long as you.</p>
              <Izbor vrijednost={o.stazPrijeMjeseci} onChange={(m) => postavi({ stazPrijeMjeseci: m })} opcije={[
                { v: 0, naziv: 'Just starting' },
                { v: 6, naziv: 'About half a year' },
                { v: 12, naziv: 'About a year' },
                { v: 24, naziv: 'Two years' },
                { v: 36, naziv: 'Three years or more' }
              ]} />
            </>
          )}

          {korak === 6 && (
            <>
              <h1>How do you want to rate your sets?</h1>
              <p className="sporedno">With every set you note how hard it was, next to the weight and reps. That's how the app knows when to add weight. You can change this later in Settings.</p>
              <Izbor vrijednost={o.ocjenjivanje} onChange={(ocjenjivanje) => postavi({ ocjenjivanje })} opcije={[
                { v: 'osjecaj', naziv: 'By feel', opis: 'Easy, Just right or Hard. The simplest way, good for starting out.' },
                { v: 'rir', naziv: 'Reps in reserve (RIR)', opis: 'How many more reps you could have done: 0, 1, 2, 3 or 4+.' },
                { v: 'rpe', naziv: 'Effort from 1 to 10 (RPE)', opis: '10 is all-out, 9 means one rep left, 8 two. Working sets land between 6 and 10, so you pick from those.' }
              ]} />
            </>
          )}

          {korak === 7 && (
            <>
              <h1>Anything bothering you?</h1>
              <p className="sporedno">{uvozi ? 'Exercises in your plan that are hard on that spot get a short tip on how to do them, and you can swap them.' : 'The plan avoids exercises that are hard on that spot. For those with a lighter load you get a short tip on how to do them.'} During a workout there's always a "Something hurts?" button.</p>
              <div className="cipovi">
                {PROBLEMI.map(([z, n]) => (
                  <button key={z} type="button" className="cip" aria-pressed={o.problemi.includes(z)}
                    onClick={() => postavi({ problemi: o.problemi.includes(z) ? o.problemi.filter((x) => x !== z) : [...o.problemi, z] })}>{n}</button>
                ))}
              </div>
              <p className="sporedno">If you pick nothing, the plan has no limits. If the pain is stronger, see a doctor or physiotherapist.</p>
              <p className="sporedno">With a heart condition, another illness, a fresh injury or a pregnancy, ask your doctor before you start.</p>
            </>
          )}

          <div className="dno">
            <button type="button" className="gumb glavni" disabled={!valjan[korak] || sprema}
              onClick={() => (zadnji ? zavrsi() : setKorak(korak + 1))}>
              {zadnji ? (uvozi ? 'Save my plan' : 'Build my plan') : 'Next'}
            </button>
          </div>
        </main>
      )}
    </>
  );
}
