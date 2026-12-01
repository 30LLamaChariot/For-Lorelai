"use strict";
// ============================================================
//  SO BUG EVEN — engine. No DOM in here: state, math, actions.
//  The UI registers callbacks on `hooks` and redraws via render().
// ============================================================

const hooks = {
  sfx: () => {}, story: () => {}, toast: () => {}, achievement: () => {},
  milestone: () => {}, final: () => {}, floatText: () => {},
};

// ---------- Formatting ----------
const SUFFIXES = ["", "K", "M", "B", "T", "Qa", "Qi", "Sx", "Sp", "Oc", "No", "Dc"];
function fmt(n, decimals) {
  if (!isFinite(n)) return n > 0 ? "∞" : "0";
  if (n < 0) return "-" + fmt(-n, decimals);
  if (n < 1000) {
    if (decimals && !Number.isInteger(n)) return n < 10 ? n.toFixed(2) : n.toFixed(1);
    return String(Math.floor(n));
  }
  let tier = Math.floor(Math.log10(n) / 3);
  if (tier >= SUFFIXES.length) {
    const e = Math.floor(Math.log10(n));
    return (n / Math.pow(10, e)).toFixed(2) + "e" + e;
  }
  let text = (n / Math.pow(1000, tier)).toFixed(2);
  if (parseFloat(text) >= 1000) { tier++; text = (n / Math.pow(1000, tier)).toFixed(2); }
  return text + SUFFIXES[tier];
}
function fmtTime(sec) {
  if (!isFinite(sec)) return "never";
  sec = Math.max(0, Math.round(sec));
  if (sec < 60) return sec + "s";
  if (sec < 3600) return Math.floor(sec / 60) + "m " + (sec % 60) + "s";
  if (sec < 86400) return Math.floor(sec / 3600) + "h " + Math.floor((sec % 3600) / 60) + "m";
  return Math.floor(sec / 86400) + "d " + Math.floor((sec % 86400) / 3600) + "h";
}

// ---------- State ----------
function freshMando() { return { beskar: 0, total: 0, jobs: [], lastBid: null }; }
function freshFic() { return { words: 0, kudos: 0, bookmarks: 0, bmNext: 0, bmBought: 0, total: 0, reads: 0, fics: { mcr: 0, gerard: 0, mikey: 0, frank: 0, ray: 0, bob: 0, mando: 0, spidey: 0 }, order: [] }; }
function freshVoid() { return { traces: 0, ducats: 0, total: 0, parts: Array(VOID_PARTS).fill(0), cracked: 0, since: 0, cd: 0, last: null }; }

function newGame() {
  return {
    v: 1, clock: 0,
    iso: 0, runIso: 0, lifeIso: 0,
    gens: Array(GENS.length).fill(0),
    gum: 0, factories: 0,
    musk: 0, binturongs: 0,
    eyeliner: 0, eyeEarned: 0, parades: 0,
    killjoys: 0, kjEarned: 0, dd: 0,
    up: {},
    mastered: { mando: false, void: false },
    mission: { choice: null, mando: freshMando(), void: freshVoid() },
    buffs: [], sugarUntil: 0,
    ev: { next: 40, cur: null },
    ms: {}, ach: {}, storySeen: {}, log: [],
    fic: freshFic(),
    finalBought: false,
    mars: { fedUntil: 0, treats: 0, pets: 0 },
    tank: 0,
    heat: 0,
    pace: {},
    runStart: 0,
    history: [],
    gacha: { free: 0, nextFree: 0, opened: 0, shards: 0, owned: {}, pity: {} },
    seen: { tutorial: false },
    tabSeen: {},
    autoOn: { gens: true, shop: true, gum: true, sanc: true },
    abil: {},
    autoAcc: 0,
    settings: { muted: false, vol: 0.5 },
    stats: { clicks: 0, events: 0, rushes: 0, bounties: 0, relics: 0, totalParades: 0 },
    savedAt: Date.now(), created: Date.now(),
  };
}

let game = newGame();
let fx = null;
let msMult = [];      // cached per-generator milestone multipliers
let silent = false;   // true while fast-forwarding (offline / warp): no sound effects
const sfx = name => { if (!silent) hooks.sfx(name); };

function genMsMult(n) {
  let c = 0;
  for (const m of GEN_MILESTONES) { if (n >= m) c++; else break; }
  return Math.pow(2, c);
}
function refreshMs() { msMult = game.gens.map(genMsMult); }

function computeFx(g) {
  const f = {
    global: 1, click: 1, clickProd: 0.002, gumRate: 1, sugarMult: 3, sugarDur: 30, autoSugar: false,
    muskRate: 1, muskPower: 1, offEff: OFFLINE_BASE_EFF, offCap: OFFLINE_BASE_CAP_H, autoBuy: false,
    eventRate: 1, eventPower: 1, startIso: 0, eyeGain: 1, kjGain: 1, both: false, lowgens: 1, highgens: 1,
    bSlots: 1, bReward: 1, bSuccess: 0, bAuto: false, vRate: 1, vAuto: false, vRadiant: false, vDucat: 1, vLuck: 0, vCost: 1, vNoDupe: false, vPity: 0, bSpeed: 1, bFail: 0,
    wordRate: 1, kudosRate: 1, readEff: 0.5, bmRate: 1, autoClick: 0, aGens: false, aShop: false, aGum: false, aSanc: false, autoBig: false,
  };
  for (let i = 0; i < GENS.length; i++) f["gen" + i] = 1;
  for (const id in g.up) {
    const u = UP_BY_ID[id];
    if (!u) continue;
    for (const [k, op, v] of u.fx) {
      if (op === "x") f[k] *= v; else if (op === "+") f[k] += v; else f[k] = true;
    }
  }
  f.offEff = Math.min(1, f.offEff);
  f.readEff = Math.min(1, f.readEff);
  return f;
}
function refreshFx() { fx = computeFx(game); refreshMs(); }

// ---------- Derived values ----------
const eyeMult = () => 1 + EYE_PER * game.eyeEarned;
const kjMult = () => 1 + KJ_PER * game.kjEarned;
const masteryMult = () => Math.pow(MASTERY_MULT, (game.mastered.mando ? 1 : 0) + (game.mastered.void ? 1 : 0));
const muskMult = () => 1 + 0.1 * Math.sqrt(game.musk) * fx.muskPower;
const partsHeld = () => game.mission.void.parts.reduce((a, b) => a + b, 0);
const partsMult = () => Math.pow(1.3, partsHeld());
const sugarActive = () => game.clock < game.sugarUntil;
function buffMult() { let m = 1; for (const b of game.buffs) m *= b.x; return m; }
const ficOn = () => game.lifeIso >= FIC_UNLOCK || game.fic.total > 0;
const ficBonus = id => 1 + FIC_PER * game.fic.fics[id];
const masteredCount = () => (game.mastered.mando ? 1 : 0) + (game.mastered.void ? 1 : 0);
const globalMult = () => fx.global * gachaMult() * marsMult() * tankMult() * eyeMult() * kjMult() * masteryMult() * muskMult() * partsMult() * ficBonus("gerard");
const prodMult = () => globalMult() * (sugarActive() ? fx.sugarMult : 1) * buffMult();

// ---------- Blind Boxes ----------
const gachaOn = () => game.lifeIso >= GACHA_UNLOCK || game.gacha.opened > 0;
const gachaUnique = () => Object.keys(game.gacha.owned).filter(id => GACHA_FIGS[id] && game.gacha.owned[id] > 0).length;
const seriesOwned = se => se.figs.filter(f => game.gacha.owned[f.id] > 0).length;
const seriesDone = se => seriesOwned(se) === se.figs.length;
const gachaMult = () => (1 + GACHA_FIG_BONUS * gachaUnique()) * Math.pow(GACHA_SERIES_BONUS, GACHA_SERIES.filter(seriesDone).length);
const gachaCost = () => Math.max(GACHA_COST_MIN, isoPerSec() * 60 * GACHA_COST_MINUTES);
function pityOf(sid) { const p = game.gacha.pity; if (!p[sid]) p[sid] = { r: 0, s: 0 }; return p[sid]; }
// Open one box of a series. `free` uses a stored free box, otherwise pays Isopods. Returns the result or null.
function openBox(sid, free) {
  const se = GACHA_SERIES.find(x => x.id === sid), g = game.gacha;
  if (!se || !gachaOn()) return null;
  if (free) { if (g.free < 1) return null; g.free--; if (g.free < GACHA_FREE_CAP && g.nextFree <= game.clock) g.nextFree = game.clock + GACHA_FREE_SEC; }
  else { const c = gachaCost(); if (game.iso < c) return null; game.iso -= c; }
  const pt = pityOf(sid);
  pt.r++; pt.s++;
  const roll = Math.random();
  let rar = roll < GACHA_ODDS.secret ? "s" : roll < GACHA_ODDS.secret + GACHA_ODDS.rare ? "r" : "c";
  if (pt.s >= GACHA_PITY_S) rar = "s";
  else if (pt.r >= GACHA_PITY_R && rar === "c") rar = "r";
  if (rar !== "c") pt.r = 0;
  if (rar === "s") pt.s = 0;
  const pool = se.figs.filter(f => f.r === rar);
  const fig = pool[Math.floor(Math.random() * pool.length)];
  const isNew = !(g.owned[fig.id] > 0);
  g.owned[fig.id] = (g.owned[fig.id] || 0) + 1;
  const shards = isNew ? 0 : GACHA_SHARDS[rar];
  g.shards += shards;
  g.opened++;
  sfx(rar === "s" ? "rare" : isNew ? "level" : "catch");
  return { fig, isNew, shards, free };
}
function tradeShards(figId) {
  const f = GACHA_FIGS[figId], g = game.gacha;
  if (!f || g.owned[figId] > 0 || g.shards < GACHA_TRADE[f.r]) return false;
  g.shards -= GACHA_TRADE[f.r];
  g.owned[figId] = 1;
  sfx("level");
  return true;
}
function tickGacha() {
  const g = game.gacha;
  if (!gachaOn() || g.free >= GACHA_FREE_CAP) return;
  if (g.nextFree <= game.clock) {
    g.free++;
    g.nextFree = game.clock + GACHA_FREE_SEC;
    if (!silent) hooks.toast("🎁 A free blind box is ready!");
  }
}

// ---------- Tiny Room: Mars & the fish tank ----------
const marsFed = () => game.clock < game.mars.fedUntil;
const marsBond = () => game.mars.treats + Math.floor(game.mars.pets / MARS_PETS_PER_BOND);
const marsMult = () => (1 + MARS_BOND_PER * marsBond()) * (marsFed() ? MARS_FED_MULT : 1);
const marsFeedCost = () => Math.max(100, isoPerSec() * 60 * MARS_FEED_MINUTES);
function feedMars() {
  const c = marsFeedCost();
  if (game.iso < c) return false;
  game.iso -= c;
  game.mars.fedUntil = Math.min(Math.max(game.clock, game.mars.fedUntil) + MARS_FED_SEC, game.clock + MARS_FED_MAX);
  game.mars.treats++;
  return true;
}
function petMars() { game.mars.pets++; return true; }
const tankMult = () => { let m = 1; for (let i = 0; i < game.tank && i < TANK_STEPS.length; i++) m *= TANK_STEPS[i].mult; return m; };
function buyTankStep() {
  const st = TANK_STEPS[game.tank];
  if (!st || game.iso < st.cost) return false;
  game.iso -= st.cost;
  game.tank++;
  return true;
}

function genRate(i) {
  return GENS[i].base * PROD_SCALE * msMult[i] * fx["gen" + i] * (i < 8 ? fx.lowgens : fx.highgens);
}
function isoPerSec() {
  let s = 0;
  for (let i = 0; i < GENS.length; i++) if (game.gens[i]) s += game.gens[i] * genRate(i);
  return s * prodMult();
}
const comboMult = () => 1 + (COMBO_MULT - 1) * (game.heat / COMBO_MAX);
function clickBuff() { let m = 1; for (const b of game.buffs) if (b.c) m *= b.c; return m; }
// Auto-scoops per second: the autoclicker gizmos plus any active Scoop Frenzy.
function autoRate() { let r = fx.autoClick; for (const b of game.buffs) if (b.ac) r += b.ac; return r; }
const clickValue = () => (1 + isoPerSec() * fx.clickProd) * fx.click * ficBonus("frank") * comboMult() * clickBuff();
const autoClickValue = () => (1 + isoPerSec() * fx.clickProd * AUTO_PROD_SHARE) * fx.click * ficBonus("frank") * comboMult() * clickBuff();
const gumPerSec = () => game.factories * fx.gumRate * ficBonus("mikey");
const muskPerSec = () => game.binturongs * 0.1 * fx.muskRate * ficBonus("ray");
const sugarCost = () => Math.max(10, 20 * gumPerSec());
const voidRate = () => VOID_BASE_RATE * fx.vRate * ficBonus("bob");
const relicCost = () => Math.max(1, Math.round((fx.vRadiant ? RELIC_COST_RADIANT : RELIC_COST) * fx.vCost));
const bountySlots = () => fx.bSlots;
const bountyChance = b => Math.min(0.99, b.chance + fx.bSuccess);
const bountyReward = b => b.reward * fx.bReward * ficBonus("mando");

// ---------- Costs ----------
function geoCost(c0, r, owned, n) { return c0 * Math.pow(r, owned) * (Math.pow(r, n) - 1) / (r - 1); }
function geoMax(c0, r, owned, budget) {
  const first = c0 * Math.pow(r, owned);
  if (budget < first) return 0;
  return Math.floor(Math.log(1 + budget * (r - 1) / first) / Math.log(r));
}
const FACTORY = { c0: 5000, r: 1.2 };
const BINTURONG = { c0: 500, r: 1.35 };
// Price tables: GEN_CUM[i][k] = total cost of the first k units of generator i.
const genGrowth = k => GROWTH_START + (GROWTH_END - GROWTH_START) * Math.min(1, k / GROWTH_RAMP);
const GEN_CUM = GENS.map(g => {
  const cum = [0]; let price = g.cost * GEN_COST_SCALE;
  for (let k = 0; k < 1100; k++) { cum.push(cum[k] + price); price *= genGrowth(k); }
  return cum;
});
const genCost = (i, n = 1) => { const c = GEN_CUM[i], o = Math.min(game.gens[i], 1099); return c[Math.min(o + n, 1100)] - c[o]; };
// Most units of generator i you can afford with `budget` (ignores the cap).
function genMax(i, budget) {
  const c = GEN_CUM[i], o = Math.min(game.gens[i], 1099);
  let lo = 0, hi = 1100 - o;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (c[o + mid] - c[o] <= budget) lo = mid; else hi = mid - 1; }
  return lo;
}

function getCur(cur) {
  switch (cur) {
    case "iso": return game.iso; case "gum": return game.gum; case "musk": return game.musk;
    case "eye": return game.eyeliner; case "kj": return game.killjoys; case "kudos": return game.fic.kudos;
    case "beskar": return game.mission.mando.beskar; case "ducats": return game.mission.void.ducats;
  }
  return 0;
}
function spendCur(cur, amt) {
  switch (cur) {
    case "iso": game.iso -= amt; break; case "gum": game.gum -= amt; break; case "musk": game.musk -= amt; break;
    case "eye": game.eyeliner -= amt; break; case "kj": game.killjoys -= amt; break; case "kudos": game.fic.kudos -= amt; break;
    case "beskar": game.mission.mando.beskar -= amt; break; case "ducats": game.mission.void.ducats -= amt; break;
  }
}
const CUR_NAMES = { iso: "Isopods", gum: "Gum", musk: "Cuddles", eye: "Eyeliner", kj: "Killjoys", kudos: "Kudos", beskar: "Beskar", ducats: "Ducats" };

// ---------- Income ----------
function addIso(x) { game.iso += x; game.runIso += x; game.lifeIso += x; }

// ---------- Actions ----------
function scoop() {
  const v = clickValue();
  addIso(v);
  game.heat = Math.min(COMBO_MAX, game.heat + 1);
  game.stats.clicks++;
  return v;
}

// Buys up to `qty` (a number or "max"), limited by what you can afford. Returns how many were bought.
function buyCount(qty, afford) { return qty === "max" ? afford : Math.min(qty, afford); }
const genCap = i => GEN_MAX[i] || 200;
const genLeft = i => Math.max(0, genCap(i) - game.gens[i]);
function buyGen(i, qty) {
  const n = Math.min(genLeft(i), buyCount(qty, genMax(i, game.iso)));
  if (n < 1) return 0;
  game.iso -= genCost(i, n);
  game.gens[i] += n;
  msMult[i] = genMsMult(game.gens[i]);
  return n;
}
function buyFactory(qty) {
  const n = buyCount(qty, geoMax(FACTORY.c0, FACTORY.r, game.factories, game.iso));
  if (n < 1) return 0;
  game.iso -= geoCost(FACTORY.c0, FACTORY.r, game.factories, n);
  game.factories += n;
  return n;
}
function buyBinturong(qty) {
  const n = buyCount(qty, geoMax(BINTURONG.c0, BINTURONG.r, game.binturongs, game.gum));
  if (n < 1) return 0;
  game.gum -= geoCost(BINTURONG.c0, BINTURONG.r, game.binturongs, n);
  game.binturongs += n;
  return n;
}
const factoryCost = () => geoCost(FACTORY.c0, FACTORY.r, game.factories, 1);
const binturongCost = () => geoCost(BINTURONG.c0, BINTURONG.r, game.binturongs, 1);

function canBuyUpgrade(u) { return !game.up[u.id] && u.req(game) && getCur(u.cur) >= u.cost; }
const countBuyable = kinds => UPGRADES.reduce((n, u) => n + (kinds.includes(u.kind) && canBuyUpgrade(u) ? 1 : 0), 0);
// Buys every affordable upgrade of these kinds, cheapest first, repeating so newly unlocked ones are included.
function buyAllUpgrades(kinds) {
  const list = UPGRADES.filter(u => kinds.includes(u.kind)).sort((a, b) => a.cost - b.cost);
  let n = 0, progress = true;
  while (progress) {
    progress = false;
    for (const u of list) {
      if (canBuyUpgrade(u)) { spendCur(u.cur, u.cost); game.up[u.id] = true; n++; progress = true; }
    }
  }
  if (n) refreshFx();
  return n;
}
function buyUpgrade(id) {
  const u = UP_BY_ID[id];
  if (!u || !canBuyUpgrade(u)) return false;
  spendCur(u.cur, u.cost);
  game.up[id] = true;
  refreshFx();
  return true;
}

function startSugarRush() {
  const cost = sugarCost();
  if (sugarActive() || game.gum < cost || game.factories < 1) return false;
  game.gum -= cost;
  game.sugarUntil = game.clock + fx.sugarDur;
  game.stats.rushes++;
  return true;
}

// ---------- Missions ----------
function chooseMission(c) {
  if (game.mission.choice || game.stats.totalParades < 1) return false;
  game.mission.choice = fx.both ? "both" : c;
  return true;
}
const mandoActive = () => game.mission.choice === "mando" || game.mission.choice === "both";
const voidActive = () => game.mission.choice === "void" || game.mission.choice === "both";

function startBounty(bid) {
  const m = game.mission.mando;
  if (!mandoActive() || m.jobs.length >= bountySlots()) return false;
  const b = BOUNTIES.find(x => x.id === bid);
  if (!b) return false;
  const d = b.dur * fx.bSpeed;
  m.jobs.push({ bid, left: d, dur: d, ok: Math.random() < bountyChance(b) });
  m.lastBid = bid;
  return true;
}
function completeJob(job) {
  const b = BOUNTIES.find(x => x.id === job.bid);
  const m = game.mission.mando;
  game.stats.bounties++;
  if (job.ok) {
    const r = bountyReward(b);
    m.beskar += r; m.total += r;
    sfx("bounty");
  } else {
    if (fx.bFail > 0) { const r = bountyReward(b) * fx.bFail; m.beskar += r; m.total += r; }
    sfx("fail");
  }
  return job.ok;
}
function tickMando(dt) {
  const m = game.mission.mando;
  for (let i = m.jobs.length - 1; i >= 0; i--) {
    const job = m.jobs[i];
    job.left -= dt;
    if (job.left <= 0) { m.jobs.splice(i, 1); completeJob(job); }
  }
  if (fx.bAuto && m.lastBid) while (m.jobs.length < bountySlots()) startBounty(m.lastBid);
  if (m.total >= MANDO_GOAL) masterMission("mando");
}

function crackRelic() {
  const v = game.mission.void;
  const cost = relicCost();
  if (!voidActive() || v.traces < cost) return false;
  v.traces -= cost;
  const odds = (fx.vRadiant ? RELIC_ODDS.r : RELIC_ODDS.n).slice();
  const shift = Math.min(fx.vLuck, odds[0]);
  odds[0] -= shift; odds[2] += shift;
  const roll = Math.random();
  let tier = roll < odds[0] ? 0 : roll < odds[0] + odds[1] ? 1 : 2;
  v.since++;
  if (fx.vPity > 0 && v.since >= fx.vPity && partsHeld() < VOID_PARTS) tier = 2;
  let part = -1, dupe = false, ducats;
  if (tier < 2) {
    ducats = RELIC_DUCATS[tier] * fx.vDucat;
  } else {
    v.since = 0;
    const missing = [];
    for (let k = 0; k < VOID_PARTS; k++) if (!v.parts[k]) missing.push(k);
    part = fx.vNoDupe && missing.length ? missing[Math.floor(Math.random() * missing.length)] : Math.floor(Math.random() * VOID_PARTS);
    if (v.parts[part]) { dupe = true; ducats = RELIC_DUCATS[2] * fx.vDucat; }
    else { v.parts[part] = 1; ducats = 0; }
  }
  v.ducats += ducats; v.total += ducats;
  v.cracked++; game.stats.relics++;
  v.last = { tier, part, dupe, ducats };
  sfx(tier === 2 ? "rare" : "relic");
  if (partsHeld() >= VOID_PARTS) masterMission("void");
  return true;
}
function tickVoid(dt) {
  const v = game.mission.void;
  v.traces += voidRate() * dt;
  if (fx.vAuto) {
    v.cd -= dt;
    if (v.cd <= 0 && v.traces >= relicCost()) { crackRelic(); v.cd = 1; }
  }
}

function masterMission(which) {
  if (game.mastered[which]) return;
  game.mastered[which] = true;
  markPace(which === "mando" ? "Bounty Hunt mastered" : "Void Run mastered");
  sfx("level");
  hooks.toast(`${which === "mando" ? "Bounty Hunt" : "Void Run"} mastered! Production x${MASTERY_MULT} forever.`);
  story(game.mastered.mando && game.mastered.void ? "mastery2" : "mastery1");
}

// ---------- Fanfic Archive ----------
// Words come from writing: binturongs inspire (+10% each), Sugar Rush doubles, mission mastery adds +50% each.
const wordsPerSec = () => (1 + 0.1 * game.binturongs) * (sugarActive() ? 2 : 1) * fx.wordRate * (1 + 0.5 * masteredCount());
const kudosPerSec = () => game.fic.total * FIC_KUDOS_PER * fx.kudosRate;
const ficCost = id => FIC_BASE_COST * Math.pow(FIC_GROWTH, game.fic.fics[id] || 0);
const bmKudosCost = () => BM_KUDOS_BASE * Math.pow(BM_KUDOS_GROWTH, game.fic.bmBought);
function buyBookmark() {
  const f = game.fic, c = bmKudosCost();
  if (!ficOn() || f.kudos < c) return false;
  f.kudos -= c; f.bookmarks++; f.bmBought++;
  sfx("buy");
  return true;
}
const writeValue = () => 5 + wordsPerSec() * 3;
// Hold-to-write: words flow while the button is held; holding builds "flow" (up to x3 after 6s). Called every frame by the main loop.
const writeFlow = held => 1 + 2 * Math.min(1, held / 6);
function writeHold(dt, held) { const v = writeValue() * 4 * writeFlow(held) * dt; game.fic.words += v; return v; }
function publishFic(id) {
  const f = game.fic;
  if (!FANDOMS.some(x => x.id === id)) return false;
  const cost = ficCost(id);
  if (f.words < cost) return false;
  f.words -= cost; f.fics[id]++; f.total++;
  f.order.push({ id, n: f.fics[id] }); if (f.order.length > 12) f.order.shift();
  story("fic");
  sfx("level");
  return true;
}
// Reading fast-forwards game time. Returns a summary (same shape as offline progress) or null.
function readFic(i) {
  const o = FIC_READ[i];
  if (!o || !ficOn() || game.fic.bookmarks < o.cost) return null;
  game.fic.bookmarks -= o.cost;
  game.fic.reads++;
  const before = snapshot();
  const counted = o.hours * 3600 * fx.readEff;
  game.ev.cur = null;
  advance(counted, true);
  game.ev.next = game.clock + 30;
  sfx("rush");
  return summarize(before, o.hours * 3600, counted, false);
}

// ---------- Prestige ----------
function eyelinerGain() {
  if (game.runIso < EYE_DIV) return 0;
  return Math.floor(EYE_K * Math.pow(1 + Math.log10(game.runIso / EYE_DIV), EYE_POW) * fx.eyeGain * ficBonus("mcr"));
}
function pendingKillJoys() {
  if (!game.mastered.mando || !game.mastered.void) return 0;
  return Math.floor(KJ_K * Math.sqrt((game.eyeEarned + eyelinerGain()) / KJ_DIV) * fx.kjGain);
}

const RUN_KINDS = { shop: 1, gum: 1, musk: 1, mando: 1, void: 1 };
function resetRun() {
  game.iso = 0; game.runIso = 0;
  game.gens = Array(GENS.length).fill(0);
  game.gum = 0; game.factories = 0; game.musk = 0; game.binturongs = 0;
  game.sugarUntil = 0; game.buffs = []; game.autoAcc = 0;
  game.ev = { next: game.clock + 40, cur: null };
  for (const id in game.up) { const u = UP_BY_ID[id]; if (!u || RUN_KINDS[u.kind]) delete game.up[id]; }
  game.mission.mando = freshMando(); game.mission.void = freshVoid();
  game.mission.choice = null;
  game.tabSeen = {};
  game.runStart = game.clock;
  refreshFx();
  if (fx.both) game.mission.choice = "both";
  game.iso = fx.startIso;
}

// ---------- Diagnostics ----------
// Records how each reset went (for tuning): run length, Isopods earned, production, what you gained.
function markPace(key) { if (game.pace[key] == null) game.pace[key] = Math.round(game.clock); }
function logReset(kind, gain) {
  game.history.push({
    kind, gain, runIso: game.runIso, runSec: Math.round(game.clock - game.runStart),
    ips: isoPerSec(), mult: prodMult(), eyeEarnedBefore: game.eyeEarned, eyeUnspent: game.eyeliner,
    gens: game.gens.reduce((a, b) => a + b, 0), at: Math.round(game.clock),
  });
  if (game.history.length > 60) game.history.shift();
}
const spentOn = kinds => UPGRADES.reduce((n, u) => n + (game.up[u.id] && kinds.includes(u.kind) ? u.cost : 0), 0);
function diagReport() {
  const L = [], f = x => fmt(x, true), n = (k, v) => L.push(k.padEnd(26) + v);
  L.push(`=== ${GAME_NAME} diagnostics ===`);
  n("Play clock", fmtTime(game.clock));
  n("This run so far", fmtTime(game.clock - game.runStart));
  n("Black Parades done", `${game.stats.totalParades} (this Danger Days epoch: ${game.parades})  Danger Days: ${game.dd}`);
  L.push("");
  L.push("-- Isopods --");
  n("Isopods now", fmt(game.iso)); n("Run Isopods", fmt(game.runIso)); n("Lifetime Isopods", fmt(game.lifeIso));
  n("Isopods per second", f(isoPerSec())); n("Per scoop (manual)", f(clickValue())); n("Per auto-scoop", f(autoClickValue()));
  n("Auto-scoops per sec", autoRate()); n("Combo heat", `${Math.round(game.heat)}/${COMBO_MAX} (x${comboMult().toFixed(2)})`);
  n("Generators owned", game.gens.map((c, i) => `${c}/${genCap(i)}`).join(" "));
  L.push("");
  L.push("-- Eyeliner --");
  n("Gain if you Parade now", fmt(eyelinerGain()));
  n("Eyeliner earned / unspent", `${fmt(game.eyeEarned)} / ${fmt(game.eyeliner)}`);
  n("Spent on tree", fmt(spentOn(["eye"])) + `  (tree owned: ${UPGRADES.filter(u => u.kind === "eye" && game.up[u.id]).length}/${UPGRADES.filter(u => u.kind === "eye").length})`);
  n("Spent on autobuyers", fmt(spentOn(["auto"])) + `  (owned: ${UPGRADES.filter(u => u.kind === "auto" && game.up[u.id]).map(u => u.id).join(",") || "none"})`);
  n("Shop upgrades owned", `${UPGRADES.filter(u => u.kind === "shop" && game.up[u.id]).length}/${UPGRADES.filter(u => u.kind === "shop").length}`);
  L.push("");
  L.push("-- Multipliers (all production) --");
  n("Total", "x" + f(prodMult()));
  n("Upgrades (global)", "x" + f(fx.global)); n("Eyeliner", "x" + f(eyeMult())); n("Killjoys", "x" + f(kjMult()));
  n("Mission mastery", "x" + f(masteryMult())); n("Cuddles", "x" + f(muskMult())); n("Frame parts", "x" + f(partsMult()));
  n("Mars", "x" + f(marsMult())); n("Fish tank", "x" + f(tankMult())); n("Blind boxes", "x" + f(gachaMult()));
  n("Gerard fics", "x" + f(ficBonus("gerard"))); n("Buffs (temporary)", "x" + f(buffMult()) + (sugarActive() ? `  Sugar Rush x${fx.sugarMult}` : ""));
  n("Low / high generators", `x${f(fx.lowgens)} / x${f(fx.highgens)}`);
  L.push("");
  L.push("-- Other currencies --");
  n("Gum", `${fmt(game.gum)} (+${f(gumPerSec())}/s), factories ${game.factories}`);
  n("Cuddles", `${f(game.musk)} (+${f(muskPerSec())}/s), binturongs ${game.binturongs}`);
  n("Beskar (run)", `${fmt(game.mission.mando.beskar)} / earned ${fmt(game.mission.mando.total)} of ${fmt(MANDO_GOAL)}  mastered: ${game.mastered.mando}`);
  n("Ducats / frame parts", `${fmt(game.mission.void.ducats)} / ${partsHeld()}/${VOID_PARTS}  mastered: ${game.mastered.void}`);
  n("Words / Kudos / Bookmarks", `${fmt(game.fic.words)} / ${f(game.fic.kudos)} / ${game.fic.bookmarks}`);
  n("Fics posted", `${game.fic.total}  (${FANDOMS.map(d => d.id + ":" + game.fic.fics[d.id]).join(" ")})`);
  n("Blind box figures", `${gachaUnique()}  boxes opened ${game.gacha.opened}  shards ${game.gacha.shards}`);
  n("Mars bond", `${marsBond()}  tank step ${game.tank}/${TANK_STEPS.length}`);
  L.push("");
  L.push("-- Pace timeline (play clock when each happened) --");
  if (!Object.keys(game.pace).length) L.push("(nothing yet)");
  for (const k in game.pace) n(k, fmtTime(game.pace[k]));
  L.push("");
  L.push("-- Reset history (most recent last) --");
  if (!game.history.length) L.push("(none yet)");
  game.history.forEach((r, i) => L.push(`#${i + 1} ${r.kind}: run ${fmtTime(r.runSec)}, ${fmt(r.runIso)} Isopods, ${f(r.ips)}/s at the end, mult x${f(r.mult)}, gained ${fmt(r.gain)}, eyeliner earned before ${fmt(r.eyeEarnedBefore)}, gens ${r.gens}`));
  return L.join("\n");
}

function blackParade() {
  const gain = eyelinerGain();
  if (gain < 1) return false;
  markPace("first Black Parade");
  logReset("Black Parade", gain);
  game.eyeliner += gain; game.eyeEarned += gain;
  game.parades++; game.stats.totalParades++;
  resetRun();
  sfx("prestige");
  story("bp1");
  if (!game.mission.choice) story("mission");
  return true;
}
function dangerDays() {
  const gain = pendingKillJoys();
  if (gain < 1) return false;
  markPace("Danger Days");
  logReset("Danger Days", gain);
  game.killjoys += gain; game.kjEarned += gain;
  game.dd++;
  game.eyeliner = 0; game.eyeEarned = 0; game.parades = 0;
  game.fic = freshFic();
  for (const id in game.up) { const u = UP_BY_ID[id]; if (u && (u.kind === "eye" || u.kind === "fic")) delete game.up[id]; }
  resetRun();
  sfx("prestige");
  story("dd");
  return true;
}

function buyFinal() {
  if (game.dd < 1 || game.finalBought || game.iso < FINAL_COST) return false;
  game.iso -= FINAL_COST;
  game.finalBought = true;
  markPace("Final Upgrade bought");
  story("win");
  sfx("win");
  hooks.final();
  return true;
}

// ---------- Key word / teasers ----------
function keyWord() {
  try { return atob(KEY_WORD_B64).toUpperCase(); } catch (e) { return "?"; }
}
function revealOrder(L) {
  // Deterministic shuffle so letters appear in a scrambled-but-stable order.
  let s = 1337;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const order = Array.from({ length: L }, (_, i) => i);
  for (let i = L - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}
function revealedLetters() {
  const w = keyWord(), L = w.length, M = TEASER_MILESTONES.length;
  const order = revealOrder(L);
  const got = Object.keys(game.ms).length;
  const out = Array(L).fill(null);
  for (let k = 0; k < L; k++) {
    if (game.finalBought || got >= Math.floor((k + 1) * M / L)) out[order[k]] = w[order[k]];
  }
  return out;
}

// ---------- Story / milestones / achievements ----------
function story(key) {
  if (game.storySeen[key]) return;
  game.storySeen[key] = true;
  if (STORY[key]) hooks.story(STORY[key]);
}
function checkProgress() {
  if (game.factories >= 1) story("gum");
  if (game.binturongs >= 1) story("binturong");
  for (const m of TEASER_MILESTONES) {
    if (!game.ms[m.id] && m.test(game)) {
      game.ms[m.id] = true;
      hooks.milestone(m);
      sfx("level");
      if (m.id === "m7") story("final50");
    }
  }
  for (const a of ACHIEVEMENTS) {
    if (!game.ach[a.id] && a.test(game)) { game.ach[a.id] = true; hooks.achievement(a); }
  }
}

// ---------- Mini-events ----------
function spawnEvent() {
  // New Chapter Alerts run on their own (long) timer and are never part of the random pool.
  const f = game.fic;
  const bmDef = EVENT_TYPES.find(t => t.id === "bookmark");
  if (bmDef.test(game)) {
    if (!f.bmNext) f.bmNext = game.clock + (BM_INTERVAL[0] + Math.random() * (BM_INTERVAL[1] - BM_INTERVAL[0])) / fx.bmRate;
    if (game.clock >= f.bmNext) {
      f.bmNext = game.clock + (BM_INTERVAL[0] + Math.random() * (BM_INTERVAL[1] - BM_INTERVAL[0])) / fx.bmRate;
      game.ev.cur = { type: "bookmark", until: game.clock + BM_WINDOW, x: 8 + Math.random() * 84, y: 18 + Math.random() * 62 };
      game.ev.next = game.clock + 40;
      sfx("event");
      return;
    }
  }
  const pool = EVENT_TYPES.filter(t => t.weight > 0 && t.test(game));
  let total = pool.reduce((a, t) => a + t.weight, 0), r = Math.random() * total, pick = pool[0];
  for (const t of pool) { r -= t.weight; if (r <= 0) { pick = t; break; } }
  game.ev.cur = { type: pick.id, until: game.clock + 15, x: 8 + Math.random() * 84, y: 18 + Math.random() * 62 };
  game.ev.next = game.clock + (50 + Math.random() * 70) / fx.eventRate;
  sfx("event");
}
function catchEvent() {
  const cur = game.ev.cur;
  if (!cur) return null;
  game.ev.cur = null;
  game.stats.events++;
  const p = fx.eventPower * ficBonus("spidey"), ips = isoPerSec();
  let msg = "";
  switch (cur.type) {
    case "wild": { const a = Math.max(ips * 30, 25) * p; addIso(a); msg = `A wild isopod brought +${fmt(a)} Isopods!`; break; }
    case "popcorn": {
      const a = Math.max(muskPerSec() * 60, 5) * p; game.musk += a;
      game.buffs.push({ id: "popcorn", until: game.clock + 15, x: 3 });
      msg = `Kiss Shower! +${fmt(a, true)} Cuddles and x3 production for 15s.`; break;
    }
    case "bubble": { const a = Math.max(gumPerSec() * 45, 20) * p; game.gum += a; msg = `Chaos Gum Bubble! +${fmt(a)} Gum.`; break; }
    case "void": { const a = voidRate() * 90 * p; game.mission.void.traces += a; msg = `Void Rift! +${fmt(a)} Void Dust.`; break; }
    case "gecko": { const a = Math.max(ips * 45, 40) * p; addIso(a); msg = `Mars caught a snack and shared the spoils! +${fmt(a)} Isopods.`; break; }
    case "bookmark": { game.fic.bookmarks++; msg = "New chapter! +1 Bookmark. Time to read."; break; }
    case "zoomies": {
      game.buffs.push({ id: "zoomies", until: game.clock + 15 * Math.min(p, 2), x: 7 });
      msg = "BINTURONG ZOOMIES! x7 production!"; break;
    }
  }
  sfx("catch");
  hooks.toast(msg);
  return msg;
}

// ---------- Abilities ----------
const abilityLeft = id => Math.max(0, (game.abil[id] || 0) - game.clock);
function useAbility(id) {
  const a = ABILITIES.find(x => x.id === id);
  if (!a || !a.test(game) || abilityLeft(id) > 0) return null;
  let msg = "";
  switch (id) {
    case "frenzy": game.buffs.push({ id: "frenzy", until: game.clock + 15, x: 1, ac: 20 }); msg = "Scoop Frenzy! 20 extra auto-scoops per second for 15s."; break;
    case "stampede": { const v = Math.max(isoPerSec() * 300, 50); addIso(v); msg = `Stampede! +${fmt(v)} Isopods.`; break; }
    case "pep": game.buffs.push({ id: "pep", until: game.clock + 20, x: 5 }); msg = "Pep Rally! ALL production x5 for 20s."; break;
    case "gum": { const v = Math.max(gumPerSec() * 120, 20); game.gum += v; msg = `Gum Frenzy! +${fmt(v)} Gum.`; break; }
    case "serenade": { const v = Math.max(muskPerSec() * 120, 2); game.musk += v; msg = `Group Hug! +${fmt(v, true)} Cuddles.`; break; }
  }
  game.abil[id] = game.clock + a.cd;
  sfx("catch");
  hooks.toast(msg);
  return msg;
}

// ---------- Autobuyers (one per main tab; bought with Eyeliner, they rebuy everything after a reset) ----------
function autoBuyUpgrades(kinds, frac) {
  for (const u of UPGRADES) {
    if (!kinds.includes(u.kind) || !canBuyUpgrade(u)) continue;
    if (u.cost > getCur(u.cur) * frac) continue;
    spendCur(u.cur, u.cost); game.up[u.id] = true; refreshFx();
  }
}
function autoBuyAll() {
  const frac = fx.autoBig ? AUTO_FRAC_BIG : AUTO_FRAC;
  const on = game.autoOn;
  if (fx.aShop && on.shop) autoBuyUpgrades(["shop"], 1);
  if (fx.aGum && on.gum) {
    autoBuyUpgrades(["gum"], 1);
    const n = geoMax(FACTORY.c0, FACTORY.r, game.factories, game.iso * frac);
    if (n >= 1) { game.iso -= geoCost(FACTORY.c0, FACTORY.r, game.factories, n); game.factories += n; }
  }
  if (fx.aSanc && on.sanc) {
    autoBuyUpgrades(["musk"], 0.5);
    const n = geoMax(BINTURONG.c0, BINTURONG.r, game.binturongs, game.gum * frac);
    if (n >= 1) { game.gum -= geoCost(BINTURONG.c0, BINTURONG.r, game.binturongs, n); game.binturongs += n; }
  }
  if (fx.aGens && on.gens) {
    let budget = game.iso * frac;
    for (let i = GENS.length - 1; i >= 0; i--) {
      const n = Math.min(genLeft(i), genMax(i, budget));
      if (n >= 1) {
        const c = genCost(i, n);
        game.iso -= c; budget -= c; game.gens[i] += n; msMult[i] = genMsMult(game.gens[i]);
      }
    }
  }
}

// ---------- Tick ----------
function tick(dt, quiet) {
  game.clock += dt;
  if (game.buffs.length) game.buffs = game.buffs.filter(b => b.until > game.clock);

  addIso(isoPerSec() * dt);
  const ar = autoRate();
  if (ar > 0) addIso(autoClickValue() * ar * dt);
  game.heat = Math.max(0, Math.min(COMBO_MAX, game.heat + (ar - COMBO_DECAY) * dt));
  if (game.factories) game.gum += gumPerSec() * dt;
  if (game.binturongs) game.musk += muskPerSec() * dt;
  if (ficOn()) {
    game.fic.words += wordsPerSec() * dt;
    game.fic.kudos += kudosPerSec() * dt;
  }
  tickGacha();
  if (mandoActive()) tickMando(dt);
  if (voidActive()) tickVoid(dt);

  if (fx.autoSugar && !sugarActive() && game.gum >= sugarCost()) startSugarRush();

  autoBuyAll();                       // every tick (10x/second), not once a second
  game.autoAcc += dt;
  if (game.autoAcc >= 1) {
    game.autoAcc = 0;
    checkProgress();
  }

  if (!quiet) {
    if (!game.ev.cur && game.clock >= game.ev.next) spawnEvent();
    else if (game.ev.cur && game.clock >= game.ev.cur.until) game.ev.cur = null;
  }
}

function advance(seconds, quiet) {
  const step = seconds > 5 ? 1 : 0.1;
  let rem = seconds;
  silent = !!quiet;
  try {
    while (rem > 1e-9) { const s = Math.min(step, rem); tick(s, quiet); rem -= s; }
  } finally { silent = false; }
}

// ---------- Offline progress ----------
function snapshot() {
  return { iso: game.runIso, gum: game.gum, musk: game.musk, beskar: game.mission.mando.total, ducats: game.mission.void.total, relics: game.stats.relics, bounties: game.stats.bounties, words: game.fic.words, kudos: game.fic.kudos };
}
function summarize(before, away, counted, capped) {
  const after = snapshot();
  const r = { away, counted, capped };
  for (const k in after) r[k] = after[k] - before[k];
  return r;
}
function applyOffline(awaySeconds) {
  if (awaySeconds < 20) return null;
  const counted = Math.min(awaySeconds, fx.offCap * 3600) * fx.offEff;
  const before = snapshot();
  game.ev.cur = null;
  advance(counted, true);
  game.ev.next = game.clock + 30;
  return summarize(before, awaySeconds, counted, awaySeconds > fx.offCap * 3600);
}

// ---------- Save / load ----------
function mergeInto(base, saved) {
  for (const k in saved) {
    if (saved[k] && typeof saved[k] === "object" && !Array.isArray(saved[k]) && base[k] && typeof base[k] === "object" && !Array.isArray(base[k])) mergeInto(base[k], saved[k]);
    else base[k] = saved[k];
  }
  return base;
}
function serialize() { game.savedAt = Date.now(); return JSON.stringify(game); }
function save() { try { localStorage.setItem(SAVE_KEY, serialize()); } catch (e) { /* storage unavailable */ } }
function loadFromString(text) {
  const saved = JSON.parse(text);
  const g = mergeInto(newGame(), saved);
  while (g.gens.length < GENS.length) g.gens.push(0);
  while (g.mission.void.parts.length < VOID_PARTS) g.mission.void.parts.push(0);
  game = g;
  refreshFx();
}
function load() {
  try {
    const text = localStorage.getItem(SAVE_KEY);
    if (!text) return false;
    loadFromString(text);
    return true;
  } catch (e) { return false; }
}
function hardReset() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  game = newGame();
  refreshFx();
}

refreshFx();

// ---------- Debug helpers (open the browser console) ----------
//   dbg.warp(3600)          fast-forward one hour of game time
//   dbg.give("iso", 1e12)   cheat currencies: iso gum musk eye kj beskar ducats
const dbg = {
  warp(sec) { advance(sec, true); render(); },
  give(cur, n) { if (cur === "iso") addIso(n); else spendCur(cur, -n); render(); },
  state: () => game,
};
