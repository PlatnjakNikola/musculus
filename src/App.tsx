import { useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tamna ? '#0B1220' : '#F4F6FA');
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
  const skrij = pathname.startsWith('/trening') || pathname.startsWith('/kraj') || pathname.startsWith('/plan');
  return skrij ? null : <TabBar />;
}

export function App() {
  const podaci = usePodaci();
  const p = podaci && podaci !== 'nema-profila' ? podaci : null;
  useTema(p?.profil.tema);
  const pregled = useMemo(() => (p ? izracunajPregled(p) : null), [p]);

  if (podaci === null) return <Ucitavanje />;
  if (podaci === 'nema-profila' || !p || !pregled) {
    return <div className="app"><PrvoPokretanje /></div>;
  }

  return (
    <StanjeKontekst.Provider value={{ p, pr: pregled }}>
      <BrowserRouter>
        <div className="app">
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <SaNavigacijom />
        </div>
      </BrowserRouter>
    </StanjeKontekst.Provider>
  );
}
