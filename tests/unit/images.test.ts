import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { makeImages } from '../../sync/images';

const jpeg = (w: number, h: number, orientation?: number) => {
  const img = sharp({ create: { width: w, height: h, channels: 3, background: '#fff' } }).jpeg();
  return (orientation ? img.withMetadata({ orientation }) : img).toBuffer();
};
const dims = async (p: string) => { const m = await sharp(p).metadata(); return [m.width, m.height, m.format]; };

describe('makeImages', () => {
  it('rotates from EXIF orientation before resizing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-'));
    expect(await makeImages(await jpeg(300, 100, 6), dir, 'abc')).toEqual({ w: 100, h: 300 });
    expect(await dims(join(dir, 'f/abc.webp'))).toEqual([100, 300, 'webp']);
  });
  it('caps the full image at 2400 and the wall image at 640', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-'));
    expect(await makeImages(await jpeg(4000, 3000), dir, 'big')).toEqual({ w: 2400, h: 1800 });
    expect(await dims(join(dir, 'f/big.webp'))).toEqual([2400, 1800, 'webp']);
    expect(await dims(join(dir, 'w/big.webp'))).toEqual([640, 480, 'webp']);
  });
  it('never upscales', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-'));
    await makeImages(await jpeg(300, 100), dir, 's');
    expect(await dims(join(dir, 'w/s.webp'))).toEqual([300, 100, 'webp']);
  });
});
