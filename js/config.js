"use strict";
// ============================================================
//  SO BUG EVEN — config & tuning knobs. Edit freely.
// ============================================================

// The word Lorelai receives at the very end (the key to the real-life puzzle).
// Stored base64-encoded so it isn't readable at a glance in the page source.
// To change it: in a browser console run  btoa("YOURWORD")  and paste the result here.
// (The current value is only a placeholder. Replace it with the real word before gifting.)
const KEY_WORD_B64 = "UElMTEJVRw==";

// Shown on the title screen and the final reveal.
const GAME_NAME = "So Bug Even";
const DEDICATION = "For Lorelai";
const FINAL_MESSAGE =
  "You did it. Every isopod, every binturong, every stick of gum — all of it was leading here. " +
  "Your key is below. You know what to do with it.";

const SAVE_KEY = "isopod-empire-save-v1";
const SAVE_MS = 5000;

// ---- Prestige tuning ----
const EYE_DIV = 1e9;            // Black Parade needs this many Isopods in one run
// Gain = floor(EYE_K * (1 + log10(runIso / EYE_DIV)) ^ EYE_POW). It follows the number of DIGITS you reached, not the
// raw size, so a runaway run can't hand you thousands: 1e9 -> 1, 1e12 -> 24, 1e15 -> 73, 1e20 -> 216 (before fic bonus).
const EYE_K = 1.5;
const EYE_POW = 2;
const EYE_PER = 0.1;            // each Eyeliner earned this epoch = +10% production
const KJ_DIV = 10000;              // Danger Days: gain = floor(KJ_K * sqrt(eyeEarned / KJ_DIV))
const KJ_K = 1.5;
const KJ_PER = 1.0;             // each Killjoy = +100% production
const EYE_COST_MULT = 2;       // every Eyeliner-tree upgrade costs this many times its base cost
const MASTERY_MULT = 3;         // each completed mission mastery = x3 production (permanent)

// ---- Mission goals ----
const MANDO_GOAL = 150000;       // lifetime Beskar earned in a single run to master the Bounty Hunt
const VOID_PARTS = 6;           // parts to collect to master the Void Run

// ---- The Final Upgrade ----
const FINAL_COST = 1.5e31;        // isopods (in one run, after Danger Days). ~1h of maxed-out AFK, tune to taste.

// ---- Offline progress ----
const OFFLINE_BASE_EFF = 0.5;   // fraction of normal speed while the tab is closed
const OFFLINE_BASE_CAP_H = 8;   // hours of offline time counted (upgrades raise this)

// ---- Economy ----
// Generator price growth ramps up with how many you own: cheap and fast early, brutal near the cap.
// The price of your (k+1)th unit is (base cost) x product of growth(j) for j < k, with growth rising from START to END over RAMP units.
const GROWTH_START = 1.15;
const GROWTH_END = 1.6;
const GROWTH_RAMP = 120;
const COST_GROWTH = 1.15;       // still used by Gum Factories / Binturongs helpers
// Max you can own of each generator (tier 1..16). Once maxed, its row disappears from the farm.
const GEN_MAX = [200, 200, 200, 150, 150, 150, 100, 100, 100, 75, 75, 50, 50, 25, 25, 10];
const GEN_MILESTONES = [10, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 700, 800, 1000]; // each x2

// ---- Fanfic (posted on AO3) ----
const FIC_UNLOCK = 1e6;         // lifetime Isopods before the Archive appears
const FIC_BASE_COST = 60;       // Words for the first fic; each later fic costs FIC_GROWTH x more
const FIC_GROWTH = 1.35;        // cost multiplier per fic already posted IN THAT SAME FANDOM
const FIC_PER = 0.05;           // each fic of a fandom = +5% to that fandom's bonus
const FIC_KUDOS_PER = 0.01;     // Kudos/sec per published fic
// Reading sessions cost Bookmarks: a rare drop from the "New Chapter Alert" mini-event.
// The alert appears at a random time between BM_INTERVAL[0] and BM_INTERVAL[1] seconds of ACTIVE play
// (offline / skipped time never earns them), and the bubble only stays for BM_WINDOW seconds.
const BM_INTERVAL = [480, 900];
const BM_WINDOW = 10;
const FIC_READ = [
  { hours: 0.25, cost: 1 },
  { hours: 1, cost: 3 },
  { hours: 4, cost: 8 },
];

// ---- Tiny Room: autoclicker, Mars the leopard gecko, the (empty) fish tank ----
const MARS_FED_SEC = 300;       // each treat keeps Mars "well fed" this many seconds
const MARS_FED_MAX = 900;       // ...stacking up to this much
const MARS_FED_MULT = 1.5;      // ALL production x this while Mars is well fed
const MARS_BOND_PER = 0.03;     // permanent +3% ALL production per bond level
const MARS_PETS_PER_BOND = 25;  // pets needed for one bond level (each treat is also +1 bond)
const MARS_FEED_MINUTES = 1;    // a treat costs this many minutes of current Isopods/sec (min 100)

// ---- Click combo (works for manual AND auto clicks) ----
const COMBO_MAX = 100;          // heat cap; each click adds 1 heat
const COMBO_DECAY = 6;          // heat lost per second (so ~6+ clicks/s keeps it climbing)
const COMBO_MULT = 3;           // scoop value multiplier at full heat (scales linearly from x1)

// Auto-scoops only get this fraction of the "% of Isopods/sec per scoop" bonus (manual scoops get all of it).
// Per-scoop % is tiny on purpose (base 0.2%, 0.5% with The Isopod Whisperer): scoop multipliers stack, and
// at 40 auto-scoops/s the old 3-8% made clicking ~7x all your generators combined.
const AUTO_PROD_SHARE = 0.25;

// ---- Blind Boxes (gacha). Collection persists through every reset. ----
const GACHA_UNLOCK = 1e4;       // lifetime Isopods before the Blind Boxes tab appears
const GACHA_FREE_SEC = 1800;    // a free box every 30 minutes of game time (offline counts)...
const GACHA_FREE_CAP = 3;       // ...storing up to this many
const GACHA_COST_MINUTES = 10;  // a paid box costs this many minutes of current Isopods/sec...
const GACHA_COST_MIN = 2000;    // ...but never less than this
const GACHA_ODDS = { rare: 0.25, secret: 0.04 };
const GACHA_PITY_R = 8;         // at least one rare-or-better every 8 boxes of a series
const GACHA_PITY_S = 50;        // a guaranteed secret every 50 boxes of a series
const GACHA_SHARDS = { c: 1, r: 4, s: 15 };      // shards from a duplicate, by rarity
const GACHA_TRADE = { c: 12, r: 35, s: 100 };    // shard price to pick a figure you're missing
const GACHA_FIG_BONUS = 0.01;   // each unique figure: +1% ALL production
const GACHA_SERIES_BONUS = 1.1; // each completed series: x1.1 ALL production

// Second way to get Bookmarks: bookmark a fic you liked by spending Kudos. Each purchase costs more.
const BM_KUDOS_BASE = 100;
const BM_KUDOS_GROWTH = 1.3;

// ---- Autobuyers: they run every tick. Fraction of your current currency they may spend per pass. ----
const AUTO_FRAC = 0.5;          // generators / factories / binturongs
const AUTO_FRAC_BIG = 1;        // with the "I Don't Love You" upgrade

// ---- Global pacing knobs ----
const PROD_SCALE = 0.2;          // multiplies every generator's output
const GEN_COST_SCALE = 10;      // multiplies every generator's price
