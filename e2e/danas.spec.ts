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

/** Fixed days Monday, Tuesday, Thursday and Saturday, kept since long ago. */
const RASPORED = { daniTreninga: [0, 1, 3, 5], daniTjedno: 4, kreirano: '2026-01-01T10:00:00.000Z' };
async function profil(page: Page, x: Record<string, unknown>) {
  await page.evaluate(async (x) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('profil', 'readwrite'), o = tx.objectStore('profil'), z = o.getAll();
    z.onsuccess = () => o.put({ ...z.result[0], ...x });
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  }, x);
}

test('Today is one card with one button: what is trained, what it can bring, and the whole workout behind Start', async ({ page }) => {
  await bezCitata(page);
  await prvaPitanja(page);
  await odradjen(page, 4, 60);
  await upisi(page, { plan: PLAN });
  await page.goto('/');
  const kartica = page.locator('.dan-kartica');
  const start = page.locator('main').getByRole('button', { name: 'Start workout' });
  const nagrade = page.getByRole('region', { name: 'Up for grabs today' });
  const drugi = async (naziv: string) => {
    await page.getByRole('button', { name: /^Not .+ today\?$/ }).click();
    await page.getByRole('dialog', { name: 'Other day' }).getByRole('button', { name: naziv, exact: true }).click();
    await expect(kartica.getByRole('heading', { level: 2 })).toHaveText(naziv);
  };

  await test.step('the card names the muscles of its exercises, not of its name, and lists nothing', async () => {
    await expect(kartica).toContainText('PushChest, shoulders, triceps, calves5 exercises, about');
    await expect(kartica.getByRole('listitem')).toHaveCount(0);
    await slika(page, 'push');
    await drugi('Pull');
    await expect(kartica).toContainText('Back, rear delts');
    await drugi('Upper and more');
    await expect(kartica).toContainText('Chest, back, shoulders');
    await drugi('Push');
  });

  await test.step('Start shows the whole workout with the body from both sides, and starts nothing by itself', async () => {
    await start.click();
    const cijeli = page.getByRole('dialog', { name: 'Push' });
    await expect(cijeli.getByRole('list', { name: 'The whole workout' }).getByRole('listitem')).toHaveCount(5);
    await expect(cijeli.getByRole('listitem').first()).toHaveText(/^Bench Press.*4 sets · 6–10 reps$/);
    await expect(cijeli.getByRole('img', { name: /^Works chest, .*calves/ }).locator('svg')).toHaveCount(2);
    await slika(page, 'sazetak');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
    await expect(start).toBeVisible();
  });

  await test.step('a record a rep away is a small prize, and opens its exercise', async () => {
    const pr = nagrade.getByRole('link', { name: /Bench Press/ });
    await expect(pr).toHaveText(/Hit 60 kg × 9$/);
    await pr.click();
    await page.waitForURL('**/vjezba/bench');
    await page.goto('/');
  });

  await test.step('a waiting boss takes the big place, with one of today\'s exercises to beat it', async () => {
    await expect(page.getByRole('link', { name: /Beat the Snake/ })).toHaveCount(0);
    await upisi(page, { xp: 950 });
    await page.reload();
    const cilj = page.getByRole('link', { name: /Beat the Snake/ });
    await expect(cilj).toContainText('Bench Press 60 × 9');
    await expect(cilj).toContainText('4 workouts left');
    await expect(cilj).toContainText(/moves you up|beats the Snake/i);
    // The same exercise is not offered twice.
    await expect(nagrade.getByText(/^Hit /)).toHaveCount(0);
    await slika(page, 'boss');
    // No bench on this day, and nothing else has a record to beat.
    await drugi('Pull');
    await expect(cilj).not.toContainText('Bench');
    await expect(cilj).toContainText('One new PR in the next 4 workouts');
  });

  await test.step('Start is above the tabs on every phone, and nothing is wider than the screen', async () => {
    for (const [width, height] of [[320, 568], [360, 640], [375, 667], [393, 759], [430, 839]]) {
      await page.setViewportSize({ width, height });
      for (const dan of ['Push', 'Upper and more']) {
        await drugi(dan);
        const [gumb, traka] = await Promise.all([start.boundingBox(), page.getByRole('navigation').boundingBox()]);
        expect(gumb!.y + gumb!.height, `${dan} at ${width} × ${height}`).toBeLessThanOrEqual(traka!.y);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${dan} at ${width}`).toBeLessThanOrEqual(0);
      }
      if (width === 320) await slika(page, 'uski');
    }
  });
});

test('the week tells a missed day from one still to come, and the greeting knows about it', async ({ page }) => {
  // Thursday: Monday was done, Tuesday was not.
  await page.clock.setSystemTime(new Date('2026-12-31T12:00:00'));
  await bezCitata(page);
  await prvaPitanja(page);
  await odradjen(page, 3, 60);
  await upisi(page, { plan: PLAN });
  await profil(page, RASPORED);
  await page.goto('/');
  const poruka = page.locator('.dan-poruka');
  await expect(page.getByRole('img', { name: 'Monday: workout done' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Tuesday: no workout done' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Wednesday: rest day' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Saturday: training day' })).toBeVisible();
  await expect(page.locator('.tjedan-koliko')).toHaveText('1 of 4 done this week');
  await expect(poruka).toHaveText('Tuesday is gone. Today is not.');
  await slika(page, 'propusten');

  // Every new day opens with its quote.
  await page.addLocatorHandler(page.locator('.citat'), () => page.getByRole('button', { name: "Let's go" }).click());
  // The next Monday the whole week is ahead again, and nothing is held against it.
  const dan = async (d: string) => {
    await page.clock.setSystemTime(new Date(`${d}T12:00:00`));
    await page.reload();
  };
  await dan('2027-01-04');
  await expect(page.locator('.tjedan-koliko')).toHaveText('4 workouts to go this week');
  await expect(poruka).not.toContainText('gone');
  // A rest day keeps the ways to move behind one link.
  await dan('2027-01-06');
  await expect(poruka).toHaveText(/^Rest day\./);
  await expect(page.locator('main')).toContainText(/Next: .+, tomorrow/);
  await expect(page.getByRole('button', { name: /^Mobility/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Mobility/ })).toBeVisible();
  await slika(page, 'odmor');
});

test('a workout left open or done keeps the same card', async ({ page }) => {
  // At noon, or a workout from fifty minutes ago is yesterday's when the test runs right after midnight.
  await page.clock.setSystemTime(new Date().setHours(12, 0, 0, 0));
  await bezCitata(page);
  await prvaPitanja(page);
  await upisi(page, { plan: PLAN });
  await page.goto('/');
  const start = page.locator('main').getByRole('button', { name: 'Start workout' });
  const kartica = page.locator('.dan-kartica');
  await expect(page.locator('.dan-poruka')).toHaveText('First one. Everybody starts here.');
  // The whole workout keeps its button in sight however long the list is, and the list ends under it: nothing peeks out below.
  const vidljivo = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 480 });
  await start.click();
  await expect(page.getByRole('dialog', { name: 'Push' }).getByRole('button', { name: "Let's go" })).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.evaluate(() => { const d = document.querySelector('.pregled-dno')!.getBoundingClientRect(); return Math.round(window.innerHeight - d.bottom); })).toBe(0);
  await page.keyboard.press('Escape');
  await page.setViewportSize(vidljivo);

  await expect(kartica).not.toContainText('In progress');
  await start.click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await page.goto('/');
  await expect(kartica).toContainText('In progress');
  await expect(kartica).toContainText('0 of 5 exercises done');
  await slika(page, 'u-tijeku');
  await page.getByRole('link', { name: 'Continue' }).click();
  await page.waitForURL('**/trening');

  // Finished a moment ago, with its four sets of bench.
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
  await expect(kartica).toContainText('Done in 49 min');
  await expect(kartica).toContainText('4 sets');
  await expect(page.getByRole('button', { name: 'Train again today' })).toBeVisible();
  await slika(page, 'gotovo');
  await page.getByRole('link', { name: 'See how it went' }).click();
  await page.waitForURL(/\/povijest\/\d+$/);
});
