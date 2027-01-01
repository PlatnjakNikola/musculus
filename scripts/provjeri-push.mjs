// Two real pushes, end to end: Google Chrome opens the live app, subscribes, asks the live server for the test message and
// then for the end of a 25-second rest, and waits for each. Proves the key in Vercel, the server, the clock in the database
// (0010_odmori.sql) and the service worker (with Google's push service, not Apple's).
// Needs a screen, so on GitHub: xvfb-run -a node scripts/provjeri-push.mjs
import { chromium } from '@playwright/test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const APP = 'https://musculus-psi.vercel.app';
const kljuc = readFileSync('.env', 'utf8').match(/VITE_VAPID_PUBLIC_KEY="?([\w-]+)/)[1];
// Push doesn't work in Playwright's usual, private windows.
const c = await chromium.launchPersistentContext(mkdtempSync(`${tmpdir()}/push-`), { channel: 'chrome', headless: false });
await c.grantPermissions(['notifications'], { origin: APP });
const p = await c.newPage();
await p.goto(APP);

const pretplata = await p.evaluate(async (kljuc) => {
  const reg = await navigator.serviceWorker.ready;
  let greska = '';
  for (let i = 0; i < 5; i++) {
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kljuc }).catch((e) => { greska = String(e); });
    if (s) return s.toJSON();
    await new Promise((r) => setTimeout(r, 3000));
  }
  return { greska };
}, kljuc);

/** Asks for a message and waits for it: what the server said, what came, and after how long. */
const trazi = (tijelo, oznaka) => p.evaluate(async ({ tijelo, oznaka }) => {
  const reg = await navigator.serviceWorker.ready;
  const pocetak = Date.now();
  const o = await fetch('/api/odmor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(tijelo) });
  const odgovor = `${o.status} ${await o.text()}`;
  while (Date.now() - pocetak < (tijelo.za + 30) * 1000) {
    const [n] = await reg.getNotifications({ tag: oznaka });
    if (n) return { odgovor, stiglo: n.title, sekundi: Math.round((Date.now() - pocetak) / 1000) };
    await new Promise((r) => setTimeout(r, 500));
  }
  return { odgovor };
}, { tijelo, oznaka });

let lose = pretplata.greska ? 1 : 0;
const javi = (sto, r, dobro) => { if (!dobro) lose++; console.log(dobro ? 'ok  ' : 'LOSE', `${sto}:`, JSON.stringify(r)); };
if (lose) console.log('LOSE no address for notifications:', pretplata.greska);
else {
  const proba = await trazi({ pretplata, za: 2, proba: true }, 'proba');
  javi('the test message', proba, !!proba.stiglo);
  // Another tab in front: the end of a rest stays quiet while someone is looking at the app.
  await (await c.newPage()).bringToFront();
  const odmor = await trazi({ pretplata, za: 25, kraj: Date.now() + 25_000 }, 'odmor');
  javi('the end of a rest', odmor, !!odmor.stiglo && odmor.sekundi >= 24 && odmor.sekundi <= 32);
}
await c.close();
process.exit(lose ? 1 : 0);
