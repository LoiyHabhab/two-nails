// The algebra. This file, and nothing else, decides whether a picture falls.
// A winding is a word: 'a' = clockwise round nail a, 'A' = anticlockwise.

export const inverse = (c) => (c >= 'a' ? c.toUpperCase() : c.toLowerCase());
export const nailOf = (c) => c.toLowerCase();

/** Cancel neighbouring opposites (aA, Aa) until none are left. */
export function reduce(word) {
  const out = [];
  for (const c of word) {
    if (out.length && out[out.length - 1] === inverse(c)) out.pop();
    else out.push(c);
  }
  return out.join('');
}

/** Pull nails: delete every letter that belongs to them, then cancel. */
export function pull(word, nails) {
  const gone = new Set(nails);
  let kept = '';
  for (const c of word) if (!gone.has(nailOf(c))) kept += c;
  return reduce(kept);
}

/** Which turns are still holding after a pull: their positions in the word. */
export function survivors(word, nails) {
  const out = [];
  [...word].forEach((c, i) => { if (nails.includes(nailOf(c))) return; if (out.length && word[out.at(-1)] === inverse(c)) out.pop(); else out.push(i); });
  return out;
}

/** Does the picture fall once these nails are gone? */
export const falls = (word, nails = '') => pull(word, nails) === '';

/**
 * Letters produced when a point moves p -> q: signed crossings of the ray
 * going straight up from each nail, in the order they are met.
 * Half-open test, so a point resting exactly on a ray is counted once.
 */
export function crossings(p, q, nails) {
  const hits = [];
  for (const n of nails) {
    const before = p.x < n.x, after = q.x < n.x;
    if (before === after) continue;
    const t = (n.x - p.x) / (q.x - p.x);
    if (p.y + t * (q.y - p.y) > n.y) hits.push({ t, c: before ? n.id : n.id.toUpperCase() });
  }
  hits.sort((u, v) => u.t - v.t);
  return hits.map((h) => h.c).join('');
}

/** The full, unreduced word of a polyline. */
export function wordOfPath(points, nails) {
  let w = '';
  for (let i = 1; i < points.length; i++) w += crossings(points[i - 1], points[i], nails);
  return w;
}
