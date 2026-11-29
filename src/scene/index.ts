import * as THREE from 'three';
import type { Manifest } from '../../shared/manifest';
import { buildMonths, numberOf } from '../data';
import { fit, keepInView, needBottom, type View, type Viewport } from '../fit';
import { LINE_Y, layoutWall } from '../layout';
import type { Route } from '../router';
import { showcase } from '../showcase';
import { FRAMED, fitCaption, makePiece, updateDetail, updateTextures, type Piece } from './pieces';
import { setMaxAniso } from './textures';
import { buildWall } from './wall';

export interface Scene {
  setRoute(r: Route): void;
  /** Free screen rectangle (px) the month grid may fill at level 2. */
  setBand(px: { l: number; r: number; t: number; b: number }): void;
  setReducedMotion(on: boolean): void;
  step(dir: 1 | -1): void;
  jumpToYear(y: string): void;
  /** The month with sketches closest to the middle of the screen (Enter opens it). */
  centreMonth(): string | null;
  /** Test hook: a sketch's current scale and the image its paper shows. */
  detail(id: string): { scale: number; src: string } | null;
  /** Where a month name or sketch currently is on screen (test hook and focus helpers). */
  screenOf(t: { month?: string; id?: string }): { x: number; y: number } | null;
}

export interface SceneOpts {
  go(r: Route): void;
  /** Pixels the title cards cover at the top and the strip covers at the bottom. */
  hud(): { top: number; bottom: number };
}

const D2 = 6.2, SZ = 0.9, FOV = 36, PEEK = 2.5;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createScene(canvas: HTMLCanvasElement, manifest: Manifest, opts: SceneOpts): Scene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  setMaxAniso(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3e4d42);
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.05, 200);
  // kept low so white paper never bleaches the pencil (intensities ×π match the prototype's legacy lighting)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c2b4, 0.72 * Math.PI));
  const sun = new THREE.DirectionalLight(0xffffff, 0.22 * Math.PI); scene.add(sun, sun.target);

  const months = buildMonths(manifest.sketches), nums = numberOf(manifest.sketches);
  const { placed, blocks, total, end } = layoutWall(months);
  const wall = buildWall(blocks, end, total); scene.add(wall.group);
  const byId = new Map(manifest.sketches.map(s => [s.id, s]));
  const pieces: Piece[] = placed.map(p => makePiece(byId.get(p.id)!, p, nums.get(p.id)!));
  for (const it of pieces) scene.add(it.g);
  const meshes = pieces.map(it => it.m);

  const brackets = new THREE.Group(); scene.add(brackets);
  const bracketMat = new THREE.MeshBasicMaterial({ color: 0xd8b56a, transparent: true, opacity: 0.9, depthWrite: false });
  let bracketKey = '';
  function setBrackets(key: string, x = 0, y = 0, z = 0, w = 0, h = 0) {
    brackets.visible = !!key;
    if (!key) { bracketKey = ''; return; }
    brackets.position.set(x, y, z);
    if (key === bracketKey) return;
    bracketKey = key;
    brackets.children.forEach(c => (c as THREE.Mesh).geometry.dispose()); brackets.clear();
    const L = Math.min(0.3, Math.min(w, h) * 0.22), t = 0.024, hw = w / 2, hh = h / 2;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(L, t), bracketMat); a.position.set(sx * (hw - L / 2), sy * hh, 0);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(t, L), bracketMat); b.position.set(sx * hw, sy * (hh - L / 2), 0);
      brackets.add(a, b);
    }
  }

  const S = {
    route: { level: 1 } as Route, cx: 0, cxT: 0, par: { x: 0, y: 0 }, bot: 0,
    hoverMonth: null as string | null, hover: null as Piece | null,
    reduce: matchMedia('(prefers-reduced-motion: reduce)').matches,
    band: null as { l: number; r: number; t: number; b: number } | null,
  };
  let view: View = { dist: 10, cy: 0, halfW: 5, min: 0, max: 0 };
  const cam2 = { x: 0, y: 0.5 };
  const month = () => (S.route.level >= 2 ? (S.route as { month: string }).month : null);

  const vp = (): Viewport => {
    const h = opts.hud();
    return { aspect: camera.aspect, tanHalfFov: Math.tan(THREE.MathUtils.degToRad(FOV / 2)), hudFrac: h.bottom / innerHeight, topFrac: h.top / innerHeight };
  };
  function layoutCamera() {
    S.bot = needBottom(S.cx, vp(), blocks, total); view = fit(S.bot, vp(), total);
    S.cxT = clamp(S.cxT || view.min, view.min, view.max);
    if (!S.cx) S.cx = S.cxT;
  }

  function arrange() {
    for (const it of pieces) it.show = null;
    const k = month();
    if (!k || !S.band) return;
    const b = blocks.find(m => m.k === k)!;
    cam2.x = (b.start + b.end) / 2; cam2.y = 0.5;
    const L = pieces.filter(it => it.p.mk === k);
    const hh = (D2 - SZ) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)), hw = hh * camera.aspect;
    const wx = (px: number) => cam2.x + ((px / innerWidth) * 2 - 1) * hw, wy = (py: number) => cam2.y - ((py / innerHeight) * 2 - 1) * hh;
    const out = showcase(L.map(it => ({ w: it.p.w + FRAMED, h: it.p.h + FRAMED })), { x0: wx(S.band.l), x1: wx(S.band.r), y0: wy(S.band.t), y1: wy(S.band.b) });
    out?.forEach((c, i) => { L[i].show = c; });
  }

  // ---------- input ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), wp = new THREE.Vector3();
  const setRay = (x: number, y: number) => { ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); };
  function pick(): { month?: string; piece?: Piece } | null {
    const hit = ray.intersectObjects(meshes)[0];
    const it = hit && pieces.find(p => p.m === hit.object);
    if (S.route.level === 1) {
      if (it) return { month: it.p.mk, piece: it };
      if (ray.ray.intersectPlane(plane, wp) && wp.y > LINE_Y - 0.3 && wp.y < LINE_Y + 0.6) {
        const m = blocks.find(m => wp.x >= m.start - 0.05 && wp.x < m.end && m.n);
        if (m) return { month: m.k };
      }
      return null;
    }
    if (S.route.level === 2 && it?.show) return { piece: it };
    return null;
  }
  let down: { lx: number; moved: number; dx: number } | null = null;
  canvas.addEventListener('pointerdown', e => { down = { lx: e.clientX, moved: 0, dx: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { S.par.x = (e.clientX / innerWidth) * 2 - 1; S.par.y = (e.clientY / innerHeight) * 2 - 1; }
    if (!down) {
      setRay(e.clientX, e.clientY); const p = pick();
      // on the timeline, pointing at a sketch peeks it; the month marks only show when pointing at the month itself
      S.hover = p?.piece ?? null; S.hoverMonth = S.hover && S.route.level === 1 ? null : p?.month ?? null;
      canvas.style.cursor = p ? 'pointer' : S.route.level === 1 ? 'grab' : 'default';
      return;
    }
    const dx = e.clientX - down.lx; down.lx = e.clientX; down.moved += Math.abs(dx); down.dx += dx;
    if (S.route.level === 1 && down.moved > 6) {
      canvas.style.cursor = 'grabbing';
      S.cxT = clamp(S.cxT - dx * ((2 * view.halfW) / innerWidth), view.min, view.max);
      if (S.reduce) S.cx = S.cxT;
    }
  });
  canvas.addEventListener('pointerup', e => {
    const d = down; down = null; if (!d) return;
    const k = month();
    if (S.route.level === 2 && k && Math.abs(d.dx) > 90) {
      const L = blocks.filter(m => m.n), i = L.findIndex(m => m.k === k), t = L[i + (d.dx < 0 ? 1 : -1)];
      if (t) opts.go({ level: 2, month: t.k });
      return;
    }
    if (d.moved >= 6) return;
    setRay(e.clientX, e.clientY); const p = pick();
    if (p?.piece) {
      // touch has no hover: the first tap on a wall sketch peeks it, the second opens it
      if (S.route.level === 1 && e.pointerType !== 'mouse' && S.hover !== p.piece) { S.hover = p.piece; return; }
      opts.go({ level: 3, month: p.piece.p.mk, id: p.piece.s.id });
    } else if (p?.month) opts.go({ level: 2, month: p.month });
    else if (S.route.level === 2) opts.go({ level: 1 });
    else S.hover = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  // touch fires pointerleave right after every tap, which would cancel a tap-peek; only a mouse leaving clears it
  canvas.addEventListener('pointerleave', e => { if (!down && e.pointerType === 'mouse') { S.hover = null; S.hoverMonth = null; } });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (S.route.level !== 1) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    S.cxT = clamp(S.cxT + d * 0.008, view.min, view.max);
  }, { passive: false });
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    layoutCamera(); arrange();
  }
  addEventListener('resize', resize);

  // ---------- loop ----------
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), dPos = new THREE.Vector3(), dLook = new THREE.Vector3();
  let last = performance.now(), first = true, texClock = 0;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const rm = S.reduce, k = rm || first ? 1 : 1 - Math.exp(-dt * 3.6), kI = rm ? 1 : 1 - Math.exp(-dt * 5), kR = rm ? 1 : 1 - Math.exp(-dt * 9);
    S.cx += (S.cxT - S.cx) * k;
    if (S.route.level === 1 && blocks.length) {
      const want = needBottom(S.cxT, vp(), blocks, total);
      S.bot += (want - S.bot) * (rm ? 1 : 1 - Math.exp(-dt * 2.2));
      view = fit(S.bot, vp(), total); S.cxT = clamp(S.cxT, view.min, view.max);
    }
    if (S.route.level >= 2) { dPos.set(cam2.x, cam2.y, D2); dLook.set(cam2.x, cam2.y, 0); }
    else {
      const m = rm || matchMedia('(pointer: coarse)').matches ? 0 : 1; // parallax: desktop mouse only, never with reduced motion
      dPos.set(S.cx + S.par.x * 0.2 * m, view.cy - S.par.y * 0.12 * m, view.dist); dLook.set(S.cx, view.cy, 0);
    }
    camPos.lerp(dPos, k); look.lerp(dLook, k);
    camera.position.copy(camPos); camera.lookAt(look);
    sun.target.position.copy(look); sun.position.set(look.x - 4, look.y + 6, 8);

    const open = month();
    for (const [mk, ring] of wall.rings) {
      const mat = ring.material as THREE.MeshBasicMaterial, on = S.hoverMonth === mk || open === mk ? 1 : 0;
      mat.opacity += (on - mat.opacity) * kR;
    }
    const lvl2 = S.route.level >= 2;
    let seen: { l: number; r: number; t: number; b: number } | null = null;
    // the wall area the HUD leaves visible, at a peeked sketch's depth (computed once a frame, only while something peeks)
    const visible = () => seen ??= (() => {
      const h = opts.hud(), hh = (camPos.z - 0.41) * Math.tan(THREE.MathUtils.degToRad(FOV / 2)), hw = hh * camera.aspect, m = 0.08;
      return { l: look.x - hw + m, r: look.x + hw - m, t: look.y + hh * (1 - 2 * h.top / innerHeight) - m, b: look.y - hh * (1 - 2 * h.bottom / innerHeight) + m };
    })();
    for (const it of pieces) {
      const inShow = !!it.show;
      it.sh += ((inShow ? 1 : 0) - it.sh) * kI;
      it.dim += ((lvl2 && !inShow ? 1 : 0) - it.dim) * kI;
      it.lift += ((S.hover === it ? 1 : 0) - it.lift) * kI;
      const e = ease(clamp(it.sh, 0, 1)), w = it.p, s = it.show ?? it.last ?? { x: w.x, y: w.y, s: 1 };
      if (it.show) it.last = it.show;
      const peek = S.route.level === 1 ? it.lift : 0; // on the timeline, the pointed-at sketch grows in place
      // ...nudged so the grown sketch stays clear of the activity bar and the screen edges
      const nudge = peek > 0.001 ? keepInView(w.x, w.y, (w.w + FRAMED) * PEEK / 2, (w.h + FRAMED) * PEEK / 2, visible()) : { dx: 0, dy: 0 };
      it.g.position.set(w.x + (s.x - w.x) * e + nudge.dx * peek, w.y + (s.y - w.y) * e + nudge.dy * peek, 0.03 + (SZ - 0.03) * e + (rm ? 0 : Math.sin(e * Math.PI) * 0.6) + it.lift * 0.08 + peek * 0.3);
      const grow = 1 + (s.s - 1) * e;
      it.g.scale.setScalar(grow * (1 + (PEEK - 1) * peek));
      fitCaption(it, grow);
      it.g.rotation.z = w.rot * (1 - e);
      const b = 1 - 0.55 * it.dim; it.mat.color.setRGB(b, b, b * 0.99);
    }
    if (S.route.level === 2 && S.hover?.show) {
      const it = S.hover, sc = it.g.scale.x;
      setBrackets('p' + it.s.id, it.g.position.x, it.g.position.y, it.g.position.z + 0.02, (it.p.w + FRAMED) * sc + 0.14, (it.p.h + FRAMED) * sc + 0.14);
    } else if (S.route.level === 1 && S.hoverMonth) {
      const m = blocks.find(m => m.k === S.hoverMonth)!;
      setBrackets('m' + m.k, (m.start + m.end) / 2, (LINE_Y + 0.62 + m.low - 0.05) / 2, 0.2, m.end - m.start + 0.1, LINE_Y + 0.62 - m.low + 0.1);
    } else setBrackets('');

    if ((texClock -= dt) <= 0) {
      texClock = 0.25;
      updateTextures(pieces, lvl2 ? cam2.x : S.cx, view.halfW, new Set(pieces.filter(p => p.show)));
      updateDetail(pieces, S.route.level === 1 ? S.hover : null);
    }
    renderer.render(scene, camera);
    first = false;
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);

  const proj = new THREE.Vector3();
  return {
    setRoute(r) {
      S.route = r; S.hover = null; S.hoverMonth = null;
      if (r.level >= 2) {
        const b = blocks.find(m => m.k === (r as { month: string }).month);
        if (b) S.cxT = clamp((b.start + b.end) / 2, view.min, view.max); // returning to the timeline lands on this month
      }
      arrange();
    },
    setBand(px) { S.band = px; arrange(); },
    setReducedMotion(on) { S.reduce = on; },
    step(dir) { if (S.route.level === 1) S.cxT = clamp(S.cxT + dir * view.halfW * 0.6, view.min, view.max); },
    jumpToYear(y) {
      const b = blocks.find(m => m.k.startsWith(y));
      if (b) S.cxT = clamp(b.start + view.halfW - 2.4, view.min, view.max);
    },
    detail(id) {
      const it = pieces.find(p => p.s.id === id);
      // the full image is an ImageBitmap, which has no src
      return it ? { scale: it.g.scale.x, src: it.hi && it.mat.map === it.hi ? it.s.full : (it.mat.map?.image as HTMLImageElement | undefined)?.src ?? '' } : null;
    },
    centreMonth() {
      const dist = (b: { start: number; end: number }) => Math.abs((b.start + b.end) / 2 - S.cx);
      return blocks.filter(b => b.n).sort((a, b) => dist(a) - dist(b))[0]?.k ?? null;
    },
    screenOf(t) {
      if (t.id) {
        const it = pieces.find(p => p.s.id === t.id); if (!it) return null;
        proj.copy(it.g.position);
      } else if (t.month) {
        const ring = wall.rings.get(t.month); if (!ring) return null;
        proj.copy(ring.position);
      } else return null;
      proj.project(camera);
      return { x: ((proj.x + 1) / 2) * innerWidth, y: ((1 - proj.y) / 2) * innerHeight };
    },
  };
}
