import * as THREE from 'three';
import { MON } from '../data';
import { LINE_Y, rng, type MonthBlock } from '../layout';
import { RED, handText, hatch, pencilStroke, redLoop, tonedPaper } from './textures';

const basic = (map: THREE.Texture, opacity = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });

/** The toned wall, the timeline, month ticks/names, year headings and "→ now". Built once per page load. */
export function buildWall(blocks: MonthBlock[], end: number, total: number) {
  const group = new THREE.Group(), rings = new Map<string, THREE.Mesh>();
  const toned = tonedPaper();
  const W = total + 70, wallH = 16;
  toned.map.repeat.set(W / 3, wallH / 3); toned.bump.repeat.copy(toned.map.repeat);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W, wallH),
    new THREE.MeshStandardMaterial({ map: toned.map, bumpMap: toned.bump, bumpScale: 0.006, roughness: 1 }));
  wall.position.set(total / 2, -1, 0);
  group.add(wall);
  if (!blocks.length) return { group, rings };

  const stroke = pencilStroke(), loop = redLoop(), dr = rng(77);
  const startX = blocks[0].start;
  for (const [i, m] of blocks.entries()) {
    const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.03), basic(stroke));
    tick.rotation.z = Math.PI / 2 + (dr() - 0.5) * 0.12; tick.position.set(m.start, LINE_Y - 0.08, 0.01);
    const mon = +m.k.slice(5, 7);
    const lab = handText(MON[mon - 1], 0.36, { alpha: m.n ? 0.9 : 0.45 });
    lab.position.set(m.start + lab.userData.w / 2, LINE_Y + 0.27, 0.012);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(lab.userData.w * 1.35 + 0.12, 0.5), basic(loop, 0));
    ring.position.copy(lab.position); ring.position.z = 0.014; ring.rotation.z = (dr() - 0.5) * 0.1;
    rings.set(m.k, ring);
    group.add(tick, lab, ring);
    if (mon === 1 || i === 0) group.add(...yearMark(m.k.slice(0, 4), m.start));
  }
  // one long pencil line from before the first month to "now"
  const len = end + 0.3 - (startX - 2.5), lineTex = stroke.clone();
  lineTex.repeat.set(len / 3.2, 1); lineTex.needsUpdate = true;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.1), basic(lineTex));
  line.position.set((startX - 2.5 + end + 0.3) / 2, LINE_Y, 0.008);
  const arrow = handText('→ now', 0.42, { color: RED, alpha: 0.92 });
  arrow.position.set(end + 0.35 + arrow.userData.w / 2, LINE_Y + 0.02, 0.012);
  group.add(line, arrow);
  return { group, rings };
}

function yearMark(year: string, x: number) {
  const t = handText(year, 1.15, { chalk: true });
  t.position.set(x + t.userData.w / 2 - 0.05, LINE_Y + 1.12, 0.012);
  const h = new THREE.Mesh(new THREE.PlaneGeometry(t.userData.w * 0.85, 0.12), basic(hatch(year.length + +year)));
  h.position.set(x + t.userData.w / 2 - 0.05, LINE_Y + 0.58, 0.011);
  return [t, h];
}
