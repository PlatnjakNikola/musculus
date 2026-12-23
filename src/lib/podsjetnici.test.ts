import { describe, expect, it } from 'vitest';
import type { Plan, Profil } from '../types';
import { podsjetnici } from './podsjetnici';

const dan = (naziv: string) => ({ naziv, vjezbe: [] });
const plan = { id: 'aktivni', splitId: 'x', splitNaziv: 'x', dani: [dan('Push'), dan('Pull'), dan('Legs')] } as Plan;
const profil = (x: Partial<Profil>) => ({ daniTjedno: 3, tjedanOdmora: true, ...x }) as Profil;
const t = (datum: string) => ({ datum: `${datum}T18:00:00` });
const lijepo = (r: { k: string; n: string }[]) => r.map((x) => { const d = new Date(x.k); return `${d.getDate()}.${d.getMonth() + 1}. ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')} ${x.n}`; });

describe('workout reminders', () => {
  // Wednesday, 23 December 2026.
  const sada = new Date('2026-12-23T11:00:00');

  it('fixed days: each one at the chosen time, with its own workout', () => {
    const u = { profil: profil({ daniTreninga: [0, 2, 4] }), plan, pravi: [t('2026-12-21')], sljedeciDan: 1, niz: 3 };
    const r = podsjetnici(u, '17:30', sada);
    expect(lijepo(r).slice(0, 3)).toEqual(['23.12. 17:30 Pull today', '25.12. 17:30 Legs today', '28.12. 17:30 Push today']);
    expect(r).toHaveLength(6);
    expect(r[0].t).toBe('Keep your 3-week streak going.');
    // Too late today, trained already, or a recovery day picked: today's is gone.
    expect(lijepo(podsjetnici(u, '10:00', sada))[0]).toBe('25.12. 10:00 Legs today');
    expect(lijepo(podsjetnici({ ...u, pravi: [t('2026-12-23')] }, '17:30', sada))[0]).toBe('25.12. 17:30 Legs today');
    expect(lijepo(podsjetnici({ ...u, profil: profil({ daniTreninga: [0, 2, 4], danOporavka: '2026-12-23' }) }, '17:30', sada))[0]).toBe('25.12. 17:30 Legs today');
  });

  it('fixed days that don\'t match the plan rotate through it', () => {
    const r = podsjetnici({ profil: profil({ daniTreninga: [2, 5] }), plan, pravi: [], sljedeciDan: 2, niz: 0 }, '17:00', sada);
    expect(lijepo(r)).toEqual(['23.12. 17:00 Legs today', '26.12. 17:00 Push today', '30.12. 17:00 Pull today', '2.1. 17:00 Legs today']);
    expect(r[0].t).toBe('Your plan is ready when you are.');
  });

  it('nothing in the rest week after eight weeks of training', () => {
    const pravi = Array.from({ length: 8 }, (_, i) => t(new Date(Date.UTC(2026, 9, 26 + i * 7)).toISOString().slice(0, 10)));
    const r = podsjetnici({ profil: profil({ daniTreninga: [0, 2, 4] }), plan, pravi, sljedeciDan: 0, niz: 8 }, '17:00', sada);
    expect(lijepo(r)[0]).toMatch(/^28\.12\./);
  });

  it('any day: after a longer gap than the goal allows, twice at most', () => {
    const u = { profil: profil({ daniTreninga: [] }), plan, pravi: [t('2026-12-22')], sljedeciDan: 1, niz: 0 };
    const r = podsjetnici(u, '17:00', sada);
    expect(lijepo(r)).toEqual(['25.12. 17:00 Pull is next', '28.12. 17:00 Pull is next']);
    expect(r[0].t).toBe('Last workout: 3 days ago.');
    // The week's goal is met: nothing before Monday.
    expect(lijepo(podsjetnici({ ...u, pravi: [t('2026-12-21'), t('2026-12-22'), t('2026-12-23')] }, '17:00', sada))[0]).toBe('28.12. 17:00 Pull is next');
    // Nobody who never trained here is reminded.
    expect(podsjetnici({ ...u, pravi: [] }, '17:00', sada)).toEqual([]);
  });
});
