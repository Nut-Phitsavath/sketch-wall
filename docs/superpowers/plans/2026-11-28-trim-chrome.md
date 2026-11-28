# Trim Chrome Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove About, Reduce motion and the title card, and make Activity an always-visible bottom bar.

**Architecture:** DOM/CSS changes in `index.html`, `src/ui/style.css`, `src/main.ts`; `src/ui/activity.ts` renders into the bar on load and on resize. No scene or sync changes beyond the HUD-height input the scene already reads.

**Tech Stack:** Vite + TypeScript, Playwright e2e.

**Spec:** `docs/superpowers/specs/2026-11-28-trim-chrome-design.md` (amends `2026-11-28-sketch-wall-design.md`).

## Global Constraints

- No new colours, no added motion. Palette and fonts unchanged.
- Reduced motion follows OS `prefers-reduced-motion` only.
- No visible scrollbar on the bar's sideways-scrolling grid; no horizontal page scroll.
- Never push; commit on `feat/build`.

## Review Focus

1. **Phone month view:** the month card sits above the bar and the sketch grid fits between the top and the card, nothing overlapping. Test in Task 2 (`mpanel` bottom ≤ bar top, phone project).
2. **Window resize:** the bar re-renders cell size and the camera band follows the new bar height. Test in Task 2 (resize then overlap check).
3. **Empty wall:** bar shows `0 sketches`, empty grid, and the wall note; no errors. Test in Task 1/2 (empty e2e).
4. **Keyboard:** arrow keys inside the bar scroll the grid rather than walking the wall (existing `.heat-wrap` guard). Covered by existing code; no new test.
5. **Single-year wall:** year buttons absent and the top band still computes (no NaN band). Covered by fixture (two years) only; accepted.

---

### Task 1: Remove About, Reduce motion and the title card; empty note on the wall

**Files:**
- Modify: `index.html`, `src/main.ts`, `src/ui/style.css`, `README.md`, `docs/superpowers/specs/2026-11-28-sketch-wall-design.md` (§5 motion line, §6 strip/About)
- Delete: `src/ui/about.ts`
- Test: `tests/e2e/flow.spec.ts`

**Interfaces:**
- Produces: `<div id="emptyNote" class="hud empty card" hidden>` centred on the wall, shown when `manifest.sketches` is empty, text `Nothing pinned up yet. New sketches appear here within the hour.`

- [ ] **Step 1: Failing tests** in `flow.spec.ts`:
  - `test('only the art and the timeline: no title card, About or motion button')`: `#bAbout`, `#bMotion`, `.brand` each have count 0.
  - change `an empty wall says so…` to expect `#emptyNote` visible with text `/Nothing pinned up yet/` (instead of `#hint`).
- [ ] **Step 2:** `npx playwright test --project=desktop -g "only the art|empty wall"` → FAIL.
- [ ] **Step 3:** Remove `.brand` card (and `#hint`, `HINTS`), `#popAbout`, `#bAbout`, `#bMotion`, the `.sep`, `renderAbout` import and file, the motion toggle code; reduced motion = `matchMedia(...).matches` read once and passed to scene/viewer. Add `#emptyNote`. Remove `.brand`, `.about` CSS. README: drop the About line. Spec: amend §5/§6 to point at the trim design.
- [ ] **Step 4:** `npx tsc -p . && npx vitest run && npx playwright test` → all PASS.
- [ ] **Step 5:** Commit `feat: drop about, motion toggle and title card`.

### Task 2: Activity as the always-visible bottom bar

**Files:**
- Modify: `index.html` (`#strip` becomes `<footer class="hud bar card" id="strip">` holding `#stats` and `#heatWrap`; `#popActivity` removed), `src/ui/activity.ts`, `src/main.ts`, `src/ui/style.css`
- Test: `tests/e2e/flow.spec.ts`

**Interfaces:**
- Consumes: `renderActivity(sketches, months, go)` (unchanged signature).
- Produces: after render, `#heatWrap.scrollLeft` = its max (newest week in view).

- [ ] **Step 1: Failing tests:**
  - rewrite `activity shows the stats and opens a month`: without clicking anything, `#stats` contains `${total} sketches`; click last enabled `#heatMonths button` → URL `#2026-04`.
  - `test('the bar starts on the newest week')`: `#heatWrap` `scrollLeft + clientWidth >= scrollWidth - 1`.
  - `test('month card and bar never overlap')`: at `/#2026-03`, `mpanel.getBoundingClientRect().bottom <= strip.getBoundingClientRect().top`; then `page.setViewportSize` to 700×700 and check again.
- [ ] **Step 2:** run them → FAIL.
- [ ] **Step 3:** Render activity on boot and on `resize`; scroll `#heatWrap` to the end after render. Bar CSS: bottom-centred card, `width:min(860px, calc(100% - 32px))`, stats line above grid, `.heat-wrap` keeps hidden scrollbar. `--strip-h` already tracks `#strip` height via the existing ResizeObserver, so `.mpanel` and the camera band follow it. Remove popover code (`POPS`, `closePops`, `openPop`) and the Esc-closes-popover branch.
- [ ] **Step 4:** `npx tsc -p . && npx vitest run && npx playwright test` → all PASS; screenshot desktop 1440×900, tablet 820×1180, phone 390×844 at `/` and `/#2026-03`.
- [ ] **Step 5:** Commit `feat: activity bar always on screen`.
