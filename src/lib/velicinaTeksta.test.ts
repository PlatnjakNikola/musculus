import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mjeriloIphonea } from './velicinaTeksta';

describe('the size of letters set on the phone', () => {
  it('an iPhone\'s seven sizes and the larger ones, from its system font', () => {
    expect([14, 17, 23, 34, 53].map((px) => Math.round(mjeriloIphonea(px) * 100))).toEqual([85, 100, 135, 200, 200]);
  });
  it('no letters are sized in px, so all of them follow it', () => {
    const css = readFileSync('src/styles.css', 'utf8');
    const upx = [...css.matchAll(/(?<![\w-])(?:font-size|font):\s*[^;}]*?\d(?:\.\d+)?px[^;}]*/g)].map((m) => m[0]);
    // A few take the smaller of two, or are a picture more than text.
    expect(upx.filter((x) => !/min\(|calc\(/.test(x))).toEqual([]);
  });
});
