import { useEffect, useRef, useState, type ReactElement } from 'react';
import { boje } from '../lib/pokret/boje';
import { kontekst2d } from '../lib/platno';
import type { Pogled, Prikaz, Slika } from '../lib/pokret/prikaz';
import type { Misic } from '../types';
import { malim, prevedi } from '../lib/jezik';

const NAZIV: Record<Pogled | 'misici', string> = { bok: prevedi('Side'), prednji: prevedi('Front#view'), straznji: prevedi('Back#view'), misici: prevedi('Muscles') };

/** Pixels per metre at most, so a small body doesn't blow up. */
const NAJVECE = 200;
const RUB = 6, RAZMAK = 8, POD = 14;

interface Mjesto { mj: number; sirina: number; visina: number; y0: number }
/**
 * Next to each other, each as wide as its body needs, or one under the other when they are long and low (lying down) and
 * would be much smaller side by side.
 */
function raspored(slike: Slika[], sirina: number): { uRedu: boolean; mjesta: Mjesto[] } {
  const n = slike.length, sirine = slike.map(({ okvir: k }) => k.x1 - k.x0), dno = slike.map(({ okvir: k }) => Math.min(0, k.y0)), visine = slike.map(({ okvir: k }, i) => k.y1 - dno[i]);
  const y0 = Math.min(...dno), h = Math.max(...slike.map(({ okvir: k }) => k.y1)) - y0, sve = sirine.reduce((a, b) => a + b);
  const prostor = sirina - RAZMAK * (n - 1) - 2 * RUB * n;
  const uRedu = Math.min(NAJVECE, prostor / sve, 300 / h), ispod = Math.min(NAJVECE, (sirina - 2 * RUB) / Math.max(...sirine), (n > 2 ? 140 : 190) / Math.max(...visine));
  // Three on top of each other are long to scroll past, so they get there later. What is left over in a row is shared equally.
  if (n === 1 || uRedu > (n > 2 ? 0.5 : 0.72) * ispod) return { uRedu: true, mjesta: sirine.map((w) => ({ mj: uRedu, sirina: w * uRedu + 2 * RUB + (prostor - sve * uRedu) / n, visina: Math.ceil(h * uRedu) + POD + RUB, y0 })) };
  return { uRedu: false, mjesta: slike.map((_, i) => ({ mj: ispod, sirina, visina: Math.ceil(visine[i] * ispod) + POD + RUB, y0: dno[i] })) };
}

function Crtez({ slika: s, mjesto: m, glavni, pomocni, opis }: { slika: Slika; mjesto: Mjesto; glavni: Misic | null; pomocni: Misic[]; opis: string }) {
  const platno = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // Drawn with the processor: a picture kept by the graphics card can be gone when the app comes back from the background.
    const el = platno.current, c = el && kontekst2d(el, true);
    if (!el || !c) return;
    const nacrtaj = () => {
      const gustoca = Math.min(3, window.devicePixelRatio || 1), k = s.okvir, b = boje(el), pom = new Set<string>(pomocni);
      el.width = Math.round(m.sirina * gustoca);
      el.height = Math.round(m.visina * gustoca);
      c.setTransform(gustoca, 0, 0, gustoca, 0, 0);
      if (s.tlo) {
        c.beginPath();
        c.ellipse(m.sirina / 2, m.visina - POD + 1, Math.min(m.sirina / 2 - 2, Math.max(60, ((k.x1 - k.x0) / 2 + 0.06) * m.mj)), 5, 0, 0, 7);
        c.fillStyle = b.tlo;
        c.fill();
      }
      s.crtaj({ c, mj: m.mj, ox: m.sirina / 2 - ((k.x0 + k.x1) / 2) * m.mj, oy: m.visina - POD + m.y0 * m.mj }, b, (d) => (d === glavni ? b.glavni : pom.has(d) ? b.pomocni : b.misic));
    };
    nacrtaj();
    // The colours are the theme's, which can change while this is open.
    const tema = new MutationObserver(nacrtaj);
    tema.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    return () => tema.disconnect();
  }, [s, m.mj, m.sirina, m.visina, m.y0, glavni, pomocni]);
  return <canvas ref={platno} role="img" aria-label={opis} style={{ display: 'block', width: m.sirina, height: m.visina }} />;
}

/** An exercise in two pictures, where it starts and where it ends, on a body with the working muscles lit. */
export function PolozajiVjezbe({ prikaz, glavni, pomocni, naziv, mapa, legenda }: {
  prikaz: Prikaz; glavni: Misic | null; pomocni: Misic[]; naziv: string;
  /** The muscle map of both sides, for an exercise whose front and back can't be drawn. */
  mapa: ReactElement;
  legenda: ReactElement;
}) {
  const [pogled, setPogled] = useState<Pogled | 'misici'>(prikaz.pocetni);
  const [sirina, setSirina] = useState(0);
  const okvir = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = okvir.current;
    if (!el) return;
    const mjeri = () => setSirina(el.clientWidth);
    mjeri();
    const r = new ResizeObserver(mjeri);
    r.observe(el);
    return () => r.disconnect();
  }, []);

  const strane = (['bok', 'prednji', 'straznji'] as const).filter((q) => prikaz.pogledi[q]);
  const pogledi = [...strane, ...(prikaz.pogledi.prednji && prikaz.pogledi.straznji ? [] : ['misici' as const])];
  const slike = pogled === 'misici' ? null : prikaz.pogledi[pogled]!;
  const r = slike && sirina ? raspored(slike, sirina) : null;
  return (
    <section className="stup slika-vjezbe" style={{ gap: 12 }}>
      <div ref={okvir} className="polozaji" data-red={r?.uRedu} style={{ gap: RAZMAK }}>
        {slike ? r && slike.map((s, i) => {
          const oznaka = prikaz.oznake[i];
          return (
            <figure key={i} style={{ width: r.mjesta[i].sirina }}>
              <Crtez slika={s} mjesto={r.mjesta[i]} glavni={glavni} pomocni={pomocni} opis={prevedi('{0}{1}, {2} view', naziv, oznaka && `, ${malim(oznaka)}`, malim(NAZIV[pogled]))} />
              {oznaka && <figcaption>{oznaka}</figcaption>}
            </figure>
          );
        }) : mapa}
      </div>
      {legenda}
      {/* Under the picture it changes, and in words only: a second row of framed tabs would compete with the page's own. */}
      {pogledi.length > 1 && (
        <div className="pogledi" role="group" aria-label={prevedi('What is shown')}>
          {pogledi.map((q) => <button key={q} type="button" aria-label={q === 'misici' ? prevedi('Muscles') : prevedi('{0} view', NAZIV[q])} aria-pressed={q === pogled} onClick={() => setPogled(q)}><span>{NAZIV[q]}</span></button>)}
        </div>
      )}
    </section>
  );
}
