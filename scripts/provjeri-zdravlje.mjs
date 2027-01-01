// Is the live app all right? Asked from outside a few times a day (.github/workflows/zdravlje.yml): the page and its
// files, the two server functions, the database, the database's clock, and whether a new kind of error came up. When
// something isn't, this fails and GitHub sends an email. The log is public, so it never says what an error was: that is in
// the Supabase Table Editor, schema "zapisi", table "greske".
import { readFileSync } from 'node:fs';

const ADRESA = process.env.ADRESA ?? 'https://musculus-psi.vercel.app';
const env = Object.fromEntries(readFileSync(new URL('../.env', import.meta.url), 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const BAZA = process.env.BAZA_ADRESA ?? env.VITE_SUPABASE_URL;
/** New errors are looked for once a day, so one error is one email. */
const DNEVNO = process.env.DNEVNO === 'da';

let pao = false;
/** Three tries, a little apart: one lost packet isn't an outage. */
async function provjeri(opis, sto) {
  let zadnje = '';
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((r) => setTimeout(r, Number(process.env.CEKAJ ?? 15_000)));
    try {
      const r = await sto();
      if (r === true || typeof r === 'string') { console.log(`OK   ${opis}${typeof r === 'string' ? `: ${r}` : ''}`); return; }
      zadnje = JSON.stringify(r);
    } catch (e) {
      zadnje = e.cause?.code ?? e.message;
    }
  }
  pao = true;
  console.log(`PAO  ${opis}: ${zadnje}`);
}
const zovi = (url, o = {}) => fetch(url, { signal: AbortSignal.timeout(15_000), ...o });
const json = (tijelo, zaglavlja = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...zaglavlja }, body: JSON.stringify(tijelo) });

await provjeri('The page opens, and so does its main file', async () => {
  const r = await zovi(`${ADRESA}/`), html = await r.text(), glavna = /src="(\/assets\/index-[^"]+\.js)"/.exec(html)?.[1];
  if (!r.ok || !glavna) return { page: r.status, main: glavna ?? null };
  const js = await zovi(ADRESA + glavna);
  return js.ok && /javascript/.test(js.headers.get('content-type') ?? '') ? true : { main: js.status };
});
await provjeri('The file that makes it work offline', async () => { const r = await zovi(`${ADRESA}/sw.js`); return r.ok || { sw: r.status }; });
await provjeri('The rest function answers, and turns nonsense away', async () => { const r = await zovi(`${ADRESA}/api/odmor`, json({}, { Origin: ADRESA })); return r.status === 400 || { status: r.status }; });
await provjeri('The reminder function asks for its password', async () => { const r = await zovi(`${ADRESA}/api/podsjetnici`, json({})); return r.status === 401 || { status: r.status }; });
await provjeri('Signing in is up', async () => { const r = await zovi(`${BAZA}/auth/v1/settings`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY } }); return r.ok || { status: r.status }; });

let stanje = null;
// One made-up error, sent once by hand to see that it is counted and reported.
await provjeri('A test error is taken in', async () => { const r = await zovi(`${BAZA}/rest/v1/rpc/javi_gresku`, json({ p_vrsta: 'app', p_poruka: 'Test error, sent by hand', p_mjesto: '/', p_verzija: '7f99248', p_platforma: 'server' }, { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY })); return r.ok || { status: r.status, tekst: await r.text() }; });
await provjeri('The database answers', async () => {
  const r = await zovi(`${BAZA}/rest/v1/rpc/zdravlje`, json({ p_sati: 25 }, { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY }));
  if (r.status === 404) return 'without zdravlje(): 0011_greske.sql has not been run yet';
  stanje = r.ok ? await r.json() : null;
  return !!stanje || { status: r.status };
});
if (stanje) {
  for (const [posao, uredan] of Object.entries(stanje.sat)) await provjeri(`The clock keeps going: ${posao}`, async () => uredan || { late: true });
  const puta = Object.entries(stanje.puta).map(([v, n]) => `${v} ${n}`).join(', ') || 'none';
  if (DNEVNO && stanje.nove > 0) {
    pao = true;
    console.log(`PAO  ${stanje.nove} new ${stanje.nove === 1 ? 'kind of error' : 'kinds of errors'} since yesterday (${puta}). Supabase, Table Editor, schema "zapisi", table "greske".`);
  } else console.log(`OK   Errors in the last day: ${puta}`);
}

if (pao) process.exit(1);
