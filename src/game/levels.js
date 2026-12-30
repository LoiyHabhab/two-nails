import { SOLUTIONS, idsOf, testsFor } from '../core/rules.js';
import { nearest } from './hints.js';
import { inverse, nailOf } from '../core/word.js';

export const NAMES = { a: 'red', b: 'blue', c: 'green', d: 'yellow' };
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
  return { id: rule + (start && ':' + start), rule, title, text, start, ids, par, nails, tests: testsFor(rule, ids), string: Math.max(LEAST, LONGEST[rule] + HAND) };
}
/** What a hint should say next: unwind, wind this letter, or hook it on. */
export function nextStep(word, level) {
  const { good, answer } = nearest(word, level);
  if (good < word.length) return { undo: true, nail: nailOf(word.at(-1)), letter: inverse(word.at(-1)) };
  return good === answer.length ? { hook: true } : { letter: answer[good], nail: nailOf(answer[good]) };
}

/** Two hands-on lessons: a nail holds the picture; with two, one is enough. The player does the pulling. */
export const LESSONS = [
  { ...makeLevel('a', '', 'Put the string over the nail.'), lesson: 1 },
  { ...makeLevel('ab', '', 'Put the string over <b>both</b> nails.'), lesson: 2, guide: 'ab' },
];
// Ordered by hand. A hard new idea first arrives partly wound, so there is only a turn or two to find.
export const CHAPTERS = [
  { name: 'The trick', room: 'sun', levels: [
    ['a|b', 'One turn left', 'Pull <b>any nail</b> and the picture must fall. <b>1 turn</b> is missing.', 'abA'],
    ['a|b', 'Two turns left', 'Pull <b>any nail</b> and the picture must fall. <b>2 turns</b> are missing.', 'ab'],
    ['a|b', 'The full trick', 'Pull <b>any nail</b> and the picture must fall.'],
  ] },
  { name: 'Three nails', room: 'toy', levels: [
    ['abc', 'Very safe', 'It falls only when <b>all 3 nails</b> are out.'],
    ['ac|bc', 'Green and one more', 'It falls without <b>green</b> and <b>1 more</b> nail.'],
    ['ab|ac|bc', 'Any two, half done', 'It falls without <b>any 2 nails</b>. Half is done.', 'abc'],
    ['ab|ac|bc', 'Any two', 'It falls without <b>any 2 nails</b>.'],
    ['b|ac', 'Blue is special', 'It falls without <b>blue</b>, or without <b>red and green</b>.'],
  ] },
  { name: 'Four nails', room: 'museum', levels: [
    ['abcd', 'All four', 'It falls only when <b>all 4 nails</b> are out.'],
    ['acd|bcd', 'Two and one more', 'It falls without <b>green, yellow</b> and <b>1 more</b> nail.'],
    ['abd|acd|bcd', 'Yellow and two more', 'It falls without <b>yellow</b> and <b>2 more</b> nails.'],
    ['bd|acd', 'Two ways', 'It falls without <b>yellow and blue</b>, or without <b>yellow, red and green</b>.'],
    ['abc|abd|acd|bcd', 'Any three', 'It falls without <b>any 3 nails</b>.'],
    ['ac|bc|ad|bd', 'Two teams', 'It falls without <b>1 of red, blue</b> and <b>1 of green, yellow</b>.'],
    ['bc|ad', 'Two pairs', 'It falls without <b>blue and green</b>, or without <b>red and yellow</b>.'],
    ['ac|bc|bd', 'Three pairs', 'It falls without <b>red and green</b>, <b>green and blue</b>, or <b>blue and yellow</b>.'],
    ['b|acd', 'One or three', 'It falls without <b>blue</b>, or without <b>the other 3</b>.'],
    ['bc|bd|acd', 'Blue and a friend', 'It falls without <b>blue</b> and <b>green or yellow</b>, or without <b>the other 3</b>.'],
    ['bc|abd|acd', 'Two or three', 'It falls without <b>blue and green</b>, or without <b>red, yellow</b> and 1 more.'],
  ] },
  { name: 'Expert', room: 'salon', levels: [
    ['a|b|c', 'Three nails, half done', 'Pull <b>any of 3 nails</b> and it must fall. Half is done.', 'abABc'],
    ['a|b|c', 'Three nails, one trap', 'Pull <b>any of 3 nails</b> and it must fall.'],
    ['ad|bd|cd', 'Yellow and one more', 'It falls without <b>yellow</b> and <b>1 more</b> nail.'],
    ['c|ad|bd', 'Green, or yellow plus', 'It falls without <b>green</b>, or without <b>yellow</b> and <b>red or blue</b>.'],
    ['ac|ad|bd|cd', 'Four pairs', 'It falls without <b>2 nails</b>. But not red and blue, and not blue and green.'],
    ['abc|ad|bd|cd', 'Yellow, or three', 'It falls without <b>yellow and 1 more</b>, or without <b>the other 3</b>.'],
    ['ac|bc|ad|bd|cd', 'All pairs but one', 'It falls without <b>any 2 nails</b>, but not <b>red and blue</b>.'],
    ['a|b|cd', 'The last trap', 'It falls without <b>red</b>, or <b>blue</b>, or <b>green and yellow</b>.'],
  ] },
];
export const LEVELS = CHAPTERS.flatMap((c, chapter) => c.levels.map((l) => Object.assign(makeLevel(...l), { chapter }))).map((l, index) => Object.assign(l, { index }));
LEVELS[0].coach = true;
export const starsFor = (turns, par) => (turns <= par ? 3 : turns <= par + 2 ? 2 : 1);
/** The picture in the frame changes from level to level; null keeps the room's own. */
export const PICTURES = [null, 'moon', 'balloon', 'lemons', 'painting1', 'blocks', 'hills'];
