"use strict";
// ============================================================
//  SO BUG EVEN — UI. Panels are built once; render() only updates them.
//  Rule: every mutation of `game` from a click handler ends with render().
// ============================================================

// ---------- tiny DOM helpers ----------
const $ = (sel, root) => (root || document).querySelector(sel);
function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function setText(e, t) { if (e._t !== t) { e._t = t; e.textContent = t; } }
function setShow(e, on) { if (e._s !== on) { e._s = on; e.hidden = !on; } }
function setCls(e, c, on) { if (e._c === undefined) e._c = {}; if (e._c[c] !== !!on) { e._c[c] = !!on; e.classList.toggle(c, !!on); } }
function setDisabled(e, on) { if (e.disabled !== !!on) e.disabled = !!on; }

const ISOPOD_SVG = `
<svg viewBox="0 0 140 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs><linearGradient id="isoG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa3b2"/><stop offset="1" stop-color="#4b5362"/></linearGradient></defs>
  <g stroke="#2a2f3a" stroke-width="2" stroke-linecap="round">
    <path d="M30 60 l-8 12 M44 64 l-5 13 M60 66 l-2 13 M78 66 l2 13 M94 64 l5 13 M108 60 l8 12" fill="none"/>
    <path d="M20 30 q-12 -14 -18 -10 M20 38 q-14 -4 -16 4" fill="none"/>
  </g>
  <ellipse cx="72" cy="40" rx="58" ry="30" fill="url(#isoG)" stroke="#2a2f3a" stroke-width="2"/>
  <g fill="none" stroke="#2a2f3a" stroke-width="2"><path d="M40 12 q-8 28 0 56"/><path d="M58 10 q-6 30 0 60"/><path d="M76 10 q-6 30 0 60"/><path d="M94 12 q-6 28 0 56"/><path d="M110 18 q-5 22 0 44"/></g>
  <ellipse cx="22" cy="40" rx="14" ry="16" fill="#7c8596" stroke="#2a2f3a" stroke-width="2"/>
  <circle cx="16" cy="34" r="3" fill="#0b0d12"/><circle cx="16" cy="46" r="3" fill="#0b0d12"/>
</svg>`;

const ui = {
  tab: "farm", qty: 1,
  tabBtns: {}, panels: {}, chips: {},
  gens: [], upBtns: [], autoToggles: [], buyAlls: [], autoVis: 0, writing: false, holdT: 0,
  letters: null, lettersSig: "",
  evEl: null, evKey: null,
  tickerTimer: 0,
};

// ---------- Tabs ----------
const TABS = [
  { id: "farm", label: "🪵 Isopod Farm", show: () => true },
  { id: "room", label: "🛏️ Tiny Room", show: () => true },
  { id: "gacha", notify: true, label: "🎁 Blind Boxes", show: () => gachaOn() },
  { id: "shop", notify: true, label: "🛒 Upgrades", show: g => g.lifeIso >= 100 },
  { id: "gum", notify: true, label: "🫧 Gum Factory", show: g => g.lifeIso >= 1000 || g.factories > 0 },
  { id: "sanc", notify: true, label: "🥰 Sanctuary", show: g => g.lifeIso >= 1e5 || g.binturongs > 0 },
  { id: "fic", notify: true, label: "✍️ AO3 Fanfic", show: g => g.lifeIso >= FIC_UNLOCK || g.fic.total > 0 },
  { id: "bookmarks", notify: true, label: "🔖 Bookmarks", show: g => g.lifeIso >= FIC_UNLOCK || g.fic.total > 0 },
  { id: "missions", notify: true, label: "🎯 Missions", show: g => g.stats.totalParades >= 1 },
  { id: "parade", notify: true, label: "🖤 Black Parade", show: g => g.stats.totalParades >= 1 || g.runIso >= EYE_DIV / 20 },
  { id: "log", label: "🔑 Key & Story", show: () => true },
  { id: "diag", label: "🛠️ Diagnostics", show: () => true },
  { id: "settings", label: "⚙️ Settings", show: () => true },
];

function selectTab(id) {
  ui.tab = id;
  game.tabSeen[id] = true;
  for (const t of TABS) {
    setCls(ui.tabBtns[t.id], "active", t.id === id);
    ui.panels[t.id].hidden = t.id !== id;
  }
  render();
}

// ---------- Upgrade buttons ----------
function makeUpgradeBtn(u, opts) {
  const b = h("button", "upgrade");
  const name = h("span", "up-name", u.name);
  const desc = h("span", "up-desc", u.desc);
  const cost = h("span", "up-cost");
  b.append(name, desc, cost);
  b.addEventListener("click", () => {
    if (buyUpgrade(u.id)) SFX.buy(); else SFX.deny();
    render();
  });
  const entry = { b, u, cost, showOwned: !!opts.showOwned, showLocked: !!opts.showLocked };
  ui.upBtns.push(entry);
  return b;
}
function updateUpgradeBtns() {
  for (const e of ui.upBtns) {
    const { u, b } = e;
    const owned = !!game.up[u.id];
    const avail = u.req(game);
    const visible = owned ? e.showOwned : (avail || e.showLocked);
    setShow(b, visible);
    if (!visible) continue;
    setCls(b, "owned", owned);
    setCls(b, "locked", !owned && !avail);
    setText(e.cost, owned ? "✓ Owned" : (avail ? `${fmt(u.cost)} ${CUR_NAMES[u.cur]}` : "🔒 Locked"));
    setDisabled(b, owned || !avail || getCur(u.cur) < u.cost);
  }
}
function upgradeList(kinds, opts) {
  const wrap = h("div", "upgrade-list");
  UPGRADES.filter(u => kinds.includes(u.kind)).sort((a, b) => a.cost - b.cost)
    .forEach(u => wrap.append(makeUpgradeBtn(u, opts || {})));
  return wrap;
}

// ---------- Autobuyer toggles ----------
function addAutoToggle(p, key, fxKey, label) {
  const b = h("button", "plain auto-toggle");
  b.addEventListener("click", () => { game.autoOn[key] = !game.autoOn[key]; render(); });
  const first = p.firstChild;
  p.insertBefore(b, first && first.tagName === "H2" ? first.nextSibling : first);
  ui.autoToggles.push({ b, key, fxKey, label });
}
function updateAutoToggles() {
  for (const t of ui.autoToggles) {
    const owned = !!fx[t.fxKey];
    setShow(t.b, owned);
    if (owned) setText(t.b, `⚙ ${t.label} autobuyer: ${game.autoOn[t.key] ? "ON" : "OFF"}`);
  }
}

// ---------- Buy rows (generators, factories, binturongs) ----------
function makeBuyRow(name, desc) {
  const row = h("div", "gen");
  const info = h("div", "gen-info");
  const title = h("div", "gen-name", name);
  const d = h("div", "gen-desc", desc);
  const stats = h("div", "gen-stats");
  info.append(title, d, stats);
  const btn = h("button", "buy");
  const label = h("span", "buy-label");
  const cost = h("span", "buy-cost");
  btn.append(label, cost);
  row.append(info, btn);
  return { row, title, stats, btn, label, cost };
}
function qtyLabel(n, qty) { return qty === "max" ? `Buy max (${n})` : `Buy ${Math.max(n, 1)}`; }

function buildQtyBar() {
  const bar = h("div", "qty");
  bar.append(h("span", "qty-label", "Buy:"));
  [1, 10, "max"].forEach(q => {
    const b = h("button", "qty-btn", q === "max" ? "Max" : "x" + q);
    b.addEventListener("click", () => { ui.qty = q; render(); });
    b._q = q; bar.append(b);
  });
  return bar;
}
function updateQtyBars() {
  document.querySelectorAll(".qty-btn").forEach(b => setCls(b, "active", b._q === ui.qty));
}

// ---------- Visible auto-scoops (called every frame by the main loop) ----------
function showAutoClicks(dt) {
  const rate = autoRate();
  setCls(ui.scoopBtn.parentNode, "frenzy", game.buffs.some(b => b.ac));
  if (ui.tab !== "farm" || rate <= 0 || document.hidden) { ui.autoVis = 0; return; }
  ui.autoVis += rate * dt;
  const n = Math.min(2, Math.floor(ui.autoVis));   // at most 2 visible taps per frame; the rest still counts, just isn't drawn
  ui.autoVis -= Math.floor(ui.autoVis);
  if (n < 1) return;
  const r = ui.scoopBtn.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    floatText(r.left + r.width * (0.2 + Math.random() * 0.6), r.top + r.height * (0.1 + Math.random() * 0.4), "+" + fmt(autoClickValue(), true));
  }
  ui.scoopBtn.classList.remove("tap"); void ui.scoopBtn.offsetWidth; ui.scoopBtn.classList.add("tap");
}

// ---------- Farm ----------
function buildFarm() {
  const p = h("section", "panel");

  const fin = h("div", "card final-card"); ui.final = fin;
  fin.append(h("h2", null, "✦ The Final Upgrade"));
  fin.append(h("p", "muted", "Something enormous stirs beneath the log. It costs a truly silly number of isopods."));
  ui.finalBar = h("div", "bar"); ui.finalFill = h("div", "bar-fill"); ui.finalBar.append(ui.finalFill);
  ui.finalText = h("div", "muted");
  ui.finalBtn = h("button", "big-btn", "Buy the Final Upgrade");
  ui.finalBtn.addEventListener("click", () => { buyFinal(); render(); });
  fin.append(ui.finalBar, ui.finalText, ui.finalBtn);
  p.append(fin);

  p.append(h("p", "muted", "You're the one doing the work. Scoop, buy, and keep the whole empire in step."));
  const scoopCard = h("div", "scoop-card");
  ui.scoopBtn = h("button", "scoop");
  ui.scoopBtn.setAttribute("aria-label", "Scoop an isopod");
  ui.scoopBtn.innerHTML = ISOPOD_SVG;
  ui.scoopBtn.addEventListener("click", ev => {
    const v = scoop();
    SFX.click();
    ui.scoopBtn.classList.remove("roll"); void ui.scoopBtn.offsetWidth; ui.scoopBtn.classList.add("roll");
    const r = ui.scoopBtn.getBoundingClientRect();
    floatText(ev.clientX || r.left + r.width / 2, ev.clientY || r.top, "+" + fmt(v, true));
    render();
  });
  ui.scoopInfo = h("div", "muted");
  scoopCard.append(ui.scoopBtn, ui.scoopInfo);
  p.append(scoopCard);

  p.append(buildQtyBar());
  const list = h("div", "gens");
  GENS.forEach((g, i) => {
    const r = makeBuyRow(g.name, g.desc);
    r.btn.addEventListener("click", () => { if (buyGen(i, ui.qty)) SFX.buy(); else SFX.deny(); render(); });
    ui.gens.push(r);
    list.append(r.row);
  });
  p.append(list);
  addAutoToggle(p, "gens", "aGens", "Isopod Farm");
  return p;
}
function updateFarm() {
  const fin = game.dd >= 1 && !game.finalBought;
  setShow(ui.final, fin);
  if (fin) {
    const pct = Math.min(100, Math.max(0, (Math.log10(Math.max(game.iso, 1)) / Math.log10(FINAL_COST)) * 100));
    ui.finalFill.style.width = pct + "%";
    const ips = isoPerSec();
    const eta = game.iso >= FINAL_COST ? "ready!" : ips > 0 ? "~" + fmtTime((FINAL_COST - game.iso) / ips) + " at current speed" : "—";
    setText(ui.finalText, `${fmt(game.iso)} / ${fmt(FINAL_COST)} Isopods · ${eta}`);
    setDisabled(ui.finalBtn, game.iso < FINAL_COST);
  }
  setText(ui.scoopInfo, `+${fmt(clickValue(), true)} per scoop` + (fx.autoClick > 0 ? ` · auto-scooping ${fx.autoClick}/s` : "") + ` · combo x${comboMult().toFixed(2)}`);
  setCls(ui.scoopBtn, "auto", fx.autoClick > 0);
  GENS.forEach((g, i) => {
    const r = ui.gens[i];
    const vis = game.gens[i] < genCap(i) && (i === 0 || game.gens[i] > 0 || game.runIso >= g.cost * 0.3);
    setShow(r.row, vis);
    if (!vis) return;
    const afford = Math.min(genLeft(i), genMax(i, game.iso));
    const n = Math.max(1, buyCount(ui.qty, afford));
    setText(r.title, `${g.name}  ×${fmt(game.gens[i])} / ${genCap(i)}`);
    const per = genRate(i) * prodMult();
    setText(r.stats, `each makes ${fmt(per, true)}/s · total ${fmt(per * game.gens[i], true)}/s`);
    setText(r.label, qtyLabel(afford >= 1 ? buyCount(ui.qty, afford) : n, ui.qty));
    setText(r.cost, fmt(genCost(i, n)));
    setDisabled(r.btn, afford < 1);
  });
}

// ---------- Gum ----------
function buildGum() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Gum Factory"));
  p.append(h("p", "muted", "Isopods adore gum. Nobody knows why. Build factories, then feed the swarm for a Sugar Rush."));
  p.append(buildQtyBar());
  ui.factoryRow = makeBuyRow("Gum Factory", "Chews out 1 Gum per second. Smells like cinnamon and regret.");
  ui.factoryRow.btn.addEventListener("click", () => { if (buyFactory(ui.qty)) SFX.buy(); else SFX.deny(); render(); });
  p.append(ui.factoryRow.row);

  const rush = h("div", "card");
  rush.append(h("h3", null, "Sugar Rush"));
  ui.rushInfo = h("p", "muted");
  ui.rushBar = h("div", "bar"); ui.rushFill = h("div", "bar-fill gold"); ui.rushBar.append(ui.rushFill);
  ui.rushBtn = h("button", "big-btn", "Feed the swarm");
  ui.rushBtn.addEventListener("click", () => { if (startSugarRush()) SFX.rush(); else SFX.deny(); render(); });
  rush.append(ui.rushInfo, ui.rushBar, ui.rushBtn);
  p.append(rush);
  p.append(h("h3", null, "Gum Shop"));
  p.append(buyAllBtn(["gum"], "gum"), upgradeList(["gum"]));
  addAutoToggle(p, "gum", "aGum", "Gum Factory");
  return p;
}
function updateGum() {
  const r = ui.factoryRow;
  const n = Math.max(1, buyCount(ui.qty, geoMax(FACTORY.c0, FACTORY.r, game.factories, game.iso)));
  setText(r.title, `Gum Factory  ×${fmt(game.factories)}`);
  setText(r.stats, `makes ${fmt(gumPerSec(), true)} Gum/s total`);
  setText(r.label, qtyLabel(n, ui.qty));
  setText(r.cost, fmt(geoCost(FACTORY.c0, FACTORY.r, game.factories, n)) + " Isopods");
  setDisabled(r.btn, game.iso < factoryCost());

  const left = game.sugarUntil - game.clock;
  setText(ui.rushInfo, sugarActive()
    ? `SUGAR RUSH ACTIVE: x${fx.sugarMult} production for ${Math.ceil(left)}s more!`
    : `Costs ${fmt(sugarCost())} Gum (20 seconds of production). Gives x${fx.sugarMult} production for ${fx.sugarDur}s.`);
  ui.rushFill.style.width = sugarActive() ? Math.min(100, (left / fx.sugarDur) * 100) + "%" : "0%";
  setDisabled(ui.rushBtn, sugarActive() || game.factories < 1 || game.gum < sugarCost());
}

// ---------- Sanctuary ----------
function buildSanctuary() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Binturong Sanctuary"));
  p.append(h("p", "muted", "Binturongs are neither bears nor cats, but they are excellent at hugs. Every cuddle and kiss makes the isopods feel braver. Spending Cuddles lowers the bonus, so spend wisely."));
  p.append(buildQtyBar());
  ui.bintRow = makeBuyRow("Binturong", "Neither a bear nor a cat. Costs Gum. Produces Cuddles.");
  ui.bintRow.btn.addEventListener("click", () => { if (buyBinturong(ui.qty)) SFX.buy(); else SFX.deny(); render(); });
  p.append(ui.bintRow.row);
  ui.muskInfo = h("div", "card");
  p.append(ui.muskInfo);
  p.append(h("h3", null, "Sanctuary Upgrades"));
  p.append(buyAllBtn(["musk"], "sanc"), upgradeList(["musk"]));
  addAutoToggle(p, "sanc", "aSanc", "Sanctuary");
  return p;
}
function updateSanctuary() {
  const r = ui.bintRow;
  const n = Math.max(1, buyCount(ui.qty, geoMax(BINTURONG.c0, BINTURONG.r, game.binturongs, game.gum)));
  setText(r.title, `Binturong  ×${fmt(game.binturongs)}`);
  setText(r.stats, `makes ${fmt(muskPerSec(), true)} Cuddles/s total`);
  setText(r.label, qtyLabel(n, ui.qty));
  setText(r.cost, fmt(geoCost(BINTURONG.c0, BINTURONG.r, game.binturongs, n)) + " Gum");
  setDisabled(r.btn, game.gum < binturongCost());
  setText(ui.muskInfo, `Cuddles: ${fmt(game.musk, true)} → all production x${muskMult().toFixed(2)}`);
}

// ---------- Fanfic Archive ----------
function buildFic() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Fanfic on AO3"));
  p.append(h("p", "muted", "Write fics and post them to AO3. Each fandom you post to makes a different part of the game stronger. Posted fics earn Kudos over time, which you spend on upgrades below. The price of a fic goes up with every fic you've already posted in that same fandom. Hold the Write button to build flow (up to x3 after 6 seconds). Binturongs and Sugar Rush both boost your Words."));
  ui.ficInfo = h("div", "card");
  p.append(ui.ficInfo);
  ui.writeBtn = h("button", "big-btn", "✍ Hold to write");
  const stopWriting = () => { ui.writing = false; };
  ui.writeBtn.style.touchAction = "none";
  ui.writeBtn.addEventListener("contextmenu", e => e.preventDefault());
  ui.writeBtn.addEventListener("pointerdown", e => { e.preventDefault(); try { ui.writeBtn.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } ui.writing = true; });
  ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(ev => ui.writeBtn.addEventListener(ev, stopWriting));
  ui.writeBtn.addEventListener("keydown", e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); ui.writing = true; } });
  ui.writeBtn.addEventListener("keyup", stopWriting);
  p.append(ui.writeBtn);

  p.append(h("h3", null, "Post a fic to AO3"));
  const list = h("div", "bounty-list");
  ui.ficBtns = FANDOMS.map(f => {
    const b = h("button", "bounty");
    b.addEventListener("click", () => { if (publishFic(f.id)) SFX.buy(); else SFX.deny(); render(); });
    list.append(b);
    return b;
  });
  p.append(list);
  p.append(h("h3", null, "Your Works"));
  ui.ficLibrary = h("div", "log-list");
  ui.ficSig = -1;
  p.append(ui.ficLibrary);

  p.append(h("h3", null, "Fanfic Upgrades"));
  p.append(buyAllBtn(["fic"], "fic"), upgradeList(["fic"]));
  return p;
}
function updateFic() {
  const f = game.fic;
  setText(ui.ficInfo, `Words: ${fmt(f.words)} (+${fmt(wordsPerSec(), true)}/s) · Kudos: ${fmt(f.kudos, true)} (+${fmt(kudosPerSec(), true)}/s) · Bookmarks: ${f.bookmarks} · Fics posted: ${f.total}`);
  setText(ui.writeBtn, `✍ ${ui.writing ? "Writing…" : "Hold to write"} · ${fmt(writeValue() * 4 * writeFlow(ui.holdT), true)} words/s · flow x${writeFlow(ui.holdT).toFixed(1)}`);
  FANDOMS.forEach((fd, i) => {
    const b = ui.ficBtns[i];
    setText(b, `${fd.emoji} ${fd.name} — ${f.fics[fd.id]} posted · ${fd.desc} (now x${ficBonus(fd.id).toFixed(2)}) · ${fmt(ficCost(fd.id))} Words`);
    setDisabled(b, f.words < ficCost(fd.id));
  });
  if (ui.ficSig !== f.total) {
    ui.ficSig = f.total;
    ui.ficLibrary.textContent = "";
    if (!f.order.length) ui.ficLibrary.append(h("p", "muted", "Nothing posted yet. Blank page energy."));
    f.order.slice().reverse().forEach(o => {
      const fd = FANDOMS.find(x => x.id === o.id);
      if (!fd) return;
      const t = fd.titles[(o.n - 1) % fd.titles.length] + (o.n > fd.titles.length ? ` (Part ${Math.floor((o.n - 1) / fd.titles.length) + 1})` : "");
      ui.ficLibrary.append(h("p", null, `${fd.emoji} "${t}"`));
    });
  }
}

// ---------- Bookmarks ----------
function buildBookmarks() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Bookmarks"));
  p.append(h("p", "muted", "Bookmarks are fics you saved to read later. Spend them on a reading session: the game fast-forwards while you read."));
  ui.bmInfo = h("div", "card");
  p.append(ui.bmInfo);

  p.append(h("h3", null, "How to get Bookmarks"));
  p.append(h("p", "muted", `1. Click the "New Chapter Alert" bubble when it appears. It shows up every ${BM_INTERVAL[0] / 60}-${BM_INTERVAL[1] / 60} minutes of active play and disappears after ${BM_WINDOW} seconds. Time spent away never earns them.`));
  p.append(h("p", "muted", "2. Spend Kudos to bookmark a fic you liked. Each one you buy costs more than the last."));
  ui.bmBuy = h("button", "plain");
  ui.bmBuy.addEventListener("click", () => { if (buyBookmark()) SFX.buy(); else SFX.deny(); render(); });
  p.append(ui.bmBuy);

  p.append(h("h3", null, "Read a fic"));
  p.append(h("p", "muted", "Reading skips ahead in game time. How much you get out of each session depends on your reading efficiency, which you can raise with upgrades on the AO3 Fanfic tab."));
  ui.readBtns_wrap = h("div", "bounty-list");
  ui.readBtns = FIC_READ.map((o, i) => {
    const b = h("button", "bounty");
    b.addEventListener("click", () => {
      const r = readFic(i);
      if (!r) { SFX.deny(); return; }
      render();
      showWelcomeBack(r, "Reading session complete", `You read for ${fmtTime(o.hours * 3600)}. About ${fmtTime(r.counted)} passed in the game.`, "Back to the game");
    });
    ui.readBtns_wrap.append(b);
    return b;
  });
  p.append(ui.readBtns_wrap);
  return p;
}
function updateBookmarks() {
  const f = game.fic;
  setText(ui.bmInfo, `Bookmarks: ${f.bookmarks} · Kudos: ${fmt(f.kudos, true)} · Reading efficiency: ${Math.round(fx.readEff * 100)}% · Sessions read: ${f.reads}`);
  setText(ui.bmBuy, `Bookmark a fic: ${fmt(bmKudosCost(), true)} Kudos`);
  setDisabled(ui.bmBuy, f.kudos < bmKudosCost());
  FIC_READ.forEach((o, i) => {
    const b = ui.readBtns[i];
    setText(b, `Read for ${fmtTime(o.hours * 3600)}: skips about ${fmtTime(o.hours * 3600 * fx.readEff)} of game time · costs ${o.cost} Bookmark${o.cost > 1 ? "s" : ""}`);
    setDisabled(b, f.bookmarks < o.cost);
  });
}

// ---------- Shop ----------
function buildShop() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Upgrades"));
  p.append(h("p", "muted", "Each one is a little bit stupid, and a lot useful. These reset on every Black Parade."));
  p.append(buyAllBtn(["shop"], "shop"), upgradeList(["shop"]));
  addAutoToggle(p, "shop", "aShop", "Upgrades");
  return p;
}

// ---------- Missions ----------
function buildMissions() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Missions"));
  ui.missionIntro = h("p", "muted");
  p.append(ui.missionIntro);

  // choice
  ui.choice = h("div", "choice");
  [["mando", "The Bounty Hunt", "Send squads of isopods out on timed bounties. Pick your risk. Earn Beskar. This is the Way.", "Master it by earning " + fmt(MANDO_GOAL) + " Beskar in one run."],
   ["void", "The Void Run", "Open crates for Ducats and collect all " + VOID_PARTS + " frame parts. Mostly luck, mostly waiting.", "Master it by collecting every frame part."]]
    .forEach(([id, title, desc, goal]) => {
      const c = h("div", "card choice-card");
      c.append(h("h3", null, title), h("p", null, desc), h("p", "muted", goal));
      const st = h("div", "mastered-tag", "✓ Mastered"); c._st = st; st.hidden = true;
      const b = h("button", "big-btn", "Commit to " + title);
      b.addEventListener("click", () => { if (chooseMission(id)) { SFX.level(); } render(); });
      c.append(st, b);
      c._id = id;
      ui.choice.append(c);
    });
  p.append(ui.choice);

  // mando
  const m = ui.mando = h("div", "mission");
  m.append(h("h3", null, "The Bounty Hunt"));
  ui.mandoInfo = h("p", "muted");
  ui.mandoBar = h("div", "bar"); ui.mandoFill = h("div", "bar-fill red"); ui.mandoBar.append(ui.mandoFill);
  m.append(ui.mandoInfo, ui.mandoBar);
  ui.bountyBtns = BOUNTIES.map(b => {
    const btn = h("button", "bounty");
    btn.addEventListener("click", () => { if (startBounty(b.id)) SFX.buy(); else SFX.deny(); render(); });
    return btn;
  });
  const bl = h("div", "bounty-list"); ui.bountyBtns.forEach(b => bl.append(b));
  m.append(bl);
  ui.jobRows = [];
  const jl = h("div", "jobs");
  for (let i = 0; i < 6; i++) {
    const row = h("div", "job"); const label = h("span"); const bar = h("div", "bar small"); const fill = h("div", "bar-fill"); bar.append(fill);
    row.append(label, bar); row._l = label; row._f = fill; ui.jobRows.push(row); jl.append(row);
  }
  m.append(jl);
  m.append(h("h4", null, "Beskar Armory"));
  m.append(buyAllBtn(["mando"], "missions"), upgradeList(["mando"]));
  p.append(m);

  // void
  const v = ui.void = h("div", "mission");
  v.append(h("h3", null, "The Void Run"));
  ui.voidInfo = h("p", "muted");
  v.append(ui.voidInfo);
  ui.crackBtn = h("button", "big-btn", "Open a crate");
  ui.crackBtn.addEventListener("click", () => { if (!crackRelic()) SFX.deny(); render(); });
  v.append(ui.crackBtn);
  ui.voidLast = h("p", "muted");
  v.append(ui.voidLast);
  ui.partsGrid = h("div", "parts");
  ui.partEls = PARTS.slice(0, VOID_PARTS).map(n => { const d = h("div", "part", n); ui.partsGrid.append(d); return d; });
  v.append(ui.partsGrid);
  v.append(h("h4", null, "Void Vendor"));
  v.append(buyAllBtn(["void"], "missions"), upgradeList(["void"]));
  p.append(v);
  return p;
}
function updateMissions() {
  const choice = game.mission.choice;
  setShow(ui.choice, !choice);
  setShow(ui.mando, mandoActive());
  setShow(ui.void, voidActive());
  setText(ui.missionIntro, choice
    ? `Committed to: ${choice === "both" ? "BOTH missions" : choice === "mando" ? "The Bounty Hunt" : "The Void Run"}. Black Parade to choose differently next run.`
    : "Choose one mission for this run. Mastering a mission permanently multiplies production x" + MASTERY_MULT + ". You'll need to master both eventually, so you'll be coming back.");
  for (const c of ui.choice.children) {
    setShow(c._st, game.mastered[c._id]);
  }
  if (mandoActive()) {
    const m = game.mission.mando;
    setText(ui.mandoInfo, `Beskar: ${fmt(m.beskar)} · earned this run: ${fmt(m.total)} / ${fmt(MANDO_GOAL)}${game.mastered.mando ? " · MASTERED ✓" : ""} · squads: ${m.jobs.length}/${bountySlots()}`);
    ui.mandoFill.style.width = Math.min(100, (m.total / MANDO_GOAL) * 100) + "%";
    BOUNTIES.forEach((b, i) => {
      const btn = ui.bountyBtns[i];
      setText(btn, `${b.name} — ${Math.round(b.dur * fx.bSpeed)}s · ${Math.round(bountyChance(b) * 100)}% success · ${fmt(bountyReward(b), true)} Beskar`);
      setDisabled(btn, m.jobs.length >= bountySlots());
    });
    ui.jobRows.forEach((row, i) => {
      const job = m.jobs[i];
      setShow(row, !!job);
      if (job) {
        const b = BOUNTIES.find(x => x.id === job.bid);
        setText(row._l, b.name);
        row._f.style.width = Math.min(100, (1 - job.left / (job.dur || b.dur)) * 100) + "%";
      }
    });
  }
  if (voidActive()) {
    const v = game.mission.void;
    setText(ui.voidInfo, `Void Dust: ${fmt(v.traces, true)} (+${fmt(voidRate(), true)}/s) · Ducats: ${fmt(v.ducats)} · Crates opened: ${fmt(v.cracked)} · Frame parts: ${partsHeld()}/${VOID_PARTS}${fx.vPity && partsHeld() < VOID_PARTS ? ` · guaranteed find in ${Math.max(0, fx.vPity - v.since)} crates` : ""}${game.mastered.void ? " · MASTERED ✓" : ""}`);
    setText(ui.crackBtn, `Open a ${fx.vRadiant ? "better " : ""}crate (${relicCost()} Dust)`);
    setDisabled(ui.crackBtn, v.traces < relicCost());
    const l = v.last;
    setText(ui.voidLast, !l ? "Nothing opened yet." : l.tier === 2
      ? (l.dupe ? `Duplicate frame part! Sold for ${fmt(l.ducats)} Ducats.` : `FRAME PART: ${PARTS[l.part]}! Production x1.3.`)
      : `${l.tier === 0 ? "Common" : "Uncommon"} drop: +${fmt(l.ducats)} Ducats.`);
    ui.partEls.forEach((el, i) => setCls(el, "have", v.parts[i]));
  }
}

// ---------- Black Parade & Danger Days ----------
function buildParade() {
  const p = h("section", "panel");
  p.append(h("h2", null, "The Black Parade"));
  ui.paradeInfo = h("div", "card");
  ui.paradeBtn = h("button", "big-btn", "Lead the Black Parade");
  ui.paradeBtn.addEventListener("click", () => {
    if (!confirm("Start a Black Parade?\n\nYour Isopods, generators, gum, binturongs and upgrades reset. Eyeliner, its tree, and mission mastery stay.")) return;
    if (blackParade()) selectTab("missions");
    render();
  });
  ui.paradeInfo.append(ui.paradeBtn);
  ui.paradeText = h("p");
  ui.paradeInfo.prepend(ui.paradeText);
  p.append(ui.paradeInfo);

  p.append(h("h3", null, "Autobuyers"));
  p.append(h("p", "muted", "Hire a few section leaders. Each one rebuys its whole tab after every reset (permanent, bought with Eyeliner). Toggle them on their own tabs."));
  p.append(upgradeList(["auto"], { showOwned: true, showLocked: true }));
  const branches = [["root", "The Start"], ["Helena", "Helena (production)"], ["Teenagers", "Teenagers (active play)"], ["Last Words", "Famous Last Words (offline & auto)"], ["Missions", "Na Na Na (missions)"]];
  const tree = h("div", "tree");
  branches.forEach(([id, title]) => {
    const col = h("div", "branch");
    col.append(h("h4", null, title));
    const l = h("div", "upgrade-list");
    UPGRADES.filter(u => u.kind === "eye" && u.branch === id).forEach(u => l.append(makeUpgradeBtn(u, { showOwned: true, showLocked: true })));
    col.append(l); tree.append(col);
  });
  p.append(tree);

  ui.ddWrap = h("div", "dd");
  ui.ddWrap.append(h("h2", null, "Danger Days"));
  ui.ddInfo = h("div", "card");
  ui.ddText = h("p");
  ui.ddBtn = h("button", "big-btn red", "Become a Killjoy");
  ui.ddBtn.addEventListener("click", () => {
    if (!confirm("Enter Danger Days?\n\nEverything resets, INCLUDING Eyeliner and its tree. Mission mastery and Killjoy upgrades stay. This unlocks the Final Upgrade.")) return;
    if (dangerDays()) selectTab("farm");
    render();
  });
  ui.ddInfo.append(ui.ddText, ui.ddBtn);
  ui.ddWrap.append(ui.ddInfo);
  ui.ddWrap.append(h("h3", null, "Killjoy Upgrades"));
  ui.ddWrap.append(upgradeList(["kj"], { showOwned: true, showLocked: true }));
  p.append(ui.ddWrap);
  return p;
}
function updateParade() {
  const gain = eyelinerGain();
  setText(ui.paradeText,
    `Eyeliner: ${fmt(game.eyeliner)} unspent (${fmt(game.eyeEarned)} earned → production x${eyeMult().toFixed(2)}).\n` +
    (gain >= 1 ? `A Black Parade now would give +${fmt(gain)} Eyeliner.` : `Reach ${fmt(EYE_DIV)} Isopods in a single run to unlock (this run: ${fmt(game.runIso)}).`));
  ui.paradeText.style.whiteSpace = "pre-line";
  setDisabled(ui.paradeBtn, gain < 1);

  const showDD = game.dd >= 1 || (game.mastered.mando || game.mastered.void);
  setShow(ui.ddWrap, showDD);
  if (showDD) {
    const kj = pendingKillJoys();
    const both = game.mastered.mando && game.mastered.void;
    setText(ui.ddText, (both
      ? `Killjoys: ${fmt(game.killjoys)} unspent (${fmt(game.kjEarned)} earned → production x${kjMult().toFixed(2)}).\n${kj >= 1 ? `Danger Days now would give +${fmt(kj)} Killjoys.` : "You need more Eyeliner earned to make this worthwhile."}`
      : `Master BOTH missions to unlock Danger Days. (Bounty Hunt: ${game.mastered.mando ? "✓" : "—"}, Void Run: ${game.mastered.void ? "✓" : "—"})`));
    ui.ddText.style.whiteSpace = "pre-line";
    setDisabled(ui.ddBtn, kj < 1);
  }
}

// ---------- Log (story, teasers, achievements) ----------
function buildLog() {
  const p = h("section", "panel");
  p.append(h("h2", null, "The Key"));
  p.append(h("p", "muted", "Each milestone reveals one more letter of the key. The whole word appears when you finish."));
  ui.msList = h("div", "ms-list");
  ui.msRows = TEASER_MILESTONES.map(m => { const d = h("div", "ms", m.name); ui.msList.append(d); return d; });
  p.append(ui.msList);
  p.append(h("h2", null, "Story so far"));
  ui.logList = h("div", "log-list");
  p.append(ui.logList);
  ui.logCount = -1;
  return p;
}
function updateLog() {
  TEASER_MILESTONES.forEach((m, i) => setCls(ui.msRows[i], "done", game.ms[m.id]));
  if (ui.logCount !== game.log.length) {
    ui.logCount = game.log.length;
    ui.logList.textContent = "";
    game.log.slice().reverse().forEach(t => ui.logList.append(h("p", null, t)));
  }
}

// ---------- Diagnostics ----------
function buildDiag() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Diagnostics"));
  p.append(h("p", "muted", "A live snapshot of your numbers. Press Copy report and paste it to me when something feels too fast or too slow."));
  const copy = h("button", "big-btn", "Copy report");
  copy.addEventListener("click", () => {
    const text = diagReport();
    const done = () => toast("Report copied. Paste it into the chat.");
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => { ui.diagPre.focus(); toast("Couldn't copy automatically. Select the text below and copy it."); });
    else { toast("Select the text below and copy it."); }
  });
  p.append(copy);
  ui.diagPre = h("pre", "diag");
  ui.diagPre.tabIndex = 0;
  ui.diagLast = 0;
  p.append(ui.diagPre);
  return p;
}
function updateDiag() {
  const now = Date.now();
  if (now - ui.diagLast < 400) return;
  ui.diagLast = now;
  setText(ui.diagPre, diagReport());
}

// ---------- Settings ----------
function buildSettings() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Settings"));
  const vol = h("input"); vol.type = "range"; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = game.settings.vol;
  vol.addEventListener("input", () => { game.settings.vol = parseFloat(vol.value); applyVolume(); SFX.click(); });
  ui.volume = vol;
  const row = h("div", "setting"); row.append(h("span", null, "Volume"), vol); p.append(row);
  ui.muteBtn = h("button", "plain", "");
  ui.muteBtn.addEventListener("click", () => { game.settings.muted = !game.settings.muted; applyVolume(); render(); });
  p.append(ui.muteBtn);

  const howBtn = h("button", "plain", "How to play");
  howBtn.addEventListener("click", () => showTutorial());
  p.append(howBtn);

  p.append(h("h3", null, "Save data"));
  const exp = h("button", "plain", "Export save");
  const box = h("textarea"); box.rows = 4; box.placeholder = "Paste a save here to import it";
  exp.addEventListener("click", () => { box.value = btoa(unescape(encodeURIComponent(serialize()))); box.select(); });
  const imp = h("button", "plain", "Import save");
  imp.addEventListener("click", () => {
    try { loadFromString(decodeURIComponent(escape(atob(box.value.trim())))); toast("Save imported."); }
    catch (e) { toast("That doesn't look like a valid save."); }
    render();
  });
  const reset = h("button", "plain danger", "Reset everything");
  reset.addEventListener("click", () => {
    if (!confirm("Delete ALL progress? This cannot be undone.")) return;
    hardReset(); story("start"); selectTab("farm"); render();
  });
  p.append(exp, box, imp, reset);
  ui.offlineInfo = h("p", "muted");
  p.append(ui.offlineInfo);
  return p;
}
function updateSettings() {
  setText(ui.muteBtn, game.settings.muted ? "🔇 Sound: off" : "🔊 Sound: on");
  setText(ui.offlineInfo, `Offline progress: up to ${fx.offCap}h at ${Math.round(fx.offEff * 100)}% speed.`);
}

// ---------- Tutorial & title screen ----------
const TUTORIAL = [
  { title: "Your goal: find the key", lines: [
    "Hidden in this game is a secret word: the key. You can see its blanks at the top of the screen.",
    "Every milestone you complete reveals one more letter. Finish them all and you'll have the whole word, and you'll know what to do with it.",
    "The milestones are listed in the Key & Story tab." ] },
  { title: "Scooping and the farm", lines: [
    "Click the big isopod to scoop Isopods. Spend them on the generators below it: each one makes Isopods every second, even while you're away.",
    "Own 10, 25, 50... of one generator and it doubles its output. Each one has a maximum, and a maxed row disappears from the list." ] },
  { title: "Upgrades, your room and abilities", lines: [
    "The Upgrades tab has boosts for everything. Use \"Buy all affordable\" to grab them quickly.",
    "The Tiny Room tab holds your autoclicker, Mars the leopard gecko (feed and pet her for bonuses), and a fish tank with no fish in it.",
    "Blind Boxes: open collectible figure boxes (one free every 30 minutes) to build a collection that boosts everything.",
    "Abilities live in the sidebar. Press them whenever they're ready; the cooldowns keep running while you're away." ] },
  { title: "Gum, binturongs and bubbles", lines: [
    "Gum Factories make Gum. Spend Gum on Sugar Rush (a big temporary boost) and on binturongs, which make Cuddles. Cuddles boost all production, but spending it lowers the bonus.",
    "Bubbles sometimes float onto the screen. Click them quickly for free rewards." ] },
  { title: "Black Parade and beyond", lines: [
    "Reach 1 billion Isopods in one run and you can lead a Black Parade: the run resets, and you earn Eyeliner, which permanently boosts you and buys things from a tree. Autobuyers there rebuy your tabs after every reset.",
    "After your first Parade you unlock Missions. Master both to unlock Danger Days, a bigger reset that leads toward the Final Upgrade." ] },
  { title: "AO3 Fanfic and Bookmarks", lines: [
    "Once you've made enough Isopods, the AO3 Fanfic tab appears. Hold the Write button to build flow, then spend Words to post fics. Each fandom boosts something different, and a fic's price rises with how many you've posted in that fandom.",
    "Bookmarks get their own tab. Collect them from 'New Chapter Alert' bubbles or by spending Kudos, then use them to read and skip ahead in time." ] },
  { title: "Good to know", lines: [
    "A ! on a tab means you haven't opened it yet this run.",
    "The game saves automatically and keeps earning while you're away (up to a limit). Sound is in the top right.",
    "You can read this again any time from Settings. Have fun, Lorelai." ] },
];
function showTutorial(onDone) {
  let page = 0;
  const ov = h("div", "overlay tutorial-overlay");
  const box = h("div", "modal tutorial");
  const title = h("h2"), body = h("div"), dots = h("div", "tut-dots");
  const nav = h("div", "tut-nav");
  const back = h("button", "plain", "Back"), skip = h("button", "plain", "Skip"), next = h("button", "big-btn", "Next");
  nav.append(back, skip, next);
  box.append(title, body, dots, nav);
  ov.append(box);
  document.body.append(ov);
  const finish = () => { ov.remove(); if (onDone) onDone(); };
  function draw() {
    const p = TUTORIAL[page];
    title.textContent = p.title;
    body.textContent = "";
    p.lines.forEach(l => body.append(h("p", null, l)));
    dots.textContent = TUTORIAL.map((_, i) => (i === page ? "●" : "○")).join(" ");
    back.disabled = page === 0;
    next.textContent = page === TUTORIAL.length - 1 ? "Let's go!" : "Next";
    skip.hidden = page === TUTORIAL.length - 1;
  }
  back.addEventListener("click", () => { if (page > 0) { page--; draw(); } });
  next.addEventListener("click", () => { if (page < TUTORIAL.length - 1) { page++; draw(); } else finish(); });
  skip.addEventListener("click", finish);
  draw();
}
function showTitle(hadSave, then) {
  const ov = h("div", "title-screen");
  const box = h("div", "title-box");
  box.append(h("div", "title-for", DEDICATION), h("h1", "title-name", GAME_NAME));
  const letters = h("div", "letters title-letters");
  revealedLetters().forEach(l => letters.append(h("span", "letter" + (l ? " got" : ""), l || "_")));
  box.append(h("div", "key-label", "THE KEY"), letters);
  box.append(h("p", "title-goal", "Somewhere in this game is a secret word. Complete the milestones to reveal its letters, one by one. Find the whole key and you'll know what to do with it."));
  const play = h("button", "big-btn", hadSave ? "Continue" : "Play");
  const how = h("button", "plain", "How to play");
  how.addEventListener("click", () => showTutorial());
  play.addEventListener("click", () => {
    ov.remove();
    if (!game.seen.tutorial) showTutorial(() => { game.seen.tutorial = true; save(); if (then) then(); });
    else if (then) then();
  });
  const row = h("div", "btn-row title-btns");
  row.append(play, how);
  box.append(row);
  ov.append(box);
  document.body.append(ov);
  play.focus();
}

// ---------- Shared pieces ----------
function floatText(x, y, text) {
  const el = h("span", "float", text);
  el.style.left = x + "px"; el.style.top = y + "px";
  document.body.append(el);
  el.addEventListener("animationend", () => el.remove());
}
function toast(text) {
  const t = h("div", "toast", text);
  $("#toasts").append(t);
  setTimeout(() => t.remove(), 5000);
}
function showTicker(text, important) {
  const t = $("#ticker");
  t.textContent = text;
  setCls(t, "important", important);
  ui.tickerTimer = important ? 14 : 0;
}
function showModal(title, lines, buttonText, extraClass) {
  const ov = h("div", "overlay");
  const box = h("div", "modal " + (extraClass || ""));
  box.append(h("h2", null, title));
  lines.forEach(l => { if (typeof l === "string") box.append(h("p", null, l)); else box.append(l); });
  const b = h("button", "big-btn", buttonText || "OK");
  b.addEventListener("click", () => ov.remove());
  box.append(b); ov.append(box);
  document.body.append(ov);
  return ov;
}

function showWelcomeBack(r, title, intro, buttonText) {
  if (!r) return;
  const lines = [intro || `You were away for ${fmtTime(r.away)}${r.capped ? " (offline progress capped)" : ""}. The isopods kept busy.`];
  const items = [];
  if (r.iso > 0) items.push(`+${fmt(r.iso)} Isopods`);
  if (r.gum > 0) items.push(`+${fmt(r.gum)} Gum`);
  if (r.musk > 0) items.push(`+${fmt(r.musk, true)} Cuddles`);
  if (r.beskar > 0) items.push(`+${fmt(r.beskar)} Beskar`);
  if (r.ducats > 0) items.push(`+${fmt(r.ducats)} Ducats`);
  if (r.words > 0) items.push(`+${fmt(r.words)} Words`);
  if (r.kudos > 0) items.push(`+${fmt(r.kudos, true)} Kudos`);
  if (r.relics > 0) items.push(`${fmt(r.relics)} crates opened`);
  if (items.length) lines.push(items.join(" · "));
  showModal(title || "Welcome back!", lines, buttonText || "Thanks, isopods");
}

function showFinal() {
  const w = keyWord();
  const word = h("div", "final-word", w.split("").join(" "));
  showModal("🎉 You did it, Lorelai 🎉", [FINAL_MESSAGE, word, h("p", "muted", "(This is your key. Keep it safe.)")], "Keep playing", "final");
}

// ---------- Ability bar (always visible, in the sidebar) ----------
function buildAbilBar() {
  const bar = $("#abilbar");
  bar.append(h("div", "abilbar-title", "Abilities"));
  ui.abil = {};
  ABILITIES.forEach(a => {
    const b = h("button", "abil");
    b.title = `${a.name}: ${a.desc}`;
    const fill = h("span", "abil-fill");
    const icon = h("span", "abil-icon", a.emoji);
    const name = h("span", "abil-name", a.name);
    const state = h("span", "abil-state");
    b.append(fill, icon, name, state);
    b.addEventListener("click", () => { if (useAbility(a.id)) SFX.buy(); else SFX.deny(); render(); });
    ui.abil[a.id] = { b, state, fill, a };
    bar.append(b);
  });
}
function updateAbilBar() {
  let any = false;
  for (const id in ui.abil) {
    const { b, state, fill, a } = ui.abil[id];
    const ok = a.test(game);
    setShow(b, ok);
    if (!ok) continue;
    any = true;
    const left = abilityLeft(id);
    setText(state, left > 0 ? fmtTime(left) : "Ready");
    fill.style.height = (left > 0 ? Math.min(100, (left / a.cd) * 100) : 0) + "%";
    setDisabled(b, left > 0);
    setCls(b, "ready", left <= 0);
  }
  setShow($("#abilbar"), any);
}

// ---------- Buy-all buttons ----------
function buyAllBtn(kinds, tab) {
  const b = h("button", "plain buy-all");
  b.addEventListener("click", () => { const n = buyAllUpgrades(kinds); if (n) SFX.buy(); else SFX.deny(); render(); });
  ui.buyAlls.push({ b, kinds, tab });
  return b;
}
function updateBuyAlls() {
  for (const e of ui.buyAlls) {
    if (e.tab !== ui.tab) continue;
    const n = countBuyable(e.kinds);
    setText(e.b, n ? `Buy all affordable (${n})` : "Buy all affordable");
    setDisabled(e.b, n === 0);
  }
}

// ---------- Blind Boxes ----------
function makeFigCard(f, count, opts) {
  const rar = GACHA_RARITY[f.r];
  const el = h("div", "fig" + (f.r === "s" ? " secret" : ""));
  el.style.setProperty("--rar", rar.color);
  const emoji = h("div", "fig-emoji", f.emoji);
  const name = h("div", "fig-name", f.name);
  const tag = h("div", "fig-rar", rar.name + (count > 1 ? ` · ×${count}` : ""));
  el.append(emoji, name, tag);
  return el;
}
function showUnbox(results) {
  const ov = h("div", "overlay");
  const box = h("div", "modal unbox");
  const crate = h("div", "unbox-crate", "🎁");
  box.append(crate, h("p", "muted", "Opening…"));
  ov.append(box);
  document.body.append(ov);
  setTimeout(() => {
    box.textContent = "";
    const secret = results.some(r => r.fig.r === "s");
    box.append(h("h2", null, secret ? "✨ SECRET FIGURE! ✨" : results.length > 1 ? "Your haul" : (results[0].isNew ? "New figure!" : "Duplicate")));
    const grid = h("div", "unbox-grid");
    results.forEach(r => {
      const wrap = h("div", "unbox-item");
      wrap.append(makeFigCard(r.fig, 1));
      wrap.append(h("div", "muted", r.isNew ? "NEW!" : `Duplicate: +${r.shards} shard${r.shards === 1 ? "" : "s"}`));
      grid.append(wrap);
    });
    box.append(grid);
    const b = h("button", "big-btn", "Nice!");
    b.addEventListener("click", () => { ov.remove(); render(); });
    box.append(b);
  }, 900);
}
function doOpen(count, free) {
  const results = [];
  if (!free && game.iso < gachaCost() * count) { SFX.deny(); return; }
  for (let i = 0; i < count; i++) {
    const r = openBox(ui.gSeries, free);
    if (!r) break;
    results.push(r);
  }
  if (!results.length) { SFX.deny(); return; }
  showUnbox(results);
  render();
}
function buildGacha() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Blind Boxes"));
    p.append(h("p", "muted", "Blind boxes straight off the Hot Topic wall: tiny collectible figures of tiny Hot Topic things. Pick a series and open a box. You get a free one every 30 minutes, or you can buy more with Isopods. Duplicates turn into Shards you can trade for a figure you're missing. Every figure you own boosts all production, and finishing a series gives a big bonus. Your collection is never reset."));
  ui.gSeries = GACHA_SERIES[0].id;
  ui.gInfo = h("div", "card");
  p.append(ui.gInfo);
  const sel = h("div", "btn-row");
  ui.gSeriesBtns = GACHA_SERIES.map(se => {
    const b = h("button", "plain");
    b.addEventListener("click", () => { ui.gSeries = se.id; render(); });
    sel.append(b);
    return b;
  });
  p.append(h("h3", null, "Choose a series"), sel);
  const row = h("div", "btn-row");
  ui.gFree = h("button", "big-btn", "Open free box");
  ui.gFree.addEventListener("click", () => doOpen(1, true));
  ui.gOne = h("button", "big-btn");
  ui.gOne.addEventListener("click", () => doOpen(1, false));
  ui.gTen = h("button", "big-btn");
  ui.gTen.addEventListener("click", () => doOpen(10, false));
  row.append(ui.gFree, ui.gOne, ui.gTen);
  p.append(row);
  ui.gPity = h("p", "muted");
  p.append(ui.gPity);
  ui.gShelves = {};
  GACHA_SERIES.forEach(se => {
    p.append(h("h3", null, `${se.emoji} ${se.name}`));
    const head = h("p", "muted");
    const grid = h("div", "fig-grid");
    ui.gShelves[se.id] = { head, cards: {} };
    se.figs.forEach(f => {
      const slot = h("div", "fig-slot");
      const card = makeFigCard(f, 1);
      const trade = h("button", "plain fig-trade");
      trade.addEventListener("click", () => { if (tradeShards(f.id)) SFX.buy(); else SFX.deny(); render(); });
      slot.append(card, trade);
      grid.append(slot);
      ui.gShelves[se.id].cards[f.id] = { slot, card, trade, tag: card.querySelector(".fig-rar"), name: card.querySelector(".fig-name"), emoji: card.querySelector(".fig-emoji"), f };
    });
    p.append(head, grid);
  });
  return p;
}
function updateGacha() {
  const g = game.gacha, cost = gachaCost();
  const nextTxt = g.free >= GACHA_FREE_CAP ? "free boxes full" : `next free box in ${fmtTime(Math.max(0, g.nextFree - game.clock))}`;
  setText(ui.gInfo, `Free boxes: ${g.free}/${GACHA_FREE_CAP} (${nextTxt}) · Shards: ${g.shards} · Figures: ${gachaUnique()}/${GACHA_SERIES.reduce((n, se) => n + se.figs.length, 0)} · Boxes opened: ${g.opened} · Collection bonus: ALL production x${gachaMult().toFixed(2)}`);
  GACHA_SERIES.forEach((se, i) => {
    setText(ui.gSeriesBtns[i], `${se.emoji} ${se.name} (${seriesOwned(se)}/${se.figs.length})`);
    setCls(ui.gSeriesBtns[i], "active-series", ui.gSeries === se.id);
  });
  setText(ui.gFree, `Open free box (${g.free})`);
  setDisabled(ui.gFree, g.free < 1);
  setText(ui.gOne, `Open 1 box · ${fmt(cost)} Isopods`);
  setDisabled(ui.gOne, game.iso < cost);
  setText(ui.gTen, `Open 10 boxes · ${fmt(cost * 10)} Isopods`);
  setDisabled(ui.gTen, game.iso < cost * 10);
  const pt = pityOf(ui.gSeries);
  setText(ui.gPity, `Pity for this series: a Rare or better is guaranteed within ${Math.max(0, GACHA_PITY_R - pt.r)} boxes, and a SECRET within ${Math.max(0, GACHA_PITY_S - pt.s)}.`);
  GACHA_SERIES.forEach(se => {
    const sh = ui.gShelves[se.id];
    setText(sh.head, `${seriesOwned(se)}/${se.figs.length} collected${seriesDone(se) ? " · SERIES COMPLETE: all production x" + GACHA_SERIES_BONUS : ""}`);
    for (const id in sh.cards) {
      const c = sh.cards[id];
      const n = g.owned[id] || 0;
      setCls(c.card, "missing", n < 1);
      setText(c.emoji, n ? c.f.emoji : "❔");
      setText(c.name, n ? c.f.name : "???");
      setText(c.tag, GACHA_RARITY[c.f.r].name + (n > 1 ? ` · ×${n}` : ""));
      const canTrade = n < 1;
      setShow(c.trade, canTrade);
      if (canTrade) {
        setText(c.trade, `Trade ${GACHA_TRADE[c.f.r]} shards`);
        setDisabled(c.trade, g.shards < GACHA_TRADE[c.f.r]);
      }
    }
  });
}

// ---------- Tiny Room ----------
// Aquatic bedroom: bunk bed (she sleeps up top), desk underneath with two monitors and the Empire terrarium,
// Mars's tank and the empty fish tank along the opposite wall.
const ROOM_SVG = `
<svg viewBox="0 0 560 290" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lorelai's tiny room">
  <defs>
    <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3d4f"/><stop offset="1" stop-color="#165a6c"/></linearGradient>
    <linearGradient id="seaG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a8bb8"/><stop offset="1" stop-color="#0a3560"/></linearGradient>
    <linearGradient id="terraG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3d2a"/><stop offset="1" stop-color="#0d1c14"/></linearGradient>
    <linearGradient id="scrG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a2a6a"/><stop offset="1" stop-color="#14304a"/></linearGradient>
    <radialGradient id="lampG"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
  </defs>
  <!-- walls & floor -->
  <rect width="560" height="290" fill="url(#wallG)"/>
  <g stroke="#ffffff" stroke-opacity=".07" fill="none" stroke-width="2">
    <path d="M0 120q20-10 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0"/>
    <path d="M0 150q20-10 40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0t40 0"/>
  </g>
  <rect y="238" width="560" height="52" fill="#1f3a44"/>
  <path d="M0 252H560M0 266H560M0 280H560" stroke="#0e2229" stroke-width="2"/>
  <ellipse cx="190" cy="268" rx="104" ry="14" fill="#1b6f82"/><ellipse cx="190" cy="268" rx="80" ry="9" fill="none" stroke="#2f93a6" stroke-width="2"/>

  <!-- jellyfish string lights -->
  <path d="M276 10Q410 30 552 10" stroke="#0a2530" stroke-width="2" fill="none"/>
  <g>
    <circle cx="306" cy="22" r="6" fill="#ff9fd2" opacity=".85"/><circle cx="352" cy="28" r="6" fill="#9fe7ff" opacity=".85"/>
    <circle cx="410" cy="30" r="6" fill="#d6a8ff" opacity=".85"/><circle cx="470" cy="26" r="6" fill="#9fffd0" opacity=".85"/><circle cx="520" cy="18" r="6" fill="#ffd89f" opacity=".85"/>
  </g>
  <!-- porthole + whale -->
  <circle cx="354" cy="78" r="30" fill="url(#seaG)" stroke="#b08d57" stroke-width="6"/>
  <path d="M338 88q14-12 28-2q-12 12-28 2z" fill="#0a2a4a" opacity=".6"/><circle cx="366" cy="64" r="2" fill="#bfe3f5"/><circle cx="370" cy="58" r="1.5" fill="#bfe3f5"/>
  <g transform="translate(470 82)"><ellipse rx="40" ry="17" fill="#3b86b8"/><path d="M36 -4q16-14 22-4q-8 4-8 10q10 0 8 8q-14 0-22-8z" fill="#3b86b8"/><ellipse cy="6" rx="28" ry="6" fill="#bfe3f5" opacity=".6"/><circle cx="-22" cy="-4" r="2.2" fill="#0b0d12"/></g>

  <!-- bunk bed -->
  <g id="bunk">
    <rect x="10" y="36" width="9" height="208" fill="#8a6a46"/><rect x="255" y="36" width="9" height="208" fill="#8a6a46"/>
    <rect x="10" y="40" width="254" height="4" fill="#6f5436"/><rect x="10" y="52" width="254" height="3" fill="#6f5436"/>
    <rect x="12" y="62" width="250" height="22" rx="4" fill="#caa57a"/>
    <rect x="16" y="52" width="242" height="18" rx="8" fill="#2a7fb5"/>
    <path d="M20 62q10-6 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0" stroke="#7cc4e8" stroke-width="2" fill="none" opacity=".7"/>
    <ellipse cx="38" cy="50" rx="19" ry="8" fill="#eaf3f5"/>
    <rect x="228" y="84" width="5" height="156" fill="#6f5436"/><rect x="243" y="84" width="5" height="156" fill="#6f5436"/>
    <path d="M228 100H248M228 120H248M228 140H248M228 160H248M228 180H248M228 200H248M228 220H248" stroke="#8a6a46" stroke-width="4"/>
  </g>
  <!-- desk -->
  <rect x="22" y="183" width="6" height="56" fill="#9b7a53"/><rect x="214" y="183" width="6" height="56" fill="#9b7a53"/>
  <rect x="18" y="176" width="206" height="8" rx="2" fill="#d2b389"/>
  <!-- vertical monitor (left) -->
  <rect x="34" y="98" width="32" height="70" rx="3" fill="#0b0b0e"/>
  <rect x="37" y="101" width="26" height="64" fill="url(#scrG)"/>
  <path d="M40 108h20M40 114h14M40 120h18M40 126h12M40 132h20M40 138h16" stroke="#cdb8ff" stroke-width="2" opacity=".6"/>
  <rect x="47" y="168" width="6" height="8" fill="#222"/>
  <!-- main monitor -->
  <rect x="72" y="118" width="86" height="50" rx="3" fill="#0b0b0e"/>
  <rect x="75" y="121" width="80" height="44" fill="#10243a"/>
  <rect x="80" y="126" width="26" height="18" fill="#1a4a30"/><rect x="82" y="132" width="10" height="6" rx="3" fill="#9aa3b2"/>
  <path d="M112 128h38M112 134h30M112 140h34M80 152h70" stroke="#6fb3d6" stroke-width="2" opacity=".7"/>
  <rect x="109" y="168" width="12" height="8" fill="#222"/>
  <rect x="82" y="173" width="60" height="4" rx="1" fill="#1b1b22"/><ellipse cx="150" cy="175" rx="5" ry="3" fill="#1b1b22"/>
  <!-- chair -->
  <rect x="104" y="200" width="42" height="40" rx="12" fill="#1c1c26"/><rect x="120" y="204" width="10" height="32" rx="4" fill="#c4122f"/>

  <!-- The Empire (terrarium on the desk) -->
  <g id="empire">
    <polygon points="196,124 232,124 250,176 178,176" fill="url(#lampG)"/>
    <rect x="164" y="124" width="82" height="52" fill="url(#terraG)"/>
    <path d="M165 160q10-5 20 0t20 0t20 0t20 0v16h-80z" fill="#5a4130"/>
    <rect x="165" y="168" width="80" height="8" fill="#43301f"/>
    <circle cx="176" cy="172" r="2" fill="#7a6a5a"/><circle cx="214" cy="173" r="2.5" fill="#6a5a4a"/><circle cx="236" cy="171" r="2" fill="#7a6a5a"/>
    <g><rect x="174" y="148" width="36" height="14" rx="7" fill="#7a5230"/><ellipse cx="177" cy="155" rx="3" ry="6.5" fill="#a07044"/><path d="M186 150q6 5 0 10M196 150q6 5 0 10" stroke="#5a3a1e" stroke-width="1.5" fill="none"/></g>
    <ellipse cx="216" cy="159" rx="9" ry="3.5" fill="#4f7a3a"/><ellipse cx="228" cy="158" rx="7" ry="3" fill="#5f8f46"/>
    <path d="M236 160q-3-16-12-20M236 160q2-18-1-26M236 160q8-12 12-14" stroke="#5da04a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <g id="isoDots" fill="#aab2c0" stroke="#5b6272" stroke-width=".6"></g>
    <rect x="164" y="124" width="82" height="52" fill="none" stroke="#9fd3c9" stroke-width="2"/>
    <path d="M170 128l12 0" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>
    <rect x="160" y="118" width="90" height="7" rx="2" fill="#2a2a33"/>
    <circle cx="176" cy="121.5" r="1" fill="#555"/><circle cx="184" cy="121.5" r="1" fill="#555"/><circle cx="192" cy="121.5" r="1" fill="#555"/>
    <rect x="208" y="110" width="30" height="8" rx="3" fill="#2a2a33"/><rect x="214" y="116" width="18" height="2" fill="#ffe9a8"/>
    <rect x="186" y="177" width="38" height="5" rx="1" fill="#1a1620"/><text x="205" y="181.5" font-size="4.5" fill="#6f8f5c" text-anchor="middle" font-family="sans-serif">SO BUG EVEN</text>
  </g>

  <!-- dresser along the other wall -->
  <rect x="290" y="190" width="262" height="48" fill="#6b5238"/><rect x="286" y="185" width="270" height="7" rx="2" fill="#8a6a46"/>
  <path d="M420 192v46" stroke="#4a3826" stroke-width="2"/>
  <circle cx="350" cy="214" r="3" fill="#caa57a"/><circle cx="488" cy="214" r="3" fill="#caa57a"/>

  <!-- Mars's tank -->
  <g id="marsTank">
    <circle id="marsLamp" cx="359" cy="130" r="40" fill="#e3b341" opacity="0"/>
    <rect x="300" y="124" width="118" height="62" fill="#1a2a1f" fill-opacity=".75"/>
    <rect x="301" y="172" width="116" height="14" fill="#d7bb86"/>
    <path d="M306 172q4-8 8 0M310 172q2-12 8 0" stroke="#7a9a5a" stroke-width="2" fill="none"/>
    <path d="M378 172q8-20 28 0z" fill="#6b6475"/>
    <rect x="320" y="176" width="14" height="6" rx="3" fill="#8fb7c4"/>
    <g transform="translate(346 150) scale(.65)"><g id="marsGecko">
      <path d="M12 24C-6 30-22 22-40 30" stroke="#e8c25a" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M30 30l-2 9M60 28l3 9" stroke="#c29a3a" stroke-width="6" stroke-linecap="round"/>
      <path d="M20 30l-6 9M52 29l5 9" stroke="#d9b24c" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="34" cy="22" rx="28" ry="12" fill="#efc858"/>
      <ellipse cx="34" cy="29" rx="24" ry="5" fill="#f8e6a8" opacity=".8"/>
      <path d="M58 14q16-4 24 6q-2 10-14 11q-12 0-14-8z" fill="#f2cf68"/>
      <g fill="#8a5a2a"><circle cx="22" cy="15" r="2.2"/><circle cx="32" cy="12" r="2.2"/><circle cx="44" cy="14" r="2.2"/><circle cx="28" cy="24" r="2.2"/><circle cx="40" cy="22" r="2.2"/><circle cx="-8" cy="28" r="2.2"/><circle cx="-22" cy="25" r="2.2"/><circle cx="-34" cy="29" r="2.2"/></g>
      <circle cx="72" cy="17" r="4.5" fill="#f7e08a" stroke="#8a5a2a" stroke-width=".8"/><ellipse cx="72" cy="17" rx="1" ry="3.6" fill="#1a1208"/><circle cx="73.2" cy="15.6" r=".9" fill="#fff"/>
      <path d="M76 25q4 1 7-2" stroke="#8a5a2a" fill="none" stroke-width="1.2"/>
    </g></g>
    <rect x="300" y="124" width="118" height="62" fill="none" stroke="#6f8f5c" stroke-width="3"/>
    <path d="M332 118a27 14 0 0 1 54 0z" fill="#3a3a44"/><rect x="354" y="112" width="10" height="6" fill="#555"/>
  </g>

  <!-- Fish tank (no fish) -->
  <g id="fishTank">
    <rect x="432" y="112" width="118" height="74" fill="#9fd3e8" fill-opacity=".08"/>
    <rect id="waterRect" x="435" y="183" width="112" height="0" fill="#2e6f9a" opacity=".55"/>
    <rect id="gravelRect" x="435" y="174" width="112" height="9" fill="#8a7f6a" hidden/>
    <g id="castle" hidden><rect x="450" y="154" width="30" height="21" fill="#c28bd4"/><rect x="450" y="148" width="6" height="8" fill="#c28bd4"/><rect x="462" y="148" width="6" height="8" fill="#c28bd4"/><rect x="474" y="148" width="6" height="8" fill="#c28bd4"/><rect x="460" y="162" width="10" height="13" fill="#1a1620"/></g>
    <g id="bubbles" hidden fill="none" stroke="#bfe3f5" stroke-width="1.5"><circle class="bub b1" cx="520" cy="170" r="3"/><circle class="bub b2" cx="526" cy="160" r="2"/><circle class="bub b3" cx="518" cy="148" r="4"/></g>
    <g id="fishSign" hidden><rect x="486" y="124" width="58" height="18" fill="#ece7db"/><text x="515" y="136.5" font-size="8" text-anchor="middle" fill="#0b0b0e" font-family="sans-serif">FISH WANTED</text></g>
    <g id="gerald" hidden opacity=".35"><path d="M470 150q14-12 30 0q-16 12-30 0zM500 150l10-7v14z" fill="none" stroke="#bfe3f5" stroke-width="1.5" stroke-dasharray="3 2"/></g>
    <rect x="432" y="112" width="118" height="74" fill="none" stroke="#9fb6c8" stroke-width="3"/>
    <rect x="430" y="106" width="122" height="7" rx="2" fill="#22222b"/><rect x="438" y="112" width="104" height="2" fill="#9fe7ff" opacity=".6"/>
  </g>
</svg>`;

function svgShow(e, on) { if (e._s !== on) { e._s = on; e.toggleAttribute("hidden", !on); } }

function buildRoom() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Lorelai's Tiny Room"));
  p.append(h("p", "muted", "Top bunk is for sleeping. The desk underneath is where the real work happens: two monitors, one terrarium, and an empire."));
  const scene = h("div", "room-scene");
  scene.innerHTML = ROOM_SVG;
  p.append(scene);
  ui.room = {
    water: scene.querySelector("#waterRect"), gravel: scene.querySelector("#gravelRect"),
    castle: scene.querySelector("#castle"), bubbles: scene.querySelector("#bubbles"),
    sign: scene.querySelector("#fishSign"), gerald: scene.querySelector("#gerald"),
    lamp: scene.querySelector("#marsLamp"), gecko: scene.querySelector("#marsGecko"),
    dots: [], sig: "",
  };
  const dotG = scene.querySelector("#isoDots");
  for (let i = 0; i < 14; i++) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    e.setAttribute("cx", 172 + (i % 7) * 10 + (i >= 7 ? 5 : 0)); e.setAttribute("cy", i < 7 ? 164 : 170);
    e.setAttribute("rx", 3.4); e.setAttribute("ry", 2.3); e.setAttribute("hidden", "");
    dotG.append(e); ui.room.dots.push(e);
  }

  // Desk gizmos (autoclicker)
  p.append(h("h3", null, "Desk Gizmos"));
  ui.autoInfo = h("p", "muted");
  p.append(ui.autoInfo);
  p.append(upgradeList(["room"], { showOwned: true }));

  // Mars
  const mars = h("div", "card");
  mars.append(h("h3", null, "🦎 Mars, Leopard Gecko"));
  ui.marsText = h("p", "muted");
  ui.marsStats = h("p", "muted");
  const mrow = h("div", "btn-row");
  ui.marsPet = h("button", "plain", "Pet Mars");
  ui.marsPet.addEventListener("click", () => { petMars(); SFX.click(); render(); });
  ui.marsFeed = h("button", "plain");
  ui.marsFeed.addEventListener("click", () => { if (feedMars()) SFX.buy(); else SFX.deny(); render(); });
  mrow.append(ui.marsPet, ui.marsFeed);
  mars.append(ui.marsText, ui.marsStats, mrow);
  p.append(mars);

  // Fish tank
  const tank = h("div", "card");
  tank.append(h("h3", null, "🐟 The Fish Tank (No Fish)"));
  ui.tankText = h("p", "muted");
  ui.tankBtn = h("button", "plain");
  ui.tankBtn.addEventListener("click", () => { if (buyTankStep()) SFX.buy(); else SFX.deny(); render(); });
  ui.tankDone = h("p", "muted");
  tank.append(ui.tankText, ui.tankBtn, ui.tankDone);
  p.append(tank);
  return p;
}
function updateRoom() {
  const r = ui.room;
  // The Empire fills up as it grows.
  const n = Math.min(14, Math.floor(Math.log10(game.lifeIso + 1) * 1.2));
  r.dots.forEach((d, i) => svgShow(d, i < n));
  // Fish tank stages.
  const t = game.tank;
  if (r.sig !== String(t)) {
    r.sig = String(t);
    const wh = t >= 1 ? 62 : 0;
    r.water.setAttribute("height", wh); r.water.setAttribute("y", 183 - wh);
    svgShow(r.gravel, t >= 2); svgShow(r.castle, t >= 3); svgShow(r.bubbles, t >= 4);
    svgShow(r.sign, t >= 5); svgShow(r.gerald, t >= 6);
  }
  // Mars.
  const fed = marsFed();
  r.lamp.setAttribute("opacity", fed ? 0.22 : 0);
  setCls(r.gecko, "fed", fed);
  setText(ui.marsText, fed
    ? `Mars is well fed and basking: ALL production x${MARS_FED_MULT} for ${fmtTime(game.mars.fedUntil - game.clock)}.`
    : "Mars is staring at you. She would like a snack. (Treats cost about a minute of income.)");
  setText(ui.marsStats, `Bond level ${marsBond()} → permanent ALL production x${(1 + MARS_BOND_PER * marsBond()).toFixed(2)} · ${game.mars.treats} treats · ${game.mars.pets} pets (every ${MARS_PETS_PER_BOND} pets = +1 bond)`);
  setText(ui.marsFeed, `Feed Mars (${fmt(marsFeedCost())} Isopods)`);
  setDisabled(ui.marsFeed, game.iso < marsFeedCost());
  // Tank.
  const st = TANK_STEPS[t];
  if (st) {
    setText(ui.tankText, t === 0 ? "A 20-gallon tank. It has never held a single fish. Let's improve it anyway." : TANK_STEPS[t - 1].joke);
    setText(ui.tankBtn, `${st.name} — ${fmt(st.cost)} Isopods (ALL production x${st.mult})`);
    setDisabled(ui.tankBtn, game.iso < st.cost);
    setShow(ui.tankBtn, true);
  } else {
    setText(ui.tankText, TANK_STEPS[TANK_STEPS.length - 1].joke);
    setShow(ui.tankBtn, false);
  }
  setText(ui.tankDone, `Tank upgrades: ${t}/${TANK_STEPS.length} · fish: 0 (Gerald doesn't count) · bonus x${tankMult().toFixed(2)}`);
  setText(ui.autoInfo, fx.autoClick > 0 ? `Auto-scooping ${fx.autoClick} times per second.` : "A tiny robot arm would be handy. Buy one below once you own an isopod log.");
}

// ---------- Header ----------
const CHIPS = [
  { id: "iso", label: "Isopods", show: () => true, val: () => fmt(game.iso), rate: () => `${fmt(isoPerSec(), true)}/s` },
  { id: "gum", label: "Gum", show: g => g.factories > 0 || g.gum > 0, val: () => fmt(game.gum), rate: () => `${fmt(gumPerSec(), true)}/s` },
  { id: "musk", label: "Cuddles", show: g => g.binturongs > 0, val: () => fmt(game.musk, true), rate: () => `${fmt(muskPerSec(), true)}/s` },
  { id: "words", label: "Words", show: () => ficOn(), val: () => fmt(game.fic.words), rate: () => `${fmt(wordsPerSec(), true)}/s` },
  { id: "bookmarks", label: "Bookmarks", show: g => ficOn() && (g.fic.bookmarks > 0 || g.fic.total > 0), val: () => fmt(game.fic.bookmarks), rate: () => "" },
  { id: "kudos", label: "Kudos", show: g => ficOn() && g.fic.total > 0, val: () => fmt(game.fic.kudos), rate: () => `${fmt(kudosPerSec(), true)}/s` },
  { id: "eye", label: "Eyeliner", show: g => g.eyeEarned > 0, val: () => fmt(game.eyeliner), rate: () => `x${eyeMult().toFixed(2)}` },
  { id: "kj", label: "Killjoys", show: g => g.kjEarned > 0, val: () => fmt(game.killjoys), rate: () => `x${kjMult().toFixed(2)}` },
  { id: "beskar", label: "Beskar", show: () => mandoActive(), val: () => fmt(game.mission.mando.beskar), rate: () => "" },
  { id: "traces", label: "Void Dust", show: () => voidActive(), val: () => fmt(game.mission.void.traces), rate: () => `${fmt(voidRate(), true)}/s` },
  { id: "ducats", label: "Ducats", show: () => voidActive(), val: () => fmt(game.mission.void.ducats), rate: () => "" },
];

function buildHeader() {
  const L = $("#letters");
  ui.letters = L;
  const bar = $("#currencies");
  CHIPS.forEach(c => {
    const el = h("div", "chip");
    const label = h("span", "chip-label", c.label), val = h("span", "chip-val"), rate = h("span", "chip-rate");
    el.append(label, val, rate);
    ui.chips[c.id] = { el, val, rate };
    bar.append(el);
  });
}
function updateHeader() {
  CHIPS.forEach(c => {
    const e = ui.chips[c.id];
    const vis = c.show(game);
    setShow(e.el, vis);
    if (vis) { setText(e.val, c.val()); setText(e.rate, c.rate()); }
  });
  const letters = revealedLetters();
  const sig = letters.map(l => l || "_").join("");
  if (sig !== ui.lettersSig) {
    const prev = ui.lettersSig;
    ui.lettersSig = sig;
    ui.letters.textContent = "";
    letters.forEach((l, i) => {
      const s = h("span", "letter" + (l ? " got" : ""), l || "_");
      if (l && prev && prev[i] === "_") s.classList.add("pop");
      ui.letters.append(s);
    });
  }
  TABS.forEach(t => {
    const vis = t.show(game);
    setShow(ui.tabBtns[t.id], vis);
    setCls(ui.tabBtns[t.id], "new", !!t.notify && vis && !game.tabSeen[t.id] && ui.tab !== t.id);
  });
  setCls(ui.tabBtns.parade, "alert", eyelinerGain() >= 1);
  setText($("#mute"), game.settings.muted ? "🔇" : "🔊");
}

// ---------- Mini-event bubble ----------
function updateEvent() {
  const cur = game.ev.cur;
  const key = cur ? cur.type + cur.until : null;
  if (key === ui.evKey) return;
  ui.evKey = key;
  if (ui.evEl) { ui.evEl.remove(); ui.evEl = null; }
  if (!cur) return;
  const def = EVENT_TYPES.find(t => t.id === cur.type);
  const b = h("button", "event", def.emoji);
  b.title = def.label;
  b.style.left = cur.x + "%"; b.style.top = cur.y + "%";
  b.setAttribute("aria-label", def.label);
  b.addEventListener("click", () => { catchEvent(); render(); });
  document.body.append(b);
  ui.evEl = b;
}

// ---------- Top-level ----------
function buildUI() {
  const nav = $("#tabs"), main = $("#panels");
  const builders = { farm: buildFarm, room: buildRoom, gacha: buildGacha, shop: buildShop, gum: buildGum, sanc: buildSanctuary, fic: buildFic, bookmarks: buildBookmarks, missions: buildMissions, parade: buildParade, log: buildLog, diag: buildDiag, settings: buildSettings };
  TABS.forEach(t => {
    const b = h("button", "tab", t.label);
    b.addEventListener("click", () => selectTab(t.id));
    ui.tabBtns[t.id] = b; nav.append(b);
    const panel = builders[t.id]();
    panel.hidden = true; ui.panels[t.id] = panel; main.append(panel);
  });
  buildHeader();
  buildAbilBar();
  $("#mute").addEventListener("click", () => { game.settings.muted = !game.settings.muted; applyVolume(); render(); });
  document.addEventListener("pointerdown", () => audioReady(), { once: true });
  selectTab("farm");
}

function render() {
  updateHeader();
  updateAutoToggles();
  updateAbilBar();
  updateBuyAlls();
  updateEvent();
  updateQtyBars();
  switch (ui.tab) {
    case "farm": updateFarm(); break;
    case "room": updateRoom(); break;
    case "gacha": updateGacha(); break;
    case "gum": updateGum(); break;
    case "sanc": updateSanctuary(); break;
    case "fic": updateFic(); break;
    case "bookmarks": updateBookmarks(); break;
    case "missions": updateMissions(); break;
    case "parade": updateParade(); break;
    case "log": updateLog(); break;
    case "diag": updateDiag(); break;
    case "settings": updateSettings(); break;
  }
  updateUpgradeBtns();
}

// ---------- Engine → UI hooks ----------
hooks.story = text => {
  game.log.push(text);
  if (game.log.length > 40) game.log.shift();
  showTicker(text, true);
};
hooks.toast = toast;
hooks.achievement = a => { toast(`🏆 ${a.name} — ${a.desc}`); };
hooks.milestone = m => { toast(`🔑 Milestone: ${m.name}. A letter of the key is revealed!`); };
hooks.final = () => { setTimeout(showFinal, 600); };
