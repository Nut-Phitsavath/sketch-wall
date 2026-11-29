# sketch wall: notes for Claude

A public site that hangs every sketch on a 3D wall in the order it was drawn. Static Vite + TypeScript + Three.js site; a GitHub Action syncs a Google Drive folder every 15 min and deploys to Cloudflare Pages.

## Read first
- Spec (binding): `docs/superpowers/specs/2026-11-28-sketch-wall-design.md`, amended by `2026-11-28-trim-chrome-design.md`.
- Visual reference: `docs/prototype/sketch-wall.html` (the spec wins where they differ).
- Setup for the owner: `README.md`.

## Map
- `sync/`: Node job run by the Action. `drive.ts` (service account, read-only), `plan.ts` (diff vs last manifest), `parse.ts` (dates/titles), `images.ts` (sharp → 640px wall + 2400px full WebP; HEIC converted with heic-convert, detected by content), `og.ts` (link-preview picture `public/og.jpg`, latest sketches framed; wordmark is the pre-rendered `og-wordmark.png` because sharp can't load web fonts), `run.ts` (orchestrates, writes `public/manifest.json`).
- `src/`: site. Pure, unit-tested: `data.ts`, `layout.ts`, `fit.ts` (camera auto-fit), `showcase.ts` (month grid), `stats.ts`, `router.ts`. Three.js: `scene/`. DOM: `ui/` (month card, viewer, activity bar).
- `drive-trigger/Code.gs`: Google Apps Script the owner runs in their Google account; every 5 min it fingerprints the Drive folder and, only on change, calls the GitHub API to start `sync-deploy.yml` (GitHub's cron is often hours late). Setup in README step 4.
- `.github/workflows/sync-deploy.yml`: `*/15` cron + manual "Run workflow" + push to `main`. Deploys only when Drive changed (or on push/manual). Commits `public/manifest.json` after a successful deploy.

## Decisions already made (don't reopen without the owner)
- Look: "Museum green" (owner picked it 2026-11-28 from a comparison artifact, replacing the old "sketchbook" look): sage painted wall `#3e4d42`, thin gilt timeline/ticks/year labels `#d8b56a`, sketches hung straight in thin gilt frames with cream mats (no tape, no curl), cream "museum label" cards (`#f1ece0`, ink `#1f2620`, bronze accent `#7a5a1e`). Fonts Libre Caslon Text (headings, wall month names in spaced caps) + DM Mono (dates, UI). No dark mode. The spec's sketchbook look is superseded on colour/fonts only; layout rules still hold.
- Never: screen-distortion effects (scanlines, RGB split, vignette), paper flutter/wobble, spotlight/neon/cyberpunk, categories.
- Owner removed: title card, About, reduce-motion button. Reduced motion follows the OS setting only.
- Wall: 3 sketches per column (was 5) so art reads bigger; small gold year labels above the first month (no big headings).
- Hover a wall sketch → grows 2.5× in place with the full image; click opens it. Touch: first tap peeks, second opens.
- Activity: full-width darker green band flush to the bottom (stats left, day grid right; stacked below 900px). GitHub-style grid: always spans at least the past year up to today; days stretch to fill the width (max 13px tall); empty days faint green, sketch days in gold shades. Parked idea: activity as ticks on the timeline itself.
- Dates: file name starting `YYYY-MM-DD` wins → else photo "date taken" (Drive `imageMediaMetadata.time`) → else upload day. Camera names (`IMG_…`, `PXL_…`) show "untitled". No renaming needed. Owner asked "why not upload day only"; recommendation given to keep the current order; not changed.
- Hosting: Cloudflare Pages **Direct Upload** project (not Git-connected; the Action uploads the site with images). No Vercel, no R2, nothing needing a card. Images never go in git.
- Repo is public (unlimited Actions minutes). Secrets: `GDRIVE_KEY`, `DRIVE_FOLDER_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; optional variable `PAGES_PROJECT`.

## Working here
- Branches: `main` is live (pushes deploy). Owner commits and pushes; only commit when asked, never push.
- Owner wants a one-line git history: `pull.rebase true` is set. The Action commits `public/manifest.json` to `main` after deploys, so pull (rebase) before pushing; never create merge commits on `main`.
- Tests: `npm test` (vitest, unit), `npm run e2e` (Playwright on installed Chrome, desktop + phone). `npx tsc -p .` for types.
- Dev: `npm run fixture` (≈40 fake sketches into git-ignored `fixture-public/`) then `npm run dev`. Vite refuses a second server while an old one runs; e2e servers use `--bypass-lock`. Stray servers must be stopped by the owner (`Stop-Process -Id <pid>`).
- Check UI at phone (390), tablet (820) and desktop (1440) before calling it done.

## Status (2026-11-29)
- Live on `sketch-wall.pages.dev` with the owner's real sketches (HEIC works). Museum green look deployed.
- Full-size hover image decodes off the main thread (`ImageBitmapLoader`, flipY); not yet checked on iPhone Safari that it shows the right way up.
- Fixed 2026-11-29: page shows a message if the manifest/WebGL fails; failed wall textures retry after 15 s; activity grid keeps its scroll on resize.
- Link preview added 2026-11-29 (og tags in `index.html`, image URL stamped with the manifest time by `vite.config.ts`; site address is hard-coded there). Fixed the same day: peeked sketch nudged clear of the activity bar; no stray `#` after returning to the timeline; month card announces only "march 2026, N sketches".
- Known small issue (owner chose not to fix): OS reduced-motion change needs a reload.
- Possible next: Activity as timeline ticks.
