import { useEffect, useState } from 'react';
import { misicVjezbe, NAZIV_MISICA, SKUPINE_MISICA } from '../data/vjezbe';
import type { OpremaVjezbe, Vjezba } from '../types';
import { prevedi } from './jezik';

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

/** Best match first: a name that starts with what was typed, exercises done before, then the ones that count for a rank. Stretches come last. */
export function poredaj(vjezbe: Vjezba[], tekst: string, odradene: ReadonlySet<string>, trenutna?: Vjezba): Vjezba[] {
  const q = normaliziraj(tekst), misic = trenutna && misicVjezbe(trenutna);
  const ocjena = (v: Vjezba) => {
    const n = normaliziraj(v.naziv);
    return (n.startsWith(q) ? 4 : ` ${n}`.includes(` ${q}`) ? 2 : 0) + (odradene.has(v.id) ? 3 : 0) + (misicVjezbe(v) === misic ? 3 : 0)
      + (v.standard ? 1 : 0) - (!!v.istezanje === !!trenutna?.istezanje ? 0 : 3) - n.length / 200;
  };
  return vjezbe.map((v) => ({ v, o: ocjena(v) })).sort((a, b) => b.o - a.o).map((x) => x.v);
}

/** What people do most often, before the rest of the cardio. */
const CESTI_KARDIO = ['walking', 'incline_walk_treadmill', 'running', 'treadmill_running', 'cycling', 'stationary_bike', 'swimming', 'elliptical_trainer', 'rowing_machine', 'hiking', 'stair_climber'];

export interface Odjeljak { kljuc: string; skupina: string; naslov: string; vjezbe: Vjezba[] }

/** The whole list, by muscle, then cardio and stretches. In a swap the muscle of the exercise being swapped comes first. */
export function poMisicima(sve: Vjezba[], trenutna?: Vjezba): Odjeljak[] {
  const moj = trenutna && misicVjezbe(trenutna);
  const red = SKUPINE_MISICA.flatMap((g) => g.misici.map(([m]) => m));
  const mjesto = (v: Vjezba) => { const i = CESTI_KARDIO.indexOf(v.id); return i < 0 ? 99 : i; };
  const odjeljci: Odjeljak[] = SKUPINE_MISICA.flatMap((g) => g.misici.map(([m, n]) => {
    const isti = m === moj && !trenutna?.istezanje;
    return { kljuc: m, skupina: g.naziv, naslov: `${g.naziv === n ? n : `${g.naziv} · ${n}`}${isti ? prevedi(' · same muscle') : ''}`, vjezbe: sve.filter((v) => !v.istezanje && misicVjezbe(v) === m) };
  })).sort((a, b) => Number(b.kljuc === moj && !trenutna?.istezanje) - Number(a.kljuc === moj && !trenutna?.istezanje));
  const kardio = { kljuc: 'kardio', skupina: KARDIO, naslov: KARDIO, vjezbe: sve.filter((v) => !v.istezanje && misicVjezbe(v) === 'kardio').sort((a, b) => mjesto(a) - mjesto(b)) };
  const istezanje = {
    kljuc: 'istezanje', skupina: ISTEZANJE, naslov: prevedi('Stretching and mobility'),
    vjezbe: sve.filter((v) => v.istezanje).sort((a, b) => red.indexOf(misicVjezbe(a)) - red.indexOf(misicVjezbe(b)) || a.naziv.localeCompare(b.naziv))
  };
  return (trenutna?.istezanje ? [istezanje, ...odjeljci, kardio] : moj === 'kardio' ? [kardio, ...odjeljci, istezanje] : [...odjeljci, kardio, istezanje]).filter((o) => o.vjezbe.length);
}

export const KARDIO = prevedi('Cardio');
export const ISTEZANJE = prevedi('Stretching');
/** What exercises are browsed by: the muscle groups, then cardio and stretches. */
export const SKUPINE_FILTER = [...SKUPINE_MISICA.map((g) => g.naziv), KARDIO, ISTEZANJE];
export const OPREMA_FILTER: [OpremaVjezbe, string][] = [['sipka', prevedi('Barbell')], ['bucice', prevedi('Dumbbells')], ['sprava', prevedi('Machine')], ['kabel', prevedi('Cable')], ['bez', prevedi('Bodyweight#equipment')], ['sipka_zgibovi', prevedi('Bar')], ['kettlebell', prevedi('Kettlebell')]];

const NISTA: Vjezba[] = [];
/** When nothing matches, what may have been meant: loaded only then, from the reader of written plans. */
export function useSlicne(trebaju: boolean, tekst: string, sve: Vjezba[]): { vjezbe: Vjezba[]; trazi: boolean } {
  const [slicne, setSlicne] = useState<{ za: string; vjezbe: Vjezba[] }>({ za: '', vjezbe: NISTA });
  useEffect(() => {
    if (!trebaju) return;
    let vazi = true;
    const kaze = (vjezbe: Vjezba[]) => { if (vazi) setSlicne({ za: tekst, vjezbe }); };
    if (tekst.length < 3) kaze(NISTA);
    else void import('./uvozPlana').then(({ slicneVjezbe }) => kaze(slicneVjezbe(tekst, sve)), () => kaze(NISTA));
    return () => { vazi = false; };
  }, [trebaju, tekst, sve]);
  // Until the next ones are found, the last ones stay rather than blink.
  return { vjezbe: trebaju ? slicne.vjezbe : NISTA, trazi: trebaju && slicne.za !== tekst };
}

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
