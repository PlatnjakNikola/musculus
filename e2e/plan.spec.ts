import { expect, type Page } from '@playwright/test';
import { potvrdjuj, prvaPitanja, test } from './pomoc';

// The plan and its days, and what comes in from other apps.

// The quote of the day has its own test.
test.beforeEach(({ context }) => context.addInitScript(() => {
  const d = new Date();
  localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
}));

type Red = Record<string, any>;
const tablica = (page: Page, ime: string) => page.evaluate(async (t) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const redovi = await new Promise<Red[]>((r) => { const z = db.transaction(t).objectStore(t).getAll(); z.onsuccess = () => r(z.result); });
  db.close();
  return redovi;
}, ime) as Promise<Red[]>;
const profil = async (page: Page) => (await tablica(page, 'profil'))[0];

/** Fields of the profile as if they had been set before, and finished workouts on days counted from this Monday. */
const upisi = (page: Page, promjene: Red, treninzi: number[] = []) => page.evaluate(async ([promjene, dani]) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const tx = db.transaction(['treninzi', 'serije', 'profil'], 'readwrite');
  const p = tx.objectStore('profil').get('ja');
  p.onsuccess = () => tx.objectStore('profil').put({ ...p.result, ...promjene });
  dani.forEach((k, i) => {
    const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + k); d.setHours(18, 0, 0, 0);
    tx.objectStore('treninzi').add({ id: 900 + i, datum: d.toISOString(), zavrseno: new Date(d.getTime() + 3600e3).toISOString(), danNaziv: 'Old', izPlana: false, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true });
    tx.objectStore('serije').add({ treningId: 900 + i, vjezbaId: 'bench', redni: 1, kg: 60, ponavljanja: 8, zagrijavanje: false, datum: d.toISOString() });
  });
  await new Promise((r) => { tx.oncomplete = r; });
  db.close();
}, [promjene, treninzi] as const);

const spremi = (page: Page) => page.getByRole('button', { name: 'Save and start' });
const odabrani = (page: Page) => page.getByRole('group', { name: 'Training days' }).locator('[aria-pressed=true]');

test('a program with two workouts for three days keeps Monday, Wednesday and Friday', async ({ page }) => {
  await potvrdjuj(page);
  await prvaPitanja(page);
  await upisi(page, { daniTreninga: [0, 2, 4] });
  await page.goto('/programi');
  await page.getByRole('button', { name: /StrongLifts/ }).click();
  await page.getByRole('button', { name: 'Start this program' }).click();
  await page.waitForURL('**/plan?novi=1');
  await page.locator('#tjedan-plana').fill('1');
  await expect(odabrani(page)).toHaveText(['Mon', 'Wed', 'Fri']);
  await spremi(page).click();
  await expect(page.getByRole('status').filter({ hasText: 'Plan saved' })).toBeVisible();
  expect(await profil(page)).toMatchObject({ daniTjedno: 3, daniTreninga: [0, 2, 4] });

  await test.step('days saved wrong before stay as they are, with a word on it, and nothing to save', async () => {
    await upisi(page, { daniTreninga: [0, 3] });
    await page.goto('/plan');
    await expect(odabrani(page)).toHaveText(['Mon', 'Thu']);
    await expect(page.getByText('This program is done 3 days a week, its 2 workouts taking turns. You have 2 days picked.')).toBeVisible();
    await expect(spremi(page)).toHaveCount(0);
    // Changing one exercise saves that, not other days.
    await page.locator('.popis-red').first().click();
    await page.getByLabel('Sets', { exact: true }).fill('4');
    await page.getByRole('button', { name: 'Done' }).click();
    await spremi(page).click();
    await expect.poll(async () => (await tablica(page, 'plan'))[0].dani[0].vjezbe[0].serije).toBe(4);
    expect((await profil(page)).daniTreninga).toEqual([0, 3]);
  });

  await test.step('a day emptied by hand is left out, and a plan of nothing can\'t be saved', async () => {
    await page.goto('/plan');
    const makni = async (dan: number) => {
      const redovi = page.locator(`li[data-dan="${dan}"]`);
      await expect(redovi.first()).toBeVisible();
      for (let n = await redovi.count(); n > 0; n--) {
        await redovi.first().locator('.popis-red').click();
        await page.getByRole('button', { name: 'Remove from plan' }).click();
        await expect(redovi).toHaveCount(n - 1);
      }
    };
    await makni(0);
    await expect(page.getByText('No exercises: this day is left out when you save.')).toHaveCount(1);
    await makni(1);
    await expect(page.getByRole('alert')).toHaveText('Add an exercise to at least one day.');
    await expect(spremi(page)).toBeDisabled();
  });
});

test('going down to three days takes the fixed days down with it, to the ones trained on', async ({ page }) => {
  await potvrdjuj(page);
  await prvaPitanja(page);
  await page.goto('/plan');
  await page.getByLabel('Weekly schedule').selectOption({ label: 'Push, Pull, Legs + Upper and Lower, 5 days' });
  await spremi(page).click();
  await expect.poll(async () => (await tablica(page, 'plan'))[0].splitId).toBe('pplul5');
  // Monday to Friday, and for three weeks only Tuesday, Thursday and Friday happened.
  await upisi(page, { daniTreninga: [0, 1, 2, 3, 4], splitBrojiOd: '2020-01-01T00:00:00.000Z' }, [-21, -14, -7].flatMap((k) => [k + 1, k + 3, k + 4]));
  await page.goto('/');
  await page.getByRole('button', { name: 'Go to 3 days' }).click();
  await expect(page.getByText('Fewer days might fit better')).toHaveCount(0);
  expect(await profil(page)).toMatchObject({ daniTjedno: 3, daniTreninga: [1, 3, 4] });
});

test('a workout that arrives while Today is open moves it to the next day of the plan', async ({ page, context }) => {
  await prvaPitanja(page);
  // Without a name to greet, the title is the workout itself.
  const naslov = page.locator('.dan-ime');
  await expect(naslov).toHaveText('Full body A');
  // Another tab stands in for the other phone: what it writes reaches this one by itself.
  const drugi = await context.newPage();
  await drugi.goto('/povijest/novi');
  await drugi.getByRole('button', { name: 'Full body A' }).click();
  const jucer = new Date(); jucer.setDate(jucer.getDate() - 1);
  await drugi.locator('input[type=date]').fill(`${jucer.getFullYear()}-${String(jucer.getMonth() + 1).padStart(2, '0')}-${String(jucer.getDate()).padStart(2, '0')}`);
  for (const i of [0, 1]) await drugi.locator('main input[inputmode]').nth(i).fill('10');
  await drugi.getByRole('button', { name: 'Save workout' }).click();
  await drugi.waitForURL(/\/povijest\/\d+$/);
  await expect(naslov).toHaveText('Full body B');
  // A day picked by hand stays picked.
  await page.getByRole('button', { name: /^Not .+ today\?$/ }).click();
  await page.getByRole('button', { name: 'Full body C', exact: true }).click();
  await expect(naslov).toHaveText('Full body C');
});

const strong = { name: 'strong.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps\n2024-11-29 18:05:12,Push,45m,Bench Press (Barbell),1,225,5\n') };

test('a plan saved as CSV by Excel in Croatian comes in whole', async ({ page }) => {
  await prvaPitanja(page);
  await page.goto('/uvoz');
  const cp1250: Record<string, number> = { ž: 0x9e, Č: 0xc8, č: 0xe8 };
  const excel = 'Dan;Vježba;Serije;Ponavljanja\r\nPonedjeljak;Čučanj;5;5\r\nPonedjeljak;Potisak s ravne klupe;4;8-10\r\nČetvrtak;Mrtvo dizanje;3;5\r\n';
  await page.locator('main input[type=file]').setInputFiles({ name: 'plan.csv', mimeType: 'text/csv', buffer: Buffer.from([...excel].map((c) => cp1250[c] ?? c.charCodeAt(0))) });
  await expect(page.getByText('2 days, 3 exercises. Everything matched.')).toBeVisible();
  await expect(page.locator('li .popis-red span.stup > span:not(.mali)')).toHaveText(['Squat (Barbell)', 'Bench Press (Barbell)', 'Deadlift (Barbell)']);
});

test('someone who picked lbs gets a Strong file read in lbs, from the first questions on', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByRole('button', { name: 'lbs', exact: true }).click();
  await page.getByLabel('Bodyweight (lbs)').fill('185');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox', { name: 'Muscle' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /I already have my own plan/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.locator('main input[type=file]').setInputFiles(strong);
  await expect(page.getByRole('button', { name: 'Weights in lbs' })).toHaveAttribute('aria-pressed', 'true');
});

test('a history from another app: the unit of the app to start with, and dates it can\'t read are counted', async ({ page }) => {
  await prvaPitanja(page);
  await upisi(page, { jedinica: 'lbs' });
  await page.goto('/postavke/uvoz');
  const csv = page.locator('input[data-datoteka=csv]');
  await expect(page.getByRole('button', { name: 'File in lbs' })).toHaveAttribute('aria-pressed', 'true');
  await csv.setInputFiles(strong);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Imported: 1 workout, 1 set.')).toBeVisible();
  expect(Math.round((await tablica(page, 'serije'))[0].kg)).toBe(102);

  const hevy = (...mjeseci: string[]) => Buffer.from(['title,start_time,end_time,exercise_title,set_index,set_type,weight_kg,reps',
    ...mjeseci.map((m) => `Push,"10 ${m} 2024, 18:05","10 ${m} 2024, 19:00",Bench Press (Barbell),0,normal,80,5`)].join('\n'));
  await csv.setInputFiles({ name: 'hevy.csv', mimeType: 'text/csv', buffer: hevy('Xyz') });
  await expect(page.getByText("The dates in this Hevy file can't be read. Set Hevy to English and export again.")).toBeVisible();
  await csv.setInputFiles({ name: 'hevy.csv', mimeType: 'text/csv', buffer: hevy('ene', 'dic', 'Xyz') });
  await expect(page.getByText("Hevy: 2 workouts, 2 sets, weights in kg. Left out: 1 set with a date that can't be read.")).toBeVisible();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText("Imported: 2 workouts, 2 sets. Left out: 1 set with a date that can't be read.")).toBeVisible();
  expect((await tablica(page, 'serije')).map((s) => s.kg)).toEqual([expect.any(Number), 80, 80]);
});

test('a long name or a long exercise pushes nothing off a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await prvaPitanja(page);
  await upisi(page, { ime: 'Aleksandrovichenko' });
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('vlastiteVjezbe', 'readwrite');
    tx.objectStore('vlastiteVjezbe').put({ id: 'v_dugo', naziv: 'Superlongcustomexercisenamewithoutspaces', kategorija: 'ostalo', misic: 'biceps', tip: 'kg', oprema: 'bucice', opterecuje: [], standard: null, faktor: 1, vlastita: true });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  });
  const desno = (e: Element) => Math.round(e.getBoundingClientRect().right);
  await page.goto('/');
  expect(await page.getByRole('link', { name: /^Strength rank/ }).evaluate(desno)).toBeLessThanOrEqual(320);
  await page.goto('/profil');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Aleksandrovichenko');
  expect(await page.getByRole('heading', { level: 1 }).evaluate(desno)).toBeLessThanOrEqual(320);
  await page.goto('/postavke/vjezbe');
  expect(await page.getByRole('button', { name: /^Delete Superlong/ }).evaluate(desno)).toBeLessThanOrEqual(320);
});
