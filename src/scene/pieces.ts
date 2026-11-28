import * as THREE from 'three';
import type { Sketch } from '../../shared/manifest';
import { caption } from '../data';
import { jitter, type Placed } from '../layout';
import { handTex, softShadow } from './textures';

export interface Piece {
  s: Sketch; p: Placed; g: THREE.Group; m: THREE.Mesh; mat: THREE.MeshStandardMaterial;
  sh: number; dim: number; lift: number;
  show: { x: number; y: number; s: number } | null; last: { x: number; y: number; s: number } | null;
  tex: THREE.Texture | null; loading: boolean;
  hi: THREE.Texture | null; hiLoading: boolean; // full-size image, only while peeked
}

const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe8dfc6, roughness: 0.9, transparent: true, opacity: 0.88 });
const tapeGeo = new THREE.PlaneGeometry(0.22, 0.075);
let shadowTex: THREE.Texture | null = null;
const loader = new THREE.TextureLoader();
// the 2400px full image decodes off the main thread; TextureLoader decoded it mid-zoom and froze a frame
const bitmapLoader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' });

/** Paper with a slight curl at the bottom; no constant motion. */
function paperGeo(w: number, h: number, id: string) {
  const j = jitter(id), wob = j.tape * 6.28;
  const geo = new THREE.PlaneGeometry(w, h, 14, 14), pos = geo.attributes.position, curl = 0.03 + j.curl * 0.05;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / (w / 2), v = pos.getY(i) / (h / 2), down = (1 - v) / 2;
    pos.setZ(i, curl * down * down * (0.45 + 0.55 * u * u) + 0.005 * Math.sin(u * 6 + wob) * Math.sin(v * 4 + wob * 0.7) + 0.01 * (1 - u * u) * (1 - v * v));
  }
  geo.computeVertexNormals();
  return geo;
}

export function makePiece(s: Sketch, p: Placed, n: number): Piece {
  shadowTex ??= softShadow();
  const j = jitter(s.id), g = new THREE.Group();
  g.position.set(p.x, p.y, 0.03); g.rotation.z = p.rot;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(p.w * 1.22, p.h * 1.22), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.3, depthWrite: false }));
  sh.position.set(0.035, -0.05, -0.025);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  const m = new THREE.Mesh(paperGeo(p.w, p.h, s.id), mat);
  g.add(sh, m);
  for (const side of [-1, 1]) {
    const t = new THREE.Mesh(tapeGeo, tapeMat);
    t.position.set(side * (p.w / 2 - 0.05), p.h / 2 - 0.035, 0.012); t.rotation.z = side * (-0.65 + (j.tape - 0.5) * 0.3);
    g.add(t);
  }
  const { tex, aspect } = handTex(caption(n, s.date), 80, { alpha: 0.85 }), ch = 0.085;
  const cap = new THREE.Mesh(new THREE.PlaneGeometry(ch * aspect, ch), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  cap.position.set(-p.w / 2 + (ch * aspect) / 2, -p.h / 2 - 0.06, 0.006);
  g.add(cap);
  return { s, p, g, m, mat, sh: 0, dim: 0, lift: 0, show: null, last: null, tex: null, loading: false, hi: null, hiLoading: false };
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
      }, undefined, () => console.warn(`could not load ${it.s.wall}`)); // stays "loading" so a missing file isn't retried every frame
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
