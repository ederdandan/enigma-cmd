/* CMD-ZERO — sons curtos gerados na hora (Web Audio). Sem arquivos de áudio. */
(function (root) {
  "use strict";
  let ctx = null;
  let enabled = true;
  let lastKey = 0;

  function ac() {
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, delay) {
    if (!enabled) return;
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + (delay || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol || 0.04, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  root.CZAudio = {
    setEnabled(v) { enabled = !!v; },
    key() {
      const now = performance.now();
      if (now - lastKey < 45) return; // evita excesso de sons ao digitar rápido
      lastKey = now;
      tone(1800 + Math.random() * 400, 0.012, "square", 0.012);
    },
    run() { tone(660, 0.04, "square", 0.025); },
    ok() { [523, 659, 784, 1047].forEach((f, k) => tone(f, 0.12, "square", 0.035, k * 0.07)); },
    err() { tone(150, 0.18, "sawtooth", 0.04); tone(110, 0.2, "sawtooth", 0.035, 0.09); },
    coin() { tone(988, 0.06, "square", 0.03); tone(1319, 0.12, "square", 0.03, 0.06); },
    unlock() { [392, 523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, 0.1, "triangle", 0.05, k * 0.06)); }
  };
})(typeof window !== "undefined" ? window : globalThis);
