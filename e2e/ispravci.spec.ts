import { expect, type Page } from '@playwright/test';
import { odradjen, prvaPitanja, test } from './pomoc';

// Mistakes in what was logged: a typo caught before it is saved, a finished workout corrected, a forgotten one written
// down, one too short to count, and a screen that breaks.
test.use({ viewport: { width: 384, height: 830 } });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
});

const snimi = async (page: Page, ime: string) => { if (process.env.SNIMKE) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.SNIMKE}/${ime}.png` }); } };

test('a typo asks before it is saved, and a short workout says it does not count', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 2, 73.5);
  await page.goto('/');
  await page.getByRole('button', { name: 'Other day' }).click();
  await page.getByRole('button', { name: 'Free workout' }).click();
  await page.getByRole('button', { name: /Start empty/ }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('button', { name: 'Add exercise' }).first().click();
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  const okay = page.getByRole('button', { name: 'Okay' });
  await expect(okay.or(page.locator('.serije')).first()).toBeVisible();
  if (await okay.isVisible()) await okay.click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();

  const upisi = async (kg: string) => {
    await page.getByLabel(/^Weight/).fill(kg);
    await page.getByLabel('Reps', { exact: true }).fill('8');
    await page.locator('.napor-kutija .cip').nth(1).click();
    await page.getByRole('button', { name: /^Save \d/ }).click();
  };
  await upisi('735');
  const pitanje = page.getByRole('dialog', { name: '735 kg?' });
  await expect(pitanje).toContainText('Your heaviest so far is 73.5 kg');
  await snimi(page, 'tipfeler');
  // Fix it: back to the numbers as typed, nothing saved.
  await pitanje.getByRole('button', { name: 'Fix it' }).click();
  await expect(page.getByLabel(/^Weight/)).toHaveValue('735');
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await pitanje.getByRole('button', { name: 'I meant 73.5 kg × 8' }).click();
  await expect(pitanje).toHaveCount(0);
  await expect(page.getByText('735 × 8')).toHaveCount(0);
  await expect(page.getByText(/^73\.5 × 8/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Skip stretching' }).click();
  await expect(page.getByText(/Under 15 minutes: no XP/)).toBeVisible();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  while (!(await page.getByRole('heading', { name: 'Workout done' }).isVisible())) await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/No points: under 15 minutes/)).toBeVisible();
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByText(/Short one saved/)).toBeVisible();
  await expect(page.getByText('Done for today')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await snimi(page, 'prekratak');
});

test('a finished workout can be corrected, and a forgotten one written down', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 2, 73.5);
  await odradjen(page, 1, 450);
  await page.goto('/povijest');
  await page.getByRole('link', { name: /Bench day/ }).first().click();
  await page.getByRole('link', { name: 'Edit sets' }).click();
  await page.waitForURL('**/uredi');
  const kg = page.getByRole('textbox', { name: /weight in kg/ });
  await expect(kg).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await kg.nth(0).fill('');
  await expect(page.getByText(/1 set with something missing/)).toBeVisible();
  await kg.nth(0).fill('75');
  await kg.nth(1).fill('1750');
  await expect(page.getByText(/1 set with something missing/)).toBeVisible();
  await kg.nth(1).fill('440');
  await page.getByRole('button', { name: 'Save changes' }).click();
  // The other set still looks like a typo.
  await page.getByRole('dialog', { name: '440 kg?' }).getByRole('button', { name: 'Fix it' }).click();
  await kg.nth(1).fill('77,5');
  await page.getByRole('button', { name: 'Add set' }).click();
  await expect(kg).toHaveCount(3);
  await expect(kg.nth(2)).toHaveValue('77,5');
  await snimi(page, 'uredi-trening');
  await page.getByRole('button', { name: /^Delete Bench Press \(Barbell\), set 1$/ }).click();
  await expect(kg).toHaveCount(2);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.waitForURL(/povijest\/\d+$/);
  await expect(page.getByText('450')).toHaveCount(0);
  await expect(page.getByText('77.5 kg × 8')).toHaveCount(2);

  // The exercise itself keeps every workout it was in, newest first, with the record stamped on the set that made it.
  await page.getByRole('link', { name: 'Bench Press (Barbell)' }).click();
  await expect(page.getByRole('tab', { name: 'History' })).toHaveAttribute('aria-selected', 'true');
  const dani = page.locator('.vjezba-dan');
  await expect(dani).toHaveCount(2);
  await expect(dani.first().locator('.pr-pecat')).toHaveCount(1);
  await dani.last().getByRole('link', { name: /Bench day/ }).click();
  await page.waitForURL(/povijest\/\d+$/);

  // The forgotten one, three days ago.
  await page.goto('/povijest');
  await page.getByRole('link', { name: 'Past workout' }).click();
  await expect(page.getByRole('heading', { name: 'Add a past workout' })).toBeVisible();
  const d = new Date(Date.now() - 3 * 864e5);
  await page.getByLabel('When').fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  await page.getByRole('button', { name: '45 min' }).click();
  await expect(page.getByRole('button', { name: 'Add an exercise first' })).toBeDisabled();
  await page.locator('.cipovi .cip').filter({ hasText: /Full body|Push|Upper/ }).first().click();
  const prva = page.locator('main section[aria-label]').first();
  await snimi(page, 'prosli-trening');
  const polja = prva.getByRole('textbox');
  for (let i = 0; i < Math.min(2, await polja.count()); i++) await polja.nth(i).fill(i === 0 && (await polja.nth(0).getAttribute('aria-label'))!.includes('weight') ? '40' : '8');
  await page.getByRole('button', { name: /^Save workout · 1 set$/ }).click();
  await page.waitForURL(/povijest\/\d+$/);
  await expect(page.getByText(/added later/)).toBeVisible();
  await expect(page.getByText(/45 min · \+\d+ XP/)).toBeVisible();
  // Leaving with something typed asks first.
  await page.goto('/povijest/novi');
  await page.getByRole('button', { name: /Full body|Push|Upper/ }).first().click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('dialog', { name: 'Leave without saving?' }).getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('heading', { name: 'Add a past workout' })).toBeVisible();
});

/** A finished workout five days ago with these sets, written straight into the database as an import writes it. */
const uvezen = (page: Page, serije: object[]) => page.evaluate(async (serije) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const tx = db.transaction(['treninzi', 'serije'], 'readwrite');
  const datum = new Date(Date.now() - 5 * 864e5).toISOString();
  const t = tx.objectStore('treninzi').add({ datum, zavrseno: new Date(Date.parse(datum) + 36e5).toISOString(), danNaziv: 'Legs', izPlana: false, vjezbe: [], zagrijavanje: false, zglobovi: false, istezanje: false, xp: 0 });
  t.onsuccess = () => serije.forEach((s) => tx.objectStore('serije').add({ ...s, treningId: t.result, redni: 1, zagrijavanje: false, datum }));
  await new Promise<void>((r) => { tx.oncomplete = () => r(); });
  db.close();
  return t.result;
}, serije);
const sveSerije = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const sve = await new Promise<{ kg?: number; ponavljanja: number; pomoc?: number }[]>((r) => { const o = db.transaction('serije').objectStore('serije').getAll(); o.onsuccess = () => r(o.result); });
  db.close();
  return sve.map((s) => [s.kg ?? null, s.ponavljanja, s.pomoc ?? null]);
});

test('history from another app can be corrected without touching its lunges without a weight and its 150 crunches', async ({ page }) => {
  await prvaPitanja(page);
  const id = await uvezen(page, [{ vjezbaId: 'cucanj', kg: 100, ponavljanja: 5 }, { vjezbaId: 'walking_lunge_dumbbell', ponavljanja: 12 }, { vjezbaId: 'crunch', ponavljanja: 150 }]);
  await page.goto(`/povijest/${id}/uredi`);
  await page.getByLabel(/^Squat.*weight in kg/).fill('105');
  // The reps of a set without a weight can be corrected too; one emptied by hand still has to be filled in or deleted.
  await page.getByLabel(/^Walking Lunge.*reps/).fill('');
  await expect(page.getByText(/1 set with something missing or impossible/)).toBeVisible();
  await page.getByLabel(/^Walking Lunge.*reps/).fill('10');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.waitForURL((u) => !u.pathname.endsWith('/uredi'));
  await expect.poll(() => sveSerije(page)).toEqual([[105, 5, null], [null, 10, null], [null, 150, null]]);
});

test('assistance that can\'t be read is never saved as a set without any', async ({ page }) => {
  await prvaPitanja(page);
  const id = await uvezen(page, [{ vjezbaId: 'zgibovi', ponavljanja: 8, pomoc: 25 }]);
  await page.goto(`/povijest/${id}/uredi`);
  const pomoc = page.getByLabel(/kg of help$/);
  for (const krivo of ['-20', '250', '20 kg', '20.5.']) {
    await pomoc.fill(krivo);
    await expect(page.getByText(/1 set with something missing or impossible/), krivo).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  }
  await pomoc.fill('20');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await page.waitForURL((u) => !u.pathname.endsWith('/uredi'));
  await expect.poll(() => sveSerije(page)).toEqual([[null, 8, 20]]);
});

test('a past workout on a day that can\'t be says why it isn\'t saved', async ({ page }) => {
  await prvaPitanja(page);
  await page.clock.setFixedTime(new Date('2027-01-11T00:20:00'));
  await page.addInitScript(() => localStorage.setItem('citat-dana', '2027-01-11'));
  await page.goto('/povijest/novi');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  await page.getByLabel(/set 1: weight/).fill('60');
  await page.getByLabel(/set 1: reps/).fill('8');
  const spremi = page.getByRole('button', { name: /^Save workout/ });
  await expect(spremi).toBeEnabled();
  await page.getByRole('button', { name: '60 min' }).click();
  for (const [dan, razlog] of [['2027-01-12', 'That day hasn\'t come yet.'], ['', 'Pick the day it was on.'], ['2027-01-11', 'Today is less than 60 minutes old: pick yesterday.']]) {
    await page.getByLabel('When').fill(dan);
    await expect(page.getByRole('alert')).toHaveText(razlog);
    await expect(spremi).toBeDisabled();
  }
  await page.getByLabel('When').fill('2027-01-10');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(spremi).toBeEnabled();
});

test('a screen that breaks says so, and the rest of the app still works', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 1, 80);
  // A damaged record: a date History can't read.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('treninzi', 'readwrite');
    const s = tx.objectStore('treninzi');
    s.openCursor().onsuccess = (e) => { const c = (e.target as IDBRequest<IDBCursorWithValue>).result; if (c) { c.update({ ...c.value, danNaziv: { kvar: true } }); c.continue(); } };
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  });
  await page.goto('/napredak');
  await page.locator('nav.tabbar a', { hasText: 'Profile' }).click();
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'This screen broke' })).toBeVisible();
  await expect(page.getByText(/Your workouts are safe/)).toBeVisible();
  await snimi(page, 'greska');
  await page.locator('nav.tabbar a', { hasText: 'League' }).click();
  await expect(page.getByRole('heading', { name: 'League', exact: true })).toBeVisible();
  const zapis = await page.evaluate(() => localStorage.getItem('musculus-greske'));
  expect(zapis).toContain('/povijest');
});
