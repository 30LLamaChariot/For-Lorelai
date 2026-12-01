# Star Collector

Star Collector is a small Christmas-themed incremental (clicker) game built with plain HTML, CSS, and JavaScript — no dependencies and no build step; just open `index.html` in a browser. Styling in `style.css` uses a dark, Christmasy palette of deep green, red, and gold with a light snowfall effect.

## Mechanics

- **Currency:** Stars (single currency). Clicking the big star earns `starsPerClick` Stars.
- **Upgrades** (cost = `ceil(baseCost × 1.15^owned)`):
  - **Better Click** — +1 Star/click, base cost 10.
  - **Elf Helper** — +1 Star/sec, base cost 50.
- **Game loop:** `setInterval` every 50ms; `dt` is computed from `Date.now()` (not the interval), so helpers keep accumulating in throttled background tabs.
- **Milestones:** 10, 100, 1000, 10000 (placeholder names in `MILESTONES`, to be replaced with real clues). Progress bar under the counter tracks *lifetime* stars earned (`totalStars`), so spending doesn't move it backwards.
- **Number formatting:** `formatNumber()` — raw below 1000, then K/M/B with 1 decimal.
- **Persistence:** saved to `localStorage` (key `star-collector-save`) every 3s and on `beforeunload`; loaded on boot. The "Reset" button wipes progress after a `confirm()`.

## Architecture

- All mutable state lives in the single `game` object in `game.js` (`stars`, `totalStars`, `betterClickCount`, `elfHelperCount`, `lastTick`). Costs and per-click/per-sec rates are derived from the counts, never stored.
- The UI is redrawn from `game` by `render()`. Every mutation of `game` must end with a `render()` call.
