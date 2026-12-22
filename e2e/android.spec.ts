import { devices, expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

// The app as installed on an Android phone (the APK): a touch screen, Android's Chrome, no address bar.
const { userAgent } = devices['Pixel 7'];
test.use({ userAgent, isMobile: true, hasTouch: true, viewport: { width: 384, height: 830 } });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    const pravi = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q === '(display-mode: standalone)' ? { ...pravi('all'), matches: true, media: q } as MediaQueryList : pravi(q));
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
}

test('on Android nothing slides sideways, and the page itself never scrolls', async ({ page }) => {
  await prvaPitanja(page);
  await expect(page.locator('html')).toHaveClass(/android-app/);
  for (const put of ['/', '/napredak', '/povijest', '/liga', '/profil', '/postavke']) {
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

  // One bench set earns a rank and badges: each reveal stands in the middle.
  await page.goto('/');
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
    await page.getByRole('button', { name: /^(Continue|Next badge)$/ }).click();
  }
  expect(otkrivanja).toBeGreaterThan(1);
  await neMozeUStranu(page, 'the summary');
});
