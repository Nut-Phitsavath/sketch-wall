# sketch wall: notes for Claude

A public site that hangs every sketch on a 3D wall in the order it was drawn. Static Vite + TypeScript + Three.js site; a GitHub Action syncs a Google Drive folder every 15 min and deploys to Cloudflare Pages.

## Read first
- Spec (binding): `docs/superpowers/specs/2026-11-28-sketch-wall-design.md`, amended by `2026-11-28-trim-chrome-design.md`.
- Visual reference: `docs/prototype/sketch-wall.html` (the spec wins where they differ).
- Setup for the owner: `README.md`.

## Map
- `sync/`: Node job run by the Action. `drive.ts` (service account, read-only), `plan.ts` (diff vs last manifest), `parse.ts` (dates/titles), `images.ts` (sharp → 640px wall + 2400px full WebP; HEIC converted with heic-convert, detected by content), `run.ts` (orchestrates, writes `public/manifest.json`).
- `src/`: site. Pure, unit-tested: `data.ts`, `layout.ts`, `fit.ts` (camera auto-fit), `showcase.ts` (month grid), `stats.ts`, `router.ts`. Three.js: `scene/`. DOM: `ui/` (month card, viewer, activity bar).
- `.github/workflows/sync-deploy.yml`: `*/15` cron + manual "Run workflow" + push to `main`. Deploys only when Drive changed (or on push/manual). Commits `public/manifest.json` after a successful deploy.

## Decisions already made (don't reopen without the owner)
- Look: "sketchbook" (grey toned paper, graphite, one blue + one red pencil, masking tape). Fonts Nanum Pen Script + Kalam. No dark mode.
- Never: screen-distortion effects (scanlines, RGB split, vignette), paper flutter/wobble, spotlight/neon/cyberpunk, categories.
- Owner removed: title card, About, reduce-motion button. Reduced motion follows the OS setting only.
- Wall: 3 sketches per column (was 5) so art reads bigger; small blue year labels above the first month (no big headings).
- Hover a wall sketch → grows 2.5× in place with the full image; click opens it. Touch: first tap peeks, second opens.
- Activity: one slim full-width bottom bar (stats left, stretched day grid right). Owner finds it still a bit awkward. Parked idea: draw activity as pencil ticks on the timeline itself and drop the bar.
- Dates: file name starting `YYYY-MM-DD` wins → else photo "date taken" (Drive `imageMediaMetadata.time`) → else upload day. Camera names (`IMG_…`, `PXL_…`) show "untitled". No renaming needed. Owner asked "why not upload day only"; recommendation given to keep the current order; not changed.
- Hosting: Cloudflare Pages **Direct Upload** project (not Git-connected; the Action uploads the site with images). No Vercel, no R2, nothing needing a card. Images never go in git.
- Repo is public (unlimited Actions minutes). Secrets: `GDRIVE_KEY`, `DRIVE_FOLDER_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`; optional variable `PAGES_PROJECT`.

## Working here
- Branches: `main` is live (pushes deploy). Owner commits and pushes; only commit when asked, never push.
- Tests: `npm test` (vitest, unit), `npm run e2e` (Playwright on installed Chrome, desktop + phone). `npx tsc -p .` for types.
- Dev: `npm run fixture` (≈40 fake sketches into git-ignored `fixture-public/`) then `npm run dev`. Vite refuses a second server while an old one runs; e2e servers use `--bypass-lock`. Stray servers must be stopped by the owner (`Stop-Process -Id <pid>`).
- Check UI at phone (390), tablet (820) and desktop (1440) before calling it done.

## Status (2026-11-28)
- Live on `*.pages.dev`. First real sync skipped the owner's two photos (HEIC renamed to .jpg). HEIC support + clearer skip reasons + JWT auth were added afterwards; confirm the next Action run shows the sketches.
- Known small issues (deferred): a peeked sketch near the bottom can slide under the activity bar; a failed texture load stays blank until reload; no message if the page can't load the manifest/WebGL; trailing `#` after returning to the timeline; activity grid jumps to newest week on phone resize; OS reduced-motion change needs a reload; the month card's aria-live re-reads all calendar days.
- Possible next: Activity redesign (timeline ticks), the small issues above.
