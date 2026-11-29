import '@fontsource/libre-caslon-text/latin-400.css';
import '@fontsource/libre-caslon-text/latin-700.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
import './ui/style.css';
import type { Manifest } from '../shared/manifest';
import { buildMonths, numberOf } from './data';
import { parseHash, resolve, toHash, type Route } from './router';
import { createScene } from './scene';
import { renderActivity } from './ui/activity';
import { renderMonthCard } from './ui/monthCard';
import { createViewer } from './ui/viewer';

declare const __TEST_HOOK__: boolean;
const $ = (id: string) => document.getElementById(id)!;

async function boot() {
  // canvas lettering needs both wall fonts loaded before textures are drawn
  await Promise.race([Promise.all([document.fonts.load('120px "Libre Caslon Text"'), document.fonts.load('80px "DM Mono"')]), new Promise(r => setTimeout(r, 2500))]);
  const manifest: Manifest = await fetch('manifest.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(`manifest ${r.status}`); return r.json(); });
  const months = buildMonths(manifest.sketches), nums = numberOf(manifest.sketches);
  let current: Route = { level: 1 };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; // the OS setting is the only switch
  const stripH = () => $('strip').offsetHeight + 30;
  const go = (r: Route) => {
    const h = toHash(r);
    // stepping sketch→sketch or month→month replaces history, so Back always goes up a level (spec §6)
    const sideways = r.level === current.level && r.level > 1
      && (r.level === 2 || (r.level === 3 && current.level === 3 && r.month === current.month));
    if (h === location.hash || (!h && !location.hash)) route();
    else if (sideways) { history.replaceState(null, '', h); route(); }
    else if (!h) { history.pushState(null, '', location.pathname + location.search); route(); } // `location.hash = ''` leaves a bare #
    else location.hash = h;
  };
  const scene = createScene($('stage') as HTMLCanvasElement, manifest, {
    go,
    hud: () => ({ top: $('top').getBoundingClientRect().bottom + 12, bottom: stripH() }),
  });
  scene.setReducedMotion(reduce);
  const viewer = createViewer(go, () => reduce);

  // ---------- activity bar (always on screen; cell size follows the window) ----------
  const activity = () => renderActivity(manifest.sketches, months, go);
  activity();

  // ---------- years, empty wall ----------
  $('emptyNote').hidden = manifest.sketches.length > 0;
  const years = [...new Set(months.map(m => m.k.slice(0, 4)))];
  $('years').innerHTML = years.length > 1 ? years.map(y => `<button data-y="${y}">${y}</button>`).join('') : '';
  $('years').onclick = e => { const b = (e.target as HTMLElement).closest('button'); if (b) scene.jumpToYear(b.dataset.y!); };

  // ---------- routing ----------
  function band() {
    const panel = $('mpanel').getBoundingClientRect();
    return innerWidth >= 900
      ? { l: panel.right + 36, r: innerWidth - 36, t: Math.max(40, $('top').getBoundingClientRect().bottom + 16), b: innerHeight - stripH() - 24 }
      : { l: 16, r: innerWidth - 16, t: Math.max(40, $('top').getBoundingClientRect().bottom + 16), b: panel.top - 18 };
  }
  function route() {
    const want = parseHash(location.hash), r = resolve(want, months);
    if (toHash(r) !== toHash(want)) history.replaceState(null, '', toHash(r) || location.pathname + location.search);
    const leavingViewer = current.level === 3 && r.level < 3;
    current = r;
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
    for (const id of ['stage', 'top', 'mpanel', 'strip', 'emptyNote']) $(id).inert = r.level === 3;
    if (leavingViewer && r.level === 2) $('mBack').focus({ preventScroll: true });
  }
  addEventListener('hashchange', route);

  // ---------- keyboard ----------
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Escape') {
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
  addEventListener('resize', () => { activity(); if (current.level >= 2) scene.setBand(band()); });
  setStripVar();
  route();

  if (__TEST_HOOK__) (window as unknown as { __wall: unknown }).__wall = { screenOf: scene.screenOf, detail: scene.detail };
}

// no manifest or no WebGL: say so instead of leaving a blank green page
boot().catch(err => {
  console.error(err);
  const note = $('emptyNote');
  note.textContent = 'The wall could not load. Check your connection and reload the page. If it still fails, this browser may not support 3D graphics (WebGL).';
  note.hidden = false;
});
