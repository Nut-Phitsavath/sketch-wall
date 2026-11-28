export interface Zoom { s: number; x: number; y: number }
type Size = { w: number; h: number };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Zoom by f around (ox, oy), measured from the stage centre, keeping that point under the cursor. Scale 1–8. */
export function zoomAt(z: Zoom, f: number, ox: number, oy: number): Zoom {
  const s = clamp(z.s * f, 1, 8), k = s / z.s;
  return { s, x: ox - (ox - z.x) * k + 0, y: oy - (oy - z.y) * k + 0 }; // + 0 turns -0 into 0
}

/** At scale 1 the image sits centred; zoomed, it can't be dragged more than 40px past its own edge. */
export function clampZoom(z: Zoom, img: Size, stage: Size): Zoom {
  const s = clamp(z.s, 1, 8);
  if (s === 1) return { s, x: 0, y: 0 };
  const mx = Math.max(0, (img.w * s - stage.w) / 2 + 40), my = Math.max(0, (img.h * s - stage.h) / 2 + 40);
  return { s, x: clamp(z.x, -mx, mx), y: clamp(z.y, -my, my) };
}
