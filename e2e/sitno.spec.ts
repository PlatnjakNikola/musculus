import { expect, test } from '@playwright/test';
import { prvaPitanja } from './pomoc';

test('left open overnight, the app wakes up on the new day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-22T19:00:00') });
  await page.addInitScript(() => localStorage.setItem('citat-dana', '2026-12-22'));
  await prvaPitanja(page);
  await expect(page.getByText('Tuesday, 22 December')).toBeVisible();
  await page.getByRole('button', { name: 'Other day' }).click();
  await page.getByRole('button', { name: 'Recovery day', exact: true }).click();
  await expect(page.locator('main .oznaka', { hasText: 'Recovery day' })).toBeVisible();

  await page.clock.setSystemTime(new Date('2026-12-23T07:30:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.clock.runFor(2000);
  // A new day starts with its quote, then the workout, not yesterday's recovery day.
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.clock.runFor(1000);
  await expect(page.getByText('Wednesday, 23 December')).toBeVisible();
  await expect(page.getByText("Today's workout")).toBeVisible();
});

test('a mistyped bodyweight gives its badges back when it is deleted', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
  // A workout from last week with an 80 kg bench: less than bodyweight (85).
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'mjerenja'], 'readwrite');
    const d = new Date(Date.now() - 20 * 864e5).toISOString();
    tx.objectStore('treninzi').add({ id: 1, datum: d, zavrseno: new Date(Date.parse(d) + 3600e3).toISOString(), danNaziv: 'Old', izPlana: false, vjezbe: [{ vjezbaId: 'bench', serije: 1, repMin: 1, repMax: 1 }], zagrijavanje: true, zglobovi: true, istezanje: true });
    tx.objectStore('serije').add({ treningId: 1, vjezbaId: 'bench', redni: 1, kg: 80, ponavljanja: 1, zagrijavanje: false, datum: d });
    // The bodyweight is a 7-day average, so the first one is moved out of it.
    const m = tx.objectStore('mjerenja');
    m.openCursor().onsuccess = (e) => { const c = (e.target as IDBRequest<IDBCursorWithValue | null>).result; if (c) { c.update({ ...c.value, datum: d }); c.continue(); } };
    await new Promise((r) => { tx.oncomplete = r; });
  });
  const znacke = () => page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    return new Promise<string[]>((r) => { const o = db.transaction('znacke').objectStore('znacke').getAllKeys(); o.onsuccess = () => r(o.result as string[]); });
  });
  await page.goto('/napredak');
  await page.getByRole('tab', { name: 'Body' }).click();
  await page.getByRole('button', { name: 'Add measurement' }).click();
  await page.getByLabel('Bodyweight (kg)').fill('45');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(znacke).toContain('kilaza_na_klupi');
  await page.getByRole('button', { name: /^Delete measurement/ }).first().click();
  await page.getByRole('dialog').locator('.potvrda .gumb').first().click();
  await expect.poll(znacke).not.toContain('kilaza_na_klupi');
  // What the workout earned stays.
  expect(await znacke()).toContain('prvi_trening');
});

test('finishing a workout always ends on its summary, on a slow phone too', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
  // The live data says "no workout in progress" just as the summary opens: the workout screen must not send the user home.
  const spor = await page.context().newCDPSession(page);
  for (const [n, usporeno] of [4, 8, 12, 16, 20, 12].entries()) {
    await spor.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await page.evaluate(async (n) => {
      const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
      const tx = db.transaction(['treninzi', 'serije'], 'readwrite');
      const id = 100 + n, u = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
      tx.objectStore('treninzi').add({ id, datum: u(30), danNaziv: 'Bench day', izPlana: false, vjezbe: [{ vjezbaId: 'bench', serije: 1, repMin: 5, repMax: 8 }], zagrijavanje: true, zglobovi: true, istezanje: true });
      tx.objectStore('serije').add({ treningId: id, vjezbaId: 'bench', redni: 1, kg: 60 + 5 * n, ponavljanja: 5, zagrijavanje: false, datum: u(10) });
      await new Promise((r) => { tx.oncomplete = r; });
      db.close();
    }, n);
    await page.goto('/trening');
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await spor.send('Emulation.setCPUThrottlingRate', { rate: usporeno });
    await page.getByRole('button', { name: 'Finish and see points' }).click();
    await page.waitForURL('**/kraj/*');
    await expect(page.getByRole('heading', { name: 'Workout done' }).or(page.getByRole('button', { name: 'Continue' })).first()).toBeVisible();
    await expect(page).toHaveURL(/\/kraj\//);
  }
});
