import { expect, type Page } from '@playwright/test';
import { bezCitata, klupa, prvaPitanja, test } from './pomoc';

const snimi = (page: Page, ime: string) => (process.env.KAMO ? page.screenshot({ path: `${process.env.KAMO}/${ime}.png` }) : undefined);

test('the first questions say what is missing instead of a button that does nothing', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  const dalje = page.getByRole('button', { name: 'Next' }), kaze = page.getByRole('alert');
  // Nobody is told off before they try.
  await expect(kaze).toHaveCount(0);
  const probaj = async (tekst: string | RegExp) => { await dalje.click({ force: true }); await expect(kaze).toHaveText(tekst); };
  await probaj(/^Pick male or female/);
  await page.getByRole('button', { name: 'Female' }).click();
  await probaj('Type your year of birth.');
  await expect(page.getByLabel('Year of birth')).toBeFocused();
  await snimi(page, 'fali');
  await page.getByLabel('Year of birth').fill('199');
  await expect(kaze).toHaveText('Check your year of birth.');
  await expect(page.getByLabel('Year of birth')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Year of birth').fill('1996');
  await expect(page.getByLabel('Year of birth')).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Height (cm)').fill('17');
  await probaj('Your height in cm, from 120 to 230.');
  await page.getByLabel('Height (cm)').fill('170');
  await page.getByRole('button', { name: 'lbs' }).click();
  await page.getByLabel('Bodyweight (lbs)').fill('60');
  await probaj('Your weight in lbs, from 66 to 551.');
  await page.getByLabel('Bodyweight (lbs)').fill('140');
  await expect(kaze).toHaveCount(0);
  await dalje.click();
  // The next question starts quiet again.
  await expect(page.getByRole('heading', { name: 'Year of birth' })).toHaveCount(0);
  await expect(kaze).toHaveCount(0);
  await probaj('Pick at least one.');
  await page.getByRole('checkbox', { name: 'Muscle' }).click();
  await expect(kaze).toHaveCount(0);
  await dalje.click();
  await probaj(/^Pick one to start with/);
});

test('vibration can be turned off, and then nothing in the app vibrates', async ({ page }) => {
  test.skip(test.info().project.name === 'iphone', 'An iPhone has no vibration a web app can ask for');
  await bezCitata(page);
  await page.addInitScript(() => {
    const w = window as unknown as { zujalo: unknown[] };
    w.zujalo = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (u: unknown) => { if (u !== 0) w.zujalo.push(u); return true; } });
  });
  const zujalo = () => page.evaluate(() => (window as unknown as { zujalo: unknown[] }).zujalo.length);
  await prvaPitanja(page);
  await page.goto('/postavke/izgled');
  const prekidac = page.getByRole('switch', { name: /^Vibration/ });
  await expect(prekidac).toBeChecked();
  await prekidac.click();
  await expect(prekidac).not.toBeChecked();
  await snimi(page, 'vibracija');
  await page.goto('/');
  await klupa(page);
  await page.getByRole('button', { name: /^Weight, / }).first().click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  expect(await zujalo()).toBe(0);
  await page.goto('/postavke/izgled');
  await prekidac.click();
  // Saved only once it shows: leaving sooner takes the old setting along.
  await expect(prekidac).toBeChecked();
  await page.goto('/trening');
  await page.getByRole('button', { name: /^Weight, / }).first().click();
  await page.getByRole('button', { name: '5', exact: true }).click();
  await expect.poll(zujalo).toBeGreaterThan(0);
});
