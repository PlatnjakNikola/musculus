import { useEffect, useState } from 'react';
import { misicVjezbe, NAZIV_MISICA, SKUPINE_MISICA } from '../data/vjezbe';
import type { OpremaVjezbe, Vjezba } from '../types';

/** Lower case, no accents or punctuation, plural "s" dropped: "Single-Arm Push-Ups" and "single arm pushup" meet. */
const normaliziraj = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const rijeciUpita = (t: string) => normaliziraj(t).split(' ').filter(Boolean).map((r) => (r.length > 3 && r.endsWith('s') && !r.endsWith('ss') ? r.slice(0, -1) : r));

/** Every word of the search is somewhere in the name (or another name it goes by) or in the muscle it trains, in any order. */
export function odgovara(v: Vjezba, upit: string[], drugaImena: Record<string, string[]>): boolean {
  if (!upit.length) return true;
  const misic = NAZIV_MISICA[misicVjezbe(v)];
  return [v.naziv, ...(drugaImena[v.id] ?? [])].some((ime) => {
    const n = normaliziraj(`${ime} ${misic}`);
    const spojeno = n.replace(/ /g, '');
    return upit.every((r) => n.includes(r) || spojeno.includes(r));
  });
}

export const KARDIO = 'Cardio';
export const ISTEZANJE = 'Stretching';
/** What exercises are browsed by: the muscle groups, then cardio and stretches. */
export const SKUPINE_FILTER = [...SKUPINE_MISICA.map((g) => g.naziv), KARDIO, ISTEZANJE];
export const OPREMA_FILTER: [OpremaVjezbe, string][] = [['sipka', 'Barbell'], ['bucice', 'Dumbbells'], ['sprava', 'Machine'], ['kabel', 'Cable'], ['bez', 'Bodyweight'], ['sipka_zgibovi', 'Bar'], ['kettlebell', 'Kettlebell']];

/** Other names gyms use, loaded once the list opens; until then search goes by the names on screen. */
export function useDrugaImena(): Record<string, string[]> {
  const [imena, setImena] = useState<Record<string, string[]>>({});
  useEffect(() => {
    let vazi = true;
    void import('../data/imena').then(({ DRUGA_IMENA }) => vazi && setImena(DRUGA_IMENA), () => undefined);
    return () => { vazi = false; };
  }, []);
  return imena;
}
