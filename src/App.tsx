import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { CitatDana } from './components/CitatDana';
import { NovaVerzija } from './components/NovaVerzija';
import { trebaOblak, ucitajOblak, useRacun } from './lib/racun';
import { pripremiZaLigu } from './lib/zaLigu';
import { trebaNoviApk, useApk } from './lib/apk';
import { najaviNaOdlasku, osvjeziPretplatu, pratiOdmor, useObavijesti } from './lib/obavijesti';
import { podsjetnici } from './lib/podsjetnici';
import { usredTreninga } from './lib/tijek';
import { danasKljuc } from './lib/vrijeme';
import { postaviJedinice } from './lib/jedinice';
import { naVrh } from './lib/naVrh';
import { naslovStranice, obrazacAdrese } from './lib/adrese';
import { pokreniStatistiku } from './lib/statistika';
import { dopustiVibraciju } from './lib/vibracija';
import { PotvrdaProzor } from './components/Potvrda';
import { PitanjeStatistike } from './components/PitanjeStatistike';
import { PrijavaProzor } from './components/PrijavaGumb';
import { TabBar } from './components/TabBar';
import { Ucitavanje } from './components/Ucitavanje';
import { Zastita } from './components/Zastita';
import { StanjeKontekst } from './kontekst';
import { prenesiPristanak } from './lib/pristanak';
import { NemaStranice } from './screens/NemaStranice';
import { Danas } from './screens/Danas';
import { Kraj } from './screens/Kraj';
import { Liga } from './screens/Liga';
import { Napredak } from './screens/Napredak';
import { PrvoPokretanje } from './screens/PrvoPokretanje';
import { Postavke, PostavkeDio } from './screens/Postavke';
import { Povijest, TreningDetalj } from './screens/Povijest';
import { Profil } from './screens/Profil';
import { Trening } from './screens/Trening';
import { Programi } from './screens/Programi';
import { UrediPlan } from './screens/UrediPlan';
import { VjezbaDetalj } from './screens/VjezbaDetalj';
import { izracunajPregled, praviTreninzi, usePodaci, type Podaci } from './stanje';
import type { Tema } from './types';

// Bringing in a plan is rare, so its reader loads only when it opens.
const UvozPlana = lazy(() => import('./screens/UvozPlana').then((m) => ({ default: m.UvozPlana })));
const MalaLiga = lazy(() => import('./screens/MalaLiga'));
const Vjezbe = lazy(() => import('./screens/Vjezbe').then((m) => ({ default: m.Vjezbe })));
const UrediTrening = lazy(() => import('./screens/UrediTrening').then((m) => ({ default: m.UrediTrening })));

function useTema(tema: Tema | undefined) {
  const [sustavTamna, setSustavTamna] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const f = () => setSustavTamna(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  const tamna = tema === 'tamna' || ((tema ?? 'auto') === 'auto' && sustavTamna);
  useEffect(() => {
    document.documentElement.dataset.theme = tamna ? 'tamna' : 'svijetla';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tamna ? '#0B0A09' : '#EFF0EE');
    // index.html reads it before the first paint next time.
    try {
      localStorage.setItem('tema-tamna', tamna ? '1' : '0');
    } catch {
      // Private mode: the system theme is used at start.
    }
  }, [tamna]);
}

/** Today, as a key. A phone can keep the app open overnight, so it looks again each time the app comes back to the front. */
function useDan(): string {
  const [dan, setDan] = useState(() => danasKljuc());
  useEffect(() => {
    const provjeri = () => { if (document.visibilityState === 'visible') setDan(danasKljuc()); };
    document.addEventListener('visibilitychange', provjeri);
    window.addEventListener('pageshow', provjeri);
    return () => {
      document.removeEventListener('visibilitychange', provjeri);
      window.removeEventListener('pageshow', provjeri);
    };
  }, []);
  return dan;
}

/** An error on one screen stays on that screen: the tab bar still works, and going elsewhere clears it. */
function ZasticeniEkrani({ children }: { children: ReactNode }) {
  return <Zastita mjesto={useLocation().pathname}>{children}</Zastita>;
}

function SaNavigacijom() {
  const { pathname, hash } = useLocation();
  // A new screen starts at the top, unless the link points at a section of it.
  useEffect(() => {
    if (!hash) naVrh();
  }, [pathname, hash]);
  const skrij = pathname.startsWith('/trening') || pathname.startsWith('/kraj') || pathname.startsWith('/plan') || pathname.startsWith('/uvoz')
    || /^\/povijest\/(novi|\d+\/uredi)/.test(pathname);
  return skrij ? null : <TabBar />;
}

/** The title of the tab and the line under it follow the screen, for the browser's history, bookmarks and screen readers. */
function Naslov({ vjezbe }: { vjezbe: Podaci['vjezbe'] }) {
  const { pathname } = useLocation();
  const { naslov, opis } = naslovStranice(pathname, vjezbe.get(/^\/vjezba\/([^/]+)/.exec(pathname)?.[1] ?? '')?.naziv);
  useEffect(() => {
    document.title = naslov;
    document.querySelector('meta[name="description"]')?.setAttribute('content', opis);
  }, [naslov, opis]);
  return null;
}

export function App() {
  const podaci = usePodaci();
  const p = podaci && podaci !== 'nema-profila' ? podaci : null;
  useTema(p?.profil.tema);
  // Before anything is worked out: texts with weights are written in the chosen unit.
  if (p) postaviJedinice(p.profil);
  // The account code loads only for someone signed in here, or coming back from Google's sign-in page.
  useEffect(() => {
    if (trebaOblak()) void ucitajOblak().then((m) => m.pokreni());
  }, []);
  // Agreed to before there was a profile (signing in on a new phone): written into it as soon as there is one.
  useEffect(() => { if (p) void prenesiPristanak(); }, [p]);
  const dan = useDan();
  // Worked out again on a new day too: the week, the streak, rest days and the league all depend on the date.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pregled = useMemo(() => (p ? izracunajPregled(p) : null), [p, dan]);
  // What the league may show besides the name, sent with each backup.
  useEffect(() => { if (p && pregled) pripremiZaLigu(p, pregled); }, [p, pregled]);
  // Reminders to train, worked out again whenever something changes; the server gets them only when they differ.
  const obavijesti = useObavijesti();
  const racun = useRacun();
  useEffect(() => { void osvjeziPretplatu(); pokreniStatistiku(); }, []);
  // A rest goes on behind every screen, not only the workout's.
  useEffect(() => { if (p) pratiOdmor(p.aktivni, p.profil.zvukOdmora !== false); }, [p]);
  // Before the first screen is drawn, so a key already knows what to be.
  dopustiVibraciju(p?.profil.vibracija !== false);
  useEffect(() => {
    document.addEventListener('visibilitychange', najaviNaOdlasku);
    return () => document.removeEventListener('visibilitychange', najaviNaOdlasku);
  }, []);
  useEffect(() => {
    if (!p || !pregled || !racun.email || !obavijesti.pretplata) return;
    let bilo = false;
    try { bilo = !!localStorage.getItem('musculus-podsjetnici'); } catch { /* nothing was sent */ }
    if (!obavijesti.trening && !bilo) return;
    const red = obavijesti.trening ? podsjetnici({ profil: p.profil, plan: p.plan, pravi: praviTreninzi(p), sljedeciDan: pregled.sljedeciDan, niz: pregled.niz }, obavijesti.sat, new Date()) : [];
    void import('./lib/podsjetniciServer').then((m) => m.objaviPodsjetnike(red)).catch(() => undefined);
  }, [p, pregled, racun.email, obavijesti]);
  useEffect(() => {
    if (!racun.email || !obavijesti.pretplata) return;
    // Turned off without a connection: the server hears it as soon as it can.
    let bilo = false;
    try { bilo = !!localStorage.getItem('musculus-javi-prijatelje'); } catch { /* nothing was sent */ }
    if (!obavijesti.prijatelji && !bilo) return;
    void import('./lib/podsjetniciServer').then((m) => m.javiPrijatelje(obavijesti.prijatelji)).catch(() => undefined);
  }, [racun.email, obavijesti]);
  // Today's quote, once a day: the first time the app opens that day, then not again until tomorrow. Decided once
  // a day when the data is in; never on the very first launch and never when the app opens straight into a workout.
  const citatOdluka = useRef<{ dan: string; pokazi: boolean } | null>(null);
  const [citatGotov, setCitatGotov] = useState<string | null>(null);
  if (citatOdluka.current?.dan !== dan && podaci) {
    let vidjen = false;
    try {
      vidjen = localStorage.getItem('citat-dana') === danasKljuc();
    } catch {
      // Storage blocked: show it, it's only a quote.
    }
    citatOdluka.current = { dan, pokazi: podaci !== 'nema-profila' && podaci.profil.citatDana !== false && !vidjen && location.pathname === '/' };
  }
  function zatvoriCitat() {
    // Marked as seen only once it is closed, so a reload while it is up (a new version arriving) shows it again.
    try {
      localStorage.setItem('citat-dana', danasKljuc());
    } catch {
      // Then it may come again later today; harmless.
    }
    setCitatGotov(dan);
  }

  // An old Android app is asked to update as soon as it opens, before the quote too. Decided once, like the quote, and
  // never during a workout: that one can wait for the next opening. The phone may say a moment later that it's old.
  const { star } = useApk();
  const apkOdluka = useRef<{ dan: string; star: boolean; pokazi: boolean } | null>(null);
  const [apkOdgoden, setApkOdgoden] = useState<string | null>(null);
  if ((apkOdluka.current?.dan !== dan || apkOdluka.current.star !== star) && podaci) {
    apkOdluka.current = { dan, star, pokazi: trebaNoviApk() && !usredTreninga(p?.aktivni) && !/^\/(trening|kraj)/.test(location.pathname) };
  }
  const noviApk = !!apkOdluka.current?.pokazi && apkOdgoden !== dan;

  // The sign-in sheet keeps its place while the screen under it changes (a restore swaps the welcome screen for the app).
  let sadrzaj;
  if (podaci === null) sadrzaj = <Ucitavanje />;
  else if (podaci === 'nema-profila' || !p || !pregled) sadrzaj = <div className="app">{obrazacAdrese(location.pathname) ? <PrvoPokretanje /> : <NemaStranice prvi />}</div>;
  else sadrzaj = (
    <StanjeKontekst.Provider value={{ p, pr: pregled }}>
      <BrowserRouter>
        <div className="app">
          {!noviApk && citatOdluka.current?.pokazi && citatGotov !== dan && <CitatDana onDalje={zatvoriCitat} />}
          <ZasticeniEkrani>
            <Routes>
              <Route path="/" element={<Danas key={dan} />} />
              <Route path="/trening" element={<Trening />} />
              <Route path="/kraj/:id" element={<Kraj />} />
              <Route path="/napredak" element={<Napredak />} />
              <Route path="/povijest" element={<Povijest />} />
              <Route path="/povijest/novi" element={<Suspense fallback={<Ucitavanje />}><UrediTrening /></Suspense>} />
              <Route path="/povijest/:id" element={<TreningDetalj />} />
              <Route path="/povijest/:id/uredi" element={<Suspense fallback={<Ucitavanje />}><UrediTrening /></Suspense>} />
              <Route path="/vjezbe" element={<Suspense fallback={<Ucitavanje />}><Vjezbe /></Suspense>} />
              <Route path="/vjezba/:id" element={<VjezbaDetalj />} />
              <Route path="/liga" element={<Liga />} />
              <Route path="/liga/:id" element={<Suspense fallback={<Ucitavanje />}><MalaLiga /></Suspense>} />
              <Route path="/profil" element={<Profil />} />
              <Route path="/postavke" element={<Postavke />} />
              <Route path="/postavke/:dio" element={<PostavkeDio />} />
              <Route path="/plan" element={<UrediPlan />} />
              <Route path="/programi" element={<Programi />} />
              <Route path="/uvoz" element={<Suspense fallback={<Ucitavanje />}><UvozPlana /></Suspense>} />
              <Route path="*" element={<NemaStranice />} />
            </Routes>
          </ZasticeniEkrani>
          <PitanjeStatistike />
          <SaNavigacijom />
          <Naslov vjezbe={p.vjezbe} />
        </div>
      </BrowserRouter>
    </StanjeKontekst.Provider>
  );
  return <>{sadrzaj}<PrijavaProzor /><PotvrdaProzor />{noviApk && <NovaVerzija onKasnije={() => setApkOdgoden(dan)} />}</>;
}
