import type { Sketch } from '../shared/manifest';

export const DAY = 864e5;
export const toDay = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));

export function dayCounts(s: Sketch[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of s) m.set(x.date, (m.get(x.date) ?? 0) + 1);
  return m;
}

export function stats(s: Sketch[], today: string) {
  const days = [...dayCounts(s).keys()].map(toDay).sort((a, b) => a - b);
  let longestStreak = 0, run = 0;
  days.forEach((t, i) => { run = i && t - days[i - 1] === DAY ? run + 1 : 1; longestStreak = Math.max(longestStreak, run); });
  const perMonth = new Map<string, number>();
  for (const x of s) perMonth.set(x.date.slice(0, 7), (perMonth.get(x.date.slice(0, 7)) ?? 0) + 1);
  let busiestMonth: { k: string; n: number } | null = null;
  for (const [k, n] of perMonth) if (!busiestMonth || n > busiestMonth.n) busiestMonth = { k, n };
  return { total: s.length, thisYear: s.filter(x => x.date.startsWith(today.slice(0, 4))).length, longestStreak, busiestMonth };
}
