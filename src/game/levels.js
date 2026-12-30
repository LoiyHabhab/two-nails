import { SOLUTIONS, idsOf, testsFor, satisfies } from '../core/rules.js';
import { inverse, nailOf } from '../core/word.js';
import { taut } from '../core/taut.js';

export const NAMES = { a: 'red', b: 'blue', c: 'green', d: 'amber' };
/** Nails sit in an arch, far enough apart for a finger to pass between them. */
export const LAYOUT = {
  1: [[0, 5.9]], 2: [[-1.9, 5.9], [1.9, 5.9]], 3: [[-2.35, 5.5], [0, 7.0], [2.35, 5.5]], 4: [[-2.95, 5.45], [-1.0, 7.0], [1.0, 7.0], [2.95, 5.45]],
};
const RINGS = [{ x: -2.6, y: 3 }, { x: 2.6, y: 3 }], WIND = { r0: 0.277, gap: 0.05, coil: 0.3 };

export function makeLevel(rule, title, text) {
  const ids = idsOf(rule), par = SOLUTIONS[rule].length, nails = [...ids].map((id, i) => ({ id, x: LAYOUT[ids.length][i][0], y: LAYOUT[ids.length][i][1] }));
  const length = taut(SOLUTIONS[rule], ...RINGS, nails, WIND).length;
  let known;
  return { rule, title, text, ids, par, nails, tests: testsFor(rule, ids), string: Math.max(30, length * 1.3 + 3),
    get solutions() { return (known ??= par <= 6 && ids.length < 4 ? allShortest(rule, ids, par) : [SOLUTIONS[rule]]); } };
}
function allShortest(rule, ids, len) {
  const letters = [...ids, ...ids.toUpperCase()], out = [];
  const go = (w) => { if (w.length === len) { if (satisfies(w, rule, ids)) out.push(w); return; } for (const c of letters) if (w.at(-1) !== inverse(c)) go(w + c); };
  go(''); return out;
}
/** What a hint should say next: unwind, wind this letter, or hook it on. */
export function nextStep(word, level) {
  const solutions = level.guide ? [level.guide] : level.solutions; let best = null, n = -1;
  for (const s of solutions) { let k = 0; while (k < word.length && word[k] === s[k]) k++; if (k > n) { n = k; best = s; } }
  if (n < word.length) return { undo: true, nail: nailOf(word.at(-1)), letter: inverse(word.at(-1)) };
  if (n === best.length) return { hook: true };
  return { letter: best[n], nail: nailOf(best[n]) };
}

/** Two hands-on lessons: a nail holds the picture; with two, one is enough. The player does the pulling. */
export const LESSONS = [
  { ...makeLevel('a', '', 'Hang the picture on the nail.'), lesson: 1 },
  { ...makeLevel('ab', '', 'Now hang it over <b>both</b> nails.'), lesson: 2, guide: 'ab' },
];
// Ordered by hand: each new idea arrives with a short winding before the long ones ask for it.
export const LEVELS = [
  ['a|b', 'The trick', 'Trick hang: it must fall when <b>either nail</b> is pulled.'],
  ['abc', 'Safety first', 'It must hold until <b>all three</b> nails are out.'],
  ['ac|bc', 'Green light', 'It falls when <b>green</b> and <b>one other</b> are out.'],
  ['ab|ac|bc', 'Two strikes', 'One nail out, it holds. <b>Any two</b> out, it falls.'],
  ['b|ac', 'Blue is special', 'It falls when <b>blue</b> goes, or <b>red and green</b> together.'],
  ['abcd', 'Belt and braces', 'It must hold until <b>all four</b> nails are out.'],
  ['acd|bcd', 'Plus one', 'It falls when <b>green and amber</b> are out, plus <b>red or blue</b>.'],
  ['abd|acd|bcd', 'Amber alert', 'It falls when <b>amber</b> and <b>any two others</b> are out.'],
  ['bd|acd', 'Side door', 'It falls when <b>amber</b> goes with <b>blue</b>, or with <b>red and green</b>.'],
  ['abc|abd|acd|bcd', 'Three strikes', 'Two nails out, it holds. <b>Any three</b> out, it falls.'],
  ['ac|bc|ad|bd', 'Two teams', 'It falls when you lose <b>one of red, blue</b> and <b>one of green, amber</b>.'],
  ['bc|ad', 'Partners', 'It falls when <b>blue and green</b> go, or <b>red and amber</b>.'],
  ['ac|bc|bd', 'Chain', 'It falls when <b>two neighbours in the chain</b> go: red, green, blue, amber.'],
  ['b|acd', 'One against three', 'It falls when <b>blue</b> goes, or <b>the other three</b> together.'],
  ['bc|bd|acd', 'Blue’s friends', 'It falls when <b>blue</b> goes with <b>green or amber</b>, or when <b>the other three</b> go.'],
  ['bc|abd|acd', 'Short cut', 'It falls when <b>blue and green</b> go, or <b>red, amber</b> and one more.'],
  ['a|b|c', 'No safe nail', 'It falls whichever of the <b>three nails</b> goes.'],
  ['ad|bd|cd', 'Amber’s guard', 'It falls when <b>amber</b> and <b>any one other</b> are out.'],
  ['c|ad|bd', 'Green fuse', 'It falls when <b>green</b> goes, or <b>amber</b> with <b>red or blue</b>.'],
  ['ac|ad|bd|cd', 'Crossed wires', 'It falls when <b>two</b> go, but holds for <b>red and blue</b>, or <b>blue and green</b>.'],
  ['abc|ad|bd|cd', 'Amber or all', 'It falls when <b>amber</b> goes with one other, or when <b>the other three</b> go.'],
  ['ac|bc|ad|bd|cd', 'One exception', 'It falls when <b>any two</b> go, except <b>red and blue</b>.'],
  ['a|b|cd', 'Master thief', 'It falls when <b>red</b> goes, or <b>blue</b>, or <b>green and amber</b> together.'],
].map((l, i) => Object.assign(makeLevel(...l), { index: i }));
/** Pars that exhaustive search has shown cannot be beaten (tools/minimal.js). */
export const proven = (l) => l.par <= 8 || l.rule === 'a|b|c';
/** The picture in the frame changes from level to level; null keeps the room's own. */
export const PICTURES = [null, 'moon', 'balloon', 'lemons', 'painting1', 'blocks', 'hills'];
