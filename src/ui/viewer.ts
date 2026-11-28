import type { Sketch } from '../../shared/manifest';
import type { Route } from '../router';
import { esc, fmtDate, fmtMonthLong } from './format';
import { clampZoom, zoomAt, type Zoom } from './zoom';

const $ = (id: string) => document.getElementById(id)!;

/** Level 3: full-size image over the wall, with zoom/pan and the notes card. */
export function createViewer(go: (r: Route) => void, reduce: () => boolean) {
  const v = $('viewer'), stage = $('vStage'), img = $('vImg') as HTMLImageElement;
  let cur: { s: Sketch; list: Sketch[]; month: string } | null = null;
  let z: Zoom = { s: 1, x: 0, y: 0 }, size = { w: 0, h: 0 };

  const stageSize = () => { const r = stage.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, t: r.top }; };
  function apply() {
    const st = stageSize(); z = clampZoom(z, size, st);
    img.style.transform = `translate(calc(-50% + ${z.x}px), calc(-50% + ${z.y}px)) scale(${z.s})`;
    stage.classList.toggle('zoomed', z.s > 1);
  }
  function fitImg() {
    if (!cur) return;
    const st = stageSize(), pad = innerWidth < 900 ? 24 : 64, a = cur.s.w / cur.s.h;
    const h = Math.max(40, Math.min((st.w - pad * 2) / a, st.h - pad * 2));
    size = { w: h * a, h };
    img.style.width = `${size.w}px`; img.style.height = `${size.h}px`;
    apply();
  }
  const zoomBy = (f: number, cx: number, cy: number) => { const st = stageSize(); z = zoomAt(z, f, cx - st.l - st.w / 2, cy - st.t - st.h / 2); apply(); };
  const zoomCentre = (f: number) => { const st = stageSize(); zoomBy(f, st.l + st.w / 2, st.t + st.h / 2); };
  const step = (d: number) => {
    if (!cur) return;
    const L = cur.list, i = L.indexOf(cur.s), next = L[(i + d + L.length) % L.length];
    go({ level: 3, month: cur.month, id: next.id });
  };

  $('vPrev').onclick = $('vPrev2').onclick = () => step(-1);
  $('vNext').onclick = $('vNext2').onclick = () => step(1);
  $('vClose').onclick = () => cur && go({ level: 2, month: cur.month });
  $('zIn').onclick = () => zoomCentre(1.5);
  $('zOut').onclick = () => zoomCentre(1 / 1.5);
  $('zFit').onclick = () => { z = { s: 1, x: 0, y: 0 }; apply(); };
  stage.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY); }, { passive: false });
  // click on the art toggles zoom; click on the empty stage goes back to the month. A drag is not a click.
  // Hit-test by bounds: pointer capture on the stage makes e.target unreliable.
  stage.addEventListener('click', e => {
    if ((e.target as HTMLElement).closest('button') || dragged) return;
    const r = img.getBoundingClientRect();
    const onArt = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!onArt) { if (cur) go({ level: 2, month: cur.month }); }
    else if (z.s > 1) { z = { s: 1, x: 0, y: 0 }; apply(); } else zoomBy(2.6, e.clientX, e.clientY);
  });
  const ptrs = new Map<number, { x: number; y: number }>();
  let pinch: { d: number; s: number } | null = null, pan: { x: number; y: number; sx: number } | null = null;
  let down = { x: 0, y: 0 }, dragged = false;
  stage.addEventListener('pointerdown', e => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (!ptrs.size) { down = { x: e.clientX, y: e.clientY }; dragged = false; }
    stage.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: z.s }; pan = null; }
    else pan = { x: e.clientX - z.x, y: e.clientY - z.y, sx: e.clientX };
  });
  stage.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size > 1 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) dragged = true;
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomBy((pinch.s * d) / pinch.d / z.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (pan && z.s > 1) { z = { ...z, x: e.clientX - pan.x, y: e.clientY - pan.y }; apply(); }
  });
  const up = (e: PointerEvent) => {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (pan && z.s === 1 && e.type === 'pointerup' && Math.abs(e.clientX - pan.sx) > 60) step(e.clientX < pan.sx ? 1 : -1); // swipe when not zoomed
    if (!ptrs.size) pan = null;
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  addEventListener('resize', () => { if (!v.hidden) fitImg(); });
  // keep Tab cycling inside the dialog (the page behind is inert, but Tab could still leave the document)
  v.addEventListener('keydown', e => {
    if (e.key !== 'Tab') return;
    const f = [...v.querySelectorAll<HTMLElement>('button:not([disabled])')];
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  return {
    get open() { return !v.hidden; },
    step,
    zoomKey(k: string) { if (k === '+' || k === '=') zoomCentre(1.5); else if (k === '-') zoomCentre(1 / 1.5); else if (k === '0') $('zFit').click(); },
    show(s: Sketch, list: Sketch[], month: string, n: number) {
      const opening = v.hidden;
      cur = { s, list, month };
      v.hidden = false;
      img.src = s.full;
      $('vCode').textContent = `no. ${String(n).padStart(3, '0')}`;
      // phones name photos IMG_1234 (sync turns those into 'untitled'), so the day it was drawn is the headline
      const named = s.title !== 'untitled';
      const day = `${new Date(`${s.date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' })} ${fmtDate(s.date)}`;
      $('vTitle').textContent = named ? s.title : day;
      img.alt = named ? s.title : `Sketch from ${day}`;
      $('vDate').textContent = day; $('vDate').hidden = !named;
      $('vNote').textContent = s.note; $('vNote').hidden = !s.note;
      const i = list.indexOf(s);
      $('vPos').innerHTML = `<b>${i + 1}</b> of <b>${list.length}</b> in ${esc(fmtMonthLong(month))}`;
      z = { s: 1, x: 0, y: 0 }; fitImg();
      if (opening && !reduce()) {
        v.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
        img.animate([{ opacity: 0, scale: '.96' }, { opacity: 1, scale: '1' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
      if (opening) $('vClose').focus({ preventScroll: true });
    },
    hide() { v.hidden = true; cur = null; img.removeAttribute('src'); },
  };
}
