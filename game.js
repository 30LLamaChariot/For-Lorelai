const SAVE_KEY = "star-collector-save";
const TICK_MS = 50;
const SAVE_MS = 3000;
const COST_GROWTH = 1.15;

const UPGRADES = {
  betterClick: { baseCost: 10, perClick: 1, perSec: 0 },
  elfHelper: { baseCost: 50, perClick: 0, perSec: 1 },
};

// Placeholder names; real clues get swapped in later.
const MILESTONES = [
  { goal: 10, name: "Milestone One" },
  { goal: 100, name: "Milestone Two" },
  { goal: 1000, name: "Milestone Three" },
  { goal: 10000, name: "Milestone Four" },
];

// All mutable game state lives here. Rates and costs are derived from it.
const game = {
  stars: 0,
  totalStars: 0, // lifetime stars earned; drives milestones
  betterClickCount: 0,
  elfHelperCount: 0,
  lastTick: Date.now(),
};

const els = {
  stars: document.getElementById("stars"),
  perSec: document.getElementById("per-sec"),
  perClick: document.getElementById("per-click"),
  starButton: document.getElementById("star-button"),
  betterClick: document.getElementById("better-click"),
  betterClickCost: document.getElementById("better-click-cost"),
  betterClickOwned: document.getElementById("better-click-owned"),
  elfHelper: document.getElementById("elf-helper"),
  elfHelperCost: document.getElementById("elf-helper-cost"),
  elfHelperOwned: document.getElementById("elf-helper-owned"),
  milestoneName: document.getElementById("milestone-name"),
  milestoneText: document.getElementById("milestone-text"),
  milestoneBar: document.getElementById("milestone-bar"),
  milestoneFill: document.getElementById("milestone-fill"),
  reset: document.getElementById("reset"),
};

// <1000 raw, then K/M/B with 1 decimal.
function formatNumber(n) {
  n = Math.floor(n);
  if (n < 1000) return String(n);
  const units = [["K", 1e3], ["M", 1e6], ["B", 1e9]];
  let i = n >= 1e9 ? 2 : n >= 1e6 ? 1 : 0;
  let text = (n / units[i][1]).toFixed(1);
  // 999.96K rounds to "1000.0K" — promote to the next unit.
  if (parseFloat(text) >= 1000 && i < 2) {
    i += 1;
    text = (n / units[i][1]).toFixed(1);
  }
  return text + units[i][0];
}

function formatRate(n) {
  return Number.isInteger(n) ? formatNumber(n) : n.toFixed(1);
}

function upgradeCost(name, count) {
  return Math.ceil(UPGRADES[name].baseCost * Math.pow(COST_GROWTH, count));
}

const betterClickCost = () => upgradeCost("betterClick", game.betterClickCount);
const elfHelperCost = () => upgradeCost("elfHelper", game.elfHelperCount);
const starsPerClick = () => 1 + game.betterClickCount * UPGRADES.betterClick.perClick;
const starsPerSec = () => game.elfHelperCount * UPGRADES.elfHelper.perSec;

function currentMilestone() {
  return MILESTONES.find((m) => game.totalStars < m.goal) || null;
}

function render() {
  els.stars.textContent = formatNumber(game.stars);
  els.perSec.textContent = formatRate(starsPerSec());
  els.perClick.textContent = formatNumber(starsPerClick());

  els.betterClickCost.textContent = formatNumber(betterClickCost());
  els.betterClickOwned.textContent = formatNumber(game.betterClickCount);
  els.betterClick.disabled = game.stars < betterClickCost();

  els.elfHelperCost.textContent = formatNumber(elfHelperCost());
  els.elfHelperOwned.textContent = formatNumber(game.elfHelperCount);
  els.elfHelper.disabled = game.stars < elfHelperCost();

  const m = currentMilestone();
  if (m) {
    const idx = MILESTONES.indexOf(m);
    const prev = idx > 0 ? MILESTONES[idx - 1].goal : 0;
    const pct = Math.min(100, ((game.totalStars - prev) / (m.goal - prev)) * 100);
    els.milestoneName.textContent = `Next: ${m.name}`;
    els.milestoneText.textContent = `${formatNumber(game.totalStars)} / ${formatNumber(m.goal)}`;
    els.milestoneFill.style.width = `${pct}%`;
    els.milestoneBar.setAttribute("aria-valuenow", Math.floor(pct));
  } else {
    els.milestoneName.textContent = "All milestones reached!";
    els.milestoneText.textContent = formatNumber(game.totalStars);
    els.milestoneFill.style.width = "100%";
    els.milestoneBar.setAttribute("aria-valuenow", 100);
  }
}

function addStars(amount) {
  game.stars += amount;
  game.totalStars += amount;
}

function showFloat(x, y, text) {
  const el = document.createElement("span");
  el.className = "float";
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  document.body.appendChild(el);
  el.addEventListener("animationend", () => el.remove());
}

function collectStar(event) {
  addStars(starsPerClick());

  // Keyboard activation reports 0,0 — fall back to the button's center.
  const rect = els.starButton.getBoundingClientRect();
  const x = event.clientX || rect.left + rect.width / 2;
  const y = event.clientY || rect.top;
  showFloat(x, y, `+${formatNumber(starsPerClick())}`);

  render();
}

function buyBetterClick() {
  const cost = betterClickCost();
  if (game.stars < cost) return;
  game.stars -= cost;
  game.betterClickCount += 1;
  render();
}

function buyElfHelper() {
  const cost = elfHelperCost();
  if (game.stars < cost) return;
  game.stars -= cost;
  game.elfHelperCount += 1;
  render();
}

// Delta-time loop: dt comes from the wall clock, so throttled
// background-tab timers still credit the full elapsed time.
function tick() {
  const now = Date.now();
  const dt = Math.max(0, (now - game.lastTick) / 1000);
  game.lastTick = now;
  addStars(starsPerSec() * dt);
  render();
}

function save() {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        stars: game.stars,
        totalStars: game.totalStars,
        betterClickCount: game.betterClickCount,
        elfHelperCount: game.elfHelperCount,
      })
    );
  } catch (e) {
    // Storage unavailable or full; skip this save.
  }
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!data) return;
    const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);
    game.stars = num(data.stars);
    game.totalStars = Math.max(num(data.totalStars), game.stars);
    game.betterClickCount = Math.floor(num(data.betterClickCount));
    game.elfHelperCount = Math.floor(num(data.elfHelperCount));
  } catch (e) {
    // Corrupt save; start fresh.
  }
}

function resetGame() {
  if (!confirm("Reset all progress? This cannot be undone.")) return;
  game.stars = 0;
  game.totalStars = 0;
  game.betterClickCount = 0;
  game.elfHelperCount = 0;
  game.lastTick = Date.now();
  save();
  render();
}

els.starButton.addEventListener("click", collectStar);
els.betterClick.addEventListener("click", buyBetterClick);
els.elfHelper.addEventListener("click", buyElfHelper);
els.reset.addEventListener("click", resetGame);
window.addEventListener("beforeunload", save);

load();
game.lastTick = Date.now();
render();
setInterval(tick, TICK_MS);
setInterval(save, SAVE_MS);
