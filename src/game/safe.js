// Safe Hands: the string is already wound; pull the nails that are not needed.
// Every puzzle is picked by the algebra, from a seed, so the same seed always gives the same run.
import { reduce, pull, falls, inverse } from '../core/word.js';
import { subsets } from '../core/rules.js';
import { taut } from '../core/taut.js';
import { NAMES } from './levels.js';

/** Wider than the main game, so the strands between the nails lie further apart. */
const LAYOUT = { 2: [[-1.9, 5.9], [1.9, 5.9]], 3: [[-2.6, 5.5], [0, 7.5], [2.6, 5.5]], 4: [[-3.3, 5.4], [-1.2, 7.5], [1.2, 7.5], [3.3, 5.4]] };
const nailsOf = (ids) => [...ids].map((id, i) => ({ id, x: LAYOUT[ids.length][i][0], y: LAYOUT[ids.length][i][1] }));

export const RUN_LENGTH = 5;
const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** How many nails can go, and which choices of that many leave the picture up. */
export function study(word, ids) {
  const safe = subsets(ids).filter((g) => !falls(word, g)), most = Math.max(...safe.map((g) => g.length)), all = subsets(ids).filter((g) => g.length === most);
  return { most, right: safe.filter((g) => g.length === most), odds: safe.filter((g) => g.length === most).length / all.length };
}
/**
 * As many turns one way as the other round every nail. Without this a player could keep any one
 * uneven nail and pull all the rest without reading the string, because an uneven nail never lets go.
 */
export const balanced = (word, ids) => [...ids].every((c) => [...word].reduce((n, x) => n + (x === c) - (x === c.toUpperCase()), 0) === 0);

const STEPS = [
  { ids: 'abc', turns: 6, take: 1, odds: [0.5, 0.7] },
  { ids: 'abc', turns: 8, take: 1, odds: [0.5, 0.7] },
  { ids: 'abcd', turns: 8, take: 2, odds: [0.5, 0.7] },
  { ids: 'abcd', turns: 8, take: 2, odds: [0.3, 0.5] },
  { ids: 'abcd', turns: 10, take: 2, odds: [0.3, 0.5] },
];
function find({ ids, turns, take, odds }, rnd) {
  for (;;) {
    const bag = [...ids, ...ids.toUpperCase()]; while (bag.length < turns) { const c = ids[Math.floor(rnd() * ids.length)]; bag.push(c, inverse(c)); }
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const w = bag.join(''); if (reduce(w) !== w || w[0] === inverse(w.at(-1))) continue;
    const s = study(w, ids); if (s.most === take && s.odds >= odds[0] && s.odds <= odds[1]) return w;
  }
}
/** Of a few equally hard windings, the one with the least string is the easiest to read. */
function clearest(step, rnd) {
  const nails = nailsOf(step.ids), size = (w) => taut(w, { x: -2.6, y: 3 }, { x: 2.6, y: 3 }, nails, { r0: 0.277, gap: 0.05, coil: 0.3 }).length.toFixed(1);   // rounded, then by name: every browser must choose the same one
  return [1, 2, 3, 4].map(() => find(step, rnd)).map((w) => [size(w), w]).sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1))[0][1];
}
function picture(word, ids, step) {
  const { most } = study(word, ids), nails = nailsOf(ids);
  return { id: 'safe:' + step, safe: true, step, word, start: word, ids, nails, take: most, par: word.length, tests: [], index: step, title: '', string: 99, text: `Take out <b>${most === 1 ? 'one nail' : `${['', '', 'two', 'three'][most]} nails`}</b>. Keep it up.` };
}
/** Five pictures, easy to hard. A first-timer opens with a winding of only three turns. */
export function makeRun(seed, first = false) {
  const rnd = random(seed), used = new Set(), fresh = (s) => { let w; do w = clearest(s, rnd); while (used.has(w)); used.add(w); return w; };   // never the same picture twice
  return STEPS.map((s, i) => (first && !i ? picture('abA', 'ab', 0) : picture(fresh(s), s.ids, i)));
}
/** The picture behind the home screen. */
export const DEMO = { ...picture('abAB', 'ab', 0), demo: true, take: 9 };
const list = (ids) => { const n = [...new Set(ids.toLowerCase())].sort().map((c) => NAMES[c]); return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0]; };
/** In words: what happened when nail `id` came out of a string that was holding as `left`. */
export function because(left, id) {
  const after = pull(left, id), up = (s) => s[0].toUpperCase() + s.slice(1); if (after) return `Safe. ${up(list(after))} still ${new Set(after.toLowerCase()).size > 1 ? 'hold' : 'holds'} it.`;
  const rest = [...left.toLowerCase()].filter((c) => c !== id).join(''); return rest ? `Without ${NAMES[id]}, the turns on ${list(rest)} undo each other.` : `${up(NAMES[id])} was the only nail still holding it.`;
}
export const runStars = (saved) => (saved >= RUN_LENGTH ? 3 : saved >= 3 ? 2 : 1);
