import { expect } from '@playwright/test';
import { idi, odradjen, prvaPitanja, test, ocijeni } from './pomoc';

/** The rank around a workout: the warning before it drops, how it moved over time, and the goal while lifting. */
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
});

test('a rank about to drop says so, the graph shows how it moved, and the goal lights up in the workout', async ({ page }, info) => {
  const slika = async (ime: string) => { if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/${info.project.name}-${ime}.png` }); };
  await prvaPitanja(page);
  // The best bench is from almost twelve weeks ago; lately it has been lighter.
  await odradjen(page, 78, 100);
  await odradjen(page, 40, 80);
  await odradjen(page, 2, 73.5);

  await test.step('Today warns, and "Let it drop" means it', async () => {
    await page.goto('/');
    const upozorenje = page.locator('section', { hasText: /rank is about to drop/ });
    await expect(upozorenje).toBeVisible();
    await upozorenje.scrollIntoViewIfNeeded();
    await slika('pad');
    await upozorenje.getByRole('link', { name: 'See exercise' }).click();
    await page.waitForURL('**/vjezba/bench');
    await expect(page.getByRole('heading', { name: 'Bench Press (Barbell)' })).toBeVisible();
    await idi(page, '/');
    await upozorenje.getByRole('button', { name: 'Let it drop' }).click();
    await expect(upozorenje).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('This week', { exact: true })).toBeVisible();
    await expect(upozorenje).toHaveCount(0);
  });

  await test.step('Progress: the day it drops, and the rank over time', async () => {
    await page.goto('/napredak');
    await expect(page.getByText(/Drops \d+ \w{3}/)).toBeVisible();
    const graf = page.locator('section', { has: page.getByRole('heading', { name: 'Rank over time' }) });
    await expect(graf.getByRole('img', { name: /^Overall: .+ since / }).or(graf.getByRole('img').first()).first()).toBeVisible();
    // From Progress an exercise opens on your records, from the list of exercises on how it's done.
    await page.locator('main a[href^="/vjezba/bench"]').first().click();
    await expect(page.getByRole('tab', { name: 'Records' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Best set')).toBeVisible();
    await page.getByRole('tab', { name: 'Guide' }).click();
    await expect(page.getByText('Best set')).toHaveCount(0);
    await expect(page.getByText('Key point:')).toBeVisible();
    await idi(page, '/vjezba/bench');
    await expect(page.getByRole('tab', { name: 'Guide' })).toHaveAttribute('aria-selected', 'true');
    await idi(page, '/napredak');
    await graf.scrollIntoViewIfNeeded();
    await slika('graf');
  });

  await test.step('in the workout: what the next step takes, then that this set is it, then that it happened', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Other day' }).click();
    await page.getByRole('button', { name: 'Free workout' }).click();
    await page.getByRole('button', { name: /Start empty/ }).click();
    await page.waitForURL('**/trening');
    await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
    await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
    const okay = page.getByRole('button', { name: 'Okay' });
    await expect(okay.or(page.locator('.serije')).first()).toBeVisible();
    if (await okay.isVisible()) await okay.click();
    await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
    const cip = page.locator('.cilj-cip');
    await expect(cip).toContainText(/^\d+([.,]\d+)? × \d+ for \w+ I/);
    await slika('cilj');
    await page.getByLabel(/^Weight/).fill('110');
    await page.getByLabel(/^Weight/).press('Enter');
    await expect(page.getByLabel('Reps', { exact: true })).toBeFocused();
    await page.getByLabel('Reps', { exact: true }).fill('8');
    // The step this set really brings, not just the next one: the same as after it's done.
    await expect(cip).toContainText('This set = ');
    const obecano = (await cip.innerText()).replace('This set = ', '').trim();
    await slika('cilj-pali');
    // Enter on a real keyboard in the last box goes on to the rating, like Next.
    await page.getByLabel('Reps', { exact: true }).press('Enter');
    await expect(page.getByRole('group', { name: 'How did it feel?' })).toBeFocused();
    await ocijeni(page);
    const jesi = page.getByRole('dialog').locator('.gumb').first();
    if (await jesi.isVisible().catch(() => false)) await jesi.click();
    await expect(cip).toContainText(`${obecano} reached`);
    await slika('cilj-dosegnut');
  });
});

test('a tap on a crest plays the whole show, the second time too, for a league and for a rank', async ({ page }) => {
  await prvaPitanja(page);
  // An overall rank needs three groups of lifts.
  await odradjen(page, 3, 80);
  await odradjen(page, 2, 100, 'cucanj');
  await odradjen(page, 1, 120, 'mrtvo');
  for (const [put, gumb] of [['/liga', /: league details$/], ['/napredak', /show your overall rank up close$/]] as const) {
    await page.goto(put);
    for (const puta of [1, 2]) {
      await page.getByRole('button', { name: gumb }).click();
      // The flash and the sparks are there while it plays; then the details stand with the crest in its place.
      await expect(page.locator('.ot .ot-bljesak'), `the show, time ${puta}`).toHaveCount(1);
      // A machine that draws it without a graphics card takes several times longer than a phone.
      await expect(page.locator('.ot.faza-otvoreno .ot-mjesto .rang-ikona')).toBeVisible({ timeout: 20_000 });
      await expect(page.locator('.ot-bljesak')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(page.locator('.ot')).toHaveCount(0);
      await expect(page.locator('.grb-udarac.skriven')).toHaveCount(0);
    }
  }
  // The groups are in the details only: their ranks, what the ones without a rank need, and the fastest way up.
  await expect(page.locator('main .skupina-ranga')).toHaveCount(0);
  // The button says what a tap opens, above the tabs on a short phone too.
  const velicina = page.viewportSize()!;
  await page.setViewportSize({ width: 320, height: 568 });
  const otvori = page.getByText('Legs, push, pull and more');
  await expect.poll(async () => { const [o, t] = [(await otvori.boundingBox())!, (await page.locator('.tabbar').boundingBox())!]; return o.y + o.height <= t.y; }).toBe(true);
  await page.setViewportSize(velicina);
  await page.getByRole('button', { name: /show your overall rank up close$/ }).click();
  const detalji = page.getByRole('dialog', { name: /^Overall strength rank/ });
  await expect(page.locator('.ot.faza-otvoreno')).toBeVisible({ timeout: 20_000 });
  await expect(detalji.locator('.skupina-ranga')).toHaveCount(6);
  await expect(detalji.locator('.skupina-ranga', { hasText: 'Core' })).toContainText('Do a plank');
  await expect(detalji.getByRole('link', { name: / to (Beginner|Rookie|Athlete|Elite|Champion|Legend|Titan)/ })).toContainText(/\d kg × 5/);
  // A group opens its exercise, and back leads to the details as they were, without the show again.
  await detalji.getByRole('link', { name: /^Legs/ }).click();
  await expect(page.getByRole('tab', { name: 'Records' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(detalji.getByRole('link', { name: /^Legs/ })).toBeVisible();
  await expect(page.locator('.ot-bljesak')).toHaveCount(0);
  await detalji.getByRole('button', { name: 'Close' }).first().click();
  await expect(detalji).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Rank over time' })).toBeVisible();
  await expect(detalji).toHaveCount(0);
  // The ranks explain themselves at the end of Strength, not among the league's rules.
  await page.getByRole('button', { name: /^Ranks and rules/ }).click();
  const pravila = page.getByRole('dialog', { name: 'How ranks work' });
  await expect(pravila.getByRole('img', { name: /^Ranks from lowest: Beginner, .*Titan\. You're / })).toBeVisible();
  await expect(pravila).toContainText('Only the last 12 weeks count');
  await pravila.getByRole('button', { name: 'Got it' }).click();
  await expect(pravila).toHaveCount(0);
});

test('the next league shows from the third light: its boss in shadow, awake with a full bar, and yours after its last PR', async ({ page }, info) => {
  test.setTimeout(120_000);
  const slika = async (ime: string) => { if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/${info.project.name}-${ime}.png`, animations: 'allow' }); };
  const bodovi = (xp: number) => page.evaluate(async (xp) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('xp', 'readwrite');
    tx.objectStore('xp').add({ datum: new Date(Date.now() - 36e5).toISOString(), tip: 'mjerenje', xp });
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  }, xp);
  await prvaPitanja(page);
  await odradjen(page, 3, 73.5);
  const liga = page.locator('.liga-sve');

  await test.step('an ordinary day keeps the next league to itself', async () => {
    await bodovi(350);
    await page.goto('/liga');
    await expect(liga).toContainText('League 1 of 8');
    await expect(liga).toContainText(/Season \d+ · \d+ days left/);
    await expect(liga.locator('.boss-grb')).toHaveCount(0);
    await expect(liga).not.toContainText('Snake');
  });
  await test.step('the third light brings the boss, asleep until the bar is full', async () => {
    await bodovi(300);
    await page.goto('/liga');
    await expect(liga).toContainText('Fill the bar to wake the Snake');
    await expect(liga.locator('.sjena .boss-grb')).toBeVisible();
    await slika('boss-sjena');
    await bodovi(300);
    await page.goto('/liga');
    await expect(liga.getByRole('heading', { name: 'Beat the Snake' })).toBeVisible();
    await expect(liga).toContainText('One new PR in the next 4 workouts');
    await expect(liga.getByRole('img', { name: '0 of 1 PRs' })).toBeVisible();
    await expect(liga.locator('.boss-treninzi i')).toHaveCount(4);
    // It wakes up in front of you once; after that it's simply there.
    await expect(page.locator('.liga-sve.budi')).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'PRs to aim at' })).toContainText('Bench Press (Barbell)');
    await page.reload();
    await expect(liga.getByRole('heading', { name: 'Beat the Snake' })).toBeVisible();
    await expect(page.locator('.liga-sve.budi')).toHaveCount(0);
    await slika('boss');
  });
  await test.step('a PR beats it: the film plays to its end, and the league is yours', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Other day' }).click();
    await page.getByRole('button', { name: 'Free workout' }).click();
    await page.getByRole('button', { name: /Start empty/ }).click();
    await page.waitForURL('**/trening');
    await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
    await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
    await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
    const okay = page.getByRole('button', { name: 'Okay' });
    await expect(okay.or(page.locator('.serije')).first()).toBeVisible();
    if (await okay.isVisible()) await okay.click();
    await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
    await page.getByLabel(/^Weight/).fill('77.5');
    await page.getByLabel('Reps', { exact: true }).fill('8');
    await ocijeni(page);
    await expect(page.getByRole('button', { name: 'Edit set 1' })).toHaveText('77.5');
    // Long enough to earn points: the workout opened forty minutes ago.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
      const tx = db.transaction('treninzi', 'readwrite'), sve = tx.objectStore('treninzi').getAll();
      sve.onsuccess = () => tx.objectStore('treninzi').put({ ...sve.result.find((t) => !t.zavrseno), datum: new Date(Date.now() - 40 * 6e4).toISOString() });
      await new Promise<void>((r) => { tx.oncomplete = () => r(); });
      db.close();
    });
    await page.reload();
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Skip stretching' }).click();
    await page.getByRole('button', { name: 'Finish and see points' }).click();
    const film = page.locator('.prijelaz-lige');
    await expect(film.getByRole('heading', { name: 'New league: Snake' })).toBeAttached();
    await expect(film.locator('.pl-pecat')).toHaveCount(1);
    // Every part plays to its last frame, then crest, tag and name stand exactly on their places in the new card.
    await expect.poll(() => film.evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => !(a instanceof CSSAnimation) && a.playState !== 'finished').length), { timeout: 40_000 }).toBe(0);
    await slika('nova-liga');
    const razmak = await film.evaluate((el) => {
      const s = (q: string) => { const r = el.querySelector(q)!.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      return ([['.pl-novi', '.pl-mj-grb'], ['.pl-oznaka > span', '.pl-mj-oznaka'], ['.pl-ime > span', '.pl-mj-ime']] as const).map(([a, b]) => { const x = s(a), y = s(b); return Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1])); });
    });
    for (const r of razmak) expect(r).toBeLessThan(2);
    await film.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'Workout done' })).toBeVisible();
    await page.goto('/liga');
    await expect(liga).toContainText('League 2 of 8');
    await expect(liga).toContainText('0 / 450 XP');
    await expect(liga.locator('.boss-grb')).toHaveCount(0);
  });
});

test('badges stand still in the profile, and a tap spins the coin once', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 2, 80);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('znacke', 'readwrite');
    tx.objectStore('znacke').put({ id: 'hibrid', datum: new Date().toISOString() });
    await new Promise<void>((r) => { tx.oncomplete = () => r(); });
    db.close();
  });
  await page.goto('/profil');
  const dijamant = page.locator('.medalja.dijamant');
  await expect(dijamant).toHaveCount(1);
  await expect(dijamant.locator('.medalja-zvijezda')).toBeVisible();
  // What moves inside a coin, its rim and star included.
  const mice = (gdje: string) => page.evaluate((g) => document.getAnimations().filter((a) => a.playState === 'running' && (a.effect as KeyframeEffect).target?.closest(g)).length, gdje);
  expect(await mice('.znacka')).toBe(0);
  await page.getByRole('button', { name: 'Hybrid, earned' }).click();
  expect(await mice('.novcic-gumb'), 'the coin spins as it opens').toBeGreaterThan(2);
  await expect.poll(() => mice('.novcic-gumb'), 'and then stands').toBe(0);
  await page.getByRole('button', { name: 'Spin the badge' }).click();
  expect(await mice('.novcic-gumb')).toBeGreaterThan(2);
  await expect.poll(() => mice('.novcic-gumb')).toBe(0);
});
