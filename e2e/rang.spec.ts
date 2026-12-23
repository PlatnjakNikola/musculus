import { expect, test } from '@playwright/test';
import { odradjen, prvaPitanja } from './pomoc';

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
    await expect(page.getByRole('heading', { name: 'Bench Press (Barbell)' })).toBeVisible();
    await page.goto('/');
    await upozorenje.getByRole('button', { name: 'Let it drop' }).click();
    await expect(upozorenje).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('This week', { exact: true })).toBeVisible();
    await expect(upozorenje).toHaveCount(0);
  });

  await test.step('Progress: the day it drops, and the rank over time', async () => {
    await page.goto('/napredak');
    await expect(page.getByText(/Drops \d+ \w{3}/)).toBeVisible();
    const graf = page.locator('section', { has: page.getByRole('heading', { name: 'Your rank over time' }) });
    await expect(graf.locator('svg').first()).toBeVisible();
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
    const zag = page.getByRole('dialog', { name: /warm-up sets$/i });
    await expect(okay.or(zag).first()).toBeVisible();
    if (await okay.isVisible()) await okay.click();
    await zag.getByRole('checkbox', { name: "I've read this" }).check();
    await zag.getByRole('button', { name: 'Start the workout' }).click();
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
    await page.getByRole('button', { name: /^Finish set/ }).click();
    const jesi = page.getByRole('dialog').locator('.gumb').first();
    if (await jesi.isVisible().catch(() => false)) await jesi.click();
    await expect(cip).toContainText(`${obecano} reached`);
    await slika('cilj-dosegnut');
  });
});
