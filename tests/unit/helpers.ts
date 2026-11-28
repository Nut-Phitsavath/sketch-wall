import type { Sketch } from '../../shared/manifest';

let n = 0;
/** A manifest sketch for tests; portrait 3:4 unless w/h given. */
export function sk(date: string, extra: Partial<Sketch> = {}): Sketch {
  const id = (++n).toString(16).padStart(8, '0');
  return { id, driveId: `d${n}`, title: `t${n}`, date, created: `${date}T00:00:00Z`, modified: '', name: `${date} t${n}.jpg`,
    note: '', w: 900, h: 1200, wall: `img/w/${id}.webp`, full: `img/f/${id}.webp`, ...extra };
}
export const many = (date: string, count: number) => Array.from({ length: count }, () => sk(date));
