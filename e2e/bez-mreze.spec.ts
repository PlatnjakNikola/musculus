import { expect } from '@playwright/test';
import { bezCitata, ligaOtvorena, ocijeni, odradjen, prvaPitanja, serijaBr, slobodan, test, upisi, zagrijano } from './pomoc';

test.use({ serviceWorkers: 'allow' });

test('a basement with no signal: the app opens, every screen shows what it has, and a workout is saved', async ({ page, context }) => {
  test.skip(test.info().project.name === 'iphone', 'This WebKit has no offline service worker');
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(e.message));
  await bezCitata(page);
  await prvaPitanja(page);
  await ligaOtvorena(page);
  await odradjen(page, 3, 60);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  for (const put of ['/', '/napredak', '/liga', '/profil', '/povijest', '/vjezbe', '/vjezba/bench', '/postavke', '/postavke/racun', '/postavke/podaci', '/plan', '/programi', '/uvoz', '/povijest/novi']) {
    await page.goto(put);
    await expect(page.locator('main'), put).toBeVisible();
    // Nothing left waiting for something that can't come.
    await expect(page.locator('[aria-busy="true"]'), put).toHaveCount(0);
    await expect(page.locator('main')).not.toBeEmpty();
    if (process.env.SNIMKE) { await page.waitForTimeout(700); await page.screenshot({ path: `${process.env.SNIMKE}/${put.replaceAll('/', '_')}.png` }); }
  }

  // A workout from start to finish, and it's still there after the app is opened again.
  await page.goto('/');
  await slobodan(page);
  await page.getByRole('dialog').getByLabel('Search', { exact: true }).fill('bench');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press.*Barbell/ }).first().click();
  await zagrijano(page);
  const prva = serijaBr(page, 'Bench Press', 1);
  await upisi(page, { kg: '70', rep: '8' }, prva);
  await ocijeni(page, undefined, prva);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Finish/ }).click();
  await page.waitForURL(/\/kraj\/\d+$/);
  await page.goto('/povijest');
  await expect(page.getByText(/workouts? in /).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /: Free workout$/ })).toBeVisible();
  await page.goto('/vjezba/bench');
  await page.getByRole('tab', { name: 'History' }).click();
  await expect(page.locator('main')).toContainText(/70( kg)? × 8/);

  // Signing in needs the network, and says so without leaving the app.
  await page.goto('/postavke/racun');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  const prijava = page.getByRole('dialog', { name: 'Sign in' });
  const google = prijava.getByRole('button', { name: 'Continue with Google' });
  await expect(google).toBeVisible();
  for (const k of await prijava.getByRole('checkbox').all()) await k.check();
  await google.click();
  await expect(page.getByRole('alert')).toHaveText(/^No connection/);
  await expect(page).toHaveURL(/\/postavke\/racun$/);
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/prijava.png` });
  expect(greske).toEqual([]);
});
