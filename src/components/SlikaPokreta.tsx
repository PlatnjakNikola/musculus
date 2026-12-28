import { useEffect, useRef } from 'react';
import { crtajSliku } from '../lib/pokret/boje';
import type { Misic } from '../types';

/** The body in a move of the warm-up or in a stretch, with what it works lit. Drawn only once it is on the screen. */
export function SlikaPokreta({ id, misici, sirina = 76, visina = 84 }: { id: string; misici: Misic[]; sirina?: number; visina?: number }) {
  const platno = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let vazi = true;
    // Without the drawing the words are still there.
    import('../lib/pokret/prikaz').then(({ slikaPokreta }) => {
      const s = vazi && slikaPokreta(id);
      if (s && platno.current) crtajSliku(platno.current, s, sirina, visina, misici[0], misici.slice(1));
    }, () => undefined);
    return () => { vazi = false; };
  }, [id, misici, sirina, visina]);
  return <canvas ref={platno} className="slika-pokreta" aria-hidden="true" style={{ width: sirina, height: visina }} />;
}
