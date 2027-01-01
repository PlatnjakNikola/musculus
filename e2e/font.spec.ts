import { expect } from '@playwright/test';
import { bezCitata, prvaPitanja, test } from './pomoc';

/** What the letters on the page are really drawn with: every family asked for, and whether the font is there for these letters. */
const pismo = () => ({
  trazi: [...new Set([...document.querySelectorAll('body *')].map((e) => getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g, '')))],
  ima: [400, 800].every((d) => document.fonts.check(`${d} 16px "Gabarito Variable"`, 'Čučanj, žđš 80 kg'))
});

test('one typeface everywhere: in the app, without a connection, and on the pages outside it', async ({ page }) => {
  await bezCitata(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  // Croatian letters come in a file of their own, asked for when the first one is drawn.
  const slova = () => page.evaluate(() => document.fonts.load('800 16px "Gabarito Variable"', 'Č').then((f) => f.length));
  expect(await slova()).toBeGreaterThan(0);
  expect(await page.evaluate(pismo)).toEqual({ trazi: ['Gabarito Variable'], ima: true });
  await prvaPitanja(page);
  for (const put of ['/', '/napredak', '/liga', '/profil']) {
    await page.goto(put);
    await expect(page.locator('.tabbar')).toBeVisible();
    expect((await page.evaluate(pismo)).trazi).toEqual(['Gabarito Variable']);
  }
  await page.goto('/privatnost.html');
  expect(await slova()).toBeGreaterThan(0);
  expect(await page.evaluate(pismo)).toMatchObject({ ima: true });

  // The service worker keeps both files for when there is no connection.
  const sw = await (await page.request.get('/sw.js')).text();
  for (const dio of ['latin', 'latin-ext']) expect(sw).toContain(`font/gabarito-${dio}-wght-normal.woff2`);
});
