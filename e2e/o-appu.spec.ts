import { devices, expect, type Page } from '@playwright/test';
import { prvaPitanja, test } from './pomoc';

const IPHONE = (verzija: string, ostatak = '') => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${verzija}${ostatak}`;

test('the page about the app fits a small phone, shows its pictures and opens the app', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1 })).toContainText("Heavy things don't lift themselves.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  for (const slika of await page.locator('main picture img').all()) {
    await slika.scrollIntoViewIfNeeded();
    await expect.poll(() => slika.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeGreaterThan(600);
  }
  // Wherever someone is on the page there is one way into the app on the screen, and never two.
  const naEkranu = () => page.evaluate(() => [...document.querySelectorAll('[data-otvori]')].filter((g) => {
    const r = g.getBoundingClientRect();
    return getComputedStyle(g).visibility === 'visible' && r.top + r.height * 0.6 <= innerHeight && r.bottom - r.height * 0.6 >= 0;
  }).length);
  for (const velicina of [{ width: 320, height: 640 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(velicina);
    const visina = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < visina; y += velicina.height * 0.7) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await expect.poll(naEkranu, `${velicina.width} px, at ${Math.round(y)}`).toBe(1);
    }
  }
});

test.describe('with the app kept on the phone', () => {
  test.use({ serviceWorkers: 'allow' });
  test('it does not answer for the page about it, and links to it from Settings', async ({ page }) => {
    test.skip(test.info().project.name === 'iphone', 'Slow to take over in this WebKit');
    await prvaPitanja(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.goto('/postavke/privatnost');
    await page.getByRole('link', { name: 'About Musculus' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText("Heavy things don't lift themselves.");
    await expect(page).toHaveTitle(/gym log/);
  });
});

test.describe('a phone without an install button', () => {
  for (const [ime, ua, vidi, neVidi] of [
    ['Safari since iOS 26', IPHONE('Version/26.1 Mobile/15E148 Safari/604.1'), /the three dots next to the address, then Share/, "in the browser's bar"],
    ['Safari before it', IPHONE('Version/18.6 Mobile/15E148 Safari/604.1'), /Tap Share in the browser's bar/, 'next to the address'],
    ['Chrome on an iPhone', IPHONE('CriOS/140.0.0.0 Mobile/15E148 Safari/604.1'), /Tap Share in the browser's bar/, 'next to the address'],
    ['the browser inside Instagram', IPHONE('Mobile/15E148', ' Instagram 390.0.0.0'), /Open it in Safari/, 'Add to Home Screen']
  ] as const) {
    test(`${ime} gets its own steps`, async ({ browser }) => {
      const c = await browser.newContext({ viewport: devices['iPhone 14'].viewport, userAgent: ua, serviceWorkers: 'block' });
      const page = await c.newPage();
      await page.goto('/about');
      const prozor = page.getByRole('dialog', { name: 'Put it on your Home Screen' });
      for (const gumb of await page.locator('main').getByRole('link', { name: 'Put it on your iPhone' }).all()) {
        await gumb.click();
        await expect(prozor).toBeVisible();
        await prozor.getByRole('button', { name: 'Got it' }).click();
        await expect(prozor).toBeHidden();
      }
      await page.getByRole('link', { name: 'Put it on your iPhone' }).first().click();
      const tekst = (await prozor.evaluate((d: HTMLElement) => { for (const e of d.querySelectorAll('[aria-label]')) e.textContent = e.getAttribute('aria-label'); return d.innerText; })).replace(/\s+/g, ' ');
      expect(tekst).toMatch(vidi);
      expect(tekst).not.toContain(neVidi);
      await prozor.getByRole('link', { name: 'Use it in the browser instead' }).click();
      await expect(page).toHaveURL(/\/$/);
      await c.close();
    });
  }
});

test('started in a browser on an iPhone, the Home Screen comes first, once', async ({ browser }) => {
  const otvori = async (ua: string, put = '/') => {
    const c = await browser.newContext({ viewport: devices['iPhone 14'].viewport, userAgent: ua, serviceWorkers: 'block' });
    const page = await c.newPage();
    await page.goto(put);
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    return page;
  };
  const SAFARI = IPHONE('Version/26.1 Mobile/15E148 Safari/604.1');
  const prvo = (page: Page) => page.getByRole('heading', { name: "Who's lifting?" });

  const page = await otvori(SAFARI), prozor = page.getByRole('dialog', { name: 'First, your Home Screen' });
  await expect(prozor.getByRole('listitem')).toHaveCount(3);
  await expect(prozor).toContainText('next to the address, then Share');
  await prozor.getByRole('button', { name: 'Got it' }).click();
  await expect(prozor).toHaveCount(0);
  // Said once: the second tap goes on.
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(prvo(page)).toBeVisible();
  await page.context().close();

  // Straight on in the browser; someone invited hears how the invitation gets to the new place.
  const pozvan = await otvori(SAFARI, '/pridruzi/FRND2345'), njegov = pozvan.getByRole('dialog', { name: 'First, your Home Screen' });
  await expect(njegov.getByRole('listitem').last()).toContainText('paste their link');
  await njegov.getByRole('button', { name: 'Start in the browser' }).click();
  await expect(prvo(pozvan)).toBeVisible();
  await pozvan.context().close();

  const instagram = await otvori(IPHONE('Mobile/15E148', ' Instagram 390.0.0.0'));
  await expect(instagram.getByRole('dialog')).toContainText('Open it in Safari');
  await instagram.context().close();

  const android = await otvori(devices['Pixel 7'].userAgent);
  await expect(prvo(android)).toBeVisible();
  await android.context().close();
});

test('where the browser can install it, the button does', async ({ page }) => {
  test.skip(test.info().project.name === 'iphone', 'An iPhone never offers it: it gets the steps instead');
  await page.goto('/about');
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => void; userChoice: Promise<unknown> };
    e.prompt = () => { document.title = 'asked'; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    window.dispatchEvent(e);
  });
  await page.getByRole('link', { name: 'Install Musculus' }).first().click();
  await expect(page).toHaveTitle('asked');
  await expect(page.getByRole('link', { name: 'Open Musculus' }).first()).toBeVisible();
});
