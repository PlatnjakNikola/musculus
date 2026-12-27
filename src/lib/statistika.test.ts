import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bezOsobnog, odgovor, odgovori } from './statistika';

const inject = vi.hoisted(() => vi.fn());
vi.mock('@vercel/analytics', () => ({ inject }));

describe('counting opened screens', () => {
  beforeEach(() => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
  });

  it('is off until someone says yes, and off again after a no', async () => {
    expect(odgovor()).toBeNull();
    expect(bezOsobnog({ url: 'https://x.app/liga' })).toBeNull();
    odgovori(false);
    expect(odgovor()).toBe('ne');
    await new Promise((r) => setTimeout(r, 0));
    expect(inject).not.toHaveBeenCalled();
    odgovori(true);
    await vi.waitFor(() => expect(inject).toHaveBeenCalledTimes(1));
    expect(bezOsobnog({ url: 'https://x.app/liga' })).toEqual({ url: 'https://x.app/liga' });
    odgovori(false);
    expect(bezOsobnog({ url: 'https://x.app/liga' })).toBeNull();
  });

  it('sends the kind of screen, never which exercise, workout or invitation', () => {
    odgovori(true);
    expect(bezOsobnog({ type: 'pageview', url: 'https://x.app/vjezba/bench?dio=povijest#graf' })).toEqual({ type: 'pageview', url: 'https://x.app/vjezba/:id' });
    expect(bezOsobnog({ url: 'https://x.app/pridruzi/ABCD2345' })?.url).toBe('https://x.app/pridruzi/:kod');
    expect(bezOsobnog({ url: 'https://x.app/nesto/tajno' })?.url).toBe('https://x.app/404');
  });
});
