import type { Month } from './data';

// wall geometry in world units (from the approved prototype)
// PER_COL 3 (was 5): shorter stacks let the camera come closer, so the art reads bigger (owner, 2026-11-28)
export const LINE_Y = 2.05, TOP = 1.6, PER_COL = 3, ROW_GAP = 0.2, TAG_H = 0.1;

export interface Jitter { h: number; rot: number; x: number; y: number; curl: number; tape: number }
export interface Placed { id: string; mk: string; x: number; y: number; w: number; h: number; rot: number }
export interface MonthBlock { k: string; start: number; end: number; n: number; low: number }

export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small hand-hung irregularity, seeded by the sketch id so it never shifts between deploys. */
export function jitter(id: string): Jitter {
  const r = rng(parseInt(id, 16) | 0);
  return { h: r(), rot: r(), x: r(), y: r(), curl: r(), tape: r() };
}

/** `end` is where the last month finishes (the "→ now" arrow goes after it); `total` is the wall length. */
export function layoutWall(months: Month[]): { placed: Placed[]; blocks: MonthBlock[]; total: number; end: number } {
  const placed: Placed[] = [], blocks: MonthBlock[] = [];
  let x = 1.4;
  for (const m of months) {
    const start = x;
    let low = TOP;
    if (m.sketches.length) {
      type Item = { id: string; w: number; h: number; j: Jitter };
      const cols: { items: Item[]; w: number }[] = [];
      for (const s of m.sketches) {
        const j = jitter(s.id), aspect = s.w / s.h;
        const h = (aspect < 1 ? 0.82 : 0.64) * (0.92 + j.h * 0.16), w = h * aspect;
        const col = cols.at(-1);
        if (col && col.items.length < PER_COL) { col.items.push({ id: s.id, w, h, j }); col.w = Math.max(col.w, w); }
        else cols.push({ items: [{ id: s.id, w, h, j }], w });
      }
      x += 0.3;
      for (const c of cols) {
        let y = TOP - c.items[0].j.y * 0.08;
        for (const it of c.items) {
          const cy = y - it.h / 2;
          placed.push({ id: it.id, mk: m.k, x: x + c.w / 2 + (it.j.x - 0.5) * 0.06, y: cy, w: it.w, h: it.h, rot: (it.j.rot - 0.5) * 0.05 });
          y -= it.h + TAG_H + ROW_GAP;
          low = Math.min(low, cy - it.h / 2 - TAG_H);
        }
        x += c.w + 0.4;
      }
      x += 0.3;
    } else x += 0.75;
    blocks.push({ k: m.k, start, end: x, n: m.sketches.length, low });
  }
  return { placed, blocks, total: x + 2.6, end: x };
}
