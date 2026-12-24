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

test('an exercise is shown moving, from every side, and stops on a tap', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(e.message));
  await prvaPitanja(page);

  const platno = page.locator('.pokret-figura canvas');
  const slika = () => platno.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const giba = async () => { const a = await slika(); await page.waitForTimeout(250); return a !== (await slika()); };
  await page.goto('/vjezba/cucanj');
  await expect(platno).toBeVisible();
  // Something is drawn, not an empty canvas, and it moves.
  expect(await platno.evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((x) => x > 0))).toBe(true);
  expect(await giba()).toBe(true);
  for (const strana of ['Front', 'Back', 'Side']) {
    const prije = await slika();
    await page.getByRole('button', { name: `${strana} view`, exact: true }).click();
    await expect(page.getByRole('button', { name: `${strana} view`, exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(await slika()).not.toBe(prije);
    expect(await giba()).toBe(true);
  }
  await page.getByRole('button', { name: 'Pause the movement: Squat (Barbell)' }).click();
  await expect(page.getByRole('button', { name: 'Play the movement: Squat (Barbell)' })).toBeVisible();
  expect(await giba()).toBe(false);
  // The card doesn't push the page sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

  // Lying down there is no front to show moving: that side is the still map. The body on it is drawn, not a canvas.
  await page.goto('/vjezba/bench');
  await expect(platno).toBeVisible();
  await page.getByRole('button', { name: 'Front view', exact: true }).click();
  await expect(platno).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Front of the body: Chest: main/ })).toBeVisible();

  // Machines and cardio keep the still map of both sides.
  for (const id of ['leg_press', 'running']) {
    await page.goto(`/vjezba/${id}`);
    await expect(page.getByRole('img', { name: /Back of the body/ })).toBeVisible();
    await expect(platno).toHaveCount(0);
  }

  // Someone who asked for less motion gets the figure standing still, and can still start it.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/vjezba/bird_dog');
  await expect(page.getByRole('button', { name: /^Play the movement/ })).toBeVisible();
  expect(await giba()).toBe(false);
  expect(greske).toEqual([]);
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

test('all exercises can be browsed: by muscle, by any name, and back to the same place', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
  await page.getByRole('link', { name: /^All exercises/ }).click();
  await expect(page.getByRole('heading', { name: 'All exercises' })).toBeVisible();
  const koliko = async () => parseInt(await page.locator('main [role=status]').innerText());
  const sve = await koliko();
  expect(sve).toBeGreaterThan(800);
  // The first pictures are drawn, not left blank.
  const nacrtano = () => page.locator('.slicica canvas').first().evaluate((c: HTMLCanvasElement) => c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.some((x) => x > 0));
  await expect.poll(nacrtano).toBe(true);

  // Far down the list, into an exercise and back: the same row is on the screen again.
  const visina = () => page.evaluate(() => Math.max(window.scrollY, document.getElementById('root')!.scrollTop));
  await expect(async () => {
    await page.locator('.vjezba-red').last().scrollIntoViewIfNeeded();
    expect(await page.locator('.vjezba-red').count()).toBeGreaterThan(150);
  }).toPass();
  const red = page.locator('.vjezba-red').nth(150);
  await red.scrollIntoViewIfNeeded();
  const naziv = await red.locator('strong').innerText();
  await red.click();
  await expect(page.getByRole('heading', { level: 1, name: naziv, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(visina).toBeGreaterThan(5000);
  await expect(page.locator('.vjezba-red', { hasText: naziv }).first()).toBeInViewport();

  // Another name gyms use finds it too, and the muscle and equipment narrow it down.
  await page.getByLabel('Search exercises').fill('RFESS');
  await expect(page.getByRole('link', { name: /^Bulgarian Split Squat \(Dumbbell\)/ })).toBeVisible();
  await page.getByLabel('Clear search').click();
  await page.getByRole('button', { name: 'Legs', exact: true }).click();
  await page.getByRole('button', { name: 'Barbell', exact: true }).click();
  await expect.poll(koliko).toBeLessThan(sve / 5);
  await expect(page.getByRole('link', { name: /^Squat \(Barbell\)/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Bench Press/ })).toHaveCount(0);

  // History lists only what was done, so it leads here with what was searched for.
  await page.goto('/povijest?t=vjezbe');
  await page.getByRole('link', { name: 'Browse all exercises' }).click();
  await expect(page.getByRole('heading', { name: 'All exercises' })).toBeVisible();
});

test('the search box keeps every letter typed quickly on a slow phone', async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
  await page.goto('/vjezbe');
  const polje = page.getByLabel('Search exercises'), spor = await page.context().newCDPSession(page);
  await polje.click();
  await spor.send('Emulation.setCPUThrottlingRate', { rate: 12 });
  // Letters straight after each other, without waiting for the screen to be drawn in between.
  await Promise.all([...'cable row'].map((c) => spor.send('Input.insertText', { text: c })));
  await expect(polje).toHaveValue('cable row');
  await spor.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await expect(page).toHaveURL(/q=cable\+row/);
  await expect(page.getByRole('link', { name: /Row \(Cable\)/ }).first()).toBeVisible();
  // Clear empties it in both places.
  await page.getByLabel('Clear search').click();
  await expect(polje).toHaveValue('');
  await expect(page).toHaveURL(/\/vjezbe$/);
});
