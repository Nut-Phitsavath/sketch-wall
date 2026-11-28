import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import convert from 'heic-convert';
import sharp from 'sharp';

const SIZES = [{ dir: 'w', edge: 640, quality: 80 }, { dir: 'f', edge: 2400, quality: 88 }];

// HEIF brands an iPhone (or Android HEIC) photo starts with; AVIF uses the same container but sharp reads it natively
const HEIC_BRANDS = new Set(['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1']);

/** True for HEIC photos, judged by their contents, so a renamed '.jpg' that is really HEIC is still caught. */
export function isHeic(buf: Buffer): boolean {
  return buf.length > 12 && buf.toString('latin1', 4, 8) === 'ftyp' && HEIC_BRANDS.has(buf.toString('latin1', 8, 12));
}

/** Writes <imgDir>/w/<id>.webp and <imgDir>/f/<id>.webp; returns the full image size. */
export async function makeImages(input: Buffer, imgDir: string, id: string): Promise<{ w: number; h: number }> {
  // sharp's prebuilt binary can't decode HEIC, so iPhone photos go through a pure-JS converter first
  if (isHeic(input)) input = Buffer.from(await convert({ buffer: input, format: 'JPEG', quality: 0.95 }));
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
