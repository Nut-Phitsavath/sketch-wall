# Trim the chrome, Activity always on screen

Date: 2026-11-28. Amends `2026-11-28-sketch-wall-design.md` §6 (Level 1 bottom strip, Activity, About) and §5 (visible reduce-motion setting).

## Why
The owner wants the final site to be the art and the timeline. The About popover, the Reduce motion button and the top-left title card read as leftover tooling. Activity is worth seeing all the time, not behind a button.

## Decided (owner)
- Remove the **About** popover and its button.
- Remove the **Reduce motion** button.
- Remove the **top-left title card** ("sketch wall" + hint line).
- **Activity is always visible as the bottom bar** (approach A), replacing the button strip: one stats line (sketches, this year, longest streak, busiest month) above the day grid. On a phone the grid scrolls sideways with no visible scrollbar. Clicking a day or a month label opens that month, as before.

## Approaches considered
- **A. Bottom bar (chosen):** always readable, sits where the strip already is; costs some screen height.
- B. Drawn on the wall under each month: most "sketchbook", but unreadable when zoomed out and the stats need a home.
- C. Top-left card: brings back the corner chrome being removed.

## Builder's calls (correct if wrong)
- Reduced motion still follows the OS `prefers-reduced-motion` setting, now the only switch.
- The empty-wall message ("Nothing pinned up yet…") moves to a small pencil-card centred on the wall area.
- The year buttons (top right) stay.
- The bar stays visible at Level 1 and Level 2; the Level 3 viewer covers it as it covers everything.
- The bar starts scrolled to the newest week (right end), since recent drawing is what's interesting.
- The month card, popover offsets and the camera's free-band maths use the bar's real height, so nothing overlaps.
- `src/ui/about.ts` and its README mention are deleted, not left unused.
- Anti-goals unchanged: no motion added, no new colours.
