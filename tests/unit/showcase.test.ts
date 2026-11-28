import { describe, expect, it } from 'vitest';
import { showcase } from '../../src/showcase';

const band = { x0: -5, x1: 5, y0: 3, y1: -3 };
const portrait = { w: 0.6, h: 0.8 };

describe('showcase', () => {
  it('fits 40 sketches inside the band', () => {
    const out = showcase(Array(40).fill(portrait), band)!;
    expect(out).toHaveLength(40);
    for (const c of out) {
      expect(c.s).toBeGreaterThan(0);
      const hw = (portrait.w * c.s) / 2, hh = (portrait.h * c.s) / 2;
      expect(c.x - hw).toBeGreaterThanOrEqual(band.x0 - 1e-9);
      expect(c.x + hw).toBeLessThanOrEqual(band.x1 + 1e-9);
      expect(c.y + hh).toBeLessThanOrEqual(band.y0 + 1e-9);
      expect(c.y - hh).toBeGreaterThanOrEqual(band.y1 - 1e-9);
    }
  });
  it('centres a single sketch horizontally and makes it big', () => {
    const [c] = showcase([portrait], band)!;
    expect(c.x).toBeCloseTo(0);
    expect(portrait.h * c.s).toBeGreaterThan(5);
  });
  it('returns null with nothing to show or no room', () => {
    expect(showcase([], band)).toBeNull();
    expect(showcase([portrait], { x0: 0, x1: 0, y0: 0, y1: 0 })).toBeNull();
  });
});
