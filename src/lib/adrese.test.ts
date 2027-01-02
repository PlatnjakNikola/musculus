import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAZA } from '../../api/_greske';
import { ADRESE, naslovStranice, obrazacAdrese } from './adrese';

const procitaj = (f: string) => readFileSync(f, 'utf8');
const STRANICA = 'https://musculus-psi.vercel.app';

describe('addresses', () => {
  const uAppu = [...procitaj('src/App.tsx').matchAll(/<Route path="(\/[^"]*)"/g)].map((m) => m[1]);

  it('names every screen of the app, and only those', () => {
    expect(uAppu.length).toBeGreaterThan(15);
    expect(Object.keys(ADRESE).filter((x) => x !== '/pridruzi/:kod').sort()).toEqual([...uAppu].sort());
  });

  it('the server opens the app at each of them and at nothing else', () => {
    const { rewrites } = JSON.parse(procitaj('vercel.json')) as { rewrites: { source: string; destination: string }[] };
    // Vercel takes ?, * and + only inside parentheses, and refuses the whole version otherwise.
    for (const { source } of rewrites) expect(source.replace(/\((?:[^()]|\([^()]*\))*\)/g, ''), source).not.toMatch(/[?*+]/);
    expect(rewrites.map((r) => r.destination)).toEqual(['/index.html', '/pozivnica.html', '/about.html']);
    const [app, pozivnica, oAppu] = rewrites.map((r) => new RegExp(`^${r.source}$`));
    expect([oAppu.test('/about'), oAppu.test('/about/'), oAppu.test('/about-files/about.js'), app.test('/about')]).toEqual([true, true, false, false]);
    // With a slash at the end too, as some chats write a link.
    for (const o of Object.keys(ADRESE)) if (o !== '/') for (const kraj of ['', '/']) expect((o === '/pridruzi/:kod' ? pozivnica : app).test(o.replace(/:\w+/g, 'x1') + kraj), o + kraj).toBe(true);
    for (const x of ['/wp-admin', '/login', '/vjezba', '/vjezbe/x', '/treninga', '/kraj/1/2', '/api/odmor', '/assets/x.js', '/robots.txt']) expect(app.test(x), x).toBe(false);
  });

  it('every answer says that the page can\'t be put in a frame, and that a file is only what it says it is', () => {
    const { headers } = JSON.parse(procitaj('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const sve = headers.find((h) => h.source === '/(.*)');
    const { 'Content-Security-Policy': csp, ...ostala } = Object.fromEntries((sve?.headers ?? []).map((h) => [h.key, h.value]));
    expect(ostala).toEqual({
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
    });
    // A script runs only if it's the app's own file, Google's button, or one of the two small ones inside index.html, known by
    // their hash: change one of those and its new hash, printed here, has to go into vercel.json.
    const google = 'https://accounts.google.com/gsi/';
    const male = [...procitaj('index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    expect(male).toHaveLength(2);
    expect(Object.fromEntries(csp.split('; ').map((d) => [d.slice(0, d.indexOf(' ')), d.slice(d.indexOf(' ') + 1)]))).toEqual({
      'default-src': `'self'`, 'script-src': `'self' ${male.join(' ')} ${google}client`,
      // Google's button writes its own styles into the page and has no other way without a server that makes pages.
      'style-src': `'self' 'unsafe-inline' ${google}style`, 'img-src': `'self' data: blob:`, 'font-src': `'self' data:`,
      'connect-src': `'self' ${BAZA} ${google}`, 'frame-src': google, 'object-src': `'none'`, 'base-uri': `'none'`, 'form-action': `'self'`, 'frame-ancestors': `'none'`
    });
  });

  it('an exact address wins over one with a number, and nothing personal stays in it', () => {
    expect(obrazacAdrese('/povijest/novi')).toBe('/povijest/novi');
    expect(obrazacAdrese('/povijest/27')).toBe('/povijest/:id');
    expect(obrazacAdrese('/pridruzi/ABCD2345')).toBe('/pridruzi/:kod');
    expect(obrazacAdrese('/nema/toga')).toBeNull();
  });

  it('titles', () => {
    expect(naslovStranice('/').naslov).toBe('Musculus');
    expect(naslovStranice('/liga/').naslov).toBe('League · Musculus');
    expect(naslovStranice('/vjezba/bench', 'Bench Press (Barbell)').naslov).toBe('Bench Press (Barbell) · Musculus');
    expect(naslovStranice('/nema').naslov).toBe('Page not found · Musculus');
  });

  it('every page of its own has a title and a line about it, none twice', () => {
    const vidjeno = new Set<string>();
    for (const f of ['index', 'about', 'privacy', 'privatnost', 'terms', 'uvjeti', 'cookies', 'kolacici', 'licences', 'delete-account']) {
      const h = procitaj(f === 'index' ? 'index.html' : `public/${f}.html`);
      const naslov = /<title>([^<]+)<\/title>/.exec(h)?.[1] ?? '', opis = /<meta name="description" content="([^"]+)"/.exec(h)?.[1] ?? '';
      expect(naslov.length, f).toBeGreaterThan(5);
      expect(opis.length, f).toBeGreaterThan(20);
      expect(opis.length, f).toBeLessThanOrEqual(165);
      for (const x of [naslov, opis]) { expect(vidjeno.has(x), `${f}: ${x}`).toBe(false); vidjeno.add(x); }
    }
  });

  it('the picture of a shared link is there, at the size it says, and light enough for a chat', () => {
    const h = procitaj('index.html');
    const put = new RegExp(`<meta property="og:image" content="${STRANICA}(/[^"]+)"`).exec(h)![1];
    const b = readFileSync(`public${put}`);
    // Width and height stand in a PNG's first bytes.
    expect([b.readUInt32BE(16), b.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(b.length).toBeLessThan(300_000);
  });

  it('the sitemap lists pages that exist, and robots.txt points to it', () => {
    expect(procitaj('public/robots.txt')).toContain(`Sitemap: ${STRANICA}/sitemap.xml`);
    const adrese = [...procitaj('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(adrese[0]).toBe(`${STRANICA}/`);
    for (const a of adrese.slice(1)) expect(existsSync(`public${a.replace(STRANICA, '').replace(/^\/about$/, '/about.html')}`), a).toBe(true);
  });
});
