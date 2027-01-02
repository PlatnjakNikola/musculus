import { expect, type Locator, type Page } from '@playwright/test';
import { kartica, prvaPitanja, slobodan, test } from './pomoc';

// A small phone, where the keyboard takes more than a third of the screen.
const TIPKOVNICA = 260;
test.use({ viewport: { width: 375, height: 667 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript((visina) => {
    // A keyboard that lies over the page, as on iPhone: only the visible part gets shorter. The test's own browsers have none.
    const vv = window.visualViewport!;
    let pise = false;
    Object.defineProperty(vv, 'height', { get: () => window.innerHeight - (pise ? visina : 0) });
    const mjeri = () => { const s = !!document.activeElement?.matches('.trazilica input'); if (s !== pise) { pise = s; vv.dispatchEvent(new Event('resize')); } };
    for (const t of ['focusin', 'focusout']) addEventListener(t, () => setTimeout(mjeri, 0));
  }, TIPKOVNICA);
  await prvaPitanja(page);
});

/** Rows that can be seen whole above the keyboard. */
const iznadTipkovnice = (page: Page, redovi: Locator) => redovi.evaluateAll((e, dno) => e.filter((x) => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= dno; }).length, page.viewportSize()!.height - TIPKOVNICA);
const vrh = async (x: Locator) => (await x.boundingBox())!.y;

test('looking for an exercise with the keyboard up: the box goes to the very top, the best match is right under it, and a tap picks it', async ({ page }) => {
  await slobodan(page);
  await page.waitForURL('**/trening');
  const prozor = page.getByRole('dialog'), trazi = prozor.getByLabel('Search', { exact: true }), redovi = prozor.locator('.popis-red');
  await trazi.click();
  await expect.poll(() => vrh(trazi)).toBeLessThan(30);
  await expect.poll(() => iznadTipkovnice(page, redovi)).toBeGreaterThanOrEqual(3);
  await trazi.pressSequentially('lat pull');
  await expect(redovi.first()).toContainText('Lat Pulldown (Cable)');
  await expect.poll(() => iznadTipkovnice(page, redovi)).toBeGreaterThanOrEqual(3);
  // The last one can be reached too: the list ends above the keyboard, not behind it.
  await prozor.locator('.nalazi').evaluate((e) => e.scrollTo(0, e.scrollHeight));
  const dodaj = prozor.getByRole('button', { name: 'Add “lat pull” as your own' });
  await expect.poll(async () => { const r = (await dodaj.boundingBox())!; return r.y + r.height; }).toBeLessThanOrEqual(667 - TIPKOVNICA);
  // New words start from the best match again; the filters narrow it down.
  await trazi.fill('lat pulldown');
  await expect.poll(() => prozor.locator('.nalazi').evaluate((e) => e.scrollTop)).toBe(0);
  await prozor.getByLabel('Equipment').selectOption('Machine');
  await expect(redovi.first()).toContainText('Lat Pulldown (Machine)');
  await redovi.first().click();
  await expect(kartica(page, 'Lat Pulldown')).toBeVisible();
});

test('a name that isn\'t in the library: Croatian and typos find what was meant, and the rest is added as typed', async ({ page }) => {
  await slobodan(page);
  await page.waitForURL('**/trening');
  const prozor = page.getByRole('dialog'), trazi = prozor.getByLabel('Search', { exact: true }), redovi = prozor.locator('.popis-red');
  for (const [pise, ime] of [['kosi potisak', /Incline .*Press/], ['benhc pres', /Bench Press/], ['čučanj', /Squat/]] as const) {
    await trazi.fill(pise);
    await expect(prozor.getByRole('heading', { name: 'Did you mean' })).toBeVisible();
    await expect(redovi.first()).toContainText(ime);
  }
  await trazi.fill('sandbag toss');
  await expect(prozor.getByText('Nothing called “sandbag toss”.')).toBeVisible();
  await prozor.getByRole('button', { name: 'Add “sandbag toss” as your own' }).click();
  await expect(prozor.getByLabel('Name', { exact: true })).toHaveValue('sandbag toss');
  // Changed their mind: back to the search, with the words still there.
  await prozor.getByRole('button', { name: 'Cancel' }).click();
  await expect(trazi).toHaveValue('sandbag toss');
  await prozor.getByRole('button', { name: 'Add “sandbag toss” as your own' }).click();
  await prozor.getByRole('button', { name: 'Save exercise' }).click();
  await expect(kartica(page, 'sandbag toss')).toBeVisible();
});

test('the whole library: from far down the list a tap on the search brings its results to the top, and a new exercise opens its page', async ({ page }) => {
  await page.goto('/vjezbe');
  const trazi = page.getByLabel('Search exercises'), redovi = page.locator('.vjezba-red');
  await expect(redovi.first()).toBeVisible();
  for (let i = 0; i < 6; i++) { await redovi.last().scrollIntoViewIfNeeded(); await page.waitForTimeout(150); }
  expect(await redovi.count()).toBeGreaterThan(100);
  // Still on the screen, so nobody has to go back up for it.
  await expect(trazi).toBeInViewport();
  await trazi.fill('hammer curl');
  await expect(redovi.first()).toContainText('Hammer Curl');
  await expect.poll(() => vrh(trazi)).toBeLessThan(30);
  await expect.poll(() => iznadTipkovnice(page, redovi)).toBeGreaterThanOrEqual(2);
  await trazi.fill('keg toss');
  await page.getByRole('button', { name: 'Add “keg toss” as your own' }).click();
  await page.getByRole('button', { name: 'Save exercise' }).click();
  await expect(page.getByRole('heading', { name: 'keg toss' })).toBeVisible();
});

test('a box tapped the moment its window shows keeps what is typed', async ({ page }) => {
  // Quicker than any finger: the moment the box is on the page.
  await page.evaluate(() => {
    const cim = () => { const e = document.querySelector<HTMLInputElement>('[role="dialog"] input[aria-label="Search"]'); if (e) { promatrac.disconnect(); e.focus(); } };
    const promatrac = new MutationObserver(cim);
    promatrac.observe(document.body, { childList: true, subtree: true });
  });
  await slobodan(page);
  const trazi = page.getByRole('dialog').getByLabel('Search', { exact: true });
  await expect(trazi).toBeVisible();
  await page.waitForTimeout(300);
  await expect(trazi).toBeFocused();
  await page.keyboard.type('running');
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Running/ }).first()).toBeVisible();
});
