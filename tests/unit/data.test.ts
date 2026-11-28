import { describe, expect, it } from 'vitest';
import { buildMonths, caption, numberOf } from '../../src/data';
import { sk } from './helpers';

describe('buildMonths', () => {
  it('includes empty months between the first and last', () => {
    const ms = buildMonths([sk('2026-01-04'), sk('2026-03-02'), sk('2026-03-09')]);
    expect(ms.map(m => m.k)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(ms.map(m => m.sketches.length)).toEqual([1, 0, 2]);
  });
  it('crosses a year boundary', () => {
    expect(buildMonths([sk('2025-12-30'), sk('2026-01-02')]).map(m => m.k)).toEqual(['2025-12', '2026-01']);
  });
  it('returns nothing for an empty manifest', () => {
    expect(buildMonths([])).toEqual([]);
  });
});

describe('caption + numbering', () => {
  it('formats number · month day', () => {
    expect(caption(4, '2026-03-02')).toBe('004 · mar 02');
    expect(caption(1234, '2026-12-31')).toBe('1234 · dec 31');
  });
  it('numbers sketches from 1 in manifest order', () => {
    const a = sk('2026-01-01'), b = sk('2026-01-02');
    expect([...numberOf([a, b]).entries()]).toEqual([[a.id, 1], [b.id, 2]]);
  });
});
