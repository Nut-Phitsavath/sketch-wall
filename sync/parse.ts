import { createHash } from 'node:crypto';
import type { Sketch } from '../shared/manifest';

export const ACCEPTED = /\.(jpe?g|png|webp)$/i;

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
