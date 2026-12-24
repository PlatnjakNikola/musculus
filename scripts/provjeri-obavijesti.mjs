// Checks the live notification server from outside, without sending anything to anyone: every request here must be turned
// away, and how it is turned away says whether the push key is set in Vercel. Run by hand: node scripts/provjeri-obavijesti.mjs
import { readFile } from 'node:fs/promises';

const APP = 'https://musculus-psi.vercel.app';
const pitaj = async (put, zaglavlja = {}, tijelo = '{}') => (await fetch(APP + put, { method: 'POST', headers: { 'content-type': 'application/json', ...zaglavlja }, body: tijelo })).status;
let lose = 0;
const provjeri = (sto, dobio, ocekivano) => {
  const dobro = ocekivano.includes(dobio);
  if (!dobro) lose++;
  console.log(`${dobro ? 'ok  ' : 'LOSE'} ${sto}: ${dobio}${dobro ? '' : ` (expected ${ocekivano.join(' or ')})`}`);
};

const spremno = await pitaj('/api/odmor', { origin: APP });
console.log(spremno === 503 ? 'The push key (VAPID_PRIVATE_KEY) is NOT set in Vercel yet.' : 'The push key is set.');
provjeri('rest, from another site', await pitaj('/api/odmor', { origin: 'https://example.com' }), [403]);
provjeri('rest, no site at all', await pitaj('/api/odmor'), [403]);
provjeri('rest, empty', spremno, [400, 503]);
provjeri('rest, to an address that is not a push service', await pitaj('/api/odmor', { origin: APP }, JSON.stringify({ pretplata: { endpoint: 'https://example.com/x', keys: { p256dh: 'a', auth: 'b' } }, za: 5 })), [400, 503]);
provjeri('reminders, no password', await pitaj('/api/podsjetnici'), [401, 503]);
provjeri('reminders, wrong password', await pitaj('/api/podsjetnici', { authorization: 'Bearer nope' }), [401, 503]);
const app = await fetch(`${APP}/povijest`);
provjeri('a page of the app still opens', app.status, [200]);
const sw = await (await fetch(`${APP}/sw.js`)).text();
provjeri('the service worker loads the notification part', Number(sw.includes('push-sw.js')), [1]);
// The Android app people update to: the signed file from the repo, under its own type (as a zip Android won't install it).
const apk = await fetch(`${APP}/Musculus.apk`);
provjeri('the Android app on the site is the one in the repo', Number(Buffer.from(await apk.arrayBuffer()).equals(await readFile(new URL('../public/Musculus.apk', import.meta.url)))), [1]);
provjeri('and has its type', apk.headers.get('content-type'), ['application/vnd.android.package-archive']);
provjeri('and is a download that keeps the name the app gives it', apk.headers.get('content-disposition'), ['attachment']);
process.exit(lose ? 1 : 0);
