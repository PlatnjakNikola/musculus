import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dodavanje } from './pocetniZaslon';

const iPhone = (ostatak: string) => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${ostatak}`;
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15';

describe('putting the app on a Home Screen', () => {
  it('goes by the browser it is opened in', () => {
    expect(dodavanje(iPhone('Version/26.1 Mobile/15E148 Safari/604.1'), 5)).toBe('novi');
    expect(dodavanje(iPhone('Version/18.6 Mobile/15E148 Safari/604.1'), 5)).toBe('stari');
    expect(dodavanje(iPhone('CriOS/140.0.0.0 Mobile/15E148 Safari/604.1'), 5)).toBe('stari');
    expect(dodavanje(iPhone('Mobile/15E148 Instagram 390.0.0.0'), 5)).toBe('tudi');
  });
  it('an iPad passes for a Mac but has a touch screen; a Mac and Android have nothing to add this way', () => {
    expect(dodavanje(MAC, 5)).toBe('novi');
    expect(dodavanje(MAC, 0)).toBeNull();
    expect(dodavanje('Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 5)).toBeNull();
  });
  it('the public page, which works without the app, goes by the same rules', () => {
    const [app, stranica] = ['src/lib/pocetniZaslon.ts', 'public/about-files/about.js'].map((f) => readFileSync(f, 'utf8'));
    const pravila = app.match(/\/[^/\n]*(?:\\\/[^/\n]*)*\/(?=\.(?:test|exec)\()/g)!;
    expect(pravila).toHaveLength(6);
    for (const p of pravila) expect(stranica).toContain(p);
    expect(stranica).toContain('>= 26');
  });
});
