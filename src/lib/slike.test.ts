import { describe, expect, it } from 'vitest';
import { velicinaSlike } from './slike';

describe('the size a photo is kept in', () => {
  it('fits the longer side and keeps the shape', () => {
    expect(velicinaSlike(4032, 3024)).toEqual([1600, 1200]);
    expect(velicinaSlike(3024, 4032)).toEqual([1200, 1600]);
  });
  it('never makes a small one bigger, nor a thin one vanish', () => {
    expect(velicinaSlike(640, 480)).toEqual([640, 480]);
    expect(velicinaSlike(20000, 3)).toEqual([1600, 1]);
  });
});
