import { useEffect, useRef, useState } from 'react';
import { misicVjezbe, SKUPINE_MISICA } from '../data/vjezbe';
import { boje } from '../lib/pokret/boje';
import { kontekst2d } from '../lib/platno';
import { mozdaPokret } from '../lib/pokret/ima';
import { sporedniMisici } from '../lib/volumen';
import type { Vjezba } from '../types';
import { Ikona, type ImeIkone } from './Ikona';

const VELICINA = 64, RUB = 2;
const NOGE = new Set<string>(SKUPINE_MISICA.find((g) => g.naziv === 'Legs')!.misici.map(([m]) => m));
/** Waiting to be drawn: one a frame, the newest first, so a fast scroll stays smooth and what is on screen isn't behind what was passed. */
const red = new Set<() => void>();
let radi = false;
function crtajRedom() {
  const sljedeca = [...red].at(-1);
  radi = !!sljedeca;
  if (!sljedeca) return;
  red.delete(sljedeca);
  sljedeca();
  requestAnimationFrame(crtajRedom);
}

/** An exercise in one small picture: the body at the end position, with the working muscles lit. */
export function SlicicaVjezbe({ v }: { v: Vjezba }) {
  const platno = useRef<HTMLCanvasElement>(null);
  const [bez, setBez] = useState(!mozdaPokret(v));
  useEffect(() => {
    const el = platno.current;
    if (bez || !el) return;
    let modul: typeof import('../lib/pokret/prikaz') | undefined, blizu = false;
    const nacrtaj = () => {
      const s = modul!.slicica(v.id, NOGE.has(misicVjezbe(v))), c = kontekst2d(el, true);
      io.disconnect();
      if (!s || !c) return setBez(true);
      const gustoca = Math.min(3, window.devicePixelRatio || 1), { x0, x1, y0, y1 } = s.okvir;
      el.width = el.height = VELICINA * gustoca;
      c.setTransform(gustoca, 0, 0, gustoca, 0, 0);
      const mj = Math.min((VELICINA - 2 * RUB) / (x1 - x0), (VELICINA - 2 * RUB) / (y1 - y0));
      const glavni = misicVjezbe(v), pomocni = new Set<string>(sporedniMisici(v)), b = boje(el);
      s.crtaj({ c, mj, ox: VELICINA / 2 - ((x0 + x1) / 2) * mj, oy: VELICINA / 2 + ((y0 + y1) / 2) * mj }, b, (d) => (d === glavni ? b.glavni : pomocni.has(d) ? b.pomocni : b.misic));
    };
    // Only what is near the screen: the whole list would be hundreds of drawings.
    const io = new IntersectionObserver(async (e) => {
      // Several can come at once on a busy phone; the last one is how it is now.
      blizu = e.at(-1)!.isIntersecting;
      if (!blizu) return void red.delete(nacrtaj);
      modul ??= await import('../lib/pokret/prikaz').catch(() => undefined);
      if (!modul || !blizu) return;
      red.add(nacrtaj);
      if (!radi) crtajRedom();
    }, { rootMargin: '300px 0px' });
    io.observe(el);
    return () => {
      blizu = false;
      red.delete(nacrtaj);
      io.disconnect();
    };
  }, [v, bez]);
  const ikona: ImeIkone = misicVjezbe(v) === 'kardio' ? 'trcanje' : v.istezanje ? 'mobilnost' : 'sipka';
  return (
    <span className="slicica" aria-hidden="true">
      {bez ? <Ikona ime={ikona} velicina={22} /> : <canvas ref={platno} style={{ width: VELICINA, height: VELICINA }} />}
    </span>
  );
}
