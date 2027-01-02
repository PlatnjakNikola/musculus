import { expect, type Page } from '@playwright/test';
import { bezCitata, ligaOtvorena, odradjen, prvaPitanja, test } from './pomoc';

/** What moves under a finger: a sheet pulled down, the mark that slides between tabs, a switch. */

/**
 * A finger on a real touch screen, down the given number of pixels; `drzi` is how long it stands still before it lets go.
 * Each touch says when it happened, so a flick is as quick here as on a computer with too much to do.
 */
async function povuci(page: Page, od: { x: number; y: number }, dy: number, { koraka = 6, pauza = 12, drzi = 0 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  let kad = Date.now();
  const prst = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number, nakon: number) => {
    kad += nakon;
    return cdp.send('Input.dispatchTouchEvent', { type, timestamp: kad / 1000, touchPoints: type === 'touchEnd' ? [] : [{ x: od.x, y }] });
  };
  await prst('touchStart', od.y, 0);
  for (let i = 1; i <= koraka; i++) { await prst('touchMove', od.y + (dy * i) / koraka, Math.max(pauza, 16)); await page.waitForTimeout(pauza); }
  if (drzi) await page.waitForTimeout(drzi);
  await prst('touchEnd', od.y + dy, drzi);
  await cdp.detach();
}

test('a sheet pulled down closes; one only nudged, or scrolled inside, stays', async ({ page }) => {
  test.skip(test.info().project.name !== 'android', 'Needs a touch screen');
  await prvaPitanja(page);
  await bezCitata(page);
  await ligaOtvorena(page);
  await page.goto('/liga');
  const otvori = () => page.getByRole('button', { name: /^Leagues and rules/ }).click();
  const prozor = page.getByRole('dialog', { name: 'How leagues work' });
  const glava = async () => { const b = (await prozor.getByRole('heading').first().boundingBox())!; return { x: b.x + 30, y: b.y + b.height / 2 }; };
  // Opened all the way: where its head is doesn't change any more.
  const miruje = () => prozor.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));

  await otvori();
  await miruje();
  await povuci(page, await glava(), 30, { drzi: 200 });
  await expect(prozor).toBeVisible();
  await expect.poll(() => prozor.evaluate((e) => e.style.transform)).toBe('');
  // More than fits: a finger under the head scrolls it, and pulled back to its top it still doesn't close.
  await prozor.evaluate((e) => e.scrollTo(0, 120));
  const sredina = { x: 180, y: 480 };
  await povuci(page, sredina, 60, { drzi: 200 });
  await expect.poll(() => prozor.evaluate((e) => e.scrollTop)).toBeLessThan(120);
  await povuci(page, sredina, 200, { koraka: 4 });
  await page.waitForTimeout(400);
  await expect(prozor).toBeVisible();
  // A quick flick of its head is enough, well before the distance is.
  await prozor.evaluate((e) => e.scrollTo(0, 0));
  await povuci(page, await glava(), 220, { koraka: 3, pauza: 0 });
  await expect(prozor).toHaveCount(0);
  // And so is a slow pull most of the way.
  await otvori();
  await miruje();
  await povuci(page, await glava(), 420, { koraka: 20, pauza: 20, drzi: 150 });
  await expect(prozor).toHaveCount(0);

  // All of it in sight: any part of it can be pulled. A tap is still a tap.
  await page.setViewportSize({ width: 384, height: 1200 });
  await page.goto('/');
  const kreni = page.getByRole('button', { name: 'Start workout' }), pitanje = page.getByRole('dialog', { name: 'Full body A' });
  await kreni.tap();
  await pitanje.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  const b = (await pitanje.getByRole('listitem').first().boundingBox())!;
  await povuci(page, { x: b.x + b.width / 2, y: b.y + b.height / 2 }, 320);
  await expect(pitanje).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe('/');
  await kreni.tap();
  await pitanje.getByRole('button', { name: "Let's go" }).tap();
  await page.waitForURL('**/trening');
});

test('the mark slides to the tab picked and stands exactly on it', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 2, 80);
  await page.goto('/napredak');
  const red = page.getByRole('tablist', { name: 'Progress type' });
  const oznaka = () => red.evaluate((e) => {
    const o = getComputedStyle(e, '::before'), x = new DOMMatrix(o.transform).m41 + parseFloat(o.left), b = e.querySelector('[aria-selected="true"]') as HTMLElement;
    return { lijevo: Math.abs(x - b.offsetLeft), sirina: Math.abs(parseFloat(o.width) - b.offsetWidth) };
  });
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 720 });
    for (const ime of ['Cardio', 'Strength', 'Body', 'Muscles']) {
      await red.getByRole('tab', { name: ime }).click();
      await expect(async () => {
        const o = await oznaka();
        expect(o.lijevo).toBeLessThan(1);
        expect(o.sirina).toBeLessThan(1);
      }).toPass({ timeout: 3000 });
      // Every name fits in its share.
      expect(await red.getByRole('tab').evaluateAll((g) => g.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent))).toEqual([]);
    }
  }
});
