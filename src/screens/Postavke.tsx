import { lazy, Suspense, type ComponentType } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AplikacijaPostavke } from '../components/AplikacijaPostavke';
import { Ikona, type ImeIkone } from '../components/Ikona';
import { Natrag } from '../components/Natrag';
import { ObavijestiPostavke } from '../components/ObavijestiPostavke';
import { PrijavaGumb } from '../components/PrijavaGumb';
import { useStanje } from '../kontekst';
import { ANDROID } from '../lib/android';
import { useApk } from '../lib/apk';
import { mn } from '../lib/format';
import { useObavijesti } from '../lib/obavijesti';
import { useRacun } from '../lib/racun';
import { formatDatum } from '../lib/vrijeme';
import { PostavkeBrisanja, PostavkeIzgleda, PostavkeKopije, PostavkeOsobe, PostavkePrivatnosti, PostavkeUvoza, TEME } from './postavke/Podaci';
import { CILJEVI, PostavkePlana, PostavkeUpisa, PostavkeVjezbi, PostavkeZagrijavanja } from './postavke/Trening';

// The account part brings Supabase and Google's button, so it loads for someone signed in or about to sign in.
const RacunPostavke = lazy(() => import('../components/RacunPostavke').then((m) => ({ default: m.RacunPostavke })));

function PostavkeRacuna() {
  const racun = useRacun();
  return (
    <section className="kartica" id="racun">
      {racun.email ? (
        <Suspense fallback={<span className="sporedno mali">Loading…</span>}><RacunPostavke /></Suspense>
      ) : (
        <>
          <span className="sporedno">Optional. Sign in to keep a copy of your workouts in the cloud and get them back on any phone. Your weights, bodyweight and measurements are never shown to anyone.</span>
          <PrijavaGumb />
        </>
      )}
    </section>
  );
}

const DIJELOVI: Record<string, [naslov: string, sadrzaj: ComponentType]> = {
  racun: ['Account', PostavkeRacuna],
  plan: ['Goal, places and joints', PostavkePlana],
  vjezbe: ['Exercises', PostavkeVjezbi],
  upis: ['Units, bars and effort', PostavkeUpisa],
  zagrijavanje: ['Warm-up', PostavkeZagrijavanja],
  obavijesti: ['Notifications', ObavijestiPostavke],
  izgled: ['Look and sound', PostavkeIzgleda],
  profil: ['About you', PostavkeOsobe],
  aplikacija: ['Android app', AplikacijaPostavke],
  kopija: ['Backup file', PostavkeKopije],
  uvoz: ['Import and export', PostavkeUvoza],
  privatnost: ['Privacy and health', PostavkePrivatnosti],
  brisanje: ['Delete all data', PostavkeBrisanja]
};

/** One part of the settings on its own screen. */
export function PostavkeDio() {
  const { dio = '' } = useParams();
  const navigate = useNavigate();
  const d = DIJELOVI[dio];
  if (!d) return <Navigate to="/postavke" replace />;
  const [naslov, Sadrzaj] = d;
  return (
    <main className="ekran">
      {/* Opened from a link elsewhere there may be nothing behind it: then back is the list. */}
      <div className="red"><Natrag onKlik={() => ((window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate('/postavke', { replace: true }))} /><h1 style={{ fontSize: 24 }}>{naslov}</h1></div>
      <Sadrzaj />
    </main>
  );
}

function Redak({ put, ikona, naziv, sada, opasno }: { put: string; ikona: ImeIkone; naziv: string; sada?: string; opasno?: boolean }) {
  return (
    <li>
      <Link to={put} className="popis-red postavka" style={opasno ? { color: 'var(--danger)' } : undefined}>
        <span className="postavka-ikona"><Ikona ime={ikona} velicina={19} /></span>
        <span className="postavka-naziv">{naziv}</span>
        {sada && <span className="sporedno postavka-sada">{sada}</span>}
        <Ikona ime="strelica" velicina={16} />
      </Link>
    </li>
  );
}

/** Links from before each part had its own screen (/postavke#racun). */
const STARO: Record<string, string> = { oprema: 'plan', podaci: 'kopija' };

/** The list of settings, each with what it's set to now. */
export function Postavke() {
  const { p } = useStanje();
  const { hash } = useLocation();
  const racun = useRacun();
  const obavijesti = useObavijesti();
  const apk = useApk();
  const staro = hash.slice(1);
  if (staro && (STARO[staro] ?? DIJELOVI[staro])) return <Navigate to={`/postavke/${STARO[staro] ?? staro}`} replace />;
  const prof = p.profil;
  const ciljevi = (prof.ciljevi ?? [prof.cilj]).map((c) => CILJEVI.find(([x]) => x === c)?.[1]).join(', ');
  const vjezbe = [p.vlastite.length && `${p.vlastite.length} own`, prof.iskljuceneVjezbe.length && `${prof.iskljuceneVjezbe.length} excluded`].filter(Boolean).join(', ');
  const napor = { osjecaj: 'feel', rir: 'RIR', rpe: 'RPE' }[prof.ocjenjivanje ?? 'osjecaj'];
  const javlja = [obavijesti.odmor && 'Rest', obavijesti.trening && racun.email && 'Workouts', obavijesti.prijatelji && racun.email && 'Friends'].filter(Boolean).join(', ');

  return (
    <main className="ekran">
      <div className="red"><Natrag /><h1 style={{ fontSize: 24 }}>Settings</h1></div>

      <Link to="/postavke/racun" className="kartica uska racun-kartica">
        <span className="postavka-ikona"><Ikona ime={racun.email ? 'stit' : 'profil'} velicina={20} /></span>
        <span className="stup" style={{ gap: 2, flex: 1, minWidth: 0 }}>
          <strong>{racun.email ? 'Account' : 'Sign in to back up'}</strong>
          <span className="sporedno racun-email">{racun.email ?? 'Only on this phone for now'}</span>
        </span>
        <Ikona ime="strelica" velicina={18} />
      </Link>

      <section className="stup">
        <h2 className="oznaka">Training</h2>
        <ul className="popis kartica postavke-popis">
          <Redak put="/plan" ikona="kalendar" naziv="Plan" sada={p.plan?.splitNaziv} />
          <Redak put="/postavke/plan" ikona="zastava" naziv="Goal, places and joints" sada={ciljevi} />
          <Redak put="/postavke/upis" ikona="sipka" naziv="Units, bars and effort" sada={`${prof.jedinica ?? 'kg'}, ${napor}`} />
          <Redak put="/postavke/zagrijavanje" ikona="termometar" naziv="Warm-up" sada={prof.zagSerije === false ? 'No sets' : '3 sets'} />
          <Redak put="/postavke/vjezbe" ikona="napredak" naziv="Exercises" sada={vjezbe || undefined} />
        </ul>
      </section>

      <section className="stup">
        <h2 className="oznaka">App</h2>
        <ul className="popis kartica postavke-popis">
          <Redak put="/postavke/obavijesti" ikona="zvono" naziv="Notifications" sada={javlja || 'Off'} />
          <Redak put="/postavke/izgled" ikona="postavke" naziv="Look and sound" sada={TEME.find(([t]) => t === prof.tema)?.[1]} />
          <Redak put="/postavke/profil" ikona="profil" naziv="About you" sada={prof.ime || `${prof.visina} cm`} />
          {ANDROID && <Redak put="/postavke/aplikacija" ikona="uvoz" naziv="Android app" sada={apk.star ? `${apk.verzija ?? 'Older'}, update` : apk.verzija ?? 'Get it'} />}
        </ul>
      </section>

      <section className="stup">
        <h2 className="oznaka">Your data</h2>
        <ul className="popis kartica postavke-popis">
          <Redak put="/postavke/kopija" ikona="podijeli" naziv="Backup file" sada={prof.zadnjaKopija ? formatDatum(new Date(prof.zadnjaKopija)) : 'None yet'} />
          <Redak put="/postavke/uvoz" ikona="uvoz" naziv="Import and export" sada={mn(p.treninzi.length, 'workout')} />
          <Redak put="/postavke/privatnost" ikona="stit" naziv="Privacy and health" />
          <Redak put="/postavke/brisanje" ikona="kanta" naziv="Delete all data" opasno />
        </ul>
      </section>
      <p className="sporedno mali" style={{ textAlign: 'center' }}>Musculus · Latin for muscle, literally "little mouse"</p>
    </main>
  );
}
