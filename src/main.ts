import '@fontsource/nanum-pen-script/latin-400.css';
import '@fontsource/kalam/latin-400.css';
import '@fontsource/kalam/latin-700.css';
import './ui/style.css';
import type { Manifest } from '../shared/manifest';
import { buildMonths } from './data';
import { parseHash, resolve, toHash, type Route } from './router';
import { createScene } from './scene';

declare const __TEST_HOOK__: boolean;
const $ = (id: string) => document.getElementById(id)!;

async function boot() {
  // canvas lettering needs the hand font loaded before textures are drawn
  await Promise.race([document.fonts.load('120px "Nanum Pen Script"'), new Promise(r => setTimeout(r, 2500))]);
  const manifest: Manifest = await fetch('manifest.json', { cache: 'no-cache' }).then(r => r.json());
  const months = buildMonths(manifest.sketches);

  const stripH = () => $('strip').offsetHeight + 30;
  const go = (r: Route) => { const h = toHash(r); if (h === location.hash || (!h && !location.hash)) route(); else location.hash = h; };
  const scene = createScene($('stage') as HTMLCanvasElement, manifest, {
    go,
    hud: () => ({ top: $('top').getBoundingClientRect().bottom + 12, bottom: stripH() }),
  });

  function band() {
    const panel = $('mpanel').getBoundingClientRect();
    return innerWidth >= 900
      ? { l: panel.right + 36, r: innerWidth - 36, t: 104, b: innerHeight - stripH() - 24 }
      : { l: 16, r: innerWidth - 16, t: Math.max(110, $('top').getBoundingClientRect().bottom + 16), b: panel.top - 18 };
  }

  function route() {
    const want = parseHash(location.hash), r = resolve(want, months);
    if (toHash(r) !== toHash(want)) history.replaceState(null, '', toHash(r) || location.pathname + location.search);
    $('mpanel').hidden = r.level < 2;
    scene.setRoute(r);
    if (r.level >= 2) scene.setBand(band());
  }
  addEventListener('hashchange', route);
  addEventListener('resize', () => { document.documentElement.style.setProperty('--strip-h', `${$('strip').offsetHeight}px`); route(); });
  document.documentElement.style.setProperty('--strip-h', `${$('strip').offsetHeight}px`);
  route();

  if (__TEST_HOOK__) (window as unknown as { __wall: unknown }).__wall = { screenOf: scene.screenOf };
}

boot();
