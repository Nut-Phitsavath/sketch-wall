import { existsSync } from 'node:fs';
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Manifest, Sketch } from '../shared/manifest';
import { makeImages } from './images';
import { parseFileName, sortSketches, stableId } from './parse';
import { assertUniqueIds, planSync, type DriveFile, type Skipped } from './plan';

export interface DriveClient { list(folderId: string): Promise<DriveFile[]>; download(id: string): Promise<Buffer> }

export async function runSync(opts: { client: DriveClient; folderId: string; publicDir: string; now?: Date }) {
  const { client, folderId, publicDir } = opts;
  const mPath = join(publicDir, 'manifest.json'), imgDir = join(publicDir, 'img');
  const prev: Manifest | null = existsSync(mPath) ? JSON.parse(await readFile(mPath, 'utf8')) : null;

  const files = await client.list(folderId);
  const has = (id: string) => existsSync(join(imgDir, 'w', `${id}.webp`)) && existsSync(join(imgDir, 'f', `${id}.webp`));
  const plan = planSync(prev, files, has);

  // everything that can fail (downloads, decoding) happens before the manifest or old images are touched
  const fresh: Sketch[] = [];
  for (const f of plan.process) {
    const id = stableId(f.id), { date, title } = parseFileName(f.name)!;
    const { w, h } = await makeImages(await client.download(f.id), imgDir, id);
    fresh.push({ id, driveId: f.id, title, date, created: f.createdTime, modified: f.modifiedTime, name: f.name,
      note: f.description?.trim() ?? '', w, h, wall: `img/w/${id}.webp`, full: `img/f/${id}.webp` });
  }
  const sketches = sortSketches([...plan.keep, ...fresh]);
  assertUniqueIds(sketches.map(s => s.id));

  for (const id of plan.removedIds) {
    await rm(join(imgDir, 'w', `${id}.webp`), { force: true });
    await rm(join(imgDir, 'f', `${id}.webp`), { force: true });
  }
  const changed = JSON.stringify(sketches) !== JSON.stringify(prev?.sketches ?? null);
  const manifest: Manifest = changed ? { generated: (opts.now ?? new Date()).toISOString(), sketches } : prev!;
  if (changed) {
    await mkdir(publicDir, { recursive: true });
    await writeFile(mPath, JSON.stringify(manifest, null, 2) + '\n');
  }
  return { changed, manifest, skipped: plan.skipped as Skipped[] };
}

async function main() {
  const folderId = process.env.DRIVE_FOLDER_ID, key = process.env.GDRIVE_KEY;
  if (!folderId || !key) throw new Error('DRIVE_FOLDER_ID and GDRIVE_KEY must be set');
  const { driveClient } = await import('./drive');
  const r = await runSync({ client: driveClient(key), folderId, publicDir: 'public' });
  for (const s of r.skipped) console.warn(`skipped: ${s.name} (${s.reason})`);
  console.log(`${r.manifest.sketches.length} sketches, changed=${r.changed}`);
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `changed=${r.changed}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(e => { console.error(e); process.exit(1); });
}
