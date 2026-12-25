import type { Boje } from './prikaz';

const SVIJETLA: Omit<Boje, 'glavni' | 'pomocni'> = { pod: '#EEECE7', dalje: '#F4F2EE', misic: '#D9D5CD', glava: '#D9D5CD', kosa: '#A9A297', saka: '#C9C3B9', metal: '#8E877D', tamno: '#4A443D', sredina: '#6A635A', jastuk: '#CFC9BF', tlo: '#EFEDE8' };
const TAMNA: typeof SVIJETLA = { pod: '#2B2620', dalje: '#211D18', misic: '#453E35', glava: '#5A5145', kosa: '#8D8375', saka: '#6E6558', metal: '#A89E91', tamno: '#6E655A', sredina: '#8D8375', jastuk: '#3A342C', tlo: '#211C17' };

/** The theme's colours as the canvas needs them. */
export function boje(el: Element): Boje {
  const s = getComputedStyle(el), v = (ime: string) => s.getPropertyValue(ime).trim();
  return { ...(s.colorScheme.includes('dark') ? TAMNA : SVIJETLA), glavni: v('--primary') || '#A8330F', pomocni: v('--primary-mid') || '#D58A70' };
}
