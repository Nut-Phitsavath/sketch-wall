import { describe, expect, it } from 'vitest';
import { clampZoom, zoomAt } from '../../src/ui/zoom';

const stage = { w: 800, h: 600 };

describe('zoomAt', () => {
  it('zooming in at the centre keeps the image centred', () => {
    expect(zoomAt({ s: 1, x: 0, y: 0 }, 2, 0, 0)).toEqual({ s: 2, x: 0, y: 0 });
  });
  it('zooming in at a point keeps that point under the cursor', () => {
    const z = zoomAt({ s: 1, x: 0, y: 0 }, 2, 200, 100); // offsets from stage centre
    expect(z).toEqual({ s: 2, x: -200, y: -100 });
  });
  it('never zooms below 1 or above 8', () => {
    expect(zoomAt({ s: 1.2, x: 30, y: 30 }, 0.5, 0, 0).s).toBe(1);
    expect(zoomAt({ s: 6, x: 0, y: 0 }, 3, 0, 0).s).toBe(8);
  });
});

describe('clampZoom', () => {
  it('resets the pan at scale 1', () => {
    expect(clampZoom({ s: 1, x: 50, y: -20 }, { w: 400, h: 300 }, stage)).toEqual({ s: 1, x: 0, y: 0 });
  });
  it('keeps the zoomed image from being dragged off screen', () => {
    // image 400x300 at scale 4 = 1600x1200; may move (1600-800)/2+40 = 440 sideways
    expect(clampZoom({ s: 4, x: 9999, y: -9999 }, { w: 400, h: 300 }, stage)).toEqual({ s: 4, x: 440, y: -340 });
  });
});
