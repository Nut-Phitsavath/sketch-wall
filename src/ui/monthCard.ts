import { MON, MONTH_NAMES, type Month } from '../data';
import type { Route } from '../router';
import { toDay } from '../stats';
import { esc, fmtDate } from './format';

const $ = (id: string) => document.getElementById(id)!;
const daysIn = (k: string) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7), 0)).getUTCDate();
const short = (k: string) => `${MON[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}`;

export function renderMonthCard(k: string, months: Month[], go: (r: Route) => void) {
  const m = months.find(x => x.k === k)!, list = m.sketches;
  $('mCode').textContent = `page ${k.replace('-', '.')}`;
  $('mName').textContent = MONTH_NAMES[+k.slice(5, 7) - 1];
  $('mYear').textContent = k.slice(0, 4);
  $('mCount').innerHTML = `<b>${list.length}</b> ${list.length === 1 ? 'sketch' : 'sketches'}`;
  // screen readers hear just this, not every calendar day
  $('mSay').textContent = `${MONTH_NAMES[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}, ${list.length} ${list.length === 1 ? 'sketch' : 'sketches'}`;

  const byDay = new Map<number, typeof list>();
  for (const s of list) { const d = +s.date.slice(8, 10); byDay.set(d, [...(byDay.get(d) ?? []), s]); }
  const startDow = new Date(toDay(`${k}-01`)).getUTCDay();
  let cal = ['s', 'm', 't', 'w', 't', 'f', 's'].map(d => `<span aria-hidden="true">${d}</span>`).join('') + '<i></i>'.repeat(startDow);
  for (let d = 1; d <= daysIn(k); d++) {
    const on = byDay.get(d);
    cal += on
      ? `<button data-d="${d}" title="${esc(on.map(s => s.title).join(', '))}" aria-label="${d} ${MONTH_NAMES[+k.slice(5, 7) - 1]}: ${on.length} sketch${on.length === 1 ? '' : 'es'}">${d}</button>`
      : `<i>${d}</i>`;
  }
  $('mCal').innerHTML = cal;
  $('mCal').onclick = e => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) go({ level: 3, month: k, id: byDay.get(+b.dataset.d!)![0].id });
  };
  $('mRange').innerHTML = `First: <b>${fmtDate(list[0].date)}</b><br>Last: <b>${fmtDate(list[list.length - 1].date)}</b>`;

  const L = months.filter(x => x.sketches.length), i = L.findIndex(x => x.k === k), pv = L[i - 1], nx = L[i + 1];
  const prev = $('mPrev') as HTMLButtonElement, next = $('mNext') as HTMLButtonElement;
  prev.textContent = pv ? `‹ ${short(pv.k)}` : '‹'; prev.disabled = !pv; prev.onclick = () => pv && go({ level: 2, month: pv.k });
  next.textContent = nx ? `${short(nx.k)} ›` : '›'; next.disabled = !nx; next.onclick = () => nx && go({ level: 2, month: nx.k });
  $('mBack').onclick = () => go({ level: 1 });
}

