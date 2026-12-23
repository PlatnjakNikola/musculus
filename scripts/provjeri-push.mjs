// A real push, end to end: Google Chrome opens the live app, subscribes, asks the live server for the test message and
// waits for it. Proves the key in Vercel, the server and the service worker (with Google's push service, not Apple's).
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
const r = await p.evaluate(async (kljuc) => {
  const cekaj = (ms) => new Promise((x) => setTimeout(x, ms));
  const reg = await navigator.serviceWorker.ready;
  let s = null;
  let greska = '';
  for (let i = 0; i < 5 && !s; i++) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kljuc }).catch((e) => { greska = String(e); return cekaj(3000); });
  if (!s) return { greska };
  const o = await fetch('/api/odmor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pretplata: s.toJSON(), za: 2, proba: true }) });
  const odgovor = `${o.status} ${await o.text()}`;
  for (let i = 0; i < 30; i++) { await cekaj(1000); const [n] = await reg.getNotifications(); if (n) return { odgovor, stiglo: n.title }; }
  return { odgovor };
}, kljuc);
await c.close();
console.log(r.stiglo ? 'ok  ' : 'LOSE', 'a real push:', JSON.stringify(r));
process.exit(r.stiglo ? 0 : 1);
