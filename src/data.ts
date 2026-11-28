import type { Sketch } from '../shared/manifest';

export interface Month { k: string; sketches: Sketch[] }

export const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export const MONTH_NAMES = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export const monthKey = (date: string) => date.slice(0, 7);
export function nextMonth(k: string): string {
  let y = +k.slice(0, 4), m = +k.slice(5, 7) + 1;
  if (m > 12) { m = 1; y++; }
  return `${y}-${String(m).padStart(2, '0')}`;
}

/** Every month from the first sketch to the last, empty ones included. Input must be in manifest order. */
export function buildMonths(s: Sketch[]): Month[] {
  if (!s.length) return [];
  const by = new Map<string, Sketch[]>();
  for (const x of s) { const k = monthKey(x.date); by.set(k, [...(by.get(k) ?? []), x]); }
  const out: Month[] = [], end = monthKey(s[s.length - 1].date);
  for (let k = monthKey(s[0].date); ; k = nextMonth(k)) {
    out.push({ k, sketches: by.get(k) ?? [] });
    if (k === end) return out;
  }
}

export function caption(n: number, date: string): string {
  return `${String(n).padStart(3, '0')} · ${MON[+date.slice(5, 7) - 1]} ${date.slice(8, 10)}`;
}

export const numberOf = (s: Sketch[]) => new Map(s.map((x, i) => [x.id, i + 1]));
