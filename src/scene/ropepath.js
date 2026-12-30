// Turn the flat taut curve into a cord with thickness: strands stack along the
// nail's shank, and wherever two strands cross, one is lifted over the other.
import { taut, samplePath } from '../core/taut.js';
import { SHANK } from './nails.js';

export const ROPE_R = 0.112;
export const WRAP = { r0: SHANK + ROPE_R, gap: 0.05, coil: 0.3 };
export const EYE_Z = 0.36, BASE_Z = 0.34, STACK = 0.215;

export function cord(word, S, E, nails, { zE = EYE_Z, sag = 0, step = 0.11, spare = 0, sway = 0 } = {}) {
  const path = taut(word, S, E, nails, WRAP), p = samplePath(path, step), n = p.length;
  const layers = Math.max(1, ...path.contacts.map((c) => c.layer + 1 + c.turns)), dz = Math.min(STACK, 0.98 / layers);
  const zl = (l, end) => (l === null ? end : BASE_Z + l * dz);
  const z = new Float32Array(n), free = new Float32Array(n);
  const total = path.length;
  for (let i = 0; i < n; i++) {
    const l = p[i].layer;
    if (l === null) { const t = i / (n - 1); z[i] = EYE_Z + (zE - EYE_Z) * t; free[i] = 4 * t * (1 - t); continue; }
    const a = l.from === null ? EYE_Z : zl(l.from, 0), b = l.to === null ? zE : zl(l.to, 0);
    z[i] = a + (b - a) * (l.t * l.t * (3 - 2 * l.t)); free[i] = 4 * l.t * (1 - l.t);
  }
  // crossings
  const need = ROPE_R * 2.02, push = new Float32Array(n), skip = Math.ceil(0.5 / step);
  for (let pass = 0; pass < 5; pass++) {
    push.fill(0); let any = false;
    for (let i = 0; i < n; i++) for (let j = i + skip; j < n; j++) {
      const dx = p[i].x - p[j].x; if (dx > need || dx < -need) continue;
      const dy = p[i].y - p[j].y, d2 = dx * dx + dy * dy; if (d2 >= need * need) continue;
      const want = Math.sqrt(need * need - d2), d = z[j] - z[i], lack = want - Math.abs(d); if (lack <= 0) continue;
      const s = d >= 0 ? 1 : -1; any = true;
      push[j] = s > 0 ? Math.max(push[j], lack * 0.62) : Math.min(push[j], -lack * 0.38);
      push[i] = s > 0 ? Math.min(push[i], -lack * 0.38) : Math.max(push[i], lack * 0.62);
    }
    if (!any) break;
    const W = Math.ceil(0.55 / step);
    for (let i = 0; i < n; i++) if (push[i]) for (let k = -W; k <= W; k++) {
      const o = i + k; if (o < 1 || o > n - 2) continue;
      const f = push[i] * (0.5 + 0.5 * Math.cos((k / (W + 1)) * Math.PI)) * 0.34; z[o] += f;
    }
    for (let i = 0; i < n; i++) z[i] = Math.max(ROPE_R + 0.03, z[i]);
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[i * 3] = p[i].x; out[i * 3 + 1] = p[i].y - sag * free[i]; out[i * 3 + 2] = z[i]; }
  if (spare > 0.5 && path.contacts.length) return dangle({ points: out, count: n, path, length: total }, spare, sway, nails);
  return { points: out, count: n, path, length: total };
}

/** String the nails would not let through: loose bights hanging in front of the nail. */
function dangle(c, spare, sway, nails) {
  const { points: p, count: n } = c, hook = c.path.contacts[c.path.contacts.length >> 1], loops = Math.max(1, Math.round(spare / 5.2)), h = spare / loops / 2.12;
  let at = 1, best = 1e9; // leave from the underside of that nail
  for (let i = 1; i < n - 1; i++) { const d = Math.hypot(p[i * 3] - hook.x, p[i * 3 + 1] - (hook.y - hook.rIn)); if (d < best) { best = d; at = i; } }
  const extra = [], K = 34, X = p[at * 3], Y = p[at * 3 + 1], Z = p[at * 3 + 2];
  for (let l = 0; l < loops; l++) {
    const side = (l % 2 ? 1 : -1) * (0.30 + 0.24 * (l >> 1)), deep = h * (1 - 0.10 * (l % 3) + 0.10 * ((loops - 1) / 2 > l ? 0.5 : -0.5));
    for (let k = l ? 1 : 0; k <= K; k++) {
      const t = k / K, u = Math.sin(Math.PI * t), dir = side * (t < 0.5 ? -1 : 1), body = Math.min(1, u * 2.2), d = deep * u ** 0.62;
      extra.push(X + side * 0.8 * body + dir * 0.36 * Math.sin(2 * Math.PI * Math.min(t, 1 - t)) * 0.9 + sway * d * 0.06, Y - d, Z + (0.55 + 0.13 * l) * body);
    }
  }
  const out = new Float32Array(n * 3 + extra.length); out.set(p.subarray(0, at * 3 + 3)); out.set(extra, at * 3 + 3); out.set(p.subarray(at * 3 + 3), at * 3 + 3 + extra.length);
  return { points: out, count: n + extra.length / 3, path: c.path, length: c.length + spare };
}
