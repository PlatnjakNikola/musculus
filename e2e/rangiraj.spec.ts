import { expect, type Locator, type Page } from '@playwright/test';
import { bezCitata, drugiDan, drugo, drzi, gotovo, kartica, kutija, medjuspremnik, ocijeni, ploca, potvrdjuj, sad, serijaBr, slozi, test, upisi as upisiSet } from './pomoc';
import { readFileSync } from 'node:fs';

/**
 * One user's first days with Rangiraj, on a phone-sized screen. Each check is a bug that was found and fixed,
 * so a change that brings one back fails here before it reaches anyone.
 */

type Red = Record<string, any>;

/** Reads a whole table straight from the app's IndexedDB. */
const tablica = (page: Page, ime: string): Promise<Red[]> =>
  page.evaluate(
    (ime) =>
      new Promise<Red[]>((res) => {
        const r = indexedDB.open('rangiraj');
        r.onsuccess = () => {
          const q = r.result.transaction(ime, 'readonly').objectStore(ime).getAll();
          q.onsuccess = () => {
            res(q.result);
            r.result.close();
          };
        };
      }),
    ime
  );

/** Through the one big reveal to the summary. */
async function doSazetka(page: Page) {
  const gotovo = page.getByRole('heading', { name: 'Workout done' });
  for (let i = 0; i < 10 && !(await gotovo.isVisible()); i++) {
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(gotovo).toBeVisible();
}

async function upisi(polje: Locator, tekst: string) {
  await polje.click();
  await polje.fill('');
  await polje.pressSequentially(tekst, { delay: 30 });
}

/** A set as typed, done and rated (the middle option). */
async function odradi(page: Page, kg: string, rep: string, red = sad(page)) {
  await upisiSet(page, { kg, rep }, red);
  await ocijeni(page, undefined, red);
  await expect(ploca(page)).toHaveCount(0);
}

// The quote of the day opens the app once a day. Most checks start past it (marked as seen today); the last test
// turns it back on.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    const danas = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!localStorage.getItem('test-citat')) localStorage.setItem('citat-dana', danas);
  });
});

/** The setup step that asks how sets are rated: nothing is picked for you. */
async function ocjenjivanje(page: Page, naziv = 'By feel') {
  await expect(page.getByRole('heading', { name: 'How will you rate a set?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
  await page.getByRole('radio', { name: new RegExp(`^${naziv.replace(/[()]/g, '\\$&')}`) }).click();
  await page.getByRole('button', { name: 'Next' }).click();
}

test('from the first launch to the second workout', async ({ page, context }, info) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });
  // From this morning: the clock runs an hour and a half ahead below, which late in the evening would end in tomorrow.
  await page.clock.install({ time: new Date().setHours(10, 0, 0, 0) });

  const prviTrening = { id: 0 };
  const naslov = page.locator('.vk.ak h2').first();

  await test.step('first launch without a name, with weak knees', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('button', { name: 'Male', exact: true }).click();
    await page.getByLabel('Year of birth').fill('1995');
    await page.getByLabel('Height (cm)').fill('180');
    await page.getByLabel('Bodyweight (kg)').fill('85');
    await page.getByRole('button', { name: 'Next' }).click();
    for (const r of ['Muscle', 'Upper and lower, 4 days', '60 minutes']) {
      await page.getByRole(r === 'Muscle' ? 'checkbox' : 'radio', { name: r }).click();
      await page.getByRole('button', { name: 'Next' }).click();
    }
    await page.getByRole('checkbox', { name: /At the gym/ }).click();
    await page.getByRole('checkbox', { name: /At home with dumbbells/ }).click();
    await page.getByLabel('I do abs and core at home').check();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.soft(page.getByRole('radio', { checked: true }), 'training age is not preselected').toHaveCount(0);
    await expect.soft(page.getByRole('button', { name: 'Next' })).toBeDisabled();
    await page.getByRole('radio', { name: 'About a year' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await ocjenjivanje(page);
    // The doctor's warning stands over the sore spots, and nobody gets past it without a tick.
    const upozorenje = page.getByRole('region', { name: 'Before you start' });
    await expect(upozorenje).toContainText('ask your doctor first');
    expect((await upozorenje.boundingBox())!.y).toBeLessThan((await page.getByRole('button', { name: 'Left knee' }).boundingBox())!.y);
    await expect(page.getByText('Strong or new pain?')).toHaveCount(0);
    await page.getByRole('button', { name: 'Left knee' }).click();
    await page.getByRole('button', { name: 'Right knee' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Strong or new pain? See a doctor first.' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Build my plan' })).toBeDisabled();
    await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
    // Nobody has to touch anything: the bar fills up, and then there is a message and one button.
    await page.getByRole('button', { name: 'Build my plan' }).click();
    const slaze = page.getByRole('dialog', { name: 'Putting your plan together' });
    await expect(slaze.getByText('Picking the exercises')).toBeVisible();
    await expect(slaze.getByRole('button')).toHaveCount(0);
    await expect(slaze.getByRole('heading', { name: 'The bar is loaded.' })).toBeVisible();
    await slaze.getByRole('button', { name: 'See my plan' }).click();
    await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();

    const plan = (await tablica(page, 'plan'))[0];
    const vjezbe = plan.dani.flatMap((d: Red) => d.vjezbe.map((v: Red) => v.vjezbaId));
    for (const id of ['cucanj', 'leg_press', 'iskorak_bucice', 'prednji_cucanj', 'hack_cucanj']) expect.soft(vjezbe, 'the plan spares the knees').not.toContain(id);
    expect.soft(plan.trup?.vjezbe.length, 'core at home is its own workout').toBe(3);
  });

  await test.step('proposed plan: dragging changes the order, the edits are saved', async () => {
    const donji = page.locator('section.kartica', { has: page.getByRole('heading', { name: 'Lower and core', exact: true }) });
    const imena = () => donji.locator('li .popis-red > span:first-child > span:first-child').allInnerTexts();
    const prije = await imena();
    const rucke = donji.locator('[aria-label^="Move"]');
    await rucke.nth(0).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const a = (await rucke.nth(0).boundingBox())!;
    const b = (await rucke.nth(1).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 4, { steps: 6 });
    await page.mouse.up();
    expect(await imena()).toEqual([prije[1], prije[0], ...prije.slice(2)]);
    await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
    await page.getByRole('button', { name: 'Save and start' }).click();
    // The setup ends on a short celebration that sums up the plan, shown once.
    const kraj = page.getByRole('dialog', { name: /Your plan is ready/ });
    await expect(kraj).toContainText('First up');
    await kraj.getByRole('button', { name: "Let's go" }).click();
    await expect(kraj).toHaveCount(0);
    await expect(page.locator('.dan-kartica')).toBeVisible();
    const plan = (await tablica(page, 'plan'))[0];
    expect.soft(plan.uredjen).toBe(true);
    expect.soft(plan.dani[1].vjezbe[0].vjezbaId).not.toBe(plan.dani[3].vjezbe[0].vjezbaId);
  });

  await test.step('home today: the same day with dumbbells, then back to the gym', async () => {
    const vjezbe = page.getByRole('list', { name: 'The whole workout' });
    await page.getByRole('button', { name: 'Home with dumbbells' }).click();
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await expect.soft(vjezbe).toContainText('One-Arm Row');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Gym', exact: true }).click();
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await expect(vjezbe.getByRole('listitem').first()).toContainText('Bench Press');
    await expect(vjezbe).not.toContainText('One-Arm Row');
    await page.keyboard.press('Escape');
    await expect.soft(page.getByText('Home core')).toBeVisible();
  });

  await test.step('discarding a workout takes a one-second hold', async () => {
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: "Let's go" }).click();
    await page.waitForURL('**/trening');
    await page.getByRole('button', { name: 'Warm-up done' }).click();
    // Before the very first set, once: how logging works, closed with Okay for good.
    const uputa = page.getByRole('dialog', { name: 'Your first workout' });
    // With a bar the light set is already there: the window shows it.
    await expect(uputa).toContainText('Warm-up set: 20 kg × 10 reps');
    await uputa.getByRole('button', { name: 'Okay' }).click();
    await expect(uputa).toHaveCount(0);
    await expect.poll(async () => (await tablica(page, 'profil'))[0].uputaPrvogTreninga).toBe(true);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    const odbaci = page.getByRole('button', { name: 'Hold to discard workout' });
    // The phone's vibrations, where it allows them, are written down instead.
    await page.evaluate(() => {
      const w = window as unknown as { vibracije: (number | number[])[] };
      w.vibracije = [];
      navigator.vibrate = ((u: number | number[]) => { w.vibracije.push(u); return true; }) as typeof navigator.vibrate;
    });
    const vibracije = () => page.evaluate(() => (window as unknown as { vibracije: (number | number[])[] }).vibracije);
    // A tap, or letting go early, does nothing; the buzz that started stops.
    await odbaci.click();
    await odbaci.hover();
    await page.mouse.down();
    await page.clock.fastForward(500);
    await page.mouse.up();
    expect((await tablica(page, 'treninzi')).filter((t) => !t.zavrseno)).toHaveLength(1);
    const prijeKraja = await vibracije();
    expect(prijeKraja[0], 'one steady buzz for the whole hold').toBe(910);
    expect(prijeKraja.at(-1), 'stopped when let go').toBe(0);
    // Held to the end, the workout goes, with two short buzzes.
    await odbaci.hover();
    await page.mouse.down();
    await page.clock.fastForward(1100);
    await page.mouse.up();
    await expect.poll(async () => (await tablica(page, 'treninzi')).filter((t) => !t.zavrseno).length).toBe(0);
    expect((await vibracije()).at(-1)).toEqual([45, 70, 45]);
    await page.goto('/');
  });

  await test.step('a double Start opens one workout', async () => {
    // Start shows the whole workout, with both sides of the body, and starts nothing by itself.
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    const cijeli = page.getByRole('dialog');
    await expect(cijeli.getByRole('list', { name: 'The whole workout' })).toBeVisible();
    await expect(cijeli.getByRole('img', { name: /^Works / })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(cijeli).toHaveCount(0);
    // Its own button does, once.
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: "Let's go" }).dblclick();
    await page.waitForURL('**/trening');
    await expect(naslov).toHaveText('Warm-up');
    const otvoreni = (await tablica(page, 'treninzi')).filter((t) => !t.zavrseno);
    expect(otvoreni).toHaveLength(1);
    prviTrening.id = otvoreni[0].id;
  });

  await test.step('warm-up, sets and typed entries', async () => {
    // Warm-up and mobility come first on the list, for what is trained today and with sore knees left alone; Done folds them.
    const potezi = page.getByRole('list', { name: 'Then joints and mobility' });
    await expect(potezi.locator('li')).toHaveCount(6);
    await expect(potezi).not.toContainText('Quad pulls');
    await page.getByRole('button', { name: 'Warm-up done' }).click();
    await expect(potezi).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Your first workout' }), 'read once, never again').toHaveCount(0);
    // Every compound lift starts with its warm-up sets. First time with a barbell lift there's no weight to work from,
    // so it's the empty bar for 10, in grey, and no rating while warming up.
    await expect(sad(page)).toContainText('W20kg10repsDone');
    // What's typed replaces the suggestion, in the row and in what's saved.
    await upisiSet(page, { kg: '25', rep: '8' });
    await gotovo(page);
    await expect(ploca(page), 'a warm-up is not rated').toHaveCount(0);
    // A warm-up set by hand: a tap on the number puts one over the set, and the set stays.
    await page.waitForTimeout(400);
    await page.locator('.vk.ak').getByRole('button', { name: 'Set 1: add a warm-up set' }).click();
    await expect(sad(page)).toContainText('W');
    await upisiSet(page, { kg: '40', rep: '10' });
    await gotovo(page);
    await expect(kutija(sad(page), 'kg'), 'nothing is copied into the working set').toHaveAccessibleName('Weight, set 1: empty');
    for (const [k, r] of [['62,5', '8'], ['62,5', '8'], ['61,25', '7']]) {
      await odradi(page, k, r);
      await expect(page.locator('.odmor-broj')).toBeVisible();
    }
    // The next set shows the set just done in grey; two decimals stay, typed with a comma and shown with a point.
    await expect.soft(kutija(sad(page), 'kg')).toHaveAccessibleName('Weight, set 4: 61.25');
    await expect(kutija(sad(page), 'rep')).toHaveAccessibleName('Reps, set 4: 7');
    await expect.poll(async () => (await tablica(page, 'serije')).filter((s) => s.treningId === prviTrening.id).map((s) => [s.redni, s.zagrijavanje, s.kg])).toEqual([[1, true, 25], [2, true, 40], [3, false, 62.5], [4, false, 62.5], [5, false, 61.25]]);
    await page.clock.fastForward('03:00');
  });

  await test.step('something hurts: another exercise takes the sets that are left', async () => {
    const prije = await naslov.innerText();
    await page.locator('.vk.ak').getByRole('button', { name: /^More for/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Something hurts?' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Shoulders' }).click();
    await page.getByRole('dialog').locator('.popis-red').first().click();
    await page.getByRole('button', { name: 'Only this workout' }).click();
    await expect(naslov).not.toHaveText(prije);
    await expect(sad(page)).toBeVisible();
  });

  await test.step('search in the sheet keeps every letter', async () => {
    await page.getByRole('button', { name: 'Add exercise' }).click();
    const trazi = page.getByRole('dialog').getByLabel('Search');
    await trazi.click();
    await trazi.pressSequentially('plank', { delay: 250 });
    await page.clock.fastForward(2000);
    await expect(trazi).toHaveValue('plank');
    await page.getByRole('dialog').locator('.popis-red').filter({ has: page.getByText('Side Plank', { exact: true }) }).click();
    await expect(kartica(page, 'Side Plank')).toBeVisible();
  });

  await test.step('the stopwatch saves the measured time', async () => {
    const prva = serijaBr(page, 'Side Plank', 1);
    await prva.getByRole('button', { name: 'Stopwatch, set 1' }).click();
    await page.clock.fastForward(7000);
    await gotovo(page, prva);
    await expect(prva).toHaveClass(/gotova/);
    const drzanja = (await tablica(page, 'serije')).filter((s) => s.vjezbaId === 'bocni_plank').map((s) => s.sekunde);
    expect.soft(drzanja.at(-1)).toBeGreaterThanOrEqual(6);
    expect.soft(drzanja.at(-1)).toBeLessThanOrEqual(8);
  });

  await test.step('a double Finish scores once', async () => {
    await page.clock.fastForward('50:00');
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish and see points' }).dblclick();
    await page.waitForURL('**/kraj/*');
    await expect(page.getByText('New rank').or(page.getByText('Bronze badge')).or(page.getByText('Workout done')).first()).toBeVisible();
    const xp = (await tablica(page, 'xp')).filter((x) => x.treningId === prviTrening.id);
    expect(xp.filter((x) => x.tip === 'rad')).toHaveLength(1);
    if (await page.getByText('New rank').count()) {
      const preuzeto = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Share' }).click();
      expect((await preuzeto).suggestedFilename()).toBe('musculus.png');
      await page.getByRole('button', { name: 'Continue' }).click();
    }
    await expect.soft(page.getByRole('heading', { name: /new badges?$/i }), 'the summary lists the first badges').toBeVisible();
    await doSazetka(page);
    await expect.soft(page.getByText(/^Muscles? ranked up/), 'the summary lists the muscles that got a rank').toBeVisible();
    // The workout's XP fills the league bar: Mouse, first light, with how far to the next division.
    const liga = page.locator('.rang-nakon');
    await expect(liga).toContainText('Mouse');
    await expect(liga).toContainText(/XP to Mouse 2 of 3|Another light on/);
    // Said once, with what it is made of behind a tap.
    await expect(page.getByText(/^\+\d+ XP$/)).toHaveCount(1);
    await expect(page.getByText(/^Work: [\d.]+ effective sets$/)).toBeHidden();
    await page.getByText('How the points add up').click();
    await expect(page.getByText(/^Work: [\d.]+ effective sets$/)).toBeVisible();
    if (process.env.SNIMKE) { await liga.scrollIntoViewIfNeeded(); await page.clock.fastForward(1500); await liga.screenshot({ path: `${process.env.SNIMKE}/rang-nakon.png` }); }
    // With a workout to lose, sign-in is offered once; "Not now" is remembered.
    const ponuda = page.getByText('Your workouts are only on this phone');
    await expect(ponuda).toBeVisible();
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(ponuda).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('musculus-ponuda-prijave'))).toBe('1');
    const korak = (n: string) => page.locator('.kontrola-red', { hasText: n });
    await expect(korak('Warm-up')).toContainText('Done');
    await expect(korak('Joint mobility')).toContainText('Done');
    await expect(korak('Workout')).toContainText(/\d+ exercises? · \d+ sets?/);
    await expect(korak('Stretching')).toContainText('Skipped');
    await page.getByRole('link', { name: 'Done' }).click();
  });

  await test.step('a wrong measurement is not saved, a good one is saved and deleted', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Progress' }).click();
    await page.getByRole('tab', { name: 'Body' }).click();
    await page.getByRole('button', { name: 'Add measurement' }).click();
    const polje = page.getByRole('dialog').getByLabel('Bodyweight (kg)');
    await polje.click();
    await polje.pressSequentially('805', { delay: 60 });
    await expect(polje).toHaveValue('805');
    await expect.soft(page.getByRole('dialog').getByRole('button', { name: 'Save' })).toBeDisabled();
    await polje.press('Backspace');
    await polje.press('Backspace');
    await polje.pressSequentially('0,5', { delay: 60 });
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Recent measurements')).toBeVisible();
    const broj = (await tablica(page, 'mjerenja')).length;
    await page.locator('button[aria-label^="Delete measurement"]').first().click();
    await page.locator('.prozor-pitanje .gumb').first().click();
    await expect.poll(async () => (await tablica(page, 'mjerenja')).length).toBe(broj - 1);
  });

  await test.step('conditioning test: an impossible time is rejected, minutes are understood, the test is deleted', async () => {
    await page.getByRole('tab', { name: 'Cardio' }).click();
    // One large number on top, the last result; before the first test there are only dashes.
    await expect(page.locator('.kardio-vrh')).toContainText(/^5 km · no test yet--:--Your first test puts a time and a rank here\.$/);
    await page.getByRole('button', { name: 'Add test' }).click();
    await page.getByRole('dialog').getByRole('tab', { name: '5 km' }).click();
    const vrijeme = page.getByRole('dialog').getByLabel('Time');
    await vrijeme.pressSequentially('2:45', { delay: 60 });
    await expect.soft(page.getByRole('dialog').getByRole('button', { name: 'Save test' })).toBeDisabled();
    await vrijeme.fill('');
    await vrijeme.pressSequentially('26', { delay: 60 });
    await page.getByRole('dialog').getByRole('button', { name: 'Save test' }).click();
    await expect.poll(async () => (await tablica(page, 'testovi')).at(-1)?.vrijednost).toBe(1560);
    await expect(page.locator('.kardio-vrh .heroj-broj')).toHaveText('26:00');
    await page.locator('button[aria-label^="Delete test"]').first().click();
    await page.locator('.prozor-pitanje .gumb').first().click();
    await expect.poll(async () => (await tablica(page, 'testovi')).length).toBe(0);
    expect.soft((await tablica(page, 'xp')).filter((x) => x.tip === 'test')).toHaveLength(0);
  });

  await test.step('workout detail numbers only working sets', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Profile' }).click();
    await page.getByRole('link', { name: 'History' }).click();
    await page.locator('a.pov-red').first().click();
    await page.waitForURL('**/povijest/*');
    await page.locator('section.kartica', { has: page.locator('h2') }).first().locator('li').first().waitFor();
    const brojevi = await page.locator('section.kartica', { has: page.locator('h2') }).first().locator('li > span:first-child').allInnerTexts();
    expect.soft(brojevi).toEqual(['W', 'W', '1', '2', '3']);
  });

  await test.step('a workout exports as text', async () => {
    await medjuspremnik(page);
    await page.getByRole('button', { name: 'Copy as text' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    const tekst = await page.evaluate(() => navigator.clipboard.readText());
    expect.soft(tekst).toMatch(/^# .+, \w{3} \d{1,2} \w{3} \d{4}\n/);
    expect.soft(tekst).toContain('## About me');
    expect.soft(tekst).toMatch(/### 1\. .+\n/);
    expect.soft(tekst).toMatch(/- Warm-up 1: /);
    expect.soft(tekst).toMatch(/- Set 1: .+/);
    expect.soft(tekst).toContain('## Totals');
    expect.soft(tekst).not.toMatch(/undefined|NaN|null/);
    // The file goes through the same text; on a desktop it downloads.
    const preuzimanje = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export' }).click();
    expect.soft((await preuzimanje).suggestedFilename()).toMatch(/^Musculus[ _]\d{4}-\d{2}-\d{2}[ _][\p{L}\p{N} ._-]+\.txt$/u);
  });

  await test.step('Back without history stays in the app', async () => {
    const druga = await context.newPage();
    // The walk before this one moves the clock on, late in the evening past midnight.
    await bezCitata(druga);
    await druga.goto('/vjezba/bench');
    await druga.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(druga).toHaveURL(/127\.0\.0\.1:\d+\/$/);
    await druga.close();
  });

  await test.step('profile without a name, scroll to top, settings without a name', async () => {
    await page.goto('/profil');
    await expect.soft(page.locator('h1').first()).toHaveText('My profile');
    // An iPhone has no wheel.
    if (test.info().project.name === 'iphone') await page.evaluate(() => { for (const e of [document.scrollingElement!, document.getElementById('root')!]) e.scrollBy(0, 3000); });
    else await page.mouse.wheel(0, 3000);
    await page.locator('a[href="/postavke"]').click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    // Every part has its own screen, and back returns to the list.
    for (const [ime, naslov] of [['Units, bars and effort', 'Weights in'], ['Privacy and terms', 'No ads and nothing that follows you']]) {
      await page.getByRole('link', { name: ime }).click();
      await expect(page.getByRole('heading', { name: ime, level: 1 })).toBeVisible();
      await expect(page.getByText(naslov, { exact: false }).first()).toBeVisible();
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    }
    // Three switches are a window over the list, not a screen.
    await page.getByRole('button', { name: /^Notifications/ }).click();
    const obavijesti = page.getByRole('dialog', { name: 'Notifications' });
    await expect(obavijesti.getByText(test.info().project.name === 'iphone' ? 'On an iPhone they work once' : 'End of a rest')).toBeVisible();
    await obavijesti.getByRole('button', { name: 'Close' }).click();
    await expect(obavijesti).toHaveCount(0);
    await page.getByRole('link', { name: 'About you' }).click();
    await page.getByLabel('Height (cm)').fill('181');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect.soft(page.getByText('Saved.')).toBeVisible();
  });

  await test.step('an exercise swap in the plan stays and can be undone', async () => {
    await page.goto('/');
    await page.getByRole('link', { name: /^History and plan/ }).click();
    await page.getByRole('link', { name: /^Your plan/ }).click();
    await page.locator('li .popis-red', { hasText: 'Bench Press (Barbell)' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Change this exercise' }).click();
    await page.getByRole('dialog').locator('.popis-red').filter({ has: page.getByText('Bench Press (Dumbbell)', { exact: true }) }).click();
    await page.getByRole('button', { name: 'Save and start' }).click();
    // Saving leaves the editor for Today.
    await expect(page.getByRole('status').filter({ hasText: 'Plan saved' })).toBeVisible();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].zamjene).toEqual({ bench: 'bucice_ravna' });
    await page.goto('/postavke/plan');
    await page.getByRole('button', { name: 'Strength' }).click();
    await expect.poll(async () => (await tablica(page, 'plan'))[0].dani.some((d: Red) => d.vjezbe.some((v: Red) => v.vjezbaId === 'bucice_ravna'))).toBe(true);
    await page.goto('/postavke/vjezbe');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].zamjene).toEqual({});
  });

  await test.step('hidden bodyweight does not show in the trophy either', async () => {
    await page.goto('/postavke/izgled');
    await page.getByRole('switch', { name: /Hide bodyweight/ }).click();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].sakrijKilazu).toBe(true);
    await page.goto('/profil');
    await page.getByRole('button', { name: /trophy/ }).click();
    await expect.soft(page.locator('table.trofej')).toContainText('×');
  });

  await test.step('import with a double click and export for Excel', async () => {
    await page.goto('/postavke/uvoz');
    await page.locator('input[type=file][data-datoteka="csv"]').setInputFiles('e2e/hevy.csv');
    await page.getByRole('button', { name: 'Import', exact: true }).dblclick();
    await expect(page.getByText(/^Imported/)).toBeVisible();
    expect.soft((await tablica(page, 'treninzi')).filter((t) => ['Push', 'Legs'].includes(t.danNaziv))).toHaveLength(2);
    const izvoz = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const csv = readFileSync(await (await izvoz).path(), 'utf-8');
    expect.soft(csv.startsWith('﻿')).toBe(true);
    expect.soft(csv.split('\r\n')[0]).toContain(';');
  });

  await test.step('second workout: last time, a record and the card', async () => {
    await page.goto('/');
    // Today's workout is done: the screen says how it went, without a score or points, and training again is one tap away.
    const gotovo = page.locator('section.dan-kartica', { hasText: 'Done in' });
    await expect(gotovo).toContainText(/\d+( of \d+)? sets?/);
    await expect(gotovo).not.toContainText(/XP|of 100/);
    await expect(page.getByRole('link', { name: 'See how it went' })).toBeVisible();
    // Today's dot in the week is filled with its tick.
    const danas = page.locator('.tjedan-dan.danas');
    await expect(danas).toHaveClass(/gotov/);
    expect(await danas.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
    if (process.env.SNIMKE) {
      await gotovo.screenshot({ path: `${process.env.SNIMKE}/gotovo-danas.png` });
      await page.locator('.tjedan-dana').screenshot({ path: `${process.env.SNIMKE}/tjedan-danas.png` });
    }
    await page.getByRole('button', { name: 'Train again today' }).click();
    // No gym today: a recovery day swaps the workout for the rest-day options, and stays after a reload.
    await (await drugo(page)).getByRole('button', { name: /^Recovery day/ }).click();
    await expect(page.locator('main').getByRole('heading', { name: 'Recovery day' })).toBeVisible();
    await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
    const kretanje = page.getByRole('dialog', { name: 'Feel like moving?' });
    await expect(kretanje.getByRole('button', { name: /^Easy walk/ })).toBeVisible();
    await expect(kretanje.getByRole('button', { name: /^Something else/ })).toBeVisible();
    await expect(kretanje.getByText(/15 minutes of cardio today and the league takes no XP/)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await tablica(page, 'profil'))[0].danOporavka).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    if (process.env.SNIMKE) await page.locator('.danas-mir').screenshot({ path: `${process.env.SNIMKE}/dan-oporavka.png` });
    await page.reload();
    await page.getByRole('button', { name: 'Train again today' }).click();
    await expect(page.locator('main').getByRole('heading', { name: 'Recovery day' })).toBeVisible();
    await page.getByRole('button', { name: "Back to today's workout" }).click();
    await expect(page.locator('.dan-kartica')).toBeVisible();
    expect.soft((await tablica(page, 'profil'))[0].danOporavka).toBeUndefined();
    await drugiDan(page, 'Upper');
    await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
    await page.getByRole('button', { name: "Let's go" }).click();
    await page.waitForURL('**/trening');
    await page.getByRole('button', { name: 'Warm-up done' }).click();
    const bench = kartica(page, 'Bench Press');
    await kutija(serijaBr(page, 'Bench Press', 1), 'kg').click();
    await expect.soft(page.getByRole('button', { name: 'Use last time: 62.5 × 8' })).toBeVisible();
    await page.keyboard.press('Escape');
    // With last time's weight known, the bench gets its three warm-up sets; the exercise's menu takes them away, today or for good.
    await expect(bench.locator('.serija.zag')).toHaveCount(3);
    await bench.getByRole('button', { name: /^More for/ }).click();
    await expect(page.getByRole('button', { name: 'Turn off warm-up sets for good' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove warm-up sets' }).click();
    await expect(bench.locator('.serija.zag')).toHaveCount(0);
    for (const [k, r] of [['85', '6'], ['85', '5']]) {
      await odradi(page, k, r);
      await expect(page.locator('.odmor-broj')).toBeVisible();
    }
    const zgibovi = serijaBr(page, 'Pull-Up', 1);
    await upisiSet(page, { pomoc: '15', rep: '8' }, zgibovi);
    await ocijeni(page, undefined, zgibovi);
    await expect.poll(async () => (await tablica(page, 'serije')).filter((s) => s.vjezbaId === 'zgibovi').map((s) => s.pomoc)).toEqual([15]);
    await page.clock.fastForward('45:00');
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish and see points' }).click();
    await page.waitForURL('**/kraj/*');
    await doSazetka(page);
    await expect.soft(page.locator('main')).toContainText(/Bench Press \(Barbell\)\s*85 kg × 6/);
  });

  await test.step('a backup brings everything back on a "new phone"', async () => {
    await page.goto('/postavke/kopija');
    const preuzeto = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Create backup' }).click();
    const datoteka = info.outputPath('kopija.json');
    await (await preuzeto).saveAs(datoteka);
    await expect(page.getByText(/^Last backup/)).toBeVisible();
    const treninga = (await tablica(page, 'treninzi')).length;

    await page.goto('/postavke/brisanje');
    await drzi(page.getByRole('button', { name: 'Hold to delete all data' }));
    await page.getByRole('button', { name: 'Restore backup' }).waitFor();
    await page.locator('input[type=file]').setInputFiles(datoteka);
    await expect(page.getByText(/^Done in /)).toBeVisible();
    expect((await tablica(page, 'treninzi')).length).toBe(treninga);
  });

  await test.step('dark theme', async () => {
    await page.goto('/postavke/izgled');
    await page.getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'tamna');
  });

  expect(greske, 'console without errors').toEqual([]);
});

test('superset, finished sets move on, and the last one opens the finish', async ({ page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });
  const naslov = page.locator('.vk.ak h2').first();
  const serija = (k: string, r: string) => odradi(page, k, r);

  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const r of ['Muscle', 'Push, Pull, Legs + Upper and Lower, 5 days', '30 minutes']) {
    await page.getByRole(r === 'Muscle' ? 'checkbox' : 'radio', { name: r }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('checkbox', { name: /At the gym/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Two years' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await ocjenjivanje(page);
  await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
  await slozi(page);

  // 30 minutes: three blocks, the third a superset of chest fly and the curl machine. Drop set on the side raise.
  const push = page.locator('section.kartica', { has: page.getByRole('heading', { name: 'Push', exact: true }) });
  await expect(push.getByText('↳ superset with previous')).toHaveCount(1);
  await push.locator('li .popis-red', { hasText: 'Lateral Raise (Machine)' }).click();
  await page.getByLabel('Drop set at the end').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Warm-up done' }).click();
  await page.getByRole('dialog', { name: 'Your first workout' }).getByRole('button', { name: 'Okay' }).click();

  await expect(naslov).toHaveAccessibleName('Incline Press (Smith Machine)');
  // Smith machine: the bar is asked about once, in its own box over the sets, and remembered; then only the plates are typed
  // and the set is saved as the total.
  const kosi = kartica(page, 'Incline Press');
  await expect(kosi).toContainText('How heavy is the empty bar?');
  await kosi.getByRole('button', { name: /^Weight of the bar/ }).click();
  for (const z of ['1', '0', 'Enter']) await page.keyboard.press(z);
  await expect(kosi.locator('.sipka-broj')).toHaveText('10 kg');
  await expect.poll(async () => (await tablica(page, 'profil'))[0].smithSipka).toBe(10);
  // Sets change during the workout, for today only: one more, then two fewer.
  await expect(kosi.locator('.serija.radna')).toHaveCount(3);
  await kosi.getByRole('button', { name: 'One set more' }).click();
  await expect(kosi.locator('.serija.radna')).toHaveCount(4);
  await kosi.getByRole('button', { name: 'One set fewer' }).click();
  await kosi.getByRole('button', { name: 'One set fewer' }).click();
  await expect(kosi.locator('.serija.radna')).toHaveCount(2);
  const smith = serijaBr(page, 'Incline Press', 1);
  await upisiSet(page, { kg: '30', rep: '8' }, smith);
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/smith-unos.png` });
  await ocijeni(page, undefined, smith);
  const smithSerija = async () => (await tablica(page, 'serije')).find((x) => x.vjezbaId.includes('smith'));
  await expect.poll(smithSerija).toMatchObject({ kg: 40, sipka: 10, ponavljanja: 8 });
  await expect(kutija(smith, 'kg')).toHaveAccessibleName('Plates, set 1: 30');
  // Short on time: one fewer and the exercise is done. A set already done isn't taken away by the minus.
  await kosi.getByRole('button', { name: 'One set fewer' }).click();
  await expect(naslov, 'on to the next exercise').toHaveAccessibleName('Lateral Raise (Machine)');
  await expect(kosi).toHaveClass(/ sk/);
  await kosi.getByRole('button', { name: 'Open Incline Press' }).click();
  await kosi.getByRole('button', { name: 'One set fewer' }).click();
  await expect(page.locator('.trening-poruka')).toContainText('Done sets stay.');
  await expect(kosi.locator('.serija.radna.gotova')).toHaveCount(1);
  await expect.poll(async () => (await tablica(page, 'treninzi'))[0].vjezbe[0].serije, 'only this workout changed').toBe(1);
  expect.soft((await tablica(page, 'plan'))[0].dani[0].vjezbe[0].serije, 'the plan stays the same').toBe(3);
  await serija('30', '15');
  await serija('30', '15');
  await serija('30', '14');
  await expect(naslov, 'the drop set stays on the same exercise').toHaveAccessibleName('Lateral Raise (Machine)');
  await expect.soft(kutija(sad(page), 'kg'), 'the drop starts 20% lighter, as a hint').toHaveAccessibleName('Weight, drop 1: 25');
  await expect.soft(page.locator('.odmor'), 'the drop set comes straight away, no rest').toContainText('No rest. Drop to 25 kg');
  await serija('25', '10');
  // A superset is one card, its exercises one after the other.
  const superserija = page.getByRole('region', { name: 'Pec Deck Fly (Machine) and Preacher Curl (Machine)' });
  await expect(superserija).toHaveClass(/ ak/);
  await expect(superserija).toContainText('Superset. One set of each, then rest.');
  const uVjezbi = (n: number) => superserija.locator('[data-vjezba]').nth(n).locator('.serija.sada');
  await expect(uVjezbi(0)).toBeVisible();
  await serija('40', '12');
  await expect(uVjezbi(1), 'superset: straight to the second exercise').toBeVisible();
  await expect(page.locator('.odmor')).toContainText('No rest. Preacher Curl');
  await serija('20', '12');
  await expect(uVjezbi(0), 'then back to the first').toBeVisible();
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await serija('40', '12');
  await serija('20', '11');

  // After the last set of the last exercise, stretching for what was trained (chest and biceps), then the finish.
  await expect(naslov).toHaveText('Stretching');
  const istezanja = kartica(page, 'Stretching');
  await expect(istezanja).toContainText('Doorway chest stretch');
  await expect(istezanja).toContainText('Wall biceps stretch');
  await expect(istezanja).not.toContainText('Hamstring stretch');
  await istezanja.getByRole('button', { name: 'Stretching done' }).click();
  await page.getByRole('button', { name: 'Finish workout' }).click();
  await expect(page.getByRole('dialog', { name: 'Finish workout?' })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  // One more round after all.
  await superserija.getByRole('button', { name: 'Open Pec Deck Fly' }).click();
  await superserija.getByRole('button', { name: 'One set more' }).last().click();
  await expect(uVjezbi(0), 'a new round starts with the first exercise').toBeVisible();
  await serija('40', '10');
  await serija('20', '10');
  const serije = (await tablica(page, 'serije'));
  expect.soft(serije.filter((s) => s.drop).map((s) => s.kg)).toEqual([25]);
  expect.soft(serije.filter((s) => s.vjezbaId === 'pregib_sprava')).toHaveLength(3);
  // A new bar in Settings is for new sets: the Smith set already done keeps its weight and bar.
  await page.goto('/postavke/upis');
  await page.getByRole('group', { name: 'Smith machine bar' }).getByRole('button', { name: '15 kg' }).click();
  await expect.poll(async () => (await tablica(page, 'profil'))[0].smithSipka).toBe(15);
  expect(await smithSerija()).toMatchObject({ kg: 40, sipka: 10 });
  expect(greske, 'console without errors').toEqual([]);
});

test('a program from the library: 1RM, percentages, warm-up, plates, note and the muscle map', async ({ page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });
  await potvrdjuj(page);

  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const r of ['Strength', 'Full body, 3 days', '60 minutes']) {
    await page.getByRole(r === 'Strength' ? 'checkbox' : 'radio', { name: r }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('checkbox', { name: /At the gym/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Two years' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  // Sets rated by reps in reserve, picked during setup.
  await ocjenjivanje(page, 'Reps in reserve (RIR)');
  await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
  await slozi(page);

  // Ready plans: filter to four days, open 5/3/1 and take it. It comes back here to be accepted like any other.
  await page.getByRole('link', { name: 'Ready plans' }).click();
  await page.getByRole('group', { name: 'Days per week' }).getByRole('button', { name: '4 days' }).click();
  await expect(page.getByRole('button', { name: /StrongLifts/ })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Your plan now' }), 'nothing of theirs yet').toHaveCount(0);
  await page.getByRole('button', { name: /5\/3\/1 Boring But Big/ }).click();
  const pregled = page.getByRole('dialog', { name: '5/3/1 Boring But Big' });
  await expect(pregled.getByText('Press day')).toBeVisible();
  await expect(pregled).toContainText('Weights come from your 1RM');
  // A program that changes by week starts at its first, unless someone is already doing it.
  const tjedan = pregled.getByLabel('Already doing it? This week is week');
  await expect(tjedan).toHaveValue('1');
  await upisi(tjedan, '0');
  await expect(page.getByRole('button', { name: 'Use this plan' })).toBeDisabled();
  await upisi(tjedan, '1');
  await page.getByRole('button', { name: 'Use this plan' }).click();
  await page.waitForURL('**/plan?prvi=1');
  await expect(page.getByRole('combobox', { name: 'Weekly schedule' })).toHaveValue('program:bbb');
  // Each day's card says which weekday it falls on.
  await expect(page.locator('main')).toContainText(/Press day\s*Monday/);
  await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  expect((await tablica(page, 'profil'))[0].stariPlanovi).toBeUndefined();

  await page.goto('/');
  await expect(page.getByText('Week 1', { exact: false }).first()).toBeVisible();
  await page.locator('main').getByRole('button', { name: 'Start workout' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Warm-up done' }).click();
  await page.getByRole('dialog', { name: 'Your first workout' }).getByRole('button', { name: 'Okay' }).click();
  await expect(page.locator('.vk.ak h2').first()).toHaveAccessibleName('Overhead Press (Barbell)');
  await expect(page.locator('main')).toContainText('Week 1');

  // No history yet: the 1RM is asked for, then every set gets its weight. Week 1 opens at 58.5%.
  await page.getByRole('button', { name: 'Set your 1RM to get the weights' }).first().click();
  await page.getByLabel('1RM (kg)').fill('60');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  // A compound lift starts with a ramp below today's working weight (35 kg), ticked one at a time.
  const press = kartica(page, 'Overhead Press');
  await expect(press.locator('.serija.zag')).toHaveCount(2);
  await expect(sad(page)).toContainText('W20kg10repsDone');
  await gotovo(page);
  await expect(sad(page)).toContainText('W27.5kg3repsDone');
  await gotovo(page);
  await expect(press).toContainText('2 warm-up sets');
  // The set's weight and reps are the plan's, in grey: what is saved when nothing else is typed.
  await expect(sad(page)).toContainText('135kg5repsreps leftDone');
  await gotovo(page);
  await page.getByRole('group', { name: 'How many more could you do?' }).getByRole('button', { name: /^1 left/ }).click();
  await expect(page.locator('.odmor-broj')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rating, set 1: 1 left' })).toBeVisible();
  // The next set is the plan's next step: 67.5% in the second set.
  await expect.soft(kutija(sad(page), 'kg'), 'the second set is 67.5%').toHaveAccessibleName('Weight, set 2: 40');
  await expect(kutija(sad(page), 'rep')).toHaveAccessibleName('Reps, set 2: 5');

  // A note stays with the exercise.
  await page.getByRole('button', { name: 'More for Overhead Press (Barbell)' }).click();
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('Note', { exact: true }).fill('Grip one finger wider');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('Grip one finger wider')).toBeVisible();

  const serije = await tablica(page, 'serije');
  expect.soft(serije.map((s) => [s.kg, s.ponavljanja, s.zagrijavanje])).toEqual([[20, 10, true], [27.5, 3, true], [35, 5, false]]);
  const profil = (await tablica(page, 'profil'))[0];
  expect.soft(profil.maksimumi).toEqual({ vojnicki: 60 });
  expect.soft(profil.ocjenjivanje).toBe('rir');

  // Stretching done on its own card, then the finish sheet takes a note for the whole workout.
  await page.getByRole('button', { name: 'Stretching done' }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByLabel('Workout note (optional)').fill('Short on time');
  await page.getByLabel('Workout note (optional)').blur();
  await page.getByRole('button', { name: 'Finish and see points' }).click();
  await page.waitForURL('**/kraj/*');
  await doSazetka(page);
  expect.soft((await tablica(page, 'treninzi'))[0].biljeska).toBe('Short on time');
  expect.soft((await tablica(page, 'treninzi'))[0].istezanje).toBe(true);
  await expect(page.locator('.kontrola-red', { hasText: 'Warm-up' })).toContainText('Done');
  await expect(page.locator('.kontrola-red', { hasText: 'Workout' })).toContainText('1 exercise · 1 set');

  // The muscle map counts the one working set of the finished workout for the front delts.
  await page.goto('/napredak');
  await page.getByRole('tab', { name: 'Muscles' }).click();
  // Rank per muscle first: 35 x 5 overhead press at 85 kg is Rookie for the front delts.
  await expect(page.getByRole('img', { name: /Front delts: Rookie III,/ }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: /Biceps: no result yet/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Sets per muscle' }).click();
  // The sets map counts this week, from Monday; last week had nothing yet.
  await expect(page.getByRole('button', { name: 'This week', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('img', { name: /Front delts: 1 set,/ }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Last week', exact: true }).click();
  await expect(page.getByText('No working sets last week.')).toBeVisible();
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(page.getByRole('img', { name: /Front delts: / }).first()).toBeVisible();
  expect(greske, 'console without errors').toEqual([]);
});

test('three short weeks in a row offer a split with fewer days', async ({ page }) => {
  await potvrdjuj(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const r of ['Muscle', 'Push, Pull, Legs + Upper and Lower, 5 days', '60 minutes']) {
    await page.getByRole(r === 'Muscle' ? 'checkbox' : 'radio', { name: r }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('checkbox', { name: /At the gym/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Two years' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await ocjenjivanje(page, 'No rating');
  await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
  await slozi(page);
  await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await expect(page.locator('main').getByRole('button', { name: 'Start workout' })).toBeVisible();
  await expect(page.getByText('Fewer days might fit better')).toHaveCount(0);
  expect((await tablica(page, 'profil'))[0].ocjenjivanje).toBe('bez');

  // The last three weeks: 3, 3 and 4 workouts of 5, counted from before the plan was set.
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((res) => { const r = indexedDB.open('rangiraj'); r.onsuccess = () => res(r.result); });
    const tx = db.transaction(['treninzi', 'serije', 'profil'], 'readwrite');
    let id = 900;
    const pon = new Date(); pon.setHours(18, 0, 0, 0); pon.setDate(pon.getDate() - ((pon.getDay() + 6) % 7));
    [[3, 3], [2, 3], [1, 4]].forEach(([k, n]) => {
      for (let d = 0; d < n; d++) {
        const dan = new Date(pon); dan.setDate(dan.getDate() - 7 * k + d);
        tx.objectStore('treninzi').add({ id: ++id, datum: dan.toISOString(), zavrseno: new Date(dan.getTime() + 3600e3).toISOString(), danNaziv: 'Old', izPlana: false, vjezbe: [], zagrijavanje: true, zglobovi: true, istezanje: true });
        tx.objectStore('serije').add({ treningId: id, vjezbaId: 'bench', redni: 1, kg: 60, ponavljanja: 8, zagrijavanje: false, datum: dan.toISOString() });
      }
    });
    const st = tx.objectStore('profil');
    st.get('ja').onsuccess = (e) => { const p = (e.target as IDBRequest).result; st.put({ ...p, splitBrojiOd: '2020-01-01T00:00:00.000Z' }); };
    await new Promise((res) => { tx.oncomplete = res; });
    db.close();
  });
  await page.reload();
  await expect(page.getByText('The last three weeks you trained 3, 3 and 4 times, and your plan has 5 days.')).toBeVisible();
  await page.getByRole('button', { name: 'Go to 3 days' }).click();
  await expect(page.getByText('Fewer days might fit better')).toHaveCount(0);
  await expect(page.locator('.dan-ime')).toHaveText('Full body A');
  await expect(page.getByRole('link', { name: /This week \d of 3 workouts done/ })).toBeVisible();
  expect((await tablica(page, 'profil'))[0].daniTjedno).toBe(3);
  expect((await tablica(page, 'plan'))[0].splitId).toBe('fb3');

  // Phases of a plan already some weeks in, set by hand: drop the first deload and say this is week 12.
  await page.goto('/plan');
  const faze = page.locator('details.kartica', { has: page.getByRole('heading', { name: 'Weeks and phases' }) });
  await faze.getByRole('heading').click();
  await faze.getByRole('group', { name: 'Phase layout' }).getByRole('button', { name: 'Foundation, build, strength, cut' }).click();
  await faze.getByRole('button', { name: 'Remove Deload' }).first().click();
  await upisi(faze.getByLabel('This week is week'), '12');
  await expect(faze).toContainText('Week 12 · Strength and size');
  await expect(faze.getByText('Weeks 11 to 16 · this week')).toBeVisible();
  await expect(faze.getByText('Turn it off in Settings', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Save and start' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Plan saved' })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/plan');
  await expect(faze.getByLabel('This week is week')).toHaveValue('12');

  // The first opening of the day starts with the quote: a real author and source, then on into the app. Once a day.
  await page.evaluate(() => { localStorage.setItem('test-citat', '1'); localStorage.removeItem('citat-dana'); });
  await page.goto('/');
  const citat = page.getByRole('dialog', { name: /Quote of the day/ });
  await expect(citat.locator('.citat-autor strong')).not.toBeEmpty();
  await citat.getByRole('button', { name: "Let's go" }).click();
  await expect(citat).toHaveCount(0);
  await page.reload();
  await expect(page.locator('main').getByRole('button', { name: 'Start workout' })).toBeVisible();
  await expect(citat).toHaveCount(0);

  // The Smith machine bar is set in Settings: a usual weight, or typed in.
  await page.goto('/postavke/upis');
  await page.getByRole('group', { name: 'Smith machine bar' }).getByRole('button', { name: '8 kg' }).click();
  await expect.poll(async () => (await tablica(page, 'profil'))[0].smithSipka).toBe(8);
  await page.getByLabel('Smith machine bar, other weight (kg)').fill('6');
  await page.getByLabel('Smith machine bar, other weight (kg)').blur();
  await expect.poll(async () => (await tablica(page, 'profil'))[0].smithSipka).toBe(6);
  await expect(page.getByText('Your Smith bar weighs 6 kg.', { exact: false })).toBeVisible();

  // Training days in the plan: each workout gets its weekday, the other days are rest days with mobility, a walk,
  // or the workout anyway. Three days that leave today free:
  const DANI = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const danas = (new Date().getDay() + 6) % 7;
  await page.goto('/plan');
  // Nothing changed yet, so there is nothing to save; any change brings Save and start.
  await expect(page.getByRole('heading', { name: 'Your plan', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: /Accept plan|Save and start/ })).toHaveCount(0);
  const tjedan = page.getByRole('group', { name: 'Training days' });
  for (const k of [1, 3, 5]) await tjedan.getByRole('button', { name: DANI[(danas + k) % 7], exact: true }).click();
  await expect(page.locator('main')).toContainText(/Full body A\s*(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/);
  await page.getByRole('button', { name: 'Save and start' }).click();
  await expect(page.locator('main').getByRole('heading', { name: 'Rest day' })).toBeVisible();
  // A rest day is coffee day: a cup and the joke of the day, above the optional activities.
  await expect(page.locator('.kava-dana')).toBeVisible();
  await expect(page.locator('.kava-naslov')).not.toBeEmpty();
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/odmor-kava.png` });
  // Tapping the cup is a coffee: a sip, then the caffeine kicks in. Today's circle in the week turns into a cup.
  await page.getByRole('button', { name: "Coffee day: have today's coffee" }).click();
  if (process.env.SNIMKE) {
    await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    for (const t of [300, 600, 1000, 1150, 1400]) {
      await page.evaluate((t) => document.getAnimations().forEach((a) => { if (!(a.effect as KeyframeEffect | null)?.target?.closest?.('.kava-para > path')) a.currentTime = t; }), t);
      await page.locator('.kava-dana').screenshot({ path: `${process.env.SNIMKE}/kava-${t}.png` });
    }
    await page.evaluate(() => document.getAnimations().forEach((a) => a.play()));
  }
  await expect(page.getByLabel(/: coffee day$/)).toHaveCount(1);
  await expect.poll(async () => (await tablica(page, 'profil'))[0].kavaDani?.length).toBe(1);
  await expect(page.locator('.kava-naslov')).toHaveText('Coffee logged');
  // Never is one enough: every tap is another, it plays again, and the week counts them.
  await page.getByRole('button', { name: 'Coffee day: 1 so far today, have another' }).click();
  await expect(page.locator('.kava-naslov')).toHaveText('Coffee number two');
  await expect(page.getByLabel(/: coffee day$/)).toHaveCount(1);
  await expect(page.getByLabel(/: coffee day$/), 'just the cup, no count').not.toContainText('2');
  expect((await tablica(page, 'profil'))[0].kavaDani).toHaveLength(2);
  if (process.env.SNIMKE) await page.locator('.tjedan-dana').screenshot({ path: `${process.env.SNIMKE}/kava-tjedan.png` });
  expect((await tablica(page, 'profil'))[0].daniTreninga).toHaveLength(3);
  expect((await tablica(page, 'profil'))[0].daniTreninga).not.toContain(danas);
  // Training anyway brings the next workout of the week, the one the rest day named.
  await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
  const ipak = page.getByRole('button', { name: /^Train anyway/ });
  const sljedeci = (await ipak.innerText()).replace('Train anyway: ', '');
  await ipak.click();
  await expect(page.locator('.dan-ime')).toHaveText(sljedeci);
  // And back: the rest day is one tap away, with an activity of your own besides mobility and a walk.
  await page.getByRole('button', { name: 'Back to rest day' }).click();
  await expect(page.locator('main').getByRole('heading', { name: 'Rest day' })).toBeVisible();
  await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
  await page.getByRole('button', { name: /^Something else/ }).click();
  const aktivnosti = page.getByRole('dialog', { name: 'Your own activity' });
  await aktivnosti.getByLabel('Search').fill('tread');
  await expect(aktivnosti.getByRole('list', { name: 'Activities' })).toContainText('Running (Treadmill)');
  await expect(aktivnosti.getByRole('list', { name: 'Activities' })).toContainText('Incline Walk (Treadmill)');
  await page.keyboard.press('Escape');
  await page.reload();
  // A tap shows what it is first; Let's go starts it, with no warm-up screen in the way.
  await page.getByRole('button', { name: 'Feel like moving anyway?' }).click();
  await page.getByRole('button', { name: /^Mobility/ }).click();
  await expect(page.getByRole('dialog', { name: 'Mobility' }).getByRole('list', { name: 'The whole workout' })).toContainText('Cat-Cow');
  await page.getByRole('button', { name: "Let's go" }).click();
  await page.waitForURL('**/trening');
  await expect(page.locator('h1').first()).toHaveText('Mobility');
  await expect(page.locator('.vk.ak h2').first()).toHaveText('Cat-Cow');
  await expect(page.locator('main')).not.toContainText(/warm.up/i);
  const oporavak = (await tablica(page, 'treninzi')).at(-1)!;
  expect(oporavak.vrsta).toBe('oporavak');
  expect(oporavak.vjezbe.map((v: Red) => v.vjezbaId)).toContain('knee_to_wall_ankle_stretch');
});

test('bringing in your own plan: from the first questions, a guess fixed, a Hevy export with its history', async ({ page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });

  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('checkbox', { name: 'Muscle' }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await test.step('"How often?" offers your own plan, read right there as the next step', async () => {
    await page.getByRole('radio', { name: /I already have my own plan/ }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('heading', { name: 'Import your workout' })).toBeVisible();
    await expect(page.getByText('4 of 8')).toBeVisible();
    await page.getByRole('button', { name: 'PDF or photo' }).click();
    await expect(page.getByText(/press and hold on the text, tap Select All/)).toBeVisible();
  });

  await test.step('notes in Croatian become days, with a new exercise and a guess to fix', async () => {
    await page.getByRole('textbox', { name: 'Your workout' }).fill(`Ponedjeljak – gornji
Potisak s klupe 4x8
Zgibovi 3x max
Tyre flips 3x5

Petak – noge
Čučanj 4x6-8, odmor 2 min
Sandbag carry 3x40m`);
    await page.getByRole('button', { name: 'Read my workout' }).click();
    await expect(page.getByRole('heading', { name: 'Check your plan' })).toBeVisible();
    await expect(page.getByText('2 days, 5 exercises.')).toBeVisible();
    await expect(page.getByText('2 to check.')).toBeVisible();
    await expect(page.getByText('“Potisak s klupe”')).toBeVisible();
    await expect(page.getByText('New: added as your own exercise')).toHaveCount(1);
    await expect(page.getByText('Best guess, tap to check')).toHaveCount(1);

    // The guess for the sandbag carry is wrong: it becomes the user's own exercise, named as written.
    await page.locator('li .popis-red', { hasText: 'Best guess' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Add your own exercise' }).click();
    await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue('Sandbag carry');
    await page.getByRole('button', { name: 'Save exercise' }).click();
    await expect(page.getByText('Best guess, tap to check')).toHaveCount(0);
    await expect(page.locator('li .popis-red', { hasText: 'Sandbag carry' })).toBeVisible();
    await page.getByRole('button', { name: 'Use this plan' }).click();
  });

  await test.step('the rest of the questions, and back shows what was checked', async () => {
    await expect(page.getByRole('heading', { name: 'Where?' })).toBeVisible();
    await expect(page.locator('main:visible').getByText('5 of 8')).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('heading', { name: 'Check your plan' })).toBeVisible();
    await expect(page.locator('li .popis-red', { hasText: 'Sandbag carry' })).toBeVisible();
    await page.getByRole('button', { name: 'Use this plan' }).click();
    await page.getByRole('checkbox', { name: /At the gym/ }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('radio', { name: 'Two years' }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await ocjenjivanje(page);
    await expect(page.getByText('You get a tip on every exercise that is hard on it.')).toBeVisible();
    await page.getByRole('checkbox', { name: 'I\'ve read this' }).check();
    await slozi(page, 'Save my plan');
  });

  await test.step('the app opens on that plan', async () => {
    await page.waitForURL('**/plan?prvi=1');
    await expect(page.getByRole('heading', { name: 'Your plan', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Weekly schedule')).toHaveValue('uvezeno');
    await expect(page.getByRole('link', { name: 'Import your own' })).toBeVisible();
    const dan = (n: string) => page.locator('section.kartica', { has: page.getByRole('heading', { name: n }) });
    await expect(dan('Ponedjeljak – gornji').locator('li .popis-red span.stup > span:not(.mali)')).toHaveText(['Bench Press (Barbell)', 'Pull-Up', 'Tyre flips']);
    await expect(dan('Petak – noge').locator('li .popis-red span.stup > span:not(.mali)')).toHaveText(['Squat (Barbell)', 'Sandbag carry']);
    const [plan] = await tablica(page, 'plan');
    expect(plan.dani.map((d: Red) => d.vjezbe.map((v: Red) => `${v.vjezbaId} ${v.serije}x${v.repMin}-${v.repMax}${v.amrap ? '+' : ''}${v.odmor ? ` ${v.odmor}s` : ''}`))).toEqual([
      ['bench 4x8-8', 'zgibovi 3x8-12+', 'v_tyre_flips 3x5-5'],
      ['cucanj 4x6-8 120s', 'v_sandbag_carry 3x8-12']
    ]);
    expect((await tablica(page, 'vlastiteVjezbe')).map((v) => v.id).sort()).toEqual(['v_sandbag_carry', 'v_tyre_flips']);
    const [profil] = await tablica(page, 'profil');
    expect([profil.daniTjedno, profil.trajanje]).toEqual([2, 30]);
    await page.getByRole('button', { name: 'Any day (no fixed days)' }).click();
  await page.getByRole('button', { name: 'Save and start' }).click();
    await page.getByRole('button', { name: "Let's go" }).click();
  });

  await test.step('later: a Hevy export becomes the plan and brings its history', async () => {
    await page.goto('/');
    await page.getByRole('link', { name: /^History and plan/ }).click();
    await page.getByRole('link', { name: /^Your plan/ }).click();
    await page.getByRole('link', { name: /^Change the whole plan/ }).click();
    await page.getByRole('link', { name: /^Import a plan/ }).click();
    await page.waitForURL('**/uvoz');
    // The screen loads on demand.
    await expect(page.getByRole('heading', { name: 'Import your workout' })).toBeVisible();
    const red = (title: string, start: string, ex: string, i: number, type: string, kg: string, reps: string) =>
      `"${title}","${start}","${start}","","${ex}","","","${i}","${type}","${kg}","${reps}","","",""`;
    const csv = [
      '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"',
      red('Upper', '25 Nov 2024, 18:00', 'Bench Press (Barbell)', 0, 'normal', '80', '8'),
      red('Upper', '25 Nov 2024, 18:00', 'Bench Press (Barbell)', 1, 'normal', '80', '7'),
      red('Lower', '27 Nov 2024, 18:00', 'Squat (Barbell)', 0, 'normal', '100', '5')
    ].join('\n');
    await page.locator('main', { has: page.getByRole('heading', { name: 'Import your workout' }) }).locator('input[type=file]').setInputFiles({ name: 'workouts.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByRole('heading', { name: 'Check your plan' })).toBeVisible();
    await expect(page.getByLabel('Plan name')).toHaveValue('Hevy routine');
    await expect(page.getByText('This replaces your current plan. Your history and ranks stay.')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /Bring in my history too/ })).toBeChecked();
    await expect(page.getByText(/2 workouts, 3 sets from Hevy/)).toBeVisible();
    await page.getByRole('button', { name: 'Use this plan' }).click();
    await page.waitForURL(/\/plan$/);
    await expect(page.getByRole('heading', { name: 'Your plan' })).toBeVisible();
    const [plan] = await tablica(page, 'plan');
    expect(plan.splitNaziv).toBe('Hevy routine');
    expect(plan.dani.map((d: Red) => d.naziv)).toEqual(['Upper', 'Lower']);
    expect(await tablica(page, 'treninzi')).toHaveLength(2);
  });

  expect(greske).toEqual([]);
});
