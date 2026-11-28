# Sketch Wall: design

Date: 2026-11-28
Approved prototype: `docs/prototype/sketch-wall.html` (open it in a browser; also published at https://claude.ai/artifact/WJHVBKaqSMxjTD35sqAAB6). The prototype is the visual and interaction reference. Where this document and the prototype disagree, this document wins.

## 1. What it is and why

A public website that shows every sketch the owner draws, hung on a wall in the order they were drawn. The owner draws in a loose, unfinished, sketchy style and wants:

- one place to see all their work in full, like pinning it up on a wall to admire;
- to see their own progress over time (the timeline, and a GitHub-style activity grid of how often they draw);
- a site other people can visit and share links to.

Only the owner adds art. Visitors only look.

Social media stays the place for reach; this site is the complete, ordered archive, including the messy studies.

## 2. Goals

1. A timeline wall of all sketches, oldest left, newest right, grouped by the month they were drawn.
2. A three-level flow: timeline → one month → one sketch, each level with its own shareable URL and browser-back support.
3. An activity view (daily grid + stats) that reflects real drawing dates.
4. Adding art takes no code and no website login: the owner drops an image into a Google Drive folder and it appears on the site within about an hour.
5. Free hosting with no usage limits the owner will hit. The owner tried Vercel several times and hit its limits; do not use Vercel.

## 3. Non-goals (for this version)

- Categories. Removed from the UI on purpose. Keep a `category` field possible in the data model later, but there is no filter, no subfolders, no category labels.
- Comments, likes, accounts, or any visitor input.
- An upload page or admin screen on the site.
- A custom domain (a free `*.pages.dev` address is fine; can be added later).
- "Then vs now" comparison, search, "new since last visit". Ideas for later.

## 4. Anti-goals (failure even if it works)

- Screen-distortion effects of any kind: scanlines, RGB split, CRT or vignette shaders, glitch flicker. The owner gets dizzy from them.
- Paper flapping, fluttering or constant wobble. An earlier prototype had this and it was rejected as "too much paper flipping".
- A spotlight / dark-room concept, cyberpunk/neon styling, or a generic gallery template. All were tried and rejected.
- The art being small or washed out. Lighting must never bleach pencil lines off white paper.
- Shared links that break when new sketches are added.

## 5. Look (locked)

"Sketchbook". Reference: the prototype.

- **Wall:** a large sheet of grey toned drawing paper (≈ `#c3c3be`) with visible paper tooth and faint fibres. White sketches stand out against it.
- **Palette:** graphite `#26262a`, white / white charcoal, one blue pencil `#2f4f9a`, one red pencil `#b8322a`, masking tape `#e8dfc6`, paper cards `#fbfbf8`. Nothing else. Single committed light look (no dark mode).
- **Type:** Nanum Pen Script for hand-lettered headings, years, month names and captions; Kalam for interface text. Lowercase hand-lettering (`march`, `mar`, `sketch wall`).
- **Timeline:** one long hand-drawn, slightly wobbly graphite line; a hand-drawn tick at the start of each month; month name hand-lettered above it (months with no sketches drawn lighter); the year hand-lettered small in blue pencil just above the first month of each year (kept small so the art fills the screen; changed 2026-11-28 at the owner's request); a red-pencil "→ now" at the far right. No doodles (removed on request).
- **Sketches:** taped up with two strips of masking tape, a soft shadow, very slight paper curl, a small pencil caption under each: `004 · mar 02` (running number in date order · month day).
- **Selection marks:** hovering or opening a month draws a red-pencil loop around its name; the hovered month block or sketch gets red pencil corner marks.
- **Panels:** white paper cards with a slightly uneven pencil border (asymmetric border-radius) and a small offset shadow.
- **Motion:** camera glides between views; sketches lift off the wall into the month grid. Nothing moves on its own except a barely visible parallax with the mouse on desktop. Everything respects `prefers-reduced-motion` (the OS setting is the only switch; amended by `2026-11-28-trim-chrome-design.md`).

## 6. Behaviour

### Level 1: Timeline (`/` with no hash)
- A 3D wall viewed straight on. Scroll wheel, horizontal drag/swipe and ← → move along it. Year buttons (top right) jump to the start of a year.
- Each month is a block of columns under its tick. A column stacks up to 3 sketches (was 5; shorter stacks let the camera come closer so the art reads bigger); more sketches start a new column. Months with no sketches still take a short stretch of wall, so gaps in drawing are visible.
- **Auto-fit zoom:** the camera picks the closest zoom at which every month on screen fits top to bottom (quiet stretches show sketches big; it pulls back only where a month stacks high). It must not oscillate. Prototype function: `needBottom()` / `fit()`.
- Phones show at least ~2–3 months across, start at the first month, and centre the wall between the year buttons and the activity bar.
- Hover a month name → red loop + corner marks; click → Level 2. Hover a sketch → it grows ~2.5× in place, switching to the full-size image so pencil strokes stay crisp; click → that sketch (Level 3). On touch, the first tap peeks and the second opens.
- No title card, no About, no motion button. Activity is an always-visible bottom bar (see `2026-11-28-trim-chrome-design.md`).

### Level 2: Month (`#YYYY-MM`)
- Camera moves to the month; its sketches lift off the wall and lay out in a grid sized to fill the free screen area (grid chosen to maximise total sketch area). Other sketches dim.
- Month card (left on desktop, bottom on phone): `page 2026.03`, big hand-lettered month name, year, count, calendar with drawn days circled in red (click a day → that day's first sketch), first/last drawn date, ‹ prev month · next month › (skipping empty months), "Back to timeline". On phone only name, year, count and the three buttons show.
- ← → or a horizontal swipe changes month. Esc / back / empty click → Level 1.

### Level 3: Sketch (`#YYYY-MM-<id>`)
- Full-screen viewer over the wall: the sketch large on a light paper background; notes card (right on desktop, below on phone) with number, hand-lettered title, date drawn, note, "3 of 5 in March 2026", prev / next / back to month.
- Zoom to see pencil strokes: wheel, double-click, pinch, +/−/Fit buttons, keyboard + − 0; drag to pan when zoomed; swipe to change sketch when not zoomed. ← → step within the month. Esc / back → Level 2.
- The viewer loads the full-size image; the wall only ever loads small versions.

### Activity (always-visible bottom bar)
- Daily grid like GitHub contributions: one square per day across the whole timeline, shade by sketches that day (0, 1, 2, 3+); hover shows date and count; click a day → that month (Level 2). Month labels above are clickable.
- Stats: total sketches, sketches this year, longest streak (consecutive days), busiest month.

### Routing
- Hash routes only (`#2026-03`, `#2026-03-<id>`); real back/forward navigation; a shared link opens straight on that month or sketch.
- **Sketch IDs must be stable**: derived from the Google Drive file ID (e.g. a short hash of it), not from position in the list. The prototype's `p004` numbering is a prototype shortcut and must not ship.
- The visible running number in captions (`004`) may change when older sketches are added; that is fine. Only the URL must be stable.

## 7. Adding art (owner workflow)

1. One Google Drive folder ("Sketch Wall"), flat, no subfolders.
2. File name is optional (changed 2026-11-28 at the owner's request). If it starts with `YYYY-MM-DD` then that is the date drawn and the rest is the title (`2026-03-02 two-minute gestures.jpg`). Otherwise the date is the photo's "date taken" (Drive `imageMediaMetadata.time`), else the upload day; camera names (`IMG_…`, `PXL_…`, `DSC…`) show as "untitled", other names as the title.
3. Optional note: whatever the owner types in the file's Drive **Description** box (e.g. "2B graphite, 20 min") shows as the note. Empty → no note row.
4. Removing a file from the folder removes it from the site at the next sync. Renaming updates title/date.
5. Accepted: JPG, PNG, WebP and HEIC (detected by content, so a HEIC renamed to .jpg still works; converted with heic-convert before resizing).
6. (Superseded: files without a date in the name are no longer skipped; see point 2.) The sync runs every 15 minutes (public repo, free Actions minutes).

## 8. Architecture (decided)

```
Google Drive folder ──(hourly GitHub Action, service account)──► make images + manifest ──► build site ──► wrangler pages deploy (direct upload) ──► Cloudflare Pages
                                                                       ▲ processed images kept in the Actions cache, never committed to git
```

- **Drive access:** a Google Cloud *service account* (robot login). The owner shares the folder with its email as Viewer; the folder stays private. Its JSON key is stored as a GitHub Actions secret. The owner creates the account and pastes the key; the builder writes click-by-click instructions.
- **Sync + deploy job (GitHub Actions, scheduled hourly + manual trigger + on push to the main branch):**
  1. List the folder (name, description, modified time, ID).
  2. Compare with `manifest.json` from the last deploy (by file ID + modified time).
  3. Download only new/changed files; produce per sketch a small wall image (long edge ≈ 640 px, WebP) and a full image (long edge ≈ 2400 px, WebP or high-quality JPEG). Processed images live in the GitHub Actions cache between runs; if the cache is gone, rebuild every image from Drive.
  4. Drop images of removed files; write `manifest.json` (id, title, date, note, width, height, image paths).
  5. If nothing changed and the code didn't change, stop: no deploy.
  6. Otherwise build the static site with the images and manifest inside it, and upload it to Cloudflare Pages with `wrangler pages deploy` (Direct Upload), using a Cloudflare API token stored as a GitHub secret.
- **Images never go into git.** The repo holds code only (plus, optionally, the small manifest for history). Deleting a sketch from Drive really removes it from the site.
- **Hosting:** Cloudflare Pages, free plan, `*.pages.dev`, Direct Upload project (not Git-connected builds). Fully static: no server code, no Functions, no runtime calls to Drive. Free plan facts checked against Cloudflare's docs: unlimited static requests and bandwidth, 20,000 files per deployment (≈ 10,000 sketches at two images each). Cloudflare R2 was considered and rejected: it needs a payment method to enable and has no hard spending cap.
- **Repo:** public, which keeps Actions minutes free. Owner's call if they prefer private (private repos have a monthly minutes allowance; an hourly no-change run is short).
- **Approaches considered:** (a) upload page with login + storage (Next.js on Vercel): rejected, more to secure and Vercel limits; (b) site reading Drive live per visitor: rejected, Drive is slow, images may not load into WebGL across origins, and the folder would have to be public; (c) Cloudflare Tunnel from the owner's PC: rejected, the site goes down when the PC is off; (d) images committed to the repo: rejected, git history grows forever and deletes never shrink it; (e) R2 storage: rejected, needs a card; (f) chosen: Drive as upload, hourly job, Direct Upload to Pages.

## 9. Constraints

- Free tiers only, and nothing that needs a payment method on file (Google Cloud service account, GitHub Actions, Cloudflare Pages).
- Must handle hundreds of sketches smoothly: wall uses small images and lazy texture loading for months far off-screen; full images only in the viewer.
- Works on phone, tablet and desktop; no horizontal page scroll; touch gestures as listed above.
- Accessibility: keyboard reachable (Tab, arrows, Esc), visible focus (red dashed outline), meaningful alt text (= title), reduced motion.
- The owner pushes to git themselves; the builder never pushes.

## 10. Left to the builder

- Frontend stack and file structure. Recommendation: Vite + TypeScript + Three.js (static output, matches the prototype's engine, testable). The owner deferred this choice while the look was open; confirm before building.
- Sync script language (Node recommended, same toolchain) and image library (e.g. sharp).
- How the stable ID is derived from the Drive file ID, and the exact image sizes.
- Lazy-loading strategy for very long walls.
- Test approach (unit tests for filename parsing, manifest diffing, layout/auto-fit, stats; an end-to-end smoke test through the three levels).
- Fonts may be self-hosted instead of Google Fonts.

## 11. Calls already made (from the design review; change if wrong)

- **Same-day order:** sketches with the same date sort by Drive created time, then by file name.
- **Phone photos:** images are auto-rotated from their EXIF orientation before resizing.
- **Stable ID:** first 8 hex characters of SHA-1 of the Drive file ID (e.g. `#2026-03-a1b2c3d4`); a collision check fails the sync loudly.
- **Hourly job staying alive:** GitHub disables scheduled workflows after 60 days with no repo activity, and since images are no longer committed, the job's runs alone don't count. Mitigation: the job commits the small `manifest.json` when it changes (keeps the repo active while the owner draws); the README tells the owner how to re-enable the schedule after a long break, and the manual trigger always works.
- **Repo size:** stays tiny (code + manifest). Images live only in the Actions cache and in Cloudflare Pages deployments.
- **Who pushes:** the owner pushes code; the job commits only `manifest.json` with its own GitHub token, and deploys to Cloudflare with its own API token. Neither conflicts with "the builder never pushes".
