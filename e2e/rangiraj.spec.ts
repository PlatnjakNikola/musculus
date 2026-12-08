import { expect, test, type Locator, type Page } from '@playwright/test';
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

/** Through the new-rank screen and every badge reveal, to the summary. */
async function doSazetka(page: Page) {
  const gotovo = page.getByRole('heading', { name: 'Trening gotov' });
  for (let i = 0; i < 10 && !(await gotovo.isVisible()); i++) {
    await page.getByRole('button', { name: /^(Nastavi|Sljedeća značka)$/ }).click();
  }
  await expect(gotovo).toBeVisible();
}

async function upisi(polje: Locator, tekst: string) {
  await polje.click();
  await polje.fill('');
  await polje.pressSequentially(tekst, { delay: 30 });
}

test('od prvog pokretanja do drugog treninga', async ({ page, context }, info) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });
  page.on('dialog', (d) => d.accept());
  await page.clock.install();

  const kg = page.locator('label.unos:has-text("Kilaža") input');
  const rep = page.locator('label.unos:has-text("Ponavljanja") input');
  const prviTrening = { id: 0 };

  await test.step('prvo pokretanje bez imena, sa slabim koljenima', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Kreni' }).click();
    await page.getByRole('button', { name: 'Muško' }).click();
    await page.getByLabel('Godina rođenja').fill('1995');
    await page.getByLabel('Visina (cm)').fill('180');
    await page.getByLabel('Kilaža (kg)').fill('85');
    await page.getByRole('button', { name: 'Dalje' }).click();
    for (const r of ['Mišići', 'Gornji i donji dio, 4 dana', '60 minuta']) {
      await page.getByRole('radio', { name: r }).click();
      await page.getByRole('button', { name: 'Dalje' }).click();
    }
    await page.getByRole('checkbox', { name: /U teretani/ }).click();
    await page.getByRole('checkbox', { name: /Doma s bučicama/ }).click();
    await page.getByLabel('Trbuh i trup radim doma').check();
    await page.getByRole('button', { name: 'Dalje' }).click();
    await expect.soft(page.getByRole('radio', { checked: true }), 'staž nije unaprijed odabran').toHaveCount(0);
    await expect.soft(page.getByRole('button', { name: 'Dalje' })).toBeDisabled();
    await page.getByRole('radio', { name: 'Oko godinu dana' }).click();
    await page.getByRole('button', { name: 'Dalje' }).click();
    await page.getByRole('button', { name: 'Lijevo koljeno' }).click();
    await page.getByRole('button', { name: 'Desno koljeno' }).click();
    await page.getByRole('button', { name: 'Složi moj plan' }).click();
    await expect(page.getByRole('heading', { name: 'Tvoj plan' })).toBeVisible();

    const plan = (await tablica(page, 'plan'))[0];
    const vjezbe = plan.dani.flatMap((d: Red) => d.vjezbe.map((v: Red) => v.vjezbaId));
    for (const id of ['cucanj', 'leg_press', 'iskorak_bucice', 'prednji_cucanj', 'hack_cucanj']) expect.soft(vjezbe, 'plan štedi koljena').not.toContain(id);
    expect.soft(plan.trup?.vjezbe.length, 'trup doma je poseban trening').toBe(3);
  });

  await test.step('predloženi plan: povlačenje mijenja redoslijed, izmjene se spreme', async () => {
    const donji = page.locator('section.kartica', { has: page.getByRole('heading', { name: 'Donji dio i trbuh', exact: true }) });
    const imena = () => donji.locator('li .popis-red > span:first-child > span:first-child').allInnerTexts();
    const prije = await imena();
    const rucke = donji.locator('[aria-label^="Pomakni"]');
    await rucke.nth(0).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    const a = (await rucke.nth(0).boundingBox())!;
    const b = (await rucke.nth(1).boundingBox())!;
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 4, { steps: 6 });
    await page.mouse.up();
    expect(await imena()).toEqual([prije[1], prije[0], ...prije.slice(2)]);
    await page.getByRole('button', { name: 'Spremi i kreni' }).click();
    await expect(page.getByText('Današnji trening')).toBeVisible();
    const plan = (await tablica(page, 'plan'))[0];
    expect.soft(plan.uredjen).toBe(true);
    expect.soft(plan.dani[1].vjezbe[0].vjezbaId).not.toBe(plan.dani[3].vjezbe[0].vjezbaId);
  });

  await test.step('danas doma: isti dan s bučicama, pa natrag u teretanu', async () => {
    await page.getByRole('button', { name: 'Doma s bučicama' }).click();
    await expect.soft(page.locator('main')).toContainText('Potisak bučicama, ravna klupa');
    await page.getByRole('button', { name: 'Teretana' }).click();
    await expect(page.locator('main')).toContainText('Bench press');
    await expect.soft(page.getByText('Trup doma')).toBeVisible();
  });

  await test.step('dvostruki Kreni otvara jedan trening', async () => {
    await page.locator('main').getByRole('button', { name: 'Kreni', exact: true }).dblclick();
    await page.waitForURL('**/trening');
    await expect(page.locator('h1').first()).toBeVisible();
    const otvoreni = (await tablica(page, 'treninzi')).filter((t) => !t.zavrseno);
    expect(otvoreni).toHaveLength(1);
    prviTrening.id = otvoreni[0].id;
  });

  await test.step('zagrijavanje, serije i upis tipkanjem', async () => {
    await page.locator('label:has-text("Zagrijavanje 5 min") input').click();
    await page.locator('label:has-text("Razgibavanje zglobova") input').click();
    await page.locator('label:has-text("Zagrijavajuća serija") input').check();
    await upisi(kg, '40');
    await upisi(rep, '10');
    await page.getByRole('button', { name: 'Spremi zagrijavajuću seriju' }).click();
    await expect.soft(page.locator('label:has-text("Zagrijavajuća serija") input'), 'kvačica se makne sama').not.toBeChecked();
    await expect.soft(kg, 'radna serija ne kreće od kilaže zagrijavanja').not.toHaveValue('40');
    for (const [k, r] of [['62,5', '8'], ['62,5', '8'], ['61,25', '7']]) {
      await upisi(kg, k);
      await upisi(rep, r);
      await page.getByRole('button', { name: 'Završi seriju' }).click();
      await expect(page.getByRole('button', { name: 'Završi seriju' })).toBeVisible();
    }
    await expect.soft(kg, 'dvije decimale ostaju').toHaveValue('61,25');
    const serije = (await tablica(page, 'serije')).filter((s) => s.treningId === prviTrening.id);
    expect.soft(serije.map((s) => s.redni)).toEqual([1, 2, 3, 4]);
  });

  await test.step('zamjena vježbe prekida uređivanje', async () => {
    const prije = await page.locator('h1').first().innerText();
    await page.getByRole('button', { name: 'Uredi seriju 1' }).click();
    await page.getByRole('button', { name: 'Nešto boli?' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Ramena' }).click();
    await page.getByRole('dialog').locator('.popis-red').first().click();
    await expect(page.locator('h1').first()).not.toHaveText(prije);
    await expect.soft(page.getByRole('button', { name: 'Završi seriju' })).toHaveCount(1);
  });

  await test.step('pretraga u sheetu ne gubi slova', async () => {
    await page.locator('button[aria-label*="prikaži sve"]').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dodaj vježbu' }).click();
    const trazi = page.getByRole('dialog').getByLabel('Traži');
    await trazi.click();
    await trazi.pressSequentially('plank', { delay: 250 });
    await page.clock.fastForward(2000);
    await expect(trazi).toHaveValue('plank');
    await page.getByRole('dialog').locator('.popis-red', { hasText: 'Bočni plank' }).click();
    await expect(page.locator('h1').first()).toHaveText('Bočni plank');
  });

  await test.step('štoperica sprema izmjereno vrijeme', async () => {
    await page.getByRole('button', { name: 'Štoperica' }).click();
    await page.clock.fastForward(7000);
    await page.getByRole('button', { name: 'Završi seriju' }).click();
    await expect(page.getByRole('button', { name: 'Štoperica' })).toBeVisible();
    const drzanja = (await tablica(page, 'serije')).filter((s) => s.vjezbaId === 'bocni_plank').map((s) => s.sekunde);
    expect.soft(drzanja.at(-1)).toBeGreaterThanOrEqual(6);
    expect.soft(drzanja.at(-1)).toBeLessThanOrEqual(8);
  });

  await test.step('dvostruki Završi boduje jednom', async () => {
    await page.clock.fastForward('50:00');
    await page.getByRole('button', { name: 'Završi', exact: true }).click();
    await page.getByRole('button', { name: 'Završi i pogledaj bodove' }).dblclick();
    await page.waitForURL('**/kraj/*');
    await expect(page.getByText('Novi rang').or(page.getByText('Brončana značka')).or(page.getByText('Trening gotov')).first()).toBeVisible();
    const xp = (await tablica(page, 'xp')).filter((x) => x.treningId === prviTrening.id);
    expect(xp.filter((x) => x.tip === 'trening')).toHaveLength(1);
    if (await page.getByText('Novi rang').count()) {
      const preuzeto = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Podijeli' }).click();
      expect((await preuzeto).suggestedFilename()).toBe('gorila.png');
      await page.getByRole('button', { name: 'Nastavi' }).click();
    }
    await expect.soft(page.getByText('Brončana značka'), 'prvi trening otkriva značku').toBeVisible();
    await doSazetka(page);
    await page.getByRole('link', { name: 'Gotovo' }).click();
  });

  await test.step('krivo mjerenje se ne sprema, dobro se sprema i briše', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Napredak' }).click();
    await page.getByRole('tab', { name: 'Tijelo' }).click();
    await page.getByRole('button', { name: 'Upiši mjerenje' }).click();
    const polje = page.getByRole('dialog').getByLabel('Kilaža (kg)');
    await polje.click();
    await polje.pressSequentially('805', { delay: 60 });
    await expect(polje).toHaveValue('805');
    await expect.soft(page.getByRole('dialog').getByRole('button', { name: 'Spremi' })).toBeDisabled();
    await polje.press('Backspace');
    await polje.press('Backspace');
    await polje.pressSequentially('0,5', { delay: 60 });
    await page.getByRole('dialog').getByRole('button', { name: 'Spremi' }).click();
    await expect(page.getByText('Zadnja mjerenja')).toBeVisible();
    const broj = (await tablica(page, 'mjerenja')).length;
    await page.locator('button[aria-label^="Obriši mjerenje"]').first().click();
    await expect.poll(async () => (await tablica(page, 'mjerenja')).length).toBe(broj - 1);
  });

  await test.step('test kondicije: nemoguće vrijeme se odbije, minute se razumiju, test se briše', async () => {
    await page.getByRole('tab', { name: 'Kondicija' }).click();
    await page.getByRole('button', { name: 'Upiši test' }).click();
    await page.getByRole('dialog').getByRole('tab', { name: '5 km' }).click();
    const vrijeme = page.getByRole('dialog').getByLabel('Vrijeme');
    await vrijeme.pressSequentially('2:45', { delay: 60 });
    await expect.soft(page.getByRole('dialog').getByRole('button', { name: 'Spremi test' })).toBeDisabled();
    await vrijeme.fill('');
    await vrijeme.pressSequentially('26', { delay: 60 });
    await page.getByRole('dialog').getByRole('button', { name: 'Spremi test' }).click();
    await expect.poll(async () => (await tablica(page, 'testovi')).at(-1)?.vrijednost).toBe(1560);
    await page.locator('button[aria-label^="Obriši test"]').first().click();
    await expect.poll(async () => (await tablica(page, 'testovi')).length).toBe(0);
    expect.soft((await tablica(page, 'xp')).filter((x) => x.tip === 'test')).toHaveLength(0);
  });

  await test.step('detalj treninga broji samo radne serije', async () => {
    await page.getByRole('navigation').getByRole('link', { name: 'Povijest' }).click();
    await page.locator('a.popis-red').first().click();
    await page.waitForURL('**/povijest/*');
    await page.locator('section.kartica').first().locator('li').first().waitFor();
    const brojevi = await page.locator('section.kartica').first().locator('li > span:first-child').allInnerTexts();
    expect.soft(brojevi).toEqual(['Z', '1', '2', '3']);
  });

  await test.step('Natrag bez povijesti ostaje u aplikaciji', async () => {
    const druga = await context.newPage();
    await druga.goto('/vjezba/bench');
    await druga.getByRole('button', { name: 'Natrag' }).click();
    await expect(druga).toHaveURL(/127\.0\.0\.1:4175\/$/);
    await druga.close();
  });

  await test.step('profil bez imena, pomak na vrh, postavke bez imena', async () => {
    await page.goto('/profil');
    await expect.soft(page.locator('h1').first()).toHaveText('Moj profil');
    await page.mouse.wheel(0, 3000);
    await page.locator('a[href="/postavke"]').click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.getByLabel('Visina (cm)').fill('181');
    await page.getByRole('button', { name: 'Spremi', exact: true }).click();
    await expect.soft(page.getByText('Spremljeno.')).toBeVisible();
  });

  await test.step('zamjena vježbe u planu ostaje i može se vratiti', async () => {
    await page.getByText('Pogledaj i uredi plan').click();
    await page.locator('li .popis-red', { hasText: 'Bench press' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Promijeni ovu vježbu' }).click();
    await page.getByRole('dialog').locator('.popis-red', { hasText: 'Potisak bučicama, ravna klupa' }).click();
    await page.getByRole('button', { name: 'Spremi plan' }).click();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].zamjene).toEqual({ bench: 'bucice_ravna' });
    await page.getByRole('button', { name: 'Natrag' }).click();
    await page.getByRole('button', { name: 'Snaga' }).click();
    await expect.poll(async () => (await tablica(page, 'plan'))[0].dani.some((d: Red) => d.vjezbe.some((v: Red) => v.vjezbaId === 'bucice_ravna'))).toBe(true);
    await page.getByRole('button', { name: 'Vrati', exact: true }).click();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].zamjene).toEqual({});
  });

  await test.step('sakrivena kilaža se ne vidi ni u trofeju', async () => {
    await page.locator('label:has-text("Sakrij kilažu") input').click();
    await expect.poll(async () => (await tablica(page, 'profil'))[0].sakrijKilazu).toBe(true);
    await page.goto('/profil');
    await expect.soft(page.locator('table.trofej')).toContainText('×');
  });

  await test.step('uvoz s dvostrukim klikom i izvoz za Excel', async () => {
    await page.goto('/postavke');
    await page.locator('input[type=file][accept^=".csv"]').setInputFiles('e2e/hevy.csv');
    await page.getByRole('button', { name: 'Uvezi', exact: true }).dblclick();
    await expect(page.getByText(/^Uvezeno/)).toBeVisible();
    expect.soft((await tablica(page, 'treninzi')).filter((t) => ['Push', 'Legs'].includes(t.danNaziv))).toHaveLength(2);
    const izvoz = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Izvezi CSV' }).click();
    const csv = readFileSync(await (await izvoz).path(), 'utf-8');
    expect.soft(csv.startsWith('﻿')).toBe(true);
    expect.soft(csv.split('\r\n')[0]).toContain(';');
  });

  await test.step('drugi trening: prošli put, rekord i kartica', async () => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Drugi dan' }).click();
    await page.getByRole('button', { name: 'Gornji dio', exact: true }).click();
    await page.locator('main').getByRole('button', { name: 'Kreni', exact: true }).click();
    await page.waitForURL('**/trening');
    await expect.soft(page.locator('table.serije')).toContainText('62,5 × 8');
    for (const [k, r] of [['85', '6'], ['85', '5']]) {
      await upisi(kg, k);
      await upisi(rep, r);
      await page.getByRole('button', { name: 'Završi seriju' }).click();
      await expect(page.getByRole('button', { name: 'Završi seriju' })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Sljedeća' }).click();
    await expect(page.locator('h1').first()).toHaveText('Zgibovi');
    await upisi(page.getByLabel('Pomoć (kg)'), '15');
    await upisi(rep, '8');
    await expect.soft(page.locator('table.serije tr.aktivna')).toContainText('8 (pomoć 15)');
    await page.getByRole('button', { name: 'Završi seriju' }).click();
    await expect.poll(async () => (await tablica(page, 'serije')).filter((s) => s.vjezbaId === 'zgibovi').map((s) => s.pomoc)).toEqual([15]);
    await page.clock.fastForward('45:00');
    await page.getByRole('button', { name: 'Završi', exact: true }).click();
    await page.getByRole('button', { name: 'Završi i pogledaj bodove' }).click();
    await page.waitForURL('**/kraj/*');
    await doSazetka(page);
    await expect.soft(page.locator('main')).toContainText('Bench press 85 kg × 6');
  });

  await test.step('sigurnosna kopija vraća sve na "novom mobitelu"', async () => {
    await page.goto('/postavke');
    const preuzeto = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Napravi kopiju' }).click();
    const datoteka = info.outputPath('kopija.json');
    await (await preuzeto).saveAs(datoteka);
    await expect(page.getByText(/^Zadnja kopija/)).toBeVisible();
    const treninga = (await tablica(page, 'treninzi')).length;

    await page.getByRole('button', { name: 'Obriši sve podatke' }).click();
    await page.getByRole('button', { name: 'Stvarno obriši sve' }).click();
    await page.getByRole('button', { name: 'Imaš sigurnosnu kopiju? Vrati je' }).waitFor();
    await page.locator('input[type=file]').setInputFiles(datoteka);
    await expect(page.getByText('Današnji trening')).toBeVisible();
    expect((await tablica(page, 'treninzi')).length).toBe(treninga);
  });

  await test.step('tamna tema', async () => {
    await page.goto('/postavke');
    await page.getByRole('button', { name: 'Tamna' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'tamna');
  });

  expect(greske, 'konzola bez grešaka').toEqual([]);
});

test('superserija, gotove serije idu dalje, a zadnja otvara kraj', async ({ page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') greske.push(`console: ${m.text()}`); });
  const kg = page.locator('label.unos:has-text("Kilaža") input');
  const rep = page.locator('label.unos:has-text("Ponavljanja") input');
  const naslov = page.locator('h1').first();
  const serija = async (k: string, r: string) => {
    await upisi(kg, k);
    await upisi(rep, r);
    await page.getByRole('button', { name: /^Završi (drop )?seriju$/ }).click();
  };

  await page.goto('/');
  await page.getByRole('button', { name: 'Kreni' }).click();
  await page.getByRole('button', { name: 'Muško' }).click();
  await page.getByLabel('Godina rođenja').fill('1990');
  await page.getByLabel('Visina (cm)').fill('180');
  await page.getByLabel('Kilaža (kg)').fill('85');
  await page.getByRole('button', { name: 'Dalje' }).click();
  for (const r of ['Mišići', 'Push, Pull, Noge + Gornji i Donji, 5 dana', '30 minuta']) {
    await page.getByRole('radio', { name: r }).click();
    await page.getByRole('button', { name: 'Dalje' }).click();
  }
  await page.getByRole('checkbox', { name: /U teretani/ }).click();
  await page.getByRole('button', { name: 'Dalje' }).click();
  await page.getByRole('radio', { name: 'Dvije godine' }).click();
  await page.getByRole('button', { name: 'Dalje' }).click();
  await page.getByRole('button', { name: 'Složi moj plan' }).click();

  // 30 minutes: three blocks, the third a superset of chest fly and the curl machine. Drop set on the side raise.
  const push = page.locator('section.kartica', { has: page.getByRole('heading', { name: 'Push', exact: true }) });
  await expect(push.getByText('↳ superserija s prethodnom')).toHaveCount(1);
  await push.locator('li .popis-red', { hasText: 'Odručenje na spravi' }).click();
  await page.getByLabel('Drop serija na kraju').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Gotovo' }).click();
  await page.getByRole('button', { name: 'Spremi i kreni' }).click();
  await page.locator('main').getByRole('button', { name: 'Kreni', exact: true }).click();
  await page.waitForURL('**/trening');

  await expect(naslov).toHaveText('Kosi potisak na Smithu');
  for (let i = 0; i < 3; i++) await serija('30', '8');
  await expect(naslov, 'nakon zadnje serije ide sljedeća vježba').toHaveText('Odručenje na spravi');
  await serija('30', '15');
  await serija('30', '15');
  await serija('30', '14');
  await expect(naslov, 'drop serija ostaje na istoj vježbi').toHaveText('Odručenje na spravi');
  await expect.soft(kg, 'drop kreće s 20 % manje').toHaveValue('25');
  await expect.soft(page.getByText(/odmora/)).toHaveCount(1);
  await serija('25', '10');
  await expect(naslov).toHaveText('Letenje na spravi (chest fly)');
  await serija('40', '12');
  await expect(naslov, 'superserija: odmah druga vježba').toHaveText('Pregib na spravi (arm curl, preacher)');
  await serija('20', '12');
  await expect(naslov, 'pa natrag na prvu').toHaveText('Letenje na spravi (chest fly)');
  await serija('40', '12');
  await serija('20', '11');

  // The last set of the last exercise opens the finish, with stretching in it.
  await expect(page.getByRole('dialog', { name: 'Završi trening?' })).toBeVisible();
  await expect(page.getByRole('dialog').getByText('Istezanje 5 min')).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Zatvori' }).click();
  await expect(page.getByText('Sve serije su gotove.')).toBeVisible();
  await page.getByRole('button', { name: 'Dodaj seriju' }).click();
  await serija('20', '10');
  const serije = (await tablica(page, 'serije'));
  expect.soft(serije.filter((s) => s.drop).map((s) => s.kg)).toEqual([25]);
  expect.soft(serije.filter((s) => s.vjezbaId === 'pregib_sprava')).toHaveLength(3);
  expect(greske, 'konzola bez grešaka').toEqual([]);
});
