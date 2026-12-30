import { SOLUTIONS, idsOf, testsFor, satisfies } from '../core/rules.js';
import { inverse, nailOf } from '../core/word.js';

const Y = 5.9;
export const LAYOUT = { 1: [[0, Y]], 2: [[-1.9, Y], [1.9, Y]] };
export const NAMES = { a: 'red', b: 'blue', c: 'green', d: 'amber' };

export function makeLevel(rule, text) {
  const ids = idsOf(rule), par = SOLUTIONS[rule].length;
  return { rule, text, ids, par, nails: [...ids].map((id, i) => ({ id, x: LAYOUT[ids.length][i][0], y: LAYOUT[ids.length][i][1] })), tests: testsFor(rule, ids), solutions: par <= 6 ? allShortest(rule, ids, par) : [SOLUTIONS[rule]] };
}
function allShortest(rule, ids, len) {
  const letters = [...ids, ...ids.toUpperCase()], out = [];
  const go = (w) => { if (w.length === len) { if (satisfies(w, rule, ids)) out.push(w); return; } for (const c of letters) if (w.at(-1) !== inverse(c)) go(w + c); };
  go(''); return out;
}
/** What a hint should say next: unwind, wind this letter, or hook it on. */
export function nextStep(word, level) {
  if (level.guide) level = { solutions: [level.guide] };
  let best = null, n = -1;
  for (const s of level.solutions) { let k = 0; while (k < word.length && word[k] === s[k]) k++; if (k > n) { n = k; best = s; } }
  if (n < word.length) return { undo: true, nail: nailOf(word.at(-1)), letter: inverse(word.at(-1)) };
  if (n === best.length) return { hook: true };
  return { letter: best[n], nail: nailOf(best[n]) };
}
/** Two hands-on lessons: a nail holds the picture; with two, one is enough. The player does the pulling. */
export const LESSONS = [
  { ...makeLevel('a', 'Hang the picture on the nail.'), lesson: 1 },
  { ...makeLevel('ab', 'Now hang it over <b>both</b> nails.'), lesson: 2, guide: 'ab' },
];
export const LEVELS = [makeLevel('a|b', 'Trick hang: it must fall when <b>either nail</b> is pulled.')];
