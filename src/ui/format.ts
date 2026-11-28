import { MONTH_NAMES } from '../data';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "Mar 2026" */
export const fmtMonth = (k: string) => `${cap(MONTH_NAMES[+k.slice(5, 7) - 1].slice(0, 3))} ${k.slice(0, 4)}`;
/** "March 2026" */
export const fmtMonthLong = (k: string) => `${cap(MONTH_NAMES[+k.slice(5, 7) - 1])} ${k.slice(0, 4)}`;
/** "2 March 2026" */
export const fmtDate = (d: string) => `${+d.slice(8, 10)} ${fmtMonthLong(d)}`;
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
