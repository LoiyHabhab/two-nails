// Soft and sparse on purpose: cloth on wood while you play, one good crash, nothing musical.
// Everything is synthesised; there are no recordings.
export class Audio {
  constructor(muted) { this.muted = muted; }
  wake() {
    if (this.muted) return;
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { const c = new C(); this.build(c); this.ctx = c; } catch { this.ctx = null; }
  }
  build(c) {
    const sr = c.sampleRate; this.ctx = c;
    this.out = c.createGain(); this.out.gain.value = 0.55;
    const soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 5200; soft.Q.value = 0.3;     // nothing shrill gets out
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; this.out.connect(soft).connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, sr * 2, sr); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = c.createBuffer(2, sr * 0.9, sr);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; lp += (Math.random() * 2 - 1 - lp) * 0.25; x[i] = lp * Math.exp(-t * 8); } }
    const rev = c.createConvolver(); rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.35; rev.connect(rg).connect(this.out);
    this.dry = c.createGain(); this.dry.connect(this.out); this.dry.connect(rev);
  }
  mute(m) { this.muted = m; if (!m) this.wake(); if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.02); }
  #env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(f, d, v, { to = f, a = 0.004, at = 0 } = {}) {
    const c = this.ctx; if (!c || this.muted) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); this.#env(g, t, a, v, d); o.connect(g).connect(this.dry); o.start(t); o.stop(t + a + d + 0.05);
  }
  hiss(f, q, d, v, { type = 'bandpass', to = f, a = 0.004, at = 0 } = {}) {
    const c = this.ctx; if (!c || this.muted) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d); this.#env(g, t, a, v, d); s.connect(b).connect(g).connect(this.dry); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  wrap() { this.hiss(620, 0.8, 0.09, 0.10, { a: 0.02 }); this.tone(170, 0.05, 0.05); }
  unwrap() { this.hiss(480, 0.8, 0.09, 0.08, { a: 0.02 }); }
  hook() { this.tone(210, 0.05, 0.14, { to: 150 }); this.hiss(1500, 1, 0.025, 0.08); }
  taut() { this.tone(95, 0.16, 0.22, { to: 62 }); this.hiss(300, 0.8, 0.10, 0.10, { a: 0.02 }); }
  tick() { this.tone(230, 0.03, 0.05); }
  pop() { this.tone(180, 0.07, 0.20, { to: 90 }); this.hiss(700, 0.7, 0.04, 0.12); }
  tinkle(v = 1) { this.hiss(1900, 2, 0.03, 0.05 * v); }
  whip() { this.hiss(380, 0.6, 0.30, 0.10, { to: 900, a: 0.12 }); }
  thud(k) { k = Math.min(1, k); this.tone(98, 0.26, 0.75 * k, { to: 42 }); this.hiss(260, 0.6, 0.11, 0.45 * k, { type: 'lowpass' }); this.tone(196, 0.06, 0.12 * k, { to: 150 }); }
  knock(k) { k = Math.min(1, k); this.tone(150, 0.07, 0.22 * k, { to: 95 }); this.hiss(420, 0.8, 0.035, 0.12 * k); }
  glass() { this.hiss(2600, 0.5, 0.09, 0.16); for (let i = 0; i < 9; i++) this.hiss(2000 + Math.random() * 1800, 5, 0.03 + Math.random() * 0.04, 0.07 * Math.random() + 0.02, { at: 0.03 + Math.random() ** 1.6 * 0.45 }); }
  rewind() { this.hiss(320, 0.7, 0.5, 0.045, { to: 800, a: 0.2 }); }
  win() { this.tone(262, 0.5, 0.07, { a: 0.03 }); this.tone(392, 0.8, 0.06, { a: 0.03, at: 0.14 }); }
}
