import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Kopija } from '../src/lib/kopija';
import { stisni } from '../src/lib/stisnuto';
import { bezPitanja, drzi, idi, ligaOtvorena, medjuspremnik, odradjen, prijaviSe, prvaPitanja, test } from './pomoc';

/**
 * The account and the cloud copy, against a stand-in for Google's button and for Supabase that keeps the same
 * rules as the real database (one copy per user, each save names the revision it builds on). Covers signing in
 * with data on the phone, two phones training on one account, signing in on a new phone and on someone else's, the way
 * around Google's button, signing out and deleting the account.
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

/** WebKit reports a request, or a screen still loading, cut off by leaving the page as an error of the page. */
const PREKINUTO = /due to access control checks|Importing a module script failed/;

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
  /** The league, as the server would answer; set by tests that look at it. */
  liga?: LaznaLiga;
  /** What the app sent with each league update (rank, DOTS, sex). */
  javno?: (Red | null)[];
  /** The places on the ladder the app sent with each update. */
  stanja?: (Red | null)[];
  /** Duels, news and fist bumps, as the server would answer; without it the server doesn't have friends yet (0007 not run). */
  prijatelji?: Red;
  /** What the app sent there: weeks, fist bumps, the switch, phones. */
  druzenje?: { ime: string; t: Red }[];
}

/** The league's answers, with just enough state to create, join and leave friend leagues. */
interface LaznaLiga {
  ja: Red;
  dots: Red;
  male: Map<string, { id: string; ime: string; kod: string; vlasnik: boolean; clanovi: Red[] }>;
  /** Other people's leagues, reachable by code. */
  tude: Map<string, { id: string; ime: string; kod: string; vlasnik: boolean; clanovi: Red[] }>;
}

function novaLiga(): LaznaLiga {
  return {
    ja: {
      sezona: 1, ime: 'Nikola P.', vidljiv: true, mjesto: 3, od: 5,
      oko: [
        { ime: 'Dora V.', rang: 'Beast III', liga: 7, divizija: 2, xp: 4200, bodovi: 30000, mjesto: 1, ja: false },
        { ime: 'Ana K.', rang: 'Athlete II', liga: 2, divizija: 1, xp: 300, bodovi: 3000, mjesto: 2, ja: false },
        { ime: 'Nikola P.', rang: 'Rookie III', liga: 0, divizija: 0, xp: 0, bodovi: 0, mjesto: 3, ja: true },
        { ime: 'Ivan H.', rang: null, liga: 0, divizija: 0, xp: 0, bodovi: 0, mjesto: 4, ja: false },
        { ime: 'Marko M.', rang: 'Beginner I', liga: 0, divizija: 0, xp: 0, bodovi: 0, mjesto: 5, ja: false }
      ],
      vrh: [
        { ime: 'Dora V.', rang: 'Beast III', liga: 7, divizija: 2, xp: 4200, bodovi: 30000, mjesto: 1, ja: false },
        { ime: 'Ana K.', rang: 'Athlete II', liga: 2, divizija: 1, xp: 300, bodovi: 3000, mjesto: 2, ja: false }
      ],
      legende: [{ ime: 'Dora V.', rang: 'Beast III', liga: 7, divizija: 2, xp: 4200, bodovi: 30000, mjesto: 1, ja: false }]
    },
    dots: { lista: [{ ime: 'Ana K.', rang: 'Athlete II', dots: 402.5, mjesto: 1, ja: false }, { ime: 'Nikola P.', rang: 'Rookie III', dots: 301.2, mjesto: 2, ja: true }], mjesto: 2, od: 2 },
    male: new Map(),
    tude: new Map([['FRND2345', { id: '33333333-3333-4333-8333-333333333333', ime: 'Gym bros', kod: 'FRND2345', vlasnik: false, clanovi: [
      { clan: null, ime: 'Ivan H.', rang: 'Athlete III', liga: 1, divizija: 2, xp: 260, bodovi: 1860, dots: 350, ja: false, vlasnik: true }
    ] }]])
  };
}

/**
 * Supabase for one user, with the database's rules for saving. Shared between phones (contexts) on purpose. Called again on
 * the same phone with another user, whoever signs in next is that one.
 */
async function lazniOblak(context: BrowserContext, oblak: Oblak, google: 'radi' | 'ne-ucitava', tko = { id: '11111111-1111-4111-8111-111111111111', email: 'nikola@example.com', ime: 'Nikola P' }) {
  // Phones that start from an empty context, too.
  await context.addInitScript(bezPitanja);
  const korisnik = { id: tko.id, aud: 'authenticated', role: 'authenticated', email: tko.email, user_metadata: { full_name: tko.ime }, app_metadata: { provider: 'google' }, created_at: '2026-12-14T10:00:00Z' };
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
  const rpc = (ime: string, f: (t: Red, l: LaznaLiga) => unknown) =>
    context.route(`${SUPABASE}/rest/v1/rpc/${ime}`, (r) => {
      const t = (r.request().postDataJSON() ?? {}) as Red;
      oblak.liga ??= novaLiga();
      const odg = f(t, oblak.liga);
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(odg ?? null) });
    });
  await rpc('objavi_rang', (t) => { (oblak.javno ??= []).push(t.p_javno ?? null); (oblak.stanja ??= []).push(t.p_stanje ?? null); });
  await rpc('rang_lige', (_, l) => l.ja);
  await rpc('moje_sezone', () => [{ sezona: 1, mjesto: 4, od: 1037 }]);
  await rpc('postavi_igraca', (t, l) => {
    l.ja = { ...l.ja, ime: t.p_ime.trim(), vidljiv: t.p_vidljiv };
    return l.ja.ime;
  });
  await rpc('dots_ljestvica', (_, l) => l.dots);
  await rpc('moje_male_lige', (_, l) => [...l.male.values()].map((m) => ({ id: m.id, ime: m.ime, vlasnik: m.vlasnik, clanova: m.clanovi.length, mjesto: 1 })));
  await rpc('stvori_malu_ligu', (t, l) => {
    const m = { id: `44444444-4444-4444-8444-00000000000${l.male.size}`, ime: t.p_ime.trim(), kod: 'MINE2345', vlasnik: true, clanovi: [
      { clan: null, ime: l.ja.ime, rang: 'Rookie III', liga: 0, divizija: 0, xp: 0, bodovi: 0, dots: 301.2, ja: true, vlasnik: true }
    ] };
    l.male.set(m.id, m);
    return { id: m.id, kod: m.kod };
  });
  await rpc('mala_liga', (t, l) => l.male.get(t.p_id) ?? null);
  await rpc('pozivnica', (t, l) => {
    const m = l.tude.get(String(t.p_kod).toUpperCase());
    return m ? { id: m.id, ime: m.ime, vlasnik: 'Ivan H.', clanova: m.clanovi.length, clan: l.male.has(m.id), izbacen: false } : null;
  });
  await rpc('pridruzi_se', (t, l) => {
    const m = l.tude.get(String(t.p_kod).toUpperCase())!;
    l.male.set(m.id, { ...m, clanovi: [...m.clanovi, { clan: null, ime: l.ja.ime, rang: 'Rookie III', liga: 0, divizija: 0, xp: 0, bodovi: 0, dots: 301.2, ja: true, vlasnik: false }] });
    return m.id;
  });
  await rpc('napusti_malu_ligu', (t, l) => { l.male.delete(t.p_id); });
  await rpc('obrisi_malu_ligu', (t, l) => { l.male.delete(t.p_id); });
  await rpc('preimenuj_malu_ligu', (t, l) => {
    const m = l.male.get(t.p_id)!;
    m.ime = String(t.p_ime).trim().replace(/\s+/g, ' ');
    return m.ime;
  });
  await rpc('izbaci_iz_male_lige', () => null);
  for (const [ime, f] of Object.entries<(t: Red, p: Red) => unknown>({
    objavi_tjedne: () => null,
    prijatelji: (_, p) => (p.dijeli ? p : { ...p, dvoboji: [], prosli: [], vijesti: [], ceka: false }),
    saka: (t, p) => { const v = p.vijesti.find((x: Red) => x.id === t.p_vijest); v.saka++; v.moja = true; return v.saka; },
    postavi_dijeljenje: (t, p) => { p.dijeli = t.p_da; },
    javi_prijatelje: () => null
  })) {
    await context.route(`${SUPABASE}/rest/v1/rpc/${ime}`, (r) => {
      if (!oblak.prijatelji) return r.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function', details: null, hint: null } });
      const t = (r.request().postDataJSON() ?? {}) as Red;
      (oblak.druzenje ??= []).push({ ime, t });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(f(t, oblak.prijatelji) ?? null) });
    });
  }
  await context.route(`${SUPABASE}/rest/v1/kopije**`, (r) => {
    const polja = (new URL(r.request().url()).searchParams.get('select') ?? '').split(',').map((s) => s.trim());
    const red = oblak.red as Red | null;
    return r.fulfill({ json: red ? [Object.fromEntries(polja.map((p) => [p, red[p]]))] : [] });
  });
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
  page.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror: ${e.message}`); });
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);

  await test.step('nothing reaches Google until someone asks to sign in', async () => {
    let google = 0;
    page.on('request', (z) => { if (z.url().startsWith('https://accounts.google.com')) google++; });
    await ligaOtvorena(page);
    await idi(page, '/liga');
    await expect(page.getByRole('heading', { name: 'See where you stand among everyone' })).toBeVisible();
    await expect(page.getByText(/never your weights, bodyweight, age or measurements/i)).toBeVisible();
    await idi(page, '/postavke/racun');
    await expect(racun(page).getByText(/Optional\. Keeps a copy/)).toBeVisible();
    expect(google).toBe(0);
    await racun(page).getByRole('button', { name: 'Sign in with Google' }).click();
    // The sheet says what signing in does before Google's button.
    const sheet = page.getByRole('dialog', { name: 'Sign in' });
    await expect(sheet.getByText(/Never your weights, bodyweight, age or measurements/)).toBeVisible();
    // It stands over the account's window, and Escape closes only it.
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveCount(0);
    await racun(page).getByRole('button', { name: 'Sign in with Google' }).click();
    await prijaviSe(sheet);
    const gotovo = page.getByRole('dialog', { name: 'You\'re signed in' });
    await expect(gotovo.getByText(/Your workouts are backed up/)).toBeVisible();
    await gotovo.getByRole('button', { name: 'Done' }).click();
    // Back in the account's own window.
    await expect(gotovo).toHaveCount(0);
  });

  await test.step('this phone\'s data goes to the empty account', async () => {
    await expect(racun(page).getByText('Nikola P')).toBeVisible();
    await expect(racun(page).getByRole('status').filter({ hasText: /Backed up/ })).toBeVisible();
    expect(oblak.spremanja).toEqual([1]);
    expect(oblak.red?.podaci.podaci.profil[0].id).toBe('ja');
    expect(oblak.red?.uredaj).toMatch(/browser$/);
    // Nothing new here or there: syncing has nothing to send.
    await racun(page).getByRole('button', { name: 'Sync now' }).click();
    await expect(racun(page).getByRole('status').filter({ hasText: /Backed up/ })).toBeVisible();
    expect(oblak.spremanja).toEqual([1]);
    await idi(page, '/postavke/izgled');
    await page.getByRole('switch', { name: /Hide bodyweight/ }).click();
    await expect(page.getByRole('switch', { name: /Hide bodyweight/ })).toBeChecked();
    await idi(page, '/postavke/racun');
    await expect.poll(() => oblak.spremanja).toEqual([1, 2]);
    // The league got this phone's rank and DOTS, never weights or bodyweight.
    await expect.poll(() => (oblak.javno ?? []).length).toBeGreaterThan(0);
    expect(Object.keys(oblak.javno!.find((j) => j) ?? {}).sort()).toEqual(['dots', 'rang']);
    await idi(page, '/postavke/racun');
  });

  await test.step('another phone saved in between: both changes stay, without a question', async () => {
    const drugi = JSON.parse(JSON.stringify(oblak.red!.podaci)) as Red;
    drugi.podaci.profil[0] = { ...drugi.podaci.profil[0], ime: 'From Android', izmjene: { ...drugi.podaci.profil[0].izmjene, ime: Date.now() } };
    oblak.red = { ...oblak.red!, podaci: drugi, revizija: 7, uredaj: 'Android app' };
    await idi(page, '/postavke/izgled');
    await page.getByRole('switch', { name: /Quote of the day/ }).click();
    await expect(page.getByRole('switch', { name: /Quote of the day/ })).not.toBeChecked();
    await idi(page, '/postavke/racun');
    await expect.poll(() => oblak.spremanja).toEqual([1, 2, 8]);
    await expect(racun(page).getByRole('status').filter({ hasText: /Backed up/ })).toBeVisible();
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('musculus-oblak')!).promjena)).toBe(false);
    expect(oblak.spremanja).toEqual([1, 2, 8]);
    const p = oblak.red!.podaci.podaci.profil[0];
    expect([p.ime, p.sakrijKilazu, p.citatDana]).toEqual(['From Android', true, false]);
    expect((await tablica(page, 'profil'))[0].ime).toBe('From Android');
    // Both sides from before are kept for a while.
    await expect(racun(page).getByText(/Something missing\?/)).toBeVisible();
    await racun(page).getByText(/Something missing\?/).click();
    const [datoteka] = await Promise.all([page.waitForEvent('download'), racun(page).getByRole('button', { name: 'Account', exact: true }).click()]);
    expect(datoteka.suggestedFilename()).toMatch(/^musculus-account-\d{4}-\d\d-\d\d\.json$/);
  });

  await test.step('signing out keeps the workouts on this phone', async () => {
    await idi(page, '/postavke/racun');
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
    novi.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror (new phone): ${e.message}`); });
    await idi(novi, '/');
    await novi.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
    await prijaviSe(novi.getByRole('dialog', { name: 'Sign in with Google' }));
    // Straight to Today, nothing left in the way.
    await expect(novi.getByRole('heading', { level: 1, name: /^(Hi|Today)/ })).toBeVisible();
    await expect(novi.getByRole('dialog')).toHaveCount(0);
    await expect(novi.getByRole('button', { name: 'Start' }).first()).toBeVisible();
    expect((await tablica(novi, 'plan'))[0].splitId).toBe(oblak.red!.podaci.podaci.plan[0].splitId);
    const stanje = JSON.parse((await novi.evaluate(() => localStorage.getItem('musculus-oblak')))!);
    expect([stanje.email, stanje.revizija, stanje.promjena]).toEqual(['nikola@example.com', 8, false]);
    // The restore itself is not sent back.
    await novi.waitForTimeout(2000);
    expect(oblak.spremanja).toEqual([1, 2, 8]);

    await test.step('deleting the account removes the cloud copy; the phone keeps its data', async () => {
      await idi(novi, '/postavke/racun');
      await racun(novi).getByRole('button', { name: 'Delete account' }).click();
      await expect(racun(novi).getByText('Friend leagues you run are deleted too, for everyone in them.')).toBeVisible();
      const gumb = racun(novi).getByRole('button', { name: 'Hold to delete account' });
      // A tap does nothing, and a server that fails says so right there, with the button ready for another try.
      await gumb.click();
      await novi.waitForTimeout(1200);
      expect(oblak.obrisan).toBe(false);
      let radi = false;
      await drugi.route(`${SUPABASE}/rest/v1/rpc/obrisi_racun`, (r) => (radi ? r.fallback() : r.fulfill({ status: 500, json: { code: 'XX000', message: 'Something broke' } })));
      await drzi(gumb);
      await expect(racun(novi).getByRole('alert')).toHaveText('Something broke');
      if (process.env.SNIMKE) await novi.screenshot({ path: `${process.env.SNIMKE}/racun-brisanje.png` });
      radi = true;
      await drzi(gumb);
      await expect(racun(novi).getByText('Your account and the copy in the cloud are deleted.')).toBeVisible();
      await expect(racun(novi).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
      expect([oblak.obrisan, oblak.red]).toEqual([true, null]);
      expect(await tablica(novi, 'profil')).toHaveLength(1);
    });
    await drugi.close();
  });

  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

const danas = () => {
  const d = new Date();
  localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
};

/** Another phone, with its own storage, on the same cloud. */
async function mobitel(browser: Browser, oblak: Oblak, greske: string[]): Promise<Page> {
  const c = await browser.newContext();
  await c.addInitScript(danas);
  await lazniOblak(c, oblak, 'radi');
  const p = await c.newPage();
  p.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror: ${e.message}`); });
  return p;
}

/** Writes down a bench workout of some days ago with this weight, in the app. */
async function prosli(page: Page, danaPrije: number, kg: string) {
  await page.goto('/povijest/novi');
  const d = new Date(Date.now() - danaPrije * 864e5);
  await page.getByLabel('When').fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  await page.getByRole('button', { name: '45 min' }).click();
  await page.locator('.cipovi .cip').filter({ hasText: /Full body/ }).first().click();
  const polja = page.locator('main section[aria-label]', { has: page.getByRole('textbox', { name: /weight/ }) }).first().getByRole('textbox');
  await polja.nth(0).fill(kg);
  await polja.nth(1).fill('8');
  await page.getByRole('button', { name: /^Save workout · 1 set$/ }).click();
  await page.waitForURL(/povijest\/\d+$/);
}

const prijavi = async (page: Page) => {
  await page.goto('/postavke/racun');
  await racun(page).getByRole('button', { name: 'Sign in with Google' }).click();
  await prijaviSe(page.getByRole('dialog'));
};
/** What this phone has: the weight of each workout, oldest first, and the points. */
const stanje = async (page: Page) => {
  const [t, s, xp] = await Promise.all([tablica(page, 'treninzi'), tablica(page, 'serije'), tablica(page, 'xp')]);
  return {
    kg: t.sort((a, b) => a.datum.localeCompare(b.datum)).map((x) => s.filter((y) => y.treningId === x.id).map((y) => y.kg).join('+')),
    xp: xp.reduce((a, x) => a + x.xp, 0)
  };
};

test('a packed cloud copy is read like any other, on a new phone and on one that already has it', async ({ browser, context, page }) => {
  const greske: string[] = [];
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 6, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.serije.length).toBe(1);
  // As the other phone would send it once it packs: the same sets, a tenth of the size.
  oblak.red = { ...oblak.red!, podaci: await stisni(oblak.red!.podaci as Kopija), revizija: oblak.red!.revizija + 1 };
  expect(typeof oblak.red.podaci.podaci.serije).toBe('string');

  const novi = await mobitel(browser, oblak, greske);
  await novi.goto('/');
  await novi.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
  await prijaviSe(novi.getByRole('dialog'));
  await expect(novi.getByRole('heading', { level: 1, name: /^(Hi|Today)/ })).toBeVisible();
  expect((await stanje(novi)).kg).toEqual(['40']);
  await novi.context().close();

  await page.reload();
  await page.goto('/povijest');
  await expect(page.getByRole('link', { name: /40 kg/ }).first()).toBeVisible();
  await prosli(page, 2, '42');
  await page.goto('/postavke/racun');
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length, { timeout: 60_000 }).toBe(2);
  expect((await stanje(page)).kg).toEqual(['40', '42']);
  expect(greske).toEqual([]);
});

test('two phones on one account: workouts from both, each once, and deleted stays deleted', async ({ browser, context, page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror: ${e.message}`); });
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 6, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);

  const drugi = await mobitel(browser, oblak, greske);
  await drugi.goto('/');
  await drugi.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
  await prijaviSe(drugi.getByRole('dialog'));
  await expect(drugi.getByRole('heading', { level: 1, name: /^(Hi|Today)/ })).toBeVisible();
  expect((await stanje(drugi)).kg).toEqual(['40']);

  await test.step('each trains without the other knowing, then both have everything', async () => {
    // The second phone is offline, so it can't hear about the first one's workout.
    await idi(drugi, '/povijest/novi');
    await expect(drugi.getByLabel('When')).toBeVisible();
    await drugi.context().setOffline(true);
    const d = new Date(Date.now() - 3 * 864e5);
    await drugi.getByLabel('When').fill(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    await drugi.locator('.cipovi .cip').filter({ hasText: /Full body/ }).first().click();
    const polja = drugi.locator('main section[aria-label]', { has: drugi.getByRole('textbox', { name: /weight/ }) }).first().getByRole('textbox');
    await polja.nth(0).fill('44');
    await polja.nth(1).fill('8');
    await drugi.getByRole('button', { name: /^Save workout · 1 set$/ }).click();
    await drugi.waitForURL(/povijest\/\d+$/);

    await prosli(page, 2, '42');
    await page.goto('/');
    await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(2);
    // Back online: it takes in the first phone's workout and sends its own, on its own.
    await drugi.context().setOffline(false);
    await expect.poll(async () => (await stanje(drugi)).kg).toEqual(['40', '44', '42']);
    await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(3);
    // The first one gets it the next time it's opened.
    await page.goto('/povijest');
    await expect.poll(async () => (await stanje(page)).kg).toEqual(['40', '44', '42']);
    expect((await stanje(page)).xp).toBe((await stanje(drugi)).xp);
    // The big number counts the month on screen, and a week back can be the month before.
    const danas = new Date();
    const uMjesecu = [6, 3, 2].filter((n) => new Date(danas.getTime() - n * 864e5).getMonth() === danas.getMonth()).length;
    await expect(page.locator('.pov-heroj')).toContainText(new RegExp(`^${uMjesecu}workouts? in `));
  });

  await test.step('a workout deleted on one phone goes away on the other, and is not brought back', async () => {
    const id = (await tablica(page, 'treninzi')).find((t) => t.uid === oblak.red!.podaci.podaci.treninzi[0].uid)!.id;
    await page.goto(`/povijest/${id}`);
    await page.getByRole('button', { name: 'Delete workout' }).click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect.poll(async () => (await stanje(page)).kg.length).toBe(2);
    await page.goto('/');
    await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(2);
    await drugi.goto('/');
    await expect.poll(async () => (await stanje(drugi)).kg.length).toBe(2);
    expect((await stanje(drugi)).kg).toEqual((await stanje(page)).kg);
    // Once the second one has sent what it joined, nothing is left to say to each other: opening either one again sends nothing.
    await drugi.waitForTimeout(3000);
    const koliko = oblak.spremanja.length;
    await page.goto('/');
    await drugi.goto('/');
    await drugi.waitForTimeout(3000);
    expect(oblak.spremanja.length).toBe(koliko);
  });

  await test.step('signing out, training and signing in again joins without a question', async () => {
    await drugi.goto('/postavke/racun');
    await racun(drugi).getByRole('button', { name: 'Sign out' }).click();
    await expect(racun(drugi).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await prosli(drugi, 1, '46');
    await prosli(page, 5, '41');
    await page.goto('/');
    await expect.poll(() => oblak.red?.podaci.podaci.serije.map((s: Red) => s.kg)).toContain(41);
    await prijavi(drugi);
    await expect(drugi.getByRole('dialog').getByText(/now have the same workouts/)).toBeVisible();
    expect((await stanje(drugi)).kg).toEqual(expect.arrayContaining(['41', '46']));
    await expect.poll(() => oblak.red?.podaci.podaci.serije.map((s: Red) => s.kg)).toContain(46);
  });
  await drugi.context().close();
  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('signing in on a phone that already has workouts asks whose they are', async ({ browser, context, page }) => {
  const greske: string[] = [];
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 4, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);

  for (const [izbor, kg] of [['Use only my account\'s', ['40']], ['Put them together', ['40', '45']]] as const) {
    await test.step(izbor, async () => {
      const tudi = await mobitel(browser, oblak, greske);
      await prvaPitanja(tudi);
      await prosli(tudi, 2, '45');
      await prijavi(tudi);
      const prozor = tudi.getByRole('dialog', { name: 'Workouts on both sides' });
      await expect(prozor.getByText('1 workout')).toHaveCount(2);
      if (process.env.SNIMKE) await tudi.screenshot({ path: `${process.env.SNIMKE}/spajanje-prozor.png` });
      // Until it's answered nothing goes either way, even if the app is closed in between.
      expect(oblak.red!.podaci.podaci.treninzi).toHaveLength(1);
      await tudi.goto('/');
      await tudi.waitForTimeout(1500);
      expect(oblak.red!.podaci.podaci.treninzi).toHaveLength(1);
      expect((await stanje(tudi)).kg).toEqual(['45']);
      await tudi.getByText('Your account has a question').click();
      await expect(racun(tudi).getByRole('button', { name: izbor })).toBeVisible();
      if (process.env.SNIMKE) await tudi.screenshot({ path: `${process.env.SNIMKE}/spajanje-pitanje.png` });
      await racun(tudi).getByRole('button', { name: izbor }).click();
      await expect(racun(tudi).getByRole('button', { name: 'Sync now' })).toBeVisible();
      expect((await stanje(tudi)).kg).toEqual([...kg]);
      await expect.poll(() => oblak.red!.podaci.podaci.treninzi.length).toBe(kg.length);
      await expect(racun(tudi).getByText(/Something missing\?/)).toBeVisible();
      if (process.env.SNIMKE) await tudi.screenshot({ path: `${process.env.SNIMKE}/spajanje-racun.png`, fullPage: true });
      await tudi.context().close();
    });
  }

  await test.step('an account with nothing in it yet asks too, and starting empty keeps the other person\'s workouts out of it', async () => {
    const marko: Oblak = { red: null, spremanja: [], obrisan: false };
    await page.goto('/postavke/racun');
    await racun(page).getByRole('button', { name: 'Sign out' }).click();
    await expect(racun(page).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await lazniOblak(context, marko, 'radi', { id: '22222222-2222-4222-8222-222222222222', email: 'marko@example.com', ime: 'Marko M' });
    await prijavi(page);
    const prozor = page.getByRole('dialog', { name: 'Workouts on both sides' });
    await expect(prozor.getByText('The workouts on this phone are from another account, and yours is still empty. Are they yours?')).toBeVisible();
    await expect(prozor.getByText('2 workouts')).toHaveCount(1);
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/prazan-racun.png` });
    // Closed without an answer: still nothing goes out, and the question waits in Settings.
    await page.goto('/');
    await page.waitForTimeout(1500);
    await page.getByText('Your account has a question').click();
    await expect(racun(page).getByRole('button', { name: 'They\'re mine, add them' })).toBeVisible();
    expect([marko.red, marko.stanja ?? []]).toEqual([null, []]);
    await racun(page).getByRole('button', { name: 'Start empty' }).click();
    await expect(page.getByText('Signed in as marko@example.com. You\'re new here')).toBeVisible();
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/prazan-pocetak.png` });
    await prvaPitanja(page);
    await page.goto('/postavke/racun');
    await expect.poll(() => marko.red?.podaci.podaci.profil.length).toBe(1);
    expect([marko.red!.podaci.podaci.treninzi, (await stanje(page)).kg]).toEqual([[], []]);
    await expect(racun(page).getByText(/Something missing\?/)).toBeVisible();
  });

  await test.step('deleting everything with changes the account doesn\'t have yet says so first, and leaves only the theme', async () => {
    // Everything the app loads by itself has to be here before the connection goes: there is no service worker in tests.
    await page.goto('/postavke', { waitUntil: 'networkidle' });
    await context.setOffline(true);
    await page.getByRole('link', { name: /Look and sound/ }).click();
    await page.getByRole('switch', { name: /Hide bodyweight/ }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await page.getByRole('button', { name: 'Delete all data' }).click();
    await drzi(page.getByRole('button', { name: 'Hold to delete all data' }));
    await expect(page.getByRole('alert')).toContainText('Your latest changes aren\'t in your account yet.');
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/brisanje.png` });
    expect(await tablica(page, 'profil')).toHaveLength(1);
    await context.setOffline(false);
    await drzi(page.getByRole('button', { name: 'Hold to delete them too' }));
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
    // Whatever a first opening writes by itself is fine; nothing of the person is there.
    // The page starts over after deleting, so it may still be on its way out when this first asks.
    await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => !['tema-tamna', 'citat-dana', 'musculus-statistika', 'musculus-pocetni-zaslon'].includes(k))).catch(() => ['still loading'])).toEqual([]);
  });
  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('deleting everything finishes although the server never answers and the app is open in another tab too', async ({ context, page }) => {
  test.setTimeout(120_000);
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 4, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);
  // From here on every request is taken and left open, the way a phone loses them.
  await context.route(`${SUPABASE}/rest/v1/rpc/spremi_kopiju`, () => undefined);
  await context.route(`${SUPABASE}/auth/v1/logout**`, () => undefined);
  await page.goto('/postavke/izgled');
  await page.getByRole('switch', { name: /Hide bodyweight/ }).click();
  // A tab asleep in the background: it holds the database and doesn't let go of it.
  const drugi = await context.newPage();
  await drugi.route('**/prazno', (r) => r.fulfill({ contentType: 'text/html', body: 'asleep' }));
  await drugi.goto('/prazno');
  await drugi.evaluate(() => new Promise<void>((da) => { const r = indexedDB.open('rangiraj'); r.onsuccess = () => { (window as unknown as { baza: IDBDatabase }).baza = r.result; da(); }; }));
  await page.bringToFront();
  await page.goto('/postavke/brisanje');
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Account' })).toBeVisible();
  if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/brisanje-svega.png` });
  await drzi(page.getByRole('button', { name: 'Hold to delete all data' }));
  await expect(page.getByRole('button', { name: 'Deleting…' })).toBeDisabled();
  await expect(page.getByRole('alert')).toContainText('Your latest changes aren\'t in your account yet.', { timeout: 15_000 });
  expect(await tablica(page, 'treninzi')).toHaveLength(1);
  await drzi(page.getByRole('button', { name: 'Hold to delete them too' }));
  await expect(page.getByRole('button', { name: 'Start' })).toBeVisible({ timeout: 25_000 });
  // The app starts over right after, so the page may still be on its way out.
  for (const t of ['profil', 'plan', 'treninzi', 'serije', 'xp', 'znacke']) await expect.poll(() => tablica(page, t).catch(() => 'still loading'), t).toEqual([]);
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((k) => /oblak|auth-token/.test(k))).catch(() => 'still loading')).toEqual([]);
  // The copy in the account is still there.
  expect(oblak.red!.podaci.podaci.treninzi).toHaveLength(1);
  // The questions can be answered again, and training starts from nothing.
  await prvaPitanja(page);
  expect(await tablica(page, 'profil')).toHaveLength(1);
});

test('an account opened without a connection picks up where it was, and nothing goes to the league under a wrong name', async ({ browser, context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 4, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);

  await test.step('opened with no signal and an expired sign-in: still signed in, and it saves again once online', async () => {
    let mreza = false;
    await context.route(`${SUPABASE}/auth/v1/token**`, (r) => (mreza ? r.fallback() : r.abort()));
    await page.evaluate(() => {
      const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token'))!;
      localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), expires_at: Math.floor(Date.now() / 1000) - 600 }));
    });
    await page.clock.install();
    await page.goto('/');
    // The sign-in code tries for half a minute before it says there is no sign-in.
    for (let i = 0; i < 12; i++) await page.clock.runFor(5000);
    await expect(page.getByText('Backups have stopped')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('musculus-oblak')!).prekinuto)).toBe(false);
    // A phone the older version already told "signed out" heals the same way.
    await page.evaluate(() => localStorage.setItem('musculus-oblak', JSON.stringify({ ...JSON.parse(localStorage.getItem('musculus-oblak')!), prekinuto: true })));
    mreza = true;
    const spremljeno = oblak.spremanja.length;
    await page.goto('/postavke/racun');
    for (let i = 0; i < 4; i++) await page.clock.runFor(2000);
    await expect.poll(() => oblak.spremanja.length).toBeGreaterThan(spremljeno);
    await expect(racun(page).getByRole('button', { name: 'Sign in again' })).toHaveCount(0);
  });

  await test.step('signing in from the League on a phone with someone else\'s workouts: nothing of theirs gets out before the answer', async () => {
    const tudi = await mobitel(browser, oblak, []);
    await prvaPitanja(tudi);
    await prosli(tudi, 2, '45');
    const prije = (oblak.stanja ?? []).length;
    await ligaOtvorena(tudi);
    await tudi.goto('/liga');
    await tudi.getByRole('button', { name: 'Sign in with Google' }).click();
    await prijaviSe(tudi.getByRole('dialog'));
    await expect(tudi.getByRole('dialog', { name: 'Workouts on both sides' })).toBeVisible();
    await tudi.goto('/liga');
    await expect(tudi.locator('.liga-hero')).toBeVisible();
    await tudi.waitForTimeout(1500);
    expect((oblak.stanja ?? []).length).toBe(prije);
    await tudi.context().close();
  });
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('when Google\'s button does not load, the plain button signs in through Google\'s page', async ({ context, page }) => {
  test.skip(test.info().project.name === 'iphone', 'Playwright can\'t answer with a redirect in WebKit');
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'ne-ucitava');
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
  const prozor = page.getByRole('dialog', { name: 'Sign in with Google' });
  for (const k of [/16 or older/, /health data/]) await prozor.getByRole('checkbox', { name: k }).check();
  await prozor.getByRole('button', { name: 'Continue with Google' }).click();
  await page.waitForURL((u) => !u.search.includes('code='));
  await expect(page.getByText(/Signed in as nikola@example\.com\. You're new here/)).toBeVisible();
  // The first questions answered, the first copy goes up on its own.
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toBeVisible();
  expect(oblak.spremanja).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('"Sign in or sign up" with an account that has nothing saved greets a new member and starts the setup', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
  const sheet = page.getByRole('dialog', { name: 'Sign in with Google' });
  await prijaviSe(sheet);
  // Not "Welcome back" or "You're signed in": they're new here.
  const novi = page.getByRole('dialog', { name: 'Welcome to Musculus' });
  await expect(novi.getByText(/Nothing is saved in this Google account yet/)).toBeVisible();
  await expect(page.getByText('Welcome back')).toHaveCount(0);
  await novi.getByRole('button', { name: 'Let\'s start' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Male', exact: true })).toBeVisible();
  expect(oblak.spremanja).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('the league: your group, your name, friend leagues by link, the DOTS ladder', async ({ browser, context, page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror: ${e.message}`); });
  await medjuspremnik(page);
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await ligaOtvorena(page);
  await page.goto('/liga');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await prijaviSe(page.getByRole('dialog'));
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

  await test.step('global: your place on the ladder, the season standings and the Legends', async () => {
    // Your league comes from this phone: a new account starts in Mouse, first light.
    await expect(page.locator('.liga-hero')).toContainText('League 1 of 8');
    await expect(page.locator('.liga-hero')).toContainText('Mouse');
    await expect(page.locator('.liga-dolje')).toContainText(/\d+ \/ 300 XP/);
    await expect(page.locator('.liga-dolje')).toContainText(/Season 1 · \d+ days left/);
    // The phone sends its place with the backup, as counts only.
    await expect.poll(() => (oblak.stanja ?? []).at(-1)).toMatchObject({ sezona: 1, liga: 0, divizija: 0, boss: null });
    // The standings from the server: where you are, the top, the people around you, the Legends.
    const sezona = page.locator('section', { has: page.getByRole('heading', { name: 'This season' }) });
    await expect(sezona).toContainText('3rd of 5');
    // The top three stand on the podium (you're third here), the rest follow in rows with their league.
    const podij = sezona.getByRole('list', { name: 'Top three' });
    await expect(podij.locator('[aria-current="true"]')).toContainText('Nikola P.');
    await expect(podij).toContainText('Wolf 2 of 3');
    await expect(sezona.locator('li.poredak-red', { hasText: 'Ivan H.' })).toContainText('Mouse 1 of 3');
    if (process.env.SNIMKE) await sezona.screenshot({ path: `${process.env.SNIMKE}/poredak.png` });
    await page.getByRole('button', { name: /^Legends/ }).click();
    const legende = page.getByRole('dialog', { name: 'Legends' });
    await expect(legende).toContainText('Dora V.');
    await expect(legende).toContainText('4,200 XP');
    await legende.getByRole('button', { name: 'Close' }).click();
    await expect(legende).toHaveCount(0);
    // A bad name or a made-up score: who and what, then an email with all of it in. You aren't among them.
    await page.getByRole('button', { name: 'Report a name or a score' }).click();
    const prijava = page.getByRole('dialog', { name: 'Report' });
    await expect(prijava.getByRole('group', { name: 'Who is it about?' }).getByRole('button')).toHaveText(['Dora V.', 'Ana K.', 'Ivan H.', 'Marko M.']);
    await expect(prijava.getByRole('button', { name: 'Pick who it is' })).toBeDisabled();
    await prijava.getByRole('button', { name: 'Dora V.' }).click();
    await expect(prijava.getByRole('button', { name: 'Pick what\'s wrong' })).toBeDisabled();
    await prijava.getByRole('button', { name: 'Impossible score' }).click();
    if (process.env.SNIMKE) for (const colorScheme of ['dark', 'light'] as const) { await page.emulateMedia({ colorScheme }); await page.screenshot({ path: `${process.env.SNIMKE}/prijava-${colorScheme}.png` }); }
    const mail = new URL((await prijava.getByRole('link', { name: 'Write the email' }).getAttribute('href'))!);
    expect(mail.protocol).toBe('mailto:');
    expect(mail.searchParams.get('body')).toContain('Who: Dora V., place 1, Dragon, 4200 XP');
    expect(mail.searchParams.get('body')).toContain('What\'s wrong: Impossible score');
    await prijava.getByRole('button', { name: 'Close' }).click();
    await expect(prijava).toHaveCount(0);
    // Tapping the crest opens your league's details: the way through it, the season so far, misses and the reset.
    if (process.env.SNIMKE) {
      await page.emulateMedia({ colorScheme: 'dark' });
      await sezona.screenshot({ path: `${process.env.SNIMKE}/poredak-tamno.png` });
      await page.locator('.liga-hero').scrollIntoViewIfNeeded();
    }
    // Slowed down twenty times when filming, so each step of the reveal can be looked at.
    const cdp = process.env.SNIMKE ? await page.context().newCDPSession(page) : null;
    if (cdp) { await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.05 }); }
    await page.getByRole('button', { name: 'Mouse, division 1 of 3: league details' }).click();
    if (cdp) {
      let bilo = 0;
      for (const [n, t] of [[1, 0.12], [2, 0.5], [3, 0.95], [4, 1.18], [5, 1.5], [6, 1.65], [7, 1.8], [8, 2.3]] as const) {
        await page.waitForTimeout((t - bilo) * 20000);
        bilo = t;
        await page.screenshot({ path: `${process.env.SNIMKE}/ot-${n}.png`, animations: 'allow' });
      }
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
    }
    const detalji = page.getByRole('dialog', { name: 'Mouse, division 1 of 3' });
    await expect(detalji).toContainText('League 1 of 8 · division 1 of 3 · 3rd of 5');
    await expect(detalji).toContainText(/\d+ XP to Mouse 2 of 3/);
    for (const t of ['XP this season', 'Workouts', 'Best this season', 'Missed workouts', 'Season end']) await expect(detalji).toContainText(t);
    await expect(detalji).toContainText('season 2 would start you in Mouse');
    if (process.env.SNIMKE) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.SNIMKE}/rang-detalji.png` }); await page.emulateMedia({ colorScheme: 'light' }); }
    await detalji.getByRole('button', { name: 'Close' }).last().click();
    await expect(detalji).toHaveCount(0);
    // The weekly race is gone: no groups, no zones.
    await expect(page.getByText("This week's group")).toHaveCount(0);
    // The rules sit in their own window, one tap away.
    await page.getByRole('button', { name: /^Leagues and rules/ }).click();
    const pravila = page.getByRole('dialog', { name: 'How leagues work' });
    await expect(pravila).toContainText('1 PR within 4 workouts, 2 within 6 or 3 within 8');
    await expect(pravila).toContainText('While the boss waits, only PRs count.');
    await expect(pravila).toContainText('1 January and 1 July');
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-pravila.png` });
    await pravila.getByRole('button', { name: 'Got it' }).click();
    await expect(pravila).toHaveCount(0);
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-global.png`, fullPage: true });
  });

  await test.step('your name and hiding', async () => {
    await page.getByRole('button', { name: /Shown as Nikola P\./ }).click();
    const sheet = page.getByRole('dialog', { name: 'How others see you' });
    await sheet.getByLabel('Name').fill('Niko');
    await sheet.getByRole('checkbox').uncheck();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: /Shown as Niko,/ })).toBeVisible();
    await expect(page.getByText(/hidden from the standings/)).toBeVisible();
    await page.getByRole('button', { name: 'Show me again' }).click();
    await page.getByRole('dialog').getByRole('checkbox').check();
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(/hidden from the standings/)).toHaveCount(0);
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-ime.png` });
    // Settings has a way in too (an old link with # still lands there): it opens the same sheet on the League screen.
    await page.goto('/postavke#racun');
    await page.getByRole('link', { name: 'Your name in leagues' }).click();
    await expect(page.getByRole('dialog', { name: 'How others see you' }).getByLabel('Name')).toHaveValue('Niko');
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page).toHaveURL(/\/liga$/);
  });

  await test.step('friends: create a league and share its link', async () => {
    await page.getByRole('tab', { name: 'Friends' }).click();
    await expect(page.getByText('Train with your friends')).toBeVisible();
    await page.getByRole('button', { name: 'Create a league' }).click();
    await page.getByRole('dialog').getByLabel('Name').fill('Gym crew');
    await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('heading', { name: 'Gym crew' })).toBeVisible();
    await expect(page.getByText('Now invite your friends')).toBeVisible();
    await expect(page.getByText(/\/pridruzi\/MINE2345$/)).toBeVisible();
    await page.getByRole('button', { name: 'Share invite link' }).click();
    await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/pridruzi\/MINE2345$/);
    await page.getByRole('tab', { name: 'Strength' }).click();
    await expect(page.locator('li[aria-current="true"]')).toContainText('301');
    // Back on Friends: the league as a small card with its table and invite; the global group never lists it. On a phone that
    // hasn't seen the league yet, and without a workout: whoever is in a friend's league gets in all the same.
    await page.evaluate(() => localStorage.removeItem('rang-vidjen'));
    await page.goto('/liga');
    await page.getByRole('tab', { name: 'Friends' }).click();
    const kartica = page.getByRole('link', { name: 'Gym crew: open the league' });
    await expect(kartica).toContainText('Just you so far');
    await expect(kartica).toContainText('Niko');
    await expect(page.getByRole('button', { name: 'Invite' })).toBeVisible();
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-prijatelji.png` });
    await page.getByRole('tab', { name: 'Global' }).click();
    await expect(page.getByText('Gym crew')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Friends' }).click();
    await kartica.click();
    await expect(page.getByRole('heading', { name: 'Gym crew' })).toBeVisible();
    // The owner renames it: the same name can't be saved, a new one shows at once and stays after reopening.
    await page.getByRole('button', { name: 'Rename league' }).click();
    const prozor = page.getByRole('dialog', { name: 'Rename league' });
    await expect(prozor.getByRole('button', { name: 'Save' })).toBeDisabled();
    await prozor.getByLabel('Name').fill('Morning  crew ');
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-preimenuj.png` });
    await prozor.getByLabel('Name').press('Enter');
    await expect(prozor).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Morning crew' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Morning crew' })).toBeVisible();
    if (process.env.SNIMKE) await page.screenshot({ path: `${process.env.SNIMKE}/liga-preimenovana.png` });
    await page.getByRole('button', { name: 'Delete league' }).click();
    await page.getByRole('button', { name: 'Delete league' }).click();
    await expect(page.getByRole('heading', { name: 'League', exact: true })).toBeVisible();
  });

  await test.step('strength: the DOTS ladder for your sex', async () => {
    await page.getByRole('tab', { name: 'Strength' }).click();
    await expect(page.getByRole('heading', { name: 'Strongest lifters' })).toBeVisible();
    await expect(page.getByText('You\'re 2nd of 2')).toBeVisible();
    await expect(page.locator('li[aria-current="true"]')).toContainText('301');
  });

  await test.step('an invite link on a new phone: set up, sign in, join', async () => {
    const drugi = await browser.newContext();
    await drugi.addInitScript(() => {
      const d = new Date();
      localStorage.setItem('citat-dana', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    });
    await lazniOblak(drugi, oblak, 'radi');
    const novi = await drugi.newPage();
    novi.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror (new phone): ${e.message}`); });
    await novi.goto('/pridruzi/frnd2345');
    await expect(novi.getByText(/You're invited to a league\. Set up first/)).toBeVisible();
    // The account already has a backup: signing in brings it back and the app opens on Today.
    await novi.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
    await prijaviSe(novi.getByRole('dialog'));
    // The link's address was the League tab, so that's where the app opens, with the invite on top.
    await expect(novi.getByRole('heading', { name: 'Join Gym bros?' })).toBeVisible();
    await expect(novi.getByText(/Run by Ivan H\. · 1 person/)).toBeVisible();
    await novi.getByRole('button', { name: 'Join' }).click();
    await expect(novi.getByRole('heading', { name: 'Gym bros' })).toBeVisible();
    await expect(novi.locator('li.red-lige', { hasText: 'Ivan H.' })).toContainText('Snake 3 of 3');
    await expect(novi.getByText(/XP passes Ivan H\./)).toBeVisible();
    // Stats: who leads what, side by side.
    await novi.getByRole('tab', { name: 'Stats' }).click();
    await expect(novi.locator('.stat-vodi', { hasText: 'Top league' })).toContainText('Ivan H.');
    await expect(novi.locator('.stat-tablica tr.ja')).toContainText('Mouse 1 of 3');
    await novi.getByRole('tab', { name: 'League' }).click();
    expect(await novi.evaluate(() => localStorage.getItem('musculus-pozivnica'))).toBeNull();
    await expect(novi.getByRole('button', { name: 'Rename league' })).toHaveCount(0);
    await novi.getByRole('button', { name: 'Leave league' }).click();
    await novi.getByRole('button', { name: 'Leave league' }).click();
    await novi.getByRole('tab', { name: 'Friends' }).click();
    await expect(novi.getByText('Train with your friends')).toBeVisible();
    await drugi.close();
  });

  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('friends: the week\'s duel, last week\'s result, news with a fist bump, and turning it off', async ({ context, page }) => {
  const greske: string[] = [];
  page.on('pageerror', (e) => { if (!PREKINUTO.test(e.message)) greske.push(`pageerror: ${e.message}`); });
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  const prije = (h: number) => new Date(Date.now() - h * 36e5).toISOString();
  await prvaPitanja(page);
  await ligaOtvorena(page);
  await page.goto('/liga');
  await page.getByRole('button', { name: 'Sign in with Google' }).click();
  await prijaviSe(page.getByRole('dialog'));
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('.liga-hero')).toContainText('Mouse');
  oblak.liga!.male.set('33333333-3333-4333-8333-333333333333', { id: '33333333-3333-4333-8333-333333333333', ime: 'Gym bros', kod: 'FRND2345', vlasnik: false, clanovi: [
    { clan: null, ime: 'Šogi H.', rang: 'Athlete III', liga: 2, divizija: 0, xp: 260, bodovi: 3860, dots: 350, ja: false, vlasnik: true },
    { clan: null, ime: 'Nikola P.', rang: 'Rookie III', liga: 0, divizija: 0, xp: 0, bodovi: 0, dots: 301.2, ja: true, vlasnik: false }
  ] });

  await test.step('a server without friends yet: the leagues as before, nothing about duels', async () => {
    await page.getByRole('tab', { name: 'Friends' }).click();
    await expect(page.getByRole('link', { name: 'Gym bros: open the league' })).toBeVisible();
    await expect(page.locator('.kostur')).toHaveCount(0);
    await expect(page.getByText(/duel/i)).toHaveCount(0);
  });

  const covjek = (ime: string, plan: number, gotovo: number, pobjeda: number) => ({ ime, ja: ime === 'Nikola P.', plan, gotovo, odmor: false, postotak: Math.min(100, Math.round((100 * gotovo) / plan)), pobjeda });
  oblak.prijatelji = {
    tjedan: '2026-12-21', dijeli: true, ceka: false,
    dvoboji: [{ liga: 'Gym bros', ljudi: [covjek('Nikola P.', 4, 2, 2), covjek('Šogi H.', 4, 3, 1)] }],
    prosli: [{ liga: 'Gym bros', pobjeda: true, ljudi: [{ ime: 'Nikola P.', ja: true, postotak: 100, pobjeda: true }, { ime: 'Šogi H.', ja: false, postotak: 75, pobjeda: false }] }],
    vijesti: [
      { id: 4, ime: 'Šogi H.', ja: false, vrsta: 'liga', sto: '2', nastalo: prije(2), saka: 0, moja: false },
      { id: 3, ime: 'Nikola P.', ja: true, vrsta: 'tjedan', sto: '4', nastalo: prije(30), saka: 2, moja: false },
      { id: 2, ime: 'Šogi H.', ja: false, vrsta: 'rang', sto: 'Athlete III', nastalo: prije(75), saka: 1, moja: true }
    ]
  };

  await test.step('the duel says how it stands and what to do about it', async () => {
    await page.goto('/liga#prijatelji');
    await page.reload();
    const dvoboj = page.getByRole('region', { name: 'This week\'s duel' });
    await expect(dvoboj).toContainText('2 of 4 workouts');
    await expect(dvoboj).toContainText('Šogi H. is ahead. 2 more workouts and you\'re in front.');
    await expect(dvoboj).toContainText('2 wins');
    await expect(page.getByText('Last week: you won')).toBeVisible();
    // What the phone sent for it: two weeks, counts only.
    const tjedni = oblak.druzenje!.find((x) => x.ime === 'objavi_tjedne')!.t.p_tjedni as Red[];
    expect(tjedni).toHaveLength(2);
    for (const t of tjedni) expect(Object.keys(t).sort()).toEqual(['gotovo', 'odmor', 'plan', 't']);
  });

  await test.step('news, and one fist bump for each', async () => {
    const novost = page.locator('.vijest', { hasText: 'Šogi H. moved up to Wolf' });
    await expect(novost).toContainText('2 h ago');
    if (process.env.SNIMKE) {
      await page.waitForTimeout(1200);
      for (const tema of ['light', 'dark'] as const) { await page.emulateMedia({ colorScheme: tema }); await page.screenshot({ path: `${process.env.SNIMKE}/prijatelji-${tema}.png`, fullPage: true }); }
      await page.setViewportSize({ width: 320, height: 640 });
      await page.screenshot({ path: `${process.env.SNIMKE}/prijatelji-320.png`, fullPage: true });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
    await novost.getByRole('button', { name: 'Fist bump Šogi H. for moving up to Wolf' }).click();
    await expect(novost.getByRole('button', { name: 'You sent Šogi H. a fist bump' })).toBeDisabled();
    await expect(novost).toContainText('👊 1');
    expect(oblak.druzenje!.filter((x) => x.ime === 'saka')).toEqual([{ ime: 'saka', t: { p_vijest: 4 } }]);
    await expect(page.locator('.vijest', { hasText: 'You finished the week, 4 of 4' }).getByLabel('2 fist bumps from friends')).toBeVisible();
  });

  await test.step('last week\'s opponent has left since: the win stays, without them', async () => {
    const svi = oblak.prijatelji!.prosli;
    oblak.prijatelji!.prosli = [{ ...svi[0], ljudi: svi[0].ljudi.filter((c: Red) => c.ja) }];
    await page.reload();
    await expect(page.getByText('Last week: you won')).toBeVisible();
    await expect(page.getByText('You 100%. Your opponent has left.')).toBeVisible();
    oblak.prijatelji!.prosli = svi;
    await page.reload();
    await expect(page.getByText('You 100%, Šogi H. 75%')).toBeVisible();
  });

  await test.step('turned off: no duel and no news, and back on again', async () => {
    const prekidac = page.getByRole('switch', { name: /^Duels and news/ });
    await prekidac.click();
    await expect(page.getByRole('region', { name: 'This week\'s duel' })).toHaveCount(0);
    await expect(prekidac).not.toBeChecked();
    await expect(page.getByRole('link', { name: 'Gym bros: open the league' })).toBeVisible();
    await prekidac.click();
    await expect(page.getByRole('region', { name: 'This week\'s duel' })).toBeVisible();
  });

  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test.describe('workout reminders', () => {
  test.use({ serviceWorkers: 'allow' });

  test('turned on with an account, they follow the plan and end with signing out', async ({ context, page }) => {
    test.skip(test.info().project.name === 'iphone', 'This WebKit has no push messages; Safari on an iPhone does');
    const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
    await lazniOblak(context, oblak, 'radi');
    const redovi: { p_pretplata: Red; p_red: { k: string; n: string; t: string }[] }[] = [];
    let postavljeno = false;
    await context.route(`${SUPABASE}/rest/v1/rpc/postavi_podsjetnike`, (r) => {
      if (!postavljeno) return r.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function', details: null, hint: null } });
      redovi.push(r.request().postDataJSON());
      return r.fulfill({ status: 204, body: '' });
    });
    await context.grantPermissions(['notifications']);
    const telefon = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'p', auth: 'a' } };
    await context.addInitScript((t) => {
      PushManager.prototype.getSubscription = async () => null;
      PushManager.prototype.subscribe = async () => ({ toJSON: () => t }) as unknown as PushSubscription;
    }, telefon);
    await prvaPitanja(page);
    // Trains every day, so there are reminders at whatever hour this runs.
    await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((r) => { const o = indexedDB.open('rangiraj'); o.onsuccess = () => r(o.result); });
      const t = db.transaction('profil', 'readwrite');
      const z = t.objectStore('profil').get('ja');
      z.onsuccess = () => t.objectStore('profil').put({ ...z.result, daniTreninga: [0, 1, 2, 3, 4, 5, 6] });
      await new Promise((r) => { t.oncomplete = r; });
      db.close();
    });
    await page.goto('/postavke/racun');
    await racun(page).getByRole('button', { name: 'Sign in with Google' }).click();
    await prijaviSe(page.getByRole('dialog'));
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();

    await page.goto('/postavke/obavijesti');
    const kartica = page.locator('#obavijesti');
    const prekidac = kartica.getByRole('switch', { name: /Workout reminder/ });
    // The database part isn't there yet: the switch stays off and says why.
    await prekidac.click();
    await expect(kartica.getByText('Workout reminders aren\'t set up on the server yet.')).toBeVisible();
    await expect(prekidac).not.toBeChecked();
    postavljeno = true;
    await prekidac.click();
    await expect(prekidac).toBeChecked();
    await expect.poll(() => redovi.length).toBeGreaterThan(0);
    expect(redovi[0].p_pretplata).toEqual(telefon);
    expect(redovi[0].p_red.length).toBeGreaterThan(5);
    expect(redovi[0].p_red[0].n).toMatch(/ today$/);
    // Only a time, the name of the training day and a line about the streak ever leave the phone.
    for (const x of redovi.flatMap((y) => y.p_red)) expect(Object.keys(x).sort()).toEqual(['k', 'n', 't']);

    // Friends: the same address, its own switch, and off again with signing out.
    const prijatelji = kartica.getByRole('switch', { name: /^Friends/ });
    await prijatelji.click();
    await expect(kartica.getByText('Messages about friends aren\'t set up on the server yet.')).toBeVisible();
    await expect(prijatelji).not.toBeChecked();
    oblak.prijatelji = { dijeli: true, vijesti: [] };
    await prijatelji.click();
    await expect(prijatelji).toBeChecked();
    const javi = () => (oblak.druzenje ?? []).filter((x) => x.ime === 'javi_prijatelje').map((x) => x.t);
    expect(javi()).toEqual([{ p_pretplata: telefon, p_da: true }]);

    // Turned off with no connection: the server hears it the next time the app opens.
    let mreza = false;
    await context.route(`${SUPABASE}/rest/v1/rpc/javi_prijatelje`, (r) => (mreza ? r.fallback() : r.abort()));
    await prijatelji.click();
    await expect(prijatelji).not.toBeChecked();
    await page.waitForTimeout(500);
    expect(javi()).toHaveLength(1);
    mreza = true;
    await page.reload();
    await expect.poll(javi).toEqual([{ p_pretplata: telefon, p_da: true }, { p_pretplata: telefon, p_da: false }]);
    await prijatelji.click();
    await expect.poll(() => javi().at(-1)!.p_da).toBe(true);

    // Blocked in the phone's settings: the server hears that too, with the address it has to forget.
    await context.clearPermissions();
    await page.reload();
    await expect.poll(() => javi().at(-1)).toEqual({ p_pretplata: telefon, p_da: false });
    await expect.poll(() => redovi.at(-1)).toEqual({ p_pretplata: telefon, p_red: [] });
    await context.grantPermissions(['notifications']);
    await page.reload();
    await expect(prekidac).not.toBeChecked();
    await prekidac.click();
    await expect(prekidac).toBeChecked();
    await prijatelji.click();
    await expect.poll(() => javi().at(-1)!.p_da).toBe(true);

    const prije = redovi.length;
    await page.goto('/postavke/racun');
    await racun(page).getByRole('button', { name: 'Sign out' }).click();
    await expect(racun(page).getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    await expect.poll(() => redovi.length).toBeGreaterThan(prije);
    expect(redovi.at(-1)!.p_red).toEqual([]);
    expect(javi().at(-1)).toEqual({ p_pretplata: telefon, p_da: false });
    await page.goto('/postavke/obavijesti');
    await expect(prekidac).toBeDisabled();
    expect(oblak.nepoznato ?? []).toEqual([]);
  });
});

/** The server is out of reach until `mreza` says otherwise, and every sign-in it gives is good from then on. */
async function bezServera(context: BrowserContext, mreza: { radi: boolean }) {
  await context.route(`${SUPABASE}/**`, (r) => (mreza.radi ? r.fallback() : r.abort()));
}

/** The sign-in on this phone ran out a while ago, as it does when the app isn't opened for an hour. */
const istekla = (page: Page) => page.evaluate(() => {
  const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token'))!;
  localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), expires_at: Math.floor(Date.now() / 1000) - 600 }));
});

test('days without the server: workouts from both phones are there once it answers again, each once', async ({ browser, context, page }) => {
  const greske: string[] = [];
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  const mreza = { radi: true };
  await bezServera(context, mreza);
  await prvaPitanja(page);
  await prosli(page, 9, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);
  const drugi = await mobitel(browser, oblak, greske);
  await drugi.goto('/');
  await drugi.getByRole('button', { name: 'Sign in or sign up with Google' }).click();
  await prijaviSe(drugi.getByRole('dialog'));
  await expect(drugi.getByRole('heading', { level: 1, name: /^(Hi|Today)/ })).toBeVisible();

  mreza.radi = false;
  await prosli(page, 6, '42');
  await istekla(page);
  await prosli(page, 4, '44');
  // Meanwhile the other phone trains too and deletes the oldest one.
  await prosli(drugi, 5, '50');
  await drugi.goto(`/povijest/${(await tablica(drugi, 'treninzi')).find((t) => t.datum < new Date(Date.now() - 8 * 864e5).toISOString())!.id}`);
  await drugi.getByRole('button', { name: 'Delete workout' }).click();
  await drugi.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect.poll(async () => (await stanje(drugi)).kg).toEqual(['50']);
  await drugi.goto('/');
  await expect.poll(() => oblak.red?.podaci.podaci.serije.map((s: Red) => s.kg)).toEqual([50]);
  await istekla(page);
  // Nothing was lost on the phone in the meantime, and it doesn't claim to be backed up.
  await page.goto('/postavke/racun');
  expect((await stanje(page)).kg).toEqual(['40', '42', '44']);
  await expect(racun(page).getByRole('status').filter({ hasText: /^Backed up/ })).toHaveCount(0);

  mreza.radi = true;
  await page.goto('/');
  await expect.poll(async () => (await stanje(page)).kg).toEqual(['42', '50', '44']);
  await expect.poll(() => oblak.red?.podaci.podaci.serije.map((s: Red) => s.kg).sort()).toEqual([42, 44, 50]);
  await drugi.goto('/');
  await expect.poll(async () => (await stanje(drugi)).kg).toEqual(['42', '50', '44']);
  await drugi.context().close();
  expect(greske).toEqual([]);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('a sign-in that ended on the server: the phone says so, keeps every workout, and signing in again sends them', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await prvaPitanja(page);
  await prosli(page, 6, '40');
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect.poll(() => oblak.red?.podaci.podaci.treninzi.length).toBe(1);

  let ponisteno = true;
  await context.route(`${SUPABASE}/auth/v1/token**`, (r) => (ponisteno && r.request().url().includes('refresh_token')
    ? r.fulfill({ status: 400, json: { code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' } }) : r.fallback()));
  await istekla(page);
  await prosli(page, 3, '44');
  await page.goto('/postavke/racun');
  await expect(racun(page).getByText('You were signed out, so your workouts are no longer backed up. Sign in again to carry on.')).toBeVisible();
  expect((await stanje(page)).kg).toEqual(['40', '44']);
  expect(oblak.red?.podaci.podaci.treninzi).toHaveLength(1);
  ponisteno = false;
  await racun(page).getByRole('button', { name: 'Sign in again' }).click();
  await prijaviSe(page.getByRole('dialog', { name: 'Sign in' }));
  await expect.poll(() => oblak.red?.podaci.podaci.serije.map((s: Red) => s.kg)).toEqual([40, 44]);
  expect((await stanje(page)).kg).toEqual(['40', '44']);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('the seasons that are over: out of sight until the first one ends, then where you finished', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await page.clock.setSystemTime(new Date('2027-06-20T12:00:00'));
  await prvaPitanja(page);
  for (const dana of [90, 60, 30, 2]) await odradjen(page, dana, 80);
  await page.goto('/liga');
  await expect(page.getByRole('button', { name: /^Leagues and rules/ })).toBeVisible();
  const red = page.getByRole('button', { name: /^Past seasons/ });
  await expect(red).toHaveCount(0);

  await page.clock.setSystemTime(new Date('2027-07-02T12:00:00'));
  await page.goto('/liga');
  await expect(red).toContainText('best Mouse');
  await red.click();
  const sezona = page.getByRole('dialog', { name: 'Past seasons' }).getByRole('listitem');
  await expect(sezona).toHaveText(/Mouse.*Season 1Dec 2026 to Jun 2027.*4 workouts/);
  await page.keyboard.press('Escape');

  // Signed in, the place among everyone stands with it.
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await idi(page, '/liga');
  await red.click();
  await expect(sezona).toHaveText(/4th of 1,037.*4 workouts/);
  expect(oblak.nepoznato ?? []).toEqual([]);
});

test('supporting the app: a row only for its owner, and for now it takes nobody\'s money', async ({ context, page }) => {
  await lazniOblak(context, { red: null, spremanja: [], obrisan: false }, 'radi', { id: '33333333-3333-4333-8333-333333333333', email: 'nplatnjak@gmail.com', ime: 'Nikola P' });
  await prvaPitanja(page);
  await page.goto('/postavke');
  const red = page.getByRole('button', { name: 'Support Musculus' });
  await expect(page.getByRole('button', { name: /^Language/ })).toBeVisible();
  await expect(red).toHaveCount(0);
  await page.getByRole('button', { name: /^Sign in to back up/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign in with Google' }).click();
  await prijaviSe(page.getByRole('dialog').last());
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await page.goto('/postavke');
  await red.click();
  const prozor = page.getByRole('dialog', { name: 'Support Musculus' });
  await expect(prozor.getByRole('button', { name: '3 €', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(prozor.getByRole('button', { name: 'Support with 3 €' })).toBeDisabled();
  await prozor.getByRole('button', { name: 'Your amount' }).click();
  await expect(prozor.getByRole('button', { name: 'Choose the amount' })).toBeDisabled();
  await prozor.getByRole('button', { name: 'Nothing' }).click();
  await prozor.getByRole('link', { name: 'Back to training' }).click();
  await expect(page.getByRole('button', { name: 'Start workout' })).toBeVisible();
});

test('an invitation to a league that is full says so, and the way back works', async ({ context, page }) => {
  const oblak: Oblak = { red: null, spremanja: [], obrisan: false };
  await lazniOblak(context, oblak, 'radi');
  await context.route(`${SUPABASE}/rest/v1/rpc/pridruzi_se`, (r) => r.fulfill({ status: 400, json: { code: '22023', message: 'This league is full (50 people)', details: null, hint: null } }));
  await prvaPitanja(page);
  await prijavi(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await page.goto('/pridruzi/frnd2345');
  await expect(page.getByText('Gym bros')).toBeVisible();
  await page.getByRole('button', { name: /^Join/ }).click();
  await expect(page.getByRole('alert')).toHaveText(/This league is full \(50 people\)/);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(page).toHaveURL(/\/liga/);
  await expect(page.getByText('Gym bros')).toHaveCount(0);
  expect(oblak.nepoznato ?? []).toEqual([]);
});
