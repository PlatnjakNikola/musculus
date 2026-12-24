import { expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

/** The workout screen when things don't go by the book: skipping, swapping, quick taps, odd numbers. */

interface S { vjezbaId: string; kg?: number; ponavljanja?: number; sekunde?: number; zagrijavanje?: boolean; ocjena?: string; sipka?: number }
const pv = (vjezbaId: string, serije = 3, x = {}) => ({ vjezbaId, serije, repMin: 8, repMax: 12, ...x });
const serija = (vjezbaId: string, kg: number, ponavljanja: number, x: Partial<S> = {}): S => ({ vjezbaId, kg, ponavljanja, ocjena: 'taman', ...x });

/** An open workout with sets already in it, and one finished a week ago. */
async function otvori(page: Page, vjezbe: ReturnType<typeof pv>[], ove: S[] = [], prosle: S[] = []) {
  await page.evaluate(async ({ vjezbe, ove, prosle }) => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'profil'], 'readwrite');
    const u = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
    const dodaj = (t: object, serije: S[], min: number) => {
      const a = tx.objectStore('treninzi').add(t);
      a.onsuccess = () => serije.forEach((s, i) => tx.objectStore('serije').add({ zagrijavanje: false, ...s, treningId: a.result, redni: i + 1, datum: u(min - i) }));
    };
    const osnova = { izPlana: false, zagrijavanje: true, zglobovi: true, istezanje: false };
    const tjedan = 7 * 24 * 60;
    if (prosle.length) dodaj({ ...osnova, datum: u(tjedan), zavrseno: u(tjedan - 60), danNaziv: 'Last week', vjezbe, xp: 50 }, prosle, tjedan - 5);
    dodaj({ ...osnova, datum: u(25), danNaziv: 'Upper', vjezbe }, ove, 20);
    const p = tx.objectStore('profil').get('ja');
    p.onsuccess = () => tx.objectStore('profil').put({ ...p.result, uputaPrvogTreninga: true, uputaZagrijavanja: true, smithSipka: 20 });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  }, { vjezbe, ove, prosle });
  await page.goto('/trening');
  await expect(page.locator('main h1')).toBeVisible();
}

/** Every set of the open workout, as it is in the database. */
const zapisano = (page: Page) => page.evaluate(async () => {
  const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const sve = <T,>(s: string) => new Promise<T[]>((r) => { const o = db.transaction(s).objectStore(s).getAll(); o.onsuccess = () => r(o.result as T[]); });
  const [treninzi, serije] = [await sve<{ id: number; zavrseno?: string }>('treninzi'), await sve<S & { treningId: number }>('serije')];
  db.close();
  const id = treninzi.find((t) => !t.zavrseno)!.id;
  return serije.filter((s) => s.treningId === id);
});
const naslov = (page: Page) => page.locator('main h1');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
});

test('on a Smith machine, last time\'s total goes into the boxes as plates and bar, not twice', async ({ page }) => {
  await otvori(page, [pv('lateralno'), pv('smith_kosi')], [], [serija('smith_kosi', 50, 8, { sipka: 20 })]);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByRole('button', { name: /^Use last time/ }).click();
  await expect(page.getByLabel(/^Plates/)).toHaveValue('30');
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: /^Finish set/ }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[50, 20]]);
});

test('an exercise skipped today isn\'t asked for again, unless a set of it is done after all', async ({ page }) => {
  await otvori(page, [pv('lateralno', 1), pv('biceps', 1), pv('triceps_kabel', 1)]);
  const preskoci = async () => {
    await page.getByRole('button', { name: 'Something hurts?' }).click();
    await page.getByRole('button', { name: 'Skip this exercise today' }).click();
  };
  const odradi = async () => {
    await page.getByLabel(/^Weight/).fill('10');
    await page.getByLabel('Reps', { exact: true }).fill('10');
    await page.getByRole('button', { name: 'Just right' }).click();
    await page.getByRole('button', { name: /^Finish set/ }).click();
  };
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await page.getByRole('button', { name: /show all$/ }).click();
  await expect(page.getByRole('dialog').getByText('Skipped')).toHaveCount(2);
  await page.keyboard.press('Escape');
  // Left and opened again: still skipped.
  await page.reload();
  // The skipped one done after all counts, and the workout then ends without the other.
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await odradi();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await odradi();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
});

test('stretching opened by accident goes back to the workout', async ({ page }) => {
  await otvori(page, [pv('bench')], [serija('bench', 60, 8)]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Finish set/ })).toBeVisible();
});

test('swapped after two sets, the exercise keeps them and the new one takes the rest', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4), pv('biceps')], [serija('lateralno', 10, 12), serija('lateralno', 10, 11)]);
  await page.getByRole('button', { name: 'More for this exercise' }).click();
  await page.getByRole('button', { name: 'Swap exercise' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Lateral Raise \(Cable\)/ }).first().click();
  await expect(naslov(page)).toHaveText('Lateral Raise (Cable)');
  await page.getByRole('button', { name: /show all$/ }).click();
  await expect(page.getByRole('dialog').locator('.popis-red')).toHaveText([/Lateral Raise \(Dumbbell\)2\/2/, /Lateral Raise \(Cable\)0\/2/, /Biceps Curl \(Dumbbell\)0\/3/]);
});

test('warm-up sets: a quick double tap logs one, and a circle ticks its own row', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 10), serija('bench', 100, 10), serija('bench', 100, 9)]);
  const krugovi = page.getByRole('button', { name: /^Done: warm-up/ });
  await expect(krugovi).toHaveCount(3);
  const drugi = (await krugovi.nth(1).getAttribute('aria-label'))!;
  await krugovi.nth(1).click();
  await expect(krugovi).toHaveCount(2);
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: drugi })).toHaveCount(0);
  // Taps in the same breath: before the first one is even on screen, and just after.
  await page.getByRole('button', { name: /^Finish warm-up set/ }).evaluate((g: HTMLElement) => { g.click(); for (const ms of [0, 30, 250]) setTimeout(() => g.click(), ms); });
  await expect(krugovi).toHaveCount(1);
  await page.waitForTimeout(600);
  expect((await zapisano(page)).map((s) => [s.ponavljanja, s.zagrijavanje])).toEqual([[5, true], [10, true]]);
});

test('a workout of cardio only goes straight to the finish, without an empty stretching screen', async ({ page }) => {
  await otvori(page, [{ vjezbaId: 'treadmill_running', serije: 1, repMin: 1200, repMax: 3600 }]);
  await page.getByLabel('Minutes').fill('25');
  await page.getByRole('button', { name: /^Finish set/ }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toBeVisible();
});

test('one more set today changes neither the advice nor the suggested weight', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [], [serija('lateralno', 10, 12), serija('lateralno', 10, 12), serija('lateralno', 10, 12)]);
  const savjet = page.locator('.savjet-red');
  const prije = await savjet.innerText();
  expect(prije).toContain('every set hit 12');
  await page.getByRole('button', { name: 'Add a set' }).click();
  await expect(page.locator('table.serije tbody tr')).toHaveCount(4);
  await expect(savjet).toHaveText(prije);
});

test('impossible numbers say why, also in a warm-up set, and a rating can be taken off a saved set', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 8)]);
  await page.getByLabel(/^Weight/).fill('6250');
  await expect(page.getByRole('alert')).toHaveText(/can't be right/);
  await expect(page.getByRole('button', { name: /^Finish warm-up set/ })).toBeDisabled();
  await page.getByLabel(/^Weight/).fill('');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel(/^Weight/).fill('60');
  await page.getByLabel('Reps', { exact: true }).fill('120');
  await expect(page.getByRole('alert')).toHaveText('Up to 100 reps in one set.');
  await page.getByLabel('Reps', { exact: true }).fill('12');
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: /^Finish set/ }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['tesko']);
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: 'Save change' }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena ?? null)).toEqual([null]);
});

test('a warm-up written in Settings is kept when the screen closes with the cursor still in it', async ({ page }) => {
  await page.goto('/postavke');
  await page.locator('a[href="/postavke/zagrijavanje"]').click();
  await page.getByLabel('General warm-up').fill('10 min rowing');
  // Android's back button and gesture: no tap anywhere else first.
  await page.evaluate(() => history.back());
  await expect(page).not.toHaveURL(/zagrijavanje/);
  await page.goto('/postavke/zagrijavanje');
  await expect(page.getByLabel('General warm-up')).toHaveValue('10 min rowing');
});
