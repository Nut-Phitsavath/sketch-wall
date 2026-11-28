import * as THREE from 'three';
import { rng } from '../layout';

// Museum green: painted sage wall, gilt line work, cream lettering
export const SERIF = '"Libre Caslon Text", Georgia, serif', MONO = '"DM Mono", ui-monospace, monospace';
export const CREAM = '238,233,220', MUTED = '207,211,198', GOLD = '216,181,106';

let maxAniso = 1;
export const setMaxAniso = (n: number) => { maxAniso = n; };

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
};

export function canvasTex(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

/** Sage-green painted wall: fine roller texture, with a matching bump map. */
export function tonedPaper() {
  const [c, g] = canvas(512, 512), [b, h] = canvas(512, 512), r = rng(11);
  g.fillStyle = '#3e4d42'; g.fillRect(0, 0, 512, 512); h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const x = r() * 512, y = r() * 512, v = r(), s = 0.8 + r() * 1.6;
    g.fillStyle = v > 0.5 ? `rgba(120,140,124,${r() * 0.1})` : `rgba(20,30,24,${r() * 0.1})`; g.fillRect(x, y, s, s);
    h.fillStyle = v > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; h.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(20,30,24,${r() * 0.05})`; g.lineWidth = 0.6; g.beginPath();
    const x = r() * 512, y = r() * 512;
    g.moveTo(x, y); g.quadraticCurveTo(x + r() * 30 - 15, y + r() * 30 - 15, x + r() * 40 - 20, y + r() * 40 - 20); g.stroke();
  }
  const map = canvasTex(c), bump = canvasTex(b, false);
  for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** One repeatable thin gilt rule (timeline and ticks). */
export function pencilStroke() {
  const [c, g] = canvas(1024, 48);
  g.fillStyle = `rgba(${GOLD},.95)`; g.fillRect(0, 18, 1024, 12);
  const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function softShadow() {
  const [c, g] = canvas(128, 128);
  g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(22, 22, 84, 84);
  return canvasTex(c);
}

/** Thin gilt box drawn around a month name (the month highlight). */
export function redLoop() {
  const [c, g] = canvas(512, 220);
  g.strokeStyle = `rgba(${GOLD},.95)`; g.lineWidth = 5; g.strokeRect(12, 36, 488, 148);
  return canvasTex(c);
}

/** Crisp wall lettering, like vinyl gallery text; `track` is letter spacing in em. */
export function handTex(text: string, px: number, { color = CREAM, alpha = 0.95, font: face = SERIF, track = 0 } = {}) {
  const probe = canvas(1, 1)[1], font = `${px}px ${face}`, ls = `${track * px}px` as const;
  probe.font = font; probe.letterSpacing = ls;
  const pad = px * 0.25, w = Math.ceil(probe.measureText(text).width + pad * 2);
  const [c, g] = canvas(w, Math.ceil(px * 1.3));
  g.font = font; g.letterSpacing = ls; g.textBaseline = 'middle';
  g.fillStyle = `rgba(${color},${alpha})`; g.fillText(text, pad, c.height / 2);
  return { tex: canvasTex(c), aspect: c.width / c.height };
}

/** A flat mesh of hand lettering `h` world units tall; userData.w holds its width. */
export function handText(text: string, h: number, opts?: Parameters<typeof handTex>[2], px = 120) {
  const { tex, aspect } = handTex(text, px, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.userData.w = h * aspect;
  return m;
}
