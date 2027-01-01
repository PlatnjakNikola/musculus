import { expect, type Page } from '@playwright/test';
import { bezCitata, prvaPitanja, test, zagrijano } from './pomoc';

/** Letters twice as large, as someone sets them in the browser or the phone: nothing is cut, and nothing runs off the screen. */
test.skip(({ browserName }) => browserName !== 'chromium', 'only Chrome can be started with larger letters');
test.use({ launchOptions: { ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--blink-settings=defaultFontSize=32'] } });

/** Words past the edge of the screen or of their own button, or cut with three dots. */
const odrezano = (page: Page) => page.evaluate(() => {
  const sirina = document.documentElement.clientWidth, lose: string[] = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement!;
    if (!w.currentNode.textContent!.trim() || e.closest('svg, script, style, .sr') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const g = document.createRange();
    g.selectNodeContents(w.currentNode);
    const q = g.getBoundingClientRect();
    let klizi = false;
    for (let x: HTMLElement | null = e; x && x !== document.body; x = x.parentElement) {
      const c = getComputedStyle(x), b = x.getBoundingClientRect();
      if (/auto|scroll/.test(c.overflowX) && x.scrollWidth > x.clientWidth + 1) { klizi = true; break; }
      if ((c.overflowX !== 'visible' || /^(BUTTON|A)$/.test(x.tagName) && c.display !== 'inline') && q.right > b.right + 2) { lose.push(`${x.className}: ${e.textContent}`); break; }
    }
    if (!klizi && q.right > sirina + 1) lose.push(`${e.className}: ${e.textContent}`);
  }
  return [...new Set(lose)];
});

test('with letters twice as large nothing is cut, and a set can be logged', async ({ page }) => {
  await bezCitata(page);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-veci-tekst');
  expect(await odrezano(page), 'the first screen').toEqual([]);
  await prvaPitanja(page);
  for (const put of ['/', '/napredak', '/liga', '/profil', '/postavke', '/postavke/izgled', '/povijest', '/plan', '/vjezba/bench']) {
    await page.goto(put);
    await expect(page.locator('main h1, main h2').first()).toBeVisible();
    await expect.poll(() => odrezano(page), { message: put }).toEqual([]);
  }
  await page.goto('/');
  await page.getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await zagrijano(page);
  await expect.poll(() => odrezano(page), { message: 'the workout' }).toEqual([]);
  // Two rows: the numbers over how hard it was and Done.
  const red = page.locator('.serija.sada');
  const [kg, gotovo] = [await red.getByRole('button', { name: /^Weight,/ }).boundingBox(), await red.getByRole('button', { name: /^Done,/ }).boundingBox()];
  expect(gotovo!.y).toBeGreaterThan(kg!.y + kg!.height);
});
