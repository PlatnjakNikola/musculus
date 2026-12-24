import { afterEach, describe, expect, it, vi } from 'vitest';
import { napraviKarticu } from './kartica';

afterEach(() => vi.unstubAllGlobals());

/** What a card writes, with the width every line takes: about 0.55 of the letter size for each letter. */
async function napisano(k: Parameters<typeof napraviKarticu>[0]) {
  const redci: { tekst: string; velicina: number; sirina: number }[] = [];
  const velicina = (font: string) => Number(/(\d+)px/.exec(font)![1]);
  const g = new Proxy<Record<string, unknown>>({ font: '10px x', measureText: (t: string) => ({ width: t.length * velicina(g.font as string) * 0.55 }) }, {
    get(o, p) {
      if (p === 'fillText') return (tekst: string) => redci.push({ tekst, velicina: velicina(o.font as string), sirina: tekst.length * velicina(o.font as string) * 0.55 });
      return p in o ? o[p as string] : () => undefined;
    }
  });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => g, toBlob: (f: (b: Blob) => void) => f(new Blob()) }) });
  await napraviKarticu(k);
  return redci;
}

describe('the card to share', () => {
  it('a long exercise name gets smaller instead of running off both sides', async () => {
    const ime = 'Close-Grip Bench Press (Smith Machine)';
    const redci = await napisano({ naslov: '62.5 kg × 10', podnaslov: ime, detalj: `${ime} 62.5 kg × 10, estimated 1RM 83.3 kg` });
    expect(redci.map((r) => r.tekst)).toContain(ime);
    for (const r of redci) expect(r.sirina, r.tekst).toBeLessThanOrEqual(1000);
  });

  it('short texts keep their size', async () => {
    const redci = await napisano({ naslov: '80 kg × 5', podnaslov: 'Bench Press', detalj: 'estimated 1RM 93.3 kg' });
    expect(redci.filter((r) => r.tekst !== 'MUSCULUS' && r.tekst !== 'PR' && r.tekst !== 'NEW PR').map((r) => r.velicina)).toEqual([128, 56, 44]);
  });
});
