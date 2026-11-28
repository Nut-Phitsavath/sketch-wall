import '@fontsource/nanum-pen-script/latin-400.css';
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import './ui/style.css';
import type { Manifest } from '../shared/manifest';
import { buildMonths, numberOf } from './data';
import { parseHash, resolve, toHash, type Route } from './router';
import { createScene } from './scene';
import { renderAbout } from './ui/about';
import { renderActivity } from './ui/activity';
import { renderMonthCard } from './ui/monthCard';
import { createViewer } from './ui/viewer';

declare const __TEST_HOOK__: boolean;
const $ = (id: string) => document.getElementById(id)!;

const HINTS = {
  1: 'Scroll to walk the timeline. Click a month to open it.',
  2: 'Click a sketch to open it. Esc goes back.',
  3: 'Scroll to zoom, drag to look around. Esc goes back.',
};

async function boot() {
  // canvas lettering needs the hand font loaded before textures are drawn
  await Promise.race([document.fonts.load('120px "Nanum Pen Script"'), new Promise(r => setTimeout(r, 2500))]);
  const manifest: Manifest = await fetch('manifest.json', { cache: 'no-cache' }).then(r => r.json());
  const months = buildMonths(manifest.sketches), nums = numberOf(manifest.sketches);
  let current: Route = { level: 1 };

  let reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stripH = () => $('strip').offsetHeight + 30;
  const go = (r: Route) => {
    closePops();
    const h = toHash(r);
    // stepping sketch→sketch or month→month replaces history, so Back always goes up a level (spec §6)
    const sideways = r.level === current.level && r.level > 1
      && (r.level === 2 || (r.level === 3 && current.level === 3 && r.month === current.month));
    if (h === location.hash || (!h && !location.hash)) route();
    else if (sideways) { history.replaceState(null, '', h); route(); }
    else location.hash = h;
  };
  const scene = createScene($('stage') as HTMLCanvasElement, manifest, {
    go,
    hud: () => ({ top: $('top').getBoundingClientRect().bottom + 12, bottom: stripH() }),
  });
  scene.setReducedMotion(reduce);
  const viewer = createViewer(go, () => reduce);

  // ---------- popovers ----------
  const POPS: Record<string, string> = { bActivity: 'popActivity', bAbout: 'popAbout' };
  function closePops(except?: string) {
    for (const [b, p] of Object.entries(POPS)) if (b !== except) { $(p).hidden = true; $(b).setAttribute('aria-pressed', 'false'); }
  }
  const openPop = () => Object.entries(POPS).find(([, p]) => !$(p).hidden)?.[0];
  for (const [b, p] of Object.entries(POPS)) {
    $(b).onclick = () => {
      const open = $(p).hidden;
      closePops(b);
      if (open && p === 'popActivity') renderActivity(manifest.sketches, months, go);
      $(p).hidden = !open; $(b).setAttribute('aria-pressed', String(open));
    };
  }
  renderAbout($('aboutBody'));
  $('stage').addEventListener('pointerdown', () => closePops());

  // ---------- title card, years, motion ----------
  if (!manifest.sketches.length) HINTS[1] = 'Nothing pinned up yet. New sketches appear here within the hour.';
  const years = [...new Set(months.map(m => m.k.slice(0, 4)))];
  $('years').innerHTML = years.length > 1 ? years.map(y => `<button data-y="${y}">${y}</button>`).join('') : '';
  $('years').onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (b) scene.jumpToYear(b.dataset.y!); };
  const motion = $('bMotion');
  motion.setAttribute('aria-pressed', String(reduce));
  motion.onclick = () => { reduce = !reduce; motion.setAttribute('aria-pressed', String(reduce)); scene.setReducedMotion(reduce); };

  // ---------- routing ----------
  function band() {
    const panel = $('mpanel').getBoundingClientRect();
    return innerWidth >= 900
      ? { l: panel.right + 36, r: innerWidth - 36, t: 104, b: innerHeight - stripH() - 24 }
      : { l: 16, r: innerWidth - 16, t: Math.max(110, $('top').getBoundingClientRect().bottom + 16), b: panel.top - 18 };
  }
  function route() {
    const want = parseHash(location.hash), r = resolve(want, months);
    if (toHash(r) !== toHash(want)) history.replaceState(null, '', toHash(r) || location.pathname + location.search);
    const leavingViewer = current.level === 3 && r.level < 3;
    current = r;
    $('hint').textContent = HINTS[r.level];
    $('years').hidden = r.level > 1;
    $('mpanel').hidden = r.level < 2;
    if (r.level !== 1) renderMonthCard(r.month, months, go);
    scene.setRoute(r);
    if (r.level >= 2) scene.setBand(band());
    if (r.level === 3) {
      const list = months.find(m => m.k === r.month)!.sketches, s = list.find(x => x.id === r.id)!;
      viewer.show(s, list, r.month, nums.get(s.id)!);
    } else if (viewer.open) viewer.hide();
    // the viewer is modal: everything behind it leaves the tab order
    for (const id of ['stage', 'top', 'mpanel', 'strip', 'popActivity', 'popAbout']) $(id).inert = r.level === 3;
    if (leavingViewer && r.level === 2) $('mBack').focus({ preventScroll: true });
  }
  addEventListener('hashchange', route);

  // ---------- keyboard ----------
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
      const b = openPop();
      if (b) { closePops(); $(b).focus(); return; }
      if (current.level === 3) go({ level: 2, month: current.month });
      else if (current.level === 2) go({ level: 1 });
      return;
    }
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (current.level === 3) {
      if (d) { e.preventDefault(); viewer.step(d); }
      viewer.zoomKey(e.key);
      return;
    }
    if (e.key === 'Enter' && current.level === 1 && (e.target === document.body || e.target === $('stage'))) {
      const k = scene.centreMonth();
      if (k) go({ level: 2, month: k });
      return;
    }
    if (!d) return;
    if ((e.target as HTMLElement).closest('.heat-wrap')) return; // let the activity grid scroll
    e.preventDefault();
    if (current.level === 2) ($(d > 0 ? 'mNext' : 'mPrev') as HTMLButtonElement).click();
    else scene.step(d);
  });

  const setStripVar = () => document.documentElement.style.setProperty('--strip-h', `${$('strip').offsetHeight}px`);
  new ResizeObserver(() => { setStripVar(); if (current.level >= 2) scene.setBand(band()); }).observe($('strip'));
  addEventListener('resize', () => { if (current.level >= 2) scene.setBand(band()); });
  setStripVar();
  route();

  if (__TEST_HOOK__) (window as unknown as { __wall: unknown }).__wall = { screenOf: scene.screenOf };
}

boot();
