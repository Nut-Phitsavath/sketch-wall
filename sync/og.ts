import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp, { type OverlayOptions } from 'sharp';
import type { Sketch } from '../shared/manifest';

// The link-preview picture: the latest sketches hung in gilt frames on the sage wall, above the gilt timeline.
const W = 1200, H = 630, FRAME_H = 330, GAP = 40, INSET = 22, LINE_Y = 520;
const WORDMARK = join(import.meta.dirname, 'og-wordmark.png'); // pre-rendered in Libre Caslon Text: sharp can't load web fonts

export async function makeOg(sketches: Sketch[], publicDir: string) {
  const show = sketches.filter(s => existsSync(join(publicDir, s.wall))).slice(-5);
  // landscape sketches are wide: shrink the row to fit the margins, dropping the oldest (down to 3) rather than shrinking below 80%
  const rowAt = (fh: number) => show.reduce((a, s) => a + (fh - 2 * INSET) * s.w / s.h + 2 * INSET, 0) + GAP * Math.max(0, show.length - 1);
  while (show.length > 3 && (W - 112) / rowAt(FRAME_H) < 0.8) show.shift();
  const FH = Math.round(FRAME_H * Math.min(1, (W - 112) / (rowAt(FRAME_H) || 1))), ih = FH - 2 * INSET;
  const ws = show.map(s => Math.round(ih * s.w / s.h) + 2 * INSET);
  let x = Math.round((W - ws.reduce((a, b) => a + b, 0) - GAP * Math.max(0, show.length - 1)) / 2);
  const svg: string[] = [], imgs: OverlayOptions[] = [];
  for (let i = 0; i < show.length; i++) {
    const w = ws[i], y = 422 - FH + (i % 2) * 18;
    svg.push(`<rect x="${x}" y="${y + 14}" width="${w}" height="${FH}" fill="#08100a" opacity=".45" filter="url(#s)"/>`,
      `<rect x="${x}" y="${y}" width="${w}" height="${FH}" fill="#c9a45c"/><rect x="${x}" y="${y}" width="${w}" height="2" fill="#e2c47e"/>`,
      `<rect x="${x + 6}" y="${y + 6}" width="${w - 12}" height="${FH - 12}" fill="#f1ece0"/>`,
      `<rect x="${x + Math.round(w / 2) - 1}" y="${LINE_Y - 10}" width="2" height="20" fill="#d8b56a"/>`);
    const input = await sharp(join(publicDir, show[i].wall)).resize({ width: w - 2 * INSET, height: ih, fit: 'fill' }).toBuffer();
    imgs.push({ input, left: x + INSET, top: y + INSET });
    x += w + GAP;
  }
  for (let t = 40; t < W; t += 26) svg.push(`<rect x="${t}" y="${LINE_Y - 4}" width="1.5" height="8" fill="#d8b56a"/>`);
  const overlay = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="13"/></filter></defs>
<rect x="0" y="${LINE_Y}" width="${W}" height="2" fill="#d8b56a"/>${svg.join('')}</svg>`;

  await mkdir(publicDir, { recursive: true });
  await sharp({ create: { width: W, height: H, channels: 3, background: '#3e4d42' } })
    .composite([{ input: Buffer.from(overlay), left: 0, top: 0 }, ...imgs, { input: WORDMARK, left: 54, top: 550 }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toFile(join(publicDir, 'og.jpg'));
}
