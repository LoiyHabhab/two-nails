// The taut string: the shortest curve in the same winding class as a word.
// Combinatorial, so the drawn rope can never disagree with the algebra.
//
// Every nail owns a vertical line, split into the half above it (a letter) and
// the half below it (no letter). A word therefore names a sequence of
// half-lines ("doors"). The shortest path through the doors is a convex
// problem; the doors it leans on become arcs round the nail, joined by tangents.
import { reduce, nailOf } from './word.js';

const TAU = Math.PI * 2;
const norm = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a <= -Math.PI ? a + TAU : a; };

function doorsFor(word, start, end, nails) {
  const sorted = [...nails].sort((a, b) => a.x - b.x);
  const index = new Map(sorted.map((n, i) => [n.id, i]));
  const slab = (x) => { let i = 0; while (i < sorted.length && x >= sorted[i].x) i++; return i; };
  const doors = [];
  let at = slab(start.x);                       // slab i lies left of nail i
  const walk = (to) => {
    while (at < to) doors.push({ n: sorted[at++], up: false, right: true });
    while (at > to) doors.push({ n: sorted[--at], up: false, right: false });
  };
  [...word].forEach((c, letter) => {
    const i = index.get(nailOf(c)), right = c === nailOf(c);
    walk(right ? i : i + 1);
    doors.push({ n: sorted[i], up: true, right, letter });
    at = right ? i + 1 : i;
  });
  walk(slab(end.x));
  for (const d of doors) {
    d.s = d.up === d.right ? 1 : -1;            // +1 clockwise, -1 anticlockwise
    d.heading = d.right ? 0 : Math.PI;
  }
  return doors;
}

function solveDoors(doors, start, end, r) {
  const lim = (d, y) => (d.up ? Math.max(y, d.n.y + r) : Math.min(y, d.n.y - r));
  for (const d of doors) d.y = lim(d, d.n.y);
  for (let it = 0; it < 400; it++) {
    let moved = 0;
    for (let k = 0; k < doors.length; k++) {
      const d = doors[k];
      const ax = k ? doors[k - 1].n.x : start.x, ay = k ? doors[k - 1].y : start.y;
      const last = k === doors.length - 1;
      const bx = last ? end.x : doors[k + 1].n.x, by = last ? end.y : doors[k + 1].y;
      const p = Math.abs(d.n.x - ax), q = Math.abs(bx - d.n.x);
      const y = lim(d, p + q < 1e-9 ? (ay + by) / 2 : ay + ((by - ay) * p) / (p + q));
      moved = Math.max(moved, Math.abs(y - d.y));
      d.y = y;
    }
    if (moved < 1e-6) break;
  }
  for (const d of doors) d.on = Math.abs(d.y - (d.up ? d.n.y + r : d.n.y - r)) < 1e-4;
}

/** Heading of the tangent from oriented circle p to oriented circle q. */
function tangent(p, q) {
  const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-9;
  const k = (p.rOut * p.s - q.rIn * q.s) / d;
  return Math.atan2(dy, dx) - Math.asin(Math.max(-1, Math.min(1, k)));
}

/**
 * @returns {{contacts, length, start, end, headings}} the taut curve.
 * opts.r0 radius of the first layer, opts.gap growth per layer, opts.coil its limit.
 */
export function taut(word, start, end, nails, { r0 = 0.3, gap = 0.2, coil = 0.8 } = {}) {
  const doors = doorsFor(reduce(word), start, end, nails);
  solveDoors(doors, start, end, r0);
  const S = { x: start.x, y: start.y, rIn: 0, rOut: 0, s: 1 };
  const E = { x: end.x, y: end.y, rIn: 0, rOut: 0, s: 1 };
  let contacts = [], headings = [];
  const seen = new Set();
  for (let pass = 0; pass < 24; pass++) {
    contacts = [];
    for (let k = 0; k < doors.length; k++) {
      const d = doors[k];
      if (!d.on) continue;
      const c = contacts[contacts.length - 1];
      if (c && c.last === k - 1 && c.n === d.n && c.s === d.s) { c.last = k; c.count++; }
      else contacts.push({ n: d.n, x: d.n.x, y: d.n.y, s: d.s, first: k, last: k, count: 1 });
    }
    const used = new Map();
    for (const c of contacts) {
      c.layer = used.get(c.n) ?? 0;
      c.turns = (c.count - 1) / 2;
      used.set(c.n, c.layer + 1 + Math.ceil(c.turns));
    }
    for (const c of contacts) {                   // big coils pack tighter
      const g = Math.min(gap, coil / used.get(c.n));
      c.rIn = r0 + g * c.layer;
      c.rOut = c.rIn + g * c.turns;
    }
    const chain = [S, ...contacts, E];
    headings = [];
    for (let i = 1; i < chain.length; i++) headings.push(tangent(chain[i - 1], chain[i]));

    let change = false;
    // A nail the straight run would cut through must become a contact.
    for (let i = 0; i < headings.length; i++) {
      const from = i ? contacts[i - 1].last + 1 : 0;
      const to = i < contacts.length ? contacts[i].first : doors.length;
      const p = chain[i], h = headings[i], nx = -Math.sin(h), ny = Math.cos(h);
      const px = p.x + nx * p.rOut * p.s, py = p.y + ny * p.rOut * p.s;
      let worst = -1, deep = 1e-6;
      for (let k = from; k < to; k++) {
        const d = doors[k], r = r0;
        const clear = ((px - d.n.x) * nx + (py - d.n.y) * ny) * d.s;
        if (r - clear > deep) { deep = r - clear; worst = k; }
      }
      if (worst >= 0 && !seen.has(worst)) { doors[worst].on = true; seen.add(worst); change = true; }
    }
    // A contact that would bend the string outwards is not touching.
    let drop = null, least = 1e-7;
    contacts.forEach((c, i) => {
      const a = norm((headings[i] - doors[c.first].heading) * c.s);
      const b = norm((doors[c.last].heading - headings[i + 1]) * c.s);
      c.before = a; c.sweep = a + b + Math.PI * (c.count - 1);
      if (c.sweep < least) { least = c.sweep; drop = c; }
    });
    if (drop && !change) { for (let k = drop.first; k <= drop.last; k++) doors[k].on = false; change = true; }
    if (!change) break;
  }
  for (const c of contacts) c.letters = doors.slice(c.first, c.last + 1).filter((d) => d.up).map((d) => d.letter);
  const chain = [S, ...contacts, E];
  let length = 0;
  const runs = headings.map((h, i) => {
    const p = chain[i], q = chain[i + 1], nx = -Math.sin(h), ny = Math.cos(h);
    const a = { x: p.x + nx * p.rOut * p.s, y: p.y + ny * p.rOut * p.s };
    const b = { x: q.x + nx * q.rIn * q.s, y: q.y + ny * q.rIn * q.s };
    length += Math.hypot(b.x - a.x, b.y - a.y);
    return { a, b, h };
  });
  for (const c of contacts) length += Math.max(0, c.sweep) * (c.rIn + c.rOut) / 2;
  return { contacts, runs, headings, length, start, end };
}

/** Points along the curve: {x, y, layer, nail}. layer drives depth along the nail. */
export function samplePath(path, step = 0.12) {
  const pts = [];
  const put = (x, y, layer, nail, contact = -1) => pts.push({ x, y, layer, nail, contact });
  path.runs.forEach(({ a, b, h }, i) => {
    const prev = path.contacts[i - 1], next = path.contacts[i];
    const la = prev ? prev.layer + prev.turns : null, lb = next ? next.layer : null;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n;
      const layer = la === null && lb === null ? null
        : la === null ? { from: null, to: lb, t } : { from: la, to: lb, t };
      put(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, layer, null);
    }
    if (!next || next.sweep <= 0) return;
    const m = Math.max(2, Math.ceil((next.sweep * next.rIn) / step), Math.ceil(next.sweep / 0.3));
    for (let k = 1; k <= m; k++) {
      const t = k / m, ang = h - next.s * next.sweep * t + (Math.PI / 2) * next.s;
      const r = next.rIn + (next.rOut - next.rIn) * t;
      const l = next.layer + next.turns * t;
      put(next.x + Math.cos(ang) * r, next.y + Math.sin(ang) * r, { from: l, to: l, t: 0 }, next.n.id, i);
    }
  });
  return pts;
}
