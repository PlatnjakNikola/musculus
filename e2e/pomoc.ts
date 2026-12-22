import type { Page } from '@playwright/test';

/** The first questions, answered for a man of 180 cm and 85 kg: full body, 3 days, at the gym, sets rated by feel. */
export async function prvaPitanja(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const r of ['Muscle', 'Full body, 3 days', '45 minutes']) {
    await page.getByRole(r === 'Muscle' ? 'checkbox' : 'radio', { name: r }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('checkbox', { name: /At the gym/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Two years' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /^By feel/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Build my plan' }).click();
  await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
}
