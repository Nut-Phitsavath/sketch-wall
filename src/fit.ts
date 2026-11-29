import { LINE_Y, PER_COL, ROW_GAP, TAG_H, TOP, type MonthBlock } from './layout';

/** hudFrac / topFrac: share of the screen height covered by the bottom strip / the title cards. */
export interface Viewport { aspect: number; tanHalfFov: number; hudFrac: number; topFrac: number }
export interface View { dist: number; cy: number; halfW: number; min: number; max: number }

export const FULL_BOT = TOP - PER_COL * (0.9 + TAG_H + ROW_GAP) - 0.2;
export const MIN_BOT = TOP - 1.7;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Frame the wall from the year lettering down to botY, inside the band the HUD leaves free. */
export function fit(botY: number, vp: Viewport, total: number): View {
  // top of the small year label (was +1.9 for the big heading)
  const topY = LINE_Y + 0.9, hud = Math.min(0.4, vp.hudFrac), top = Math.min(0.3, vp.topFrac);
  // a tall phone still shows ~5.4 units across (two or three months), not one sketch
  const span = Math.max((topY - botY) / (1 - hud - top), (2 * 2.7) / vp.aspect);
  const dist = span / 2 / vp.tanHalfFov;
  const cy = (topY + botY) / 2 - ((hud - top) * span) / 2;
  const halfW = dist * vp.tanHalfFov * vp.aspect;
  const leftEdge = vp.aspect < 1 ? 0.9 : -0.8; // phones start right at the first month
  let min = halfW + leftEdge, max = total - halfW + Math.min(0.6, halfW * 0.2);
  if (min > max) min = max = total / 2;
  return { dist, cy, halfW, min, max };
}

/** The closest zoom at which every month on screen fits top to bottom; tried closest-first so it can't oscillate. */
export function needBottom(x: number, vp: Viewport, blocks: MonthBlock[], total: number): number {
  for (let b = MIN_BOT; b > FULL_BOT; b -= 0.25) {
    const v = fit(b, vp, total), cx = clamp(x, v.min, v.max);
    const lows = blocks.filter(m => m.n && m.end > cx - v.halfW && m.start < cx + v.halfW).map(m => m.low - 0.3);
    if (Math.min(MIN_BOT, ...lows) >= b) return b;
  }
  return FULL_BOT;
}

/** How far to move a box (centre x,y, half sizes hw,hh) so it sits inside rect r; the top wins if it is too tall. */
export function keepInView(x: number, y: number, hw: number, hh: number, r: { l: number; r: number; t: number; b: number }) {
  const dx = x - hw < r.l ? r.l - (x - hw) : x + hw > r.r ? r.r - (x + hw) : 0;
  let dy = y - hh < r.b ? r.b - (y - hh) : 0;
  if (y + hh + dy > r.t) dy = r.t - (y + hh);
  return { dx, dy };
}
