import { TAG_H } from './layout';

/** World-space rectangle; y0 is the top edge. */
export interface Band { x0: number; x1: number; y0: number; y1: number }

/** Grid that fills the band, choosing the column count that maximises total sketch area. */
export function showcase(items: { w: number; h: number }[], band: Band): { x: number; y: number; s: number }[] | null {
  const BW = band.x1 - band.x0, BH = band.y0 - band.y1, gap = Math.min(BW, BH) * 0.05, tag = TAG_H * 1.6;
  if (!items.length || BW <= 0 || BH <= 0) return null;
  let best: { c: number; cw: number; ch: number; area: number } | null = null;
  for (let c = 1; c <= items.length; c++) {
    const rows = Math.ceil(items.length / c), cw = (BW - gap * (c - 1)) / c, ch = (BH - gap * (rows - 1) - rows * tag) / rows;
    if (ch <= 0) continue;
    const area = items.reduce((s, it) => { const a = it.w / it.h, h = Math.min(ch, cw / a); return s + h * h * a; }, 0);
    if (!best || area > best.area) best = { c, cw, ch, area };
  }
  if (!best) return null;
  const { c, cw, ch } = best;
  return items.map((it, i) => {
    const r = Math.floor(i / c), inRow = Math.min(c, items.length - r * c), ci = i - r * c;
    const rowW = inRow * cw + (inRow - 1) * gap;
    return {
      x: band.x0 + (BW - rowW) / 2 + ci * (cw + gap) + cw / 2,
      y: band.y0 - r * (ch + gap + tag) - ch / 2,
      s: Math.min(ch / it.h, cw / it.w),
    };
  });
}
