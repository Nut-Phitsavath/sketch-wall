import type { Sketch } from '../../shared/manifest';
import { MON, type Month } from '../data';
import type { Route } from '../router';
import { DAY, dayCounts, stats, toDay } from '../stats';
import { fmtMonth } from './format';

const $ = (id: string) => document.getElementById(id)!;
const GAP = 3; // px between cells, matches .heat gap
const daysIn = (k: string) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();

/** GitHub-style day grid + the four stats, in the always-visible bottom bar. Re-rendered on resize. */
export function renderActivity(sketches: Sketch[], months: Month[], go: (r: Route) => void) {
  const st = stats(sketches, new Date().toISOString().slice(0, 10)), year = new Date().getUTCFullYear();
  $('stats').innerHTML = `<span><b>${st.total}</b> sketches</span><span><b>${st.thisYear}</b> in ${year}</span>`
    + `<span>longest streak <b>${st.longestStreak}</b> ${st.longestStreak === 1 ? 'day' : 'days'}</span>`
    + (st.busiestMonth ? `<span>busiest <b>${fmtMonth(st.busiestMonth.k)}</b> (${st.busiestMonth.n})</span>` : '');
  if (!months.length) { $('heat').innerHTML = ''; $('heatMonths').innerHTML = ''; return; }

  const lk = months[months.length - 1].k, today = toDay(new Date().toISOString().slice(0, 10));
  const last = Math.max(toDay(`${lk}-${daysIn(lk)}`), today); // like GitHub, the grid runs up to today
  // always show at least the past year, so a young wall still fills the bar with a full grid
  const first = Math.min(toDay(`${months[0].k}-01`), today - 52 * 7 * DAY);
  const t0 = first - new Date(first).getUTCDay() * DAY, colOf = (t: number) => Math.floor((t - t0) / DAY / 7);
  // day cells fill the bar's free width (at least 8px wide); narrower screens scroll
  const strip = $('strip'), wrapped = innerWidth < 900; // matches the stacked-bar breakpoint in style.css
  const free = strip.clientWidth - 28 - (wrapped ? 0 : $('stats').offsetWidth + 28);
  const cols = colOf(last) + 1, c = Math.max(8, (free + GAP) / cols - GAP); // days stretch to fill the bar's width (fractional px, so no gap is left at the end)
  $('heat').style.setProperty('--cw', `${c}px`);
  $('heat').style.setProperty('--ch', `${Math.min(c, 13)}px`); // ...but stay at most 13px tall so the bar stays slim
  const counts = dayCounts(sketches);
  let html = '';
  for (let col = 0; col < cols; col++) for (let r = 0; r < 7; r++) {
    const t = t0 + (col * 7 + r) * DAY;
    if (t < first || t > last) { html += '<i class="out"></i>'; continue; }
    const iso = new Date(t).toISOString().slice(0, 10), n = counts.get(iso) ?? 0;
    if (iso.slice(0, 7) < months[0].k) { html += '<i class="blank"></i>'; continue; } // before the wall begins: empty, not clickable
    const label = new Date(t).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    html += `<i data-k="${iso.slice(0, 7)}" class="${n ? 'l' + Math.min(3, n) : ''}" title="${n || 'No'} sketch${n === 1 ? '' : 'es'} · ${label}"></i>`;
  }
  // first render starts on the newest week; re-renders on resize keep the week the viewer scrolled to
  const wrap = $('heatWrap'), fromRight = $('heat').childElementCount ? wrap.scrollWidth - wrap.clientWidth - wrap.scrollLeft : 0;
  $('heat').innerHTML = html;
  wrap.scrollLeft = wrap.scrollWidth - wrap.clientWidth - fromRight;
  $('heatMonths').innerHTML = months.map((m, i) => {
    const yr = m.k.endsWith('-01') || i === 0, has = m.sketches.length > 0;
    return `<button data-k="${m.k}" class="${yr ? 'y' : ''}" style="left:${Math.max(0, colOf(toDay(`${m.k}-01`))) * (c + GAP)}px"`
      + `${has ? '' : ' disabled'} aria-label="${fmtMonth(m.k)}">${yr ? m.k.slice(0, 4) : MON[+m.k.slice(5, 7) - 1]}</button>`;
  }).join('');
  const open = (k?: string) => { if (k && months.some(m => m.k === k && m.sketches.length)) go({ level: 2, month: k }); };
  $('heat').onclick = e => open((e.target as HTMLElement).closest<HTMLElement>('i[data-k]')?.dataset.k);
  $('heatMonths').onclick = e => open((e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.k);
}

