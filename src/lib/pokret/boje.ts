import type { Boje } from './prikaz';

const SVIJETLA: Omit<Boje, 'glavni' | 'pomocni'> = { pod: '#EEECE7', dalje: '#F4F2EE', misic: '#BFC2BD', glava: '#CDCFCB', kosa: '#8F938E', saka: '#B3B6B1', metal: '#8E877D', tamno: '#4A443D', sredina: '#6A635A', jastuk: '#CFC9BF', tlo: '#EFEDE8' };
const TAMNA: typeof SVIJETLA = { pod: '#2B2620', dalje: '#211D18', misic: '#6A6154', glava: '#7A7063', kosa: '#A3998A', saka: '#8A8071', metal: '#A89E91', tamno: '#6E655A', sredina: '#8D8375', jastuk: '#3A342C', tlo: '#211C17' };

/** The theme's colours as the canvas needs them. */
export function boje(el: Element): Boje {
  const s = getComputedStyle(el), v = (ime: string) => s.getPropertyValue(ime).trim();
  return { ...(s.colorScheme.includes('dark') ? TAMNA : SVIJETLA), glavni: v('--primary') || '#A8330F', pomocni: v('--primary-mid') || '#D58A70' };
}
