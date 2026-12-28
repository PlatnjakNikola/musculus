import { expect, type Page } from '@playwright/test';
import { bezCitata, odradjen, prvaPitanja, test } from './pomoc';

const slika = async (page: Page, ime: string) => { if (process.env.SNIMKE) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SNIMKE}/danas-${ime}.png` }); } };

/** A plan of three days: a push day with calves in it, a pull day, and an upper day that's half of each. */
const PLAN = [
  { naziv: 'Push', vjezbe: [['bench', 4, 6, 10], ['bucice_kosa', 3, 8, 12], ['lateralno', 3, 12, 15], ['list', 3, 12, 15], ['triceps_kabel', 2, 10, 15]] },
  { naziv: 'Pull', vjezbe: [['lat_pull', 4, 8, 12], ['veslanje_kabel', 3, 8, 12], ['face_pull', 3, 12, 15]] },
  { naziv: 'Upper and more', vjezbe: [['bench', 3, 6, 10], ['veslanje_kabel', 3, 8, 12], ['lateralno', 2, 12, 15], ['face_pull', 2, 12, 15]] }
].map((d) => ({ naziv: d.naziv, vjezbe: d.vjezbe.map(([vjezbaId, serije, repMin, repMax]) => ({ vjezbaId, serije, repMin, repMax })) }));

async function upisi(page: Page, x: { plan?: typeof PLAN; xp?: number }) {
  await page.evaluate(async ({ plan, xp }) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['plan', 'xp'], 'readwrite');
    if (plan) {
      const o = tx.objectStore('plan');
      const z = o.get('aktivni');
      z.onsuccess = () => o.put({ ...z.result, dani: plan, uredjen: true });
    }
    if (xp) tx.objectStore('xp').add({ datum: new Date(Date.now() - 36e5).toISOString(), tip: 'mjerenje', xp });
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  }, x);
}

test('Today is a poster of the workout: its weights, the muscles of its exercises, and what it can bring', async ({ page }) => {
  await bezCitata(page);
  await prvaPitanja(page);
  await odradjen(page, 4, 60);
  await upisi(page, { plan: PLAN });
  await page.goto('/');
  const plakat = page.locator('.plakat');
  const vjezbe = page.getByRole('list', { name: 'Exercises' }).getByRole('listitem');
  const lik = page.getByRole('button', { name: /See the whole workout$/ });
  const drugi = async (naziv: string) => {
    await page.getByRole('button', { name: 'Other day' }).click();
    await page.getByRole('dialog', { name: 'Other day' }).getByRole('button', { name: naziv, exact: true }).click();
    await expect(plakat.getByRole('heading', { level: 2 })).toHaveText(naziv);
  };

  await test.step('the first three exercises with their weights, the rest behind a tap', async () => {
    await expect(plakat.getByRole('heading', { level: 2 })).toHaveText('Push');
    await expect(vjezbe).toHaveCount(3);
    await expect(vjezbe.first()).toContainText('Bench Press');
    await expect(vjezbe.first()).toContainText('60 kg');
    // Never done: no weight is made up for it.
    await expect(vjezbe.nth(1)).not.toContainText('kg');
    await page.getByRole('button', { name: '+ 2 more' }).click();
    const cijeli = page.getByRole('dialog', { name: 'Push' });
    await expect(cijeli.getByRole('list', { name: 'The whole workout' }).getByRole('listitem')).toHaveCount(5);
    await expect(cijeli.getByRole('img', { name: /^Back of the body: .*Calves: main/ })).toBeVisible();
    await page.keyboard.press('Escape');
  });

  await test.step('the body shows the exercises, not the name of the day, and turns with the work', async () => {
    await expect(lik).toHaveAccessibleName(/^Works chest, .*calves/);
    await expect(plakat.locator('.lik svg')).toHaveAttribute('aria-label', /^Front/);
    await slika(page, 'push');
    await drugi('Pull');
    await expect(plakat.locator('.lik svg')).toHaveAttribute('aria-label', /^Back/);
    await expect(lik).not.toHaveAccessibleName(/chest/);
    await drugi('Upper and more');
    await expect(plakat.locator('.lik svg')).toHaveCount(2);
    await slika(page, 'upper');
  });

  await test.step('nothing stands under Start until the boss waits, and then its aim is one of today\'s exercises', async () => {
    await expect(page.locator('.cilj-dana')).toHaveCount(0);
    await upisi(page, { xp: 950 });
    await page.reload();
    const cilj = page.getByRole('link', { name: /Beat the Snake/ });
    await expect(cilj).toContainText('Bench Press 60 × 9');
    await expect(cilj).toContainText('4 workouts left');
    await expect(cilj).toContainText(/beats? the Snake/i);
    await slika(page, 'boss');
    // No bench on this day, and nothing else has a record to beat.
    await drugi('Pull');
    await expect(cilj).not.toContainText('Bench');
    await expect(cilj).toContainText('One new PR in the next 4 workouts');
  });

  await test.step('Start is above the tabs on every phone, and nothing is wider than the screen', async () => {
    for (const [width, height] of [[320, 640], [360, 640], [375, 667], [393, 759], [430, 839]]) {
      await page.setViewportSize({ width, height });
      for (const dan of ['Push', 'Upper and more']) {
        await drugi(dan);
        const [start, traka] = await Promise.all([page.locator('main').getByRole('button', { name: 'Start', exact: true }).boundingBox(), page.getByRole('navigation').boundingBox()]);
        expect(start!.y + start!.height, `${dan} at ${width} × ${height}`).toBeLessThanOrEqual(traka!.y);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${dan} at ${width}`).toBeLessThanOrEqual(0);
        // The words and the figure's own button don't cover each other's taps.
        const ime = await plakat.locator('.plakat-ime').boundingBox();
        expect(ime!.x + ime!.width).toBeLessThanOrEqual(width);
      }
    }
  });
});

test('Start asks before it starts, and a workout left open or done keeps the same poster', async ({ page }) => {
  // At noon, or a workout from fifty minutes ago is yesterday's when the test runs right after midnight.
  await page.clock.setSystemTime(new Date().setHours(12, 0, 0, 0));
  await bezCitata(page);
  await prvaPitanja(page);
  await upisi(page, { plan: PLAN });
  await page.goto('/');
  // The whole workout keeps its button in sight however long the list is, and the list ends under it: nothing peeks out below.
  const vidljivo = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 480 });
  await page.getByRole('button', { name: '+ 2 more' }).click();
  await expect(page.getByRole('dialog', { name: 'Push' }).getByRole('button', { name: "Let's go" })).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.evaluate(() => { const d = document.querySelector('.pregled-dno')!.getBoundingClientRect(); return Math.round(window.innerHeight - d.bottom); })).toBe(0);
  await page.keyboard.press('Escape');
  await page.setViewportSize(vidljivo);

  // Start only asks, without the list.
  const start = page.locator('main').getByRole('button', { name: 'Start', exact: true });
  const potvrda = page.getByRole('dialog', { name: 'Start Push?' });
  await start.click();
  await expect(potvrda.getByRole('listitem')).toHaveCount(0);
  await slika(page, 'potvrda');
  await potvrda.getByRole('button', { name: 'Not now' }).click();
  await expect(potvrda).toHaveCount(0);
  await expect(page.locator('.plakat')).not.toContainText('Workout in progress');
  await start.click();
  await potvrda.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await page.goto('/');
  const plakat = page.locator('.plakat');
  await expect(plakat).toContainText('Workout in progress');
  await expect(plakat.getByRole('listitem').first()).toContainText('Bench Press');
  await expect(plakat.locator('.lik svg')).toHaveAttribute('aria-label', /^Front/);
  await slika(page, 'u-tijeku');
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.waitForURL('**/trening');

  // Finished a moment ago, with its two sets of bench.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije'], 'readwrite');
    const o = tx.objectStore('treninzi');
    const u = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
    const z = o.getAll();
    z.onsuccess = () => {
      const t = z.result.at(-1);
      o.put({ ...t, datum: u(50), zavrseno: u(1) });
      for (const n of [1, 2, 3, 4]) tx.objectStore('serije').add({ treningId: t.id, vjezbaId: 'bench', redni: n, kg: 60, ponavljanja: 8, zagrijavanje: false, datum: u(45 - n * 5) });
    };
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  });
  await page.goto('/');
  await expect(plakat).toContainText('Done for today');
  await expect(plakat.getByRole('listitem').first()).toContainText('60 × 8');
  await expect(page.getByRole('link', { name: 'View summary' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Train again today' })).toBeVisible();
  await slika(page, 'gotovo');
});
