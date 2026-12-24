import { expect, test, type Page } from '@playwright/test';
import { bezCitata, odradjen, prvaPitanja } from './pomoc';

const pristanak = (page: Page) => page.evaluate(async () => {
  const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
  const p = await new Promise<{ pristanak?: { uvjeti: string; prihvaceno: string; zdravlje?: string } }>((r) => { const o = db.transaction('profil').objectStore('profil').get('ja'); o.onsuccess = () => r(o.result); });
  db.close();
  return p.pristanak ?? null;
});

test.beforeEach(({ page }) => bezCitata(page));

test('the terms: linked before the start, only from 16, and written down when accepted', async ({ page }) => {
  await page.goto('/');
  // A phone in Croatian gets the Croatian text.
  await expect(page.getByRole('link', { name: 'terms' })).toHaveAttribute('href', '/uvjeti.html');
  await expect(page.getByRole('link', { name: 'privacy' })).toHaveAttribute('href', '/privatnost.html');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('70');
  const dalje = page.getByRole('button', { name: 'Next' });
  await page.getByLabel('Year of birth').fill(String(new Date().getFullYear() - 14));
  await expect(page.getByRole('alert')).toHaveText('Musculus is for people aged 16 and over.');
  await expect(dalje).toBeDisabled();
  await page.getByLabel('Year of birth').fill(String(new Date().getFullYear() - 17));
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(dalje).toBeEnabled();
  await page.reload();
  await prvaPitanja(page);
  expect((await pristanak(page))?.uvjeti).toMatch(/^\d{4}-\d\d-\d\d$/);
  await page.goto('/');
  await expect(page.getByText('This week', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Terms and privacy' })).toHaveCount(0);
});

test('someone from before the terms is asked once on Today, and can put it off', async ({ page }) => {
  await prvaPitanja(page);
  await odradjen(page, 2, 60);
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
    const t = db.transaction('profil', 'readwrite');
    const z = t.objectStore('profil').get('ja');
    z.onsuccess = () => { const { pristanak: _, ...p } = z.result; t.objectStore('profil').put(p); };
    await new Promise((r) => { t.oncomplete = r; });
    db.close();
  });
  await page.goto('/');
  const prozor = page.getByRole('dialog', { name: 'Terms and privacy' });
  await expect(prozor).toBeVisible();
  // Nothing about the cloud without an account.
  await expect(prozor.getByRole('checkbox')).toHaveCount(1);
  await prozor.getByRole('button', { name: 'Close' }).click();
  await expect(prozor).toHaveCount(0);
  expect(await pristanak(page)).toBeNull();
  await page.reload();
  await expect(prozor.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await prozor.getByRole('checkbox').check();
  await prozor.getByRole('button', { name: 'Continue' }).click();
  await expect(prozor).toHaveCount(0);
  await expect.poll(() => pristanak(page)).not.toBeNull();
  await page.reload();
  await expect(page.getByText('This week', { exact: true })).toBeVisible();
  await expect(prozor).toHaveCount(0);
});

test('Google is contacted only after agreeing to the backup', async ({ page }) => {
  const google: string[] = [];
  await page.route('https://accounts.google.com/**', (r) => { google.push(r.request().url()); return r.abort(); });
  await prvaPitanja(page);
  await page.goto('/postavke/racun');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  const prozor = page.getByRole('dialog', { name: 'Sign in' });
  await expect(prozor.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
  // The terms were accepted at the start, so only the backup is asked about.
  await expect(prozor.getByRole('checkbox')).toHaveCount(1);
  expect(google).toEqual([]);
  await prozor.getByRole('checkbox', { name: /health data/ }).check();
  await expect.poll(() => google.length).toBeGreaterThan(0);
  await expect.poll(async () => (await pristanak(page))?.zdravlje).toBeTruthy();
});

test('every page of rules opens, links to the others, and fits a phone', async ({ page }) => {
  await prvaPitanja(page);
  await page.goto('/postavke/privatnost');
  await expect(page.getByRole('link', { name: 'Terms of use' })).toHaveAttribute('href', '/uvjeti.html');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const put of ['terms', 'uvjeti', 'privacy', 'privatnost', 'cookies', 'kolacici', 'licences', 'delete-account']) {
    await page.goto(`/${put}.html`);
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), put).toBeLessThanOrEqual(320);
    const mrtve = await page.evaluate(async () => {
      const lose: string[] = [];
      for (const a of document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]')) if (!(await fetch(a.href)).ok) lose.push(a.href);
      return lose;
    });
    expect(mrtve, put).toEqual([]);
  }
});
