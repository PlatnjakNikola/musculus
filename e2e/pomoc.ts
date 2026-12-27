import { expect, test as osnovni, type Locator, type Page } from '@playwright/test';

/** The question about counting screens, answered for every page but one that is about it. */
export function bezPitanja() {
  try {
    if (!localStorage.getItem('test-pitaj')) localStorage.setItem('musculus-statistika', localStorage.getItem('musculus-statistika') ?? 'ne');
  } catch { /* a blank page has no storage */ }
}

/**
 * Playwright's test, with an address that opens also while the app is still going somewhere by itself (back after a save, on to Today):
 * WebKit gives up on one of the two, and which one is a matter of milliseconds.
 */
export const test = osnovni.extend({
  context: async ({ context }, use) => { await context.addInitScript(bezPitanja); await use(context); },
  page: async ({ page }, use) => {
    const otvori = page.goto.bind(page);
    page.goto = async (put, opcije) => {
      for (let i = 0; ; i++) {
        try { return await otvori(put, opcije); } catch (e) { if (i === 4 || !String(e).includes('interrupted by another navigation')) throw e; }
      }
    };
    await use(page);
  }
});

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

/** The quote of the day lies over everything on the first opening of a day: this page has seen today's. */
export const bezCitata = (page: Page) => page.addInitScript(() => {
  const d = new Date();
  localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
});

/** Opens an address, also while the app is just reloading itself (after signing in): WebKit gives up on one of the two. */
export async function idi(page: Page, put: string) {
  await expect(async () => { await page.goto(put); }).toPass();
}

/** Reading back what a Copy button copied. Safari's engine has no permission for it, so there the clipboard is a stand-in. */
export async function medjuspremnik(page: Page) {
  try {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  } catch {
    // The refused permission is remembered, and every new page would fail with it.
    await page.context().clearPermissions();
    const zamjena = () => {
      let tekst = '';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { tekst = t; }, readText: async () => tekst } });
    };
    await page.addInitScript(zamjena);
    await page.evaluate(zamjena).catch(() => undefined);
  }
}

/** Holds a button down until it's full (components/DrziGumb.tsx). */
export async function drzi(gumb: Locator) {
  const { mouse } = gumb.page();
  await gumb.hover();
  await mouse.down();
  await gumb.page().waitForTimeout(1200);
  await mouse.up();
}

/** Google's button shows only once keeping health data in the cloud is agreed to. */
export async function prijaviSe(prozor: Locator) {
  // Someone who agreed before isn't asked again, and gets the button straight away.
  await expect(prozor.getByRole('button', { name: /Continue with Google|Google account picker/ })).toBeVisible();
  for (const k of await prozor.getByRole('checkbox').all()) await k.check();
  await prozor.getByRole('button', { name: 'Google account picker' }).click();
}

/** Says yes to every question before something that can't be undone (components/Potvrda.tsx), as someone who means it would. Not to Start: a test does that itself. */
export async function potvrdjuj(page: Page) {
  const da = page.locator('.prozor-pitanje .gumb:first-child:not(:text-is("Let\'s go"))');
  await page.addLocatorHandler(da, () => da.click());
}

/** Opens an exercise on the workout's list, wherever it stands. */
export const otvoriVjezbu = (page: Page, naziv: string | RegExp) => page.locator('button.vj-red', { hasText: naziv }).first().click();

/** One finished bench workout some days ago. */
export async function odradjen(page: Page, prijeDana: number, kg: number, vjezbaId = 'bench') {
  await page.evaluate(async ({ dana, tezina, vjezbaId }) => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'xp'], 'readwrite');
    const d = new Date(Date.now() - dana * 864e5); d.setHours(18, 0, 0, 0);
    const u = (min: number) => new Date(d.getTime() + min * 6e4).toISOString();
    const t = tx.objectStore('treninzi').add({ datum: u(0), zavrseno: u(60), danNaziv: 'Bench day', izPlana: false, vjezbe: [{ vjezbaId, serije: 2, repMin: 5, repMax: 8 }], zagrijavanje: true, zglobovi: true, istezanje: false, xp: 47 });
    await new Promise<void>((r) => { t.onsuccess = () => {
      for (const n of [1, 2]) tx.objectStore('serije').add({ treningId: t.result, vjezbaId, redni: n, kg: tezina, ponavljanja: 8, rir: 1, ocjena: 'taman', zagrijavanje: false, datum: u(10 * n) });
      tx.objectStore('xp').add({ datum: u(60), tip: 'dodatni', xp: 47, treningId: t.result });
    }; tx.oncomplete = () => r(); });
    db.close();
  }, { dana: prijeDana, tezina: kg, vjezbaId });
}

/**
 * How hard the set was, which saves it: on from the number pad when it's open, then the answer by its name, or the second one
 * (3 reps left, Just right, RPE 7). Straight away while the rest runs: Skip first, or tap a box.
 */
export async function ocijeni(page: Page, odgovor?: string | RegExp) {
  const dalje = page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Next', exact: true });
  if (await dalje.isVisible()) {
    while (await dalje.isVisible()) await dalje.click();
    // An answer right under the finger that tapped Next is taken for a double tap, for a moment.
    await page.waitForTimeout(420);
  }
  const ocjena = page.locator('.ocjena');
  await (odgovor ? ocjena.getByRole('button', { name: odgovor, exact: true }) : ocjena.getByRole('button').nth(1)).click();
}
