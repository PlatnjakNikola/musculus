import { expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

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

/** One finished bench workout some days ago. */
async function odradjen(page: Page, prijeDana: number, kg: number) {
  await page.evaluate(async ([dana, tezina]) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'xp'], 'readwrite');
    const d = new Date(Date.now() - dana * 864e5); d.setHours(18, 0, 0, 0);
    const u = (min: number) => new Date(d.getTime() + min * 6e4).toISOString();
    const t = tx.objectStore('treninzi').add({ datum: u(0), zavrseno: u(60), danNaziv: 'Bench day', izPlana: false, vjezbe: [{ vjezbaId: 'bench', serije: 2, repMin: 5, repMax: 8 }], zagrijavanje: true, zglobovi: true, istezanje: false, xp: 47 });
    await new Promise<void>((r) => { t.onsuccess = () => {
      for (const n of [1, 2]) tx.objectStore('serije').add({ treningId: t.result, vjezbaId: 'bench', redni: n, kg: tezina, ponavljanja: 8, rir: 1, ocjena: 'taman', zagrijavanje: false, datum: u(10 * n) });
      tx.objectStore('xp').add({ datum: u(60), tip: 'dodatni', xp: 47, treningId: t.result });
    }; tx.oncomplete = () => r(); });
    db.close();
  }, [prijeDana, kg]);
}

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
  const zag = page.getByRole('dialog', { name: /warm-up sets$/i });
  await expect(okay.or(zag).first()).toBeVisible();
  if (await okay.isVisible()) await okay.click();
  await zag.getByRole('checkbox', { name: "I've read this" }).check();
  await zag.getByRole('button', { name: 'Start the workout' }).click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();

  const upisi = async (kg: string) => {
    await page.getByLabel(/^Weight/).fill(kg);
    await page.getByLabel('Reps', { exact: true }).fill('8');
    await page.locator('.napor-kutija .cip').nth(1).click();
    await page.getByRole('button', { name: 'Finish set' }).click();
  };
  await upisi('735');
  const pitanje = page.getByRole('dialog', { name: '735 kg?' });
  await expect(pitanje).toContainText('Your heaviest so far is 73.5 kg');
  await snimi(page, 'tipfeler');
  // Fix it: back to the numbers as typed, nothing saved.
  await pitanje.getByRole('button', { name: 'Fix it' }).click();
  await expect(page.getByLabel(/^Weight/)).toHaveValue('735');
  await page.getByRole('button', { name: 'Finish set' }).click();
  await pitanje.getByRole('button', { name: 'I meant 73.5 kg × 8' }).click();
  await expect(pitanje).toHaveCount(0);
  await expect(page.getByText('735 × 8')).toHaveCount(0);
  await expect(page.getByText(/^73\.5 × 8/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Skip stretching' }).click();
  await expect(page.getByText(/Under 15 minutes it earns no XP/)).toBeVisible();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  while (!(await page.getByRole('heading', { name: 'Workout done' }).isVisible())) await page.getByRole('button', { name: /^(Continue|Next badge)$/ }).click();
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

  // The forgotten one, three days ago.
  await page.goto('/povijest');
  await page.getByRole('link', { name: 'Past workout' }).click();
  await expect(page.getByRole('heading', { name: 'Add a past workout' })).toBeVisible();
  const d = new Date(Date.now() - 3 * 864e5);
  await page.getByLabel('When').fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  await page.getByRole('button', { name: '45 min' }).click();
  await expect(page.getByRole('button', { name: 'Save workout' })).toBeDisabled();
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
  page.once('dialog', (x) => void x.dismiss());
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { name: 'Add a past workout' })).toBeVisible();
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
  await page.locator('nav.tabbar a', { hasText: 'History' }).click();
  await expect(page.getByRole('heading', { name: 'This screen broke' })).toBeVisible();
  await expect(page.getByText(/Your workouts are safe/)).toBeVisible();
  await snimi(page, 'greska');
  await page.locator('nav.tabbar a', { hasText: 'League' }).click();
  await expect(page.getByRole('heading', { name: 'League', exact: true })).toBeVisible();
  const zapis = await page.evaluate(() => localStorage.getItem('musculus-greske'));
  expect(zapis).toContain('/povijest');
});
