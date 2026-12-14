import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/**
 * The account and the cloud copy, against a stand-in for Google's button and for Supabase that keeps the same
 * rules as the real database (one copy per user, each save names the revision it builds on). Covers signing in
 * with data on the phone, a second phone saving in between, signing in on a new phone, the way around Google's
 * button, signing out and deleting the account.
 */

type Red = Record<string, any>;

const SUPABASE = /VITE_SUPABASE_URL=(\S+)/.exec(readFileSync(new URL('../.env', import.meta.url), 'utf8'))![1];

const tablica = (page: Page, ime: string): Promise<Red[]> =>
  page.evaluate(
    (ime) =>
      new Promise<Red[]>((res) => {
        const r = indexedDB.open('rangiraj');
        r.onsuccess = () => {
          const q = r.result.transaction(ime, 'readonly').objectStore(ime).getAll();
          q.onsuccess = () => { res(q.result); r.result.close(); };
        };
      }),
    ime
  );

/** Google's script, replaced: its button signs in at once, as if an account was picked. */
const LAZNI_GOOGLE = `
  window.google = { accounts: { id: {
    initialize: function (o) { window.__gsi = o; },
    renderButton: function (el) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Google account picker';
      b.onclick = function () { window.__gsi.callback({ credential: 'lazni-google-token' }); };
      el.appendChild(b);
    }
  } } };
`;

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');

interface Oblak {
  red: { podaci: Red; sazetak: Red; revizija: number; spremljeno: string; uredaj: string | null } | null;
  spremanja: number[];
  obrisan: boolean;
  /** Calls to Supabase that the stand-in does not know: there should be none. */
  nepoznato?: string[];
}

/** Supabase for one user, with the database's rules for saving. Shared between phones (contexts) on purpose. */
async function lazniOblak(context: BrowserContext, oblak: Oblak, google: 'radi' | 'ne-ucitava') {
  const korisnik = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'nikola@example.com', user_metadata: { full_name: 'Nikola P' }, app_metadata: { provider: 'google' }, created_at: '2026-12-14T10:00:00Z' };
  const sesija = () => {
    const istek = Math.floor(Date.now() / 1000) + 3600;
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: korisnik.id, exp: istek, role: 'authenticated', email: korisnik.email })}.potpis`, token_type: 'bearer', expires_in: 3600, expires_at: istek, refresh_token: 'osvjezi', user: korisnik };
  };
  // Registered first, so the handlers below win; anything that falls through is a call this test does not expect.
  await context.route(`${SUPABASE}/**`, (r) => {
    (oblak.nepoznato ??= []).push(`${r.request().method()} ${r.request().url()}`);
    return r.abort();
  });
  await context.route('https://accounts.google.com/gsi/client', (r) => (google === 'radi' ? r.fulfill({ contentType: 'text/javascript', body: LAZNI_GOOGLE }) : r.abort()));
  await context.route(`${SUPABASE}/auth/v1/token**`, (r) => r.fulfill({ json: sesija() }));
  await context.route(`${SUPABASE}/auth/v1/user**`, (r) => r.fulfill({ json: korisnik }));
  await context.route(`${SUPABASE}/auth/v1/logout**`, (r) => r.fulfill({ status: 204, body: '' }));
  // Google's page, reached the long way round: it sends the browser straight back with a code.
  await context.route(`${SUPABASE}/auth/v1/authorize**`, (r) => {
    const natrag = new URL(r.request().url()).searchParams.get('redirect_to')!;
    return r.fulfill({ status: 302, headers: { location: `${natrag}?code=lazni-kod` } });
  });
  await context.route(`${SUPABASE}/rest/v1/rpc/spremi_kopiju`, (r) => {
    const t = r.request().postDataJSON() as { p_podaci: Red; p_sazetak: Red; p_osnova: number; p_uredaj: string };
    const sada = oblak.red?.revizija ?? 0;
    if (t.p_osnova !== sada || (t.p_osnova === 0 && oblak.red)) return r.fulfill({ contentType: 'application/json', body: 'null' });
    oblak.red = { podaci: t.p_podaci, sazetak: t.p_sazetak, revizija: sada + 1, spremljeno: new Date().toISOString(), uredaj: t.p_uredaj };
    oblak.spremanja.push(sada + 1);
    return r.fulfill({ contentType: 'application/json', body: String(sada + 1) });
  });
  await context.route(`${SUPABASE}/rest/v1/rpc/obrisi_racun`, (r) => {
    oblak.red = null;
    oblak.obrisan = true;
    return r.fulfill({ status: 204, body: '' });
  });
  await context.route(`${SUPABASE}/rest/v1/kopije**`, (r) => {
    const polja = (new URL(r.request().url()).searchParams.get('select') ?? '').split(',').map((s) => s.trim());
    const red = oblak.red as Red | null;
    return r.fulfill({ json: red ? [Object.fromEntries(polja.map((p) => [p, red[p]]))] : [] });
  });
}

async function prvaPitanja(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Male', exact: true }).click();
  await page.getByLabel('Year of birth').fill('1990');
  await page.getByLabel('Height (cm)').fill('180');
  await page.getByLabel('Bodyweight (kg)').fill('85');
  await page.getByRole('button', { name: 'Next' }).click();
  for (const r of ['Muscle', 'Full body, 3 days', '45 minutes']) {
    await page.getByRole('radio', { name: r }).click();
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await page.getByRole('checkbox', { name: /At the gym/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: 'Two years' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('radio', { name: /^By feel/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Build my plan' }).click();
  await page.getByRole('button', { name: 'Accept plan' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
}

const racun = (page: Page) => page.locator('#racun');

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    const d = new Date();
    localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
});

test('the account: back up, a second phone in between, a new phone, sign out, delete', async ({ browser, context, page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => greske.push(`pageerror: ${e.message}`));
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);

  await test.step('nothing reaches Google until someone asks to sign in', async () => {
    let google = 0;
    page.on('request', (z) => { if (z.url().startsWith('https://accounts.google.com')) google++; });
    await page.goto('/liga');
    await expect(page.getByRole('heading', { name: 'Leagues need a Google account' })).toBeVisible();
    await expect(page.getByText(/Never your weights, bodyweight, age or measurements/)).toBeVisible();
    await page.goto('/postavke');
    await expect(racun(page).getByText(/Optional\. Sign in to keep a copy/)).toBeVisible();
    expect(google).toBe(0);
    await racun(page).getByRole('button', { name: 'Sign in with Google' }).click();
    // The sheet says what signing in does before Google's button.
    const sheet = page.getByRole('dialog', { name: 'Sign in' });
    await expect(sheet.getByText(/Never your weights, bodyweight, age or measurements/)).toBeVisible();
    await sheet.getByRole('button', { name: 'Google account picker' }).click();
    const gotovo = page.getByRole('dialog', { name: 'You\'re signed in' });
    await expect(gotovo.getByText(/Your workouts are backed up/)).toBeVisible();
    await gotovo.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  await test.step('this phone\'s data goes to the empty account', async () => {
    await expect(racun(page).getByText('Nikola P')).toBeVisible();
    await expect(racun(page).getByRole('status').filter({ hasText: /Backed up/ })).toBeVisible();
    expect(oblak.spremanja).toEqual([1]);
    expect(oblak.red?.podaci.podaci.profil[0].id).toBe('ja');
    expect(oblak.red?.uredaj).toMatch(/browser$/);
    await racun(page).getByRole('button', { name: 'Back up now' }).click();
    await expect.poll(() => oblak.spremanja).toEqual([1, 2]);
    await page.goto('/liga');
    await expect(page.getByText('You\'re in')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Leagues need a Google account' })).toHaveCount(0);
    await page.goto('/postavke');
  });

  await test.step('another phone saved in between: nothing is overwritten, the app asks', async () => {
    oblak.red = { ...oblak.red!, revizija: 7, sazetak: { treninga: 42, serija: 900, zadnjiTrening: '2026-12-12T17:00:00Z' }, uredaj: 'Android app' };
    await racun(page).getByRole('button', { name: 'Back up now' }).click();
    await expect(racun(page).getByText('This phone and the cloud copy differ')).toBeVisible();
    await expect(racun(page).getByText('42 workouts')).toBeVisible();
    await expect(racun(page).getByText(/from Android app/)).toBeVisible();
    expect(oblak.spremanja).toEqual([1, 2]);
    await page.goto('/');
    await expect(page.getByText('Your cloud backup needs you')).toBeVisible();
    await page.getByText('Your cloud backup needs you').click();
    await racun(page).getByRole('button', { name: 'Keep this phone\'s' }).click();
    await expect.poll(() => oblak.spremanja).toEqual([1, 2, 8]);
    await expect(racun(page).getByRole('status').filter({ hasText: /Backed up/ })).toBeVisible();
    await page.goto('/');
    await expect(page.getByText('Your cloud backup needs you')).toHaveCount(0);
  });

  await test.step('signing out keeps the workouts on this phone', async () => {
    await page.goto('/postavke');
    await racun(page).getByRole('button', { name: 'Sign out' }).click();
    await expect(racun(page).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    expect(await tablica(page, 'profil')).toHaveLength(1);
    expect(await page.evaluate(() => localStorage.getItem('musculus-oblak'))).toBeNull();
  });

  await test.step('a new phone: signing in on the first screen brings everything back', async () => {
    const drugi = await browser.newContext();
    await drugi.addInitScript(() => {
      const d = new Date();
      localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    });
    await lazniOblak(drugi, oblak, 'radi');
    const novi = await drugi.newPage();
    novi.on('pageerror', (e) => greske.push(`pageerror (new phone): ${e.message}`));
    await novi.goto('/');
    await novi.getByRole('button', { name: 'Already have an account? Sign in' }).click();
    await novi.getByRole('dialog', { name: 'Welcome back' }).getByRole('button', { name: 'Google account picker' }).click();
    // Straight to Today, nothing left in the way.
    await expect(novi.getByRole('heading', { name: /^Hi/ })).toBeVisible();
    await expect(novi.getByRole('dialog')).toHaveCount(0);
    await expect(novi.getByRole('button', { name: 'Start' }).first()).toBeVisible();
    expect((await tablica(novi, 'plan'))[0].splitId).toBe(oblak.red!.podaci.podaci.plan[0].splitId);
    const stanje = JSON.parse((await novi.evaluate(() => localStorage.getItem('musculus-oblak')))!);
    expect([stanje.email, stanje.revizija, stanje.promjena]).toEqual(['nikola@example.com', 8, false]);
    // The restore itself is not sent back.
    await novi.waitForTimeout(2000);
    expect(oblak.spremanja).toEqual([1, 2, 8]);

    await test.step('deleting the account removes the cloud copy; the phone keeps its data', async () => {
      await novi.goto('/postavke');
      await racun(novi).getByRole('button', { name: 'Delete account' }).click();
      await racun(novi).getByRole('button', { name: 'Delete account' }).click();
      await expect(racun(novi).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
      expect([oblak.obrisan, oblak.red]).toEqual([true, null]);
      expect(await tablica(novi, 'profil')).toHaveLength(1);
    });
    await drugi.close();
  });

  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('when Google\'s button does not load, the plain button signs in through Google\'s page', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'ne-ucitava');
  await page.goto('/');
  await page.getByRole('button', { name: 'Already have an account? Sign in' }).click();
  await page.getByRole('dialog', { name: 'Welcome back' }).getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL((u) => !u.search.includes('code='));
  await expect(page.getByText(/Signed in as nikola@example\.com\. You're new here/)).toBeVisible();
  // The first questions answered, the first copy goes up on its own.
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toBeVisible();
  expect(oblak.spremanja).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('"Already have an account?" with nothing saved in it greets a new member and starts the setup', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await page.goto('/');
  await page.getByRole('button', { name: 'Already have an account? Sign in' }).click();
  const sheet = page.getByRole('dialog', { name: 'Welcome back' });
  await sheet.getByRole('button', { name: 'Google account picker' }).click();
  // Not "Welcome back" or "You're signed in": they're new here.
  const novi = page.getByRole('dialog', { name: 'Welcome to Musculus' });
  await expect(novi.getByText(/nothing saved in this Google account yet/)).toBeVisible();
  await expect(page.getByText('Welcome back')).toHaveCount(0);
  await novi.getByRole('button', { name: 'Let\'s start' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toBeVisible();
  expect(oblak.spremanja).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});
