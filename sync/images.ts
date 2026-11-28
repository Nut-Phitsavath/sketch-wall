import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const SIZES = [{ dir: 'w', edge: 640, quality: 80 }, { dir: 'f', edge: 2400, quality: 88 }];

/** Writes <imgDir>/w/<id>.webp and <imgDir>/f/<id>.webp; returns the full image size. */
export async function makeImages(input: Buffer, imgDir: string, id: string): Promise<{ w: number; h: number }> {
  // rotate first so phone photos come out upright and the sizes refer to the upright image
  const upright = await sharp(input).rotate().toBuffer();
  let full = { w: 0, h: 0 };
  for (const s of SIZES) {
    await mkdir(join(imgDir, s.dir), { recursive: true });
    const info = await sharp(upright)
      .resize({ width: s.edge, height: s.edge, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: s.quality })
      .toFile(join(imgDir, s.dir, `${id}.webp`));
    if (s.dir === 'f') full = { w: info.width, h: info.height };
  }
  return full;
}
