import * as THREE from 'three';
import { reduce, pull, survivors, falls, crossings, wordOfPath, inverse, nailOf } from '../core/word.js';
import { taut } from '../core/taut.js';
import { cord, WRAP } from '../scene/ropepath.js';
import { FRAME, FLOOR_Y } from '../scene/stage.js';
import { Hanging, Falling, Loose, layer, afterPull, pullAgain, resample, G } from './sim.js';
import { NAMES, nextStep } from './levels.js';

const EYE_L = { x: -FRAME.eyeX, y: FRAME.eyeY }, EYE_R = { x: FRAME.eyeX, y: FRAME.eyeY };
const HOME = { x: -1.1, y: 4.05 }, SNAP = 1.0, M = 460;
const BOX = { wind: { x0: -3.75, x1: 3.75, y0: -0.6, y1: 7.6 }, hang: { x0: -4, x1: 4, y0: -3.4, y1: 7.5 }, pull: { x0: -4.6, x1: 4.6, y0: -8.4, y1: 7.3 }, fall: { x0: -4.2, x1: 4.2, y0: FLOOR_Y - 1.2, y1: -2.4 } };
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export class Game {
  constructor(stage, audio, ui, { calm }) {
    Object.assign(this, { stage, audio, ui, calm });
    this.waits = []; this.tick = 0; this.speed = 1; this.slow = false; this.fails = 0; this.pluck = 0; this.bob = 0; this.recording = null;
  }

  // ---------- set-up ----------
  start(level) {
    this.stage.unzoom();
    this.run = null; this.waits.length = 0; this.auto = this.held = this.rewind = this.pulling = this.pieces = this.loose = this.fallBody = this.sim = this.recording = this.recorded = this.bits = null; this.speed = 1; this.easing = false; this.gone = ''; this.used = 0; this.hurry = false;
    this.level = level; this.fails = 0; this.peeked = null;
    this.stage.setNails(level.nails); this.nails = level.nails; this.#fresh(); this.look = this.held2 = null;
    this.stage.shade(!level.lesson && !level.demo); this.trace = null; this.stage.bead.visible = false;
    if (level.safe) return this.#safe();
    this.resetPicture(); this.enter('wind', true);
    this.ui.askPull(null); this.ui.level(level); this.ui.word(this.word, level.par);
  }
  /** The string as this level hands it over: loose, or already part wound. */
  #fresh() {
    const w = (this.word = this.level.start ?? ''); this.end = { ...HOME };
    if (w) { const c = w.at(-1), n = this.nails.find((q) => q.id === nailOf(c)); this.end = { x: n.x + (c === n.id ? 0.95 : -0.95), y: Math.min(...this.nails.map((q) => q.y)) - 1.0 }; }
    this.shown = { ...this.end }; this.used = 0;
  }
  enter(mode, snap = false) {
    this.mode = mode;
    const box = { ...(BOX[mode] ?? BOX.fall) }; if (mode === 'wind' && (this.stage.h < 480 || this.ui.reading)) box.y0 = 1.6; if (this.nails.length > 2 && mode !== 'fall') { box.y1 = 8.5; if (mode === 'wind') { box.x0 = -3.95; box.x1 = 3.95; } }
    this.stage.frame(box, this.ui.pads(mode), snap);
    this.stage.halo.visible = this.stage.ringGlow.visible = mode === 'wind';
    this.ui.mode(mode);
  }
  refit(snap = true) { this.enter(this.mode, snap); if (this.level?.safe && this.sim && !this.fallBody) this.#safeFrame(snap); }
  resetPicture() {
    const p = this.stage.picture; p.position.set(0, 0, 0.02); p.quaternion.identity(); p.userData.crack.value = 0; this.stage.shards.visible = false;
    for (const n of this.stage.nails.values()) { n.mesh.visible = true; n.mesh.position.set(n.x, n.y, 0); n.mesh.rotation.set(0, 0, 0); n.mesh.scale.setScalar(1); this.stage.nailUniform.value[n.slot].z = 1; }
  }

  // ---------- time ----------
  wait(s) { return new Promise((r) => this.waits.push({ t: s, r })); }
  update(real) {
    const st = this.stage, dt = Math.min(real, 1 / 20);
    const times = this.mode === 'wind' || this.mode === 'won' || this.rewind ? 1 : this.hurry ? 4 : this.brisk ? 2 : 1, sdt = dt * this.speed; st.time += dt; this.tick += dt;
    for (const w of [...this.waits]) { w.t -= sdt * times; if (w.t <= 0) { this.waits.splice(this.waits.indexOf(w), 1); w.r(); } }
    if (this.mode === 'wind') this.#winding(dt);
    else if (this.rewind) this.#rewinding(dt);
    else for (let i = 0; i < times && !this.rewind && this.mode !== 'wind'; i++) this.#moving(dt * this.speed);
    const peg = this.mode === 'wind' && !this.fallBody ? 0 : -1.4; st.pegsIn = peg < 0; st.pegs.position.z += Math.max(-dt * 7, Math.min(dt * 7, peg - st.pegs.position.z));
    st.updateCamera(dt, this.calm);
  }

  /** Where the end should go next, as a path on the wall, for the pointing hand. */
  guidePath() {
    const raw = this.#guideRaw(); if (!raw) return null;
    // even points, then relax them into one flowing curve; never so far that it would mean another winding
    const want = reduce(wordOfPath(raw, this.nails)), acc = [0]; for (let i = 1; i < raw.length; i++) acc.push(acc[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
    const total = acc.at(-1), n = Math.max(8, Math.round(total / 0.12)), pts = [];
    for (let i = 0, k = 0; i <= n; i++) { const d = (i / n) * total; while (k < raw.length - 2 && acc[k + 1] < d) k++; const t = (d - acc[k]) / Math.max(1e-6, acc[k + 1] - acc[k]); pts.push({ x: raw[k].x + (raw[k + 1].x - raw[k].x) * t, y: raw[k].y + (raw[k + 1].y - raw[k].y) * t }); }
    let best = pts;
    for (let pass = 0, cur = pts; pass < 60; pass++) {
      cur = cur.map((q, i) => (i && i < n ? { x: (cur[i - 1].x + 2 * q.x + cur[i + 1].x) / 4, y: (cur[i - 1].y + 2 * q.y + cur[i + 1].y) / 4 } : q));
      if (pass % 5 === 4) { if (reduce(wordOfPath(cur, this.nails)) !== want || cur.some((q) => this.nails.some((m) => Math.hypot(q.x - m.x, q.y - m.y) < 0.62 && q !== cur[0]))) break; best = cur; }
    }
    return best;
  }
  #guideRaw() {
    if (this.mode !== 'wind' || this.auto) return null; const step = nextStep(this.word, this.level), lane = Math.min(...this.nails.map((q) => q.y)) - 1.2;
    if (step.hook) return [{ ...this.end }, { x: EYE_R.x, y: Math.min(this.end.y, lane) }, { x: EYE_R.x, y: EYE_R.y + 0.05 }];
    let pts = this.#around(step.letter); const n = this.nails.find((q) => q.id === step.nail);
    if (this.end.y > n.y - 0.6 && Math.hypot(this.end.x - n.x, this.end.y - n.y) < 1.9) { const arc = pts.slice(-12); let k = 0, d = 1e9; arc.forEach((q, i) => { const e = Math.hypot(q.x - this.end.x, q.y - this.end.y); if (e < d) { d = e; k = i; } }); pts = [{ ...this.end }, ...arc.slice(k + 1)]; }
    if (this.nails.length === 1) { if (pts.length > 4) pts.splice(-3); pts.push({ x: EYE_R.x - 0.1, y: EYE_R.y + 0.5 }, { x: EYE_R.x, y: EYE_R.y + 0.05 }); } return pts;
  }
  #around(letter) {
    const n = this.nails.find((q) => q.id === nailOf(letter)), s = letter === n.id ? 1 : -1, lane = Math.min(...this.nails.map((q) => q.y)) - 1.2, r = 0.95, pts = [{ ...this.end }];
    const inLane = this.nails.every((q) => this.end.y < q.y - 0.7) || !this.nails.some((q) => Math.abs(this.end.x - q.x) < 0.63);
    if (!inLane) { const q = this.nails.reduce((a, b) => (Math.abs(b.x - this.end.x) < Math.abs(a.x - this.end.x) ? b : a)); pts.push({ x: q.x + (this.end.x < q.x ? -0.85 : 0.85), y: this.end.y }); }
    pts.push({ x: pts.at(-1).x, y: lane }, { x: n.x - s * r, y: lane });
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 - i / 10); pts.push({ x: n.x + s * Math.cos(a) * r, y: n.y + Math.sin(a) * r }); }
    pts.push({ x: n.x + s * r, y: lane + 0.25 }); return pts;
  }

  // ---------- winding ----------
  grab(px, py, quiet = false) {
    if (this.mode !== 'wind' || this.auto) return false;
    const w = this.stage.toWorld(px, py); this.held = { dx: this.end.x - w.x, dy: this.end.y - w.y, sx: px, sy: py, quiet }; if (!quiet) { this.#unpeek(); this.ui.grabbed(); } return true;
  }
  drag(px, py) { if (!this.held) return; if (Math.hypot(px - this.held.sx, py - this.held.sy) > 7) { this.#unpeek(); if (this.held.quiet) { this.held.quiet = false; this.ui.grabbed(); } } const w = this.stage.toWorld(px, py); this.moveTo({ x: w.x + this.held.dx, y: w.y + this.held.dy }); }
  drop() { if (!this.held) return; this.held = null; if (this.nearRing()) this.hang(); }
  nearRing() { return Math.hypot(this.end.x - EYE_R.x, this.end.y - EYE_R.y) < SNAP; }

  /** The only way the word ever changes: the loose end really moves, and crosses rays. */
  moveTo(q) {
    q.x = Math.min(4.3, Math.max(-4.3, q.x)); q.y = Math.min(this.nails.length > 2 ? 8.7 : 8.2, Math.max(2.95, q.y));
    for (const n of this.nails) { // the end cannot sit inside a nail
      const dx = q.x - n.x, dy = q.y - n.y, d = Math.hypot(dx, dy), r = 0.62; if (d < r) { q.x = n.x + (dx / (d || 1)) * r + (d ? 0 : r); q.y = n.y + (dy / (d || 1)) * r; }
    }
    const made = crossings(this.end, q, this.nails), before = this.word;
    { // out of string: the end will not go any further, though it can always go back
      const next = made ? reduce(before + made) : before, need = taut(next, EYE_L, q, this.nails, WRAP).length + Math.hypot(q.x - EYE_R.x, q.y - EYE_R.y) * 0.5;
      if (need > this.level.string && need > (this.used ?? 0)) { this.ui.short(); return; } this.used = need;
    }
    this.end = q;
    if (!made) return;
    this.word = reduce(before + made);
    if (this.word === before) return;
    this.pluck = 1; this.unfollow();
    if (this.word.length > before.length) this.audio.wrap(); else this.audio.unwrap();
    this.ui.word(this.word, this.level.par); this.ui.hint(null);
  }
  #winding(dt) {
    const s = this.stage;
    if (this.auto) this.#autoStep(dt); this.#tracing(dt);
    const k = 1 - Math.exp(-dt * 30), near = this.nearRing(), aim = near && (this.held || this.auto?.hook) ? { x: EYE_R.x, y: EYE_R.y + 0.08 } : this.end;
    // the drawn end trails the finger slightly; its winding class is the finger's
    const prev = { ...this.shown }; this.shown.x += (aim.x - this.shown.x) * k; this.shown.y += (aim.y - this.shown.y) * k;
    if (crossings(this.shown, aim, this.nails)) this.shown = { ...aim };
    const spd = Math.hypot(this.shown.x - prev.x, this.shown.y - prev.y) / Math.max(dt, 1e-3);
    this.strain = (this.strain ?? 0) + spd * dt; 
    this.pluck *= Math.exp(-dt * 5); this.bob += dt;
    const idle = !this.held && !this.auto && !this.calm ? 1 : 0;
    const e = { x: this.shown.x + Math.sin(this.bob * 1.3) * 0.03 * idle, y: this.shown.y + Math.sin(this.bob * 1.9) * 0.05 * idle };
    const reach = Math.hypot(e.x - EYE_L.x, e.y - EYE_L.y), sag = (this.word ? 0.07 : 0.10 + 0.28 * Math.exp(-reach * 0.25)) + this.pluck * 0.10 * Math.cos(this.tick * 46);
    this.#draw((this.peeked && this.#peeking(dt, e)) || cord(this.word, EYE_L, e, this.nails, { zE: near ? 0.42 : 0.95, sag }), 0.36);
    s.halo.position.set(s.cap.position.x, s.cap.position.y, 1.3); s.halo.material.uniforms.a.value = this.held ? 0.25 : 1;
    s.ringGlow.position.set(EYE_R.x, EYE_R.y, 0.9); s.ringGlow.material.uniforms.a.value += ((this.word ? (near ? 1.5 : 0.8) : 0) - s.ringGlow.material.uniforms.a.value) * k * 0.4;
  }
  /** Draw a cord, ending in the brass cap. */
  #draw(c, trim) {
    const { points: p, count: n } = c; this.last = c; let cut = n - 1, left = trim;
    while (cut > 2) { const a = cut * 3, l = Math.hypot(p[a] - p[a - 3], p[a + 1] - p[a - 2], p[a + 2] - p[a - 1]); if (l > left) break; left -= l; cut--; }
    this.stage.rope.bend = this.fallBody ? 0.62 : 0.24; this.stage.rope.set(p, cut + 1); this.stage.setTie(p, cut + 1); this.stage.lastRope = [p, cut + 1]; this.#cap(p, n, cut);
  }
  #cap(p, n, cut) {
    const e = (n - 1) * 3, a = Math.max(0, cut - 1) * 3, cap = this.stage.cap;
    D.set(p[e] - p[a], p[e + 1] - p[a + 1], p[e + 2] - p[a + 2]).normalize();
    cap.quaternion.setFromUnitVectors(UP, D); cap.position.set(p[e], p[e + 1], p[e + 2]).addScaledVector(D, -0.36);
  }

  // ---------- peeking: what would hold it without these nails? ----------
  /** Which nail is under the finger, if any. */
  nailAt(px, py) {
    const at = (n) => { const q = this.stage.toScreen(n.x, n.y, 1.4); return Math.hypot(q.x - px, q.y - py); }, near = this.nails.reduce((a, b) => (at(b) < at(a) ? b : a));
    const e = this.stage.toScreen(this.end.x, this.end.y), d = at(near); return d < 34 && d < Math.hypot(e.x - px, e.y - py) ? near.id : null;
  }
  peek(gone) {
    if (this.mode !== 'wind' || this.auto || this.level.lesson) return; this.held = null;
    if (this.peeked?.gone === gone && this.peeked.t < 2.4) { this.peeked.t = 9; return; }
    this.#unpeek(); this.unfollow(); const left = pull(this.word, gone); this.peeked = { gone, left, t: 0, k: 0 }; this.audio.pop(); this.ui.hint(null); this.ui.peek(this.word, gone, left);
  }
  #unpeek() {
    if (!this.peeked) return; for (const id of this.peeked.gone) this.#ghost(id, 0); this.peeked = null; this.ui.peekOver();
  }
  #ghost(id, k) { const n = this.stage.nails.get(id); n.mesh.position.z = 2.6 * k; n.mesh.scale.setScalar(Math.max(0.001, 1 - k)); this.stage.nailUniform.value[n.slot].z = 1 - k; }
  #peeking(dt, e) {
    const q = this.peeked; q.t += dt; const out = q.t > 2.9; q.k = Math.min(1, Math.max(0, q.k + (out ? -dt * 4.5 : dt * 3.6))); if (out && !q.k) { this.#unpeek(); return null; }
    const k = smooth(q.k); for (const id of q.gone) this.#ghost(id, k);
    const kept = this.nails.filter((n) => !q.gone.includes(n.id)), reach = Math.hypot(e.x - EYE_L.x, e.y - EYE_L.y);
    const a = cord(this.word, EYE_L, e, this.nails, { zE: 0.95, sag: 0.07 }), b = cord(q.left, EYE_L, e, kept, { zE: 0.95, sag: q.left ? 0.1 : 0.5 + reach * 0.16 }), N = 260;
    const A = resample(a.points, a.count, N), B = resample(b.points, b.count, N);
    for (let i = 0; i < N; i++) if (B[i * 3 + 1] < 3.2) B[i * 3 + 2] += 0.75 * Math.min(1, (3.2 - B[i * 3 + 1]) * 3) * Math.min(1, i / 14);   // a loose string hangs in front of the frame
    for (let i = 0; i < A.length; i++) A[i] += (B[i] - A[i]) * k; return { points: A, count: N };
  }

  // ---------- winding by itself (keys, undo, hints) ----------
  autoWind(letter, after) {
    if (this.mode !== 'wind' || this.auto) return; this.#unpeek(); this.held = null;
    const pts = this.#around(letter);
    this.auto = { pts, i: 0, after, from: this.word };
  }
  autoHook() {
    if (this.mode !== 'wind' || this.auto) return;
    const lane = Math.min(...this.nails.map((q) => q.y)) - 1.2;
    this.auto = { pts: [{ ...this.end }, { x: this.end.x, y: Math.min(this.end.y, lane) }, { x: EYE_R.x, y: lane }, { x: EYE_R.x, y: EYE_R.y + 0.05 }], i: 0, hook: true, after: () => this.hang() };
  }
  #autoStep(dt) {
    let go = dt * 13; const a = this.auto;
    while (go > 0 && a.i < a.pts.length) {
      const t = a.pts[a.i], dx = t.x - this.end.x, dy = t.y - this.end.y, d = Math.hypot(dx, dy), was = { ...this.end };
      if (d <= go) { this.moveTo({ ...t }); go -= Math.max(d, 1e-3); a.i++; } else { this.moveTo({ x: was.x + (dx / d) * go, y: was.y + (dy / d) * go }); go = 0; }
    }
    if (a.i >= a.pts.length) { this.auto = null; if (a.hook || a.from !== this.word) a.after?.(); }
  }
  undo() { if (this.word) { this.ui.hint(null); this.autoWind(inverse(this.word.at(-1))); } }
  clear() { if (this.mode !== 'wind' || this.auto || !this.word) return; if (this.level.start) { this.#unpeek(); this.#fresh(); this.ui.word(this.word, this.level.par); return; } const next = () => { if (this.word) this.autoWind(inverse(this.word.at(-1)), next); }; next(); }
  /** Take turns off until only the first k are left. */
  backTo(k) { const next = () => { if (this.word.length > k) this.autoWind(inverse(this.word.at(-1)), next); }; next(); }
  check() { this.#unpeek(); if (this.word) this.follow(); }
  hint() { if (this.mode !== 'wind') return; this.#unpeek(); this.unfollow(); this.ui.hint(nextStep(this.word, this.level), this.nails); }

  // ---------- hanging and pulling ----------
  async hang() {
    if (this.mode !== 'wind') return;
    this.#unpeek(); this.unfollow(); const run = (this.run = Symbol()); this.auto = this.held = null; this.ui.hint(null);
    this.stage.unzoom(); this.end = { ...EYE_R }; this.audio.hook();
    this.sim = falls(this.word) ? { x: 0, y: 0, th: 0, vx: 0, vy: 0, w: 0, idle: true } : new Hanging(this.word, this.nails); this.pieces = null; this.gone = ''; this.loose = this.fallBody = null;
    this.enter('hang'); this.ui.say('');
    this.ui.guide(null); if (falls(this.word)) return this.#nothingHolds(run);
    await this.wait(0.16); this.audio.taut(); await this.wait(this.level.lesson ? 0.75 : 1.15);
    if (this.level.lesson) return this.#lesson(run);
    const saved = this.sim, results = [];
    for (const [i, t] of this.level.tests.entries()) {
      this.brisk = i > 0 && this.level.tests.length > 2; this.ui.testing(i); this.ui.say(`Pull ${[...t.gone].map((c) => NAMES[c]).join(' and ')}…`); this.recording = [];
      await this.#pull(t.gone);
      const left = pull(this.word, t.gone), fell = left === '';      // the algebra speaks; the rest obeys
      this.ui.pulled(this.word, t.gone);
      this.#release(left, fell);
      await this.wait(fell ? 0.9 : i ? 1.5 : 2.3);
      const ok = fell === t.fall; results.push(ok); this.ui.result(i, ok, fell); if (!ok) this.hurry = this.brisk = false;
      if (!ok) {
        this.fails++; this.ui.say(this.#why(t, left, fell), 'bad'); await this.wait(fell ? 1.6 : 2.3);
        await this.#rewind(); return this.#backToWinding();
      }
      const last = i === this.level.tests.length - 1;
      this.ui.say(last ? '' : `Correct! ${fell ? 'It falls.' : 'It stays up.'}`, 'good');
      if (last) { this.hurry = false; await this.wait(0.9); this.recorded = this.recording; this.recording = null; return this.#win(); }
      await this.wait(fell ? 1.0 : 0.2);
      await this.#rewind(); this.sim = saved; this.gone = ''; this.enter('hang'); this.ui.word(this.word, this.level.par); this.ui.say(''); await this.wait(0.35);
    }
  }
  /** The player pulls the nails with their own finger. */
  async #lesson(run) {
    this.recording = []; const asked = new Promise((r) => { this.pullNail = r; }); this.ui.askPull(this.nails); const id = await asked; this.pullNail = null; if (this.run !== run) return;
    this.ui.askPull(null); this.ui.say(''); this.recording = []; await this.#pull(id); const left = pull(this.word, id), fell = left === ''; this.#release(left, fell);
    await this.wait(fell ? 1.9 : 1.7); if (this.run !== run) return; this.recording = null; this.mode = 'won'; const nx = this.nails.find((n) => n.id !== id)?.x ?? 0; if (!fell) this.stage.frame({ x0: nx - 4.2, x1: nx + 4.2, y0: BOX.hang.y0 - 1.8, y1: BOX.hang.y1 }, this.#panel()); this.ui.lessonDone(this.level.lesson, fell, id);
  }
  async #nothingHolds() {
    this.enter('pull'); await this.wait(0.3); this.recording = []; this.#release('', true); await this.wait(1.0); 
    this.ui.say('The string is not on a nail. It falls.', 'bad'); await this.wait(1.9); await this.#rewind(); this.#backToWinding();
  }
  #why(t, left, fell) {
    const names = [...t.gone].map((c) => NAMES[c]).join(' and ');
    if (fell) return `Wrong: it fell. Without ${names}, it must stay up.`;
    const on = [...new Set(left.toLowerCase())].map((c) => NAMES[c]);
    return `Wrong: it stays up. ${on.map((c) => c[0].toUpperCase() + c.slice(1)).join(' and ')} still hold${on.length > 1 ? '' : 's'} it.`;
  }
  #backToWinding() {
    this.brisk = false;
    this.resetPicture(); this.loose = this.fallBody = this.sim = this.pieces = null; this.recording = null;
    this.end = { x: EYE_R.x + 0.25, y: EYE_R.y + 1.15 }; this.shown = { ...EYE_R }; this.enter('wind'); this.ui.word(this.word, this.level.par); this.ui.testing(-1);
    this.ui.say(this.level.lesson ? 'First go over the nail, then to the ring.' : 'Tap a nail to test it.');
  }
  #win() { this.mode = 'won'; this.brisk = false; this.stage.frame(BOX.fall, this.#panel()); this.audio.win(); this.ui.win(this.word.length, this.level); }
  again() { if (this.mode !== 'won') return; this.#fresh(); this.fails = 0; this.recorded = null; this.resetPicture(); this.loose = this.fallBody = this.sim = this.pieces = null; this.enter('wind'); this.ui.level(this.level); this.ui.word(this.word, this.level.par); }
  async replay() { if (this.mode !== 'won' || this.rewind || !this.recorded) return; await this.#play(this.recorded, 0.28); this.enterWonView(); }
  /** Room for the end panel: below the picture, or beside it on a phone held sideways. */
  #panel() { const { w, h } = this.stage; return h < 480 ? { top: 44, bottom: 24, right: w * 0.48 } : { top: 90, bottom: Math.min(290, h * (h < 660 ? 0.46 : 0.38)) }; }
  enterWonView() { this.stage.frame(BOX.fall, this.#panel()); }

  // ---------- Safe Hands: pull what you can, keep it up ----------
  async #safe() {
    const l = this.level, run = (this.run = Symbol()), st = this.stage; this.resetPicture(); this.end = { ...EYE_R };
    this.sim = new Hanging(this.word, this.nails); for (let i = 0; i < 150; i++) this.sim.step(1 / 60); this.sim.pulledTaut = true; st.pegs.position.z = -1.4;
    this.enter('hang', true); this.ui.askPull(null); this.ui.level(l); this.#safeFrame(true); st.picture.position.set(this.sim.x, this.sim.y, 0.02); st.picture.rotation.set(0, 0, this.sim.th); let left = this.word, out = ''; this.ui.tokens(left, 0, l.take);
    for (;;) {
      const free = this.nails.filter((n) => !out.includes(n.id)), id = await new Promise((r) => { this.pullNail = r; this.ui.askPull(free, true); }); this.pullNail = null; if (this.run !== run) return;
      this.#lookAway(); this.unfollow(); this.stage.unzoom(); this.ui.askPull(null); this.ui.say(''); this.recording = []; out += id;
      await this.#pull(id, out); const was = left; left = pull(was, id); const fell = left === ''; this.ui.pulled(was, id); if (fell || out.length === l.take) this.ui.verdict(!fell);
      if (this.pieces && !fell) this.#releaseAgain(was, id); else this.#release(left, fell);
      if (fell) { await this.wait(2.3); this.recorded = this.recording; this.recording = null; this.mode = 'won'; this.enterWonView(); this.ui.safeEnd(false, was, id); return; }
      this.audio.taut(); this.ui.safePulled(was, id, out.length, l.take); await this.wait(out.length === l.take ? 1.9 : 1.15);
      this.recording = null; if (out.length === l.take) { this.ui.safeEnd(true, was, id); return; } this.ui.tokens(left, out.length, l.take);
    }
  }
  /** Keep every nail and the whole picture in view, however it hangs. */
  #safeFrame(snap = false) {
    const q = this.sim, c = Math.abs(Math.cos(q.th)), s = Math.abs(Math.sin(q.th)), w = 4 * c + 3.3 * s, h = 3.3 * c + 4 * s, xs = this.nails.map((n) => n.x);
    this.stage.frame({ x0: Math.min(q.x - w, Math.min(...xs) - 1), x1: Math.max(q.x + w, Math.max(...xs) + 1), y0: q.y - h - 0.3, y1: Math.max(...this.nails.map((n) => n.y)) + 1 }, this.mode === 'won' ? this.#panel() : this.ui.pads('hang'), snap);
  }
  /** The run is over with the picture still up: make room for the end panel. */
  rest() { this.mode = 'won'; }
  #releaseAgain(word, id) {
    const next = pullAgain(word, id, this.sim, this.pieces, this.held2); this.nailsLeft = next.nails; this.since = 0; this.pieces = next.parts; this.held2 = next.held; this.sim = next.hang;
  }
  /** A glow runs along the string and calls out every turn it goes through, in order. */
  follow() {
    if (!this.last || this.fallBody) return; const marks = []; let L = 0;
    const len = (a, i) => Math.hypot(a[i] - a[i - 3], a[i + 1] - a[i - 2], a[i + 2] - a[i - 1]), put = (from, to, letters) => letters.forEach((l, k) => marks.push({ s: from + ((to - from) * (k + 0.5)) / letters.length, l }));
    if (this.pieces) this.pieces.forEach((p, i) => { const a = p instanceof Loose ? p.p : p, from = L; for (let k = 3; k < a.length; k += 3) L += len(a, k); if (i % 2) put(from, L, this.held2[(i - 1) / 2].letters); });
    else { const c = this.last.path ? this.last : cord(this.word, EYE_L, this.end, this.nails, { zE: 0.95, sag: 0.07 }), at = c.path.contacts.map(() => [1e9, 0]); for (let i = 1; i < c.count; i++) { L += len(c.points, i * 3); const k = c.contact[i]; if (k !== null && k >= 0) { at[k][0] = Math.min(at[k][0], L); at[k][1] = L; } } at.forEach(([f, t], k) => put(f, t, c.path.contacts[k].letters)); }
    this.trace = { s: 0, L, marks: marks.sort((a, b) => a.s - b.s), v: L / Math.min(8, Math.max(2.6, L / 6.5)) };
  }
  #tracing(dt) {
    const q = this.trace; if (!q) return; q.s += dt * q.v; this.stage.rope.uniforms.uGlow.value = q.s;
    { // the bead sits on the string at the same distance along it
      const { points: p, count: n } = this.last, b = this.stage.bead; let left = q.s, i = 1; for (; i < n; i++) { const l = Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2], p[i * 3 + 2] - p[i * 3 - 1]); if (l >= left) break; left -= l; }
      b.visible = i < n; if (i < n) { const l = Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2], p[i * 3 + 2] - p[i * 3 - 1]) || 1, f = left / l; b.position.set(p[i * 3 - 3] + (p[i * 3] - p[i * 3 - 3]) * f, p[i * 3 - 2] + (p[i * 3 + 1] - p[i * 3 - 2]) * f, p[i * 3 - 1] + (p[i * 3 + 2] - p[i * 3 - 1]) * f + 0.12); }
    }
    while (q.marks.length && q.marks[0].s <= q.s) { this.audio.tick(); this.ui.traced(q.marks.shift().l); } if (q.s > q.L + 3) this.unfollow();
  }
  unfollow() { if (this.trace) { this.trace = null; this.ui.traced(null); } this.stage.rope.uniforms.uGlow.value = -99; this.stage.bead.visible = false; }
  /** One look: the nail slides out and back, and the turns show what would be left. */
  glance(id) { this.#lookAway(); this.look = { id, t: 0 }; this.audio.pop(); }
  #lookAway() { if (this.look) { this.#ghost(this.look.id, 0); this.look = null; } }

  // ---------- the pull ----------
  async #pull(gone, all = gone) {
    for (const n of this.pulling?.ns ?? []) n.mesh.visible = false;
    const ns = [...gone].map((id) => this.stage.nails.get(id)); if (!this.level.safe) this.enter('pull'); this.pulling = { ns, t: 0 }; await this.wait(0.25); this.pulling.t = 0; await this.wait(0.62);
    this.audio.pop(); this.gone = all; for (const n of ns) this.stage.nailUniform.value[n.slot].z = 0; await this.wait(0.10);
  }
  _rel(left, fell) { this.#release(left, fell); }
  #release(left, fell) {
    const c = this.last; this.nailsLeft = this.nails.filter((n) => !this.gone.includes(n.id)); this.since = 0; this.cracked = false; this.pieces = null;
    if (fell) {
      this.loose = new Loose(c.points, c.count);
      const { x, y, th, vx, vy, w } = this.sim; this.speed = 0.24; this.easing = 2.6; this.audio.whip(); this.hits = 0; this.quiet = 0;
      this.fallBody = new Falling({ x, y, th, vx, vy, w }, (v, what, hx, hy, hz) => this.#impact(v, what, hx, hy, hz)); return;
    }
    // The turns on the remaining nails stay exactly where they are; only the string between them is set loose.
    const info = afterPull(this.word, this.gone, this.sim, c.path, c), sub = (i, j) => c.points.slice(i * 3, j * 3 + 3), parts = []; let at = 0;
    for (const [i, j] of info.joints) { parts.push(new Loose(sub(at, i), i - at + 1), sub(i, j)); at = j; }
    parts.push(new Loose(sub(at, c.count - 1), c.count - at)); this.pieces = parts; this.sim = info.hang;
    { const list = survivors(this.word, this.gone); this.held2 = info.anchors.map((k) => { const t = c.path.contacts[k]; return { nail: this.nails.find((n) => n.x === t.x && n.y === t.y), letters: t.letters.map((l) => list.indexOf(l)).filter((l) => l >= 0) }; }); }
    const on = this.nailsLeft.filter((n) => left.toLowerCase().includes(n.id)), cx = on.reduce((a, n) => a + n.x, 0) / on.length;
    this.watch = this.level.safe ? 0 : cx;
  }
  /** Step the loose stretches and join everything up again as one string. */
  #string(dt) {
    if (this.level.safe) this.#safeFrame(); else this.stage.frame({ x0: this.watch - 4.6, x1: this.watch + 4.6, y0: Math.min(-6.2, this.sim.y - 5), y1: this.nails.length > 2 ? 8.3 : BOX.hang.y1 }, this.mode === 'won' ? this.#panel() : this.ui.pads('hang'));
    const { pieces, sim } = this, pic = this.stage.picture, S = this.#eye(-1), E = this.#eye(1), end = pieces.length - 1;
    const q = pic.quaternion, box = { p: V.set(0, 0, 0.3).applyQuaternion(q).add(pic.position).clone(), q, qi: q.clone().invert() };
    let n = 0; const out = [];
    pieces.forEach((p, i) => {
      if (!(p instanceof Loose)) return;
      const m = (p.m - 1) * 3, side = i === 0 ? 0 : i === end ? 1 : -1;
      if (sim.grips && sim.span && side >= 0) p.seg = Math.max(sim.span[side], (side ? sim.right : sim.left) + sim.extra[side] * Math.exp(-6 * this.since)) / (p.m - 1); // a loaded strand is exactly as long as it is far
      if (!p.still || Math.hypot(sim.vx, sim.vy) + Math.abs(sim.w) > 0.02) { p.still = false; p.step(dt, { S: i ? [p.p[0], p.p[1], p.p[2]] : S, E: i === end ? E : [p.p[m], p.p[m + 1], p.p[m + 2]], nails: this.nailsLeft, box, side, ...(side >= 0 && sim.meet ? { meet: sim.meet[side], slack: Math.max(0, (side ? sim.right : sim.left) - sim.span[side]) } : {}) }); }
    });
    if (pieces.some((p) => p instanceof Loose && !p.still)) layer(pieces);
    for (const p of pieces) { const a = p instanceof Loose ? p.smooth() : p; out.push(a); n += a.length; }
    const all = new Float32Array(n); let o = 0; for (const a of out) { all.set(a, o); o += a.length; }
    this.#draw({ points: all, count: n / 3 }, 0.36);
  }
  #impact(v, what, x, y, z) {
    const now = this.since; if (now - this.quiet < 0.028) return; this.quiet = now; const k = v / 30;
    if (what === 'floor' && v > 9) { this.audio.thud(0.45 + k * 0.7); this.stage.shake = Math.max(this.stage.shake, Math.min(1, 0.3 + k)); } else this.audio.knock(0.1 + k * 1.6);
    if (this.mode !== 'fall') this.enter('fall');
    if (!this.cracked && v > 7) { this.cracked = true; this.audio.glass(); this.#burst(x, y, z); if (!this.slow) { this.speed = 0.16; this.easing = 9; } }
  }
  #burst(x) {
    const n = this.stage.shards.count; this.bits = Array.from({ length: n }, () => { const s = 0.05 + 0.17 * Math.random() ** 2, l = FRAME.w * 0.36;
      return { p: new THREE.Vector3(THREE.MathUtils.clamp(x, -l, l) * 0.7 + (Math.random() - 0.5) * 3.2, FLOOR_Y + 1.1 + Math.random() * 1.7, 0.9 + Math.random() * 0.3), v: new THREE.Vector3((Math.random() - 0.5) * 13, 3 + Math.random() * 12, 4 + Math.random() * 13), r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: (Math.random() - 0.5) * 34, s, t: 0 }; });
    this.stage.shards.visible = true;
  }
  #moving(dt) {
    const s = this.stage; this.since = (this.since ?? 0) + dt;
    if (this.easing) { this.speed += (1 - this.speed) * Math.min(1, (dt / this.speed) * this.easing); if (this.speed > 0.97) { this.speed = 1; this.easing = false; } }
    if (this.pulling) this.#nailMotion(dt);
    this.#tracing(dt);
    if (this.look) { const q = this.look; q.t += dt; if (q.t > 2.6) this.#lookAway(); else this.#ghost(q.id, 0.62 * smooth(Math.min(q.t * 3, (2.6 - q.t) * 3))); }
    if (this.mode === 'won' && this.fallBody?.rest && this.loose?.still) return;
    const pic = s.picture;
    if (this.fallBody) {
      const b = this.fallBody; b.step(dt); pic.position.copy(b.p); pic.quaternion.copy(b.q); pic.position.add(V.set(0, 0, -0.3).applyQuaternion(b.q));
      if (this.cracked) pic.userData.crack.value = Math.min(1, pic.userData.crack.value + dt * 14);
      this.#shardsStep(dt);
    } else if (this.sim) { if (!this.sim.pulledTaut && s.pegs.position.z < -0.75) this.sim.pulledTaut = true; if (!this.sim.idle && (this.sim.pulledTaut || this.gone)) this.sim.step(dt); pic.position.set(this.sim.x, this.sim.y, 0.02); pic.rotation.set(0, 0, this.sim.th); }
        if (this.fallBody) {
      if (this.loose && !this.loose.still) {
        this.loose.step(dt, { S: this.#eye(-1), E: this.#eye(1), nails: this.nailsLeft, drag: this.fallBody.t > 0.45 && this.cracked ? 4 : 1.4, grip: 0.004, box: { p: this.fallBody.p, q: this.fallBody.q, qi: this.fallBody.q.clone().invert() } });
        if (!this.loose.lifting && (this.loose.t > 0.4 || this.loose.stretch > 1.015) && this.loose.caught(this.nailsLeft)) this.loose.lifting = true;
        layer([this.loose]);
        this.#draw({ points: this.loose.smooth(), count: this.loose.m }, 0.36);
      }
    } else if (this.pieces) this.#string(dt);
    else if (this.sim) this.#draw(this.#simCord(), 0.36);
    if (this.recording) this.#record(dt);
  }
  #simCord() { if (this.sim.idle) return cord('', EYE_L, EYE_R, this.nails, { zE: 0.42, sag: 0.05 }); const [S, E] = this.sim.eyes(); return cord(this.sim.word, S, E, this.sim.nails, { zE: 0.42, sag: 0.03 }); }
  #eye(s) { V.set(s * FRAME.eyeX, FRAME.eyeY, 0.36).applyQuaternion(this.stage.picture.quaternion).add(this.stage.picture.position); return [V.x, V.y, V.z]; }
  #nailMotion(dt) {
    const p = this.pulling; p.t += dt; const t = p.t;
    for (const n of p.ns) {
      const m = n.mesh;
      if (t < 0.62) { const w = t / 0.62, e = w * w * w; m.position.z = 2.1 * e + 0.05 * Math.sin(w * 26) * w * (1 - w) * 2; m.rotation.z = Math.sin(t * 34) * 0.22 * (1 - w); m.position.x = n.x + Math.sin(t * 47) * 0.025 * w; }
      else { const u = t - 0.62; m.position.set(n.x + (n.x < 0 ? -1 : 1) * u * 2.6, n.y + 2.4 * u - 0.5 * G * u * u * 0.75, 2.1 + u * 9); m.rotation.set(u * 7, u * 3, 0); if (m.position.y < FLOOR_Y + 0.2) { if (m.visible) this.audio.tinkle(0.8); m.visible = false; } }
    }
    if (t > 2) this.pulling = null;
  }
  #shardsStep(dt) {
    if (!this.bits) return; const im = this.stage.shards;
    this.bits.forEach((b, i) => {
      b.v.y -= G * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; b.r.z += b.w * 0.7 * dt;
      if (b.p.y < FLOOR_Y + 0.02) { b.p.y = FLOOR_Y + 0.02; b.v.y = Math.abs(b.v.y) > 6 ? -b.v.y * 0.25 : 0; b.v.x *= 0.6; b.v.z *= 0.6; b.w *= 0.3; if (!b.v.y) { b.w = 0; b.r.x = -Math.PI / 2 + (i % 5) * 0.03; b.r.y = 0; } }
      Q.setFromEuler(b.r); X.compose(b.p, Q, V.setScalar(b.s)); im.setMatrixAt(i, X);
    }); im.instanceMatrix.needsUpdate = true;
  }

  // ---------- recording, rewinding, slow replay ----------
  #record(dt) {
    this.recAcc = (this.recAcc ?? 0) + dt; if (this.recording.length && this.recAcc < 1 / 75) return; const span = this.recAcc; this.recAcc = 0;
    const s = this.stage, p = s.picture, c = this.last;
    this.recording.push({ dt: span, pos: p.position.clone(), q: p.quaternion.clone(), crack: p.userData.crack.value, rope: resample(c.points, c.count, M),
      nails: [...s.nails.values()].map((n) => ({ n, p: n.mesh.position.clone(), r: n.mesh.rotation.clone(), v: n.mesh.visible })), bits: s.shards.visible ? s.shards.instanceMatrix.array.slice() : null, cam: s.goal });
  }
  #show(f) {
    const s = this.stage, p = s.picture; p.position.copy(f.pos); p.quaternion.copy(f.q); p.userData.crack.value = f.crack; this.#draw({ points: f.rope, count: M }, 0.36);
    for (const { n, p: q, r, v } of f.nails) { n.mesh.position.copy(q); n.mesh.rotation.copy(r); n.mesh.visible = v; s.nailUniform.value[n.slot].z = q.z < 0.3 ? 1 : 0; }
    s.shards.visible = !!f.bits; if (f.bits) { s.shards.instanceMatrix.array.set(f.bits); s.shards.instanceMatrix.needsUpdate = true; } s.goal = f.cam;
  }
  #rewind() { const r = this.recording; this.recording = null; this.speed = 1; this.easing = false; this.pulling = null; this.ui.rewinding(true); this.audio.rewind(); return new Promise((done) => { this.rewind = { r, dir: -1, t: r.reduce((a, f) => a + f.dt, 0), rate: 0, len: 0.75, done: () => { this.ui.rewinding(false); this.loose = this.fallBody = this.pieces = null; this.bits = null; done(); } }; this.rewind.total = this.rewind.t; this.rewind.rate = this.rewind.t / 0.75; }); }
  #play(r, rate) { const total = r.reduce((a, f) => a + f.dt, 0); return new Promise((done) => { this.rewind = { r, dir: 1, t: 0, total, rate, done, sound: true }; }); }
  #rewinding(dt) {
    const w = this.rewind; w.t += w.dir * dt * w.rate;
    if (w.t <= 0 || w.t >= w.total) { if ((w.dir < 0 && w.t <= 0) || (w.dir > 0 && w.t >= w.total)) { this.#show(w.r[w.dir < 0 ? 0 : w.r.length - 1]); this.rewind = null; w.done(); return; } }
    let a = 0, i = 0; while (i < w.r.length - 1 && a + w.r[i].dt < w.t) a += w.r[i++].dt;
    const f = w.r[i]; if (w.sound && f.crack > 0 && !(w.r[i - 1]?.crack > 0) && !w.hit) { w.hit = 1; this.audio.thud(0.9); this.audio.glass(); this.stage.shake = 0.5; }
    this.#show(f);
  }
}
const D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), Q = new THREE.Quaternion(), X = new THREE.Matrix4();
