import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

/**
 * dist/ with the headers from vercel.json, as the live site answers. They matter for the APK: without its type Chrome
 * looks inside, finds a zip and saves it as Musculus.apk.zip, which Android won't install.
 */
const VRSTE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const { headers } = JSON.parse(await readFile('vercel.json', 'utf8'));
createServer(async (zahtjev, odgovor) => {
  const put = normalize(decodeURIComponent(new URL(zahtjev.url, 'http://x').pathname));
  const datoteka = extname(put) ? put : '/index.html';
  try {
    const sadrzaj = await readFile(join('dist', datoteka));
    odgovor.setHeader('Content-Type', VRSTE[extname(datoteka)] ?? 'application/octet-stream');
    for (const h of headers.filter((x) => x.source === put).flatMap((x) => x.headers)) odgovor.setHeader(h.key, h.value);
    odgovor.end(sadrzaj);
  } catch {
    odgovor.writeHead(404).end();
  }
}).listen(4199, '127.0.0.1');
