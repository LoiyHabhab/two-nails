// Every sound is synthesised here; there are no recordings.
export class Audio {
  constructor(muted) { this.muted = muted; }
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try {
      const c = this.ctx = new C(), sr = c.sampleRate;
      this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.9;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; this.out.connect(comp).connect(c.destination);
      this.noise = c.createBuffer(1, sr * 2, sr); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = c.createBuffer(2, sr * 1.5, sr); // a furnished room
      for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < x.length; i++) { const t = i / sr; lp += ((Math.random() * 2 - 1) - lp) * (0.55 * Math.exp(-t * 3) + 0.05); x[i] = lp * Math.exp(-t * 5.2) * (t < 0.004 ? 0 : 1); } }
      this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.55; this.rev.connect(rg).connect(this.out);
      this.dry = c.createGain(); this.dry.connect(this.out); this.dry.connect(this.rev);
    } catch { this.ctx = null; }
  }
  mute(m) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.02); }
  #env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(f, d, v, { type = 'sine', to = f, a = 0.002, at = 0 } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); this.#env(g, t, a, v, d); o.connect(g).connect(this.dry); o.start(t); o.stop(t + a + d + 0.05);
  }
  hiss(f, q, d, v, { type = 'bandpass', to = f, a = 0.002, at = 0 } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, t + d); this.#env(g, t, a, v, d); s.connect(b).connect(g).connect(this.dry); s.start(t, Math.random()); s.stop(t + a + d + 0.05);
  }
  /** hemp creeping over brass */
  creak(v = 1) { const f = 260 + Math.random() * 420; for (let i = 0; i < 3 + Math.random() * 3; i++) this.hiss(f * (1 + i * 0.05), 14, 0.025, 0.16 * v, { at: i * (0.018 + Math.random() * 0.02) }); }
  wrap(i = 0) { this.hiss(1500, 2.5, 0.05, 0.22); this.tone(196 * 2 ** ([0, 3, 5, 7, 10, 12, 15, 17][i % 8] / 12), 0.35, 0.10, { type: 'triangle' }); this.creak(0.7); }
  unwrap() { this.hiss(900, 2.5, 0.06, 0.18); this.tone(150, 0.2, 0.07, { type: 'triangle' }); }
  hook() { for (const [f, v] of [[2350, 0.10], [3720, 0.07], [5580, 0.04]]) this.tone(f, 0.28, v); this.hiss(4200, 3, 0.03, 0.22); this.creak(1); }
  taut() { this.tone(92, 0.3, 0.30, { to: 62 }); this.creak(1.5); this.hiss(320, 5, 0.12, 0.22); }
  squeak() { for (let i = 0; i < 5; i++) { this.tone(720 + i * 130, 0.055, 0.045, { type: 'sawtooth', to: 900 + i * 150, at: i * 0.075 }); this.hiss(2300 + i * 200, 9, 0.05, 0.13, { at: i * 0.075 }); } }
  pop() { this.tone(330, 0.09, 0.22, { to: 120 }); this.hiss(1800, 1.5, 0.05, 0.3); }
  tinkle(v = 1) { [0, 0.09, 0.15, 0.19, 0.22].forEach((t, i) => { this.tone(3100 + i * 170, 0.16, 0.09 * v * 0.7 ** i, { at: t }); this.tone(5210 + i * 90, 0.1, 0.05 * v * 0.7 ** i, { at: t }); }); }
  whip() { this.hiss(700, 1.2, 0.28, 0.30, { to: 3600, a: 0.05 }); this.hiss(260, 0.8, 0.4, 0.28, { to: 900, a: 0.1 }); }
  thud(k) {
    k = Math.min(1, k); this.tone(120, 0.34, 0.95 * k, { to: 38 }); this.tone(74, 0.5, 0.5 * k, { to: 44 }); this.hiss(420, 0.7, 0.13, 0.9 * k, { type: 'lowpass' });
    for (const f of [212, 347, 518, 790]) this.tone(f * (0.96 + Math.random() * 0.08), 0.11, 0.17 * k, { type: 'triangle' });
  }
  knock(k) { k = Math.min(1, k); for (const f of [260, 430, 690]) this.tone(f * (0.9 + Math.random() * 0.2), 0.07, 0.20 * k, { type: 'triangle' }); this.hiss(900, 1.2, 0.04, 0.35 * k); this.tone(105, 0.12, 0.35 * k, { to: 60 }); }
  glass() {
    this.hiss(5200, 0.6, 0.10, 0.75, { type: 'highpass' }); this.hiss(3200, 1, 0.35, 0.28, { a: 0.004 });
    for (let i = 0; i < 26; i++) { const at = i < 7 ? Math.random() * 0.02 : 0.04 + Math.random() ** 1.7 * 0.75, f = 2100 + Math.random() * 6400; this.tone(f, 0.05 + Math.random() * 0.22, (i < 7 ? 0.10 : 0.055) * Math.random(), { at }); }
  }
  win() { [[294, 0], [440, 0.1], [587, 0.2], [740, 0.32]].forEach(([f, at]) => { this.tone(f, 1.3, 0.09, { type: 'triangle', at, a: 0.01 }); this.tone(f * 2.76, 0.5, 0.018, { at }); }); }
  no() { this.tone(233, 0.3, 0.12, { type: 'triangle' }); this.tone(196, 0.5, 0.12, { type: 'triangle', at: 0.16 }); }
}
