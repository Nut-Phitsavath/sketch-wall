import { describe, expect, it } from 'vitest';
import type { Manifest, Sketch } from '../../shared/manifest';
import { assertUniqueIds, planSync, type DriveFile } from '../../sync/plan';
import { stableId } from '../../sync/parse';

const file = (id: string, name: string, extra: Partial<DriveFile> = {}): DriveFile =>
  ({ id, name, createdTime: '2026-03-02T10:00:00Z', modifiedTime: '2026-03-02T10:00:00Z', ...extra });

const sketchOf = (f: DriveFile, title: string, date: string): Sketch => ({
  id: stableId(f.id), driveId: f.id, title, date, created: f.createdTime, modified: f.modifiedTime,
  name: f.name, note: '', w: 100, h: 200, wall: `img/w/${stableId(f.id)}.webp`, full: `img/f/${stableId(f.id)}.webp`,
});

const a = file('A', '2026-03-02 gestures.jpg');
const prev: Manifest = { generated: 'x', sketches: [sketchOf(a, 'gestures', '2026-03-02')] };
const all = () => true;

describe('planSync', () => {
  it('keeps an unchanged file without re-processing', () => {
    const r = planSync(prev, [a], all);
    expect(r.process).toEqual([]);
    expect(r.keep.map(s => s.id)).toEqual([stableId('A')]);
  });
  it('refreshes title, date and note on a rename without re-downloading', () => {
    const renamed = { ...a, name: '2026-03-04 new name.jpg', description: '2B, 20 min' };
    const r = planSync(prev, [renamed], all);
    expect(r.process).toEqual([]);
    expect(r.keep[0]).toMatchObject({ title: 'new name', date: '2026-03-04', note: '2B, 20 min', name: renamed.name, w: 100, h: 200 });
  });
  it('re-processes a file whose modifiedTime changed', () => {
    const r = planSync(prev, [{ ...a, modifiedTime: '2026-03-05T00:00:00Z' }], all);
    expect(r.process.map(f => f.id)).toEqual(['A']);
    expect(r.keep).toEqual([]);
  });
  it('re-processes when the cached images are gone', () => {
    const r = planSync(prev, [a], () => false);
    expect(r.process.map(f => f.id)).toEqual(['A']);
  });
  it('processes new files and lists removed ids', () => {
    const b = file('B', '2026-03-03 hands.png');
    const r = planSync(prev, [b], all);
    expect(r.process.map(f => f.id)).toEqual(['B']);
    expect(r.removedIds).toEqual([stableId('A')]);
  });
  it('skips bad files with a reason', () => {
    const r = planSync(null, [file('1', 'IMG_1.jpg'), file('2', '2026-03-02 x.heic'), file('3', 'notes.txt')], all);
    expect(r.process.map(f => f.name)).toEqual(['IMG_1.jpg']); // no date in the name is fine now
    expect(r.skipped).toEqual([
      { name: '2026-03-02 x.heic', reason: 'HEIC not supported' },
      { name: 'notes.txt', reason: 'not an image' },
    ]);
  });
});

describe('assertUniqueIds', () => {
  it('throws on a collision', () => {
    expect(() => assertUniqueIds(['a', 'b', 'a'])).toThrow('id collision: a');
    expect(() => assertUniqueIds(['a', 'b'])).not.toThrow();
  });
});
