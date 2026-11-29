import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { makeOg } from '../../sync/og';
import { sk } from './helpers';

const wallImg = (dir: string, id: string, w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#000' } }).webp().toFile(join(dir, 'img/w', `${id}.webp`));

describe('makeOg', () => {
  it('draws a 1200×630 jpeg of the latest sketches', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-')); mkdirSync(join(dir, 'img/w'), { recursive: true });
    const list = [sk('2026-01-01'), sk('2026-01-02', { w: 1200, h: 860 }), sk('2026-01-03'), sk('2026-01-04'), sk('2026-01-05'), sk('2026-01-06')];
    for (const s of list) await wallImg(dir, s.id, s.w > s.h ? 640 : 480, s.w > s.h ? 459 : 640);
    await makeOg(list, dir);
    const out = sharp(join(dir, 'og.jpg')), m = await out.metadata();
    expect([m.width, m.height, m.format]).toEqual([1200, 630, 'jpeg']);
    // the black test sketches are on it: the middle of the picture is dark, the wall corner is sage
    const { data, info } = await out.raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => data[(y * info.width + x) * info.channels];
    const dark = Array.from({ length: 1200 }, (_, x) => px(x, 280)).filter(v => v < 40).length;
    expect(dark).toBeGreaterThan(600);
    expect(px(5, 5)).toBeGreaterThan(50);
  });
  it('draws the bare wall when there are no sketches, and skips missing images', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-'));
    await makeOg([], dir);
    expect((await sharp(join(dir, 'og.jpg')).metadata()).width).toBe(1200);
    await makeOg([sk('2026-01-01')], dir); // its wall image was never made
    expect((await sharp(join(dir, 'og.jpg')).metadata()).height).toBe(630);
  });
});
