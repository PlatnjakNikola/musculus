import { expect } from '@playwright/test';
import { bezCitata, odradjen, prvaPitanja, test } from './pomoc';

/** What makes the app a proper website: titles, an address that isn't there, and the one question about statistics. */

test('every screen has its own title and description, and a wrong address says so', async ({ page }) => {
  await bezCitata(page);
  await page.goto('/');
  // The welcome is what a search or a shared link finds.
  await expect(page).toHaveTitle('Musculus · Workout app with ranks and leagues');
  await prvaPitanja(page);
  const opis = page.locator('meta[name="description"]');
  for (const [put, naslov, dio] of [['/', 'Musculus', 'next workout'], ['/liga', 'League · Musculus', 'Eight leagues'], ['/vjezba/bench', 'Bench Press (Barbell) · Musculus', 'Bench Press (Barbell): how to do it'], ['/postavke/upis', 'Settings · Musculus', 'notifications']]) {
    await page.goto(put);
    await expect(page).toHaveTitle(naslov);
    await expect(opis).toHaveAttribute('content', new RegExp(dio.replace(/[()]/g, '\\$&')));
  }
  await page.getByRole('link', { name: 'Progress' }).click();
  await expect(page).toHaveTitle('Progress · Musculus');

  await page.goto('/nema-ovoga');
  await expect(page.getByRole('heading', { name: 'This page skipped leg day' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found · Musculus');
  // The mouse has more than one joke.
  await page.getByRole('button', { name: /Tap the mouse/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A mouse carried this page off to the gym');
  await page.getByRole('link', { name: 'Back to training' }).click();
  await expect(page.getByText('This week', { exact: true })).toBeVisible();
});

test('a wrong address before the app was ever opened: the same page, then the start', async ({ page }) => {
  // What the server answers a wrong address with is the app itself, kept out of searches.
  const odgovor = await (await page.request.get('/404.html')).text();
  expect(odgovor).toContain('<title>Page not found · Musculus</title>');
  expect(odgovor).toContain('<meta name="robots" content="noindex" />');
  expect(odgovor).toContain('<div id="root">');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/404.html');
  await expect(page.getByRole('heading', { name: 'This page skipped leg day' })).toBeVisible();
  await expect(page).toHaveTitle('Page not found · Musculus');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.getByRole('link', { name: 'Open Musculus' })).toBeInViewport();
  await page.getByRole('link', { name: 'Open Musculus' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeVisible();
});

test('opened screens are counted only after a yes, asked once, never over Today or before the first workout', async ({ page }) => {
  const zahtjevi: string[] = [];
  await page.route('**/_vercel/**', (r) => { zahtjevi.push(r.request().url()); return r.fulfill({ contentType: 'text/javascript', body: '' }); });
  await bezCitata(page);
  await page.addInitScript(() => localStorage.setItem('test-pitaj', '1'));
  await prvaPitanja(page);
  await page.evaluate(() => localStorage.removeItem('musculus-statistika'));
  const pitanje = page.getByRole('region', { name: 'Statistics' });
  await page.goto('/napredak');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(pitanje).toHaveCount(0);
  await odradjen(page, 2, 60);
  await page.goto('/');
  await expect(page.getByText('This week', { exact: true })).toBeVisible();
  await expect(pitanje).toHaveCount(0);
  await page.goto('/profil');
  await expect(pitanje).toBeVisible();
  // It stands on the tabs, not over them.
  const [p, t] = [(await pitanje.boundingBox())!, (await page.locator('.tabbar').boundingBox())!];
  expect(Math.abs(p.y + p.height - t.y)).toBeLessThanOrEqual(2);
  await pitanje.getByRole('button', { name: 'No', exact: true }).click();
  await expect(pitanje).toHaveCount(0);
  await page.goto('/liga');
  await expect(page.getByRole('heading', { name: 'League', exact: true })).toBeVisible();
  await expect(pitanje).toHaveCount(0);
  expect(zahtjevi, 'nothing is asked for before a yes').toEqual([]);

  // Changed later in Settings, both ways.
  await page.goto('/postavke/privatnost');
  // Errors are counted until someone says no, and it stays that way.
  const greske = page.getByRole('switch', { name: /Count errors/ });
  await expect(greske).toBeChecked();
  await greske.click();
  await page.reload();
  await expect(greske).not.toBeChecked();
  const prekidac = page.getByRole('switch', { name: /Count opened screens/ });
  await expect(prekidac).not.toBeChecked();
  await prekidac.click();
  await expect(prekidac).toBeChecked();
  await expect.poll(() => zahtjevi.length).toBeGreaterThan(0);
  const saljeSe = () => page.evaluate(() => {
    const red = (window as unknown as { vaq?: [string, (e: { type: string; url: string }) => unknown][] }).vaq ?? [];
    return red.find(([n]) => n === 'beforeSend')![1]({ type: 'pageview', url: `${location.origin}/vjezba/bench?dio=povijest` });
  });
  expect(await saljeSe()).toEqual({ type: 'pageview', url: `${new URL(page.url()).origin}/vjezba/:id` });
  await prekidac.click();
  expect(await saljeSe()).toBeNull();
});

test('an invitation says what it is in a chat, and opens the same app', async ({ page }) => {
  const html = await (await page.request.get('/pozivnica.html')).text();
  expect(html).toContain('<title>Join my league on Musculus</title>');
  expect(html).toContain('<meta property="og:title" content="Join my league on Musculus"');
  expect(html.match(/Nobody sees your weights/g)).toHaveLength(2);
  // It is no page of its own for a search engine, and doesn't claim to be the first page.
  expect(html).toContain('content="noindex"');
  expect(html).not.toMatch(/rel="canonical"|og:url/);
  // The live server answers the link itself with this file (vercel.json).
  await page.route('**/pridruzi/ABCD2345', (r) => r.fulfill({ contentType: 'text/html', body: html }));
  await page.goto('/pridruzi/ABCD2345');
  await expect(page.getByText("You're invited to a league.", { exact: false })).toBeVisible();
});
