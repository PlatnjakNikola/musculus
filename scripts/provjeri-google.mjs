// The rules every page is sent with (vercel.json), against the real Google: a browser opens the app, asks to sign in and
// waits for Google's own button. Also reads the headers as they really arrive. Nobody signs in.
// Run by hand: node scripts/provjeri-google.mjs (the live app), or with an address, like http://localhost:4175.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const APP = process.argv[2] || 'https://musculus-psi.vercel.app';
let lose = 0;
const javi = (sto, dobro, jos = '') => { if (!dobro) lose++; console.log(dobro ? 'ok  ' : 'LOSE', sto, jos); };

const trazena = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers.find((h) => h.source === '/(.*)').headers;
for (const put of ['/', '/povijest', '/privacy.html', '/sw.js']) {
  const o = await fetch(APP + put);
  const fale = trazena.filter((h) => o.headers.get(h.key) !== h.value).map((h) => h.key);
  javi(`headers of ${put}`, o.status === 200 && !fale.length, fale.length ? `missing or different: ${fale.join(', ')}` : '');
}

const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 390, height: 780 } })).newPage();
const zabranjeno = [], greske = [], google = [];
p.on('console', (m) => { if (/content.security.policy/i.test(m.text())) zabranjeno.push(m.text().slice(0, 300)); });
p.on('pageerror', (e) => greske.push(e.message));
p.on('response', (r) => { if (r.url().startsWith('https://accounts.google.com')) google.push(`${r.status()} ${r.url().split('?')[0]}`); });
await p.goto(APP);
await p.getByRole('button', { name: /Sign in or sign up with Google/ }).click();
// Google isn't contacted before the ticks: the age and the terms, and health data in the cloud.
const prozor = p.getByRole('dialog', { name: 'Sign in' });
await prozor.getByRole('checkbox').first().waitFor();
javi('nothing reaches Google before the ticks', !google.length, google.join(', '));
for (const k of await prozor.getByRole('checkbox').all()) await k.check();
const okvir = p.locator('[data-google-gumb] iframe');
await okvir.waitFor({ timeout: 15_000 }).catch(() => undefined);
await p.waitForTimeout(3000);
javi("Google's own button is drawn", (await okvir.count()) > 0, google.join(', '));
javi('nothing the app or Google needs is forbidden', !zabranjeno.length, zabranjeno.join('\n'));
javi('no errors', !greske.length, greske.join('\n'));
await b.close();
process.exit(lose ? 1 : 0);
