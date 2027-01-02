import { expect, test as osnovni, type Locator, type Page } from '@playwright/test';

/** The question about counting screens, answered for every page but one that is about it; the steps to an iPhone's Home Screen, seen. */
export function bezPitanja() {
  try {
    localStorage.setItem('musculus-pocetni-zaslon', '1');
    if (!localStorage.getItem('test-pitaj')) localStorage.setItem('musculus-statistika', localStorage.getItem('musculus-statistika') ?? 'ne');
  } catch { /* a blank page has no storage */ }
}

/**
 * Playwright's test, with an address that opens also while the app is still going somewhere by itself (back after a save, on to Today):
 * WebKit gives up on one of the two, and which one is a matter of milliseconds.
 */
export const test = osnovni.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(bezPitanja);
    // The app must never ask for something its own rules forbid (Content-Security-Policy in vercel.json): on the live site it just wouldn't work.
    const zabranjeno: string[] = [];
    // Playwright's own recorder reads the page's pictures again; the app never does.
    context.on('console', (m) => { if (/content.security.policy/i.test(m.text()) && !/connect\w* to '?blob:/i.test(m.text())) zabranjeno.push(m.text().slice(0, 300)); });
    await use(context);
    expect(zabranjeno).toEqual([]);
  },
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

/** The last question answered: the plan comes together, which a tap skips, and then it's shown. */
export async function slozi(page: Page, gumb = 'Build my plan') {
  await page.getByRole('button', { name: gumb }).click();
  await page.getByRole('dialog', { name: 'Putting your plan together' }).click({ position: { x: 20, y: 20 } });
  await page.getByRole('button', { name: 'See my plan' }).click();
}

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
  await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
  await slozi(page);
  await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
}

/** The league opens after three workouts, or for someone who has seen it: this phone has (lib/otvoreno.ts). */
export const ligaOtvorena = (page: Page) => page.evaluate(() => localStorage.setItem('rang-vidjen', 'null'));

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

/** The card of an exercise on the workout's list, wherever it stands. */
export const kartica = (page: Page, naziv: string | RegExp) => page.locator('.vk').filter({ has: page.locator('h2', { hasText: naziv }) }).first();
/** The set that is next, or the one being typed. */
export const sad = (page: Page) => page.locator('.serija.sada');
/** Set n of an exercise, from 1, warm-ups and drops not counted. */
export const serijaBr = (page: Page, naziv: string | RegExp, n: number) => kartica(page, naziv).locator('.serija.radna').nth(n - 1);

const KUTIJE = { kg: /^Weight,/, rep: /^Reps,/, sek: /^(Seconds|Minutes),/, pomoc: /^Assistance,/ };
export type Brojevi = Partial<Record<keyof typeof KUTIJE, string>>;
export const kutija = (red: Locator, k: keyof typeof KUTIJE) => red.getByRole('button', { name: KUTIJE[k] });
export const ploca = (page: Page) => page.locator('.ploca-unosa.da');

/** Types a set's numbers: a tap on the box, then the digits. */
export async function upisi(page: Page, brojevi: Brojevi, red = sad(page)) {
  // The row stays the same one while it's typed in, whatever is next.
  const oznaka = await red.first().evaluate((el) => { const o = `test-${Math.random()}`; el.setAttribute('data-test', o); return o; });
  const ovaj = page.locator(`[data-test="${oznaka}"]`);
  for (const [k, tekst] of Object.entries(brojevi) as [keyof typeof KUTIJE, string][]) {
    // Right after a set is done the list takes no taps, for the length of a double tap.
    await expect(async () => {
      await kutija(ovaj, k).click();
      await expect(kutija(ovaj, k)).toHaveClass(/ da( |$)/, { timeout: 300 });
    }).toPass();
    for (const z of tekst) await page.keyboard.press(z);
  }
}

/** Done on a set that isn't rated: a warm-up, a hold, cardio. */
export async function gotovo(page: Page, red = sad(page)) {
  await red.first().getByRole('button', { name: /^Done,/ }).click();
}

/** Done, and how hard it was: the answer by its name, or the second one (3 reps left, Just right, RPE 7). */
export async function ocijeni(page: Page, odgovor?: string | RegExp, red = sad(page)) {
  const ocjena = ploca(page).locator('.ocjena');
  // Pressed again too soon it is the tail of a double tap, and does nothing.
  await expect(async () => {
    if (!(await ocjena.isVisible())) await gotovo(page, red);
    await expect(ocjena).toBeVisible({ timeout: 450 });
  }).toPass();
  await (odgovor ? ocjena.getByRole('button', { name: odgovor, exact: true }) : ocjena.getByRole('button').nth(1)).click();
}

/** Past the warm-up, and past the window of the very first workout when it comes up. */
export async function zagrijano(page: Page) {
  await page.getByRole('button', { name: 'Warm-up done' }).click();
  const okay = page.getByRole('button', { name: 'Okay' });
  await expect(okay.or(page.locator('.vk.ak:not([aria-label="Warm-up"])')).first()).toBeVisible();
  if (await okay.isVisible()) await okay.click();
}

/** The window with what else to do today. */
export async function drugo(page: Page) {
  await page.getByRole('button', { name: /^Not .+ today\?$/ }).click();
  return page.getByRole('dialog', { name: 'What do you feel like?' });
}
/** Another day of the plan, by its name. */
export async function drugiDan(page: Page, naziv: string) {
  await (await drugo(page)).getByRole('list', { name: 'Your days' }).getByRole('button').filter({ has: page.getByText(naziv, { exact: true }) }).click();
}
/** An empty workout, on its screen. */
export async function slobodan(page: Page) {
  await (await drugo(page)).getByRole('button', { name: /^Free workout/ }).click();
}

/** The free workout with a bench press, ready for its first working set. */
export async function klupa(page: Page) {
  await slobodan(page);
  await page.waitForURL('**/trening');
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  await zagrijano(page);
}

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
