# So Bug Even

A personalized, multi-hour incremental (idle) game titled **So Bug Even** (the localStorage save key keeps its original name so existing saves survive) built as a gift for Lorelai. Plain HTML, CSS, and JavaScript — no dependencies and no build step; just open `index.html` in a browser. Theme: isopods, binturongs, gum, My Chemical Romance, The Mandalorian, Warframe. Dark "Black Parade" palette (ink black, bone white, blood red, gold).

The whole game builds toward one real-life payoff: the **Final Upgrade** reveals a secret word (the key to an IRL puzzle). Letters are teased progressively via milestones.

## Files

- `index.html` / `style.css` — shell and styling.
- `js/config.js` — **all tuning knobs and personal text** (key word, dedication, prestige formulas, mission goals, `FINAL_COST`, offline rates). Start here to rebalance.
- `js/data.js` — content: generators, every upgrade (`UPGRADES` via `U()`/`E()`/`K()`), teaser milestones, achievements, story lines, ticker facts, mini-event types.
- `js/engine.js` — all game logic; **no DOM access**. State, derived rates, actions, prestige, missions, tick, offline, save/load.
- `js/audio.js` — synthesized Web Audio sound effects (`SFX`), no asset files.
- `js/ui.js` — builds every panel once, `render()` updates text/visibility only.
- `js/main.js` — boot, 50ms main loop, autosave.

Scripts are classic (non-module) and share globals; load order is config → data → engine → audio → ui → main.

## Game structure

- **Run economy:** Isopods (scoop to click, 16 generators with CC-style costs, `COST_GROWTH` 1.15, x2 at owned-count milestones). Gum (factories → Sugar Rush buff; gum also buys Binturongs and gum upgrades). Popcorn Musk (binturongs → global multiplier that *drops when spent*).
- **Black Parade** (prestige 1, needs 1e9 run Isopods): gives Eyeliner (x(1+0.1·earned) production + a branching tree). Resets the run, and un-commits the mission.
- **Missions** (unlocked after first Black Parade; commit to ONE per run, Killjoy `k0` lifts that): **Bounty Hunt** (timed squads → Beskar) and **Void Run** (relics → Ducats, collect 6 Prime parts). Mastering each (permanent, x3 production) is required for Danger Days.
- **Danger Days** (prestige 2, needs both masteries): gives Killjoys, resets Eyeliner and its tree too. Killjoy tree never resets. Unlocks the **Final Upgrade** (`FINAL_COST` Isopods in one run).
- **Teasers:** `TEASER_MILESTONES` (8) each reveal one letter of the key, in a fixed shuffled order (`revealOrder`). The key is `KEY_WORD_B64` (base64) in `config.js`.
- **Fanfic Archive** (unlocks at `FIC_UNLOCK` lifetime Isopods; persists through Black Parade, resets on Danger Days): Words (from `wordsPerSec`: binturongs +10% each, Sugar Rush x2, mission mastery +50% each, plus a click button) are spent to publish fics in 5 fandoms (`FANDOMS`). Each fic gives +5% to its fandom's bonus — MCR: Eyeliner gain, Mandalorian: Beskar, Warframe: Void Traces, Binturong: Musk, Isopod: all production — and passive Kudos. Kudos buy `fic` upgrades. **Reading sessions** (`FIC_READ`, `readFic`) fast-forward game time via `advance()` at `fx.readEff` efficiency and cost rare **Bookmarks**, which only drop from the "New Chapter Alert" mini-event (own timer in `spawnEvent`, `BM_INTERVAL`/`BM_WINDOW`; never earned offline or during skips).
- **Offline:** capped hours × efficiency from `fx.offCap`/`fx.offEff`, simulated by `advance()` in 1s steps (quiet: no events/sfx).
- **Mini-events:** floating clickable bubbles (Wild Isopod, Popcorn Cloud, Gum Bubble, Void Fissure, Zoomies).

## Architecture rules

- All mutable state lives in the single `game` object (`newGame()` in `engine.js`); costs/rates/multipliers are derived (`computeFx` aggregates owned upgrades into `fx`), never stored. Upgrades are looked up via `UP_BY_ID`; `game.up[id]` marks ownership.
- Upgrade `kind` decides reset scope: `shop/gum/musk/mando/void` reset every Black Parade; `eye` and `fic` reset on Danger Days; `kj` never.
- `engine.js` must stay DOM-free; it talks to the UI through the `hooks` object. UI click handlers must end with `render()`.
- Save key: `isopod-empire-save-v1` (legacy name; do not change or saves are lost) (localStorage, every 5s, on hide/unload). Changing `newGame()` shape is safe: saves are merged onto fresh defaults.
- Browser-console helpers: `dbg.warp(seconds)`, `dbg.give("iso", 1e12)` (currencies: iso gum musk eye kj beskar ducats), `dbg.state()`.

## Testing note

The sandbox this was authored in had no JS runtime, so the code has been syntax-checked and statically scanned for undefined identifiers, but **not executed**. Pacing numbers come from a Python model of the generator curve, not play-testing. Expect to tune `config.js` / costs in `data.js` after real play.
