import { createHash } from 'node:crypto';
import type { Sketch } from '../shared/manifest';
import type { DriveFile } from './plan';

export const ACCEPTED = /\.(jpe?g|png|webp|hei[cf])$/i;

const NAME = /^(\d{4})-(\d{2})-(\d{2})(?:\s+(.*))?$/;

export function parseFileName(name: string): { date: string; title: string } | null {
  const base = name.replace(/\.[^.]+$/, '');
  const m = NAME.exec(base);
  if (!m) return null;
  const [, y, mo, d, rest] = m;
  const t = new Date(Date.UTC(+y, +mo - 1, +d));
  if (t.getUTCFullYear() !== +y || t.getUTCMonth() !== +mo - 1 || t.getUTCDate() !== +d) return null;
  return { date: `${y}-${mo}-${d}`, title: rest?.trim() || 'untitled' };
}

export function stableId(driveId: string): string {
  return createHash('sha1').update(driveId).digest('hex').slice(0, 8);
}

export function sortSketches<T extends Pick<Sketch, 'date' | 'created' | 'name'>>(list: T[]): T[] {
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...list].sort((a, b) => cmp(a.date, b.date) || cmp(a.created, b.created) || cmp(a.name, b.name));
}

// names phones and cameras give photos; they say nothing about the sketch, so they show as "untitled"
const CAMERA_NAME = /^(img|pxl|dsc|dcim|mvimg|photo|image|screenshot)[\s_-]*\d/i;

/**
 * When the sketch was drawn and what it's called. A date at the start of the file name wins;
 * otherwise the date the photo was taken (Drive reads it from the photo), otherwise the upload day.
 */
export function sketchDate(f: DriveFile): { date: string; title: string } {
  const named = parseFileName(f.name);
  if (named) return named;
  const base = f.name.replace(/\.[^.]+$/, '').trim();
  const title = !base || CAMERA_NAME.test(base) ? 'untitled' : base;
  const taken = f.imageMediaMetadata?.time?.slice(0, 10).replace(/:/g, '-'); // "2026:11:20 14:03:11"
  const date = taken && parseFileName(`${taken}.jpg`) ? taken : f.createdTime.slice(0, 10);
  return { date, title };
}
