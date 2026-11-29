# Link preview and three small fixes

Owner approved 2026-11-29 from the test bench artifact ("proceed"), picture option A; the reduced-motion fix was dropped by the owner.

## Why
A shared link to the wall shows a bare URL. Owner wants a picture preview. The small fixes are the deferred issues from CLAUDE.md.

## Link preview
- The sync draws `public/og.jpg` (1200×630, JPEG) on every run: the latest 5 sketches in gilt frames with cream mats on the sage wall, a thin gilt timeline with ticks, and a "SKETCH WALL" wordmark bottom-left. Middle stays readable under a square crop.
- Text is not drawn by the server (sharp can't load the site's fonts reliably): the wordmark is a committed PNG (`sync/og-wordmark.png`, rendered once from Libre Caslon Text). The sketch count from the bench is left out of the image for the same reason.
- `index.html` gets og/twitter tags pointing to `https://sketch-wall.pages.dev/og.jpg?v=<manifest generated time>`, so apps re-fetch when the wall changes. The site address is written into the page; change it if a custom domain is added.
- Stale copy updated: description "Every sketch on one wall, hung in the order it was drawn.", theme colour `#3e4d42`, canvas label in museum wording.
- Links to one sketch get the same preview (preview tools ignore `#`). Not doing per-sketch previews.

## Fixes
1. Peeked sketch under the activity bar: while a timeline sketch is peeked, nudge it so its 2.5× size stays inside the visible area (below the top HUD, above the activity bar, inside the sides); it eases back as the peek fades. Pure helper `keepInView` in `src/fit.ts`, unit-tested.
2. Stray `#`: going back to the timeline removes the hash entirely (pushState to the bare address) instead of setting it to empty.
3. Month card read-out: the card is no longer a live region; a hidden live region announces only "March 2026, 7 sketches".

## Approaches considered
- Preview picture: A slice of the wall (picked), B newest sketch only, C one fixed image.
- Wordmark text: committed PNG (picked) vs adding a font-to-path library vs leaving text out.
