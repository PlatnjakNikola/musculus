import type { Plan, Profil, Trening } from '../types';
import { odmorZa } from './odmor';
import { danPlanaZa, imaRaspored, jeDanTreninga } from './raspored';
import { danasKljuc, dodajDane, kljucTjedna } from './vrijeme';
import { mn } from './format';
import { prevedi } from './jezik';

/** One reminder: when, its title and its text (short names, they travel to the server and back). */
export interface Podsjetnik { k: string; n: string; t: string }

const DANA_UNAPRIJED = 14;

/**
 * The reminders for the next two weeks, worked out anew after every change, so a workout done, a recovery day or a new
 * plan moves them. With fixed training days: each of them, at the chosen time. Without: only after a longer gap than
 * the weekly goal allows, and at most twice, so someone who stopped isn't nagged.
 */
export function podsjetnici(u: { profil: Profil; plan?: Plan; pravi: Pick<Trening, 'datum' | 'vrsta'>[]; sljedeciDan: number; niz: number }, sat: string, sada: Date): Podsjetnik[] {
  const { profil, plan, pravi, niz } = u;
  if (!plan?.dani.length) return [];
  const [h, m] = sat.split(':').map(Number);
  const uSat = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h || 0, m || 0);
  const danas = danasKljuc(sada);
  const treniraoDanas = pravi.some((t) => danasKljuc(new Date(t.datum)) === danas);
  const uOdmoru = (d: Date) => odmorZa(profil, pravi, d).uOdmoru;
  const tekst = niz >= 2 ? prevedi('Keep your {0}-week streak going.', niz) : prevedi('Your plan is ready when you are.');
  const r: Podsjetnik[] = [];

  if (imaRaspored(profil)) {
    let redni = u.sljedeciDan;
    for (let i = 0; i < DANA_UNAPRIJED; i++) {
      const d = dodajDane(sada, i);
      if (!jeDanTreninga(profil, d) || uOdmoru(d)) continue;
      if (i === 0 && (treniraoDanas || profil.danOporavka === danas)) continue;
      const ime = plan.dani[danPlanaZa(profil, plan.dani.length, d) ?? redni % plan.dani.length].naziv;
      redni++;
      if (uSat(d) > sada) r.push({ k: uSat(d).toISOString(), n: prevedi('{0} today', ime), t: tekst });
    }
    return r;
  }

  const zadnji = pravi.reduce<Date | null>((z, t) => { const d = new Date(t.datum); return !z || d > z ? d : z; }, null);
  if (!zadnji) return [];
  const razmak = Math.max(2, Math.ceil(7 / Math.max(1, profil.daniTjedno)));
  const uTjednu = pravi.filter((t) => kljucTjedna(new Date(t.datum)) === kljucTjedna(sada)).length;
  const ime = plan.dani[u.sljedeciDan % plan.dani.length].naziv;
  for (let i = 0; i < DANA_UNAPRIJED && r.length < 2; i++) {
    const d = dodajDane(sada, i);
    const dana = Math.round((new Date(d).setHours(12, 0, 0, 0) - new Date(zadnji).setHours(12, 0, 0, 0)) / 864e5);
    const nakonPrvog = r.length ? Math.round((uSat(d).getTime() - new Date(r[0].k).getTime()) / 864e5) >= 3 : true;
    const ciljIspunjen = kljucTjedna(d) === kljucTjedna(sada) && uTjednu >= profil.daniTjedno;
    if (dana < razmak || !nakonPrvog || ciljIspunjen || uOdmoru(d) || uSat(d) <= sada || (i === 0 && profil.danOporavka === danas)) continue;
    r.push({ k: uSat(d).toISOString(), n: prevedi('{0} is next', ime), t: prevedi('Last workout: {0} ago. {1}', mn(dana, 'day'), niz >= 2 ? tekst : '').trim() });
  }
  return r;
}
