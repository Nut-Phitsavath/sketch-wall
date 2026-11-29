import { describe, expect, it } from 'vitest';
import { buildMonths } from '../../src/data';
import { FULL_BOT, MIN_BOT, fit, keepInView, needBottom, type Viewport } from '../../src/fit';
import { layoutWall } from '../../src/layout';
import { many, sk } from './helpers';

const desk: Viewport = { aspect: 1440 / 900, tanHalfFov: Math.tan((40 / 2) * Math.PI / 180), hudFrac: 0.08, topFrac: 0.12 };
const phone: Viewport = { ...desk, aspect: 390 / 844 };

describe('fit', () => {
  it('a tall phone still shows at least 5.4 units across', () => {
    const v = fit(MIN_BOT, phone, 40);
    expect(v.halfW * 2).toBeGreaterThanOrEqual(5.4 - 1e-9);
  });
  it('keeps min <= max on a short wall', () => {
    const v = fit(MIN_BOT, desk, 2);
    expect(v.min).toBeLessThanOrEqual(v.max);
  });
});

describe('needBottom', () => {
  it('stays close for a stretch of single-sketch months', () => {
    const w = layoutWall(buildMonths([sk('2026-01-02'), sk('2026-02-02'), sk('2026-03-02'), sk('2026-04-02')]));
    expect(needBottom(0, desk, w.blocks, w.total)).toBe(MIN_BOT);
  });
  it('pulls back for a tall month but stays within bounds', () => {
    const w = layoutWall(buildMonths(many('2026-03-02', 40)));
    const b = needBottom(0, desk, w.blocks, w.total);
    expect(b).toBeLessThan(MIN_BOT);
    expect(b).toBeGreaterThanOrEqual(FULL_BOT);
  });
  it('gives the same answer for the same position', () => {
    const w = layoutWall(buildMonths([...many('2026-01-02', 9), sk('2026-02-02')]));
    expect(needBottom(3, desk, w.blocks, w.total)).toBe(needBottom(3, desk, w.blocks, w.total));
  });
});

describe('keepInView', () => {
  const r = { l: -5, r: 5, t: 3, b: -2 };
  it('leaves a box that already fits', () => expect(keepInView(0, 0, 1, 1, r)).toEqual({ dx: 0, dy: 0 }));
  it('lifts a box that runs under the bottom bar', () => expect(keepInView(0, -1.5, 1, 1, r)).toEqual({ dx: 0, dy: 0.5 }));
  it('pulls a box in from either side', () => {
    expect(keepInView(-4.5, 0, 1, 1, r).dx).toBeCloseTo(0.5);
    expect(keepInView(4.5, 0, 1, 1, r).dx).toBeCloseTo(-0.5);
  });
  it('keeps the top in view when the box is taller than the space', () => expect(keepInView(0, 0, 1, 4, r).dy).toBe(-1));
});
