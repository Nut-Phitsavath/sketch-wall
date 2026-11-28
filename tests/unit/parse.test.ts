import { describe, expect, it } from 'vitest';
import { parseFileName, stableId, sortSketches } from '../../sync/parse';

describe('parseFileName', () => {
  it('reads date and title', () => {
    expect(parseFileName('2026-03-02 two-minute gestures.jpg')).toEqual({ date: '2026-03-02', title: 'two-minute gestures' });
  });
  it('keeps inner spaces, trims the ends, ignores extension case', () => {
    expect(parseFileName('2026-03-02  extra  spaces.JPG')).toEqual({ date: '2026-03-02', title: 'extra  spaces' });
  });
  it('keeps dots inside the title', () => {
    expect(parseFileName('2026-03-02 v1.2 study.png')).toEqual({ date: '2026-03-02', title: 'v1.2 study' });
  });
  it('falls back to untitled', () => {
    expect(parseFileName('2026-03-02.jpg')).toEqual({ date: '2026-03-02', title: 'untitled' });
  });
  it('rejects impossible dates and names without a date', () => {
    expect(parseFileName('2026-02-30 x.jpg')).toBeNull();
    expect(parseFileName('IMG_2041.jpg')).toBeNull();
    expect(parseFileName('2026-03-02x.jpg')).toBeNull();
  });
});

describe('stableId', () => {
  it('is 8 hex chars and deterministic', () => {
    expect(stableId('1AbC')).toMatch(/^[0-9a-f]{8}$/);
    expect(stableId('1AbC')).toBe(stableId('1AbC'));
    expect(stableId('1AbC')).not.toBe(stableId('1AbD'));
  });
});

describe('sortSketches', () => {
  it('orders by date, then created time, then name', () => {
    const out = sortSketches([
      { date: '2026-03-02', created: '2026-03-03T10:00Z', name: 'b' },
      { date: '2026-03-02', created: '2026-03-03T09:00Z', name: 'c' },
      { date: '2026-03-01', created: '2026-03-09T00:00Z', name: 'a' },
      { date: '2026-03-02', created: '2026-03-03T09:00Z', name: 'b2' },
    ]);
    expect(out.map(s => s.name)).toEqual(['a', 'b2', 'c', 'b']);
  });
});
