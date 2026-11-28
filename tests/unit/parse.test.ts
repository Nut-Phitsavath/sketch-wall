import { describe, expect, it } from 'vitest';
import { parseFileName, sketchDate, stableId, sortSketches } from '../../sync/parse';
import type { DriveFile } from '../../sync/plan';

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

describe('sketchDate', () => {
  const file = (name: string, extra: Partial<DriveFile> = {}): DriveFile =>
    ({ id: 'x', name, createdTime: '2026-11-25T09:00:00Z', modifiedTime: '2026-11-25T09:00:00Z', ...extra });

  it('a date in the file name wins', () => {
    expect(sketchDate(file('2026-03-02 hands.jpg', { imageMediaMetadata: { time: '2026:11:20 10:00:00' } })))
      .toEqual({ date: '2026-03-02', title: 'hands' });
  });
  it('otherwise uses the date the photo was taken, and a camera name becomes untitled', () => {
    expect(sketchDate(file('IMG_5242.jpg', { imageMediaMetadata: { time: '2026:11:20 14:03:11' } })))
      .toEqual({ date: '2026-11-20', title: 'untitled' });
  });
  it('otherwise uses the upload date, and keeps a real name as the title', () => {
    expect(sketchDate(file('cafe people.png'))).toEqual({ date: '2026-11-25', title: 'cafe people' });
  });
  it('ignores a broken photo date', () => {
    expect(sketchDate(file('PXL_20261120.jpg', { imageMediaMetadata: { time: '0000:00:00 00:00:00' } })))
      .toEqual({ date: '2026-11-25', title: 'untitled' });
  });
});
