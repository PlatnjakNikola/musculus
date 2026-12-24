import { describe, expect, it } from 'vitest';
import { VJEZBE } from '../data/vjezbe';
import { trajanjePlana } from './plan';
import { novaVjezba, procitajPlan, procitajRed, pronadiVjezbu, SIGURNO, uPlan } from './uvozPlana';

const id = (naziv: string) => {
  const v = VJEZBE.find((x) => x.naziv === naziv);
  if (!v) throw new Error(naziv);
  return v.id;
};
const pogodak = (naziv: string) => pronadiVjezbu(naziv, VJEZBE);
const procitaj = (t: string) => procitajPlan(t, VJEZBE);
/** Days as "name: exercise sets×reps, …" to compare at a glance. */
const ukratko = (t: string) => procitaj(t).dani.map((d) => `${d.naziv}: ${d.vjezbe.map((v) => `${v.naziv} ${v.serije}x${v.sekunde ? `${v.sekunde}s` : v.repMin === v.repMax ? v.repMin : `${v.repMin}-${v.repMax}`}`).join(', ')}`);

describe('reading one line', () => {
  it('reads sets, reps, time, rest, effort and percentage, and leaves the name', () => {
    expect(procitajRed('Bench press 4x8-10')).toMatchObject({ naziv: 'Bench press', serije: 4, repMin: 8, repMax: 10 });
    expect(procitajRed('1. Squat – 5 × 5 @ 100 kg, rest 3 min')).toMatchObject({ naziv: 'Squat', serije: 5, repMin: 5, repMax: 5, odmor: 180 });
    expect(procitajRed('Hip thrust 3 sets of 10 reps')).toMatchObject({ naziv: 'Hip thrust', serije: 3, repMin: 10 });
    expect(procitajRed('Potisak za ramena 3 serije po 10 ponavljanja')).toMatchObject({ naziv: 'Potisak za ramena', serije: 3, repMin: 10 });
    expect(procitajRed('Plank 3x45s')).toMatchObject({ naziv: 'Plank', serije: 3, sekunde: 45 });
    expect(procitajRed('Leg extension 12, 10, 8')).toMatchObject({ naziv: 'Leg extension', serije: 3, repMin: 8, repMax: 12 });
    expect(procitajRed('Seated leg curl 3x10-12 RIR 2')).toMatchObject({ serije: 3, rpe: 8 });
    // Reps in reserve after the reps never become the reps.
    for (const [red, od, doo, rpe] of [['Bench press 4x6-8 RIR 2', 6, 8, 8], ['Squat 3 x 8 RIR 2', 8, 8, 8], ['Squat 3 x 5 rir 1-2', 5, 5, 9], ['Bench press 4x6-8 2 RIR', 6, 8, 8]] as const) {
      expect(procitajRed(red), red).toMatchObject({ repMin: od, repMax: doo, rpe });
    }
    expect(procitajRed('Back squat 4x5 @75%')).toMatchObject({ naziv: 'Back squat', posto: 75 });
    expect(procitajRed('Dips 3 x AMRAP')).toMatchObject({ naziv: 'Dips', serije: 3, amrap: true });
    expect(procitajRed('Zgibovi 3x max')).toMatchObject({ naziv: 'Zgibovi', serije: 3, amrap: true });
    expect(procitajRed('Squat 4 6-8 2 min')).toMatchObject({ naziv: 'Squat', serije: 4, repMin: 6, repMax: 8, odmor: 120 });
    expect(procitajRed('Bench press 4x8 90s')).toMatchObject({ naziv: 'Bench press', odmor: 90 });
    expect(procitajRed('Iskoraci 3x12 po nozi')).toMatchObject({ naziv: 'Iskoraci', serije: 3, repMin: 12 });
    expect(procitajRed('A2. Chest supported row 4x8')).toMatchObject({ naziv: 'Chest supported row', grupa: 'a' });
    expect(procitajRed('- **Bench press** – 4 × 8–10')).toMatchObject({ naziv: 'Bench press', serije: 4, repMin: 8, repMax: 10 });
    expect(procitajRed('Day 1 Push')).toMatchObject({ imaShemu: false });
  });
});

describe('matching exercise names', () => {
  it('finds the library exercise from English, shorthand and Croatian', () => {
    const slucajevi: [string, string][] = [
      ['Bench press', 'Bench Press (Barbell)'],
      ['Incline DB press', 'Incline Bench Press (Dumbbell)'],
      ['Pull-ups', 'Pull-Up'],
      ['Chin ups', 'Chin-Up'],
      ['RDL', 'Romanian Deadlift (Barbell)'],
      ['OHP', 'Overhead Press (Barbell)'],
      ['Lat pull downs', 'Lat Pulldown (Cable)'],
      ['Tricep pushdown', 'Triceps Pushdown (Cable)'],
      ['Skullcrushers', 'Skull Crusher (EZ Bar)'],
      ['EZ bar curl', 'Biceps Curl (EZ Bar)'],
      ['Cable crossover', 'Chest Fly (Cable)'],
      ['Rows', 'Bent Over Row (Barbell)'],
      ['Hammer curls', 'Hammer Curl (Dumbbell)'],
      ['Seated cable row', 'Seated Row (Cable)'],
      ['Smith machine squat', 'Squat (Smith Machine)'],
      ['Potisak s klupe', 'Bench Press (Barbell)'],
      ['Čučanj', 'Squat (Barbell)'],
      ['Rumunjsko mrtvo dizanje', 'Romanian Deadlift (Barbell)'],
      ['Mrtvo dizanje', 'Deadlift (Barbell)'],
      ['Zgibovi', 'Pull-Up'],
      ['Sklekovi', 'Push-Up'],
      ['Iskoraci s bučicama', 'Lunge (Dumbbell)'],
      ['Potisak za ramena s bučicama', 'Shoulder Press (Dumbbell)'],
      ['Podizanje nogu u visu', 'Hanging Leg Raise'],
      ['Bočni plank', 'Side Plank'],
      ['Nožna preša', 'Leg Press (Machine)'],
      ['Veslanje bučicom', 'One-Arm Row (Dumbbell)'],
      ['Veslanje u pretklonu sa šipkom', 'Bent Over Row (Barbell)'],
      ['Bench Press (Barbell)', 'Bench Press (Barbell)'],
      ['Bnech press', 'Bench Press (Barbell)']
    ];
    for (const [ulaz, naziv] of slucajevi) {
      const p = pogodak(ulaz);
      expect([ulaz, p.vjezba?.naziv]).toEqual([ulaz, naziv]);
      expect(p.sigurnost, ulaz).toBeGreaterThanOrEqual(SIGURNO);
    }
  });

  it('picks the Bulgarian split squat only when it is named', () => {
    expect(pogodak('Split squat').vjezba?.naziv).not.toMatch(/Bulgarian/);
    expect(pogodak('Squat').vjezba?.naziv).not.toMatch(/Bulgarian/);
    expect(pogodak('Bulgarian split squat').vjezba?.naziv).toMatch(/Bulgarian/);
    expect(pogodak('Bugarski čučanj s bučicama').vjezba?.naziv).toBe('Bulgarian Split Squat (Dumbbell)');
  });

  it('says when nothing fits, and flags a guess', () => {
    expect(pogodak('Quantum yodelling').vjezba).toBeNull();
    expect(pogodak('Jumping jacks').vjezba?.id).toBe('jumping_jacks');
    expect(pogodak('Farmer walk').vjezba?.id).toBe('farmers_carry');
    const vreca = pogodak('Sandbag carry');
    expect(vreca.vjezba).not.toBeNull();
    expect(vreca.sigurnost).toBeLessThan(SIGURNO);
  });
});

describe('reading a plan', () => {
  it('reads notes with days, and a day name on its own line', () => {
    expect(ukratko(`Day 1 Push
Bench press 4x8-10
Lateral raises 3 x 15

Day 2 Pull
Pull-ups 4x6-8
Face pulls 3x15`)).toEqual(['Day 1 Push: Bench press 4x8-10, Lateral raises 3x15', 'Day 2 Pull: Pull-ups 4x6-8, Face pulls 3x15']);
  });

  it('puts exercises before any day name into Day 1, and gives plain names 3 × 8–12', () => {
    const r = procitaj('Squat 5x5\nLeg press\nPlank');
    expect(r.dani.map((d) => d.naziv)).toEqual(['Day 1']);
    expect(r.dani[0].vjezbe[1]).toMatchObject({ naziv: 'Leg press', serije: 3, repMin: 8, repMax: 12, zadano: true });
  });

  it('reads sets and reps written under the name, and A1/A2 as a superset', () => {
    const r = procitaj(`Upper A
A1. Bench Press
4 x 6-8
A2. Chest supported row
4 x 8-10
B1) Seated DB shoulder press 3x10
C. Cable fly 2x15`);
    expect(r.dani[0].vjezbe.map((v) => [v.naziv, v.serije, !!v.uz])).toEqual([
      ['Bench Press', 4, false], ['Chest supported row', 4, true], ['Seated DB shoulder press', 3, false], ['Cable fly', 2, false]
    ]);
  });

  it('reads a workout shared as text from Hevy or Strong', () => {
    const r = procitaj(`Push Day
Tuesday, Dec 3, 2024 at 6:12pm

Bench Press (Barbell)
Set 1: 60 kg x 10
Set 2: 80 kg x 8
Set 3: 80 kg x 7

Plank
Set 1: 0:45

@hevyapp
https://hevy.com/workout/abc`);
    expect(r.dani).toHaveLength(1);
    expect(r.dani[0].naziv).toBe('Push Day');
    expect(r.dani[0].vjezbe[0]).toMatchObject({ naziv: 'Bench Press (Barbell)', serije: 3, repMin: 7, repMax: 10 });
    expect(r.dani[0].vjezbe[1]).toMatchObject({ naziv: 'Plank', serije: 1, sekunde: 45 });
    expect(r.preskoceno).toEqual([]);
  });

  it('reads cells pasted from Excel or Google Sheets, with a header and the day only on its first row', () => {
    const r = procitaj(`Day\tExercise\tSets\tReps\tRest
Day 1\tBench press\t4\t8-10\t90
\tCable crossover\t3\t15\t45
Day 2\tDeadlift\t3\t5\t3
\tLat pulldown\t3\t10\t90`);
    expect(r.izvor).toBe('tablica');
    expect(ukratko(`Day\tExercise\tSets\tReps
Day 1\tBench press\t4\t8-10
\tCable crossover\t3\t15
Day 2\tDeadlift\t3\t5`)).toEqual(['Day 1: Bench press 4x8-10, Cable crossover 3x15', 'Day 2: Deadlift 3x5']);
    expect(r.dani[0].vjezbe[0].odmor).toBe(90);
    expect(r.dani[1].vjezbe[0].odmor).toBe(180);
  });

  it('reads pasted cells without a header', () => {
    expect(ukratko(`Day 1 - Upper\t\t
Bench press\t4\t6-8
OHP\t3\t8-10
\t\t
Day 2 - Lower\t\t
Front squat\t4\t6`)).toEqual(['Day 1 - Upper: Bench press 4x6-8, OHP 3x8-10', 'Day 2 - Lower: Front squat 4x6']);
  });

  it('reads a CSV file with a header', () => {
    expect(procitajPlan('Exercise;Sets;Reps\nBench press;4;8\nSquat;3;5', VJEZBE, { datoteka: 'plan.csv' }).dani[0].vjezbe.map((v) => v.naziv)).toEqual(['Bench press', 'Squat']);
  });

  it('reads text copied from a PDF: columns, a header row, and only the first week', () => {
    const r = procitaj(`TRAINING PROGRAM – COACH MARKO
Week 1
Workout A
Exercise Sets Reps Rest
Squat 4 6-8 2 min
Bench Press 4 8 90s
Workout B
Deadlift 3 5 3 min
Week 2
Workout A
Squat 4 6-8`);
    expect(ukratko(`Workout A
Exercise Sets Reps Rest
Squat 4 6-8 2 min
Workout B
Deadlift 3 5 3 min`)).toEqual(['Workout A: Squat 4x6-8', 'Workout B: Deadlift 3x5']);
    expect(r.dani.map((d) => d.naziv)).toEqual(['Workout A', 'Workout B']);
    expect(r.samoPrviTjedan).toBe(true);
    expect(r.preskoceno).toEqual([]);
  });

  it('leaves out the warm-up, stretching and the coach\'s notes, and says so', () => {
    const r = procitaj(`Warm-up:
5 min bike
arm circles

Day 1
Squat 3x8
Focus on slow negatives and keep your core tight.
Leg curl 3x12

Stretching
Hamstring stretch 2x30s`);
    expect(r.dani[0].vjezbe.map((v) => v.naziv)).toEqual(['Squat', 'Leg curl']);
    expect(r.preskoceno).toEqual(['Warm-up:', '5 min bike', 'arm circles', 'Focus on slow negatives and keep your core tight.', 'Stretching', 'Hamstring stretch 2x30s']);
  });

  it('stops when the same day comes again (a plan written out week after week)', () => {
    const r = procitaj('Push\nBench 3x8\nPull\nRows 3x10\nPush\nBench 3x8');
    expect(r.dani.map((d) => d.naziv)).toEqual(['Push', 'Pull']);
    expect(r.samoPrviTjedan).toBe(true);
  });

  it('keeps every day of a split that uses a name twice, each under a name of its own', () => {
    expect(ukratko('Upper\nBench 4x8\nRow 4x8\n\nLower\nSquat 4x6\n\nUpper\nOverhead press 4x8\nLat pulldown 4x10\n\nLower\nDeadlift 3x5')).toEqual([
      'Upper: Bench 4x8, Row 4x8', 'Lower: Squat 4x6', 'Upper 2: Overhead press 4x8, Lat pulldown 4x10', 'Lower 2: Deadlift 3x5'
    ]);
    // Names that only differ past the length a day's name can have.
    const dugi = procitaj('Upper Body Hypertrophy Workout A\nBench 4x8\nUpper Body Hypertrophy Workout B\nOverhead press 4x8\nLower\nSquat 5x5').dani.map((d) => d.naziv);
    expect(dugi).toEqual(['Upper Body Hypertrophy Workout', 'Upper Body Hypertrophy 2', 'Lower']);
    // Another week with one exercise changed is still another week, and its notes aren't listed as left out.
    const r = procitaj('Push\nBench 3x8\nOHP 3x8\nDips 3x8\nLateral raise 3x15\nPull\nRows 3x10\nPush\nFocus on slow negatives and keep your core tight.\nBench 3x9\nOHP 3x9\nDips 3x9\nCable fly 3x15\nPull\nRows 3x10');
    expect([r.dani.map((d) => d.naziv), r.samoPrviTjedan, r.preskoceno]).toEqual([['Push', 'Pull'], true, []]);
  });

  it('reads a table with the day in every row, with a header it knows, one it doesn\'t, or none', () => {
    const redovi = ['Monday\tBench press\t4\t8-10', 'Monday\tBarbell row\t4\t8', 'Monday\tLateral raise\t3\t15', 'Wednesday\tSquat\t5\t5', 'Wednesday\tLeg curl\t3\t12'];
    for (const zaglavlje of [[], ['Dan\tNaziv vježbe\tSerije\tPonavljanja'], ['Dan\tVježbica\tSerije\tPonavljanja']]) {
      expect(ukratko([...zaglavlje, ...redovi].join('\n')), zaglavlje[0]).toEqual(['Monday: Bench press 4x8-10, Barbell row 4x8, Lateral raise 3x15', 'Wednesday: Squat 5x5, Leg curl 3x12']);
    }
  });

  it('turns a Hevy export into the routine of its latest workouts, with the history alongside', () => {
    const red = (title: string, start: string, ex: string, i: number, type: string, kg: string, reps: string) =>
      `"${title}","${start}","${start}","","${ex}","","","${i}","${type}","${kg}","${reps}","","",""`;
    const csv = [
      '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"',
      red('Push', '1 Sep 2024, 18:00', 'Bench Press (Barbell)', 0, 'normal', '70', '8'),
      red('Push', '25 Nov 2024, 18:00', 'Bench Press (Barbell)', 0, 'warmup', '40', '10'),
      red('Push', '25 Nov 2024, 18:00', 'Bench Press (Barbell)', 1, 'normal', '80', '8'),
      red('Push', '25 Nov 2024, 18:00', 'Bench Press (Barbell)', 2, 'normal', '80', '6'),
      red('Push', '25 Nov 2024, 18:00', 'Cable Wizardry', 0, 'normal', '20', '12'),
      red('Legs', '27 Nov 2024, 18:00', 'Squat (Barbell)', 0, 'normal', '100', '5'),
      red('Old', '1 Sep 2024, 19:00', 'Deadlift (Barbell)', 0, 'normal', '140', '5')
    ].join('\n');
    const r = procitaj(csv);
    expect(r.izvor).toBe('Hevy');
    expect(ukratko(csv)).toEqual(['Push: Bench Press (Barbell) 2x6-8, Cable Wizardry 1x12', 'Legs: Squat (Barbell) 1x5']);
    expect(r.povijest?.treninzi).toHaveLength(4);
  });

  it('finds nothing in text without exercises', () => {
    expect(procitaj('Hello coach, see you on Monday!').dani).toEqual([]);
  });
});

describe('into the app', () => {
  it('adds up an exercise written twice on one day, and a superset needs an exercise before it', () => {
    const s = (naziv: string, serije: number, repMin: number, repMax: number, uz?: boolean) => ({ izvorno: naziv, naziv, serije, repMin, repMax, ...(uz ? { uz } : {}) });
    const plan = uPlan(' Coach plan ', [
      { naziv: 'Heavy', vjezbe: [{ stavka: s('Bench 1x3', 1, 3, 3, true), vjezbaId: 'bench' }, { stavka: s('Bench 3x8', 3, 8, 8), vjezbaId: 'bench' }, { stavka: s('Row', 3, 10, 10, true), vjezbaId: 'veslanje_sipka' }] },
      { naziv: '', vjezbe: [{ stavka: s('Squat', 3, 5, 5), vjezbaId: 'cucanj' }] },
      { naziv: 'Empty', vjezbe: [] }
    ]);
    expect(plan.splitNaziv).toBe('Coach plan');
    expect(plan.dani).toEqual([
      { naziv: 'Heavy', vjezbe: [{ vjezbaId: 'bench', serije: 4, repMin: 3, repMax: 8 }, { vjezbaId: 'veslanje_sipka', serije: 3, repMin: 10, repMax: 10, uz: true }] },
      { naziv: 'Day 2', vjezbe: [{ vjezbaId: 'cucanj', serije: 3, repMin: 5, repMax: 5 }] }
    ]);
  });

  it('never saves two days under one name', () => {
    const vjezbe = [{ stavka: { izvorno: '', naziv: '', serije: 3, repMin: 5, repMax: 5 }, vjezbaId: 'bench' }];
    expect(uPlan('x', [{ naziv: 'Upper', vjezbe }, { naziv: 'upper ', vjezbe }, { naziv: 'Lower', vjezbe }]).dani.map((d) => d.naziv)).toEqual(['Upper', 'upper 2', 'Lower']);
  });

  it('makes an unknown exercise the user\'s own, guessing its muscle, equipment and what is logged', () => {
    const s = (naziv: string, sekunde?: number) => ({ izvorno: naziv, naziv, serije: 3, repMin: 10, repMax: 10, ...(sekunde ? { sekunde } : {}) });
    expect(novaVjezba(s('cable wizardry curl'))).toMatchObject({ id: 'v_cable_wizardry_curl', naziv: 'Cable wizardry curl', misic: 'biceps', oprema: 'kabel', tip: 'kg', standard: null, vlastita: true });
    expect(novaVjezba(s('Jumping jacks'))).toMatchObject({ tip: 'ponavljanja', kategorija: 'ostalo', oprema: 'bez' });
    expect(novaVjezba(s('Wall hold', 30))).toMatchObject({ tip: 'vrijeme' });
    // Sets of it in a history brought along say how it's counted, better than its name does.
    expect(novaVjezba(s('Dragon squat'), [{ vjezba: 'Dragon squat', ponavljanja: 12, zagrijavanje: false }])).toMatchObject({ tip: 'ponavljanja' });
  });

  it('reads every day of a real plan to the library with confidence', () => {
    const r = procitaj(`Ponedjeljak – gornji dio
1. Potisak s klupe 4x8
2. Potisak za ramena s bučicama 3 serije po 10 ponavljanja
3. Zgibovi 3x max
Srijeda – noge
Čučanj 4x6-8, odmor 2 min
Rumunjsko mrtvo dizanje 3x10
Podizanje nogu u visu 3x10`);
    expect(r.dani.map((d) => d.naziv)).toEqual(['Ponedjeljak – gornji dio', 'Srijeda – noge']);
    const ids = r.dani.flatMap((d) => d.vjezbe.map((v) => pogodak(v.naziv).vjezba?.id));
    expect(ids).toEqual([id('Bench Press (Barbell)'), id('Shoulder Press (Dumbbell)'), id('Pull-Up'), id('Squat (Barbell)'), id('Romanian Deadlift (Barbell)'), id('Hanging Leg Raise')]);
    expect(r.dani[1].vjezbe[0].odmor).toBe(120);
  });

  it('guesses the workout length from the sets: about two and a half minutes each', () => {
    const dan = (...serije: number[]) => ({ naziv: 'D', vjezbe: serije.map((n) => ({ vjezbaId: 'bench', serije: n, repMin: 8, repMax: 8 })) });
    expect(trajanjePlana({ dani: [dan(3, 3, 3)] })).toBe(30);
    expect(trajanjePlana({ dani: [dan(4, 4, 3, 3, 3), dan(4, 3, 3, 3, 3)] })).toBe(45);
    expect(trajanjePlana({ dani: [dan(4, 4, 4, 3, 3, 3, 3)] })).toBe(60);
    expect(trajanjePlana({ dani: [dan(5, 5, 4, 4, 4, 4, 4, 3)] })).toBe(75);
  });
});
