// Dev only: fills fixture-public/ (git-ignored, served by `vite --mode fixture`) with generated "sketches" so the site can run without Drive.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Manifest, Sketch } from '../shared/manifest';
import { makeImages } from './images';
import { makeOg } from './og';
import { sortSketches, stableId } from './parse';

function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// loose graphite scribbles on off-white paper
function svg(w: number, h: number, r: () => number) {
  const paths: string[] = [];
  const cx = w / 2, cy = h / 2;
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = r() * Math.min(w, h) * 0.32;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 1.2;
    const c = () => `${(x + (r() - 0.5) * w * 0.35).toFixed(0)} ${(y + (r() - 0.5) * h * 0.35).toFixed(0)}`;
    paths.push(`<path d="M${x.toFixed(0)} ${y.toFixed(0)} Q${c()} ${c()}" stroke="#26262a" stroke-opacity="${(0.25 + r() * 0.6).toFixed(2)}" stroke-width="${(1 + r() * 3).toFixed(1)}" fill="none" stroke-linecap="round"/>`);
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#fbfbf8"/>${paths.join('')}</svg>`);
}

const TITLES = ['two-minute gestures', 'hands from life', 'loomis heads', 'cafe crowd', 'shoe study', 'skull, three angles', 'plant on the sill', 'bus stop people', 'drapery', 'cat asleep', 'mug and spoon', 'self portrait'];
// per month: how many sketches (Jan left empty on purpose so the gap shows)
const PLAN: [string, number][] = [['2025-11', 4], ['2025-12', 7], ['2026-01', 0], ['2026-02', 3], ['2026-03', 14], ['2026-04', 9]];

async function main() {
  const r = rng(7), pub = 'fixture-public';
  await rm(join(pub, 'img'), { recursive: true, force: true });
  const sketches: Sketch[] = [];
  let n = 0;
  for (const [month, count] of PLAN) {
    for (let i = 0; i < count; i++, n++) {
      const day = String(1 + Math.floor(r() * 27)).padStart(2, '0'), date = `${month}-${day}`;
      const portrait = r() < 0.65, w = portrait ? 900 : 1200, h = portrait ? 1200 : 860;
      const driveId = `fixture-${n}`, id = stableId(driveId);
      const size = await makeImages(await import('sharp').then(s => s.default(svg(w, h, r)).png().toBuffer()), join(pub, 'img'), id);
      const created = `${date}T${String(8 + i).padStart(2, '0')}:00:00Z`;
      sketches.push({ id, driveId, title: TITLES[n % TITLES.length], date, created, modified: created, name: `${date} ${TITLES[n % TITLES.length]}.png`,
        note: n % 3 === 0 ? '2B graphite, 20 min' : '', ...size, wall: `img/w/${id}.webp`, full: `img/f/${id}.webp` });
    }
  }
  const m: Manifest = { generated: new Date().toISOString(), sketches: sortSketches(sketches) };
  await writeFile(join(pub, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
  await makeOg(m.sketches, pub);
  await mkdir('tests/fixtures/empty', { recursive: true });
  await writeFile('tests/fixtures/empty/manifest.json', JSON.stringify({ generated: m.generated, sketches: [] }, null, 2) + '\n');
  console.log(`fixture: ${sketches.length} sketches`);
}

main().catch(e => { console.error(e); process.exit(1); });
