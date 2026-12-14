import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CitatDana } from './components/CitatDana';
import { danasKljuc } from './lib/vrijeme';
import { TabBar } from './components/TabBar';
import { Ucitavanje } from './components/Ucitavanje';
import { StanjeKontekst } from './kontekst';
import { Danas } from './screens/Danas';
import { Kraj } from './screens/Kraj';
import { Liga } from './screens/Liga';
import { Napredak } from './screens/Napredak';
import { PrvoPokretanje } from './screens/PrvoPokretanje';
import { Postavke } from './screens/Postavke';
import { Povijest, TreningDetalj } from './screens/Povijest';
import { Profil } from './screens/Profil';
import { Trening } from './screens/Trening';
import { Programi } from './screens/Programi';
import { UrediPlan } from './screens/UrediPlan';
import { VjezbaDetalj } from './screens/VjezbaDetalj';
import { izracunajPregled, usePodaci } from './stanje';
import type { Tema } from './types';

// Bringing in a plan is rare, so its reader loads only when it opens.
const UvozPlana = lazy(() => import('./screens/UvozPlana').then((m) => ({ default: m.UvozPlana })));
// A hidden page to try Google sign-in on real phones; its client loads only there.
const PrijavaTest = lazy(() => import('./screens/PrijavaTest').then((m) => ({ default: m.PrijavaTest })));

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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tamna ? '#0B0A09' : '#F2EDE3');
    // index.html reads it before the first paint next time.
    try {
      localStorage.setItem('tema-tamna', tamna ? '1' : '0');
    } catch {
      // Private mode: the system theme is used at start.
    }
  }, [tamna]);
}

function SaNavigacijom() {
  const { pathname, hash } = useLocation();
  // A new screen starts at the top, unless the link points at a section of it.
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  const skrij = pathname.startsWith('/trening') || pathname.startsWith('/kraj') || pathname.startsWith('/plan') || pathname.startsWith('/uvoz');
  return skrij ? null : <TabBar />;
}

export function App() {
  const podaci = usePodaci();
  const p = podaci && podaci !== 'nema-profila' ? podaci : null;
  useTema(p?.profil.tema);
  const pregled = useMemo(() => (p ? izracunajPregled(p) : null), [p]);
  // Today's quote, once a day: the first time the app opens that day, then not again until tomorrow. Decided once
  // when the data is in; never on the very first launch and never when the app opens straight into a workout.
  const citatOdluka = useRef<boolean | null>(null);
  const [citatGotov, setCitatGotov] = useState(false);
  if (citatOdluka.current === null && podaci) {
    let vidjen = false;
    try {
      vidjen = localStorage.getItem('citat-dana') === danasKljuc();
    } catch {
      // Storage blocked: show it, it's only a quote.
    }
    citatOdluka.current = podaci !== 'nema-profila' && podaci.profil.citatDana !== false && !vidjen && !/^\/(trening|kraj)/.test(location.pathname);
  }
  function zatvoriCitat() {
    // Marked as seen only once it is closed, so a reload while it is up (a new version arriving) shows it again.
    try {
      localStorage.setItem('citat-dana', danasKljuc());
    } catch {
      // Then it may come again later today; harmless.
    }
    setCitatGotov(true);
  }

  if (podaci === null) return <Ucitavanje />;
  if (podaci === 'nema-profila' || !p || !pregled) {
    // The sign-in test also opens on a phone that never went through the first questions (Safari next to the app).
    if (location.pathname === '/prijava-test') return <div className="app"><Suspense fallback={null}><PrijavaTest /></Suspense></div>;
    return <div className="app"><PrvoPokretanje /></div>;
  }

  return (
    <StanjeKontekst.Provider value={{ p, pr: pregled }}>
      <BrowserRouter>
        <div className="app">
          {citatOdluka.current && !citatGotov && <CitatDana onDalje={zatvoriCitat} />}
          <Routes>
            <Route path="/" element={<Danas />} />
            <Route path="/trening" element={<Trening />} />
            <Route path="/kraj/:id" element={<Kraj />} />
            <Route path="/napredak" element={<Napredak />} />
            <Route path="/povijest" element={<Povijest />} />
            <Route path="/povijest/:id" element={<TreningDetalj />} />
            <Route path="/vjezba/:id" element={<VjezbaDetalj />} />
            <Route path="/liga" element={<Liga />} />
            <Route path="/profil" element={<Profil />} />
            <Route path="/postavke" element={<Postavke />} />
            <Route path="/plan" element={<UrediPlan />} />
            <Route path="/programi" element={<Programi />} />
            <Route path="/uvoz" element={<Suspense fallback={null}><UvozPlana /></Suspense>} />
            <Route path="/prijava-test" element={<Suspense fallback={null}><PrijavaTest /></Suspense>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <SaNavigacijom />
        </div>
      </BrowserRouter>
    </StanjeKontekst.Provider>
  );
}
