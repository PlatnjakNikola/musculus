import { lazy, Suspense, useState, type ComponentType } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AplikacijaPostavke } from '../components/AplikacijaPostavke';
import { Ikona, type ImeIkone } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { ObavijestiPostavke } from '../components/ObavijestiPostavke';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { Sheet } from '../components/Sheet';
import { useStanje } from '../kontekst';
import { ANDROID } from '../lib/android';
import { useApk } from '../lib/apk';
import { kratkiNaziv } from '../lib/baza';
import { mn } from '../lib/format';
import { podrskaVidljiva } from '../lib/podrska';
import { useObavijesti } from '../lib/obavijesti';
import { useRacun } from '../lib/racun';
import { formatDatum } from '../lib/vrijeme';
import { PostavkeBrisanja, PostavkeIzgleda, PostavkeJezika, PostavkeKopije, PostavkeOsobe, PostavkePrivatnosti, PostavkeUvoza, TEME } from './postavke/Podaci';
import { PostavkePodrske } from './postavke/Podrska';
import { CILJEVI, PostavkePlana, PostavkeUpisa, PostavkeVjezbi, PostavkeZagrijavanja } from './postavke/Trening';
import { jezik, JEZICI, prevedi } from '../lib/jezik';

// The account part brings Supabase and Google's button, so it loads for someone signed in or about to sign in.
const RacunPostavke = lazy(() => import('../components/RacunPostavke').then((m) => ({ default: m.RacunPostavke })));

function PostavkeRacuna() {
  const racun = useRacun();
  const [obrisan, setObrisan] = useState(false);
  return (
    <div className="stup" id="racun" style={{ gap: 12 }}>
      {obrisan && !racun.email && <span role="status">{prevedi('Your account and the copy in the cloud are deleted. Your workouts are still on this phone.')}</span>}
      {racun.email ? (
        <Suspense fallback={<span className="sporedno mali">{prevedi('Loading…')}</span>}><RacunPostavke onObrisan={() => setObrisan(true)} /></Suspense>
      ) : (
        <>
          <span className="sporedno">{prevedi('Optional. Keeps a copy of your workouts in the cloud. Your weights, bodyweight and measurements are never shown to anyone.')}</span>
          <PrijavaGumb />
        </>
      )}
    </div>
  );
}

/** Too little for a screen of their own: these open as a window over the list, also from a link elsewhere. */
type Prozor = 'racun' | 'obavijesti' | 'jezik' | 'podrska' | 'brisanje';
const PROZORI: Record<Prozor, [naslov: string, sadrzaj: ComponentType]> = {
  racun: [prevedi('Account'), PostavkeRacuna],
  obavijesti: [prevedi('Notifications'), ObavijestiPostavke],
  jezik: [prevedi('Language'), PostavkeJezika],
  podrska: [prevedi('Support Musculus'), PostavkePodrske],
  brisanje: [prevedi('Delete all data'), PostavkeBrisanja]
};

const DIJELOVI: Record<string, [naslov: string, sadrzaj: ComponentType]> = {
  plan: [prevedi('Goal, places and joints'), PostavkePlana],
  vjezbe: [prevedi('My exercises'), PostavkeVjezbi],
  upis: [prevedi('Units and effort'), PostavkeUpisa],
  zagrijavanje: [prevedi('Warm-up'), PostavkeZagrijavanja],
  izgled: [prevedi('Look and sound'), PostavkeIzgleda],
  profil: [prevedi('About you'), PostavkeOsobe],
  aplikacija: [prevedi('Android app'), AplikacijaPostavke],
  kopija: [prevedi('Backup file'), PostavkeKopije],
  uvoz: [prevedi('Import and export'), PostavkeUvoza],
  privatnost: [prevedi('Privacy and terms'), PostavkePrivatnosti]
};

/** One part of the settings on its own screen. */
export function PostavkeDio() {
  const { dio = '' } = useParams();
  const navigate = useNavigate();
  if (dio in PROZORI) return <Postavke key={dio} izvana={dio as Prozor} />;
  const d = DIJELOVI[dio];
  if (!d) return <Navigate to="/postavke" replace />;
  const [naslov, Sadrzaj] = d;
  return (
    <main className="ekran">
      {/* Opened from a link elsewhere there may be nothing behind it: then back is the list. */}
      <div className="red zaglavlje"><Natrag onKlik={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/postavke', { replace: true }))} /><h1>{naslov}</h1></div>
      <Sadrzaj />
    </main>
  );
}

/** A row of the list: to a screen of its own, or a window over the list. */
function Redak({ put, onOtvori, ikona, naziv, sada }: { put?: string; onOtvori?: () => void; ikona: ImeIkone; naziv: string; sada?: string }) {
  const sadrzaj = (
    <>
      <span className="postavka-ikona"><Ikona ime={ikona} velicina={19} /></span>
      <span className="postavka-naziv">{naziv}</span>
      {sada && <span className="sporedno postavka-sada">{sada}</span>}
      <Ikona ime="strelica" velicina={16} />
    </>
  );
  return <li>{put ? <Link to={put} className="popis-red postavka">{sadrzaj}</Link> : <button type="button" className="popis-red postavka" onClick={onOtvori}>{sadrzaj}</button>}</li>;
}

/** Links from before each part had its own screen (/postavke#racun). */
const STARO: Record<string, string> = { oprema: 'plan', podaci: 'kopija' };

/** The list of settings, each with what it's set to now. The plan opens from Today, the list of all exercises from Profile. */
export function Postavke({ izvana }: { izvana?: Prozor }) {
  const navigate = useNavigate();
  const [prozor, setProzor] = useState<Prozor | null>(izvana ?? null);
  // Opened by a link from another screen: closing goes back there, or to the bare list when there is nothing behind.
  const zatvori = () => (izvana ? ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/postavke', { replace: true })) : setProzor(null));
  const { p } = useStanje();
  const { hash } = useLocation();
  const racun = useRacun();
  const obavijesti = useObavijesti();
  const apk = useApk();
  const staro = hash.slice(1);
  if (staro && (STARO[staro] ?? DIJELOVI[staro] ?? (staro in PROZORI))) return <Navigate to={`/postavke/${STARO[staro] ?? staro}`} replace />;
  const prof = p.profil;
  const ciljevi = (prof.ciljevi ?? [prof.cilj]).map((c) => CILJEVI.find(([x]) => x === c)?.[1]).join(', ');
  const vjezbe = [p.vlastite.length && prevedi('{0} own', p.vlastite.length), prof.iskljuceneVjezbe.length && prevedi('{0} excluded', prof.iskljuceneVjezbe.length)].filter(Boolean).join(', ');
  const napor = { osjecaj: prevedi('feel'), rir: 'RIR', rpe: 'RPE', bez: prevedi('no rating') }[prof.ocjenjivanje ?? 'osjecaj'];
  const javlja = [obavijesti.odmor && prevedi('Rest#timer'), obavijesti.trening && racun.email && prevedi('Workouts'), obavijesti.prijatelji && racun.email && prevedi('Friends')].filter(Boolean).join(', ');

  return (
    <main className="ekran">
      <div className="red zaglavlje"><Natrag /><h1>{prevedi('Settings')}</h1></div>

      <button type="button" className="kartica uska racun-kartica" onClick={() => setProzor('racun')}>
        <span className="postavka-ikona"><Ikona ime="oblak" velicina={22} /></span>
        <span className="stup" style={{ gap: 4, flex: 1, minWidth: 0 }}>
          <strong>{racun.email ? prevedi('Account') : prevedi('Sign in to back up')}</strong>
          <span className="sporedno racun-email">{racun.email ?? prevedi('Only on this phone')}</span>
        </span>
        <Ikona ime="strelica" velicina={18} />
      </button>

      <section className="stup">
        <h2>{prevedi('Training')}</h2>
        <ul className="popis kartica postavke-popis">
          <Redak put="/programi" ikona="popis" naziv={prevedi('Plan')} sada={p.plan && kratkiNaziv(p.plan.splitNaziv)} />
          <Redak put="/postavke/plan" ikona="zastava" naziv={prevedi('Goal, places and joints')} sada={ciljevi} />
          <Redak put="/postavke/upis" ikona="metar" naziv={prevedi('Units and effort')} sada={`${prof.jedinica ?? 'kg'}, ${napor}`} />
          <Redak put="/postavke/zagrijavanje" ikona="termometar" naziv={prevedi('Warm-up')} sada={prof.zagSerije === false ? prevedi('No sets') : prevedi('3 sets')} />
          <Redak put="/postavke/vjezbe" ikona="oznaka" naziv={prevedi('My exercises')} sada={vjezbe || undefined} />
        </ul>
      </section>

      <section className="stup">
        <h2>{prevedi('App')}</h2>
        <ul className="popis kartica postavke-popis">
          <Redak onOtvori={() => setProzor('obavijesti')} ikona="zvono" naziv={prevedi('Notifications')} sada={javlja || prevedi('Off')} />
          <Redak put="/postavke/izgled" ikona="izgled" naziv={prevedi('Look and sound')} sada={TEME.find(([t]) => t === prof.tema)?.[1]} />
          <Redak onOtvori={() => setProzor('jezik')} ikona="globus" naziv={prevedi('Language')} sada={JEZICI.find(([j]) => j === jezik)?.[1]} />
          <Redak put="/postavke/profil" ikona="osobna" naziv={prevedi('About you')} sada={prof.ime || `${prof.visina} cm`} />
          {ANDROID && <Redak put="/postavke/aplikacija" ikona="mobitel" naziv={prevedi('Android app')} sada={apk.star ? prevedi('{0}, update', apk.verzija ?? prevedi('Older')) : apk.verzija ?? prevedi('Get it')} />}
          {podrskaVidljiva(racun.email) && <Redak onOtvori={() => setProzor('podrska')} ikona="srce" naziv={prevedi('Support Musculus')} />}
        </ul>
      </section>

      <section className="stup">
        <h2>{prevedi('Your data')}</h2>
        <ul className="popis kartica postavke-popis">
          <Redak put="/postavke/kopija" ikona="spremnik" naziv={prevedi('Backup file')} sada={prof.zadnjaKopija ? formatDatum(new Date(prof.zadnjaKopija)) : prevedi('None yet')} />
          <Redak put="/postavke/uvoz" ikona="uvoz" naziv={prevedi('Import and export')} sada={mn(p.treninzi.length, 'workout')} />
          <Redak put="/postavke/privatnost" ikona="lokot" naziv={prevedi('Privacy and terms')} />
          <li>
            <button type="button" className="popis-red postavka" style={{ color: 'var(--danger)' }} onClick={() => setProzor('brisanje')}>
              <span className="postavka-ikona"><Ikona ime="kanta" velicina={19} /></span>
              <span className="postavka-naziv">{prevedi('Delete all data')}</span>
              <Ikona ime="strelica" velicina={16} />
            </button>
          </li>
        </ul>
      </section>
      {prozor && (() => {
        const [naslov, Sadrzaj] = PROZORI[prozor];
        return <Sheet naslov={naslov} onZatvori={zatvori}><Sadrzaj /></Sheet>;
      })()}
    </main>
  );
}
