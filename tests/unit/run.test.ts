import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { runSync, type DriveClient } from '../../sync/run';
import type { DriveFile } from '../../sync/plan';
import { stableId } from '../../sync/parse';

const png = () => sharp({ create: { width: 40, height: 80, channels: 3, background: '#fff' } }).png().toBuffer();

function fakeDrive(files: DriveFile[]) {
  const calls = { download: 0 };
  const client: DriveClient = {
    list: async () => files,
    download: async () => { calls.download++; return png(); },
  };
  return { client, calls, files };
}
const f = (id: string, name: string, created = '2026-03-02T10:00:00Z'): DriveFile =>
  ({ id, name, createdTime: created, modifiedTime: created });

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'sw-run-')); });
const manifestPath = () => join(dir, 'manifest.json');

describe('runSync', () => {
  it('first run writes both images and a sorted manifest', async () => {
    const d = fakeDrive([f('B', '2026-03-05 later.png'), f('A', '2026-03-02 first.jpg')]);
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.changed).toBe(true);
    expect(r.manifest.sketches.map(s => s.title)).toEqual(['first', 'later']);
    expect(r.manifest.sketches[0]).toMatchObject({ w: 40, h: 80, wall: `img/w/${stableId('A')}.webp` });
    expect(existsSync(join(dir, 'img/f', `${stableId('A')}.webp`))).toBe(true);
    expect(JSON.parse(readFileSync(manifestPath(), 'utf8')).sketches).toHaveLength(2);
  });

  it('an identical second run changes nothing and downloads nothing', async () => {
    const d = fakeDrive([f('A', '2026-03-02 first.jpg')]);
    await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    const before = readFileSync(manifestPath(), 'utf8');
    d.calls.download = 0;
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.changed).toBe(false);
    expect(d.calls.download).toBe(0);
    expect(readFileSync(manifestPath(), 'utf8')).toBe(before);
  });

  it('removing a file deletes its images', async () => {
    const d = fakeDrive([f('A', '2026-03-02 first.jpg'), f('B', '2026-03-05 later.png')]);
    await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    d.files.pop();
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.changed).toBe(true);
    expect(existsSync(join(dir, 'img/w', `${stableId('B')}.webp`))).toBe(false);
    expect(existsSync(join(dir, 'img/f', `${stableId('B')}.webp`))).toBe(false);
  });

  it('reports skipped files', async () => {
    const d = fakeDrive([f('A', 'notes.txt')]);
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.skipped).toEqual([{ name: 'notes.txt', reason: 'not an image' }]);
  });

  it('a failed download leaves the manifest untouched', async () => {
    const d = fakeDrive([f('A', '2026-03-02 first.jpg')]);
    await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    const before = readFileSync(manifestPath(), 'utf8');
    d.files.push(f('B', '2026-03-05 later.png'));
    d.client.download = async () => { throw new Error('drive 500'); };
    await expect(runSync({ client: d.client, folderId: 'x', publicDir: dir })).rejects.toThrow('drive 500');
    expect(readFileSync(manifestPath(), 'utf8')).toBe(before);
    expect(existsSync(join(dir, 'img/w', `${stableId('A')}.webp`))).toBe(true);
  });

  it('an unreadable image is skipped instead of blocking the sync', async () => {
    const d = fakeDrive([f('A', '2026-03-02 broken.jpg'), f('B', '2026-03-05 fine.png')]);
    d.client.download = async id => (id === 'A' ? Buffer.from('not an image') : png());
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.skipped).toHaveLength(1);
    expect(r.skipped[0].name).toBe('2026-03-02 broken.jpg');
    expect(r.skipped[0].reason).toMatch(/^could not read image \(.+\)$/); // the log says why
    expect(r.manifest.sketches.map(s => s.title)).toEqual(['fine']);
  });

  it('an image that breaks after an edit keeps its previous version', async () => {
    const d = fakeDrive([f('A', '2026-03-02 first.jpg')]);
    await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    d.files[0] = { ...d.files[0], modifiedTime: '2026-03-09T00:00:00Z' };
    d.client.download = async () => Buffer.from('garbage');
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r.changed).toBe(false);
    expect(r.manifest.sketches.map(s => s.title)).toEqual(['first']);
  });

  it('counts processed images so a rebuilt cache gets saved', async () => {
    const d = fakeDrive([f('A', '2026-03-02 first.jpg')]);
    expect((await runSync({ client: d.client, folderId: 'x', publicDir: dir })).processed).toBe(1);
    expect((await runSync({ client: d.client, folderId: 'x', publicDir: dir })).processed).toBe(0);
    rmSync(join(dir, 'img'), { recursive: true });
    const r = await runSync({ client: d.client, folderId: 'x', publicDir: dir });
    expect(r).toMatchObject({ changed: false, processed: 1 });
  });
});
