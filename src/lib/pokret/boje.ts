import type { Misic } from '../../types';
import { kontekst2d } from '../platno';
import type { Boje, Slika } from './prikaz';

const SVIJETLA: Omit<Boje, 'glavni' | 'pomocni'> = { pod: '#EEECE7', dalje: '#F4F2EE', misic: '#BFC2BD', glava: '#CDCFCB', kosa: '#8F938E', saka: '#B3B6B1', metal: '#8E877D', tamno: '#4A443D', sredina: '#6A635A', jastuk: '#CFC9BF', tlo: '#EFEDE8' };
const TAMNA: typeof SVIJETLA = { pod: '#2B2620', dalje: '#211D18', misic: '#6A6154', glava: '#7A7063', kosa: '#A3998A', saka: '#8A8071', metal: '#A89E91', tamno: '#6E655A', sredina: '#8D8375', jastuk: '#3A342C', tlo: '#211C17' };

/** The theme's colours as the canvas needs them. */
export function boje(el: Element): Boje {
  const s = getComputedStyle(el), v = (ime: string) => s.getPropertyValue(ime).trim();
  return { ...(s.colorScheme.includes('dark') ? TAMNA : SVIJETLA), glavni: v('--misic') || '#D99A00', pomocni: v('--misic2') || '#E4C77C' };
}

/** A picture of a body fitted into a small canvas, the main muscle strong and the helping ones lighter. False without anything to draw on. */
export function crtajSliku(el: HTMLCanvasElement, s: Slika, sirina: number, visina: number, glavni: Misic | null, pomocni: readonly Misic[], rub = 2): boolean {
  const c = kontekst2d(el, true);
  if (!c) return false;
  const gustoca = Math.min(3, window.devicePixelRatio || 1), { x0, x1, y0, y1 } = s.okvir, b = boje(el), pom = new Set<string>(pomocni);
  el.width = sirina * gustoca;
  el.height = visina * gustoca;
  c.setTransform(gustoca, 0, 0, gustoca, 0, 0);
  const mj = Math.min((sirina - 2 * rub) / (x1 - x0), (visina - 2 * rub) / (y1 - y0));
  s.crtaj({ c, mj, ox: sirina / 2 - ((x0 + x1) / 2) * mj, oy: visina / 2 + ((y0 + y1) / 2) * mj }, b, (d) => (d === glavni ? b.glavni : pom.has(d) ? b.pomocni : b.misic));
  return true;
}
