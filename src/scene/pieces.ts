import * as THREE from 'three';
import type { Sketch } from '../../shared/manifest';
import { caption } from '../data';
import type { Placed } from '../layout';
import { MONO, MUTED, handTex, softShadow } from './textures';

export interface Piece {
  s: Sketch; p: Placed; g: THREE.Group; m: THREE.Mesh; cap: THREE.Mesh; mat: THREE.MeshStandardMaterial;
  sh: number; dim: number; lift: number;
  show: { x: number; y: number; s: number } | null; last: { x: number; y: number; s: number } | null;
  tex: THREE.Texture | null; loading: boolean;
  hi: THREE.Texture | null; hiLoading: boolean; // full-size image, only while peeked
}

// gallery hang: each sketch sits on a cream mat inside a thin gilt frame
const MAT = 0.045, FRAME = 0.02;
export const FRAMED = 2 * (MAT + FRAME); // extra width/height the frame adds around the art
const matMat = new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.95 });
const frameMat = new THREE.MeshStandardMaterial({ color: 0xc9a45c, roughness: 0.45, metalness: 0.3 });
let shadowTex: THREE.Texture | null = null;
const loader = new THREE.TextureLoader();
// the 2400px full image decodes off the main thread; TextureLoader decoded it mid-zoom and froze a frame
const bitmapLoader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' });

export function makePiece(s: Sketch, p: Placed, n: number): Piece {
  shadowTex ??= softShadow();
  const g = new THREE.Group(), b = MAT + FRAME;
  g.position.set(p.x, p.y, 0.03); // hung straight, so p.rot is not used
  const sh = new THREE.Mesh(new THREE.PlaneGeometry((p.w + 2 * b) * 1.18, (p.h + 2 * b) * 1.18), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false }));
  sh.position.set(0.02, -0.07, -0.025);
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 2 * b, p.h + 2 * b), frameMat); frame.position.z = -0.012;
  const mount = new THREE.Mesh(new THREE.PlaneGeometry(p.w + 2 * MAT, p.h + 2 * MAT), matMat); mount.position.z = -0.006;
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), mat);
  g.add(sh, frame, mount, m);
  const { tex, aspect } = handTex(caption(n, s.date), 80, { color: MUTED, font: MONO, track: 0.04 }), ch = 0.08;
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(ch * aspect, ch), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  cap.userData.w = ch * aspect;
  g.add(cap);
  const it: Piece = { s, p, g, m, cap, mat, sh: 0, dim: 0, lift: 0, show: null, last: null, tex: null, loading: false, hi: null, hiLoading: false };
  fitCaption(it, 1);
  return it;
}

/** Keep the date caption at its wall size while the month view enlarges the framed sketch by `grow`. */
export function fitCaption(it: Piece, grow: number) {
  const k = 1 / grow, b = MAT + FRAME;
  it.cap.scale.setScalar(k);
  it.cap.position.set(-it.p.w / 2 - b + (it.cap.userData.w * k) / 2 - 0.015 * k, -it.p.h / 2 - b - 0.05 * k, 0.006);
}

/** Load wall textures near the camera, drop them far away, so long walls stay light. */
export function updateTextures(pieces: Piece[], camX: number, halfW: number, force: Set<Piece>) {
  const near = halfW * 4, far = halfW * 12;
  for (const it of pieces) {
    const d = Math.abs(it.p.x - camX);
    if ((d < near || force.has(it)) && !it.tex && !it.loading) {
      it.loading = true;
      loader.load(it.s.wall, t => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        it.tex = t; it.loading = false; if (!it.hi) { it.mat.map = t; it.mat.needsUpdate = true; }
      }, undefined, () => {
        console.warn(`could not load ${it.s.wall}`);
        setTimeout(() => { it.loading = false; }, 15000); // retry later, not every frame
      });
    } else if (d > far && it.tex && !force.has(it)) {
      it.tex.dispose(); it.tex = null; it.mat.map = it.hi; it.mat.needsUpdate = true;
    }
  }
}


let detailTarget: Piece | null = null;
/** Swap in the full-size image for the one peeked sketch so pencil strokes stay crisp; drop it when the peek ends. */
export function updateDetail(pieces: Piece[], target: Piece | null) {
  detailTarget = target;
  for (const it of pieces) {
    if (it === target) {
      if (it.hi || it.hiLoading) continue;
      it.hiLoading = true;
      bitmapLoader.load(it.s.full, bmp => {
        it.hiLoading = false;
        if (detailTarget !== it) { bmp.close(); return; } // peek ended while loading
        const t = new THREE.Texture(bmp); t.needsUpdate = true;
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        it.hi = t; it.mat.map = t; it.mat.needsUpdate = true;
      }, undefined, () => console.warn(`could not load ${it.s.full}`)); // stays "loading": no retry every tick
    } else if (it.hi) {
      it.hi.dispose(); it.hi = null; it.mat.map = it.tex; it.mat.needsUpdate = true;
    }
  }
}
