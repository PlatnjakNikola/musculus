import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

/**
 * dist/ with the headers from vercel.json, as the live site answers. They matter for the APK: without its type Chrome
 * looks inside, finds a zip and saves it as Musculus.apk.zip, which Android won't install.
 */
const VRSTE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'));
// Another folder can take its place while the phone is watching, as a deploy does (stari.mjs): /__posluzi?staro and back.
let mapa = 'dist';
/** The newest version there is, for the app that updates itself (azuriranje.mjs): 0 when the site is away. */
let izdanje = null;
createServer(async (zahtjev, odgovor) => {
  if (zahtjev.url.startsWith('/__posluzi')) {
    const broj = /izdanje=(\d+)/.exec(zahtjev.url)?.[1];
    if (broj) izdanje = Number(broj);
    mapa = broj ? '/tmp/az/dist' : zahtjev.url.endsWith('staro') ? '/tmp/stari/dist' : 'dist';
    return odgovor.end(mapa);
  }
  const put = normalize(decodeURIComponent(new URL(zahtjev.url, 'http://x').pathname));
  const datoteka = extname(put) ? put : '/index.html';
  try {
    const novi = izdanje !== null && /^\/(apk\.json|Musculus\.apk)$/.exec(datoteka)?.[1];
    if (novi && izdanje === 0) return void odgovor.writeHead(503).end();
    const sadrzaj = novi === 'apk.json' ? JSON.stringify({ broj: izdanje, verzija: `1.${izdanje - 1}` }) : await readFile(novi ? `/tmp/az/${izdanje}.apk` : join(mapa, datoteka));
    odgovor.setHeader('Content-Type', VRSTE[extname(datoteka)] ?? 'application/octet-stream');
    for (const h of headers.filter((x) => x.source === put || x.source === '/(.*)').flatMap((x) => x.headers)) odgovor.setHeader(h.key, h.value);
    odgovor.end(sadrzaj);
  } catch {
    odgovor.writeHead(404).end();
  }
}).listen(4199, '127.0.0.1');
