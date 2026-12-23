import { expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

// What only Android has: its own scrollbar and sideways sliding, the back gesture, and apps closed in the background.
// Runs in the android project (playwright.config.ts).
test.use({ viewport: { width: 384, height: 830 } });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
});

/** Nothing may be wider than the phone, and a swipe to the side may not move the screen. */
async function neMozeUStranu(page: Page, gdje: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.synthesizeScrollGesture', { x: 190, y: 420, xDistance: -160, yDistance: 0, speed: 2000 });
  const m = await page.evaluate(() => ({
    sirina: document.documentElement.scrollWidth, prozor: window.innerWidth, pomak: window.scrollX + window.visualViewport!.offsetLeft + document.getElementById('root')!.scrollLeft
  }));
  expect(m, gdje).toEqual({ sirina: 384, prozor: 384, pomak: 0 });
  // Nor anything inside it: only the rows of chips (.klizni) slide, on purpose and without a bar.
  const klize = await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => {
    const o = getComputedStyle(e).overflowX;
    return (o === 'auto' || o === 'scroll') && e.scrollWidth > e.clientWidth && !e.closest('.klizni');
  }).map((e) => `${e.tagName}.${e.className}`));
  expect(klize, gdje).toEqual([]);
}

test('on Android nothing slides sideways, and the page itself never scrolls', async ({ page }) => {
  await prvaPitanja(page);
  await expect(page.locator('html')).toHaveClass(/android-app/);
  for (const put of ['/', '/napredak', '/povijest', '/liga', '/profil', '/postavke', '/postavke/racun', '/postavke/plan', '/postavke/vjezbe', '/postavke/upis', '/postavke/zagrijavanje', '/postavke/obavijesti', '/postavke/izgled', '/postavke/kopija', '/postavke/uvoz', '/plan', '/programi', '/uvoz', '/vjezba/bench']) {
    await page.goto(put);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    await neMozeUStranu(page, put);
  }

  // The content scrolls inside the app, not the page, so the browser has no bar to draw; the next screen starts at the top.
  const pomak = () => page.evaluate(() => ({ stranica: window.scrollY, app: document.getElementById('root')!.scrollTop }));
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 400));
  expect(await pomak()).toEqual({ stranica: 0, app: 400 });
  await page.goto('/profil');
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 300));
  await page.locator('a[href="/postavke"]').click();
  await expect(page).toHaveURL(/postavke/);
  await expect.poll(pomak).toEqual({ stranica: 0, app: 0 });

  // Windows that open over a screen.
  await page.goto('/');
  await page.getByRole('button', { name: 'Other day' }).click();
  await neMozeUStranu(page, 'the other days');
  await page.getByRole('button', { name: 'Recovery day' }).click();
  await neMozeUStranu(page, 'the recovery day');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/android-oporavak.png` });
  await page.getByRole('button', { name: /^Something else/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await neMozeUStranu(page, 'the exercise list');
  await page.goto('/liga');
  await page.getByRole('button', { name: 'How leagues work' }).click();
  await expect(page.getByRole('dialog', { name: 'How leagues work' })).toBeVisible();
  await neMozeUStranu(page, 'the league rules');

  // One bench set earns a rank and badges: the reveal stands in the middle.
  await page.goto('/');
  await page.getByRole('button', { name: "Back to today's workout" }).click();
  await page.getByRole('button', { name: 'Other day' }).click();
  await page.getByRole('button', { name: 'Free workout' }).click();
  await page.getByRole('button', { name: /Start empty/ }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('button', { name: 'Add exercise' }).first().click();
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  // The two windows for a first workout: how it goes, and the warm-up sets.
  await page.getByRole('button', { name: 'Okay' }).click();
  const zag = page.getByRole('dialog', { name: /warm-up sets$/i });
  await zag.getByRole('checkbox', { name: "I've read this" }).check();
  await zag.getByRole('button', { name: 'Start the workout' }).click();
  await expect(zag).toHaveCount(0);
  await neMozeUStranu(page, 'the workout');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel(/^Weight/).fill('90');
  await page.getByLabel('Reps').fill('8');
  await page.locator('.napor-kutija .cip').nth(1).click();
  await page.getByRole('button', { name: 'Finish set' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Skip stretching' }).click();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  let otkrivanja = 0;
  while (!(await page.getByRole('heading', { name: 'Workout done' }).isVisible())) {
    await page.waitForTimeout(2600);
    const naslov = page.locator('main h1');
    await neMozeUStranu(page, `reveal: ${await naslov.textContent()}`);
    const k = (await naslov.boundingBox())!;
    expect(Math.abs(k.x + k.width / 2 - 192)).toBeLessThan(2);
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/android-otkrivanje-${otkrivanja}.png` });
    otkrivanja++;
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  // One big reveal, whatever else was earned: the rest is on the summary.
  expect(otkrivanja).toBe(1);
  await expect(page.getByText(/^New badges?/)).toBeVisible();
  await neMozeUStranu(page, 'the summary');

  // The finished workout, and its exercise with a chart.
  await page.goto(page.url().replace('/kraj/', '/povijest/'));
  await expect(page.locator('main h1, main h2').first()).toBeVisible();
  await neMozeUStranu(page, 'the finished workout');
  await page.goto('/vjezba/bench');
  await expect(page.locator('main h1, main h2').first()).toBeVisible();
  await neMozeUStranu(page, 'an exercise with history');
});

/** Android's back gesture, the way Chrome tells the page: desktop Chrome sends the same signal for Escape. */
const natrag = (page: Page) => page.keyboard.press('Escape');

test('back closes what is open, and goes one question back instead of closing the app', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox', { name: 'Muscle' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('3 of 8')).toBeVisible();
  // Two quick ones in a row: both count.
  await natrag(page);
  await natrag(page);
  await expect(page.getByText('1 of 8')).toBeVisible();
  await expect(page.getByLabel('Bodyweight (kg)')).toHaveValue('85');
  await page.reload();

  await prvaPitanja(page);
  await page.locator('main').getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await natrag(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);

  // An edited plan asks before it's left, and staying keeps the change.
  await page.goto('/postavke');
  await page.getByRole('link', { name: 'Plan', exact: false }).first().click();
  await page.locator('.popis-red').first().click();
  await page.getByRole('button', { name: 'Remove from plan' }).click();
  const redova = await page.locator('main .popis li').count();
  await natrag(page);
  const pitanje = page.getByRole('dialog', { name: 'Leave without saving?' });
  await expect(pitanje).toBeVisible();
  // Back again closes the question, which means staying.
  await natrag(page);
  await expect(pitanje).toHaveCount(0);
  await expect(page).toHaveURL(/\/plan/);
  expect(await page.locator('main .popis li').count()).toBe(redova);
  await natrag(page);
  await pitanje.getByRole('button', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/\/postavke/);
});

test('a workout comes back where it was after Android closes the app', async ({ page }) => {
  await prvaPitanja(page);
  await page.locator('main').getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('button', { name: 'Okay' }).click();
  const zag = page.getByRole('dialog', { name: /warm-up sets$/i });
  await zag.getByRole('checkbox', { name: "I've read this" }).check();
  await zag.getByRole('button', { name: 'Start the workout' }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  const vjezba = (await page.locator('.vjezba-naslov h1').textContent())!;
  await page.evaluate(() => {
    const t = JSON.parse(localStorage.getItem('musculus-tijek')!);
    localStorage.setItem('musculus-tijek', JSON.stringify({ ...t, odmorDo: Date.now() + 90_000, odmorUkupno: 120 }));
  });
  await page.reload();
  await expect(page.locator('.vjezba-naslov h1')).toHaveText(vjezba);
  await expect(page.getByText(/ · 3 of \d+$/)).toBeVisible();
  await expect(page.locator('.odmor-broj')).toHaveText(/^1:[12]\d$/);
  // The same through Today.
  await page.getByRole('button', { name: /^Back to Today/ }).click();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page.locator('.vjezba-naslov h1')).toHaveText(vjezba);
  await expect(page.locator('.odmor-broj')).toBeVisible();
});
