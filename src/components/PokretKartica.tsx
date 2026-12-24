import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import type { Boje, Crtac, Platno, Pogled, Prikaz } from '../lib/pokret/prikaz';
import type { Misic } from '../types';

const NAZIV: Record<Pogled, string> = { bok: 'Side', prednji: 'Front', straznji: 'Back' };
const REDOSLIJED: Pogled[] = ['bok', 'prednji', 'straznji'];

const SVIJETLA: Omit<Boje, 'glavni' | 'pomocni'> = { pod: '#EEECE7', dalje: '#F4F2EE', misic: '#D9D5CD', glava: '#D9D5CD', kosa: '#A9A297', saka: '#C9C3B9', metal: '#8E877D', tamno: '#4A443D', sredina: '#6A635A', jastuk: '#CFC9BF', tlo: '#EFEDE8' };
const TAMNA: typeof SVIJETLA = { pod: '#2B2620', dalje: '#211D18', misic: '#453E35', glava: '#5A5145', kosa: '#8D8375', saka: '#6E6558', metal: '#A89E91', tamno: '#6E655A', sredina: '#8D8375', jastuk: '#3A342C', tlo: '#211C17' };

/** The theme's colours as the canvas needs them. */
function boje(el: Element): Boje {
  const s = getComputedStyle(el), v = (ime: string) => s.getPropertyValue(ime).trim();
  return { ...(s.colorScheme.includes('dark') ? TAMNA : SVIJETLA), glavni: v('--primary') || '#C2410C', pomocni: v('--primary-mid') || '#E79A73' };
}

/** Pixels per metre at most: a standing body fills the card, a lying one doesn't blow up. */
const NAJVECE = 212;
const RUB = 10;

interface Mjera { mj: number; visina: number }
/** One scale for all sides, so the body doesn't grow or shrink when it turns. */
function mjera(p: Prikaz, sirina: number): Mjera {
  const o = Object.values(p.pogledi) as Crtac[];
  const mj = Math.min(NAJVECE, ...o.map(({ okvir: k }) => (sirina - 2 * RUB) / (k.x1 - k.x0)), ...o.map(({ okvir: k }) => 400 / (k.y1 - Math.min(0, k.y0))));
  return { mj, visina: Math.ceil(Math.max(...o.map(({ okvir: k }) => (k.y1 - Math.min(0, k.y0)) * mj)) + 26) };
}

/** An exercise's movement, played over and over: the working muscles are lit on the body that does it. */
export function PokretKartica({ prikaz, glavni, pomocni, naziv, naslov, mapa, legenda }: {
  prikaz: Prikaz; glavni: Misic | null; pomocni: Misic[]; naziv: string; naslov: string;
  /** The still muscle map for a side the movement isn't drawn from. */
  mapa: (pogled: 'prednji' | 'straznji') => ReactElement;
  legenda: ReactElement;
}) {
  const [pogled, setPogled] = useState<Pogled>(prikaz.pocetni);
  const [radi, setRadi] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [sirina, setSirina] = useState(0);
  const okvir = useRef<HTMLDivElement>(null);
  const platno = useRef<HTMLCanvasElement>(null);
  // Where the repetition is: it goes on from the same place after a pause and when the side changes.
  const faza = useRef(0.5);
  const crtac = prikaz.pogledi[pogled];
  const m = useMemo(() => (sirina ? mjera(prikaz, sirina) : null), [prikaz, sirina]);

  useEffect(() => {
    const el = okvir.current;
    if (!el) return;
    const mjeri = () => setSirina(el.clientWidth);
    mjeri();
    const r = new ResizeObserver(mjeri);
    r.observe(el);
    return () => r.disconnect();
  }, []);

  useEffect(() => {
    const el = platno.current, c = el?.getContext('2d');
    if (!el || !c || !crtac || !m) return;
    const gustoca = Math.min(3, window.devicePixelRatio || 1);
    el.width = Math.round(sirina * gustoca);
    el.height = Math.round(m.visina * gustoca);
    const k = crtac.okvir, sred = (k.x0 + k.x1) / 2;
    const p: Platno = { c, mj: m.mj, ox: sirina / 2 - sred * m.mj, oy: m.visina - 14 + Math.min(0, k.y0) * m.mj };
    const pom = new Set<string>(pomocni);
    let b = boje(el);
    const nacrtaj = () => {
      c.setTransform(gustoca, 0, 0, gustoca, 0, 0);
      c.clearRect(0, 0, sirina, m.visina);
      if (crtac.tlo) {
        c.beginPath();
        c.ellipse(sirina / 2, m.visina - 13, Math.min(sirina / 2 - 4, Math.max(70, ((k.x1 - k.x0) / 2 + 0.06) * m.mj)), 5, 0, 0, 7);
        c.fillStyle = b.tlo;
        c.fill();
      }
      crtac.crtaj(p, faza.current, b, (d) => (d === glavni ? b.glavni : pom.has(d) ? b.pomocni : b.misic));
    };
    nacrtaj();
    if (!radi) return;
    let id = 0, proslo = 0, broj = 0, vidi = true;
    const korak = (t: number) => {
      // After a pause (another tab, scrolled away) it goes on from where it was, without a jump.
      if (proslo) faza.current = (faza.current + Math.min(50, t - proslo) / 1000 / prikaz.trajanje) % 1;
      proslo = t;
      if (++broj % 60 === 0) b = boje(el);
      nacrtaj();
      id = requestAnimationFrame(korak);
    };
    const kreni = () => {
      cancelAnimationFrame(id);
      proslo = 0;
      if (vidi && !document.hidden) id = requestAnimationFrame(korak);
    };
    const io = new IntersectionObserver(([e]) => { vidi = e.isIntersecting; kreni(); });
    io.observe(el);
    document.addEventListener('visibilitychange', kreni);
    kreni();
    return () => {
      cancelAnimationFrame(id);
      io.disconnect();
      document.removeEventListener('visibilitychange', kreni);
    };
  }, [crtac, m, sirina, radi, glavni, pomocni, prikaz]);

  const pogledi = REDOSLIJED.filter((q) => q !== 'bok' || prikaz.pogledi.bok);
  return (
    <section className="kartica" style={{ gap: 10 }}>
      <div className="red" style={{ justifyContent: 'space-between' }}>
        <span className="oznaka">{naslov}</span>
        <div className="segmenti" role="group" aria-label="Side of the body" style={{ flex: 'none', width: pogledi.length * 64 }}>
          {pogledi.map((q) => <button key={q} type="button" aria-label={`${NAZIV[q]} view`} aria-pressed={q === pogled} onClick={() => setPogled(q)}>{NAZIV[q]}</button>)}
        </div>
      </div>
      <div ref={okvir}>
        {crtac ? (
          <button type="button" className="pokret-figura" onClick={() => setRadi((r) => !r)} aria-label={`${radi ? 'Pause' : 'Play'} the movement: ${naziv}`}>
            <canvas ref={platno} style={{ width: '100%', height: m?.visina ?? 320 }} />
            {!radi && <span className="pokret-kreni" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg></span>}
          </button>
        ) : pogled !== 'bok' && mapa(pogled)}
      </div>
      {legenda}
    </section>
  );
}
