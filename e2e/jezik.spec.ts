import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bezCitata, drzi, prvaPitanja, test } from './pomoc';

const hr = JSON.parse(readFileSync('src/jezici/hr.json', 'utf8')) as Record<string, string>, de = JSON.parse(readFileSync('src/jezici/de.json', 'utf8')) as Record<string, string>;
const opisi = JSON.parse(readFileSync('src/jezici/opisi-hr.json', 'utf8')) as Record<string, string[]>;

test('the whole app in Croatian from Settings, kept without a connection, then German and back', async ({ page }) => {
  await prvaPitanja(page);
  await bezCitata(page);
  await page.goto('/postavke');
  await page.getByRole('button', { name: /^Language/ }).click();
  await page.getByRole('dialog', { name: 'Language' }).getByRole('button', { name: 'Hrvatski' }).click();

  await expect(page.getByRole('heading', { level: 1, name: hr.Settings })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hr');
  await page.getByRole('navigation').getByRole('link', { name: hr.Today }).click();
  await page.getByRole('button', { name: hr['Start workout'] }).click();

  // Weights are typed and read with a comma, and saved as the same number.
  await page.getByRole('dialog').getByRole('button', { name: hr["Let's go"] }).click();
  await page.getByRole('button', { name: hr['{0} done'].replace('{0}', hr['Warm-up']) }).click();
  await page.getByRole('button', { name: hr.Okay }).click();
  const serija = hr['set {0}'].replace('{0}', '1');
  await page.getByRole('button', { name: new RegExp(`^${hr.Weight}, ${serija}`) }).first().click();
  for (const tipka of ['2', '2', ',', '5']) await page.getByRole('button', { name: tipka === ',' ? hr['Decimal point'] : tipka, exact: true }).click();
  await expect(page.getByRole('button', { name: `${hr.Weight}, ${serija}: 22,5` })).toBeVisible();
  await expect(async () => {
    await page.getByRole('button', { name: hr['Done, {0}'].replace('{0}', serija), exact: true }).first().click();
    await expect(page.getByRole('button', { name: hr['Just right'], exact: true })).toBeVisible({ timeout: 450 });
  }).toPass();
  await page.getByRole('button', { name: hr['Just right'], exact: true }).click();
  await expect.poll(() => page.evaluate(() => new Promise((r) => {
    const o = indexedDB.open('rangiraj');
    o.onsuccess = () => { const s = o.result.transaction('serije').objectStore('serije').getAll(); s.onsuccess = () => { o.result.close(); r((s.result as { kg: number }[]).map((x) => x.kg)); }; };
  }))).toEqual([22.5]);

  // A private window of Safari's engine forgets what it stored as soon as no page has it open; a real iPhone keeps it.
  if (test.info().project.name !== 'iphone') {
    // Both lists are on the phone for a gym without a signal, also how to do an exercise nobody has looked at yet.
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('musculus-jezici')).keys()).map((k) => new URL(k.url).pathname.replace(/-[^-]*$/, '')).sort()))
      .toEqual(['/__obavijesti', '/assets/hr', '/assets/opisi-hr']);
    await page.route(/\/assets\/(opisi-)?hr-.*\.json/, (r) => r.abort());
  }
  await page.goto('/vjezba/bench');
  await expect(page.getByText(opisi.bench[0])).toBeVisible();

  await page.goto('/postavke');
  await page.getByRole('button', { name: new RegExp(`^${hr.Language}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deutsch' }).click();
  await expect(page.getByRole('heading', { level: 1, name: de.Settings })).toBeVisible();

  await page.getByRole('button', { name: new RegExp(`^${de.Language}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Deleting everything keeps the language, like the theme.
  await page.unroute(/\/assets\/(opisi-)?hr-.*\.json/);
  await page.getByRole('button', { name: /^Language/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hrvatski' }).click();
  await page.getByRole('button', { name: new RegExp(`^${hr['Delete all data']}`) }).click();
  await drzi(page.getByRole('button', { name: hr['Hold to delete all data'] }));
  await expect(page.getByRole('button', { name: hr.Start, exact: true })).toBeVisible();
});

test('somebody new starts in the phone\'s language, and a phone that had the app before stays in English', async ({ browser, baseURL }) => {
  const novi = await browser.newContext({ baseURL, locale: 'hr-HR' }), page = await novi.newPage();
  await page.goto('/');
  await expect(page.getByRole('button', { name: hr.Start, exact: true })).toBeVisible();
  // The rules in Croatian too.
  await expect(page.locator('a[href="/uvjeti.html"]')).toBeVisible();
  await expect(page.locator('a[href="/privatnost.html"]')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: hr.Start, exact: true })).toBeVisible();
  await novi.close();

  const stari = await browser.newContext({ baseURL, locale: 'hr-HR' }), prije = await stari.newPage();
  await prije.addInitScript(() => localStorage.setItem('tema-tamna', '0'));
  await prije.goto('/');
  await expect(prije.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
  await stari.close();
});
