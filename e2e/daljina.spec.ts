import { expect } from '@playwright/test';
import { bezCitata, ploca, prvaPitanja, sad, slobodan, test, upisi, zagrijano } from './pomoc';

const NJEGOV = `Day 1 swimming 1k - freestyle w sprinting
Day 2 20min full body - body weight training
Day 4 swimming 1k+ - freestyle constitution and distance
Day 5 20min full body - body weight training`;

test('a plan with a swim in the same line as its day: read, swum, and written down by time and distance', async ({ page }) => {
  if (process.env.KOJA) await page.emulateMedia({ colorScheme: process.env.KOJA === 'tamna' ? 'dark' : 'light' });
  await bezCitata(page);
  await prvaPitanja(page);
  await page.goto('/uvoz');
  await page.getByRole('textbox').first().fill(NJEGOV);
  await page.getByRole('button', { name: 'Read my workout' }).click();
  const dan1 = page.locator('main section.kartica').first();
  await expect(page.getByLabel(/^Name of day/)).toHaveCount(4);
  await expect(dan1).toContainText('Swimming (Freestyle)');
  await expect(dan1).toContainText('1000 m');
  await expect(dan1).toContainText('w sprinting');
  if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/uvoz-${process.env.KOJA}.png` });
  await page.getByRole('button', { name: 'Use this plan' }).click();
  await page.waitForURL('**/plan');
  await page.goto('/');
  await page.locator('main').getByRole('button', { name: /^Start/ }).first().click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await zagrijano(page);
  const plivanje = page.locator('.vk.ak');
  await expect(plivanje).toContainText('1000 m');
  await expect(plivanje).toContainText('w sprinting');
  // The plan says how far; how long is written down after.
  await expect(sad(page).getByRole('button', { name: 'Distance, set 1: 1000' })).toBeVisible();
  await upisi(page, { sek: '25' });
  await expect(sad(page).locator('.tempo')).toHaveText('2:30 /100 m');
  if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/trening-${process.env.KOJA}.png` });
  // A pace nobody has is a typo, and nothing is saved.
  await upisi(page, { sek: '2' });
  await page.getByRole('button', { name: 'Done, set 1' }).click();
  await expect(page.getByText(/That would be 0:12 \/100 m: check both numbers/)).toBeVisible();
  await upisi(page, { sek: '25' });
  // Pressed again too soon it is the tail of a double tap, and does nothing.
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Done, set 1' }).click();
  await expect(ploca(page)).toHaveCount(0);

  await test.step('in History with its pace, and it can be corrected', async () => {
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Finish/ }).click();
    await page.waitForURL(/\/kraj\/\d+$/);
    await page.goto('/vjezba/swimming_freestyle?dio=povijest');
    await expect(page.getByText('25 min, 1000 m, 2:30 /100 m')).toBeVisible();
    await page.goto('/povijest/1/uredi');
    await page.getByLabel(/distance in m/).fill('1200');
    if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/uredi-${process.env.KOJA}.png` });
    await page.getByRole('button', { name: /^Save/ }).click();
    // Back to where it was opened from.
    await page.waitForURL((u) => !u.pathname.endsWith('/uredi'));
    await page.goto('/povijest/1');
    await expect(page.getByText(/25 min, 1200 m, 2:05 \/100 m/)).toBeVisible();
    if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/povijest-${process.env.KOJA}.png` });
    await page.goto('/vjezba/swimming_freestyle?dio=rekordi');
    await expect(page.locator('.vjezba-brojke')).toContainText('1200 m');
    await expect(page.locator('.vjezba-brojke')).toContainText('2:05 /100 m');
    if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/rekordi-${process.env.KOJA}.png` });
  });
});

test('a swim written down only by its distance, and a number that could be minutes or metres is asked about', async ({ page }) => {
  await bezCitata(page);
  await prvaPitanja(page);
  await page.goto('/uvoz');
  await page.getByRole('textbox').first().fill('Mon: swim 50m\nDay 2 flying around the house 3 hours');
  await page.getByRole('button', { name: 'Read my workout' }).click();
  const gumb = page.getByRole('button', { name: 'Say minutes or metres first' });
  await expect(gumb).toBeDisabled();
  await expect(page.getByText('Lines left out (1)')).toBeVisible();
  if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/pitanje-${process.env.KOJA}.png` });
  await page.getByRole('button', { name: 'minutes', exact: true }).click();
  await expect(page.locator('main section.kartica').first()).toContainText('50 min');
  await expect(page.getByRole('button', { name: 'Use this plan' })).toBeEnabled();

  await page.goto('/povijest/novi');
  await page.getByRole('button', { name: '45 min' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('dialog').getByLabel('Search').fill('breaststroke');
  await page.getByRole('button', { name: /Breaststroke/ }).first().click();
  await page.getByLabel(/distance in m/).fill('800');
  await page.getByRole('button', { name: /^Save workout · 1 set$/ }).click();
  await page.waitForURL(/povijest\/\d+$/);
  await expect(page.getByText('800 m', { exact: true })).toBeVisible();
});

test('nothing could be read: the line it stumbled over is named', async ({ page }) => {
  await bezCitata(page);
  await prvaPitanja(page);
  await page.goto('/uvoz');
  await page.getByRole('textbox').first().fill('Day 1 flying around the house 3 hours');
  await page.getByRole('button', { name: 'Read my workout' }).click();
  await expect(page.getByText(/I can't read “Day 1 flying around the house 3 hours”/)).toBeVisible();
  await expect(page.getByText(/“Swimming 1 km”/)).toBeVisible();
});

test('a run timed on a watch: opened afterwards, typed in, and it counts like one timed here', async ({ page }) => {
  // Its 45 minutes lie behind it, so just after midnight it would be yesterday's.
  await page.clock.setSystemTime(new Date().setHours(10, 0, 0, 0));
  await bezCitata(page);
  await prvaPitanja(page);
  // A free workout opens on the list of exercises.
  await slobodan(page);
  await page.getByRole('dialog').getByLabel('Search', { exact: true }).fill('running');
  await page.getByRole('dialog').getByRole('button', { name: /^Running/ }).first().click();
  await zagrijano(page);
  await upisi(page, { sek: '45' });
  await sad(page).getByRole('button', { name: /^Distance,/ }).click();
  for (const z of '8.2') await page.keyboard.press(z);
  await expect(sad(page).locator('.tempo')).toHaveText('5:29 /km');
  await page.getByRole('button', { name: 'Done, set 1' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  const kraj = page.getByRole('dialog');
  await expect(kraj.getByRole('button', { name: /^Finish/ })).toBeVisible();
  await expect(kraj.getByText(/no XP/)).toHaveCount(0);
  await kraj.getByRole('button', { name: /^Finish/ }).click();
  await page.waitForURL(/\/kraj\/\d+$/);
  await page.goto('/');
  await expect(page.getByText('Done in 45 min')).toBeVisible();
  await expect(page.getByText(/Short one saved/)).toHaveCount(0);

  // Written down for yesterday, its length is the run's own.
  await page.goto('/povijest/novi');
  await page.getByRole('button', { name: 'Free workout' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('dialog').getByLabel('Search', { exact: true }).fill('cycling');
  await page.getByRole('dialog').getByRole('button', { name: /^Cycling/ }).first().click();
  await page.getByLabel(/: minutes/).fill('100');
  await expect(page.getByText('How long: 1 h 40 min, from the cardio below')).toBeVisible();
  if (process.env.KOJA) await page.screenshot({ path: `/tmp/pp/dalj/prosli-${process.env.KOJA}.png` });
});
