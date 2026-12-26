import { expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

/** The workout screen when things don't go by the book: skipping, swapping, quick taps, odd numbers. */

interface S { vjezbaId: string; kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number; zagrijavanje?: boolean; ocjena?: string; sipka?: number }
const pv = (vjezbaId: string, serije = 3, x = {}) => ({ vjezbaId, serije, repMin: 8, repMax: 12, ...x });
const serija = (vjezbaId: string, kg: number, ponavljanja: number, x: Partial<S> = {}): S => ({ vjezbaId, kg, ponavljanja, ocjena: 'taman', ...x });

/** An open workout with sets already in it, and one finished a week ago. */
async function otvori(page: Page, vjezbe: ReturnType<typeof pv>[], ove: S[] = [], prosle: S[] = []) {
  await page.evaluate(async ({ vjezbe, ove, prosle }) => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'profil'], 'readwrite');
    const u = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
    const dodaj = (t: object, serije: S[], min: number) => {
      const a = tx.objectStore('treninzi').add(t);
      a.onsuccess = () => serije.forEach((s, i) => tx.objectStore('serije').add({ zagrijavanje: false, ...s, treningId: a.result, redni: i + 1, datum: u(min - i) }));
    };
    const osnova = { izPlana: false, zagrijavanje: true, zglobovi: true, istezanje: false };
    const tjedan = 7 * 24 * 60;
    if (prosle.length) dodaj({ ...osnova, datum: u(tjedan), zavrseno: u(tjedan - 60), danNaziv: 'Last week', vjezbe, xp: 50 }, prosle, tjedan - 5);
    dodaj({ ...osnova, datum: u(25), danNaziv: 'Upper', vjezbe }, ove, 20);
    const p = tx.objectStore('profil').get('ja');
    p.onsuccess = () => tx.objectStore('profil').put({ ...p.result, uputaPrvogTreninga: true, uputaZagrijavanja: true, smithSipka: 20 });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  }, { vjezbe, ove, prosle });
  await page.goto('/trening');
  await expect(page.locator('main h1')).toBeVisible();
}

/** Every set of the open workout, as it is in the database. */
const zapisano = (page: Page) => page.evaluate(async () => {
  const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const sve = <T,>(s: string) => new Promise<T[]>((r) => { const o = db.transaction(s).objectStore(s).getAll(); o.onsuccess = () => r(o.result as T[]); });
  const [treninzi, serije] = [await sve<{ id: number; zavrseno?: string }>('treninzi'), await sve<S & { treningId: number }>('serije')];
  db.close();
  const id = treninzi.find((t) => !t.zavrseno)!.id;
  return serije.filter((s) => s.treningId === id);
});
const naslov = (page: Page) => page.locator('main h1');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
});

test('on a Smith machine, last time\'s total goes into the boxes as plates and bar, not twice', async ({ page }) => {
  await otvori(page, [pv('lateralno'), pv('smith_kosi')], [], [serija('smith_kosi', 50, 8, { sipka: 20 })]);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByRole('button', { name: /^Use last time/ }).click();
  await expect(page.getByLabel(/^Plates/)).toHaveValue('30');
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[50, 20]]);
});

test('an exercise skipped today isn\'t asked for again, unless a set of it is done after all', async ({ page }) => {
  await otvori(page, [pv('lateralno', 1), pv('biceps', 1), pv('triceps_kabel', 1)]);
  const preskoci = async () => {
    await page.getByRole('button', { name: 'Something hurts?' }).click();
    await page.getByRole('button', { name: 'Skip this exercise today' }).click();
  };
  const odradi = async () => {
    await page.getByLabel(/^Weight/).fill('10');
    await page.getByLabel('Reps', { exact: true }).fill('10');
    await page.getByRole('button', { name: 'Just right' }).click();
    await page.getByRole('button', { name: /^Save \d/ }).click();
  };
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await page.getByRole('button', { name: /show all$/ }).click();
  await expect(page.getByRole('dialog').getByText('Skipped')).toHaveCount(2);
  await page.keyboard.press('Escape');
  // Left and opened again: still skipped.
  await page.reload();
  // The skipped one done after all counts, and the workout then ends without the other.
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await odradi();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await odradi();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
});

test('the arrows and a swipe go forward and back, and numbers typed but not saved wait for the way back', async ({ page }, info) => {
  await otvori(page, [pv('lateralno'), pv('biceps'), pv('triceps_kabel')]);
  const natrag = page.getByRole('button', { name: 'Previous', exact: true });
  const naprijed = page.getByRole('button', { name: 'Next', exact: true });
  await expect(natrag).toBeDisabled();
  await page.getByLabel(/^Weight/).fill('12.5');
  await page.getByLabel('Reps', { exact: true }).fill('9');
  await page.getByRole('button', { name: 'Just right' }).click();
  await naprijed.click();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await expect(page.getByLabel(/^Weight/)).toHaveValue('');
  await natrag.click();
  await expect(naslov(page)).toHaveText(/^Lateral Raise/);
  await expect(page.getByLabel(/^Weight/)).toHaveValue('12.5');
  await expect(page.getByLabel('Reps', { exact: true })).toHaveValue('9');
  await expect(page.getByRole('button', { name: 'Just right' })).toHaveAttribute('aria-pressed', 'true');

  if (info.project.name === 'iphone') return; // Fingers are drawn through Chrome's own tools.
  const cdp = await page.context().newCDPSession(page);
  const povuci = async (od: number, doo: number, dy = 0) => {
    const { y, height } = (await page.locator('.vjezba-prijelaz').boundingBox())!;
    const t = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, k = 0) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y + height * 0.45 + k }] });
    await t('touchStart', od);
    for (let i = 1; i <= 8; i++) { await t('touchMove', od + ((doo - od) * i) / 8, (dy * i) / 8); await page.waitForTimeout(16); }
    await t('touchEnd');
  };
  await povuci(300, 120);
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  // Up or down, a nudge, or from the very edge, where the phone has its own way back: nothing turns.
  await povuci(200, 175, 120);
  await povuci(200, 190);
  await povuci(8, 260);
  await page.waitForTimeout(400);
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await povuci(100, 290);
  await expect(naslov(page)).toHaveText(/^Lateral Raise/);
  // Nothing before the first one.
  await povuci(100, 290);
  await page.waitForTimeout(400);
  await expect(naslov(page)).toHaveText(/^Lateral Raise/);
  await expect(page.locator('.vjezba-prijelaz')).toHaveCSS('transform', 'none');
  await expect(page.getByLabel(/^Weight/)).toHaveValue('12.5');
});

test('stretching opened by accident goes back to the workout', async ({ page }) => {
  await otvori(page, [pv('bench')], [serija('bench', 60, 8)]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Save \d|Type your set|Pick how it felt)/ })).toBeVisible();
});

test('swapped after two sets, the exercise keeps them and the new one takes the rest', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4), pv('biceps')], [serija('lateralno', 10, 12), serija('lateralno', 10, 11)]);
  await page.getByRole('button', { name: 'More for this exercise' }).click();
  await page.getByRole('button', { name: 'Swap exercise' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Lateral Raise \(Cable\)/ }).first().click();
  await expect(naslov(page)).toHaveText('Lateral Raise (Cable)');
  await page.getByRole('button', { name: /show all$/ }).click();
  await expect(page.getByRole('dialog').locator('.popis-red')).toHaveText([/Lateral Raise \(Dumbbell\)2\/2/, /Lateral Raise \(Cable\)0\/2/, /Biceps Curl \(Dumbbell\)0\/3/]);
});

test('the first workout: the 1 tapped in the window is a warm-up set on the screen behind it', async ({ page }) => {
  await page.locator('main').getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  const uputa = page.getByRole('dialog', { name: 'Your first workout' });
  await expect(page.locator('h1').first()).toHaveText('Goblet Squat (Dumbbell)');
  const red = uputa.locator('.uputa-red');
  await expect(red).toHaveText('1Tap the 1 to warm up');
  await expect(uputa).toContainText('about half the weight, 10 easy reps');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/uputa-prije.png` });
  // On and off again, like the number in the table.
  await red.click();
  await expect(red).toHaveText('WNow it\'s a warm-up');
  await red.click();
  await expect(red).toHaveAttribute('aria-pressed', 'false');
  await red.click();
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/uputa-poslije.png` });
  // Everything fits a small phone, the button too.
  await page.setViewportSize({ width: 320, height: 568 });
  await uputa.getByRole('button', { name: 'Okay' }).scrollIntoViewIfNeeded();
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/uputa-320.png` });
  await uputa.getByRole('button', { name: 'Okay' }).click();
  await page.setViewportSize({ width: 360, height: 780 });

  const broj = page.getByRole('button', { name: 'Set 1: warm-up set' });
  await expect(broj).toHaveText('W');
  await expect(page.locator('.zag-preporuka')).toContainText('About half the weight, 10 easy reps.');
  await expect(page.getByLabel('Reps')).toHaveAttribute('placeholder', '10');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/uputa-ispod.png` });
  await page.getByLabel(/^Weight/).fill('10');
  await page.getByLabel('Reps').fill('10');
  await page.getByRole('button', { name: /^Save 10 × 10/ }).click();
  // Done, and the first real set is next: with its own reps, and nothing more about warming up.
  await expect(broj).toHaveText('1');
  await expect(page.getByLabel('Reps')).toHaveAttribute('placeholder', '6');
  await expect(page.locator('.zag-preporuka')).toHaveCount(0);
  await page.reload();
  await expect(uputa).toHaveCount(0);
});

test('warm-up sets: a quick double tap logs one, and a circle ticks its own row', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 10), serija('bench', 100, 10), serija('bench', 100, 9)]);
  const krugovi = page.getByRole('button', { name: /^Done: warm-up/ });
  // On a phone this short only the next one shows until the rest is asked for.
  await expect(krugovi).toHaveCount(1);
  await page.getByRole('button', { name: /show all$/ }).last().click();
  await expect(krugovi).toHaveCount(3);
  const drugi = (await krugovi.nth(1).getAttribute('aria-label'))!;
  await krugovi.nth(1).click();
  await expect(krugovi).toHaveCount(2);
  await page.waitForTimeout(400);
  await expect(page.getByRole('button', { name: drugi })).toHaveCount(0);
  // Taps in the same breath: before the first one is even on screen, and just after.
  await page.getByRole('button', { name: /^Save [\d.]+ × \d+/ }).evaluate((g: HTMLElement) => { g.click(); for (const ms of [0, 30, 250]) setTimeout(() => g.click(), ms); });
  await expect(krugovi).toHaveCount(1);
  await page.waitForTimeout(600);
  expect((await zapisano(page)).map((s) => [s.ponavljanja, s.zagrijavanje])).toEqual([[5, true], [10, true]]);
});

test('a workout of cardio only goes straight to the finish, without an empty stretching screen', async ({ page }) => {
  await otvori(page, [{ vjezbaId: 'treadmill_running', serije: 1, repMin: 1200, repMax: 3600 }]);
  await page.getByLabel('Minutes').fill('25');
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toBeVisible();
});

test('one more set today changes neither the advice nor the suggested weight', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [], [serija('lateralno', 10, 12), serija('lateralno', 10, 12), serija('lateralno', 10, 12)]);
  const savjet = page.locator('.savjet-red');
  const prije = await savjet.innerText();
  expect(prije).toContain('every set hit 12');
  await page.getByRole('button', { name: /^Last time .*, show all$/ }).click();
  await page.getByRole('button', { name: 'More for this exercise' }).click();
  await page.getByRole('button', { name: 'One more set today' }).click();
  await expect(page.locator('table.serije tbody tr')).toHaveCount(4);
  await expect(savjet).toHaveText(prije);
});

test('impossible numbers say why, also in a warm-up set, and a rating can be taken off a saved set', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 8)]);
  await page.getByLabel(/^Weight/).fill('6250');
  await expect(page.getByRole('alert')).toHaveText(/can't be right/);
  await expect(page.getByRole('button', { name: /^Save [\d.]+ × \d+/ })).toBeDisabled();
  await page.getByLabel(/^Weight/).fill('');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel(/^Weight/).fill('60');
  await page.getByLabel('Reps', { exact: true }).fill('120');
  await expect(page.getByRole('alert')).toHaveText('Up to 100 reps in one set.');
  await page.getByLabel('Reps', { exact: true }).fill('12');
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['tesko']);
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: 'Save change' }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena ?? null)).toEqual([null]);
});

test('a workout opened days ago and trained today is today\'s, and as long as it took', async ({ page }) => {
  await otvori(page, [pv('lateralno', 1)]);
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('treninzi', 'readwrite');
    const sve = tx.objectStore('treninzi').getAll();
    sve.onsuccess = () => tx.objectStore('treninzi').put({ ...sve.result.find((t) => !t.zavrseno), datum: new Date(Date.now() - 3 * 864e5).toISOString() });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page.getByLabel('Workout time')).toHaveText(/^0:0\d$/);
  await page.getByLabel(/^Weight/).fill('10');
  await page.getByLabel('Reps', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await page.getByRole('button', { name: 'Skip stretching' }).click();
  await expect(page.getByText(/^1 working set in \d+:\d\d\.$/)).toBeVisible();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  await page.goto('/povijest');
  // Not the 72 hours since it was opened.
  await expect(page.locator('.pov-red')).toHaveCount(1);
  await expect(page.locator('.pov-desno')).toHaveText(/min$/);
  await expect(page.locator('.pov-desno')).not.toHaveText(/ h /);
  await expect(page.locator('.kal-dan.danas.odraden')).toHaveCount(1);
});

test('last time\'s weight taken over after a change to pounds is the same weight, not a new PR', async ({ page }) => {
  await otvori(page, [pv('bench', 1)], [], [serija('bench', 60, 8)]);
  await page.getByRole('button', { name: 'More for this exercise' }).click();
  await page.getByRole('button', { name: 'This one is in lbs' }).click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByRole('button', { name: /^Use last time/ }).click();
  await expect(page.getByLabel(/^Weight/)).toHaveValue('132.3');
  await page.getByRole('button', { name: 'Hard', exact: true }).click();
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([60]);
});

test('a number that can\'t be read is never saved as another one, and the button says why it\'s grey', async ({ page }) => {
  await otvori(page, [pv('bench'), pv('zgibovi'), pv('plank')], [], [serija('bench', 100, 8)]);
  await page.getByLabel(/^Weight/).fill('52.5.');
  await expect(page.getByRole('alert')).toHaveText('"52.5." isn\'t a number: check it.');
  await expect(page.getByRole('button', { name: /^Save [\d.]+ × \d+/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel(/^Assistance/).fill('20.5.');
  await page.getByLabel('Reps', { exact: true }).fill('8');
  await page.getByRole('button', { name: 'Just right' }).click();
  await expect(page.getByRole('alert')).toHaveText('"20.5." isn\'t a number: check it.');
  await expect(page.locator('.dno .gumb.glavni')).toBeDisabled();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  // A stopwatch forgotten over an hour ago.
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('musculus-tijek')!).idx)).toBe(2);
  await page.evaluate(() => {
    const stari = localStorage.getItem('musculus-tijek')!;
    // Written as the page goes, after the screen's own last word.
    window.addEventListener('pagehide', () => localStorage.setItem('musculus-tijek', JSON.stringify({ ...JSON.parse(stari), stoperica: Date.now() - 3700e3 })));
  });
  await page.reload();
  await expect(page.getByRole('alert')).toHaveText('Up to 3600 seconds at a time. Stop the stopwatch and type in the seconds.');
  expect(await zapisano(page)).toEqual([]);
});

test('after a deleted or corrected set the grey suggestion is for the set that comes now', async ({ page }) => {
  const val = { setovi: [{ posto: 65, ponavljanja: 5 }, { posto: 75, ponavljanja: 5 }, { posto: 85, ponavljanja: 5 }] };
  // A best of 120 kg for one rep: the percentages give 77.5, 90 and 100.
  await otvori(page, [pv('bench', 3, val), pv('lateralno', 2, { dropset: true })], [], [serija('bench', 120, 1)]);
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  const kg = page.getByLabel(/^Weight/);
  const odradi = async (tezina: string) => {
    await kg.fill(tezina);
    await page.getByLabel('Reps', { exact: true }).fill('5');
    await page.getByRole('button', { name: 'Just right' }).click();
    await page.getByRole('button', { name: /^Save \d/ }).click();
  };
  await expect(kg).toHaveAttribute('placeholder', '77.5');
  await odradi('77.5');
  await expect(kg).toHaveAttribute('placeholder', '90');
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(kg).toHaveAttribute('placeholder', '77.5');
  // 14 typed instead of 10, seen only after both sets: the drop set follows the right one.
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await odradi('10');
  // Saved, and only then the next one is typed.
  await expect(kg).toHaveAttribute('placeholder', '10');
  await odradi('14');
  await expect(kg).toHaveAttribute('placeholder', '12');
  await page.getByRole('button', { name: /done, show all$/ }).click();
  await page.getByRole('button', { name: 'Edit set 2' }).click();
  await kg.fill('10');
  await page.getByRole('button', { name: 'Save change' }).click();
  await expect(kg).toHaveAttribute('placeholder', '8');
});

test('a workout note takes 300 characters and keeps every one it shows', async ({ page }) => {
  await otvori(page, [pv('treadmill_running', 1)], [{ vjezbaId: 'treadmill_running', sekunde: 1500 }]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  const biljeska = page.getByLabel(/^Workout note/);
  await biljeska.focus();
  await page.keyboard.insertText(`${'a'.repeat(298)}💪 and more`);
  const vidi = `${'a'.repeat(298)}💪`;
  await expect(biljeska).toHaveValue(vidi);
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  await page.goto('/');
  const spremljena = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const t = await new Promise<{ biljeska?: string }[]>((r) => { const o = db.transaction('treninzi').objectStore('treninzi').getAll(); o.onsuccess = () => r(o.result); });
    db.close();
    return t.at(-1)!.biljeska;
  });
  expect(spremljena).toBe(vidi);
});

test('a workout of stretching only doesn\'t claim the daily max was reached', async ({ page }) => {
  // By the league's rules from 28 December 2026 on, stretching earns nothing.
  await page.clock.setFixedTime(new Date('2027-01-06T18:00:00'));
  await otvori(page, [pv('cat_cow', 1)], [{ vjezbaId: 'cat_cow', sekunde: 60 }, { vjezbaId: 'cat_cow', sekunde: 60 }]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  await expect(page.getByRole('heading', { name: 'Workout done' }).or(page.getByRole('button', { name: 'Continue' })).first()).toBeVisible();
  while (!(await page.getByRole('heading', { name: 'Workout done' }).isVisible())) await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('No points: stretching and mobility don\'t earn any on their own.')).toBeVisible();
});

test('a warm-up written in Settings is kept when the screen closes with the cursor still in it', async ({ page }) => {
  await page.goto('/postavke');
  await page.locator('a[href="/postavke/zagrijavanje"]').click();
  await page.getByLabel('General warm-up').fill('10 min rowing');
  // Android's back button and gesture: no tap anywhere else first.
  await page.evaluate(() => history.back());
  await expect(page).not.toHaveURL(/zagrijavanje/);
  await page.goto('/postavke/zagrijavanje');
  await expect(page.getByLabel('General warm-up')).toHaveValue('10 min rowing');
});

test('the rest can be stretched or cut by 15 seconds, and the main button says what is still missing', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)]);
  await expect(page.getByRole('button', { name: /^Type your set/ })).toBeDisabled();
  await page.getByLabel(/^Weight/).fill('10');
  await page.getByLabel('Reps', { exact: true }).fill('12');
  await expect(page.getByRole('button', { name: /^Pick how it felt/ })).toBeDisabled();
  expect(await zapisano(page), 'nothing is saved without a rating').toEqual([]);
  await page.getByRole('button', { name: 'Just right' }).click();
  await page.getByRole('button', { name: /^Save \d/ }).click();
  await expect.poll(async () => (await zapisano(page)).length).toBe(1);
  const sekundi = async () => { const [m, s] = (await page.locator('.odmor-broj').innerText()).split(':').map(Number); return m * 60 + s; };
  const prije = await sekundi();
  await page.getByRole('button', { name: '15 seconds more' }).click();
  await expect.poll(sekundi).toBeGreaterThan(prije + 8);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: '15 seconds less' }).click();
  await expect.poll(sekundi).toBeLessThan(prije - 25);
});

test('a set better than every one before it turns gold and gets its stamp, one that only matches it doesn\'t', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await otvori(page, [pv('lateralno', 4)], [], [serija('lateralno', 10, 10)]);
  const gumb = page.locator('.dno .glavni');
  const upisi = async (kg: string, rep: string) => {
    await page.getByLabel(/^Weight/).fill(kg);
    await page.getByLabel('Reps', { exact: true }).fill(rep);
    await expect(gumb).toBeDisabled();
    await page.getByRole('button', { name: 'Just right' }).click();
    await expect(gumb).toHaveText(new RegExp(`^Save ${kg} × ${rep}`));
    const prije = (await zapisano(page)).length;
    await gumb.click();
    await expect.poll(async () => (await zapisano(page)).length).toBe(prije + 1);
  };
  const zlatni = page.locator('.serije tr.rekord');
  await upisi('10', '10');
  await expect(zlatni).toHaveCount(0);
  await upisi('12', '10');
  await expect(zlatni).toHaveCount(1);
  await expect(zlatni).toContainText('12 × 10');
  await expect(zlatni.locator('.pr-pecat')).toHaveText('PR');
  await expect(page.getByRole('status').filter({ hasText: 'New personal record' })).toHaveCount(1);
  await upisi('12', '10');
  await expect(zlatni).toHaveCount(1);
  // The stamp fits beside the set and its rating on the narrowest phone, and a short one keeps it on the folded row.
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(page.locator('.sazeto .pr-pecat')).toBeVisible();
  await page.getByRole('button', { name: /done, show all$/ }).click();
  await expect(zlatni.locator('.pr-pecat')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test('the record of the day is the biggest thing on the summary, and History shows that set with its stamp', async ({ page }) => {
  await otvori(page, [pv('lateralno'), pv('bench')], [serija('lateralno', 12.5, 10), serija('bench', 102.5, 10)], [serija('lateralno', 12, 10), serija('bench', 60, 8)]);
  const id = await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('treninzi', 'readwrite');
    const id = await new Promise<number>((r) => { const o = tx.objectStore('treninzi').getAll(); o.onsuccess = () => {
      const t = (o.result as { id: number; zavrseno?: string }[]).find((x) => !x.zavrseno)!;
      tx.objectStore('treninzi').put({ ...t, zavrseno: new Date().toISOString() });
      r(t.id);
    }; });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
    sessionStorage.setItem(`rang-prikazan-${id}`, '1');
    return id;
  });
  await page.goto(`/kraj/${id}`);
  const heroj = page.getByRole('region', { name: 'New PR: Bench Press (Barbell), 102.5 kg × 10' });
  await expect(heroj).toContainText(/up [\d.]+ kg/);
  await expect(page.getByRole('heading', { name: 'One more PR' })).toBeVisible();
  // The longest numbers there are still fit, stamp and all, on the narrowest phone too.
  for (const width of [360, 320]) {
    await page.setViewportSize({ width, height: 640 });
    await page.waitForTimeout(700);
    const pecat = (await heroj.locator('.pr-pecat').boundingBox())!;
    expect(pecat.x + pecat.width).toBeLessThan(width - 8);
  }
  await page.goto('/povijest');
  const red = page.getByRole('link', { name: /Upper/ }).first();
  await expect(red).toContainText('PR');
  await expect(red.locator('b.zlatna')).toHaveText('102.5 kg × 10');
  await expect(page.locator('.pov-heroj')).toContainText(/2 PRs/);
});
