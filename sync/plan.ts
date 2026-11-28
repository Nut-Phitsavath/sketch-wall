import type { Manifest, Sketch } from '../shared/manifest';
import { ACCEPTED, parseFileName } from './parse';

export interface DriveFile { id: string; name: string; description?: string; createdTime: string; modifiedTime: string }
export interface Skipped { name: string; reason: string }

export function planSync(prev: Manifest | null, files: DriveFile[], hasImages: (id: string) => boolean) {
  const old = new Map((prev?.sketches ?? []).map(s => [s.driveId, s]));
  const keep: Sketch[] = [], process: DriveFile[] = [], skipped: Skipped[] = [];
  const seen = new Set<string>();
  for (const f of files) {
    if (/\.hei[cf]$/i.test(f.name)) { skipped.push({ name: f.name, reason: 'HEIC not supported' }); continue; }
    if (!ACCEPTED.test(f.name)) { skipped.push({ name: f.name, reason: 'not an image' }); continue; }
    const parsed = parseFileName(f.name);
    if (!parsed) { skipped.push({ name: f.name, reason: 'no valid date' }); continue; }
    seen.add(f.id);
    const o = old.get(f.id);
    if (o && o.modified === f.modifiedTime && hasImages(o.id)) {
      // a rename or new description only changes the text, not the pixels
      keep.push({ ...o, ...parsed, name: f.name, note: f.description?.trim() ?? '', created: f.createdTime });
    } else process.push(f);
  }
  const removedIds = [...old.values()].filter(s => !seen.has(s.driveId)).map(s => s.id);
  return { keep, process, removedIds, skipped };
}

export function assertUniqueIds(ids: string[]): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`id collision: ${id}`);
    seen.add(id);
  }
}
