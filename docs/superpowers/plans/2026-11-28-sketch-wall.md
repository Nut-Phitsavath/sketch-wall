# Sketch Wall Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the approved Sketch Wall prototype as a real static site fed by a Google Drive folder through an hourly GitHub Action that deploys to Cloudflare Pages.

**Architecture:** Two halves sharing one `Manifest` type. `sync/` is a Node script (run by the Action) that lists Drive, makes two WebP sizes per sketch with sharp, and writes `public/manifest.json` + `public/img/`. `src/` is a Vite + TypeScript + Three.js app that ports the prototype: pure, unit-tested modules (layout, camera fit, showcase grid, stats, router) and thin Three.js / DOM modules that draw what they compute.

**Tech Stack:** Node 24, TypeScript, Vite, Three.js (current release, not r128), Vitest, Playwright, sharp, googleapis, `@fontsource/nanum-pen-script`, `@fontsource/kalam`, wrangler.

**Spec:** `docs/superpowers/specs/2026-11-28-sketch-wall-design.md`. Visual/interaction reference: `docs/prototype/sketch-wall.html` (line numbers below point into it). Where they disagree, the spec wins.

## Global Constraints

- Never `git push`. Work on branch `feat/build`. The owner pushes.
- No Vercel. No R2. Nothing needing a payment method. Fully static: no Functions, no runtime Drive calls.
- Images never committed: `public/img/` is in `.gitignore`. `public/manifest.json` is committed.
- Palette only: wall `#c3c3be`, graphite `#26262a`, blue `#2f4f9a`, red `#b8322a`, tape `#e8dfc6`, cards `#fbfbf8`, white. Single light theme, no dark mode.
- Fonts: Nanum Pen Script (hand-lettering, lowercase: `march`, `mar`, `sketch wall`), Kalam (interface). Self-hosted via @fontsource.
- No screen-distortion effects, no paper flutter/wobble, nothing moves on its own except subtle desktop mouse parallax. Respect `prefers-reduced-motion` and the visible reduce-motion toggle.
- No categories in the UI. No "Prototype" tools on the real site.
- Sketch URL id = first 8 hex chars of SHA-1 of the Drive file ID. Routes: `#YYYY-MM`, `#YYYY-MM-<id>`.
- Caption format `004 · mar 02` (3-digit running number in date order · lowercase month + 2-digit day).
- Same-day order: Drive `createdTime`, then file name.
- Wall images long edge 640 px WebP; full images long edge 2400 px WebP (quality 88). EXIF auto-rotate before resize.
- Accepted inputs: `.jpg .jpeg .png .webp` (case-insensitive). HEIC: skip with a logged warning (sharp's prebuilt binary does not decode HEIC).
- Prototype constants: `LINE_Y = 2.05, TOP = 1.6, PER_COL = 5, ROW_GAP = .2, TAG_H = .1` (proto line 360).
- Focus outline: red dashed. Alt text = title. No horizontal page scroll at any width.

## Review Focus

1. **Empty folder** (fresh setup, `sketches: []`): the site renders the wall, title card and an "nothing pinned up yet" note; no crash, Activity shows zeros. Test in Task 4 (`buildMonths([])`) and Task 8 (e2e with empty fixture).
2. **Stale shared link** (`#2026-03-deadbeef` after that sketch was deleted, or `#2031-01`): opens the month if the month exists, else the timeline, and rewrites the hash with `replaceState`. Test in Task 5 (unit) and Task 8 (e2e).
3. **Bad filenames**: `2026-02-30 x.jpg` (impossible date), `2026-03-02.jpg` (no title), `2026-03-02  extra  spaces.JPG`, `2026-03-02 v1.2 study.png` (dots in title), `IMG_2041.jpg`. Impossible date / no date → skipped and logged; no title → title `untitled`; title keeps inner dots and is trimmed. Test in Task 1.
4. **Drive failure mid-run** (list or a download throws): the job exits non-zero before writing the manifest, so the deploy step never runs and the live site keeps the last good version. Test in Task 3.
5. **A huge month** (40 sketches in one month): wall columns cap at 5 per column, `needBottom` returns within `[FULL_BOT, MIN_BOT]`, and the showcase grid returns a layout with every cell height > 0. Test in Task 4.

---

## File Structure

```
package.json, tsconfig.json, vite.config.ts, vitest.config.ts, playwright.config.ts, .gitignore
shared/manifest.ts          Manifest + Sketch types (used by sync and src)
sync/parse.ts               filename → {date,title}; stableId; sortSketches
sync/plan.ts                diff previous manifest vs Drive listing
sync/images.ts              sharp: wall + full WebP
sync/drive.ts               googleapis DriveClient (service account)
sync/run.ts                 orchestrates; CLI entry `npm run sync`
sync/fixture.ts             dev: generates sample images + manifest (`npm run fixture`)
src/main.ts                 boot: load manifest, build scene + UI, start router
src/data.ts                 months (incl. empty), running numbers, captions
src/stats.ts                activity days + stats
src/layout.ts               wall layout (port of build() geometry)
src/fit.ts                  fit() / needBottom() (pure)
src/showcase.ts             month grid (pure)
src/router.ts               hash parse/format/resolve
src/scene/*.ts              Three.js: wall, pieces, textures (hand text, tape, stroke), camera glide
src/ui/*.ts + style.css     title card, years, strip, month card, viewer, activity, about, motion toggle
tests/unit/*.test.ts, tests/e2e/*.spec.ts, tests/fixtures/*
.github/workflows/sync-deploy.yml, README.md
```

`shared/manifest.ts` (Task 1 defines it; everyone else imports it):

```ts
export interface Sketch {
  id: string;          // 8 hex
  driveId: string;
  title: string;
  date: string;        // YYYY-MM-DD
  created: string;     // Drive createdTime ISO, for same-day order
  modified: string;    // Drive modifiedTime ISO, for change detection
  name: string;        // original file name
  note: string;        // Drive description, '' if none
  w: number; h: number; // full image px after rotation
  wall: string;        // 'img/w/<id>.webp'
  full: string;        // 'img/f/<id>.webp'
}
export interface Manifest { generated: string; sketches: Sketch[] } // sketches sorted by sortSketches
```

---

### Task 1: Scaffold + filename parsing + stable IDs

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `shared/manifest.ts`, `sync/parse.ts`
- Test: `tests/unit/parse.test.ts`

**Interfaces:**
- Produces: `Sketch`, `Manifest` (above); `parseFileName(name: string): {date: string; title: string} | null`; `stableId(driveId: string): string`; `sortSketches<T extends Pick<Sketch,'date'|'created'|'name'>>(list: T[]): T[]` (returns new array); `ACCEPTED = /\.(jpe?g|png|webp)$/i`.

- [ ] **Step 1:** `git init`, `git checkout -b feat/build`, `npm init`, install dev deps `typescript vitest tsx @types/node`. Scripts: `test: vitest run`, `sync: tsx sync/run.ts`. `.gitignore`: `node_modules dist public/img .env *.key.json test-results`.
- [ ] **Step 2: Write failing tests** in `tests/unit/parse.test.ts`:

```ts
expect(parseFileName('2026-03-02 two-minute gestures.jpg')).toEqual({date:'2026-03-02', title:'two-minute gestures'});
expect(parseFileName('2026-03-02  extra  spaces.JPG')).toEqual({date:'2026-03-02', title:'extra  spaces'});
expect(parseFileName('2026-03-02 v1.2 study.png')).toEqual({date:'2026-03-02', title:'v1.2 study'});
expect(parseFileName('2026-03-02.jpg')).toEqual({date:'2026-03-02', title:'untitled'});
expect(parseFileName('2026-02-30 x.jpg')).toBeNull();
expect(parseFileName('IMG_2041.jpg')).toBeNull();
expect(stableId('1AbC')).toMatch(/^[0-9a-f]{8}$/);
expect(stableId('1AbC')).toBe(stableId('1AbC'));
expect(sortSketches([
  {date:'2026-03-02', created:'2026-03-03T10:00Z', name:'b'},
  {date:'2026-03-02', created:'2026-03-03T09:00Z', name:'c'},
  {date:'2026-03-01', created:'2026-03-09T00:00Z', name:'a'},
]).map(s => s.name)).toEqual(['a','c','b']);
```
- [ ] **Step 3:** Run `npm test`; expect FAIL (module not found).
- [ ] **Step 4:** Implement. Date validity: round-trip through `Date.UTC` and compare y/m/d. Title: strip extension, strip date prefix, `trim()` only the ends. `stableId` uses `node:crypto` sha1 hex `.slice(0,8)`.
- [ ] **Step 5:** `npm test` → PASS. Commit `feat: scaffold, filename parsing, stable ids`.

### Task 2: Sync plan (diff) + image making

**Files:**
- Create: `sync/plan.ts`, `sync/images.ts`
- Test: `tests/unit/plan.test.ts`, `tests/unit/images.test.ts`

**Interfaces:**
- Consumes: `Sketch`, `Manifest`, `parseFileName`, `stableId`, `ACCEPTED`.
- Produces:
  - `interface DriveFile { id: string; name: string; description?: string; createdTime: string; modifiedTime: string }`
  - `planSync(prev: Manifest | null, files: DriveFile[], hasImages: (id: string) => boolean): { keep: Sketch[]; process: DriveFile[]; removedIds: string[]; skipped: {name: string; reason: string}[] }`
  - `assertUniqueIds(ids: string[]): void` (throws `Error('id collision: <id>')`)
  - `makeImages(input: Buffer, imgDir: string, id: string): Promise<{w: number; h: number}>` writes `<imgDir>/w/<id>.webp` and `<imgDir>/f/<id>.webp`.

- [ ] **Step 1: Failing tests** (`plan.test.ts`): unchanged file (same id + modifiedTime, `hasImages` true) → in `keep` with title/note refreshed from current name/description (rename-only changes don't re-download); changed `modifiedTime` → in `process`; `hasImages` false → in `process` (cache lost); file absent from listing → id in `removedIds`; `IMG_1.jpg` → `skipped` reason `no valid date`; `x.heic` named with a valid date → `skipped` reason `HEIC not supported`; `notes.txt` → `skipped` reason `not an image`; `assertUniqueIds(['a','a'])` throws.
- [ ] **Step 2: Failing tests** (`images.test.ts`): build a 300×100 JPEG with sharp and `withMetadata({orientation: 6})`; after `makeImages` the full image metadata is 100×300 (rotated) and the return is `{w:100, h:300}`; a 4000×3000 input gives full long edge 2400 and wall long edge 640; never upscales (300×100 stays 300×100).
- [ ] **Step 3:** Run, expect FAIL. Install `sharp`.
- [ ] **Step 4:** Implement. `makeImages`: `sharp(buf).rotate()` then `.resize({width/height: N, fit:'inside', withoutEnlargement:true}).webp({quality})` (wall quality 80, full 88); mkdir `w`/`f` recursively.
- [ ] **Step 5:** PASS. Commit `feat: sync diff and image pipeline`.

### Task 3: Drive client + sync runner + dev fixture

**Files:**
- Create: `sync/drive.ts`, `sync/run.ts`, `sync/fixture.ts`
- Test: `tests/unit/run.test.ts`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `interface DriveClient { list(folderId: string): Promise<DriveFile[]>; download(id: string): Promise<Buffer> }`
  - `driveClient(keyJson: string): DriveClient` (googleapis, scope `drive.readonly`, fields `id,name,description,createdTime,modifiedTime`, `trashed=false`, paginate `pageToken`)
  - `runSync(opts: {client: DriveClient; folderId: string; publicDir: string; now?: Date}): Promise<{changed: boolean; manifest: Manifest; skipped: {name: string; reason: string}[]}>`
  - CLI `sync/run.ts`: env `DRIVE_FOLDER_ID`, `GDRIVE_KEY` (JSON string); prints skipped files; appends `changed=true|false` to `$GITHUB_OUTPUT` when set; exit 1 on any error.
  - `npm run fixture`: writes ~40 generated sketches across 2025-11 … 2026-04 with one empty month (pencil-ish SVG → sharp) into `public/img` + `public/manifest.json`, plus `tests/fixtures/empty/manifest.json` with `sketches: []`.

- [ ] **Step 1: Failing tests** with a fake in-memory `DriveClient` and a temp `publicDir`:
  - first run with 2 files → `changed: true`, both images exist, manifest sorted, `w/h` filled;
  - second identical run → `changed: false`, `download` not called;
  - delete one file from the fake → its two webp files removed, `changed: true`;
  - `download` throws → `runSync` rejects and `manifest.json` on disk is byte-identical to before (Review Focus 4);
  - `changed` compares sketches only, never `generated`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Implement `runSync`: read prev manifest (missing → null), `planSync`, process downloads **before** touching anything on disk except new image files, then delete removed images, `assertUniqueIds`, `sortSketches`, write manifest only if sketches changed. Install `googleapis`; implement `driveClient`.
- [ ] **Step 4:** PASS. Implement `fixture.ts`, run `npm run fixture`, check files appear. Commit `feat: drive sync runner and dev fixture`.

### Task 4: Pure wall maths — data, layout, fit, showcase, stats

**Files:**
- Create: `src/data.ts`, `src/layout.ts`, `src/fit.ts`, `src/showcase.ts`, `src/stats.ts`
- Test: `tests/unit/data.test.ts`, `layout.test.ts`, `fit.test.ts`, `showcase.test.ts`, `stats.test.ts`

**Interfaces:**
- Consumes: `Sketch`.
- Produces:
  - `data.ts`: `interface Month { k: string; sketches: Sketch[] }`; `buildMonths(s: Sketch[]): Month[]` (every month from first to last, empty ones included); `caption(n: number, date: string): string`; `numberOf(s: Sketch[]): Map<string, number>` (id → 1-based).
  - `layout.ts`: `interface Placed { id: string; mk: string; x: number; y: number; w: number; h: number; rot: number }`; `interface MonthBlock { k: string; start: number; end: number; n: number; low: number }`; `layoutWall(months: Month[]): { placed: Placed[]; blocks: MonthBlock[]; total: number }`. Port proto lines 431–479 geometry only (no meshes). Jitter from `rng(seed)` (proto line 196) seeded by the sketch id's integer value so positions are stable across rebuilds. Aspect = `w/h` from the manifest.
  - `fit.ts`: `interface Viewport { aspect: number; tanHalfFov: number; hudFrac: number; topFrac: number }`; `interface View { dist: number; cy: number; halfW: number; min: number; max: number }`; `fit(botY: number, vp: Viewport, total: number): View`; `needBottom(x: number, vp: Viewport, blocks: MonthBlock[], total: number): number`; export `FULL_BOT`, `MIN_BOT` (proto lines 500–522).
  - `showcase.ts`: `interface Band { x0: number; x1: number; y0: number; y1: number }` (world units); `showcase(items: {w: number; h: number}[], band: Band): {x: number; y: number; s: number}[] | null` (proto lines 539–550).
  - `stats.ts`: `dayCounts(s: Sketch[]): Map<string, number>`; `stats(s: Sketch[], today: string): {total: number; thisYear: number; longestStreak: number; busiestMonth: {k: string; n: number} | null}`. All date maths in UTC from the `YYYY-MM-DD` strings.

- [ ] **Step 1: Failing tests:**
  - `buildMonths` on sketches in 2026-01 and 2026-03 → keys `['2026-01','2026-02','2026-03']`, Feb empty; `buildMonths([])` → `[]`.
  - `caption(4, '2026-03-02')` → `'004 · mar 02'`.
  - `layoutWall`: 12 sketches in one month → 3 columns (5/5/2); empty month block is `0.75` wide; blocks are in order and non-overlapping; two runs give identical output.
  - `needBottom`: with one 40-sketch month, result is `>= FULL_BOT` and `<= MIN_BOT` (Review Focus 5); calling twice with the same x returns the same value; a stretch of 1-sketch months returns `MIN_BOT`.
  - `fit`: phone viewport (`aspect 0.46`) gives `halfW*2 >= 5.4`.
  - `showcase`: 40 items into a 10×6 band → 40 results, all `s > 0`, none outside the band; 1 item → centred in the band; zero-size band → `null`.
  - `stats`: dates `2026-03-01, 03-02, 03-03, 03-05` → `longestStreak 3`; streak across `2026-03-28 … 2026-03-30` (DST week in Europe) counts 3; `thisYear` with `today '2026-11-28'` excludes 2025; empty → zeros and `busiestMonth null`.
- [ ] **Step 2:** Run, expect FAIL.
- [ ] **Step 3:** Implement by porting the prototype functions named above, replacing DOM reads (`stripH()`, `$('top')`) with `Viewport` fields.
- [ ] **Step 4:** PASS. Commit `feat: wall layout, camera fit, showcase grid, stats`.

### Task 5: Router

**Files:**
- Create: `src/router.ts`
- Test: `tests/unit/router.test.ts`

**Interfaces:**
- Produces: `type Route = {level: 1} | {level: 2; month: string} | {level: 3; month: string; id: string}`; `parseHash(h: string): Route`; `toHash(r: Route): string` (`''`, `'#2026-03'`, `'#2026-03-a1b2c3d4'`); `resolve(r: Route, months: Month[]): Route` (falls back: unknown id → its month; unknown or empty month → level 1).

- [ ] **Step 1: Failing tests:** round-trip of all three levels; `parseHash('#garbage')` → level 1; `resolve` with `#2026-03-deadbeef` where March exists but id doesn't → `{level:2, month:'2026-03'}`; `#2031-01` → level 1; empty month → level 1 (Review Focus 2).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS. Commit `feat: hash router`.

### Task 6: Three.js scene (Level 1 + Level 2 visuals)

**Files:**
- Create: `index.html`, `vite.config.ts`, `src/main.ts`, `src/scene/textures.ts`, `src/scene/wall.ts`, `src/scene/pieces.ts`, `src/scene/camera.ts`
- Modify: `package.json` (scripts `dev`, `build`, `preview`; deps `three`, `@types/three`, `vite`, `@fontsource/nanum-pen-script`, `@fontsource/kalam`)

**Interfaces:**
- Consumes: `buildMonths`, `layoutWall`, `fit`, `needBottom`, `showcase`, `caption`, `numberOf`.
- Produces: `createScene(canvas: HTMLCanvasElement, manifest: Manifest): Scene` with
  `interface Scene { setRoute(r: Route): void; setReducedMotion(on: boolean): void; scrollBy(dx: number): void; jumpToYear(y: string): void; pick(clientX: number, clientY: number): {month?: string; id?: string}; onHover(cb: (h: {month?: string; id?: string}) => void): void; dispose(): void }`.
  `setRoute` level 2 needs the free screen band; `main.ts` passes it via `scene.setBand(px: {l,r,t,b})` (add to the interface).

Port from the prototype, upgrading r128 → current three (`texture.colorSpace = THREE.SRGBColorSpace` instead of `encoding`):
- toned paper wall + tooth/fibres (proto wall/TONED setup), timeline stroke, ticks, month names (lighter when empty), year marks with white-charcoal + hatching (`yearMark`, line 485), red `→ now`;
- each sketch: wall WebP texture, paper curl geometry (`paperGeo`, 403), two tape strips, shadow, caption;
- red loop on hovered/open month name, red corner marks on hovered month block or sketch (`setBrackets`, 414);
- camera glide + lift-off into the showcase grid with other pieces dimmed (frame loop, 758); reduced motion = jump, no glide; mouse parallax desktop only and off under reduced motion;
- **lazy textures:** load a sketch's wall texture only when its block is within 2 screen widths of the camera; dispose textures beyond 6 screen widths; placeholder is the plain paper card.
- Drop: procedural `makeSketch`, doodles, categories, prototype tools.

- [ ] **Step 1:** Build it against the fixture (`npm run fixture && npm run dev`).
- [ ] **Step 2: Verify in the browser** at 390×844, 820×1180, 1440×900: wall fills, months fit top-to-bottom, scroll/drag/← → move, hover shows loop + corners, `#2026-03` lifts March into a grid, no console errors. Screenshot each width.
- [ ] **Step 3:** `npm run build` succeeds. Commit `feat: three.js wall scene`.

### Task 7: UI overlays and Level 3 viewer

**Files:**
- Create: `src/ui/style.css`, `src/ui/chrome.ts` (title card, year buttons, bottom strip, motion toggle), `src/ui/monthCard.ts`, `src/ui/viewer.ts`, `src/ui/activity.ts`, `src/ui/about.ts`
- Modify: `src/main.ts` (wire router ↔ scene ↔ UI)
- Test: `tests/unit/viewerZoom.test.ts`

**Interfaces:**
- Consumes: `Scene`, `parseHash`, `toHash`, `resolve`, `stats`, `dayCounts`, `buildMonths`.
- Produces: `zoomAt(z: {s: number; x: number; y: number}, f: number, cx: number, cy: number, stage: {w: number; h: number}): {s, x, y}` and `clampZoom` in `src/ui/viewer.ts` (pure; scale clamped 1–8, reset pan at 1; proto lines 616–621).

Port DOM + CSS from the prototype (`monthPanel` 591, `viewerFill` 623, `renderStrip` 561, popovers, `closePops` 674), keeping its pencil-border cards and Kalam/Nanum Pen type:
- month card per spec §6 Level 2 (calendar, red-circled days, prev/next skipping empty months, phone subset);
- viewer per spec §6 Level 3: loads `full` image only here; wheel / double-click / pinch / +−Fit / keys `+ - 0`; drag to pan when zoomed; swipe changes sketch when not zoomed; ← → within month; "3 of 5 in March 2026";
- Activity popover: day grid shaded 0/1/2/3+, hover date+count, click day → month, clickable month labels, the four stats;
- About popover: placeholder text and link slots in one constant `ABOUT` in `about.ts`;
- empty manifest: title card shows "nothing pinned up yet" (Review Focus 1);
- router: `hashchange` → `resolve`; when `resolve` changes the route, `history.replaceState` to the resolved hash;
- opening/closing popovers and the viewer keeps wall position and returns focus to the trigger.

- [ ] **Step 1: Failing test** for `zoomAt`: zooming in at stage centre keeps `x=y=0`; zooming out below 1 returns `{s:1,x:0,y:0}`; zooming in at a corner moves pan toward that corner.
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3:** Build the UI; verify in browser at the three widths: every control reachable by Tab with red dashed focus, Esc steps back a level, browser back/forward work, a pasted `#2026-03-<id>` opens straight on the sketch, a stale id falls back.
- [ ] **Step 4:** Commit `feat: month card, viewer, activity, about`.

### Task 8: End-to-end smoke tests

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/flow.spec.ts`
- Modify: `package.json` (`e2e: playwright test`; `webServer` runs `vite preview` on the built fixture site)

- [ ] **Step 1: Write tests** (desktop 1440×900 and phone 390×844 projects):
  - timeline loads, canvas present, no console errors;
  - click a month name → hash `#YYYY-MM`, month card shows the right count;
  - click a sketch → hash `#YYYY-MM-<8hex>`, viewer image `src` ends with `img/f/<id>.webp`, alt = title;
  - Esc twice → back to timeline; `page.goBack()` returns to the month;
  - `#2026-03-deadbeef` resolves to `#2026-03`;
  - `document.documentElement.scrollWidth <= innerWidth`;
  - with `tests/fixtures/empty` served (second `webServer` or env switch), page shows "nothing pinned up yet".
  Expose a test hook only in dev/test builds (`window.__wall.pick(id)` returning screen coords) so clicks on canvas pieces are deterministic.
- [ ] **Step 2:** `npm run build && npm run e2e` → all pass. Commit `test: e2e smoke through three levels`.

### Task 9: GitHub Action + README

**Files:**
- Create: `.github/workflows/sync-deploy.yml`, `README.md`

Workflow (`on: schedule '17 * * * *'`, `workflow_dispatch`, `push: branches [main]`; `permissions: contents: write`; `concurrency: sync-deploy` with `cancel-in-progress: false`):
1. checkout, setup-node 24 with npm cache, `npm ci`;
2. `actions/cache` restore of `public/img` with key `img-${{ github.run_id }}` and restore-keys `img-` (always saves a fresh one);
3. `npm run sync` with secrets `GDRIVE_KEY`, `DRIVE_FOLDER_ID` → step output `changed`;
4. if `changed == 'true'`: commit `public/manifest.json` as `github-actions[bot]` with message `chore: sync manifest` and push with the job token (this is the job pushing, not the builder);
5. if `changed == 'true' || github.event_name != 'schedule'`: `npm test`, `npm run build`, `npx wrangler pages deploy dist --project-name sketch-wall` with `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.

README sections, click-by-click for a non-developer: create Google Cloud project + enable Drive API + service account + JSON key; share the Drive folder with the service account email as Viewer; find the folder ID from its URL; create the Cloudflare Pages project (Direct Upload) and an API token with "Cloudflare Pages: Edit"; add the four GitHub secrets; run the workflow manually; filename rule and Description-as-note; how to re-enable the schedule after 60 days idle; local dev (`npm run fixture && npm run dev`).

- [ ] **Step 1:** Validate the workflow with `npx action-validator .github/workflows/sync-deploy.yml` (or `actionlint` if installed); expect no errors.
- [ ] **Step 2:** Dry run the deploy path locally without secrets: `npm run fixture && npm test && npm run build` succeeds and `dist/` contains `manifest.json` and `img/`.
- [ ] **Step 3:** Commit `ci: hourly drive sync and pages deploy; setup readme`. Real secrets and the first live run are done by the owner after they push.
