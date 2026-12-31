import { expect, type Page } from '@playwright/test';
import { gotovo, kartica, kutija, ocijeni, ploca, prvaPitanja, sad, serijaBr, test, upisi } from './pomoc';

/** The workout screen, and when things don't go by the book: skipping, swapping, quick taps, odd numbers. */

interface S { vjezbaId: string; kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number; zagrijavanje?: boolean; ocjena?: string; sipka?: number }
const pv = (vjezbaId: string, serije = 3, x = {}) => ({ vjezbaId, serije, repMin: 8, repMax: 12, ...x });
const serija = (vjezbaId: string, kg: number, ponavljanja: number, x: Partial<S> = {}): S => ({ vjezbaId, kg, ponavljanja, ocjena: 'taman', ...x });

/** An open workout with sets already in it, and one finished a week ago. */
async function otvori(page: Page, vjezbe: ReturnType<typeof pv>[], ove: S[] = [], prosle: S[] = [], prije = 25, ostalo = {}) {
  await page.evaluate(async ({ vjezbe, ove, prosle, prije, ostalo }) => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction(['treninzi', 'serije', 'profil'], 'readwrite');
    // One workout is open at a time.
    const svi = tx.objectStore('treninzi').getAll();
    svi.onsuccess = () => { for (const t of svi.result) if (!t.zavrseno) tx.objectStore('treninzi').delete(t.id); };
    const u = (min: number) => new Date(Date.now() - min * 6e4).toISOString();
    const dodaj = (t: object, serije: S[], min: number) => {
      const a = tx.objectStore('treninzi').add(t);
      a.onsuccess = () => serije.forEach((s, i) => tx.objectStore('serije').add({ zagrijavanje: false, ...s, treningId: a.result, redni: i + 1, datum: u(min - i) }));
    };
    const osnova = { izPlana: false, zagrijavanje: true, zglobovi: true, istezanje: false };
    const tjedan = 7 * 24 * 60;
    if (prosle.length) dodaj({ ...osnova, datum: u(tjedan), zavrseno: u(tjedan - 60), danNaziv: 'Last week', vjezbe, xp: 50 }, prosle, tjedan - 5);
    dodaj({ ...osnova, datum: u(prije), danNaziv: 'Upper', vjezbe, ...ostalo }, ove, prije - 5);
    const p = tx.objectStore('profil').get('ja');
    p.onsuccess = () => tx.objectStore('profil').put({ ...p.result, uputaPrvogTreninga: true, uputaZagrijavanja: true, smithSipka: 20 });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  }, { vjezbe, ove, prosle, prije, ostalo });
  await page.goto('/trening');
  await expect(page.locator('main h2').first()).toBeVisible();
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
/** The open workout itself. */
const trening = (page: Page) => page.evaluate(async () => {
  const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const svi = await new Promise<{ zavrseno?: string; zagrijavanje: boolean; zglobovi: boolean; bezPripreme?: boolean }[]>((r) => { const o = db.transaction('treninzi').objectStore('treninzi').getAll(); o.onsuccess = () => r(o.result); });
  db.close();
  return svi.find((t) => !t.zavrseno);
});
/** The name of what is next, on its card in the yellow frame. */
const naslov = (page: Page) => page.locator('.vk.ak h2').first();
const vise = async (page: Page, vjezba: string | RegExp, izbor: string | RegExp) => {
  await kartica(page, vjezba).getByRole('button', { name: /^More for/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: izbor }).click();
};
const tipke = (page: Page) => ploca(page).getByRole('group', { name: 'Number pad' });
const tipka = (page: Page, t: string) => tipke(page).getByRole('button', { name: t, exact: true }).click();
/** The big key under the digits and the answers. */
async function velika(page: Page, naziv: 'Next' | 'Done') {
  // Two taps on it closer than that are a double tap, which counts once.
  await page.waitForTimeout(400);
  await ploca(page).locator('.ploca-dalje', { hasText: naziv }).click();
}
/** Opens the bar's box by the number under the name. Right after a set is done the list takes no taps, for a moment. */
const otvoriSipku = (page: Page, broj: ReturnType<Page['locator']>) => expect(async () => { await broj.click(); await expect(ploca(page)).toContainText(/The (empty|EZ) bar/, { timeout: 300 }); }).toPass();
const poruka = (page: Page) => page.locator('.trening-poruka');
/** A finger that pulls a set aside and lets go. */
async function povuci(page: Page, red: ReturnType<Page['locator']>, dx: number) {
  // In the middle of the screen, clear of the rest at the bottom.
  await red.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const b = (await red.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx / 2, y, { steps: 4 });
  await page.mouse.move(x + dx, y, { steps: 4 });
  await page.mouse.up();
}
/** The profile in the database, changed first when asked to. */
const profil = (page: Page, promijeni?: (p: Record<string, unknown>) => void) => page.evaluate(async (kod) => {
  const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const tx = db.transaction('profil', 'readwrite'), s = tx.objectStore('profil'), o = s.get('ja');
  await new Promise((r) => { o.onsuccess = () => { if (kod) { new Function('p', `(${kod})(p)`)(o.result); s.put(o.result); } }; tx.oncomplete = r; });
  db.close();
  return o.result as { sipka?: number; smithSipka?: number; ezSipka?: number };
}, promijeni?.toString());

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
  await prvaPitanja(page);
});

test('on a Smith machine, last time\'s total goes into the boxes as plates and bar, not twice', async ({ page }) => {
  await otvori(page, [pv('lateralno'), pv('smith_kosi')], [], [serija('smith_kosi', 50, 8, { sipka: 20 })]);
  const prva = serijaBr(page, 'Incline Press', 1);
  await kutija(prva, 'rep').click();
  await ploca(page).getByRole('button', { name: 'Use last time: 30 × 8' }).click();
  await expect(kutija(prva, 'kg')).toHaveAccessibleName('Plates, set 1: 30');
  await ocijeni(page, undefined, prva);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[50, 20]]);
});

test('a Smith bar has a box of its own until it is known; typed, it is remembered, and changed later it is for this workout only', async ({ page }) => {
  await otvori(page, [pv('smith_kosi', 2), pv('bench_press_smith', 1)], [], [serija('smith_kosi', 50, 9)]);
  await profil(page, (p) => { delete p.smithSipka; });
  await page.reload();
  const kosi = kartica(page, 'Incline Press'), bench = kartica(page, 'Bench Press'), sipka = kosi.getByRole('button', { name: /^Weight of the bar/ }), broj = kosi.locator('.sipka-broj');
  // Not known yet: asked for over the sets, with 10 kg in grey.
  await expect(kosi).toContainText('How heavy is the empty bar?');
  await expect(sipka).toHaveAccessibleName('Weight of the bar (kg): 10');
  await expect(broj).toHaveCount(0);
  await sipka.click();
  await tipka(page, '8'); await tipka(page, '0');
  await velika(page, 'Done');
  await expect(poruka(page)).toContainText('No bar weighs 80 kg: check the number.');
  await tipka(page, 'Delete a digit');
  await velika(page, 'Done');
  // Now it's a number under the name, on every machine like it, and in Settings.
  await expect(broj).toHaveText('8 kg');
  await expect(bench.locator('.sipka-broj')).toHaveText('8 kg');
  await expect(kosi.locator('.sipka-red')).toHaveClass(/zatvoren/);
  await expect.poll(async () => (await profil(page)).smithSipka).toBe(8);
  // 50 kg last time is 42 of plates on it.
  const prva = serijaBr(page, 'Incline Press', 1);
  await kutija(prva, 'kg').click();
  await expect(ploca(page).getByRole('button', { name: 'Use last time: 42 × 9' })).toBeVisible();
  await upisi(page, { kg: '40', rep: '10' }, prva);
  await ocijeni(page, undefined, prva);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[48, 8]]);
  // Another machine: from now on in this workout, and the set already done keeps its own.
  await otvoriSipku(page, broj);
  await tipka(page, '1'); await tipka(page, '0');
  await velika(page, 'Done');
  await expect(broj).toHaveText('10 kg');
  await expect(kutija(prva, 'kg')).toHaveAccessibleName('Plates, set 1: 40');
  await expect(kutija(serijaBr(page, 'Incline Press', 2), 'kg')).toHaveAccessibleName('Plates, set 2: 38');
  await expect(bench.locator('.sipka-broj')).toHaveText('10 kg');
  await page.waitForTimeout(300);
  expect((await profil(page)).smithSipka).toBe(8);
});

test('a Smith bar nobody typed is 10 kg for this workout, taken by the first warm-up set', async ({ page }) => {
  await otvori(page, [pv('smith_kosi', 2)], [], [serija('smith_kosi', 50, 9)]);
  await profil(page, (p) => { delete p.smithSipka; });
  await page.reload();
  const kosi = kartica(page, 'Incline Press');
  await expect(kosi).toContainText('How heavy is the empty bar?');
  // Straight to a warm-up set: nothing holds it up, and the box folds into the number under the name.
  await gotovo(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.zagrijavanje, s.sipka])).toEqual([[true, 10]]);
  await expect(kosi.locator('.sipka-broj')).toHaveText('10 kg');
  await expect(kosi.locator('.sipka-red')).toHaveClass(/zatvoren/);
  const prva = serijaBr(page, 'Incline Press', 1);
  await upisi(page, { kg: '40', rep: '9' }, prva);
  await ocijeni(page, undefined, prva);
  await expect.poll(async () => (await zapisano(page)).filter((s) => !s.zagrijavanje).map((s) => [s.kg, s.sipka])).toEqual([[50, 10]]);
  // Nobody said 10, so it isn't in Settings; the first one typed is.
  expect((await profil(page)).smithSipka).toBeUndefined();
  await otvoriSipku(page, kosi.locator('.sipka-broj'));
  await tipka(page, '1'); await tipka(page, '2');
  await velika(page, 'Done');
  await expect(kosi.locator('.sipka-broj')).toHaveText('12 kg');
  await expect.poll(async () => (await profil(page)).smithSipka).toBe(12);
});

test('the barbell is 20 kg and the EZ bar 10 without asking, the weight is typed with them, and either can be changed for a workout', async ({ page }) => {
  await otvori(page, [pv('bench', 1), pv('ez_bar_curl', 1), pv('preacher_curl_ez', 1)], [], [serija('bench', 60, 8), serija('ez_bar_curl', 30, 9)]);
  const bench = kartica(page, 'Bench Press'), ez = kartica(page, /^Biceps Curl/), preacher = kartica(page, /^Preacher Curl/);
  await expect(bench.locator('.sipka-broj')).toHaveText('20 kg');
  await expect(ez.locator('.sipka-broj')).toHaveText('10 kg');
  await bench.getByRole('button', { name: '20 kg, change the bar' }).click();
  await expect(bench).toContainText('How heavy is the empty bar?');
  await tipka(page, '1'); await tipka(page, '5');
  await velika(page, 'Done');
  await expect(bench.locator('.sipka-broj')).toHaveText('15 kg');
  // Less than the bar can't be the total.
  await upisi(page, { kg: '10' }, serijaBr(page, 'Bench Press', 1));
  await velika(page, 'Next');
  await expect(poruka(page)).toContainText('That\'s less than the 15 kg bar. Type the total, bar included.');
  const curl = serijaBr(page, /^Biceps Curl/, 1);
  await upisi(page, { kg: '30', rep: '10' }, curl);
  await ocijeni(page, undefined, curl);
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([30]);
  await otvoriSipku(page, preacher.getByRole('button', { name: '10 kg, change the bar' }));
  await tipka(page, '7');
  await velika(page, 'Done');
  await expect(preacher.locator('.sipka-broj')).toHaveText('7 kg');
  const p = await profil(page);
  expect([p.sipka, p.ezSipka]).toEqual([undefined, undefined]);
});

test('an exercise skipped today isn\'t asked for again, unless a set of it is done after all', async ({ page }) => {
  await otvori(page, [pv('lateralno', 1), pv('biceps', 1), pv('triceps_kabel', 1)]);
  await vise(page, 'Lateral Raise', 'Skip this exercise today');
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await vise(page, 'Biceps Curl', 'Something hurts?');
  await page.getByRole('button', { name: 'Skip this exercise today' }).click();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await expect(page.locator('.vk h2').getByText('Skipped')).toHaveCount(2);
  // Left and opened again: still skipped.
  await page.reload();
  await expect(page.locator('.vk h2').getByText('Skipped')).toHaveCount(2);
  // The skipped one done after all counts, and the workout then ends without the other.
  await kartica(page, 'Biceps Curl').getByRole('button', { name: 'Open Biceps Curl' }).click();
  const curl = serijaBr(page, 'Biceps Curl', 1);
  await upisi(page, { kg: '10', rep: '10' }, curl);
  await ocijeni(page, undefined, curl);
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await upisi(page, { kg: '10', rep: '10' });
  await ocijeni(page);
  await expect(naslov(page)).toHaveText('Stretching');
  await expect(page.locator('.vk h2').getByText('Skipped')).toHaveCount(1);
});

test('every set of every exercise is there from the start, any can be typed first, and typed numbers outlast a closed app', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), pv('biceps', 2), pv('triceps_kabel', 2)]);
  await expect(page.locator('.serija')).toHaveCount(6);
  await upisi(page, { kg: '12.5', rep: '9' });
  // The machine is taken: the last one first.
  for (const kg of ['20', '22.5']) {
    const red = kartica(page, 'Triceps Pushdown').locator('.serija:not(.gotova)').first();
    await upisi(page, { kg, rep: '10' }, red);
    await ocijeni(page, undefined, red);
    await expect(page.locator('.odmor-broj')).toBeVisible();
  }
  // Done, it folds to its name and the first one still open is next, with the numbers typed before.
  await expect(kartica(page, 'Triceps Pushdown')).toHaveClass(/ sk/);
  await expect(naslov(page)).toHaveText(/^Lateral Raise/);
  await expect(page.getByRole('img', { name: '1 of 3 exercises done' })).toBeVisible();
  await expect(sad(page)).toContainText('12.5');
  await page.reload();
  await expect(kutija(sad(page), 'kg')).toHaveAccessibleName('Weight, set 1: 12.5');
  await expect(kutija(sad(page), 'rep')).toHaveAccessibleName('Reps, set 1: 9');
  // The small line opens the folded one again, and closes it.
  const t = kartica(page, 'Triceps Pushdown');
  await t.getByRole('button', { name: 'Open Triceps Pushdown' }).click();
  await expect(kutija(t.locator('.serija').nth(1), 'kg')).toHaveAccessibleName('Weight, set 2: 22.5');
  await t.getByRole('button', { name: 'Close Triceps Pushdown' }).click();
  await expect(t).toHaveClass(/ sk/);
});

test('Done saves a set as written, rated or not; a tap on the tick takes it back with its numbers', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), pv('biceps', 1)], [], [serija('lateralno', 10, 9), serija('lateralno', 10, 9)]);
  const pitanje = page.getByRole('group', { name: 'How did it feel?' }), prva = serijaBr(page, 'Lateral Raise', 1), done = prva.getByRole('button', { name: 'Done, set 1' });
  // The suggestion as it stands, 10 kg for one rep more than last time.
  await expect(prva).toContainText('10kg10repsfeelDone');
  await expect(done).toHaveClass(/spremno/);
  await done.click();
  // Nothing is asked: the set is there without a rating, and gets one whenever its box is tapped.
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[10, 10, undefined]]);
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await expect(pitanje).toHaveCount(0);
  await ocijeni(page, 'Hard', prva);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[10, 10, 'tesko']]);
  await expect(done).toHaveAttribute('aria-pressed', 'true');
  await expect(prva.getByRole('button', { name: 'Rating, set 1: Hard' })).toBeVisible();
  await expect(pitanje).toBeHidden();
  await expect(page.locator('.odmor')).toContainText('Rest, then 10 kg × 10');
  await page.waitForTimeout(400);
  await done.click();
  await expect.poll(async () => (await zapisano(page)).length).toBe(0);
  await expect(page.locator('.odmor')).toHaveCount(0);
  await expect(prva).toHaveClass(/sada/);
  // Its answer is still there, so Done is all it takes.
  await page.waitForTimeout(400);
  await done.click();
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[10, 10, 'tesko']]);
  // Opened again it's the rest, and Skip ends it.
  await page.reload();
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.locator('.odmor')).toHaveCount(0);
  expect(await zapisano(page)).toHaveLength(1);
});

test('a double tap is one tap: on Done, on an answer in a superset, and on a digit it is two digits', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), { ...pv('biceps', 2), uz: true } as ReturnType<typeof pv>], [], [serija('lateralno', 10, 12), serija('biceps', 12, 12)]);
  const dvaput = async (gumb: ReturnType<Page['locator']>) => { const b = (await gumb.boundingBox())!; await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2, { delay: 20 }); };
  const ocjena = ploca(page).locator('.ocjena');
  await sad(page).getByRole('button', { name: /^Rating,/ }).click();
  await page.waitForTimeout(400);
  await dvaput(ocjena.getByRole('button', { name: 'Just right' }));
  await dvaput(ploca(page).getByRole('button', { name: 'Done', exact: true }));
  // Straight on to the other exercise of the superset, without a rest.
  await expect(sad(page)).toHaveAttribute('data-krug', 'r0');
  await expect(page.locator('.odmor')).toContainText('No rest. Biceps Curl, 12 kg × 12');
  await page.waitForTimeout(600);
  expect(await zapisano(page)).toHaveLength(1);
  await expect(ploca(page)).toHaveCount(0);
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).length).toBe(2);
  await expect(page.locator('.odmor-broj')).toBeVisible();
  // A set with its answer is ticked by a double tap, not ticked and taken back.
  await upisi(page, { rep: '1' });
  await dvaput(tipke(page).getByRole('button', { name: '1', exact: true }));
  await expect(kutija(sad(page), 'rep')).toHaveAccessibleName('Reps, set 2: 111');
  await tipka(page, 'Delete a digit');
  await velika(page, 'Next');
  await page.waitForTimeout(400);
  await ocjena.getByRole('button', { name: 'Hard' }).click();
  await dvaput(sad(page).getByRole('button', { name: /^Done,/ }));
  await page.waitForTimeout(700);
  expect((await zapisano(page)).map((s) => s.ponavljanja)).toEqual([12, 12, 11]);
});

test('Finish goes to the end whenever it is tapped, and an old set without a rating can still get one', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [serija('lateralno', 10, 10, { ocjena: undefined })]);
  await serijaBr(page, 'Lateral Raise', 1).getByRole('button', { name: 'Rating, set 1: none yet' }).click();
  await ploca(page).getByRole('button', { name: 'Easy' }).click();
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['lako']);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toContainText('2 sets not done.');
});

test('the number pad types, goes on to the next box and then to the rating, and Done at its end saves the set', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4)], [], [serija('lateralno', 10, 9)]);
  const prva = serijaBr(page, 'Lateral Raise', 1), kg = kutija(prva, 'kg'), rep = kutija(prva, 'rep');
  await expect(tipke(page)).toHaveCount(0);
  await kg.click();
  await expect(tipke(page)).toBeVisible();
  // The rest of the list stays, only quieter.
  await expect(page.locator('main')).toHaveClass(/pise/);
  for (const t of ['1', '2', 'Decimal point', '5']) await tipka(page, t);
  await expect(kg).toHaveAccessibleName('Weight, set 1: 12.5');
  await velika(page, 'Next');
  await expect(rep).toHaveClass(/ da( |$)/);
  await expect(tipke(page).getByRole('button', { name: 'Decimal point' })).toHaveCount(0);
  for (const t of ['9', 'Delete a digit', '1', '1']) await tipka(page, t);
  await expect(rep).toHaveAccessibleName('Reps, set 1: 11');
  // Back to the weight; opened again, the box starts over.
  await kg.click();
  await tipka(page, '1'); await tipka(page, '5');
  await expect(kg).toHaveAccessibleName('Weight, set 1: 15');
  await velika(page, 'Next');
  await velika(page, 'Next');
  await expect(tipke(page)).toHaveCount(0);
  const ocjena = page.getByRole('group', { name: 'How did it feel?' });
  await ocjena.getByRole('button', { name: 'Just right' }).click();
  await expect(prva.getByRole('button', { name: /^Done,/ })).toHaveClass(/spremno/);
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[15, 11, 'taman']]);
  // Only the reps typed: the grey weight goes with them.
  await upisi(page, { rep: '8' });
  await ocijeni(page, 'Hard');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja])).toEqual([[15, 11], [15, 8]]);
  // The rating at the end of the pad can be passed over with Done too.
  await upisi(page, { rep: '7' });
  await velika(page, 'Next');
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.ponavljanja, s.ocjena])).toEqual([[11, 'taman'], [8, 'tesko'], [7, undefined]]);
  await expect(ploca(page)).toHaveCount(0);
  // An emptied box goes back to its suggestion. A tap beside the boxes puts the pad away.
  await upisi(page, { kg: '4' });
  await tipka(page, 'Delete a digit');
  await naslov(page).click();
  await expect(ploca(page)).toHaveCount(0);
  await expect(kutija(sad(page), 'kg')).toHaveAccessibleName('Weight, set 4: 15');
});

test('rating turned off in Settings: its box is gone, Done saves the set straight away, and it can be turned on again', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4)], [serija('lateralno', 10, 12)], [serija('lateralno', 10, 9)]);
  const ocjene = page.getByRole('button', { name: /^Rating, / });
  await expect(ocjene.first()).toBeVisible();
  await page.goto('/postavke/upis');
  await page.getByRole('group', { name: 'Rate sets by' }).getByRole('button', { name: 'Off' }).click();
  await expect(page.locator('main')).toContainText('Only the weight and the reps.');
  await page.goto('/trening');
  await expect(sad(page)).toBeVisible();
  await expect(ocjene).toHaveCount(0);
  // The two boxes take the room it left.
  const sirina = async (red = sad(page)) => Math.round((await kutija(red, 'kg').boundingBox())!.width);
  const bezNje = await sirina();
  await upisi(page, { kg: '12' });
  await velika(page, 'Next');
  await tipka(page, '9');
  await velika(page, 'Done');
  await expect(ploca(page)).toHaveCount(0);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[10, 12, 'taman'], [12, 9, undefined]]);
  // Done alone takes the suggested numbers.
  await page.waitForTimeout(400);
  await gotovo(page);
  await expect.poll(async () => (await zapisano(page)).length).toBe(3);
  await page.goto('/postavke/upis');
  await page.getByRole('group', { name: 'Rate sets by' }).getByRole('button', { name: 'Reps in reserve' }).click();
  await expect(page.locator('main'), 'saved before the page goes').toContainText('How many more reps you could have done.');
  await page.goto('/trening');
  await expect(sad(page)).toContainText('reps left');
  expect(bezNje).toBeGreaterThan(await sirina() + 20);
});

for (const [nacin, pitanje, odgovor, ocekivano, pise] of [
  ['rir', 'How many more could you do?', /^4\+ left/, { rir: 4, ocjena: 'lako' }, '4+ left'],
  ['rpe', 'How hard was it?', /^RPE 8\.5/, { rpe: 8.5, ocjena: 'taman' }, 'RPE 8.5']
] as const) {
  test(`sets rated by ${nacin.toUpperCase()}: the answers stand in the place of the number pad, from easy to hard`, async ({ page }) => {
    await otvori(page, [pv('lateralno', 2)], [], [serija('lateralno', 10, 9)]);
    await profil(page, nacin === 'rir' ? (p) => { p.ocjenjivanje = 'rir'; } : (p) => { p.ocjenjivanje = 'rpe'; });
    await page.reload();
    const ocjena = page.getByRole('group', { name: pitanje }), otvoriOcjenu = () => sad(page).getByRole('button', { name: /^Rating,/ }).click();
    await otvoriOcjenu();
    await expect(ocjena.locator('.ocjena-red').getByRole('button')).toHaveText(nacin === 'rir' ? ['4+easy', '3', '2', '1', '0all out'] : ['6', '7', '8', '9', '10max', '6.5', '7.5', '8.5', '9.5']);
    await ocjena.getByRole('button', { name: odgovor }).click();
    await velika(page, 'Done');
    await expect.poll(async () => (await zapisano(page))[0]).toMatchObject(ocekivano);
    await expect(page.getByRole('button', { name: `Rating, set 1: ${pise}` })).toBeVisible();
    // Every answer is big enough for a thumb on the narrowest phone, and nothing sticks out.
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(400);
    await otvoriOcjenu();
    await expect(ocjena).toBeVisible();
    for (const g of await ocjena.getByRole('button').all()) { const b = (await g.boundingBox())!; expect(b.width).toBeGreaterThan(44); expect(b.height).toBeGreaterThanOrEqual(44); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test('a set pulled to the right adds another one, to the left it goes away, and Undo brings it back', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), pv('cekic', 2), { ...pv('biceps', 2), uz: true } as ReturnType<typeof pv>], [], [serija('lateralno', 10, 9), serija('cekic', 12, 9), serija('biceps', 12, 9)]);
  const l = kartica(page, 'Lateral Raise'), redovi = l.locator('.serija.radna');
  await upisi(page, { kg: '12' });
  await page.keyboard.press('Escape');
  await povuci(page, redovi.first(), 110);
  await expect(redovi).toHaveCount(3);
  await expect(l.locator('.koliko-serija')).toHaveText('3 sets');
  // Just like the one it was pulled from.
  await expect(kutija(redovi.nth(1), 'kg')).toHaveAccessibleName('Weight, set 2: 12');
  // Not far enough: nothing.
  await povuci(page, redovi.first(), -40);
  await page.waitForTimeout(500);
  await expect(redovi).toHaveCount(3);
  await ocijeni(page, 'Hard');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([12]);
  await povuci(page, redovi.first(), -110);
  await expect(redovi).toHaveCount(2);
  await expect.poll(async () => (await zapisano(page)).length).toBe(0);
  await poruka(page).getByRole('button', { name: 'Undo' }).click();
  await expect(redovi).toHaveCount(3);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ocjena])).toEqual([[12, 'tesko']]);
  await expect(redovi.first()).toHaveClass(/gotova/);
  // In a superset the whole round, and one always stays.
  const ss = kartica(page, 'Hammer Curl');
  await povuci(page, ss.locator('.serija').first(), -110);
  await expect(ss.locator('.serija')).toHaveCount(2);
  await povuci(page, ss.locator('.serija').last(), -110);
  await expect(poruka(page)).toContainText('One set has to stay.');
  await expect(ss.locator('.serija')).toHaveCount(2);
  await page.waitForTimeout(400);
  await page.reload();
  await expect(kartica(page, 'Hammer Curl').locator('.serija')).toHaveCount(2);
  await expect(kartica(page, 'Lateral Raise').locator('.serija')).toHaveCount(3);
});

test('a tap on a number adds a warm-up set over it and leaves the working set alone; a tap on the W takes it away', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2)], [], [serija('lateralno', 10, 9)]);
  const redovi = kartica(page, 'Lateral Raise').locator('.serija');
  await redovi.first().getByRole('button', { name: 'Set 1: add a warm-up set' }).click();
  await expect(redovi).toHaveCount(3);
  await expect(redovi.first()).toContainText('W4kg10repsDone');
  await expect(kutija(redovi.nth(1), 'kg')).toHaveAccessibleName('Weight, set 1: 10');
  await redovi.first().getByRole('button', { name: 'Warm-up 1: take it away' }).click();
  await expect(redovi).toHaveCount(2);
  await redovi.first().getByRole('button', { name: 'Set 1: add a warm-up set' }).click();
  await gotovo(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.zagrijavanje, s.ocjena])).toEqual([[4, 10, true, undefined]]);
  await expect(sad(page)).toContainText('1');
  await expect(page.locator('.odmor')).toContainText('Rest, then 10 kg × 10');
});

test('a stretch counts down both sides by itself, and nothing has to be timed to be done', async ({ page }) => {
  await page.clock.install();
  await otvori(page, [pv('bench', 1)], [serija('bench', 60, 8)]);
  const istezanje = kartica(page, 'Stretching'), mjerac = istezanje.getByRole('button', { name: /the timer, Doorway chest stretch/ });
  await expect(naslov(page)).toHaveText('Stretching');
  await expect(mjerac).toHaveText('2 × 30 s');
  await mjerac.click();
  await page.clock.runFor(10_000);
  await expect(mjerac).toHaveText('0:20, side 1');
  await page.clock.runFor(21_000);
  await expect(mjerac).toHaveText(/, side 2$/);
  await page.clock.runFor(31_000);
  await expect(mjerac).toHaveText('2 × 30 s');
  await expect(mjerac).toHaveClass(/odmjereno/);
  // Only the names; a tap tells how, and for what.
  await expect(istezanje.getByText('Forearm on a door frame')).toBeHidden();
  await istezanje.getByRole('button', { name: 'Doorway chest stretch', exact: true }).click();
  await expect(istezanje.getByText('Forearm on a door frame')).toBeVisible();
  await expect(istezanje.getByText('Chest, after Bench Press')).toBeVisible();
  await istezanje.getByRole('button', { name: 'Stretching done' }).click();
  await expect(istezanje).toHaveClass(/ sk/);
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toBeVisible();
});

test('the warm-up is for the exercises of the day, one Done folds it, and a set done without it leaves it skipped', async ({ page }) => {
  const priprema = kartica(page, 'Warm-up');
  await otvori(page, [pv('hack_cucanj', 1), pv('pregib_nogu', 1), pv('adukcija', 1)], [], [], 25, { zagrijavanje: false, zglobovi: false });
  await expect(naslov(page)).toHaveText('Warm-up');
  await expect(priprema.getByRole('list', { name: 'First, get the pulse up' })).toContainText('Treadmill, bike or incline walk');
  const pokreti = priprema.getByRole('list', { name: 'Then joints and mobility' });
  for (const p of ['Knee circles', 'Side leg swings', 'Slow squats']) await expect(pokreti.getByRole('button', { name: p })).toBeVisible();
  await expect(pokreti.getByRole('button', { name: 'Arm circles' })).toHaveCount(0);
  await pokreti.getByRole('button', { name: 'Knee circles' }).click();
  await expect(pokreti.getByText('Knees, for Hack Squat')).toBeVisible();
  await expect(pokreti.locator('canvas')).toBeVisible();
  await priprema.getByRole('button', { name: 'Warm-up done' }).click();
  await expect(priprema).toHaveClass(/ sk/);
  await expect(naslov(page)).toHaveText('Hack Squat');
  await expect.poll(() => trening(page)).toMatchObject({ zagrijavanje: true, zglobovi: true });
  // Another day, straight to the first set.
  await otvori(page, [pv('lateralno', 2)], [], [serija('lateralno', 10, 9)], 20, { zagrijavanje: false, zglobovi: false });
  await expect(naslov(page)).toHaveText('Warm-up');
  await ocijeni(page, undefined, serijaBr(page, 'Lateral Raise', 1));
  await expect(priprema.locator('h2')).toContainText('Skipped');
  await expect.poll(() => trening(page)).toMatchObject({ zagrijavanje: false, bezPripreme: true });
  // It can still be done after all.
  await priprema.getByRole('button', { name: 'Open Warm-up' }).click();
  await priprema.getByRole('button', { name: 'Warm-up done' }).click();
  await expect.poll(() => trening(page)).toMatchObject({ zagrijavanje: true });
  await expect(priprema.locator('h2')).not.toContainText('Skipped');
});

for (const [kakav, minuta] of [['short', 9], ['usual', 40]] as const) {
  test(`a ${kakav} first workout on a coffee day, two exercises left out: the cup turns into a tick and the badge is won`, async ({ page }) => {
    // From noon, so the workout that began up to forty minutes ago began today.
    await page.clock.setSystemTime(new Date().setHours(12, 0, 0, 0));
    await page.evaluate(async () => {
      const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
      const tx = db.transaction('profil', 'readwrite'), s = tx.objectStore('profil'), p = s.get('ja');
      const d = new Date(), danas = (d.getDay() + 6) % 7;
      const kljuc = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      p.onsuccess = () => s.put({ ...p.result, daniTreninga: [1, 3, 5].map((k) => (danas + k) % 7).sort(), kavaDani: [kljuc] });
      await new Promise((r) => { tx.oncomplete = r; });
      db.close();
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Rest day' })).toBeVisible();
    await expect(page.getByLabel(/: coffee day$/)).toHaveCount(1);
    await otvori(page, [pv('bench'), pv('veslanje_kabel'), pv('cekic'), pv('face_pull')], [serija('bench', 60, 8), serija('bench', 60, 8), serija('veslanje_kabel', 45, 10)], [], minuta);
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish and see points' }).click();
    await page.waitForURL('**/kraj/*');
    while (!(await page.getByRole('heading', { name: 'Workout done' }).isVisible())) await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'New badge' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'First workout' })).toBeVisible();
    await page.getByRole('link', { name: 'Done' }).click();
    await expect(page.getByLabel(/: workout done$/)).toHaveCount(1);
    await expect(page.getByLabel(/: coffee day$/)).toHaveCount(0);
  });
}

test('swapped after two sets, the exercise keeps them and the new one takes the rest', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4), pv('biceps')], [serija('lateralno', 10, 12), serija('lateralno', 10, 11)]);
  await kartica(page, 'Lateral Raise').getByRole('button', { name: 'Swap', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Lateral Raise \(Cable\)/ }).first().click();
  // The equipment stands in the small line under the name; read out, the name is whole.
  await expect(naslov(page)).toHaveText('Lateral Raise');
  await expect(naslov(page)).toHaveAccessibleName('Lateral Raise (Cable)');
  await expect(page.locator('.vk.ak .vk-opis')).toContainText('Cable, 8–12 reps');
  await expect(page.locator('.vk.ak .serija')).toHaveCount(2);
  // The one that keeps its sets is done, and folded.
  await expect(page.getByRole('region', { name: 'Lateral Raise (Dumbbell)' })).toHaveClass(/ sk/);
  await expect(page.getByRole('img', { name: '1 of 3 exercises done' })).toBeVisible();
});

test('a swap asks whether it is for this workout or for good, and only the second one changes the plan', async ({ page }) => {
  const uPlanu = () => page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const plan = await new Promise<{ dani: { vjezbe: { vjezbaId: string }[] }[] }>((r) => { const o = db.transaction('plan').objectStore('plan').get('aktivni'); o.onsuccess = () => r(o.result); });
    db.close();
    return plan.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId));
  });
  await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.getByRole('button', { name: 'Warm-up done' }).click();
  await page.getByRole('dialog', { name: 'Your first workout' }).getByRole('button', { name: 'Close' }).click();
  await expect(naslov(page)).toHaveAccessibleName('Goblet Squat (Dumbbell)');
  const prije = await uPlanu();
  const zamijeni = async () => {
    await page.locator('.vk.ak').getByRole('button', { name: 'Swap', exact: true }).click();
    await page.getByRole('dialog').locator('.popis button.popis-red').first().click();
    await expect(page.getByRole('dialog', { name: 'For how long?' })).toBeVisible();
  };
  // Closed without an answer, nothing is swapped.
  await zamijeni();
  await page.keyboard.press('Escape');
  await expect(naslov(page)).toHaveAccessibleName('Goblet Squat (Dumbbell)');
  await zamijeni();
  await page.getByRole('button', { name: 'Every time from now on' }).click();
  await expect(naslov(page)).not.toHaveAccessibleName('Goblet Squat (Dumbbell)');
  await expect.poll(uPlanu).not.toEqual(prije);
  const poslije = await uPlanu();
  await zamijeni();
  const sada = await naslov(page).getAttribute('aria-label') ?? await naslov(page).innerText();
  await page.getByRole('button', { name: 'Only this workout' }).click();
  await expect(naslov(page)).not.toHaveAccessibleName(sada);
  expect(await uPlanu()).toEqual(poslije);
});

test('the first workout: the number tapped in the window adds a warm-up set on the screen behind it', async ({ page }) => {
  await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  const uputa = page.getByRole('dialog', { name: 'Your first workout' });
  await expect(naslov(page)).toHaveText('Warm-up');
  await expect(uputa).toHaveCount(0);
  await page.getByRole('button', { name: 'Warm-up done' }).click();
  const red = uputa.locator('.uputa-red');
  await expect(red).toHaveText('1Tap a number to warm up');
  await expect(uputa).toContainText('about half the weight, 10 easy reps');
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/uputa-prije.png` });
  // On and off again, like the number on the card.
  await red.click();
  await expect(red).toHaveText('WWarm-up set: 10 reps');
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

  const prvi = page.locator('.vk.ak .serija').first();
  await expect(prvi).toHaveClass(/zag/);
  await expect(prvi).toHaveClass(/sada/);
  // Without a weight Done asks for it first.
  await gotovo(page);
  await expect(kutija(prvi, 'kg')).toHaveClass(/ da( |$)/);
  await page.keyboard.press('1'); await page.keyboard.press('0');
  await velika(page, 'Next');
  await velika(page, 'Done');
  // Done, and the first real set is next: with its own reps.
  await expect(prvi).toHaveClass(/gotova/);
  await expect(sad(page)).toHaveClass(/radna/);
  await expect(kutija(sad(page), 'rep')).toHaveAccessibleName('Reps, set 1: 6');
  await expect(kutija(sad(page), 'kg')).toHaveAccessibleName('Weight, set 1: empty');
  await page.reload();
  await expect(naslov(page)).toHaveAccessibleName('Goblet Squat (Dumbbell)');
  await expect(uputa).toHaveCount(0);
});

test('warm-up sets: a quick double tap logs one, each is ticked in its own row, and done they fold into one', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 10), serija('bench', 100, 10), serija('bench', 100, 9)]);
  const w = kartica(page, 'Bench Press').locator('.serija.zag');
  await expect(w).toHaveCount(3);
  await expect(w.nth(1)).toContainText('60kg5reps');
  await gotovo(page, w.nth(1));
  await expect(w.first()).toContainText('60kg5reps');
  await expect(w.first()).toHaveClass(/gotova/);
  await page.waitForTimeout(400);
  // Taps in the same breath: before the first one is even on screen, and just after.
  await sad(page).getByRole('button', { name: /^Done,/ }).evaluate((g: HTMLElement) => { g.click(); for (const ms of [0, 30, 250]) setTimeout(() => g.click(), ms); });
  await page.waitForTimeout(700);
  expect((await zapisano(page)).map((s) => [s.ponavljanja, s.zagrijavanje])).toEqual([[5, true], [10, true]]);
  await gotovo(page);
  await expect(kartica(page, 'Bench Press')).toContainText('3 warm-up sets');
  await expect(kartica(page, 'Bench Press').locator('.serija.zag')).toHaveCount(1);
  await kartica(page, 'Bench Press').locator('.sve-zag').click();
  await expect(w).toHaveCount(3);
});

test('a working set done with warm-up sets still over it leaves them behind', async ({ page }) => {
  await otvori(page, [pv('bench', 2)], [], [serija('bench', 100, 8)]);
  const bench = kartica(page, 'Bench Press');
  await gotovo(page);
  await expect(bench.locator('.serija.gotova')).toHaveCount(1);
  await ocijeni(page, 'Easy', serijaBr(page, 'Bench Press', 1));
  await expect(bench.locator('.serija.zag')).toHaveCount(1);
  await expect(sad(page)).toHaveClass(/radna/);
});

test('a workout of cardio only is done with its minutes, and goes straight to the finish', async ({ page }) => {
  await otvori(page, [{ vjezbaId: 'treadmill_running', serije: 1, repMin: 1200, repMax: 3600 }]);
  await expect(kartica(page, 'Stretching')).toHaveCount(0);
  await upisi(page, { sek: '25' });
  await gotovo(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => s.sekunde)).toEqual([1500]);
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toBeVisible();
});

test('one more set today, or a drop set, changes neither the advice nor the suggested weight', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [], [serija('lateralno', 10, 12), serija('lateralno', 10, 12), serija('lateralno', 10, 12)]);
  const l = kartica(page, 'Lateral Raise'), prozor = page.getByRole('dialog', { name: 'Lateral Raise (Dumbbell)' });
  const savjet = async () => { await l.getByRole('button', { name: /^More for/ }).click(); const t = await prozor.locator('.vjezba-prozor').innerText(); await prozor.getByRole('button', { name: 'Close' }).click(); return t; };
  const prije = await savjet();
  expect(prije).toContain('every set hit 12');
  const kg = await kutija(serijaBr(page, 'Lateral Raise', 1), 'kg').getAttribute('aria-label');
  await l.getByRole('button', { name: 'One set more' }).click();
  await expect(l.locator('.serija')).toHaveCount(4);
  await l.getByRole('button', { name: 'One set fewer' }).click();
  await l.getByRole('button', { name: 'One set fewer' }).click();
  await expect(l.locator('.serija')).toHaveCount(2);
  await vise(page, 'Lateral Raise', 'Add a drop set');
  await expect(l).toContainText('Drop set. No rest, less weight.');
  await expect(l.locator('.serija.drop')).toHaveCount(1);
  expect(await savjet()).toBe(prije);
  expect(await kutija(serijaBr(page, 'Lateral Raise', 1), 'kg').getAttribute('aria-label')).toBe(kg);
  await vise(page, 'Lateral Raise', 'Remove the drop set');
  await expect(l.locator('.serija.drop')).toHaveCount(0);
});

test('impossible numbers say why, and a saved set is corrected in its own boxes', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 8)]);
  const prva = serijaBr(page, 'Bench Press', 1);
  await upisi(page, { kg: '6250' }, prva);
  await velika(page, 'Next');
  await expect(poruka(page)).toContainText('can\'t be right');
  await expect(page.getByRole('alert')).toBeVisible();
  await upisi(page, { kg: '60', rep: '120' }, prva);
  await gotovo(page, prva);
  await expect(poruka(page)).toContainText('Up to 100 reps in one set.');
  await upisi(page, { rep: '12' }, prva);
  await ocijeni(page, 'Hard', prva);
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['tesko']);
  // Another answer.
  await page.waitForTimeout(400);
  await prva.getByRole('button', { name: 'Rating, set 1: Hard' }).click();
  await expect(ploca(page).getByRole('button', { name: 'Hard', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await ploca(page).getByRole('button', { name: 'Easy', exact: true }).click();
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[60, 12, 'lako']]);
  // And another number leaves the answer as it was; closing the pad is enough.
  await page.waitForTimeout(300);
  await upisi(page, { kg: '62.5' }, prva);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[62.5, 12, 'lako']]);
  await expect(kutija(prva, 'kg')).toHaveAccessibleName('Weight, set 1: 62.5');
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
  await upisi(page, { kg: '10', rep: '10' });
  await ocijeni(page);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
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
  await vise(page, 'Bench Press', 'This one is in lbs');
  const prva = serijaBr(page, 'Bench Press', 1);
  await expect(prva).toContainText('lbs');
  await kutija(prva, 'kg').click();
  await ploca(page).getByRole('button', { name: /^Use last time/ }).click();
  await expect(kutija(prva, 'kg')).toHaveAccessibleName('Weight, set 1: 132.3');
  await ocijeni(page, 'Hard', prva);
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([60]);
});

test('a hold is timed on its own row; a stopwatch forgotten for an hour is stopped and typed over', async ({ page }) => {
  await otvori(page, [pv('plank', 2)]);
  const redovi = kartica(page, 'Plank').locator('.serija');
  await redovi.first().getByRole('button', { name: 'Stopwatch, set 1' }).click();
  await page.waitForTimeout(1200);
  await expect(redovi.first().getByRole('button', { name: 'Stop the stopwatch' })).toHaveText(/^Stop [12]$/);
  await gotovo(page, redovi.first());
  await expect.poll(async () => (await zapisano(page)).map((s) => s.sekunde)).toEqual([expect.any(Number)]);
  expect((await zapisano(page))[0].sekunde).toBeLessThan(10);
  await redovi.nth(1).getByRole('button', { name: 'Stopwatch, set 2' }).click();
  await page.evaluate(() => {
    const stari = localStorage.getItem('musculus-tijek')!;
    // Written as the page goes, after the screen's own last word.
    window.addEventListener('pagehide', () => localStorage.setItem('musculus-tijek', JSON.stringify({ ...JSON.parse(stari), stoperica: { vjezbaId: 'plank', kljuc: 'radna-1', od: Date.now() - 3700e3 } })));
  });
  await page.reload();
  await gotovo(page, redovi.nth(1));
  await expect(page.getByRole('alert')).toContainText('Up to 3600 seconds at a time.');
  await upisi(page, { sek: '45' }, redovi.nth(1));
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.sekunde)).toEqual([expect.any(Number), 45]);
});

test('help from a band or a machine is optional, and taken off it is a strict set', async ({ page }) => {
  await otvori(page, [pv('zgibovi', 2)], [], [{ vjezbaId: 'zgibovi', ponavljanja: 8, pomoc: 20, ocjena: 'taman' }]);
  await expect(kutija(sad(page), 'pomoc')).toContainText('−');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => typeof s.pomoc)).toEqual(['number']);
  await upisi(page, { pomoc: '5' });
  await tipka(page, 'Delete a digit');
  await velika(page, 'Next');
  await page.keyboard.press('6');
  await expect(kutija(sad(page), 'pomoc')).toHaveText('no help');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.ponavljanja, s.pomoc])).toEqual([[expect.any(Number), expect.any(Number)], [6, undefined]]);
});

test('a plan in percentages asks for the 1RM once and works the weights out from it', async ({ page }) => {
  const val = { setovi: [{ posto: 65, ponavljanja: 5 }, { posto: 75, ponavljanja: 5 }, { posto: 85, ponavljanja: 5, amrap: true }] };
  await otvori(page, [pv('bench', 3, val), pv('lateralno', 2, { dropset: true })]);
  const kg = (n: number) => kutija(serijaBr(page, 'Bench Press', n), 'kg');
  await page.getByRole('button', { name: 'Set your 1RM to get the weights' }).click();
  await page.getByLabel('1RM (kg)').fill('120');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  for (const [n, w] of [[1, '77.5'], [2, '90'], [3, '100']] as const) await expect(kg(n)).toHaveAccessibleName(`Weight, set ${n}: ${w}`);
  // All-out: as many as possible, so the reps are typed.
  await expect(kutija(serijaBr(page, 'Bench Press', 3), 'rep')).toHaveText('8+ reps');
  await ocijeni(page, undefined, serijaBr(page, 'Bench Press', 1));
  await expect(kg(2)).toHaveAccessibleName('Weight, set 2: 90');
  // A corrected set moves what comes after it: 14 typed instead of 10, seen only after both sets.
  for (const [n, w] of [[1, '10'], [2, '14']] as const) {
    const red = serijaBr(page, 'Lateral Raise', n);
    await upisi(page, { kg: w, rep: '5' }, red);
    await ocijeni(page, undefined, red);
  }
  const drop = kartica(page, 'Lateral Raise').locator('.serija.drop');
  await expect(kutija(drop, 'kg')).toHaveAccessibleName('Weight, drop 1: 12');
  await expect(page.locator('.odmor')).toContainText('No rest. Drop to 12 kg');
  await page.waitForTimeout(300);
  await upisi(page, { kg: '10' }, serijaBr(page, 'Lateral Raise', 2));
  await page.keyboard.press('Escape');
  await expect(kutija(drop, 'kg')).toHaveAccessibleName('Weight, drop 1: 8');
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

test('a first set without anything to go by asks for its numbers one by one', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)]);
  await expect(kutija(sad(page), 'kg')).toHaveText('kg');
  await gotovo(page);
  await expect(kutija(sad(page), 'kg')).toHaveClass(/ da( |$)/);
  await velika(page, 'Next');
  await expect(poruka(page)).toContainText('Type the weight first.');
  await tipka(page, '9');
  await velika(page, 'Next');
  for (const t of ['1', '2']) await tipka(page, t);
  // Done was pressed already, so the last number saves the set.
  await velika(page, 'Done');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[9, 12, undefined]]);
  await expect(page.locator('.odmor')).toContainText('Rest, then 9 kg × 12');
});

test('a set better than every one before it gets its stamp, one that only matches it doesn\'t, and it stays by the name', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await otvori(page, [pv('lateralno', 3)], [], [serija('lateralno', 10, 10)]);
  const l = kartica(page, 'Lateral Raise'), pecati = l.locator('.serija .pr-pecat');
  const odradi = async (kg: string, rep: string) => {
    await upisi(page, { kg, rep });
    const prije = (await zapisano(page)).length;
    await ocijeni(page);
    await expect.poll(async () => (await zapisano(page)).length).toBe(prije + 1);
  };
  await odradi('10', '10');
  await expect(pecati).toHaveCount(0);
  await odradi('12', '10');
  await expect(pecati).toHaveCount(1);
  await expect(serijaBr(page, 'Lateral Raise', 2).locator('.pr-pecat')).toHaveText('PR');
  await expect(page.getByRole('status').filter({ hasText: 'New personal record' })).toHaveCount(1);
  // The stamp fits on the narrowest phone.
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(pecati).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await odradi('12', '10');
  await expect(l).toHaveClass(/ sk/);
  await expect(l.locator('h2 .pr-pecat')).toHaveText('PR');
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
