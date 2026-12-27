import { expect, type Page } from '@playwright/test';
import { bezCitata, odradjen, potvrdjuj, prvaPitanja, test } from './pomoc';

/** A photo of a finished workout: offered on the summary, kept only on this phone, gone with its workout. */

/** A picture as a camera makes it, drawn in the page: one colour, wider than it is tall. */
async function fotografija(page: Page, boja: string, sirina = 2400, visina = 1200) {
  const b64 = await page.evaluate(([boja, s, v]) => {
    const c = document.createElement('canvas'); c.width = Number(s); c.height = Number(v);
    const g = c.getContext('2d')!; g.fillStyle = String(boja); g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/png').split(',')[1];
  }, [boja, sirina, visina]);
  return { name: 'IMG_0001.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') };
}
const slika = (page: Page) => page.locator('.slika-treninga img');
/** The size of the shown photo and the colour in its middle. */
const sadrzaj = (page: Page) => slika(page).evaluate(async (i: HTMLImageElement) => {
  await i.decode();
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d')!; g.drawImage(i, 0, 0);
  const d = g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
  return { velicina: [c.width, c.height], crvena: d[0] > 150 && d[2] < 100, plava: d[2] > 150 && d[0] < 100 };
});
const dodaj = async (page: Page, f: Awaited<ReturnType<typeof fotografija>>) => page.locator('main input[type="file"]').first().setInputFiles(f);
const koliko = (page: Page) => page.evaluate(async () => {
  const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('musculus-slike'); o.onsuccess = () => r(o.result); });
  const n = await new Promise<number>((r) => { const o = db.transaction('slike').objectStore('slike').count(); o.onsuccess = () => r(o.result); });
  db.close();
  return n;
});

test.beforeEach(async ({ page }) => {
  await bezCitata(page);
  await potvrdjuj(page);
  await prvaPitanja(page);
  await odradjen(page, 9, 60);
  await odradjen(page, 0, 80);
  await page.evaluate(() => { for (const id of [1, 2]) sessionStorage.setItem(`rang-prikazan-${id}`, '1'); });
});

test('a photo is offered on the summary, carries the record, and is found again in History', async ({ page }) => {
  await page.goto('/kraj/2');
  const okvir = page.getByRole('button', { name: /^Add a photo/ });
  await expect(okvir).toContainText('If you want. It stays on this phone.');
  await expect(okvir).toBeInViewport({ ratio: 1 });
  await dodaj(page, await fotografija(page, '#c43020'));
  await expect(slika(page)).toBeInViewport();
  // Smaller than the camera made it, in the same shape.
  await expect.poll(() => sadrzaj(page).catch(() => null)).toEqual({ velicina: [1600, 800], crvena: true, plava: false });
  await expect(page.locator('.slika-treninga .rekord-heroj')).toContainText('80 kg × 8');
  await expect(okvir).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

  await page.goto('/povijest/2');
  await expect(slika(page)).toHaveAttribute('alt', 'Your photo from Bench day');
  await dodaj(page, await fotografija(page, '#2040d0', 900, 1200));
  await expect.poll(() => sadrzaj(page).catch(() => null)).toEqual({ velicina: [900, 1200], crvena: false, plava: true });
  expect(await koliko(page)).toBe(1);

  await page.getByRole('button', { name: 'Delete', exact: true }).first().click();
  await expect(slika(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add a photo' })).toBeVisible();
  expect(await koliko(page)).toBe(0);
});

test('a file that is no photo says so and keeps nothing', async ({ page }) => {
  await page.goto('/kraj/2');
  await dodaj(page, { name: 'IMG_0002.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') });
  await expect(page.getByRole('alert')).toHaveText("That photo couldn't be kept. Try another one.");
  await expect(page.getByRole('button', { name: /^Add a photo/ })).toBeEnabled();
  expect(await koliko(page)).toBe(0);
});

test('a photo is never in the backup file, stays when that backup is restored, and goes with its workout', async ({ page }, info) => {
  for (const id of [1, 2]) {
    await page.goto(`/povijest/${id}`);
    await dodaj(page, await fotografija(page, id === 1 ? '#c43020' : '#2040d0'));
    await expect(slika(page)).toBeVisible();
  }
  await page.goto('/postavke/kopija');
  const preuzeto = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Create backup' }).click();
  const datoteka = info.outputPath('kopija.json');
  await (await preuzeto).saveAs(datoteka);
  const { readFileSync } = await import('node:fs');
  expect(readFileSync(datoteka, 'utf8')).not.toMatch(/slike|image\/|podaci":\[\d/);
  await page.locator('input[type="file"]').setInputFiles(datoteka);
  await page.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByText('This week', { exact: true })).toBeVisible();
  expect(await koliko(page)).toBe(2);
  await page.goto('/povijest');
  await page.getByRole('link', { name: /Bench day/ }).first().click();
  await expect(slika(page)).toBeVisible();
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await expect(page.getByText('Delete this workout with all its sets, points and the photo?')).toBeVisible();
  await page.locator('.gumb.opasan', { hasText: /^Delete$/ }).click();
  await expect(page).toHaveURL(/\/povijest$/);
  await expect.poll(() => koliko(page)).toBe(1);
});

test('on Android the app asks whether to take a photo or choose one, and saves it to Downloads', async ({ page }, info) => {
  test.skip(info.project.name !== 'android', 'An iPhone asks by itself');
  await page.goto('/kraj/2');
  for (const [gumb, izravno] of [['Take a photo', 'environment'], ['Choose a photo', null]] as const) {
    await page.getByRole('button', { name: /^Add a photo/ }).click();
    const biranje = page.waitForEvent('filechooser');
    await page.getByRole('dialog', { name: 'Add a photo' }).getByRole('button', { name: gumb }).click();
    const polje = (await biranje).element();
    expect(await polje.getAttribute('capture')).toBe(izravno);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await dodaj(page, await fotografija(page, '#c43020'));
  const preuzeto = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save to Downloads' }).click();
  expect((await preuzeto).suggestedFilename()).toMatch(/^musculus-\d{4}-\d\d-\d\d-bench-day\.jpg$/);
});
