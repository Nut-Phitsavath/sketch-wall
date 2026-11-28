import type { Month } from './data';

export type Route = { level: 1 } | { level: 2; month: string } | { level: 3; month: string; id: string };

const RE = /^#(\d{4}-(?:0[1-9]|1[0-2]))(?:-([0-9a-f]{8}))?$/;

export function parseHash(h: string): Route {
  const m = RE.exec(h);
  if (!m) return { level: 1 };
  return m[2] ? { level: 3, month: m[1], id: m[2] } : { level: 2, month: m[1] };
}

export function toHash(r: Route): string {
  return r.level === 1 ? '' : r.level === 2 ? `#${r.month}` : `#${r.month}-${r.id}`;
}

/** Make a route point at something that exists: a moved sketch follows its new month, a gone one falls back. */
export function resolve(r: Route, months: Month[]): Route {
  if (r.level === 3) {
    const home = months.find(m => m.sketches.some(s => s.id === r.id));
    if (home) return home.k === r.month ? r : { level: 3, month: home.k, id: r.id };
  }
  if (r.level === 1) return r;
  return months.some(m => m.k === r.month && m.sketches.length) ? { level: 2, month: r.month } : { level: 1 };
}
