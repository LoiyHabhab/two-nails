import { SOLUTIONS, idsOf, testsFor, satisfies } from '../core/rules.js';
import { inverse, nailOf } from '../core/word.js';

export const NAMES = { a: 'red', b: 'blue', c: 'green', d: 'amber' };
/** Nails sit in an arch, far enough apart for a finger to pass between them. */
export const LAYOUT = {
  1: [[0, 5.9]], 2: [[-1.9, 5.9], [1.9, 5.9]], 3: [[-2.35, 5.5], [0, 7.0], [2.35, 5.5]], 4: [[-2.95, 5.45], [-1.0, 7.0], [1.0, 7.0], [2.95, 5.45]],
};
/** Longest string any answer at par needs, over all of them (tools/count.cpp finds them, tools/strings.mjs winds them). */
const LONGEST = { a: 10, ab: 11, 'a|b': 26.9, abc: 21.4, 'ac|bc': 30, 'ab|ac|bc': 35.1, 'b|ac': 35.3, abcd: 29.3, 'acd|bcd': 38.1, 'abd|acd|bcd': 42.9, 'bd|acd': 42.6, 'abc|abd|acd|bcd': 51,
  'ac|bc|ad|bd': 42.5, 'bc|ad': 49.1, 'ac|bc|bd': 44.9, 'b|acd': 51.1, 'bc|bd|acd': 44.7, 'bc|abd|acd': 49.2, 'a|b|c': 60.2, 'ad|bd|cd': 65.7, 'c|ad|bd': 72.4, 'ac|ad|bd|cd': 72, 'abc|ad|bd|cd': 72.2, 'ac|bc|ad|bd|cd': 62.2, 'a|b|cd': 63.7 };
const HAND = 4.5, LEAST = 30;                              // room to swing the end about

export function makeLevel(rule, title, text, start = '') {
  const ids = idsOf(rule), par = SOLUTIONS[rule].length, nails = [...ids].map((id, i) => ({ id, x: LAYOUT[ids.length][i][0], y: LAYOUT[ids.length][i][1] }));
  let known;
  return { id: rule + (start && ':' + start), rule, title, text, start, ids, par, nails, tests: testsFor(rule, ids), string: Math.max(LEAST, LONGEST[rule] + HAND),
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
// Ordered by hand. A hard new idea first arrives partly wound, so there is only a turn or two to find.
export const CHAPTERS = [
  { name: 'The trick', room: 'sun', levels: [
    ['a|b', 'One turn to go', 'Finish the trap: it must fall <b>whichever nail</b> you pull.', 'abA'],
    ['a|b', 'Halfway there', 'Set the trap again. This time <b>two turns</b> are missing.', 'ab'],
    ['a|b', 'The whole trick', 'Now all of it: it must fall <b>whichever nail</b> you pull.'],
  ] },
  { name: 'Three nails', room: 'toy', levels: [
    ['abc', 'Safety first', 'It must hold until <b>all three</b> nails are out.'],
    ['ac|bc', 'Green light', 'It falls when <b>green</b> and <b>one other</b> are out.'],
    ['ab|ac|bc', 'Second strike', 'One nail out, it holds. <b>Any two</b> out, it falls. The first half is done.', 'abc'],
    ['ab|ac|bc', 'Two strikes', 'One nail out, it holds. <b>Any two</b> out, it falls.'],
    ['b|ac', 'Blue is special', 'It falls when <b>blue</b> goes, or <b>red and green</b> together.'],
  ] },
  { name: 'Four nails', room: 'museum', levels: [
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
  ] },
  { name: 'Master thief', room: 'salon', levels: [
    ['a|b|c', 'Half a miracle', 'It falls whichever of the <b>three nails</b> goes. The first half is done.', 'abABc'],
    ['a|b|c', 'No safe nail', 'It falls whichever of the <b>three nails</b> goes.'],
    ['ad|bd|cd', 'Amber’s guard', 'It falls when <b>amber</b> and <b>any one other</b> are out.'],
    ['c|ad|bd', 'Green fuse', 'It falls when <b>green</b> goes, or <b>amber</b> with <b>red or blue</b>.'],
    ['ac|ad|bd|cd', 'Crossed wires', 'It falls when <b>two</b> go, but holds for <b>red and blue</b>, or <b>blue and green</b>.'],
    ['abc|ad|bd|cd', 'Amber or all', 'It falls when <b>amber</b> goes with one other, or when <b>the other three</b> go.'],
    ['ac|bc|ad|bd|cd', 'One exception', 'It falls when <b>any two</b> go, except <b>red and blue</b>.'],
    ['a|b|cd', 'Master thief', 'It falls when <b>red</b> goes, or <b>blue</b>, or <b>green and amber</b> together.'],
  ] },
];
export const LEVELS = CHAPTERS.flatMap((c, chapter) => c.levels.map((l) => Object.assign(makeLevel(...l), { chapter }))).map((l, index) => Object.assign(l, { index }));
LEVELS[0].coach = true;
export const starsFor = (turns, par) => (turns <= par ? 3 : turns <= par + 2 ? 2 : 1);
/** The picture in the frame changes from level to level; null keeps the room's own. */
export const PICTURES = [null, 'moon', 'balloon', 'lemons', 'painting1', 'blocks', 'hills'];
