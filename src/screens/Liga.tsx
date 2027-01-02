import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { GrbLige } from '../components/LigaPrikaz';
import { PutIPravila, RangHero } from '../components/RangLige';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { Sheet } from '../components/Sheet';
import { Zakljucano } from '../components/Zakljucano';
import { useOtvoreno, useStanje } from '../kontekst';
import { mn } from '../lib/format';
import { TRENINGA_ZA_LIGU } from '../lib/otvoreno';
import { upisiPozivnicu, usePozivnica } from '../lib/pozivnica';
import { useRacun } from '../lib/racun';
import { prevedi } from '../lib/jezik';
import { prevediRedak } from '../lib/jezikJsx';

// Your place on the ladder works on this phone for everyone; the standings, friend leagues and DOTS ladder load only for someone signed in.
const LigaRacun = lazy(() => import('./LigaRacun'));

export function Liga() {
  const racun = useRacun();
  const { liga, treninga } = useOtvoreno();
  // A message about friends and the name in Settings open their own part of it (#prijatelji, #ime).
  const { hash } = useLocation();
  const [clan, setClan] = useState(false);
  const prijavljen = !!racun.email && !racun.prekinuto;
  if (!liga && !clan && !hash) return <LigaCekaTreninge treninga={treninga} prijavljen={prijavljen} onClan={() => setClan(true)} />;
  if (prijavljen) {
    return (
      <Suspense fallback={<main className="ekran"><h1>{prevedi('League')}</h1><span className="sporedno">{prevedi('Loading your league…')}</span></main>}>
        <LigaRacun />
      </Suspense>
    );
  }
  return <LigaBezRacuna prekinuto={racun.prekinuto} />;
}

/** Until the third workout: what waits here and how far it is, and a way in for someone a friend has invited. */
function LigaCekaTreninge({ treninga, prijavljen, onClan }: { treninga: number; prijavljen: boolean; onClan: () => void }) {
  const [upis, setUpis] = useState(false);
  // Joined a friend's league already, on another phone or before the app stood on the Home Screen: it's open here too.
  useEffect(() => {
    if (!prijavljen) return;
    let zivo = true;
    void import('../lib/liga').then((l) => l.mojeMaleLige()).then((l) => { if (zivo && l.length) onClan(); }, () => undefined);
    return () => { zivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prijavljen]);
  return (
    <main className="ekran">
      <h1>{prevedi('League')}</h1>
      <Zakljucano grb={<GrbLige liga={0} velicina={190} />} od={TRENINGA_ZA_LIGU} imam={treninga}
        naslov={treninga ? prevedi('{0} to the league', mn(TRENINGA_ZA_LIGU - treninga, prevedi('more workout'))) : prevedi('The league opens after {0} workouts', TRENINGA_ZA_LIGU)}
        tekst={prevedi('Eight leagues, from Mouse to Dragon. The more you train, the higher you climb. What you earn until then counts.')}>
        <button type="button" className="tekst-gumb" onClick={() => setUpis(true)} aria-haspopup="dialog">{prevedi('A friend invited you?')}</button>
      </Zakljucano>
      {upis && <UpisPozivnice onZatvori={() => setUpis(false)} />}
    </main>
  );
}

function UpisPozivnice({ onZatvori }: { onZatvori: () => void }) {
  const [tekst, setTekst] = useState('');
  const [greska, setGreska] = useState(false);
  const spremi = (e: FormEvent) => {
    e.preventDefault();
    setGreska(!upisiPozivnicu(tekst));
  };
  return (
    <Sheet naslov={prevedi('Join a friend\'s league')} onZatvori={onZatvori}>
      <form className="stup" style={{ gap: 16 }} onSubmit={spremi}>
        <label className="polje">
          <span>{prevedi('The link they sent you')}</span>
          <input value={tekst} onChange={(e) => { setTekst(e.target.value); setGreska(false); }} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder={prevedi('Paste it here')} />
        </label>
        {greska && <span role="alert" className="mali" style={{ color: 'var(--danger)' }}>{prevedi('That isn\'t a whole invite link. Copy it again from your friend\'s message.')}</span>}
        <button type="submit" className="gumb glavni" disabled={!tekst.trim()}>{prevedi('Open the league')}</button>
      </form>
    </Sheet>
  );
}

function LigaBezRacuna({ prekinuto }: { prekinuto: boolean }) {
  const { pr } = useStanje();
  const pozivnica = usePozivnica();
  return (
    <main className="ekran">
      <h1>{prevedi('League')}</h1>
      <p className="sporedno" style={{ marginTop: -8 }}>{prevediRedak('How much you train. How strong you are is your <0>rank</0>', (x) => <Link to="/napredak" className="u-recenici">{x}</Link>)}.</p>
      <RangHero r={pr.rangLige} />
      <PutIPravila liga={pr.rangLige.liga} />
      <section className="kartica" style={{ gap: 12 }}>
        <h2>{pozivnica ? prevedi('You\'re invited to a league') : prekinuto ? prevedi('Sign in again to stay in the standings') : prevedi('See where you stand among everyone')}</h2>
        <span className="sporedno" style={{ fontSize: '.875rem' }}>
          {pozivnica && prevedi('Sign in and you can join it right here. ')}
          {prevedi('Others see your name, rank and league. Never your weights, bodyweight, age or measurements.')}
        </span>
        <PrijavaGumb />
      </section>
    </main>
  );
}
