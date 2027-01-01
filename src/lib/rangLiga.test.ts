import { VJEZBE } from '../data/vjezbe';
import { daniKardija } from './rad';
import { describe, expect, it } from 'vitest';
import { bodoviZa, ligaNakonReseta, PR_ZA_BOSSA, rangLige, sezonaZa, sveSezone, TRENINGA_ZA_BOSSA, VELICINA_DIVIZIJE, type UlazRanga } from './rangLiga';

/** A workout on a day at 18:00 with this much XP, and the PRs it set. */
interface T { dan: string; xp: number; pr?: string[]; vrsta?: string }

function ulaz(treninzi: T[], sada: string, dodatno: Partial<UlazRanga> = {}): UlazRanga {
  const pr = new Map<number, string[]>();
  return {
    treninzi: treninzi.map((t, i) => { pr.set(i + 1, t.pr ?? []); return { id: i + 1, datum: `${t.dan}T18:00:00`, zavrseno: true, vrsta: t.vrsta }; }),
    xp: treninzi.map((t, i) => ({ datum: `${t.dan}T19:00:00`, xp: t.xp, treningId: i + 1 })),
    rekordi: (id) => pr.get(id) ?? [],
    daniTreninga: null,
    daniTjedno: 0,
    tjedniOdmora: [],
    sada: new Date(sada),
    ...dodatno
  };
}

/** n days in a row from a date, one workout each. */
const zaredom = (od: string, n: number, xp: number, pr: (k: number) => string[] = () => []): T[] =>
  Array.from({ length: n }, (_, k) => {
    const d = new Date(`${od}T12:00:00`);
    d.setDate(d.getDate() + k);
    return { dan: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, xp, pr: pr(k) };
  });

describe('the league ladder', () => {
  it('starts everyone in Mouse III; XP counts from the week the ladder came out, nothing before', () => {
    const s = rangLige(ulaz([{ dan: '2026-12-10', xp: 280 }, { dan: '2026-12-15', xp: 280 }], '2026-12-22T10:00:00'));
    expect([s.liga, s.divizija, s.xp, s.sezona.broj]).toEqual([0, 0, 280, 1]);
  });

  it('missed workouts count only from the day after the ladder came out', () => {
    // Fixed days every day, nothing trained from 14 to 20 December: no penalty for those days.
    const s = rangLige(ulaz([{ dan: '2026-12-14', xp: 250 }], '2026-12-21T08:00:00', { daniTreninga: [0, 1, 2, 3, 4, 5, 6] }));
    expect(s.xp).toBe(250);
  });

  it('a full bar goes straight to the next division, the rest carries over', () => {
    const s = rangLige(ulaz([{ dan: '2026-12-21', xp: 200 }, { dan: '2026-12-22', xp: 180 }], '2026-12-23T10:00:00'));
    expect([s.liga, s.divizija, s.xp]).toEqual([0, 1, 80]);
    expect(s.bodovi).toBe(380);
  });

  it('a full division I calls the boss: the bar stops full, and XP meanwhile is not carried', () => {
    const s = rangLige(ulaz(zaredom('2026-12-21', 5, 200), '2026-12-27T10:00:00'));
    expect([s.liga, s.divizija, s.xp]).toEqual([0, 2, 300]);
    // Its own workout opened the boss, so it doesn't count as one of the boss's four.
    expect(s.boss).toMatchObject({ liga: 1, potrebno: 1, treninga: 0, pr: [] });
  });

  it('a PR within 4 workouts beats the boss: up a league, division III, from 0', () => {
    const t = zaredom('2026-12-21', 7, 200, (k) => (k === 6 ? ['bench'] : []));
    const s = rangLige(ulaz(t, '2026-12-29T10:00:00'));
    expect([s.liga, s.divizija, s.xp, s.boss]).toEqual([1, 0, 0, null]);
    expect(s.najbolje).toEqual({ liga: 1, divizija: 0 });
  });

  it('the PRs have to be on different exercises', () => {
    // Snake → Wolf needs 1, Wolf → Eagle needs 2: get to Wolf I, then two PRs on the same lift don't do it.
    const s0 = rangLige(ulaz([], '2026-12-22T00:00:00'));
    expect(s0.liga).toBe(0);
    const doEagla: T[] = [];
    let dan = new Date('2026-12-21T12:00:00');
    const sljedeci = () => { const k = `${dan.getFullYear()}-${String(dan.getMonth() + 1).padStart(2, '0')}-${String(dan.getDate()).padStart(2, '0')}`; dan = new Date(dan.getTime() + 864e5); return k; };
    // Mouse: 900 XP for three divisions, then a workout with a PR beats the boss.
    doEagla.push({ dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 100, pr: ['a'] });
    // Snake: 1350 XP, then a PR.
    doEagla.push({ dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 300 }, { dan: sljedeci(), xp: 100, pr: ['a'] });
    // Wolf: 1950 XP, then two PRs on the same lift and one more workout.
    for (let k = 0; k < 7; k++) doEagla.push({ dan: sljedeci(), xp: 300 });
    doEagla.push({ dan: sljedeci(), xp: 100, pr: ['a'] }, { dan: sljedeci(), xp: 100, pr: ['a'] });
    const s = rangLige(ulaz(doEagla, '2027-01-30T10:00:00'));
    expect(s.liga).toBe(2);
    expect(s.boss).toMatchObject({ liga: 3, potrebno: 2, pr: ['a'], treninga: 2 });
  });

  it('4 workouts without enough PRs lose to the boss: back to 75% of division I, then it comes again', () => {
    const t = zaredom('2026-12-21', 9, 200);
    const s = rangLige(ulaz(t, '2026-12-31T10:00:00'));
    // Day 5 opened the boss, days 6 to 9 were its 4 workouts: lost, 225 of 300.
    expect([s.liga, s.divizija, s.xp, s.boss]).toEqual([0, 2, 225, null]);
  });

  it('the more PRs a boss takes, the longer it waits: 4 workouts for one, 6 for two, 8 for three', () => {
    expect(PR_ZA_BOSSA.slice(1).map((n, i) => [n, TRENINGA_ZA_BOSSA[i + 1]])).toEqual([[1, 4], [1, 4], [2, 6], [2, 6], [3, 8], [3, 8], [3, 8]]);
    // Up to Wolf with 300 XP a day and a PR for each boss, then the Eagle: a workout a day, one of its two PRs in the first.
    const doEagla = (treninga: number) => {
      const xp = [...Array(3).fill(300), 100, ...Array(5).fill(300), 100, ...Array(7).fill(300), ...Array(treninga).fill(100)];
      return zaredom('2026-12-21', xp.length, 0, (k) => ([3, 9, 17].includes(k) ? [`v${k}`] : [])).map((t, k) => ({ ...t, xp: xp[k] }));
    };
    const poslije = (treninga: number) => rangLige(ulaz(doEagla(treninga), '2027-01-30T10:00:00'));
    expect(poslije(5)).toMatchObject({ liga: 2, divizija: 2, boss: { liga: 3, rok: 6, treninga: 5, pr: ['v17'] } });
    // The sixth without the second PR loses to it.
    expect(poslije(6)).toMatchObject({ liga: 2, divizija: 2, xp: 488, boss: null });
  });

  it('a missed planned day costs 50 XP off the bar, down a division if it goes under 0', () => {
    // Fixed days Monday and Wednesday: 21 Dec (Mon) trained 340 XP → Mouse II with 40; Wed 23 missed → III with 290.
    const s = rangLige(ulaz([{ dan: '2026-12-21', xp: 340 }], '2026-12-24T10:00:00', { daniTreninga: [0, 2] }));
    expect([s.divizija, s.xp]).toEqual([0, 290]);
    expect(s.kazne).toEqual([{ dan: '2026-12-23', xp: 50 }]);
  });

  it('at 0 in division III a shield holds for 7 days, then a missed workout drops you a league', () => {
    // Get to Snake III with 0 XP, then miss every day (fixed days: all week).
    const t = zaredom('2026-12-21', 4, 300, (k) => (k === 3 ? ['a'] : []));
    const svi = [0, 1, 2, 3, 4, 5, 6];
    const s1 = rangLige(ulaz(t, '2026-12-25T10:00:00', { daniTreninga: svi }));
    expect([s1.liga, s1.divizija, s1.xp]).toEqual([1, 0, 0]);
    const s2 = rangLige(ulaz(t, '2026-12-27T10:00:00', { daniTreninga: svi }));
    expect(s2.liga).toBe(1);
    expect(s2.stit).not.toBeNull();
    // Missed from 25 Dec: shield to 2 Jan; on 2 Jan another miss drops to Mouse I at 225, and each miss after costs 50.
    const s3 = rangLige(ulaz(t, '2027-01-03T10:00:00', { daniTreninga: svi }));
    expect([s3.liga, s3.divizija, s3.xp]).toEqual([0, 2, 225]);
    const s4 = rangLige(ulaz(t, '2027-01-05T10:00:00', { daniTreninga: svi }));
    expect(s4.xp).toBe(125);
  });

  it('nothing is missed in a rest week, and Mouse III is the floor', () => {
    const s = rangLige(ulaz([{ dan: '2026-12-21', xp: 100 }], '2027-01-20T10:00:00', { daniTreninga: [0, 1, 2, 3, 4, 5, 6], tjedniOdmora: ['2026-12-28'] }));
    expect([s.liga, s.divizija, s.xp]).toEqual([0, 0, 0]);
    const odmor = rangLige(ulaz([{ dan: '2026-12-21', xp: 100 }], '2027-01-03T10:00:00', { daniTreninga: [0, 1, 2, 3, 4, 5, 6], tjedniOdmora: ['2026-12-21', '2026-12-28'] }));
    expect(odmor.xp).toBe(100);
  });

  it('without fixed days, the week is judged on Sunday: each workout under the goal costs 50', () => {
    // Goal 3 a week; week of 21 Dec: one workout of 290 XP, so 2 missed: 290 - 100 = 190.
    const s = rangLige(ulaz([{ dan: '2026-12-22', xp: 290 }], '2026-12-28T10:00:00', { daniTjedno: 3 }));
    expect([s.divizija, s.xp]).toEqual([0, 190]);
    expect(s.kazne).toEqual([{ dan: '2026-12-27', xp: 100 }]);
  });

  it('rest-day activities give XP but are not workouts: they neither fight the boss nor count as trained', () => {
    const t: T[] = [...zaredom('2026-12-21', 5, 200), { dan: '2026-12-27', xp: 40, vrsta: 'oporavak', pr: ['a'] }];
    const s = rangLige(ulaz(t, '2026-12-28T10:00:00'));
    expect(s.boss).toMatchObject({ treninga: 0, pr: [] });
  });

  it('Dragon I has no top: the XP keeps adding up', () => {
    const s = { liga: 7, divizija: 2 };
    expect(bodoviZa(s.liga, s.divizija, 5000)).toBe(bodoviZa(7, 2, 0) + 5000);
  });

  it('seasons: the first runs to 1 July 2027, then half-years from 1 January and 1 July', () => {
    expect(sezonaZa(new Date('2027-03-01T12:00:00')).broj).toBe(1);
    const s2 = sezonaZa(new Date('2027-07-01T00:30:00'));
    expect([s2.broj, s2.od.getMonth(), s2.do.getFullYear(), s2.do.getMonth()]).toEqual([2, 6, 2028, 0]);
    const s3 = sezonaZa(new Date('2028-02-10T12:00:00'));
    expect([s3.broj, s3.od.getFullYear(), s3.od.getMonth()]).toEqual([3, 2028, 0]);
  });

  it('the reset halves your league, rounded up: Dragon → Eagle, Lion → Eagle, Snake → Mouse', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(ligaNakonReseta)).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('every season as it ended, the running one last', () => {
    const t = [...zaredom('2027-01-04', 7, 300, (k) => (k === 3 ? ['bench'] : [])), { dan: '2027-09-01', xp: 200 }];
    const sve = sveSezone(ulaz(t, '2028-02-01T12:00:00'));
    expect(sve.map((s) => [s.sezona.broj, s.xpSezone])).toEqual([[1, 2100], [2, 200], [3, 0]]);
    expect(sve[0].liga).toBeGreaterThan(0);
    // What the first season ended with is what it stood at on its last day.
    expect(sve[0]).toMatchObject({ liga: rangLige(ulaz(t, '2027-06-30T23:59:00')).liga, bodovi: rangLige(ulaz(t, '2027-06-30T23:59:00')).bodovi });
    expect(sve[2]).toEqual(rangLige(ulaz(t, '2028-02-01T12:00:00')));
  });

  it('a new season starts at the reset league, division III, 0, and XP before it belongs to the old season', () => {
    // Climb to Snake in season 1, then the reset on 1 July 2027: Snake → Mouse.
    const t = zaredom('2026-12-21', 4, 300, (k) => (k === 3 ? ['a'] : []));
    const s = rangLige(ulaz([...t, { dan: '2027-07-02', xp: 120 }], '2027-07-03T10:00:00'));
    expect([s.sezona.broj, s.pocetnaLiga, s.liga, s.divizija, s.xp, s.xpSezone]).toEqual([2, 0, 0, 0, 120, 120]);
  });

  it('each league asks more XP per division', () => {
    for (let l = 1; l < VELICINA_DIVIZIJE.length; l++) expect(VELICINA_DIVIZIJE[l]).toBeGreaterThan(VELICINA_DIVIZIJE[l - 1]);
  });

  it('someone who joined today missed nothing before today', () => {
    const svi = { daniTreninga: [0, 1, 2, 3, 4, 5, 6] };
    expect(rangLige(ulaz([], '2027-01-10T10:00:00', { ...svi, pocetak: '2027-01-09T20:00:00' })).kazne.map((k) => k.dan)).toEqual(['2027-01-09']);
    // Any day: the week they joined in isn't judged, the first full one is.
    const s = rangLige(ulaz([{ dan: '2027-01-08', xp: 250 }], '2027-01-19T10:00:00', { daniTjedno: 3, pocetak: '2027-01-07T10:00:00' }));
    expect(s.kazne).toEqual([{ dan: '2027-01-17', xp: 150 }]);
  });

  it('a new schedule counts from the day it was set, never backwards', () => {
    const t = [{ dan: '2026-12-21', xp: 280 }, { dan: '2026-12-23', xp: 200 }, { dan: '2026-12-25', xp: 200 }];
    // Monday, Wednesday, Friday all done; on Saturday the days change to Tuesday and Thursday.
    const rasporedi = [{ od: '', dani: [0, 2, 4], tjedno: 3 }, { od: '2026-12-26', dani: [1, 3], tjedno: 2 }];
    expect(rangLige(ulaz(t, '2026-12-28T10:00:00', { daniTreninga: [1, 3], daniTjedno: 2, rasporedi })).kazne).toEqual([]);
    expect(rangLige(ulaz(t, '2026-12-30T10:00:00', { daniTreninga: [1, 3], daniTjedno: 2, rasporedi })).kazne).toEqual([{ dan: '2026-12-29', xp: 50 }]);
    // A higher weekly goal set in the middle of a week waits for the next one.
    const cilj = [{ od: '', dani: null, tjedno: 3 }, { od: '2026-12-25', dani: null, tjedno: 6 }];
    expect(rangLige(ulaz(t, '2026-12-28T10:00:00', { daniTjedno: 6, rasporedi: cilj })).kazne).toEqual([]);
  });

  it('a bar at 0 has nothing left to lose', () => {
    const s = rangLige(ulaz([{ dan: '2026-12-21', xp: 70 }], '2026-12-25T10:00:00', { daniTreninga: [0, 1, 2, 3, 4, 5, 6] }));
    expect(s.kazne.map((k) => k.xp)).toEqual([50, 20, 0]);
  });

  it('cardio on the day of a missed workout costs nothing', () => {
    // Monday trained, Wednesday cardio instead, Friday nothing.
    const t = [{ dan: '2026-12-21', xp: 280 }];
    const fiksno = { daniTreninga: [0, 2, 4], daniTjedno: 3, kardioDani: ['2026-12-23'] };
    expect(rangLige(ulaz(t, '2026-12-26T10:00:00', fiksno)).kazne).toEqual([{ dan: '2026-12-25', xp: 50 }]);
    // Any day, 3 a week: one workout and one cardio day, so one is missed; cardio on a day with a workout adds nothing.
    expect(rangLige(ulaz(t, '2026-12-28T10:00:00', { daniTjedno: 3, kardioDani: ['2026-12-21', '2026-12-23'] })).kazne).toEqual([{ dan: '2026-12-27', xp: 50 }]);
  });

  it('which days have cardio: 15 minutes or more, in a finished recovery session', () => {
    const vjezbe = new Map(VJEZBE.map((v) => [v.id, v]));
    const o = (id: number, dan: string, zavrseno: string | undefined = 'da') => ({ id, datum: `${dan}T18:00:00`, zavrseno, vrsta: 'oporavak' as const });
    const s = (treningId: number, vjezbaId: string, min: number) => ({ treningId, vjezbaId, sekunde: min * 60 });
    expect(daniKardija(
      [o(1, '2026-12-21'), o(2, '2026-12-22'), o(3, '2026-12-23'), { ...o(4, '2026-12-24'), zavrseno: undefined }, o(5, '2026-12-25')],
      [s(1, 'walking', 20), s(2, 'incline_walk_treadmill', 14), s(3, 'cat_cow', 30), s(4, 'walking', 40), s(5, 'treadmill_running', 15)], vjezbe
    )).toEqual(['2026-12-21', '2026-12-25']);
  });
});
