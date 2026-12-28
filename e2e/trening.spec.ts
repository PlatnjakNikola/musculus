import { expect, type Page } from '@playwright/test';
import { otvoriVjezbu, prvaPitanja, test, ocijeni } from './pomoc';

/** The workout screen when things don't go by the book: skipping, swapping, quick taps, odd numbers. */

interface S { vjezbaId: string; kg?: number; ponavljanja?: number; sekunde?: number; pomoc?: number; zagrijavanje?: boolean; ocjena?: string; sipka?: number }
const pv = (vjezbaId: string, serije = 3, x = {}) => ({ vjezbaId, serije, repMin: 8, repMax: 12, ...x });
const serija = (vjezbaId: string, kg: number, ponavljanja: number, x: Partial<S> = {}): S => ({ vjezbaId, kg, ponavljanja, ocjena: 'taman', ...x });

/** An open workout with sets already in it, and one finished a week ago. */
async function otvori(page: Page, vjezbe: ReturnType<typeof pv>[], ove: S[] = [], prosle: S[] = [], prije = 25) {
  await page.evaluate(async ({ vjezbe, ove, prosle, prije }) => {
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
    dodaj({ ...osnova, datum: u(prije), danNaziv: 'Upper', vjezbe }, ove, prije - 5);
    const p = tx.objectStore('profil').get('ja');
    p.onsuccess = () => tx.objectStore('profil').put({ ...p.result, uputaPrvogTreninga: true, uputaZagrijavanja: true, smithSipka: 20 });
    await new Promise((r) => { tx.oncomplete = r; });
    db.close();
  }, { vjezbe, ove, prosle, prije });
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
  await otvoriVjezbu(page, 'Smith');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByRole('button', { name: /^Use last time/ }).click();
  await expect(page.getByLabel(/^Plates/)).toHaveValue('30');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[50, 20]]);
});

test('a Smith bar is asked about once and remembered; a change is for this workout only', async ({ page }) => {
  await otvori(page, [pv('smith_kosi', 2), pv('bench_press_smith', 1)], [], [serija('smith_kosi', 50, 9)]);
  const red = page.locator('.sipka-red'), ploce = page.getByLabel('Plates (kg)'), sipka = page.getByLabel('Bar (kg)'), rep = page.getByLabel('Reps', { exact: true });
  await profil(page, (p) => { delete p.smithSipka; });
  await page.reload();
  // Not known yet: asked for, with 10 kg in grey, which one tap takes.
  await expect(red).toContainText('How heavy is the empty bar?');
  await expect(sipka).toHaveAttribute('placeholder', '10');
  await expect(page.getByRole('button', { name: 'Save bar, 10 kg' })).toBeEnabled();
  await sipka.fill('80');
  await expect(page.getByRole('alert')).toHaveText('No bar weighs 80 kg: check the number.');
  await sipka.fill('8');
  await page.getByRole('button', { name: 'Save bar, 8 kg' }).click();
  await expect(red).toHaveText('Smith bar 8 kg');
  await expect.poll(async () => (await profil(page)).smithSipka).toBe(8);
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  // 50 kg last time is 42 of plates on it.
  await expect(page.getByRole('button', { name: 'Use last time: 42 × 9' })).toBeVisible();
  await ploce.fill('40');
  await rep.fill('10');
  await expect(page.getByText('48 kg with the bar: 20 per side')).toBeVisible();
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[48, 8]]);
  // Another machine: from now on in this workout, and the set already done keeps its own.
  await red.getByRole('button', { name: '8 kg, change the bar' }).click();
  await expect(red).toContainText('For this workout only. Settings keep 8 kg.');
  await sipka.fill('10');
  await page.getByRole('button', { name: 'Save bar, 10 kg' }).click();
  await expect(red).toHaveText('Smith bar 10 kg, today only');
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await expect(red).toContainText('Smith bar 8 kg');
  await expect(ploce).toHaveValue('40');
  await page.getByRole('button', { name: 'Cancel editing' }).click();
  await otvoriVjezbu(page, 'Bench Press');
  await expect(red).toHaveText('Smith bar 10 kg, today only');
  expect((await profil(page)).smithSipka).toBe(8);
});

test('a Smith bar left empty is 10 kg, for this workout, and typed later it is remembered', async ({ page }) => {
  await otvori(page, [pv('smith_kosi', 2)], [], [serija('smith_kosi', 50, 9)]);
  const red = page.locator('.sipka-red'), sipka = page.getByLabel('Bar (kg)');
  await profil(page, (p) => { delete p.smithSipka; });
  await page.reload();
  await expect(red).toContainText('How heavy is the empty bar?');
  // Straight to a warm-up set, by its circle: nothing holds it up.
  await page.getByRole('button', { name: /^Done: warm-up/ }).first().click();
  await expect.poll(async () => (await zapisano(page)).map((s) => s.sipka)).toEqual([10]);
  await expect(red).toHaveText('Smith bar 10 kg');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel('Plates (kg)').fill('40');
  await page.getByLabel('Reps', { exact: true }).fill('9');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).filter((s) => !s.zagrijavanje).map((s) => [s.kg, s.sipka])).toEqual([[50, 10]]);
  // Nobody said 10, so it isn't in Settings; the first one typed is.
  expect((await profil(page)).smithSipka).toBeUndefined();
  await red.getByRole('button', { name: '10 kg, change the bar' }).click();
  await sipka.fill('12');
  await page.getByRole('button', { name: 'Save bar, 12 kg' }).click();
  await expect(red).toHaveText('Smith bar 12 kg');
  await expect.poll(async () => (await profil(page)).smithSipka).toBe(12);
});

test('with the Smith bar left empty the numbers can be typed straight away', async ({ page }) => {
  await otvori(page, [pv('smith_kosi', 1)], [], [serija('smith_kosi', 50, 9)]);
  await profil(page, (p) => { delete p.smithSipka; });
  await page.reload();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel('Plates (kg)').fill('42.5');
  await page.getByLabel('Reps', { exact: true }).fill('8');
  await expect(page.locator('.sipka-red')).toContainText('How heavy is the empty bar?');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.sipka])).toEqual([[52.5, 10]]);
});

test('the barbell is 20 kg and the EZ bar 10 without asking, the weight is typed with them, and either can be changed for a workout', async ({ page }) => {
  await otvori(page, [pv('bench', 1), pv('ez_bar_curl', 1), pv('preacher_curl_ez', 1)], [], [serija('bench', 60, 8), serija('ez_bar_curl', 30, 9)]);
  const red = page.locator('.sipka-red'), kg = page.getByLabel(/^Weight/), sipka = page.getByLabel('Bar (kg)');
  await expect(red).toHaveText('Bar 20 kg');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await kg.fill('60');
  await expect(page.getByText('20 per side', { exact: true })).toBeVisible();
  await red.getByRole('button', { name: '20 kg, change the bar' }).click();
  await expect(sipka).toBeFocused();
  await sipka.fill('15');
  await page.getByRole('button', { name: 'Save bar, 15 kg' }).click();
  await expect(red).toHaveText('Bar 15 kg, today only');
  await expect(kg).toHaveValue('60');
  await expect(page.getByText('20 + 2.5 per side', { exact: true })).toBeVisible();
  await otvoriVjezbu(page, /^Biceps Curl/);
  await expect(red).toHaveText('EZ bar 10 kg');
  await kg.fill('30');
  await expect(page.getByText('10 per side', { exact: true })).toBeVisible();
  await page.getByLabel('Reps', { exact: true }).fill('10');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([30]);
  await expect(naslov(page)).toHaveText(/^Preacher Curl/);
  await red.getByRole('button', { name: '10 kg, change the bar' }).click();
  await sipka.fill('7');
  await page.getByRole('button', { name: 'Save bar, 7 kg' }).click();
  await expect(red).toHaveText('EZ bar 7 kg, today only');
  const p = await profil(page);
  expect([p.sipka, p.ezSipka]).toEqual([undefined, undefined]);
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
    await ocijeni(page);
  };
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Biceps Curl/);
  await preskoci();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await expect(page.locator('.vj-red').getByText('Skipped')).toHaveCount(2);
  // Left and opened again: still skipped.
  await page.reload();
  // The skipped one done after all counts, and the workout then ends without the other.
  await otvoriVjezbu(page, 'Biceps Curl');
  await odradi();
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await odradi();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
});

test('any exercise opens from the list in any order, and numbers typed but not saved wait for the way back', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), pv('biceps', 2), pv('triceps_kabel', 2)]);
  await page.getByLabel(/^Weight/).fill('12.5');
  await page.getByLabel('Reps', { exact: true }).fill('9');
  // The machine is taken: the last one first.
  await otvoriVjezbu(page, 'Triceps Pushdown');
  await expect(naslov(page)).toHaveText(/^Triceps Pushdown/);
  await expect(page.getByLabel(/^Weight/)).toHaveValue('');
  await expect(page.locator('.vj-otvorena')).toHaveCount(1);
  for (const kg of ['20', '22.5']) {
    await page.getByLabel(/^Weight/).fill(kg);
    await page.getByLabel('Reps', { exact: true }).fill('10');
    await ocijeni(page);
    await expect(page.locator('.odmor-broj')).toBeVisible();
  }
  // Done, it goes on to the first one still open, where the typed numbers are.
  await expect(naslov(page)).toHaveText(/^Lateral Raise/);
  await expect(page.locator('button.vj-red', { hasText: 'Triceps Pushdown' })).toContainText('20 kg × 10 · 22.5 kg × 10');
  await expect(page.getByText(/· 2 of 6 sets$/)).toBeVisible();
  await expect(page.getByLabel(/^Weight/)).toHaveValue('12.5');
  await expect(page.getByLabel('Reps', { exact: true })).toHaveValue('9');
});

test('a set done as written is one tap: its rating saves it, and the next one waits for the end of the rest', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), pv('biceps', 1)], [], [serija('lateralno', 10, 9), serija('lateralno', 10, 9)]);
  const pitanje = page.getByRole('group', { name: 'How did it feel?' });
  // The suggestion as it stands, 10 kg for one rep more than last time; the first time it's said that the answer saves it.
  await expect(page.locator('.koraci')).toHaveText('10 kg each10 repsFeel');
  await expect(pitanje).toContainText('Your answer saves the set.');
  await pitanje.getByRole('button', { name: 'Hard' }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[10, 10, 'tesko']]);
  await expect(page.getByRole('button', { name: 'Rating of set 1: hard' })).toHaveText('hard');
  // Only the rest now, so nothing is logged by a stray tap. A tap on the question mark brings the rating anyway.
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await expect(pitanje).toHaveCount(0);
  await page.getByRole('button', { name: 'Rate this set' }).click();
  await expect(pitanje).toBeVisible();
  await expect(pitanje).not.toContainText('Your answer saves the set.');
  await expect(page.locator('.odmor-broj')).toBeVisible();
  // On a short screen the rating leaves room for the rest, the number pad doesn't.
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await page.getByLabel('Reps', { exact: true }).click();
  await expect(page.getByRole('group', { name: 'Number pad' })).toBeVisible();
  await expect(page.locator('.odmor-broj')).toBeHidden();
  // Opened again it's the rest alone, and Skip ends it.
  await page.reload();
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await expect(pitanje).toHaveCount(0);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(pitanje).toBeVisible();
  expect(await zapisano(page)).toHaveLength(1);
});

test('a double tap logs one set: on an answer in a superset, and on Skip and Next, whose place an answer takes', async ({ page }) => {
  await otvori(page, [pv('lateralno', 2), { ...pv('biceps', 2), uz: true } as ReturnType<typeof pv>], [], [serija('lateralno', 10, 12), serija('biceps', 12, 12)]);
  const ocjena = page.locator('.ocjena'), srednja = ocjena.getByRole('button', { name: 'Just right' });
  const dvaput = async (gumb: ReturnType<Page['locator']>) => { const b = (await gumb.boundingBox())!; await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2, { delay: 20 }); };
  await dvaput(srednja);
  await expect(naslov(page)).toHaveAccessibleName(/Biceps Curl/);
  await page.waitForTimeout(600);
  expect(await zapisano(page)).toHaveLength(1);
  await srednja.click();
  await expect.poll(async () => (await zapisano(page)).length).toBe(2);
  await dvaput(page.getByRole('button', { name: 'Skip', exact: true }));
  await expect(ocjena).toBeVisible();
  await page.getByLabel('Reps', { exact: true }).fill('11');
  await dvaput(page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Next' }));
  await expect(ocjena).toBeVisible();
  await page.waitForTimeout(500);
  expect(await zapisano(page)).toHaveLength(2);
});

test('Finish goes to the end whenever it is tapped, and an old set without a rating can still get one', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [serija('lateralno', 10, 10, { ocjena: undefined })]);
  await page.getByRole('button', { name: 'Rating of set 1: none yet' }).click();
  await ocijeni(page, 'Easy');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['lako']);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
});

test('the number pad types, goes on to the next box and then to the rating', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)], [], [serija('lateralno', 10, 9)]);
  const kg = page.getByLabel(/^Weight/), rep = page.getByLabel('Reps', { exact: true });
  const tipke = page.getByRole('group', { name: 'Number pad' }), koraci = page.locator('.koraci');
  const tipka = (t: string) => tipke.getByRole('button', { name: t, exact: true }).click();
  await expect(tipke).toHaveCount(0);
  await kg.click();
  await expect(tipke).toBeVisible();
  // No keyboard of the phone's over it.
  await expect(kg).toHaveAttribute('inputmode', 'none');
  for (const t of ['1', '2', '.', '5']) await tipka(t);
  await expect(kg).toHaveValue('12.5');
  await expect(kg).toBeFocused();
  // What's typed stands over the keys too, and the step being typed is marked.
  await expect(koraci).toHaveText('12.5 kg each10 repsFeel');
  await expect(koraci.locator('[aria-current]')).toHaveText('12.5 kg each');
  await tipka('Next');
  await expect(rep).toBeFocused();
  await expect(tipke.getByRole('button', { name: '.', exact: true })).toBeDisabled();
  await tipka('9'); await tipka('Delete a digit'); await tipka('1'); await tipka('1');
  await expect(rep).toHaveValue('11');
  // Back to the weight by its step; tapped again, the box starts over.
  await koraci.getByRole('button', { name: '12.5 kg each' }).click();
  await expect(kg).toBeFocused();
  await tipka('1'); await tipka('5');
  await expect(kg).toHaveValue('15');
  await tipka('Next'); await tipka('Next');
  await expect(tipke).toHaveCount(0);
  await expect(koraci.locator('[aria-current]')).toHaveText('Feel');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[15, 11, 'taman']]);
  // Only the reps typed, while the rest still runs: the grey weight goes with them.
  await rep.click();
  await tipka('8');
  await ocijeni(page, 'Hard');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja])).toEqual([[15, 11], [15, 8]]);
  // A tap beside the boxes puts it away.
  await kg.click();
  await expect(tipke).toBeVisible();
  await naslov(page).click();
  await expect(tipke).toHaveCount(0);
});

for (const [nacin, pitanje, odgovor, ocekivano, pise] of [
  ['rir', 'How many more could you do?', /^4\+ RIR/, { rir: 4, ocjena: 'lako' }, '4+'],
  ['rpe', 'How hard was it?', /^RPE 8\.5/, { rpe: 8.5, ocjena: 'taman' }, '8.5']
] as const) {
  test(`sets rated by ${nacin.toUpperCase()}: the answers stand in the place of the number pad, from easy to hard`, async ({ page }) => {
    await otvori(page, [pv('lateralno', 2)], [], [serija('lateralno', 10, 9)]);
    await profil(page, nacin === 'rir' ? (p) => { p.ocjenjivanje = 'rir'; } : (p) => { p.ocjenjivanje = 'rpe'; });
    await page.reload();
    const ocjena = page.getByRole('group', { name: pitanje });
    await expect(ocjena.getByRole('button')).toHaveText(nacin === 'rir' ? ['4+', '3', '2', '1', '0'] : ['6', '7', '8', '9', '10', '6.5', '7.5', '8.5', '9.5']);
    await ocjena.getByRole('button', { name: odgovor }).click();
    await expect.poll(async () => (await zapisano(page))[0]).toMatchObject(ocekivano);
    await expect(page.getByRole('button', { name: `Rating of set 1: ${pise}` })).toHaveText(pise);
    // Every answer is big enough for a thumb on the narrowest phone, and nothing sticks out.
    await page.setViewportSize({ width: 320, height: 568 });
    await page.getByRole('button', { name: 'Skip', exact: true }).click();
    for (const g of await ocjena.getByRole('button').all()) { const b = (await g.boundingBox())!; expect(b.width).toBeGreaterThan(44); expect(b.height).toBeGreaterThanOrEqual(44); }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  });
}

test('a stretch counts down both sides by itself and is ticked off, or sooner with another tap', async ({ page }) => {
  await page.clock.install();
  await otvori(page, [pv('bench')], [serija('bench', 60, 8)]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  const istezanja = page.getByRole('list', { name: 'Stretches' });
  const prvo = istezanja.getByRole('button', { name: /^Doorway chest stretch/ });
  await expect(prvo).toContainText('30 seconds');
  await expect(prvo).toContainText('each side');
  await prvo.click();
  await expect(prvo).toContainText('first side');
  await page.clock.runFor(10_000);
  await expect(prvo).toContainText('20 seconds');
  await page.clock.runFor(21_000);
  await expect(prvo).toContainText('other side');
  await page.clock.runFor(31_000);
  await expect(prvo).toContainText('Done');
  // Undone, started again, and ticked off before the time is up.
  await prvo.click();
  await expect(prvo).toContainText('30 seconds');
  await prvo.click();
  await expect(prvo).toContainText('first side');
  await prvo.click();
  await expect(prvo).toContainText('Done');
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
    await page.getByRole('button', { name: 'Skip stretching' }).click();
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

test('stretching opened by accident goes back to the workout', async ({ page }) => {
  await otvori(page, [pv('bench')], [serija('bench', 60, 8)]);
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to the workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Stretch' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'How did it feel?' })).toBeVisible();
});

test('swapped after two sets, the exercise keeps them and the new one takes the rest', async ({ page }) => {
  await otvori(page, [pv('lateralno', 4), pv('biceps')], [serija('lateralno', 10, 12), serija('lateralno', 10, 11)]);
  await page.getByRole('button', { name: 'Swap', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Lateral Raise \(Cable\)/ }).first().click();
  // The equipment stands in the small line under the name; read out, the name is whole.
  await expect(naslov(page)).toHaveText('Lateral Raise');
  await expect(naslov(page)).toHaveAccessibleName('Lateral Raise (Cable)');
  await expect(page.locator('.vj-glava')).toContainText('Cable · 2 × ');
  // Two dots filled in the one that keeps its sets, three empty ones in the next.
  await expect(page.getByRole('button', { name: /^Lateral Raise \(Dumbbell\)/ }).locator('.tocke i.da')).toHaveCount(2);
  await expect(page.locator('table.serije tbody tr')).toHaveCount(2);
  await expect(page.locator('button.vj-red', { hasText: 'Biceps Curl' }).locator('.tocke i:not(.da)')).toHaveCount(3);
});

test('a swap asks whether it is for this workout or for good, and only the second one changes the plan', async ({ page }) => {
  const uPlanu = () => page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const plan = await new Promise<{ dani: { vjezbe: { vjezbaId: string }[] }[] }>((r) => { const o = db.transaction('plan').objectStore('plan').get('aktivni'); o.onsuccess = () => r(o.result); });
    db.close();
    return plan.dani.flatMap((d) => d.vjezbe.map((x) => x.vjezbaId));
  });
  await page.locator('main').getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('dialog', { name: 'Your first workout' }).getByRole('button', { name: 'Close' }).click();
  await expect(naslov(page)).toHaveAccessibleName('Goblet Squat (Dumbbell)');
  const prije = await uPlanu();
  const zamijeni = async () => {
    await page.getByRole('button', { name: 'Swap', exact: true }).click();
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
  await expect(naslov(page)).not.toHaveText(sada);
  expect(await uPlanu()).toEqual(poslije);
});

test('the first workout: the 1 tapped in the window is a warm-up set on the screen behind it', async ({ page }) => {
  await page.locator('main').getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  const uputa = page.getByRole('dialog', { name: 'Your first workout' });
  await expect(page.locator('h1').first()).toHaveAccessibleName('Goblet Squat (Dumbbell)');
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
  await page.getByRole('button', { name: 'Add set' }).click();
  await expect(page.locator('table.serije tbody tr')).toHaveCount(4);
  await expect(savjet).toHaveText(prije);
});

test('impossible numbers say why, also in a warm-up set, and a rating can be changed in a saved set', async ({ page }) => {
  await otvori(page, [pv('bench')], [], [serija('bench', 100, 8)]);
  await page.getByLabel(/^Weight/).fill('6250');
  await expect(page.getByRole('alert')).toHaveText(/can't be right/);
  await expect(page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByLabel(/^Weight/).fill('');
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
  await page.getByLabel(/^Weight/).fill('60');
  await page.getByLabel('Reps', { exact: true }).fill('120');
  await expect(page.getByRole('alert')).toHaveText('Up to 100 reps in one set.');
  await page.getByLabel('Reps', { exact: true }).fill('12');
  await ocijeni(page, 'Hard');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.ocjena)).toEqual(['tesko']);
  // Another answer is the whole correction.
  await page.getByRole('button', { name: 'Rating of set 1: hard' }).click();
  await expect(page.getByRole('button', { name: 'Hard', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await ocijeni(page, 'Easy');
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[60, 12, 'lako']]);
  await expect(page.getByRole('button', { name: 'Cancel editing' })).toHaveCount(0);
  // And another number leaves the answer as it was: Save stands in the corner of the pad.
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await page.getByLabel(/^Weight/).fill('62.5');
  await page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Save change' }).click();
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[62.5, 12, 'lako']]);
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
  await ocijeni(page);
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
  await ocijeni(page, 'Hard');
  await expect.poll(async () => (await zapisano(page)).map((s) => s.kg)).toEqual([60]);
});

test('a number that can\'t be read is never saved as another one, and the button says why it\'s grey', async ({ page }) => {
  await otvori(page, [pv('bench'), pv('zgibovi'), pv('plank')], [], [serija('bench', 100, 8)]);
  await page.getByLabel(/^Weight/).fill('52.5.');
  await expect(page.getByRole('alert')).toHaveText('"52.5." isn\'t a number: check it.');
  await expect(page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Next' })).toBeDisabled();
  await otvoriVjezbu(page, 'Pull-Up');
  await page.getByLabel(/^Assistance/).fill('20.5.');
  await page.getByLabel('Reps', { exact: true }).fill('8');
  await expect(page.getByRole('alert')).toHaveText('"20.5." isn\'t a number: check it.');
  await expect(page.getByRole('group', { name: 'Number pad' }).getByRole('button', { name: 'Next' })).toBeDisabled();
  await otvoriVjezbu(page, /^Plank/);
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
    await ocijeni(page);
  };
  await expect(kg).toHaveAttribute('placeholder', '77.5');
  await odradi('77.5');
  await expect(kg).toHaveAttribute('placeholder', '90');
  await page.getByRole('button', { name: 'Edit set 1' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(kg).toHaveAttribute('placeholder', '77.5');
  // 14 typed instead of 10, seen only after both sets: the drop set follows the right one.
  await otvoriVjezbu(page, 'Lateral Raise');
  await odradi('10');
  // Saved, and only then the next one is typed.
  await expect(kg).toHaveAttribute('placeholder', '10');
  await odradi('14');
  await expect(kg).toHaveAttribute('placeholder', '12');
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

test('a first set asks for its numbers one by one, and the button says which', async ({ page }) => {
  await otvori(page, [pv('lateralno', 3)]);
  const tipke = page.getByRole('group', { name: 'Number pad' });
  // No weight to go by yet: the button opens its box, and Next waits for a number.
  await page.getByRole('button', { name: 'Type your set' }).click();
  await expect(page.getByLabel(/^Weight/)).toBeFocused();
  await expect(tipke.getByRole('button', { name: 'Next' })).toBeDisabled();
  await tipke.getByRole('button', { name: '9', exact: true }).click();
  await tipke.getByRole('button', { name: 'Next' }).click();
  await page.getByLabel('Reps', { exact: true }).fill('12');
  await ocijeni(page);
  await expect.poll(async () => (await zapisano(page)).map((s) => [s.kg, s.ponavljanja, s.ocjena])).toEqual([[9, 12, 'taman']]);
  await expect(page.locator('.odmor')).toContainText('Next 9 × 12');
});

test('a set better than every one before it turns gold and gets its stamp, one that only matches it doesn\'t', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await otvori(page, [pv('lateralno', 4)], [], [serija('lateralno', 10, 10)]);
  const upisi = async (kg: string, rep: string) => {
    await page.getByLabel(/^Weight/).fill(kg);
    await page.getByLabel('Reps', { exact: true }).fill(rep);
    const prije = (await zapisano(page)).length;
    await ocijeni(page);
    await expect.poll(async () => (await zapisano(page)).length).toBe(prije + 1);
  };
  const zlatni = page.locator('.serije tr.rekord');
  await upisi('10', '10');
  await expect(zlatni).toHaveCount(0);
  await upisi('12', '10');
  await expect(zlatni).toHaveCount(1);
  await expect(zlatni.getByRole('button', { name: 'Edit set 2' })).toHaveText('12');
  await expect(zlatni.locator('.pr-pecat')).toHaveText('PR');
  await expect(page.getByRole('status').filter({ hasText: 'New personal record' })).toHaveCount(1);
  await upisi('12', '10');
  await expect(zlatni).toHaveCount(1);
  // The stamp fits beside last time's set on the narrowest phone.
  await page.setViewportSize({ width: 320, height: 640 });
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
