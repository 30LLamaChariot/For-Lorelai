"use strict";
// ============================================================
//  SO BUG EVEN — boot, main loop, saving.
// ============================================================

(function boot() {
  const hadSave = load();
  game.ev.cur = null;
  game.ev.next = game.clock + 30;
  buildUI();

  let welcome = null;
  if (hadSave) {
    welcome = applyOffline((Date.now() - game.savedAt) / 1000);
  } else {
    story("start");
  }
  render();
  showTitle(hadSave, () => { if (welcome) showWelcomeBack(welcome); });

  // Main loop. dt comes from the wall clock so throttled background tabs still catch up.
  let last = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = (now - last) / 1000;
    last = now;
    if (dt > 120) {
      // The computer slept or the tab was frozen: treat like being offline.
      const r = applyOffline(dt);
      render();
      showWelcomeBack(r);
      return;
    }
    if (dt > 0) advance(dt, false);
    showAutoClicks(dt);
    if (ui.writing && ui.tab === "fic") { ui.holdT += dt; writeHold(dt, ui.holdT); } else ui.holdT = 0;

    // Rotate the ticker with facts/jokes when no story line is showing.
    if (ui.tickerTimer > 0) ui.tickerTimer -= dt;
    else if (!ui.nextFact || now >= ui.nextFact) {
      showTicker(TICKER[Math.floor(Math.random() * TICKER.length)], false);
      ui.nextFact = now + 25000;
    }
    render();
  }, 50);

  setInterval(save, SAVE_MS);
  window.addEventListener("beforeunload", save);
  document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
})();
