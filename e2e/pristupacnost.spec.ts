import { expect, type Page } from '@playwright/test';
import axe from 'axe-core';
import { bezCitata, kartica, ligaOtvorena, odradjen, prvaPitanja, slobodan, test, zagrijano } from './pomoc';

/**
 * What a program can tell about how the app works for someone with a screen reader or weak eyes: names, roles, contrast, the
 * order of headings. It doesn't replace a person with VoiceOver, but nothing it can see gets broken unnoticed.
 */
const IZUZETO = {
  // The spoken name of a box says more than the box does ("Reps, set 1: 8" for "8 reps"), on purpose.
  'label-content-name-mismatch': { enabled: false }
};

async function provjeri(page: Page, gdje: string) {
  // What is still fading in has the contrast of something half there.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
  if (!(await page.evaluate(() => 'axe' in window))) await page.evaluate(axe.source);
  const nalazi = await page.evaluate(async (rules) => {
    const r = await (window as unknown as { axe: typeof axe }).axe.run(document, { resultTypes: ['violations'], rules });
    return r.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? v.help})`));
  }, IZUZETO);
  expect(nalazi, gdje).toEqual([]);
}

for (const colorScheme of ['dark', 'light'] as const) {
  test(`nothing a screen reader or weak eyes would trip over, in the ${colorScheme} theme`, async ({ page }) => {
    test.skip(test.info().project.name !== 'web', 'The same screens everywhere: once is enough');
    await bezCitata(page);
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
    await page.waitForTimeout(1500);
    await provjeri(page, 'the first screen');
    await prvaPitanja(page);
    await ligaOtvorena(page);
    for (const d of [13, 10, 6, 3]) await odradjen(page, d, 80);

    for (const put of ['/', '/napredak', '/liga', '/profil', '/povijest', '/povijest/1', '/povijest/1/uredi', '/plan', '/programi', '/vjezbe', '/vjezba/bench?dio=rekordi', '/postavke', '/postavke/izgled', '/postavke/upis', '/postavke/plan', '/postavke/privatnost', '/postavke/obavijesti']) {
      await page.goto(put);
      await expect(page.locator('h1, [role="dialog"]').first()).toBeVisible();
      await page.waitForTimeout(700);
      await provjeri(page, put);
    }
    await page.goto('/napredak');
    for (const ime of ['Muscles', 'Cardio', 'Body']) {
      await page.getByRole('tab', { name: ime }).click();
      await page.waitForTimeout(500);
      await provjeri(page, `Progress, ${ime}`);
    }
    await page.goto('/');
    await slobodan(page);
    await page.getByRole('dialog').getByLabel('Search').waitFor();
    await page.waitForTimeout(700);
    await provjeri(page, 'picking an exercise');
    await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
    await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
    await zagrijano(page);
    await page.waitForTimeout(1200);
    await provjeri(page, 'a workout');
    await kartica(page, 'Bench Press').getByRole('button', { name: /^More for/ }).click();
    await page.waitForTimeout(400);
    await provjeri(page, 'the window of an exercise');
  });
}
