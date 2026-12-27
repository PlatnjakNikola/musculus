import { expect, type Page } from '@playwright/test';
import { prvaPitanja, test } from './pomoc';

// History as a calendar with a search, the plan one tap from Today, and weights in pounds.
test.use({ viewport: { width: 384, height: 830 } });

// The quote of the day has its own test.
test.beforeEach(({ context }) => context.addInitScript(() => {
  const d = new Date();
  localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
}));

type Red = Record<string, any>;
const tablica = (page: Page, ime: string) => page.evaluate(async (t) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const redovi = await new Promise<Red[]>((r) => { const z = db.transaction(t).objectStore(t).getAll(); z.onsuccess = () => r(z.result); });
  db.close();
  return redovi;
}, ime) as Promise<Red[]>;

/** Workouts on the given days before today, each with two sets of one exercise. */
const upisi = (page: Page, treninzi: { prije: number; naziv: string; vjezba: string; kg: number; biljeska?: string }[]) => page.evaluate(async (svi) => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const tx = db.transaction(['treninzi', 'serije', 'xp'], 'readwrite');
  let id = 100;
  for (const { prije, naziv, vjezba, kg, biljeska } of svi) {
    const d = new Date(); d.setDate(d.getDate() - prije); d.setHours(12, 0, 0, 0);
    const u = (m: number) => new Date(d.getTime() + m * 60_000).toISOString();
    tx.objectStore('treninzi').add({ id, datum: u(0), zavrseno: u(62), danNaziv: naziv, izPlana: true, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true, xp: 100, ...(biljeska ? { biljeska } : {}) });
    for (const n of [1, 2]) tx.objectStore('serije').add({ treningId: id, vjezbaId: vjezba, redni: n, kg, ponavljanja: 8, rir: 1, zagrijavanje: false, datum: u(10 * n) });
    id++;
  }
  await new Promise((r) => { tx.oncomplete = r; });
  db.close();
}, treninzi);
const danPrije = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d; };
const oznaka = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;

test('history: a month at a glance, a day opens its workout, and a search finds the rest', async ({ page }) => {
  await prvaPitanja(page);
  await page.goto('/povijest');
  await expect(page.getByRole('heading', { name: 'No workouts yet' })).toBeVisible();
  await expect(page.getByRole('link', { name: "Go to today's workout" })).toBeVisible();
  await upisi(page, [
    { prije: 70, naziv: 'Old Push', vjezba: 'bench', kg: 60, biljeska: 'Left shoulder tight' },
    { prije: 40, naziv: 'Legs', vjezba: 'cucanj', kg: 90 },
    { prije: 1, naziv: 'Push', vjezba: 'bench', kg: 80 }
  ]);
  await page.reload();

  // Yesterday may be in the last month on the 1st.
  const kalendar = page.getByRole('region', { name: 'Calendar' });
  if (danPrije(1).getMonth() !== new Date().getMonth()) await kalendar.getByRole('button', { name: 'Previous month' }).click();
  await kalendar.getByRole('button', { name: `${oznaka(danPrije(1))}: Push` }).click();
  await expect(page.getByRole('heading', { name: 'Push', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();

  // Back to the first month there is, and no further; a day without a workout offers to add one for it.
  const natrag = kalendar.getByRole('button', { name: 'Previous month' });
  const [od, doo] = [danPrije(70), new Date()];
  for (let m = doo.getFullYear() * 12 + doo.getMonth() - (danPrije(1).getMonth() !== doo.getMonth() ? 1 : 0); m > od.getFullYear() * 12 + od.getMonth(); m--) {
    await natrag.click();
    // The next tap only once this one has turned the page.
    await expect(kalendar.getByRole('heading')).toHaveText(new Date(Math.floor((m - 1) / 12), (m - 1) % 12, 15).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));
  }
  await expect(natrag).toBeDisabled();
  await expect(page.getByText('Old Push')).toBeVisible();
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/povijest-kalendar.png` });
  await kalendar.getByRole('button', { name: /: no workout$/ }).first().click();
  await expect(page.getByText('Nothing logged that day.')).toBeVisible();
  const dan = new URL(page.url()).searchParams.get('d')!;
  await page.getByRole('link', { name: 'Add a workout for it' }).click();
  await expect(page.getByLabel('When')).toHaveValue(dan);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByText('Nothing logged that day.')).toBeVisible();

  // By exercise (with what was lifted), by note, by month and by several words; coming back keeps the search.
  const trazi = page.getByLabel('Search history');
  await expect(trazi).toHaveCount(0);
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(trazi).toBeFocused();
  await trazi.fill('bench');
  await expect(page.getByText('2 workouts found')).toBeVisible();
  await expect(page.getByText('Bench Press (Barbell): 80 kg × 8')).toBeVisible();
  await trazi.fill('SHOULDER push');
  await expect(page.getByText('1 workout found')).toBeVisible();
  await page.getByRole('link', { name: /Old Push/ }).click();
  await expect(page.getByRole('heading', { name: 'Old Push', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(trazi).toHaveValue('SHOULDER push');
  await trazi.fill(danPrije(40).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }));
  await expect(page.getByRole('link', { name: /Legs/ })).toBeVisible();
  await trazi.fill('zumba');
  await expect(page.getByText(/Nothing for "zumba"/)).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  // The same by muscle, among the exercises done so far.
  await page.goto('/vjezbe?m=yours');
  await page.getByLabel('Search exercises').fill('quads');
  await expect(page.locator('.vjezba-red', { hasText: 'Squat' })).toBeVisible();
  await expect(page.locator('.vjezba-red', { hasText: 'Bench' })).toHaveCount(0);

  // Two taps in the same instant, before the screen is drawn again: neither undoes the other.
  await page.evaluate(() => {
    const cip = [...document.querySelectorAll<HTMLElement>('.cip')].find((x) => x.textContent === 'Legs')!;
    const brisi = document.querySelector<HTMLElement>('[aria-label="Clear search"]')!;
    cip.click();
    brisi.click();
  });
  await expect(page.getByRole('button', { name: 'Legs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Search exercises')).toHaveValue('');
});

test('the week on Today opens the month with the plan in it, and the plan only asks to save when something changed', async ({ page }) => {
  await prvaPitanja(page);
  // On Today it's behind the week with its dots, not a card of its own.
  await page.goto('/');
  await page.getByRole('link', { name: /^History and plan\. This week/ }).click();
  await expect(page.getByRole('heading', { name: 'History', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: /^Your plan/ }).click();
  await expect(page.getByRole('heading', { name: 'Your plan', level: 1 })).toBeVisible();
  // Nowhere else a second time.
  await page.goto('/profil');
  await expect(page.getByRole('link', { name: /^All exercises/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /plan/i })).toHaveCount(0);
  await page.getByRole('link', { name: 'History' }).click();
  await page.getByRole('link', { name: /^Your plan/ }).click();
  await expect(page.getByRole('heading', { name: 'Your plan', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Full body A');
  await expect(page.getByRole('button', { name: /Accept plan|Save and start/ })).toHaveCount(0);
  await page.locator('.popis-red').first().click();
  await page.getByRole('button', { name: 'Remove from plan' }).click();
  await expect(page.getByRole('button', { name: 'Save and start' })).toBeVisible();
});

test('weights in lbs: one machine, then the whole app, and what was logged in kg stays as it was', async ({ page }) => {
  await prvaPitanja(page);
  await upisi(page, [{ prije: 7, naziv: 'Push', vjezba: 'bench', kg: 62.5 }]);
  await page.goto('/');
  await page.getByRole('button', { name: 'Other day' }).click();
  await page.getByRole('button', { name: 'Free workout' }).click();
  await page.getByRole('button', { name: /Start empty/ }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();

  // This exercise only: the boxes, last time and the plates change over, the rest of the app stays in kilos.
  await page.getByRole('button', { name: 'More for this exercise' }).click();
  await page.getByRole('button', { name: 'This one is in lbs' }).click();
  await expect(page.getByLabel(/^Weight \(lbs/)).toBeVisible();
  await expect(page.locator('table.serije')).toContainText('137.8 × 8');
  await page.getByLabel(/^Weight \(lbs/).fill('140');
  // Over the number pad only the plates; the bar with them once it's closed.
  await expect(page.getByText('45 + 2.5 per side', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close the number pad' }).click();
  await expect(page.getByText('45 + 2.5 per side', { exact: true })).toBeVisible();
  await page.getByLabel('Reps', { exact: true }).fill('8');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/lbs-trening.png` });
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await page.locator('.napor-kutija .cip').nth(1).click();
  await expect.poll(async () => (await tablica(page, 'serije')).map((s) => s.kg)).toEqual([62.5, 62.5, 63.5029]);
  expect((await tablica(page, 'profil'))[0]).toMatchObject({ jedinicaVjezbi: { bench: 'lbs' } });

  // An old kilo set opened and saved in pounds without touching the weight doesn't move by a gram.
  await page.goto('/povijest/100/uredi');
  await expect(page.getByLabel('Bench Press (Barbell), set 1: weight in lbs')).toHaveValue('137.8');
  await page.getByLabel('Bench Press (Barbell), set 1: reps').fill('9');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(async () => (await tablica(page, 'serije')).filter((s) => s.treningId === 100).map((s) => [s.kg, s.ponavljanja])).toEqual([[62.5, 9], [62.5, 8]]);

  // The whole app: bodyweight too, and the exception is gone because it says the same now.
  await page.goto('/postavke/upis');
  await expect(page.getByText('Bench Press (Barbell) in lbs')).toBeVisible();
  await page.getByRole('button', { name: 'Pounds (lbs)' }).click();
  await expect(page.getByText('Bench Press (Barbell) in lbs')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Barbell weight' }).getByRole('button', { name: '45 lbs' })).toHaveAttribute('aria-pressed', 'true');
  const kg = (await tablica(page, 'mjerenja'))[0].kg as number;
  await page.goto('/napredak');
  await page.getByRole('tab', { name: 'Body' }).click();
  await expect(page.locator('main')).toContainText(`${Math.round((kg / 0.45359237) * 10) / 10} lbs`);
  await page.getByRole('button', { name: 'Add measurement', exact: true }).click();
  await page.getByLabel('Bodyweight (lbs)').fill('190');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect.poll(async () => (await tablica(page, 'mjerenja')).at(-1)!.kg).toBeCloseTo(86.1825, 3);
});
