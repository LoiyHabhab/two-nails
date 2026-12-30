// Motion only. Whether the picture falls has already been decided by core/word.js;
// these bodies make that verdict look and feel heavy.
import { Quaternion, Vector3 } from 'three';
import { taut } from '../core/taut.js';
import { pull, survivors } from '../core/word.js';
import { WRAP, ROPE_R } from '../scene/ropepath.js';
import { FRAME, FLOOR_Y, HEAD_Z } from '../scene/stage.js';
import { SKIRT_H, SKIRT_D } from '../scene/room.js';
import { SHANK } from '../scene/nails.js';

export const G = 98;                                   // one unit is ten centimetres
const eye = (s, x, y, th) => {
  const c = Math.cos(th), n = Math.sin(th), ex = s * FRAME.eyeX, ey = FRAME.eyeY;
  return { x: x + ex * c - ey * n, y: y + ex * n + ey * c };
};

/** A picture on a string: pulled only along the exact taut path of the word. */
/** There is only so much string. Enough for any sensible answer, not for a ball of it. */
export const MAX_STRING = 30;
/** Loosely wound string runs a little before the turns bite; after this much it has snagged. */
const RUN = 2.4, MU = 0.3;
const runLength = ({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y);

/** String needed from each ring to the first and last turn that holds, in the taut shape p. */
function reach(p) {
  const held = p.contacts.map((c, i) => (c.letters.length ? i : -1)).filter((i) => i >= 0), n = p.contacts.length, first = held[0] ?? 0, last = held.at(-1) ?? n - 1, arc = (c) => (c.sweep * (c.rIn + c.rOut)) / 2;
  let a = runLength(p.runs[0]), b = runLength(p.runs[n]); for (let i = 0; i < first; i++) a += arc(p.contacts[i]) + runLength(p.runs[i + 1]); for (let i = n - 1; i > last; i--) b += arc(p.contacts[i]) + runLength(p.runs[i]);
  let turn = 0; for (let i = first; i <= last && i < n; i++) turn += Math.max(0, p.contacts[i].sweep); return [a, b, turn, first, last];
}
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** String lying on the nail between where it leaves the straight and the point where it is gripped. */
const rolled = (c, heading, grip, side) => c.rIn * near(side * c.s * (heading + (c.s * Math.PI) / 2 - grip));

/**
 * A picture on a string. The string is held where it is wound, so the strand to each ring has a
 * length of its own: it pulls when straight and hangs loose when not. Friction round the nails
 * (the capstan law) decides whether string can run from the slack side to the loaded side.
 */
export class Hanging {
  constructor(word, nails, from = {}) {
    Object.assign(this, { word, nails, x: 0, y: 0, th: 0, vx: 0, vy: 0, w: 0, run: 3, tl: 0, tr: 0 }, from);
    if (this.left === undefined) { const [S, E] = this.eyes(), p = taut(word, S, E, nails, WRAP), [l, r] = reach(p); this.left = l + 0.06; this.right = r + 0.06; }
  }
  eyes() { return [eye(-1, this.x, this.y, this.th), eye(1, this.x, this.y, this.th)]; }
  /**
   * Cord does not stretch and does not spring back. When a strand comes tight it simply takes away
   * the speed that would lengthen it (an impulse, solved together with the other strand).
   */
  step(dt) {
    if (!(dt > 0)) return;
    const n = Math.max(1, Math.ceil(dt * 720 - 1e-6)), h = dt / n, I = 6.7;
    for (let i = 0; i < n; i++) {
      const [S, E] = this.eyes(), p = taut(this.word, S, E, this.nails, WRAP), [l0, r0, turn, first, last] = reach(p);
      if (!p.contacts.length) return;                                    // cannot happen while it hangs; never worth a crash
      let needL = l0, needR = r0;
      if (this.grips) { // string rolls on or off the nail as the picture swings, and that length counts
        const c = p.contacts[first], d = p.contacts[last], turnsOf = (v, was, r, room) => (was === undefined ? v - Math.PI * 2 * r * Math.max(0, Math.ceil((v - room) / (Math.PI * 2 * r))) : v + Math.PI * 2 * r * Math.round((was - v) / (Math.PI * 2 * r)));
        this.rollL = turnsOf(rolled(c, p.headings[first], this.grips[0], 1), this.rollL, c.rIn, this.left - l0 + 0.5); this.rollR = turnsOf(rolled(d, p.headings[last + 1], this.grips[1], -1), this.rollR, d.rIn, this.right - r0 + 0.5);
        needL += this.rollL; needR += this.rollR;
      }
      this.span = [needL, needR]; const e = p.runs.at(-1); // where each strand leaves the straight
      this.meet = [[p.runs[0].b.x, p.runs[0].b.y, runLength(p.runs[0])], [e.a.x, e.a.y, runLength(e)]];
      this.vy -= G * h; const air = Math.exp(-0.9 * h); this.vx *= air; this.vy *= air; this.w *= Math.exp(-1.6 * h);
      const a = p.headings[0], b = p.headings.at(-1);
      const strands = [[S, needL - this.left, Math.cos(a), Math.sin(a)], [E, needR - this.right, -Math.cos(b), -Math.sin(b)]].map(([ring, over, ux, uy]) => {
        const rx = ring.x - this.x, ry = ring.y - this.y, arm = rx * uy - ry * ux; return { over, ux, uy, arm, k: 1 + (arm * arm) / I, sum: 0 };
      });
      for (let it = 0; it < 8; it++) for (const q of strands) {
        if (q.over < -0.02) continue;
        const closing = this.vx * q.ux + this.vy * q.uy + this.w * q.arm, want = q.over > 0 ? Math.min(3, q.over * 12) : q.over / h;
        const add = Math.max(-q.sum, (want - closing) / q.k); q.sum += add; this.vx += add * q.ux; this.vy += add * q.uy; this.w += (add * q.arm) / I;
      }
      const tl = (this.tl = strands[0].sum / h), tr = (this.tr = strands[1].sum / h);
      if (this.run > 0) {
        const grip = Math.exp(MU * turn), hold = 12 * (grip - 1), hi = Math.max(tl, tr), lo = Math.min(tl, tr);
        const d = Math.min(this.run, Math.max(0, hi - lo * grip - hold) * 0.12 * h, 9 * h);
        if (d > 0) { this.run -= d; if (tl > tr) { this.left += d; this.right -= d; } else { this.right += d; this.left -= d; } }
      }
      // the back of the frame rubs on the wall, which is what really stops a swinging picture
      const v = Math.hypot(this.vx, this.vy), kv = v > 0 ? Math.max(0, 1 - (7 * h) / v) : 0, kw = this.w ? Math.max(0, 1 - (2.2 * h) / Math.abs(this.w)) : 0;
      this.vx *= kv; this.vy *= kv; this.w *= kw;
      this.x += this.vx * h; this.y += this.vy * h; this.th += this.w * h;
    }
  }
}

/** Work out, from the string as it was wound, what each side has to play with once nails are gone. */
export function afterPull(word, gone, sim, path, cord) {
  const keep = new Set(survivors(word, gone)), nails = sim.nails.filter((n) => !gone.includes(n.id)), left = pull(word, gone);
  const anchors = path.contacts.map((c, i) => (c.letters.some((l) => keep.has(l)) ? i : -1)).filter((i) => i >= 0);
  const upTo = (k) => { let L = 0; for (let i = 0; i <= k; i++) { L += runLength(path.runs[i]); if (i < k) L += path.contacts[i].sweep * (path.contacts[i].rIn + path.contacts[i].rOut) / 2; } return L; };
  const { x, y, th, vx, vy, w } = sim, pose = { x, y, th, vx, vy, w, run: RUN }; let joints = [];
  if (anchors.length) {
    const first = anchors[0], last = anchors.at(-1), c = path.contacts[last];
    pose.left = Math.max(upTo(first), sim.left * (first ? 0 : 1)); pose.right = path.length - upTo(last) - c.sweep * (c.rIn + c.rOut) / 2 + 0.06;
    if (cord) { // grip the string a little way into the first and last turns
      const joint = (k) => { const i = cord.contact.indexOf(k), j = cord.contact.lastIndexOf(k), nip = Math.min(3, Math.floor((j - i) / 3)); return [i + nip, j - nip]; };
      const at = (n, i) => Math.atan2(cord.points[i * 3 + 1] - n.y, cord.points[i * 3] - n.x), f = path.contacts[first]; joints = anchors.map(joint);
      pose.grips = [at(f, joints[0][0]), at(c, joints.at(-1)[1])];
      // each side has exactly the string that is drawn there, no more and no less
      const run = (i, j) => { let L = 0; const q = cord.points; for (let k = i + 1; k <= j; k++) L += Math.hypot(q[k * 3] - q[k * 3 - 3], q[k * 3 + 1] - q[k * 3 - 2], q[k * 3 + 2] - q[k * 3 - 1]); return L; };
      pose.left = run(0, joints[0][0]) + 0.02; pose.right = run(joints.at(-1)[1], cord.count - 1) + 0.02;
    }
  }
  const whole = [pose.left, pose.right];
  if (anchors.length) { // a hopeless tangle snags before it can let the picture down to the floor
    const most = Math.max(...nails.map((n) => n.y)) - FLOOR_Y - 11; const low = Math.min(pose.left, pose.right); if (low + pose.run > most) { pose.run = Math.max(0, most - low); if (low > most) { if (pose.left < pose.right) pose.left = most; else pose.right = most; } }
  }
  pose.extra = [whole[0] - pose.left, whole[1] - pose.right].map((v) => v || 0);           // string the tangle swallows, eased in by the drawing
  return { left, nails, anchors, joints, hang: left ? new Hanging(left, nails, pose) : null };
}

/**
 * Another nail out, with the string already slipped. The turns that still hold stay exactly where
 * they are; everything between them, turns that just let go included, becomes one loose stretch
 * that starts from where it is drawn. A side whose first turn is unchanged is not disturbed at all.
 * parts: loose, turn, loose, turn … loose;  held[k]: { nail, letters } of the k-th turn.
 */
export function pullAgain(word, id, sim, parts, held) {
  const left = pull(word, id), list = survivors(word, id), nails = sim.nails.filter((n) => n.id !== id), at = new Map(list.map((l, i) => [l, i]));
  const stay = held.map((h, k) => (h.letters.some((l) => at.has(l)) ? k : -1)).filter((k) => k >= 0), pts = (i) => (parts[i] instanceof Loose ? parts[i].p : parts[i]);
  const join = (from, to) => { const out = []; for (let i = from; i <= to; i++) { const a = pts(i); for (let k = i > from ? 3 : 0; k < a.length; k++) out.push(a[k]); } return new Float32Array(out); };
  if (!stay.length) return { left, nails, parts: null, held: [], hang: null };
  const next = []; let from = 0;
  const loose = (to) => { if (from === to && parts[from] instanceof Loose) { parts[from].still = false; parts[from].calm = 0; next.push(parts[from]); } else { const a = join(from, to); next.push(new Loose(a, a.length / 3)); } };
  for (const k of stay) { loose(2 * k); next.push(parts[2 * k + 1]); from = 2 * k + 2; } loose(parts.length - 1);
  const length = (a) => { let L = 0; for (let i = 3; i < a.length; i += 3) L += Math.hypot(a[i] - a[i - 3], a[i + 1] - a[i - 2], a[i + 2] - a[i - 1]); return L; };
  const { x, y, th, vx, vy, w } = sim, pose = { x, y, th, vx, vy, w, left: sim.left, right: sim.right, run: sim.run, grips: [...sim.grips], extra: [...sim.extra], rollL: sim.rollL, rollR: sim.rollR };
  const grip = (k, i) => { const n = held[k].nail, a = parts[2 * k + 1]; return Math.atan2(a[i + 1] - n.y, a[i] - n.x); }, a = stay[0], b = stay.at(-1), most = Math.min(held[a].nail.y, held[b].nail.y) - FLOOR_Y - 11;
  if (a) { pose.left = length(next[0].p) + 0.02; pose.grips[0] = grip(a, 0); pose.extra[0] = 0; pose.rollL = undefined; pose.run = RUN; }
  if (b !== held.length - 1) { pose.right = length(next.at(-1).p) + 0.02; pose.grips[1] = grip(b, parts[2 * b + 1].length - 3); pose.extra[1] = 0; pose.rollR = undefined; pose.run = RUN; }
  const s = pose.left < pose.right ? 0 : 1, key = s ? 'right' : 'left', low = pose[key], ring = eye(s ? 1 : -1, x, y, th), hold = held[s ? b : a].nail;
  const cap = Math.max(most, Math.hypot(ring.x - hold.x, ring.y - hold.y) + 0.4);   // it cannot snag shorter than it already is
  if (low + pose.run > cap) pose.run = Math.max(0, cap - low);
  if (low > cap) { pose.extra[s] += low - cap; pose[key] = cap; }
  return { left, nails, parts: next, held: stay.map((k) => ({ nail: held[k].nail, letters: held[k].letters.filter((l) => at.has(l)).map((l) => at.get(l)) })), hang: new Hanging(left, nails, pose) };
}

/** The fall: a box against floor, wall and skirting. */
export class Falling {
  constructor({ x, y, th, vx, vy, w }, onHit = () => {}) {
    this.p = new Vector3(x, y, 0.32); this.q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), th);
    // the lower edge kicks away from the wall, so it lands on a corner and leans back
    this.v = new Vector3(vx, vy, 2.0); this.w = new Vector3(-0.42, 0.10, w + (x > 0.3 ? 0.35 : x < -0.3 ? -0.35 : 0.42));
    this.onHit = onHit; this.rest = false; this.calm = 0; this.t = 0;
    const a = FRAME.w, b = FRAME.h, c = 0.55, k = 12;
    this.ii = new Vector3(k / (b * b + c * c), k / (a * a + c * c), k / (a * a + b * b));
    this.corners = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const l of [-1, 1]) this.corners.push(new Vector3((i * a) / 2, (j * b) / 2, l * c / 2));
  }
  #invI(v) { return v.applyQuaternion(this.qi).multiply(this.ii).applyQuaternion(this.q); }
  step(dt) {
    if (this.rest) return;
    const n = Math.max(1, Math.ceil(dt * 960)), h = dt / n, r = new Vector3(), vel = new Vector3(), im = new Vector3(), tmp = new Vector3();
    for (let s = 0; s < n; s++) {
      this.t += h; this.v.y -= G * h;
      this.qi = this.q.clone().invert();
      for (let it = 0; it < 3; it++) for (const c of this.corners) {
        r.copy(c).applyQuaternion(this.q);
        const wx = this.p.x + r.x, wy = this.p.y + r.y, wz = this.p.z + r.z;
        const planes = [[0, 1, 0, wy - FLOOR_Y, 0.55, 0.20], [0, 0, 1, wz - (wy < FLOOR_Y + SKIRT_H ? SKIRT_D : 0.02), 0.25, 0.22]];
        for (const [nx, ny, nz, d, mu, rest] of planes) {
          if (d > 0) continue;
          vel.crossVectors(this.w, r).add(this.v);
          const vn = vel.x * nx + vel.y * ny + vel.z * nz;
          const target = (vn < -3 ? -rest * vn : 0) + Math.min(3, -d * 22);
          if (vn >= target) continue;
          im.set(nx, ny, nz); tmp.crossVectors(r, im); const k = 1 + tmp.dot(this.#invI(tmp.clone()));
          const jn = (target - vn) / k;
          if (vn < -2.2 && it === 0) this.onHit(-vn, ny ? 'floor' : 'wall', wx, wy, wz);
          this.v.addScaledVector(im, jn); this.w.add(this.#invI(tmp.multiplyScalar(jn)));
          vel.crossVectors(this.w, r).add(this.v); const v2 = vel.x * nx + vel.y * ny + vel.z * nz;
          im.set(vel.x - v2 * nx, vel.y - v2 * ny, vel.z - v2 * nz); const vt = im.length();
          if (vt > 1e-4) {
            im.divideScalar(vt); tmp.crossVectors(r, im); const kt = 1 + tmp.dot(this.#invI(tmp.clone())), jt = -Math.min(vt / kt, mu * jn);
            this.v.addScaledVector(im, jt); this.w.add(this.#invI(tmp.multiplyScalar(jt)));
          }
        }
      }
      this.p.addScaledVector(this.v, h);
      const l = this.w.length(); if (l > 1e-6) this.q.premultiply(new Quaternion().setFromAxisAngle(tmp.copy(this.w).divideScalar(l), l * h)).normalize();
      const lean = tmp.set(0, 1, 0).applyQuaternion(this.q).z;      // never let it land on its face
      if (lean > -0.06 && this.p.y < FLOOR_Y + 6) this.w.x -= (lean + 0.06) * 95 * h;
      const roll = tmp.set(1, 0, 0).applyQuaternion(this.q).y; if (this.p.y < FLOOR_Y + 9) this.w.z -= roll * 26 * h;
      this.w.multiplyScalar(1 - 0.5 * h);
      this.calm = this.t > 0.4 && this.v.lengthSq() < 0.5 && this.w.lengthSq() < 0.05 ? this.calm + h : 0;
      if (this.calm > 0.25) { this.rest = true; return; }
    }
  }
}

/**
 * Loose string. Speeds are kept as speeds, so slow motion and uneven frames change nothing.
 * Every push that only keeps things apart (nails, floor, tight bends) moves the string without
 * throwing it, and cloth-like losses inside the cord mean it can only ever calm down.
 */
export class Loose {
  constructor(points, count) {
    let len = 0; for (let i = 3; i < count * 3; i += 3) len += Math.hypot(points[i] - points[i - 3], points[i + 1] - points[i - 2], points[i + 2] - points[i - 1]);
    const m = Math.max(10, Math.min(400, Math.round(len / 0.125))); this.m = m;
    this.p = resample(points, count, m); this.v = new Float32Array(m * 3); this.q = new Float32Array(m * 3); this.n = new Float32Array(m * 3); this.f = new Float32Array(m);
    this.seg = this.seg0 = len / (m - 1); this.t = 0; this.calm = 0; this.still = false; this.lifting = false; this.top = 0;
  }
  /** opts: ends S and E, nails still in the wall, box = the picture, drag per second, grip on nails. */
  step(dt, { S, E, nails, box = null, drag = 3.4, grip = 0.06, meet = null, slack = 0, side = 0 }) {
    if (!(dt > 0)) return;
    const { m, p, v, q, seg } = this, n = Math.max(1, Math.ceil(dt * 600 - 1e-6)), h = dt / n, last = (m - 1) * 3, rc = SHANK + ROPE_R;
    const S0 = [p[0], p[1], p[2]], E0 = [p[last], p[last + 1], p[last + 2]], keep = Math.exp(-drag * h), bend = seg * 5 * 0.8, blend = 1 - Math.exp(-90 * h), nor = this.n, rub = this.f;
    for (let c = 0; c < 3; c++) { v[c] = (S[c] - S0[c]) / dt; v[last + c] = (E[c] - E0[c]) / dt; }
    let fast = 0;
    for (let s = 1; s <= n; s++) {
      this.t += h; q.set(p); rub.fill(0);
      for (let i = 3; i < last; i += 3) { v[i] *= keep; v[i + 1] = (v[i + 1] - G * h) * keep; v[i + 2] *= keep; p[i] += v[i] * h; p[i + 1] += v[i + 1] * h; p[i + 2] += v[i + 2] * h; }
      for (let c = 0; c < 3; c++) { p[c] = S0[c] + ((S[c] - S0[c]) * s) / n; p[last + c] = E0[c] + ((E[c] - E0[c]) * s) / n; }
      // a push that must not become speed: move the point and where it came from together
      const push = (i, x, y, z) => { p[i] += x; p[i + 1] += y; p[i + 2] += z; q[i] += x; q[i + 1] += y; q[i + 2] += z; };
      const out = (i, x, y, z) => { p[i] += x; p[i + 1] += y; p[i + 2] += z; };          // contact: its speed along the surface normal is dropped below
      const touch = (i, x, y, z, mu) => { nor[i] = x; nor[i + 1] = y; nor[i + 2] = z; rub[i / 3] = mu; };
      for (let it = 0; it < 4; it++) {
        for (let k = 0; k < m - 1; k++) {
          const i = (it & 1 ? m - 2 - k : k) * 3, j = i + 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
          const wi = i ? 1 : 0, wj = j < last ? 1 : 0, f = (d - seg) / d / Math.max(1, wi + wj);
          p[i] += dx * f * wi; p[i + 1] += dy * f * wi; p[i + 2] += dz * f * wi; p[j] -= dx * f * wj; p[j + 1] -= dy * f * wj; p[j + 2] -= dz * f * wj;
        }
        for (let i = 0; i + 15 <= last; i += 3) { // cord has body: it will not fold flat
          const j = i + 15, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (d >= bend) continue;
          const f = Math.min((bend - d) * 0.04, 0.002) / d; if (i) out(i, -dx * f, -dy * f, -dz * f); if (j < last) out(j, dx * f, dy * f, dz * f);
        }
        for (let i = 3; i < last; i += 3) for (const o of nails) {
          const dx = p[i] - o.x, dy = p[i + 1] - o.y, d = Math.hypot(dx, dy) || 1e-4; if (d >= rc || p[i + 2] >= HEAD_Z) continue;
          out(i, (dx / d) * (rc - d), (dy / d) * (rc - d), 0); touch(i, dx / d, dy / d, 0, grip);
        }
      }
      // Cord does not stretch: nothing on it can be further from an end than the cord between them.
      const within = (i, x, y, z, far) => { const dx = p[i] - x, dy = p[i + 1] - y, dz = z === null ? 0 : p[i + 2] - z, d = Math.hypot(dx, dy, dz); if (d <= far) return; const f = (d - far) / d; p[i] -= dx * f; p[i + 1] -= dy * f; p[i + 2] -= dz * f; };
      for (let k = 1; k < m - 1; k++) {
        const i = k * 3; within(i, p[0], p[1], p[2], k * seg); within(i, p[last], p[last + 1], p[last + 2], (m - 1 - k) * seg);
        if (meet && slack < 0.25) { const along = (side ? m - 1 - k : k) * seg; if (along < meet[2] + slack) within(i, meet[0], meet[1], null, meet[2] + slack * 3 - along + 0.01); }
      }
      for (let i = 3; i < last; i += 3) {
        const low = FLOOR_Y + ROPE_R - p[i + 1]; if (low > 0) { out(i, 0, low, 0); touch(i, 0, 1, 0, 0.12); }
        const back = (p[i + 1] < FLOOR_Y + SKIRT_H ? SKIRT_D : 0) + ROPE_R + 0.02 - p[i + 2]; if (back > 0) { out(i, 0, 0, back); if (!rub[i / 3]) touch(i, 0, 0, 1, 0.02); }
        if (box && i > 9 && i < last - 9) { // it lies on the front of the picture
          V.set(p[i], p[i + 1], p[i + 2]).sub(box.p).applyQuaternion(box.qi);
          if (Math.abs(V.x) < FRAME.w / 2 + 0.1 && Math.abs(V.y) < FRAME.h / 2 + 0.05 && V.z > -0.3 && V.z < 0.45) { const lift = Math.min(0.45 - V.z, 0.05); V.set(0, 0, 1).applyQuaternion(box.q); out(i, V.x * lift, V.y * lift, V.z * lift); touch(i, V.x, V.y, V.z, 0.05); }
        }
        if (this.lifting) for (const o of nails) { // a last snag rides up and over the nail head
          const d = Math.hypot(p[i] - o.x, p[i + 1] - o.y); if (d < 0.85 && p[i + 2] < HEAD_Z + 0.2) push(i, 0, 0, 14 * h);
        }
      }
      fast = 0;
      for (let i = 3; i < last; i += 3) {
        let x = (p[i] - q[i]) / h, y = (p[i + 1] - q[i + 1]) / h, z = (p[i + 2] - q[i + 2]) / h; const mu = rub[i / 3];
        if (mu) { const into = x * nor[i] + y * nor[i + 1] + z * nor[i + 2]; x -= into * nor[i]; y -= into * nor[i + 1]; z -= into * nor[i + 2]; const k = 1 - mu; x *= k; y *= k; z *= k; }
        if (y > 20) y = 20 + (y - 20) * 0.2; const sp = Math.hypot(x, y, z), cap = sp > 75 ? 75 / sp : 1; v[i] = x * cap; v[i + 1] = y * cap; v[i + 2] = z * cap; if (sp > fast) fast = sp;
      }
      // fibres rubbing on fibres: neighbours drag each other along, which kills whip and jitter
      for (let dir = 0; dir < 2; dir++) for (let k = 1; k < m - 1; k++) { const i = (dir ? m - 1 - k : k) * 3; for (let c = 0; c < 3; c++) v[i + c] += ((v[i + c - 3] + v[i + c + 3]) / 2 - v[i + c]) * blend; }
    }
    let real = 0; for (let i = 3; i <= last; i += 3) real += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2], p[i + 2] - p[i - 1]); this.stretch = real / (seg * (m - 1));
    this.top = fast; const ends = Math.hypot(v[0], v[1], v[2]) + Math.hypot(v[last], v[last + 1], v[last + 2]);
    this.calm = this.t > 0.6 && fast < 0.5 && ends < 0.05 ? this.calm + dt : 0; if (this.calm > 0.35 || this.t > 9) this.still = true;
  }
  /** Still caught on something? Only ever consulted to tidy up a fall already decided. */
  caught(nails) {
    for (let i = 0; i < this.m * 3; i += 3) for (const q of nails) if (Math.hypot(this.p[i] - q.x, this.p[i + 1] - q.y) < 0.5 && this.p[i + 2] < HEAD_Z) return true;
    return false;
  }
  smooth() {
    const { p, m } = this, out = (this.out ??= new Float32Array(m * 3)), t = (this.tmp ??= new Float32Array(m * 3)); t.set(p); out.set(p);
    for (let k = 0; k < 2; k++) { for (let i = 3; i < (m - 1) * 3; i++) out[i] = t[i] * 0.5 + (t[i - 3] + t[i + 3]) * 0.25; t.set(out); }
    return out;
  }
}

/** Strands lie over one another instead of through: crossing cords are eased apart, away from the wall. */
export function layer(parts) {
  const P = [], need = ROPE_R * 1.9;
  parts.forEach((a, part) => { const free = a instanceof Loose, arr = free ? a.p : a, n = arr.length / 3; for (let i = 0; i < n; i += 2) P.push({ arr, i: i * 3, x: arr[i * 3], y: arr[i * 3 + 1], free: free && i > 2 && i < n - 3, at: P.length, part }); });
  const order = P.slice().sort((a, b) => a.x - b.x);
  for (let a = 0; a < order.length; a++) for (let b = a + 1; b < order.length && order[b].x - order[a].x < need; b++) {
    const A = order[a], B = order[b]; if (Math.abs(A.at - B.at) < 5 || !(A.free || B.free)) continue; const dy = A.y - B.y; if (dy > need || dy < -need) continue;
    const d2 = (A.x - B.x) ** 2 + dy * dy; if (d2 >= need * need) continue; const za = A.arr[A.i + 2], zb = B.arr[B.i + 2], gap = Math.sqrt(need * need - d2) - Math.abs(za - zb); if (gap <= 0) continue;
    const up = za > zb || (za === zb && A.at > B.at) ? A : B, dn = up === A ? B : A, g = Math.min(gap * 0.25, 0.012);
    if (up.free) { up.arr[up.i + 2] += g; if (up.arr[up.i + 5] !== undefined) up.arr[up.i + 5] += g * 0.5; up.arr[up.i - 1] += g * 0.5; } else if (dn.free) dn.arr[dn.i + 2] = Math.max(ROPE_R + 0.02, dn.arr[dn.i + 2] - g);
  }
}
const V = new Vector3();

export function resample(points, count, m) {
  const acc = new Float32Array(count), out = new Float32Array(m * 3);
  for (let i = 1; i < count; i++) acc[i] = acc[i - 1] + Math.hypot(points[i * 3] - points[i * 3 - 3], points[i * 3 + 1] - points[i * 3 - 2], points[i * 3 + 2] - points[i * 3 - 1]);
  for (let i = 0, k = 0; i < m; i++) {
    const s = (i / (m - 1)) * acc[count - 1]; while (k < count - 2 && acc[k + 1] < s) k++;
    const t = (s - acc[k]) / Math.max(1e-6, acc[k + 1] - acc[k]);
    for (let c = 0; c < 3; c++) out[i * 3 + c] = points[k * 3 + c] + (points[k * 3 + 3 + c] - points[k * 3 + c]) * t;
  }
  return out;
}
