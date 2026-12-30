// Turn the flat taut curve into a cord with thickness: strands stack along the
// nail's shank, and wherever two strands cross, one is lifted over the other.
import { taut, samplePath } from '../core/taut.js';
import { SHANK } from './nails.js';

export const ROPE_R = 0.112;
export const WRAP = { r0: SHANK + ROPE_R, gap: 0.05, coil: 0.3 };
export const EYE_Z = 0.36, BASE_Z = 0.34, STACK = 0.215;

export function cord(word, S, E, nails, { zE = EYE_Z, sag = 0, step = 0.11 } = {}) {
  const path = taut(word, S, E, nails, WRAP), p = samplePath(path, (step = Math.max(step, path.length / 430))), n = p.length;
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
  return { points: out, count: n, path, length: total, contact: p.map((q) => q.contact) };
}

