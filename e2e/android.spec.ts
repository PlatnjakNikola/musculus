import { expect, type Page } from '@playwright/test';
import { drugo, ligaOtvorena, ocijeni, prvaPitanja, serijaBr, slobodan, test, upisi, zagrijano } from './pomoc';
import { APK_VERZIJA, NAJNOVIJI_APK } from '../src/lib/apk';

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
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 120));
  expect(await pomak()).toEqual({ stranica: 0, app: 120 });
  await page.goto('/profil');
  await page.evaluate(() => document.getElementById('root')!.scrollTo(0, 300));
  await page.locator('a[href="/postavke"]').click();
  await expect(page).toHaveURL(/postavke/);
  await expect.poll(pomak).toEqual({ stranica: 0, app: 0 });

  // Windows that open over a screen.
  await page.goto('/');
  const prozor = await drugo(page);
  await neMozeUStranu(page, 'the other workouts');
  await prozor.getByRole('button', { name: /^Pull,/ }).click();
  await neMozeUStranu(page, 'the pull workouts');
  await page.getByRole('button', { name: 'All kinds' }).click();
  await page.getByRole('button', { name: /^Recovery day/ }).click();
  await neMozeUStranu(page, 'the recovery day');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/android-oporavak.png` });
  await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
  await neMozeUStranu(page, 'the ways to move');
  await page.getByRole('button', { name: /^Something else/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await neMozeUStranu(page, 'the exercise list');
  await ligaOtvorena(page);
  await page.goto('/liga');
  await page.getByRole('button', { name: /^Leagues and rules/ }).click();
  await expect(page.getByRole('dialog', { name: 'How leagues work' })).toBeVisible();
  await neMozeUStranu(page, 'the league rules');

  // One bench set earns a rank and badges: the reveal stands in the middle.
  await page.goto('/');
  await page.getByRole('button', { name: "Back to today's workout" }).click();
  await slobodan(page);
  await page.waitForURL('**/trening');
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  await neMozeUStranu(page, 'the warm-up');
  await zagrijano(page);
  await neMozeUStranu(page, 'the workout');
  const klupa = serijaBr(page, 'Bench Press', 1);
  await upisi(page, { kg: '90', rep: '8' }, klupa);
  await neMozeUStranu(page, 'the number pad');
  await ocijeni(page, undefined, klupa);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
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
  await expect(page.getByRole('heading', { name: /new badges?$/i })).toBeVisible();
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
  await page.getByRole('button', { name: 'Start workout' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await natrag(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);

  // An edited plan asks before it's left, and staying keeps the change.
  await page.goto('/');
  await page.getByRole('link', { name: /^History and plan/ }).click();
  await page.getByRole('link', { name: /^Your plan/ }).click();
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
  // Back the way it was opened: the month, then Today.
  await expect(page).toHaveURL(/\/povijest$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a workout comes back where it was after Android closes the app', async ({ page }) => {
  await prvaPitanja(page);
  await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await zagrijano(page);
  // A set of the fourth exercise: the first ones are taken.
  const druga = page.locator('.vk:has(.serija)').nth(3), vjezba = (await druga.locator('h2').first().textContent())!;
  await upisi(page, { rep: '9' }, druga.locator('.serija.radna').first());
  if (await druga.getByRole('button', { name: /^Weight, set 1/ }).count()) await upisi(page, { kg: '10' }, druga.locator('.serija.radna').first());
  await ocijeni(page, undefined, druga.locator('.serija.radna').first());
  // Closed in the same moment, so nothing more is written down: a page goes on for a while after reload(), and the app would put its own rest back.
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => {
    const t = JSON.parse(localStorage.getItem('musculus-tijek')!);
    localStorage.setItem('musculus-tijek', JSON.stringify({ ...t, odmorDo: Date.now() + 90_000, odmorUkupno: 120 }));
    Storage.prototype.setItem = () => undefined;
    location.reload();
  })]);
  await expect(page.locator('.vk.ak h2').first()).toHaveText(vjezba);
  await expect(page.locator('.vk.ak')).toBeInViewport();
  await expect(page.locator('.odmor-broj')).toHaveText(/^1:[12]\d$/);
  // The same through Today.
  await page.getByRole('button', { name: /^Back to Today/ }).click();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page.locator('.vk.ak h2').first()).toHaveText(vjezba);
  await expect(page.locator('.odmor-broj')).toBeVisible();
});

test.describe('an Android app older than the one on the site', () => {
  /** Opened by the installed app: Chrome names it as the referrer, and from 1.4 on it says its number. */
  const izAppa = (page: Page) => page.addInitScript(() => Object.defineProperty(document, 'referrer', { get: () => 'android-app://hr.platnjak.musculus/' }));
  const ekran = (page: Page) => page.getByRole('dialog', { name: /Time to update|Almost there/ });
  /** Without a browser around it, on a phone that answers with `popis` when asked what's installed. */
  const saEkrana = (page: Page, popis: { platform: string; id?: string; version?: string }[] | null) => page.addInitScript((p) => {
    Object.defineProperty(navigator, 'getInstalledRelatedApps', { value: p === null ? undefined : () => new Promise((r) => { setTimeout(() => r(p), 400); }) });
    const pravi = window.matchMedia.bind(window);
    window.matchMedia = (u: string) => (u === '(display-mode: standalone)' ? { ...pravi('all'), matches: true } as MediaQueryList : pravi(u));
  }, popis);

  test('is told to update on every opening, and one tap downloads the new file', async ({ page, context }, info) => {
    await prvaPitanja(page);
    await izAppa(page);
    await page.goto('/');
    await expect(ekran(page)).toBeVisible();
    if (process.env.SNIMKE) for (const tema of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: tema }); await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SNIMKE}/azuriraj-${tema}.png` }); }
    const [preuzimanje] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Update now' }).click()]);
    // A name of its own: an older Musculus.apk already in Downloads would only make Chrome ask about it.
    expect(preuzimanje.suggestedFilename()).toMatch(/^Musculus-\d+\.\d+\.apk$/);
    await expect(page.getByRole('heading', { name: 'Almost there' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download again' })).toBeVisible();
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/azuriraj-skida.png` });
    // For a phone that won't open it: the same file in a ZIP, with the steps for that.
    const [zip] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Get the ZIP' }).click()]);
    expect(zip.suggestedFilename()).toMatch(/^Musculus-\d+\.\d+\.zip$/);
    await expect(ekran(page)).toContainText('choose Extract');
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/azuriraj-zip.png` });
    await page.setViewportSize({ width: 320, height: 568 });
    expect(await page.evaluate(() => document.querySelector('.nova-verzija')!.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: 'Later' }).click();
    await expect(ekran(page)).toHaveCount(0);
    // Not again while it stays open, also after a reload.
    await page.reload();
    await expect(page.getByText('This week', { exact: true })).toBeVisible();
    await expect(ekran(page)).toHaveCount(0);
    // The next opening asks again.
    const druga = await context.newPage();
    await izAppa(druga);
    await druga.goto('/');
    await expect(ekran(druga)).toBeVisible();
    // Updated: the new app says its number, the address stays clean, and nothing asks any more, also from a notification.
    const nova = await context.newPage();
    await izAppa(nova);
    for (const adresa of [`/?apk=${NAJNOVIJI_APK}`, '/liga', '/']) {
      await nova.goto(adresa);
      await expect(nova.getByRole('navigation')).toBeVisible();
      await expect(ekran(nova)).toHaveCount(0);
      expect(new URL(nova.url()).search).toBe('');
    }
    expect(info.errors).toEqual([]);
  });

  test('is found by asking the phone when the browser doesn\'t say who opened the page, and Settings names the version', async ({ page, context }) => {
    await prvaPitanja(page);
    const telefon = async (verzija: string) => {
      const app = await context.newPage();
      await saEkrana(app, [{ platform: 'play', id: 'hr.platnjak.musculus', version: verzija }]);
      return app;
    };
    const stari = await telefon('1.3');
    await stari.goto('/');
    await expect(ekran(stari)).toBeVisible();
    await stari.getByRole('button', { name: 'Later' }).click();
    await stari.goto('/postavke');
    await stari.getByRole('link', { name: /Android app.*1\.3, update/ }).click();
    await expect(stari.getByRole('heading', { name: 'You have version 1.3' })).toBeVisible();
    const [preuzimanje] = await Promise.all([stari.waitForEvent('download'), stari.getByRole('link', { name: 'Update now' }).click()]);
    expect(preuzimanje.suggestedFilename()).toMatch(/^Musculus-\d+\.\d+\.apk$/);

    const novi = await telefon(APK_VERZIJA);
    await novi.goto('/postavke');
    await novi.getByRole('link', { name: new RegExp(`Android app.*${APK_VERZIJA}`) }).click();
    await expect(novi.getByText('It\'s the newest one.', { exact: false })).toBeVisible();
    await expect(novi.getByRole('link', { name: 'Update now' })).toHaveCount(0);
    // The website itself never asks; it only offers the app.
    await page.goto('/postavke/aplikacija');
    await expect(page.getByRole('link', { name: 'Get the app' })).toBeVisible();
  });

  test('is told also when nothing says what it is, but the site added from the browser only until it says so', async ({ page, context }) => {
    await prvaPitanja(page);
    const nista = await context.newPage();
    await saEkrana(nista, null);
    await nista.goto('/');
    await expect(ekran(nista)).toContainText('Did you install Musculus from a file?');
    if (process.env.SNIMKE) await nista.screenshot({ path: `${process.env.SNIMKE}/azuriraj-mozda.png` });
    // Known to be the site itself: never asked.
    const stranica = await context.newPage();
    await saEkrana(stranica, [{ platform: 'webapp' }]);
    await stranica.goto('/');
    await expect(stranica.getByText('This week', { exact: true })).toBeVisible();
    await stranica.waitForTimeout(1500);
    await expect(ekran(stranica)).toHaveCount(0);
    await nista.getByRole('button', { name: /I added it from the browser/ }).click();
    await expect(ekran(nista)).toHaveCount(0);
    const opet = await context.newPage();
    await saEkrana(opet, null);
    await opet.goto('/');
    await expect(opet.getByText('This week', { exact: true })).toBeVisible();
    await opet.waitForTimeout(1000);
    await expect(ekran(opet)).toHaveCount(0);
  });

  test('is never told on an iPhone, where the site is on the home screen too', async ({ page, browser, baseURL }) => {
    await prvaPitanja(page);
    const stanje = await page.context().storageState({ indexedDB: true });
    const iphone = await browser.newContext({ baseURL, storageState: stanje, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
    const app = await iphone.newPage();
    await saEkrana(app, null);
    await app.goto('/');
    await expect(app.getByText('This week', { exact: true })).toBeVisible();
    await app.waitForTimeout(1000);
    await expect(ekran(app)).toHaveCount(0);
    await iphone.close();
  });

  test('from 1.6 on updates itself, and offers the file and the ZIP only when nothing opened', async ({ page, context }) => {
    await prvaPitanja(page);
    const app = await context.newPage();
    await saEkrana(app, [{ platform: 'play', id: 'hr.platnjak.musculus', version: '1.6' }]);
    await app.goto('/');
    const gumb = ekran(app).getByRole('link', { name: 'Update now' });
    await expect(gumb).toHaveAttribute('href', /^intent:\/\/azuriraj/);
    await expect(ekran(app).getByRole('link')).toHaveCount(1);
    // There is no app here to open, so the tap only has to say what else there is.
    await gumb.evaluate((a) => { a.addEventListener('click', (d) => d.preventDefault()); (a as HTMLElement).click(); });
    await expect(ekran(app).getByRole('link', { name: 'Get the file' })).toBeVisible();
    if (process.env.SNIMKE) await app.screenshot({ path: `${process.env.SNIMKE}/azuriraj-sam.png` });
    const [zip] = await Promise.all([app.waitForEvent('download'), ekran(app).getByRole('link', { name: 'Get the ZIP' }).click()]);
    expect(zip.suggestedFilename()).toMatch(/\.zip$/);
    await expect(ekran(app)).toContainText('choose Extract');
  });

  test('from 1.6 on offers the notification about a new version in Settings', async ({ page, context }) => {
    await prvaPitanja(page);
    const app = await context.newPage();
    await saEkrana(app, [{ platform: 'play', id: 'hr.platnjak.musculus', version: APK_VERZIJA }]);
    await app.goto('/postavke/aplikacija');
    await expect(app.getByRole('heading', { name: `You have version ${APK_VERZIJA}` })).toBeVisible();
    await expect(app.getByRole('button', { name: 'Turn on notifications' })).toBeVisible();
    await context.grantPermissions(['notifications']);
    await app.getByRole('button', { name: 'Turn on notifications' }).click();
    await expect(app.getByText('New versions come as a notification.')).toBeVisible();
  });

  test('a workout forgotten in the morning doesn\'t hold the update back', async ({ page, context }) => {
    await prvaPitanja(page);
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: "Let's go" }).click();
    await page.waitForURL('**/trening');
    const app = await context.newPage();
    await app.clock.install({ time: Date.now() + 5 * 3600_000 });
    await izAppa(app);
    await app.goto('/');
    await expect(ekran(app)).toBeVisible();
  });

  test('waits while a workout is on, and never shows on the website', async ({ page, context }) => {
    await prvaPitanja(page);
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: "Let's go" }).click();
    await page.waitForURL('**/trening');
    const app = await context.newPage();
    await izAppa(app);
    await app.goto('/');
    await expect(app.getByRole('link', { name: 'Continue' })).toBeVisible();
    await expect(ekran(app)).toHaveCount(0);
    await page.goto('/');
    await expect(page.getByRole('navigation')).toBeVisible();
    await expect(ekran(page)).toHaveCount(0);
  });
});

test('figures are drawn on a phone whose graphics card draws nothing', async ({ page }) => {
  await page.addInitScript(() => {
    const pravi = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, vrsta: string, o?: { willReadFrequently?: boolean }) {
      const c = (pravi as (v: string, o?: unknown) => CanvasRenderingContext2D | null).call(this, vrsta, o);
      if (c && vrsta === '2d' && !o?.willReadFrequently) c.fill = c.stroke = c.fillRect = () => undefined;
      return c;
    } as typeof pravi;
  });
  await prvaPitanja(page);
  // Looked at through a copy: asking the canvas itself for a context, before the app does, would decide which one it gets.
  const nacrtano = (gdje: string) => page.locator(gdje).first().evaluate((c: HTMLCanvasElement) => {
    const kopija = Object.assign(document.createElement('canvas'), { width: c.width, height: c.height });
    const g = kopija.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(c, 0, 0);
    return g.getImageData(0, 0, c.width, c.height).data.some((x) => x > 0);
  });
  await page.goto('/vjezbe');
  await expect.poll(() => nacrtano('.slicica canvas')).toBe(true);
  await page.goto('/vjezba/lat_pull');
  await expect.poll(() => nacrtano('.polozaji canvas')).toBe(true);
});
