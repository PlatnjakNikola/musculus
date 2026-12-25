import { expect, test } from '@playwright/test';
import { idi, odradjen, prvaPitanja } from './pomoc';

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
    // From Progress an exercise opens on your results, from the list of exercises on how it's done.
    await page.locator('main a[href^="/vjezba/bench"]').first().click();
    await expect(page.getByRole('tab', { name: 'Your results' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Best set')).toBeVisible();
    await page.getByRole('tab', { name: 'How to do it' }).click();
    await expect(page.getByText('Best set')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'How to do it' })).toBeVisible();
    await idi(page, '/vjezba/bench');
    await expect(page.getByRole('tab', { name: 'How to do it' })).toHaveAttribute('aria-selected', 'true');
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
    await page.getByRole('button', { name: 'Add exercise' }).first().click();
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
    // The workout still fits one screen with it.
    expect(await page.evaluate(() => { const r = document.getElementById('root')!; return Math.max(r.scrollHeight - r.clientHeight, document.documentElement.scrollHeight - innerHeight); })).toBeLessThanOrEqual(1);
    // The tick on Android's keyboard doesn't get around the rating.
    await page.getByLabel('Reps', { exact: true }).press('Enter');
    await expect(page.getByLabel('Reps', { exact: true })).not.toBeFocused();
    await expect(cip).toContainText('This set = ');
    await page.locator('.napor-kutija .cip').nth(1).click();
    await page.getByRole('button', { name: /^Save \d/ }).click();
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
  // The ranks explain themselves at the end of Strength, not among the league's rules.
  await page.getByRole('button', { name: /^Ranks and rules/ }).click();
  const pravila = page.getByRole('dialog', { name: 'How ranks work' });
  await expect(pravila.getByRole('img', { name: /^Ranks from lowest: Beginner, .*Titan\. You're / })).toBeVisible();
  await expect(pravila).toContainText('Only the last 12 weeks count');
  await pravila.getByRole('button', { name: 'Got it' }).click();
  await expect(pravila).toHaveCount(0);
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
