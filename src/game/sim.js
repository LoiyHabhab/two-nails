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
    Object.assign(this, { word, nails, x: 0, y: 0, th: 0, vx: 0, vy: 0, w: 0, run: 0, tl: 0, tr: 0 }, from);
    if (this.left === undefined) { const [S, E] = this.eyes(), p = taut(word, S, E, nails, WRAP), [l, r] = reach(p); this.left = l + 0.06; this.right = r + 0.06; }
  }
  eyes() { return [eye(-1, this.x, this.y, this.th), eye(1, this.x, this.y, this.th)]; }
  step(dt) {
    const n = 16, h = dt / n;
    for (let i = 0; i < n; i++) {
      const [S, E] = this.eyes(), p = taut(this.word, S, E, this.nails, WRAP);
      let fx = -0.7 * this.vx, fy = -G - 0.7 * this.vy, tq = -5 * this.w;
      const pull = (ring, len, limit, ux, uy) => {
        const over = len - limit; if (over <= 0) return 0;
        const rx = ring.x - this.x, ry = ring.y - this.y, rate = -((this.vx - this.w * ry) * ux + (this.vy + this.w * rx) * uy);
        const T = Math.max(0, 2600 * over + 30 * rate); fx += T * ux; fy += T * uy; tq += T * (rx * uy - ry * ux); return T;
      };
      const a = p.headings[0], b = p.headings.at(-1), [l0, r0, turn, first, last] = reach(p), g = this.grips;
      // as the picture swings the string rolls on or off the nail, and that length counts
      const needL = g ? l0 + rolled(p.contacts[first], p.headings[first], g[0], 1) : l0, needR = g ? r0 + rolled(p.contacts[last], p.headings[last + 1], g[1], -1) : r0; this.span = [needL, needR];
      const tl = this.tl = pull(S, needL, this.left, Math.cos(a), Math.sin(a));
      const tr = this.tr = pull(E, needR, this.right, -Math.cos(b), -Math.sin(b));
      if (this.run > 0) {
        const grip = Math.exp(MU * turn), hold = 12 * (grip - 1), hi = Math.max(tl, tr), lo = Math.min(tl, tr);
        const d = Math.min(this.run, Math.max(0, hi - lo * grip - hold) * 0.12 * h, 14 * h);
        if (d > 0) { this.run -= d; if (tl > tr) { this.left += d; this.right -= d; } else { this.right += d; this.left -= d; } }
      }
      this.vx += fx * h; this.vy += fy * h; this.w += (tq / 6.7) * h;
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
      pose.left += rolled(f, path.headings[first], pose.grips[0], 1); pose.right += rolled(c, path.headings[last + 1], pose.grips[1], -1);
    }
  }
  if (anchors.length) { // a hopeless tangle snags before it can let the picture down to the floor
    const most = Math.max(...nails.map((n) => n.y)) - FLOOR_Y - 9.2; const low = Math.min(pose.left, pose.right); if (low + pose.run > most) { pose.run = Math.max(0, most - low); if (low > most) { if (pose.left < pose.right) pose.left = most; else pose.right = most; } }
  }
  return { left, nails, anchors, joints, hang: left ? new Hanging(left, nails, pose) : null };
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

/** The loose string, for looks. */
export class Loose {
  constructor(points, count) {
    let len = 0; for (let i = 3; i < count * 3; i += 3) len += Math.hypot(points[i] - points[i - 3], points[i + 1] - points[i - 2], points[i + 2] - points[i - 1]);
    const m = Math.max(10, Math.min(400, Math.round(len / 0.125))); this.m = m; this.p = resample(points, count, m); this.o = this.p.slice();
    let L = 0; for (let i = 3; i < m * 3; i += 3) L += Math.hypot(this.p[i] - this.p[i - 3], this.p[i + 1] - this.p[i - 2], this.p[i + 2] - this.p[i - 1]);
    this.seg = this.seg0 = L / (m - 1); this.t = 0; this.free = false; this.still = false; this.calm = 0;
  }
  step(dt, { S, E, nails, box = null, gravity = G }) {
    const { m, p, o, seg } = this, n = 14, h = dt / n, rc = SHANK + ROPE_R, last = (m - 1) * 3;
    const S0 = [p[0], p[1], p[2]], E0 = [p[last], p[last + 1], p[last + 2]], keep = Math.exp(-(this.t > 0.9 ? 3.2 : 1.1) * h), bend = seg * 5 * 0.8, was = this.t > 0.8 ? p.slice() : null;
    for (let s = 1; s <= n; s++) {
      this.t += h;
      for (let i = 3; i < last; i += 3) {
        const vx = (p[i] - o[i]) * keep, vy = (p[i + 1] - o[i + 1]) * keep, vz = (p[i + 2] - o[i + 2]) * keep;
        o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2];
        p[i] += vx; p[i + 1] += vy - gravity * h * h; p[i + 2] += vz;
      }
      for (let c = 0; c < 3; c++) { p[c] = S0[c] + ((S[c] - S0[c]) * s) / n; p[last + c] = E0[c] + ((E[c] - E0[c]) * s) / n; }
      for (let it = 0; it < 4; it++) {
        for (let k = 0; k < m - 1; k++) {
          const i = (it & 1 ? m - 2 - k : k) * 3, j = i + 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
          const wi = i ? 1 : 0, wj = j < last ? 1 : 0, f = (d - seg) / d / Math.max(1, wi + wj);
          p[i] += dx * f * wi; p[i + 1] += dy * f * wi; p[i + 2] += dz * f * wi; p[j] -= dx * f * wj; p[j + 1] -= dy * f * wj; p[j + 2] -= dz * f * wj;
        }
        for (let i = 0; i + 15 <= last; i += 3) { // cord has body: it will not fold flat
          const j = i + 15, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.hypot(dx, dy, dz) || 1e-6; if (d >= bend) continue;
          const f = ((bend - d) / d) * 0.12, a = i ? 1 : 0, b = j < last ? 1 : 0; p[i] -= dx * f * a; p[i + 1] -= dy * f * a; p[i + 2] -= dz * f * a; p[j] += dx * f * b; p[j + 1] += dy * f * b; p[j + 2] += dz * f * b;
        }
        for (let i = 3; i < last; i += 3) {
          if (!this.free) for (const q of nails) {
            const dx = p[i] - q.x, dy = p[i + 1] - q.y, d = dx * dx + dy * dy;
            if (d < rc * rc && p[i + 2] < HEAD_Z) { const l = Math.sqrt(d) || 1e-4; p[i] = q.x + (dx / l) * rc; p[i + 1] = q.y + (dy / l) * rc; }
          }
        }
      }
      for (let i = 3; i < last; i += 3) {
        if (p[i + 1] < FLOOR_Y + ROPE_R) { p[i + 1] = FLOOR_Y + ROPE_R; o[i] += (p[i] - o[i]) * 0.3; o[i + 2] += (p[i + 2] - o[i + 2]) * 0.3; o[i + 1] = p[i + 1]; }
        const wz = (p[i + 1] < FLOOR_Y + SKIRT_H ? SKIRT_D : 0) + ROPE_R + 0.02; if (p[i + 2] < wz) p[i + 2] = wz;
        if (box) { // keep it in front of the picture
          V.set(p[i], p[i + 1], p[i + 2]).sub(box.p).applyQuaternion(box.qi);
          if (Math.abs(V.x) < FRAME.w / 2 + 0.1 && Math.abs(V.y) < FRAME.h / 2 + 0.05 && V.z > -0.3 && V.z < 0.45) { V.z += (0.45 - V.z) * 0.5; V.applyQuaternion(box.q).add(box.p); p[i] = V.x; p[i + 1] = V.y; p[i + 2] = V.z; o[i] += (p[i] - o[i]) * 0.1; }
        }
      }
    }
    if (was) this.#settle(was, dt);
  }
  #settle(was, dt) {
    let far = 0; for (let i = 0; i < was.length; i++) far = Math.max(far, Math.abs(this.p[i] - was[i]));
    this.calm = far < 0.25 * dt ? this.calm + dt : 0; if (this.calm > 0.3 || this.t > 9) this.still = true;
  }
  /** Still caught on something? Only ever consulted to tidy up a fall already decided. */
  caught(nails) {
    for (let i = 0; i < this.m * 3; i += 3) for (const q of nails) if (Math.hypot(this.p[i] - q.x, this.p[i + 1] - q.y) < 0.5 && this.p[i + 2] < HEAD_Z) return true;
    return false;
  }
  smooth() {
    const { p, m } = this, out = (this.out ??= new Float32Array(m * 3)), t = (this.tmp ??= new Float32Array(m * 3)); t.set(p);
    for (let k = 0; k < 2; k++) { out.set(t); for (let i = 3; i < (m - 1) * 3; i++) out[i] = t[i] * 0.5 + (t[i - 3] + t[i + 3]) * 0.25; t.set(out); }
    return out;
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
