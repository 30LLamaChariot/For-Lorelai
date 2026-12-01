"use strict";
// ============================================================
//  ISOPOD EMPIRE — synthesized sound effects (Web Audio, no files).
// ============================================================

const audio = { ctx: null, master: null };

function audioReady() {
  if (!audio.ctx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.connect(audio.ctx.destination);
    } catch (e) { return false; }
  }
  if (audio.ctx.state === "suspended") audio.ctx.resume();
  audio.master.gain.value = game.settings.muted ? 0 : game.settings.vol;
  return true;
}
function applyVolume() {
  if (audio.master) audio.master.gain.value = game.settings.muted ? 0 : game.settings.vol;
}

// One enveloped oscillator note.
function tone(freq, dur, opts) {
  if (!audioReady() || game.settings.muted) return;
  const o = opts || {};
  const t0 = audio.ctx.currentTime + (o.delay || 0);
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
  const vol = o.vol == null ? 0.25 : o.vol;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(audio.master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noise(dur, vol, delay) {
  if (!audioReady() || game.settings.muted) return;
  const ctx = audio.ctx, t0 = ctx.currentTime + (delay || 0);
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = buf; g.gain.value = vol;
  src.connect(g); g.connect(audio.master); src.start(t0);
}
function arpeggio(freqs, step, dur, type, vol) {
  freqs.forEach((f, i) => tone(f, dur, { delay: i * step, type: type || "triangle", vol: vol == null ? 0.2 : vol }));
}

let lastClickSfx = 0;
const SFX = {
  click() {
    const now = performance.now();
    if (now - lastClickSfx < 40) return;
    lastClickSfx = now;
    tone(300 + Math.random() * 180, 0.09, { type: "triangle", vol: 0.22, slide: 160 });
  },
  buy() { arpeggio([523, 659], 0.05, 0.12, "triangle", 0.18); },
  deny() { tone(150, 0.14, { type: "square", vol: 0.1, slide: 100 }); },
  event() { arpeggio([784, 988, 1175], 0.07, 0.15, "sine", 0.16); },
  catch() { arpeggio([659, 880, 1319], 0.05, 0.14, "triangle", 0.22); },
  bounty() { tone(220, 0.12, { type: "square", vol: 0.1 }); tone(330, 0.2, { delay: 0.08, type: "square", vol: 0.1 }); },
  fail() { tone(220, 0.3, { type: "sawtooth", vol: 0.1, slide: 90 }); },
  relic() { arpeggio([1047, 1319], 0.06, 0.12, "sine", 0.12); },
  rare() { arpeggio([784, 988, 1175, 1568, 1976], 0.07, 0.25, "triangle", 0.2); },
  rush() { noise(0.25, 0.1); arpeggio([392, 523, 659, 784], 0.05, 0.14, "triangle", 0.18); },
  level() { arpeggio([523, 659, 784, 1047], 0.09, 0.22, "triangle", 0.22); },
  prestige() {
    noise(0.7, 0.14);
    [110, 164, 220, 329].forEach((f, i) => tone(f, 1.2, { delay: i * 0.12, type: "sawtooth", vol: 0.12, slide: f * 0.5 }));
    arpeggio([440, 554, 659, 880, 1109], 0.12, 0.5, "triangle", 0.18);
  },
  win() {
    [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.9, { delay: i * 0.14, type: "triangle", vol: 0.2 }));
    arpeggio([1047, 1319, 1568, 2093], 0.12, 1.2, "sine", 0.15);
  },
};

hooks.sfx = name => { if (SFX[name]) SFX[name](); };
