import { expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bezCitata, prvaPitanja, test } from './pomoc';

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
  await expect(page.getByRole('button', { name: hr['Start workout'] })).toBeVisible();

  // How to do an exercise comes in Croatian too, and both lists are on the phone for a gym without a signal.
  await page.goto('/vjezba/bench');
  await expect(page.getByText(opisi.bench[0])).toBeVisible();
  await expect.poll(() => page.evaluate(async () => (await (await caches.open('musculus-jezici')).keys()).map((k) => new URL(k.url).pathname.replace(/-[^-]*$/, '')).sort()))
    .toEqual(['/__obavijesti', '/assets/hr', '/assets/opisi-hr']);
  await page.route(/\/assets\/(opisi-)?hr-.*\.json/, (r) => r.abort());
  await page.reload();
  await expect(page.getByText(opisi.bench[0])).toBeVisible();

  await page.goto('/postavke');
  await page.getByRole('button', { name: new RegExp(`^${hr.Language}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Deutsch' }).click();
  await expect(page.getByRole('heading', { level: 1, name: de.Settings })).toBeVisible();

  await page.getByRole('button', { name: new RegExp(`^${de.Language}`) }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
