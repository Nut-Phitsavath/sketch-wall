import * as THREE from 'three';
import { rng } from '../layout';

export const HAND = '"Nanum Pen Script", "Segoe Print", cursive';
export const GRAPHITE = '38,38,42', RED = '184,50,42';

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

/** Grey toned drawing paper: tooth + faint fibres, with a matching bump map. */
export function tonedPaper() {
  const [c, g] = canvas(512, 512), [b, h] = canvas(512, 512), r = rng(11);
  g.fillStyle = '#c6c6c1'; g.fillRect(0, 0, 512, 512); h.fillStyle = '#808080'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const x = r() * 512, y = r() * 512, v = r(), s = 0.8 + r() * 1.6;
    g.fillStyle = v > 0.5 ? `rgba(235,235,230,${r() * 0.12})` : `rgba(80,80,78,${r() * 0.08})`; g.fillRect(x, y, s, s);
    h.fillStyle = v > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)'; h.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(90,90,88,${r() * 0.06})`; g.lineWidth = 0.6; g.beginPath();
    const x = r() * 512, y = r() * 512;
    g.moveTo(x, y); g.quadraticCurveTo(x + r() * 30 - 15, y + r() * 30 - 15, x + r() * 40 - 20, y + r() * 40 - 20); g.stroke();
  }
  const map = canvasTex(c), bump = canvasTex(b, false);
  for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

/** One repeatable, slightly wobbly pencil stroke (timeline and ticks). */
export function pencilStroke() {
  const [c, g] = canvas(1024, 48), r = rng(3);
  for (let pass = 0; pass < 3; pass++) {
    g.strokeStyle = `rgba(${GRAPHITE},${0.35 + r() * 0.3})`; g.lineWidth = 2.2 + r() * 2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 24 + (r() - 0.5) * 4);
    for (let x = 0; x <= 1024; x += 32) g.lineTo(x, 24 + Math.sin(x / 170 + pass) * 2.5 + (r() - 0.5) * 2);
    g.stroke();
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${GRAPHITE},${r() * 0.25})`; g.fillRect(r() * 1024, 20 + r() * 8, 1.5, 1); }
  const t = canvasTex(c); t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function softShadow() {
  const [c, g] = canvas(128, 128);
  g.filter = 'blur(9px)'; g.fillStyle = '#000'; g.fillRect(22, 22, 84, 84);
  return canvasTex(c);
}

/** Red-pencil loop drawn around a month name. */
export function redLoop() {
  const [c, g] = canvas(512, 220), r = rng(21);
  g.strokeStyle = `rgba(${RED},.85)`; g.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.lineWidth = 5 + r() * 2; g.beginPath();
    const st = -0.4 + r() * 0.3;
    for (let i = 0; i <= 72; i++) {
      const t = st + (i / 64) * 6.28, rx = 232 - pass * 8 + (r() - 0.5) * 4, ry = 88 - pass * 5 + (r() - 0.5) * 3;
      const x = 256 + Math.cos(t) * rx, y = 110 + Math.sin(t) * ry;
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }
  return canvasTex(c);
}

/** Hatched underline for a year heading. */
export function hatch(seed: number) {
  const [c, g] = canvas(512, 64), r = rng(seed);
  g.strokeStyle = `rgba(${GRAPHITE},.5)`; g.lineWidth = 2.2; g.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const x0 = 10 + i * 14 + (r() - 0.5) * 3; g.beginPath(); g.moveTo(x0, 54); g.lineTo(x0 + 18, 10 + r() * 6); g.stroke(); }
  return canvasTex(c);
}

/** Hand lettering: graphite with grain, optional white-charcoal highlight offset up-left. */
export function handTex(text: string, px: number, { color = GRAPHITE, alpha = 0.9, chalk = false } = {}) {
  const probe = canvas(1, 1)[1], font = `${px}px ${HAND}`; probe.font = font;
  const pad = px * 0.25, w = Math.ceil(probe.measureText(text).width + pad * 2);
  const [c, g] = canvas(w, Math.ceil(px * 1.2));
  g.font = font; g.textBaseline = 'middle';
  if (chalk) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText(text, pad - px * 0.03, c.height / 2 - px * 0.03); }
  g.fillStyle = `rgba(${color},${alpha})`; g.fillText(text, pad, c.height / 2);
  g.globalCompositeOperation = 'destination-out';
  const r = rng(text.length * 7 + px);
  for (let i = 0; i < (w * c.height) / 40; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.35})`; g.fillRect(r() * w, r() * c.height, 1.5, 1.5); }
  return { tex: canvasTex(c), aspect: c.width / c.height };
}

/** A flat mesh of hand lettering `h` world units tall; userData.w holds its width. */
export function handText(text: string, h: number, opts?: Parameters<typeof handTex>[2], px = 120) {
  const { tex, aspect } = handTex(text, px, opts);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * aspect, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.userData.w = h * aspect;
  return m;
}
