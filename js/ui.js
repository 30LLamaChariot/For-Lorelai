"use strict";
// ============================================================
//  ISOPOD EMPIRE — UI. Panels are built once; render() only updates them.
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
  gens: [], upBtns: [],
  letters: null, lettersSig: "",
  evEl: null, evKey: null,
  tickerTimer: 0,
};

// ---------- Tabs ----------
const TABS = [
  { id: "farm", label: "Isopod Farm", show: () => true },
  { id: "room", label: "Tiny Room", show: () => true },
  { id: "abil", label: "Abilities", show: g => g.lifeIso >= 200 },
  { id: "shop", label: "Upgrades", show: g => g.lifeIso >= 100 },
  { id: "gum", label: "Gum Factory", show: g => g.lifeIso >= 1000 || g.factories > 0 },
  { id: "sanc", label: "Binturong Sanctuary", show: g => g.lifeIso >= 1e5 || g.binturongs > 0 },
  { id: "fic", label: "Fanfic Archive", show: g => g.lifeIso >= FIC_UNLOCK || g.fic.total > 0 },
  { id: "missions", label: "Missions", show: g => g.stats.totalParades >= 1 },
  { id: "parade", label: "Black Parade", show: g => g.stats.totalParades >= 1 || g.runIso >= EYE_DIV / 20 },
  { id: "log", label: "Log", show: () => true },
  { id: "settings", label: "Settings", show: () => true },
];

function selectTab(id) {
  ui.tab = id;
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
    const vis = i === 0 || game.gens[i] > 0 || game.runIso >= g.cost * 0.3;
    setShow(r.row, vis);
    if (!vis) return;
    const afford = geoMax(g.cost, COST_GROWTH, game.gens[i], game.iso);
    const n = Math.max(1, buyCount(ui.qty, afford));
    setText(r.title, `${g.name}  ×${fmt(game.gens[i])}`);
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
  p.append(upgradeList(["gum"]));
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
  p.append(h("p", "muted", "Binturongs smell like buttered popcorn. Their musk makes every isopod feel brave. Spending Musk lowers the bonus, so spend wisely."));
  p.append(buildQtyBar());
  ui.bintRow = makeBuyRow("Binturong", "Neither a bear nor a cat. Costs Gum. Produces Popcorn Musk.");
  ui.bintRow.btn.addEventListener("click", () => { if (buyBinturong(ui.qty)) SFX.buy(); else SFX.deny(); render(); });
  p.append(ui.bintRow.row);
  ui.muskInfo = h("div", "card");
  p.append(ui.muskInfo);
  p.append(h("h3", null, "Sanctuary Upgrades"));
  p.append(upgradeList(["musk"]));
  return p;
}
function updateSanctuary() {
  const r = ui.bintRow;
  const n = Math.max(1, buyCount(ui.qty, geoMax(BINTURONG.c0, BINTURONG.r, game.binturongs, game.gum)));
  setText(r.title, `Binturong  ×${fmt(game.binturongs)}`);
  setText(r.stats, `makes ${fmt(muskPerSec(), true)} Musk/s total`);
  setText(r.label, qtyLabel(n, ui.qty));
  setText(r.cost, fmt(geoCost(BINTURONG.c0, BINTURONG.r, game.binturongs, n)) + " Gum");
  setDisabled(r.btn, game.gum < binturongCost());
  setText(ui.muskInfo, `Popcorn Musk: ${fmt(game.musk, true)} → all production x${muskMult().toFixed(2)}`);
}

// ---------- Fanfic Archive ----------
function buildFic() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Fanfic Archive"));
  p.append(h("p", "muted", "Write fics, collect Kudos for upgrades, and spend rare Bookmarks to read your way through time. Binturongs inspire you, and a Sugar Rush doubles your word count. Every fandom you write for makes a different part of the game stronger."));
  ui.ficInfo = h("div", "card");
  p.append(ui.ficInfo);
  ui.writeBtn = h("button", "big-btn", "✍ Write a paragraph");
  ui.writeBtn.addEventListener("click", ev => {
    const v = writeParagraph();
    SFX.click();
    const r = ui.writeBtn.getBoundingClientRect();
    floatText(ev.clientX || r.left + r.width / 2, ev.clientY || r.top, "+" + fmt(v, true) + " words");
    render();
  });
  p.append(ui.writeBtn);

  p.append(h("h3", null, "Publish a fic"));
  const list = h("div", "bounty-list");
  ui.ficBtns = FANDOMS.map(f => {
    const b = h("button", "bounty");
    b.addEventListener("click", () => { if (publishFic(f.id)) SFX.buy(); else SFX.deny(); render(); });
    list.append(b);
    return b;
  });
  p.append(list);
  p.append(h("h3", null, "Your Library"));
  ui.ficLibrary = h("div", "log-list");
  ui.ficSig = -1;
  p.append(ui.ficLibrary);

  p.append(h("h3", null, "Reading Nook"));
  p.append(h("p", "muted", "Curl up with a fic and lose track of time. Reading costs Bookmarks, which are RARE: a 'New Chapter Alert' bubble pops up every 8-15 minutes of active play and only lasts a few seconds. Time away or skipped never earns them. Better reading upgrades make each skip more efficient."));
  ui.readBtns_wrap = h("div", "bounty-list");
  ui.readBtns = FIC_READ.map((o, i) => {
    const b = h("button", "bounty");
    b.addEventListener("click", () => {
      const r = readFic(i);
      if (!r) { SFX.deny(); return; }
      render();
      showWelcomeBack(r, "Reading session complete", `You read for ${fmtTime(o.hours * 3600)}. About ${fmtTime(r.counted)} passed in the game.`, "Back to the farm");
    });
    
    ui.readBtns_wrap.append(b);
    return b;
  });
  p.append(ui.readBtns_wrap);

  p.append(h("h3", null, "Archive Upgrades"));
  p.append(upgradeList(["fic"]));
  return p;
}
function updateFic() {
  const f = game.fic, cost = ficCost();
  setText(ui.ficInfo, `Words: ${fmt(f.words)} (+${fmt(wordsPerSec(), true)}/s) · Kudos: ${fmt(f.kudos, true)} (+${fmt(kudosPerSec(), true)}/s) · Bookmarks: ${f.bookmarks} · Fics published: ${f.total}`);
  setText(ui.writeBtn, `✍ Write a paragraph (+${fmt(writeValue(), true)} words)`);
  FANDOMS.forEach((fd, i) => {
    const b = ui.ficBtns[i];
    setText(b, `${fd.emoji} ${fd.name} — ${f.fics[fd.id]} published · ${fd.desc} (now x${ficBonus(fd.id).toFixed(2)}) · ${fmt(cost)} Words`);
    setDisabled(b, f.words < cost);
  });
  if (ui.ficSig !== f.total) {
    ui.ficSig = f.total;
    ui.ficLibrary.textContent = "";
    if (!f.order.length) ui.ficLibrary.append(h("p", "muted", "Nothing published yet. Blank page energy."));
    f.order.slice().reverse().forEach(o => {
      const fd = FANDOMS.find(x => x.id === o.id);
      const t = fd.titles[(o.n - 1) % fd.titles.length] + (o.n > fd.titles.length ? ` (Part ${Math.floor((o.n - 1) / fd.titles.length) + 1})` : "");
      ui.ficLibrary.append(h("p", null, `${fd.emoji} "${t}"`));
    });
  }
  FIC_READ.forEach((o, i) => {
    const b = ui.readBtns[i];
    setText(b, `Read for ${fmtTime(o.hours * 3600)} — skips about ${fmtTime(o.hours * 3600 * fx.readEff)} of game time (${Math.round(fx.readEff * 100)}% efficient) · ${o.cost} Bookmark${o.cost > 1 ? "s" : ""}`);
    setDisabled(b, f.bookmarks < o.cost);
  });
}

// ---------- Shop ----------
function buildShop() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Upgrades"));
  p.append(h("p", "muted", "Each one is a little bit stupid, and a lot useful. These reset on every Black Parade."));
  p.append(upgradeList(["shop"]));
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
   ["void", "The Void Run", "Crack relics for Ducats and collect all " + VOID_PARTS + " Prime parts. Pure RNG, pure farming.", "Master it by collecting every Prime part."]]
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
  m.append(upgradeList(["mando"]));
  p.append(m);

  // void
  const v = ui.void = h("div", "mission");
  v.append(h("h3", null, "The Void Run"));
  ui.voidInfo = h("p", "muted");
  v.append(ui.voidInfo);
  ui.crackBtn = h("button", "big-btn", "Crack a relic");
  ui.crackBtn.addEventListener("click", () => { if (!crackRelic()) SFX.deny(); render(); });
  v.append(ui.crackBtn);
  ui.voidLast = h("p", "muted");
  v.append(ui.voidLast);
  ui.partsGrid = h("div", "parts");
  ui.partEls = PARTS.slice(0, VOID_PARTS).map(n => { const d = h("div", "part", n); ui.partsGrid.append(d); return d; });
  v.append(ui.partsGrid);
  v.append(h("h4", null, "Void Vendor"));
  v.append(upgradeList(["void"]));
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
      setText(btn, `${b.name} — ${b.dur}s · ${Math.round(bountyChance(b) * 100)}% success · ${fmt(bountyReward(b), true)} Beskar`);
      setDisabled(btn, m.jobs.length >= bountySlots());
    });
    ui.jobRows.forEach((row, i) => {
      const job = m.jobs[i];
      setShow(row, !!job);
      if (job) {
        const b = BOUNTIES.find(x => x.id === job.bid);
        setText(row._l, b.name);
        row._f.style.width = Math.min(100, (1 - job.left / b.dur) * 100) + "%";
      }
    });
  }
  if (voidActive()) {
    const v = game.mission.void;
    setText(ui.voidInfo, `Void Traces: ${fmt(v.traces, true)} (+${fmt(voidRate(), true)}/s) · Ducats: ${fmt(v.ducats)} · Relics cracked: ${fmt(v.cracked)} · Prime parts: ${partsHeld()}/${VOID_PARTS}${game.mastered.void ? " · MASTERED ✓" : ""}`);
    setText(ui.crackBtn, `Crack a ${fx.vRadiant ? "Radiant " : ""}relic (${relicCost()} Traces)`);
    setDisabled(ui.crackBtn, v.traces < relicCost());
    const l = v.last;
    setText(ui.voidLast, !l ? "Nothing cracked yet." : l.tier === 2
      ? (l.dupe ? `Duplicate Prime part! Sold for ${fmt(l.ducats)} Ducats.` : `PRIME PART: ${PARTS[l.part]}! Production x1.3.`)
      : `${l.tier === 0 ? "Common" : "Uncommon"} drop: +${fmt(l.ducats)} Ducats.`);
    ui.partEls.forEach((el, i) => setCls(el, "have", v.parts[i]));
  }
}

// ---------- Black Parade & Danger Days ----------
function buildParade() {
  const p = h("section", "panel");
  p.append(h("h2", null, "The Black Parade"));
  ui.paradeInfo = h("div", "card");
  ui.paradeBtn = h("button", "big-btn", "Welcome to the Black Parade");
  ui.paradeBtn.addEventListener("click", () => {
    if (!confirm("Start a Black Parade?\n\nYour Isopods, generators, gum, binturongs and upgrades reset. Eyeliner, its tree, and mission mastery stay.")) return;
    if (blackParade()) selectTab("missions");
    render();
  });
  ui.paradeInfo.append(ui.paradeBtn);
  ui.paradeText = h("p");
  ui.paradeInfo.prepend(ui.paradeText);
  p.append(ui.paradeInfo);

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
  p.append(h("h2", null, "Achievements"));
  ui.achGrid = h("div", "ach-grid");
  ui.achEls = ACHIEVEMENTS.map(a => { const d = h("div", "ach"); d.append(h("b", null, a.name), h("span", null, a.desc)); ui.achGrid.append(d); return d; });
  p.append(ui.achGrid);
  p.append(h("h2", null, "Story so far"));
  ui.logList = h("div", "log-list");
  p.append(ui.logList);
  ui.logCount = -1;
  return p;
}
function updateLog() {
  TEASER_MILESTONES.forEach((m, i) => setCls(ui.msRows[i], "done", game.ms[m.id]));
  ACHIEVEMENTS.forEach((a, i) => setCls(ui.achEls[i], "done", game.ach[a.id]));
  if (ui.logCount !== game.log.length) {
    ui.logCount = game.log.length;
    ui.logList.textContent = "";
    game.log.slice().reverse().forEach(t => ui.logList.append(h("p", null, t)));
  }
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
  if (r.musk > 0) items.push(`+${fmt(r.musk, true)} Musk`);
  if (r.beskar > 0) items.push(`+${fmt(r.beskar)} Beskar`);
  if (r.ducats > 0) items.push(`+${fmt(r.ducats)} Ducats`);
  if (r.words > 0) items.push(`+${fmt(r.words)} Words`);
  if (r.kudos > 0) items.push(`+${fmt(r.kudos, true)} Kudos`);
  if (r.relics > 0) items.push(`${fmt(r.relics)} relics cracked`);
  if (items.length) lines.push(items.join(" · "));
  showModal(title || "Welcome back!", lines, buttonText || "Thanks, isopods");
}

function showFinal() {
  const w = keyWord();
  const word = h("div", "final-word", w.split("").join(" "));
  showModal("🎉 You did it, Lorelai 🎉", [FINAL_MESSAGE, word, h("p", "muted", "(This is your key. Keep it safe.)")], "Keep playing", "final");
}

// ---------- Abilities ----------
function buildAbil() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Abilities"));
  p.append(h("p", "muted", "Big buttons with cooldowns. Use them whenever they're ready; the timers keep running while you're away."));
  ui.abil = {};
  const grid = h("div", "abil-grid");
  ABILITIES.forEach(a => {
    const b = h("button", "abil");
    const name = h("span", "up-name", `${a.emoji} ${a.name}`);
    const desc = h("span", "up-desc", a.desc);
    const state = h("span", "up-cost");
    b.append(name, desc, state);
    b.addEventListener("click", () => { if (useAbility(a.id)) SFX.buy(); else SFX.deny(); render(); });
    ui.abil[a.id] = { b, state, a };
    grid.append(b);
  });
  p.append(grid);
  return p;
}
function updateAbil() {
  for (const id in ui.abil) {
    const { b, state, a } = ui.abil[id];
    const ok = a.test(game);
    setShow(b, ok);
    if (!ok) continue;
    const left = abilityLeft(id);
    setText(state, left > 0 ? `Cooling down: ${fmtTime(left)}` : "Ready!");
    setDisabled(b, left > 0);
    setCls(b, "ready", left <= 0);
  }
}

// ---------- Tiny Room ----------
const ROOM_SVG = `
<svg viewBox="0 0 480 270" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lorelai's tiny room">
  <rect width="480" height="270" fill="#1a1620"/>
  <rect y="205" width="480" height="65" fill="#2a2230"/>
  <rect x="190" y="22" width="90" height="70" rx="4" fill="#0e1a2e" stroke="#4b4358" stroke-width="4"/>
  <path d="M235 22v70M190 57h90" stroke="#4b4358" stroke-width="3"/>
  <circle cx="258" cy="40" r="9" fill="#e9e4d0"/>
  <rect x="12" y="150" width="130" height="58" rx="6" fill="#3a2a3f"/>
  <rect x="12" y="150" width="130" height="22" rx="6" fill="#c4122f"/>
  <rect x="18" y="140" width="40" height="18" rx="8" fill="#ece7db"/>
  <rect x="300" y="28" width="60" height="40" fill="#0b0b0e" stroke="#c4122f" stroke-width="2"/>
  <text x="330" y="52" fill="#ece7db" font-size="9" text-anchor="middle" font-family="serif">THE BLACK</text>
  <text x="330" y="62" fill="#c4122f" font-size="9" text-anchor="middle" font-family="serif">PARADE</text>
  <rect x="150" y="178" width="320" height="30" fill="#33293a"/>
  <rect x="150" y="174" width="320" height="6" fill="#4b4358"/>

  <!-- Mars's tank -->
  <g id="marsTank">
    <rect x="160" y="104" width="140" height="70" fill="#162018" stroke="#6f8f5c" stroke-width="3"/>
    <circle id="marsLamp" cx="190" cy="112" r="26" fill="#e3b341" opacity="0"/>
    <rect x="160" y="160" width="140" height="14" fill="#7a6a4a"/>
    <path d="M250 160q10-18 24 0z" fill="#5a5560"/>
    <g id="marsGecko">
      <path d="M208 150q-18 4-26-8" stroke="#d9b24c" stroke-width="6" fill="none" stroke-linecap="round"/>
      <ellipse cx="222" cy="150" rx="22" ry="9" fill="#e3b341"/>
      <circle cx="214" cy="147" r="2" fill="#7a4a1a"/><circle cx="224" cy="146" r="2" fill="#7a4a1a"/><circle cx="232" cy="148" r="2" fill="#7a4a1a"/>
      <ellipse cx="246" cy="148" rx="10" ry="7" fill="#efc24f"/>
      <circle cx="250" cy="145" r="2" fill="#0b0d12"/>
    </g>
  </g>

  <!-- Fish tank (no fish) -->
  <g id="fishTank">
    <rect id="waterRect" x="318" y="170" width="140" height="0" fill="#2e6f9a" opacity="0.55"/>
    <rect id="gravelRect" x="318" y="164" width="140" height="10" fill="#8a7f6a" hidden/>
    <g id="castle" hidden><rect x="340" y="140" width="28" height="24" fill="#c28bd4"/><rect x="340" y="134" width="6" height="8" fill="#c28bd4"/><rect x="351" y="134" width="6" height="8" fill="#c28bd4"/><rect x="362" y="134" width="6" height="8" fill="#c28bd4"/><rect x="349" y="150" width="10" height="14" fill="#1a1620"/></g>
    <g id="bubbles" hidden fill="none" stroke="#bfe3f5" stroke-width="1.5"><circle class="bub b1" cx="420" cy="160" r="3"/><circle class="bub b2" cx="426" cy="150" r="2"/><circle class="bub b3" cx="418" cy="138" r="4"/></g>
    <g id="fishSign" hidden><rect x="380" y="108" width="62" height="20" fill="#ece7db"/><text x="411" y="122" font-size="9" text-anchor="middle" fill="#0b0b0e" font-family="sans-serif">FISH WANTED</text></g>
    <g id="gerald" hidden opacity="0.35"><path d="M378 122q14-12 30 0q-16 12-30 0zM408 122l10-7v14z" fill="none" stroke="#bfe3f5" stroke-width="1.5" stroke-dasharray="3 2"/></g>
    <rect x="318" y="100" width="140" height="74" fill="none" stroke="#9fb6c8" stroke-width="3"/>
  </g>

  <!-- Isopod Empire bin -->
  <g id="isoBin">
    <rect x="30" y="212" width="110" height="44" rx="5" fill="#241e2a" stroke="#6f8f5c" stroke-width="3"/>
    <rect x="30" y="238" width="110" height="18" fill="#3e2f22"/>
    <g id="isoDots" fill="#9aa3b2"></g>
    <text x="85" y="206" fill="#6f8f5c" font-size="10" text-anchor="middle" font-family="sans-serif">THE EMPIRE</text>
  </g>
</svg>`;

function svgShow(e, on) { if (e._s !== on) { e._s = on; e.toggleAttribute("hidden", !on); } }

function buildRoom() {
  const p = h("section", "panel");
  p.append(h("h2", null, "Lorelai's Tiny Room"));
  p.append(h("p", "muted", "Every empire starts somewhere. This one started in a very small room, with a very large number of isopods."));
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
    e.setAttribute("cx", 42 + (i % 7) * 15); e.setAttribute("cy", i < 7 ? 228 : 246);
    e.setAttribute("rx", 5); e.setAttribute("ry", 3.5); e.setAttribute("hidden", "");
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
  // Isopod bin fills up as the empire grows.
  const n = Math.min(14, Math.floor(Math.log10(game.lifeIso + 1) * 1.2));
  r.dots.forEach((d, i) => svgShow(d, i < n));
  // Fish tank stages.
  const t = game.tank;
  if (r.sig !== String(t)) {
    r.sig = String(t);
    const wh = t >= 1 ? 62 : 0;
    r.water.setAttribute("height", wh); r.water.setAttribute("y", 172 - wh);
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
  { id: "musk", label: "Musk", show: g => g.binturongs > 0, val: () => fmt(game.musk, true), rate: () => `${fmt(muskPerSec(), true)}/s` },
  { id: "words", label: "Words", show: () => ficOn(), val: () => fmt(game.fic.words), rate: () => `${fmt(wordsPerSec(), true)}/s` },
  { id: "bookmarks", label: "Bookmarks", show: g => ficOn() && (g.fic.bookmarks > 0 || g.fic.total > 0), val: () => fmt(game.fic.bookmarks), rate: () => "" },
  { id: "kudos", label: "Kudos", show: g => ficOn() && g.fic.total > 0, val: () => fmt(game.fic.kudos), rate: () => `${fmt(kudosPerSec(), true)}/s` },
  { id: "eye", label: "Eyeliner", show: g => g.eyeEarned > 0, val: () => fmt(game.eyeliner), rate: () => `x${eyeMult().toFixed(2)}` },
  { id: "kj", label: "Killjoys", show: g => g.kjEarned > 0, val: () => fmt(game.killjoys), rate: () => `x${kjMult().toFixed(2)}` },
  { id: "beskar", label: "Beskar", show: () => mandoActive(), val: () => fmt(game.mission.mando.beskar), rate: () => "" },
  { id: "traces", label: "Void Traces", show: () => voidActive(), val: () => fmt(game.mission.void.traces), rate: () => `${fmt(voidRate(), true)}/s` },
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
  const builders = { farm: buildFarm, room: buildRoom, abil: buildAbil, shop: buildShop, gum: buildGum, sanc: buildSanctuary, fic: buildFic, missions: buildMissions, parade: buildParade, log: buildLog, settings: buildSettings };
  TABS.forEach(t => {
    const b = h("button", "tab", t.label);
    b.addEventListener("click", () => selectTab(t.id));
    ui.tabBtns[t.id] = b; nav.append(b);
    const panel = builders[t.id]();
    panel.hidden = true; ui.panels[t.id] = panel; main.append(panel);
  });
  buildHeader();
  $("#mute").addEventListener("click", () => { game.settings.muted = !game.settings.muted; applyVolume(); render(); });
  document.addEventListener("pointerdown", () => audioReady(), { once: true });
  selectTab("farm");
}

function render() {
  updateHeader();
  updateEvent();
  updateQtyBars();
  switch (ui.tab) {
    case "farm": updateFarm(); break;
    case "room": updateRoom(); break;
    case "abil": updateAbil(); break;
    case "gum": updateGum(); break;
    case "sanc": updateSanctuary(); break;
    case "fic": updateFic(); break;
    case "missions": updateMissions(); break;
    case "parade": updateParade(); break;
    case "log": updateLog(); break;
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
