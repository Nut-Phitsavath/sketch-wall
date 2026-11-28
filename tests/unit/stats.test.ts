import { describe, expect, it } from 'vitest';
import { dayCounts, stats } from '../../src/stats';
import { sk } from './helpers';

describe('stats', () => {
  it('finds the longest run of consecutive days', () => {
    const s = ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05'].map(d => sk(d));
    expect(stats(s, '2026-11-28').longestStreak).toBe(3);
  });
  it('counts a streak across a daylight-saving week and a month end', () => {
    const s = ['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31', '2026-04-01'].map(d => sk(d));
    expect(stats(s, '2026-11-28').longestStreak).toBe(5);
  });
  it('counts several sketches on one day once for the streak', () => {
    expect(stats([sk('2026-03-01'), sk('2026-03-01'), sk('2026-03-02')], '2026-11-28').longestStreak).toBe(2);
  });
  it('totals, this year and busiest month', () => {
    const s = [sk('2025-12-01'), sk('2026-02-01'), sk('2026-02-09'), sk('2026-03-01')];
    expect(stats(s, '2026-11-28')).toEqual({ total: 4, thisYear: 3, longestStreak: 1, busiestMonth: { k: '2026-02', n: 2 } });
  });
  it('is all zeros when empty', () => {
    expect(stats([], '2026-11-28')).toEqual({ total: 0, thisYear: 0, longestStreak: 0, busiestMonth: null });
  });
  it('counts per day', () => {
    expect([...dayCounts([sk('2026-03-01'), sk('2026-03-01'), sk('2026-03-04')])]).toEqual([['2026-03-01', 2], ['2026-03-04', 1]]);
  });
});
