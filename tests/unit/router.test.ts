import { describe, expect, it } from 'vitest';
import { buildMonths } from '../../src/data';
import { parseHash, resolve, toHash, type Route } from '../../src/router';
import { sk } from './helpers';

describe('parseHash / toHash', () => {
  it('round-trips all three levels', () => {
    const routes: Route[] = [{ level: 1 }, { level: 2, month: '2026-03' }, { level: 3, month: '2026-03', id: 'a1b2c3d4' }];
    for (const r of routes) expect(parseHash(toHash(r))).toEqual(r);
    expect(routes.map(toHash)).toEqual(['', '#2026-03', '#2026-03-a1b2c3d4']);
  });
  it('treats junk as the timeline', () => {
    expect(parseHash('#garbage')).toEqual({ level: 1 });
    expect(parseHash('#2026-13')).toEqual({ level: 1 });
    expect(parseHash('')).toEqual({ level: 1 });
  });
});

describe('resolve', () => {
  const march = sk('2026-03-02');
  const months = buildMonths([sk('2026-01-02'), march]); // Feb is empty

  it('keeps a valid sketch route', () => {
    const r: Route = { level: 3, month: '2026-03', id: march.id };
    expect(resolve(r, months)).toEqual(r);
  });
  it('falls back to the month when the sketch is gone', () => {
    expect(resolve({ level: 3, month: '2026-03', id: 'deadbeef' }, months)).toEqual({ level: 2, month: '2026-03' });
  });
  it('finds a sketch filed under the wrong month (date was renamed)', () => {
    expect(resolve({ level: 3, month: '2026-01', id: march.id }, months)).toEqual({ level: 3, month: '2026-03', id: march.id });
  });
  it('falls back to the timeline for unknown or empty months', () => {
    expect(resolve({ level: 2, month: '2031-01' }, months)).toEqual({ level: 1 });
    expect(resolve({ level: 2, month: '2026-02' }, months)).toEqual({ level: 1 });
  });
});
