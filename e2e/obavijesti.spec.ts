import { expect, test, type Page } from '@playwright/test';
import { prvaPitanja } from './pomoc';

// Notifications: turning them on, leaving the app during a rest, and what the service worker shows for a message. The
// push service itself (Apple, Google) can't be reached from a test, so the subscription is a stand-in.
test.use({ viewport: { width: 384, height: 830 }, serviceWorkers: 'allow' });

const TELEFON = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'p', auth: 'a' } };

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['notifications']);
  await context.addInitScript((telefon) => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    PushManager.prototype.getSubscription = async () => null;
    PushManager.prototype.subscribe = async () => ({ toJSON: () => telefon }) as unknown as PushSubscription;
  }, TELEFON);
});

async function klupa(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Other day' }).click();
  await page.getByRole('button', { name: 'Free workout' }).click();
  await page.getByRole('button', { name: /Start empty/ }).click();
  await page.waitForURL('**/trening');
  await page.getByRole('button', { name: 'Skip warm-up', exact: true }).click();
  await page.getByRole('button', { name: 'Add exercise' }).first().click();
  await page.getByRole('dialog').getByLabel('Search').fill('Bench Press (Barbell)');
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press \(Barbell\)/ }).first().click();
  await page.getByRole('button', { name: 'Okay' }).click();
  const zag = page.getByRole('dialog', { name: /warm-up sets$/i });
  await zag.getByRole('checkbox', { name: "I've read this" }).check();
  await zag.getByRole('button', { name: 'Start the workout' }).click();
  await page.getByRole('button', { name: 'Skip warm-up sets' }).click();
}

test('turned on in Settings, a rest is announced when the app is left, once, and a skipped one is forgotten', async ({ page }) => {
  const zahtjevi: Record<string, unknown>[] = [];
  let razlog: string | null = '400 BadJwtToken';
  await page.route('**/api/odmor', (r) => {
    const t = r.request().postDataJSON();
    zahtjevi.push(t);
    return t.proba ? r.fulfill({ json: { razlog } }) : r.fulfill({ status: 202 });
  });
  await prvaPitanja(page);
  await page.goto('/postavke/obavijesti');
  const kartica = page.locator('#obavijesti');
  // Without an account there is nowhere to keep reminders, and it says so.
  await expect(kartica.getByRole('switch', { name: /Workout reminder/ })).toBeDisabled();
  await kartica.getByRole('switch', { name: /End of a rest/ }).click();
  await expect(kartica.getByRole('switch', { name: /End of a rest/ })).toBeChecked();
  await kartica.getByRole('button', { name: 'Send a test' }).click();
  await expect(kartica.getByText(/couldn't be delivered \(400 BadJwtToken\)/)).toBeVisible();
  razlog = null;
  zahtjevi.length = 0;
  await kartica.getByRole('button', { name: 'Send a test' }).click();
  await expect(kartica.getByText(/^Sent\. If nothing showed up/)).toBeVisible();
  expect(zahtjevi).toEqual([{ pretplata: TELEFON, za: 5, proba: true }]);
  if (process.env.SNIMKE) { await kartica.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SNIMKE}/obavijesti.png` }); }

  await klupa(page);
  await page.getByLabel(/^Weight/).fill('60');
  await page.getByLabel('Reps', { exact: true }).fill('8');
  await page.locator('.napor-kutija .cip').nth(1).click();
  await page.getByRole('button', { name: 'Finish set' }).click();
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeVisible();
  const sakrij = (da: boolean) => page.evaluate((s) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (s ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, da);
  const spremljeno = () => page.evaluate(async () => Number(await (await caches.match('/__odmor', { cacheName: 'musculus-odmor' }))?.text()));
  await sakrij(true); await sakrij(false); await sakrij(true); await sakrij(false);
  await expect.poll(() => zahtjevi.length).toBe(2);
  const z = zahtjevi[1] as { za: number; kraj: number; pretplata: unknown };
  expect(z.pretplata).toEqual(TELEFON);
  expect(z.za).toBeGreaterThan(30);
  expect(Math.abs(z.kraj - Date.now() - z.za * 1000)).toBeLessThan(5000);
  expect(await spremljeno()).toBe(z.kraj);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect.poll(spremljeno).toBe(0);
});

test('the service worker shows a reminder, a finished rest only when the app is away and still means it', async ({ page, baseURL }) => {
  await page.goto('/');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const cdp = await page.context().newCDPSession(page);
  const registracija = new Promise<string>((r) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { const x = e.registrations.find((y) => !y.isDeleted); if (x) r(x.registrationId); }));
  await cdp.send('ServiceWorker.enable');
  const registrationId = await registracija;
  const poruka = (d: object) => cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(baseURL!).origin, registrationId, data: JSON.stringify(d) });
  // Asked for while one is still being drawn, Chrome's list forgets it, so every check first gives it a moment.
  const cekaj = () => page.waitForTimeout(900);
  const prikazane = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, n.tag]));
  const ocisti = () => page.evaluate(async () => { for (const n of await (await navigator.serviceWorker.ready).getNotifications()) n.close(); });

  await poruka({ v: 'trening', naslov: 'Push today', tekst: 'Keep your 3-week streak going.' });
  await cekaj();
  expect(await prikazane()).toEqual([['Push today', 'Keep your 3-week streak going.', 'trening']]);
  await ocisti();
  // Looking at the app: its own timer already said so.
  await poruka({ v: 'odmor', kraj: 5 });
  await cekaj();
  expect(await prikazane()).toEqual([]);

  // Away from the app, with that rest still the current one, and then with another one since.
  await page.evaluate(async () => (await caches.open('musculus-odmor')).put('/__odmor', new Response('5')));
  for (const [kraj, ocekivano] of [[5, [['Rest is over', 'Time for your next set.', 'odmor']]], [4, []]] as const) {
    await page.goto('about:blank');
    await poruka({ v: 'odmor', kraj });
    await cekaj();
    await page.goto('/');
    expect(await prikazane(), `rest ${kraj}`).toEqual(ocekivano);
    await ocisti();
  }
});
