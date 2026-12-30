// Hints that teach: the idea behind a puzzle in steps, how far a winding is right, and the next move.
import { inverse } from '../core/word.js';
import { SOLUTIONS, satisfies } from '../core/rules.js';
import { answers } from '../core/answers.js';

const LIKE_ONE = 'A trap works like <b>one nail</b>.', EACH = 'Do one part, then the next. It falls when <b>every part</b> is gone.';
const trap = (w = 'abAB') => ['Trap red and blue', w], undoTrap = ['Step 1 backward', 'baBA'];
/** Each plan's steps, put together, are a shortest answer. */
export const PLANS = {
  'a|b': { why: 'Go over both nails. Then go back over both, <b>in the same order</b>.', steps: [['Over red', 'a'], ['Over blue', 'b'], ['Back over red', 'A'], ['Back over blue', 'B']] },
  abc: { why: EACH, steps: [['Over each nail', 'abc']] },
  abcd: { why: EACH, steps: [['Over each nail', 'abcd']] },
  'ac|bc': { why: `${EACH} A trap is one part.`, steps: [trap(), ['Over green', 'c']] },
  'acd|bcd': { why: `${EACH} A trap is one part.`, steps: [trap(), ['Over green', 'c'], ['Over yellow', 'd']] },
  'ac|bc|ad|bd': { why: `${EACH} Here, both parts are traps.`, steps: [trap(), ['Trap green and yellow', 'cdCD']] },
  'ab|ac|bc': { why: 'Go over all 3 nails. Then go back over all 3, <b>in the same order</b>.', steps: [['Over red, blue, green', 'abc'], ['Back over red, blue, green', 'ABC']] },
  'abd|acd|bcd': { why: 'First red, blue and green, like level 7. Then add <b>yellow</b>.', steps: [['Over red, blue, green', 'abc'], ['Back over red, blue, green', 'ABC'], ['Over yellow', 'd']] },
  'abc|abd|acd|bcd': { why: 'Go over all 4 nails. Then go back over all 4, <b>in the same order</b>.', steps: [['Over all 4 nails', 'abcd'], ['Back over all 4 nails', 'ABCD']] },
  'b|ac': { why: 'Red and green are <b>one part</b>. Make a trap: that part and blue.', steps: [['Over red, over green', 'ac'], ['Over blue', 'b'], ['Step 1 backward', 'CA'], ['Back over blue', 'B']] },
  'bd|acd': { why: 'Red and green are <b>one part</b>. Make a trap: that part and blue. Then add yellow.', steps: [['Over red, over green', 'ac'], ['Over blue', 'b'], ['Step 1 backward', 'CA'], ['Back over blue', 'B'], ['Over yellow', 'd']] },
  'bc|ad': { why: 'Make a trap with 2 pairs: <b>red, yellow</b> and <b>blue, green</b>.', steps: [['Over red, over yellow', 'ad'], ['Over blue, over green', 'bc'], ['Step 1 backward', 'DA'], ['Step 2 backward', 'CB']] },
  'b|acd': { why: 'Red, green and yellow are <b>one part</b>. Make a trap: that part and blue.', steps: [['Over red, green, yellow', 'acd'], ['Over blue', 'b'], ['Step 1 backward', 'DCA'], ['Back over blue', 'B']] },
  'a|b|c': { why: `${LIKE_ONE} So make a trap: <b>that trap</b> and green.`, steps: [trap(), ['Over green', 'c'], undoTrap, ['Back over green', 'C']] },
  'ad|bd|cd': { why: 'First a trap with 3 nails, like level 21. Then add <b>yellow</b>.', steps: [trap(), ['Over green', 'c'], undoTrap, ['Back over green', 'C'], ['Over yellow', 'd']] },
  'c|ad|bd': { why: `${LIKE_ONE} Add yellow to it. Then make a trap: that part and green.`, steps: [[...trap()], ['Over yellow', 'd'], ['Over green', 'c'], ['Back over yellow', 'D'], undoTrap, ['Back over green', 'C']] },
  'ac|bc|ad|bd|cd': { why: `${LIKE_ONE} Go over the trap, green, yellow. Then back, <b>in the same order</b>.`, steps: [trap(), ['Over green, over yellow', 'cd'], undoTrap, ['Back over green, back over yellow', 'CD']] },
  'a|b|cd': { why: `${LIKE_ONE} Make a trap: that trap, and green with yellow.`, steps: [trap(), ['Over green, over yellow', 'cd'], undoTrap, ['Step 2 backward', 'DC']] },
  'ac|bc|bd': { why: 'Go over each nail <b>1 time</b>, and back <b>1 time</b>. Find the right order.' },
  'bc|bd|acd': { why: 'Go over each nail <b>1 time</b>, and back <b>1 time</b>. Find the right order.' },
  'bc|abd|acd': { why: 'Go over each nail <b>1 time</b>, and back <b>1 time</b>. Find the right order.' },
  'ac|ad|bd|cd': { why: 'This one is hard. Make 1 turn, then press <b>Check my string</b>.' },
  'abc|ad|bd|cd': { why: 'This one is hard. Make 1 turn, then press <b>Check my string</b>.' },
};
/** Levels where a new idea arrives: the card opens by itself, once. */
export const NEW_IDEAS = ['ac|bc', 'ab|ac|bc:abc', 'a|b|c:abABc'];

const paths = new Map();
/** Every beginning of every shortest answer, and an answer it leads to; the explained one wins. */
function beginnings(rule) {
  if (!paths.has(rule)) { const m = new Map(), plan = PLANS[rule]?.steps?.map((s) => s[1]).join(''); for (const w of [plan ?? SOLUTIONS[rule], ...answers(rule)]) for (let k = 0; k <= w.length; k++) { const p = w.slice(0, k); if (!m.has(p)) m.set(p, w); } paths.set(rule, m); }
  return paths.get(rule);
}
/** The shortest answer that shares the longest beginning with this winding. */
export function nearest(word, level) {
  if (level.guide) { let k = 0; while (k < word.length && word[k] === level.guide[k]) k++; return { good: k, answer: level.guide }; }
  const m = beginnings(level.rule); let k = word.length; while (!m.has(word.slice(0, k))) k--; return { good: k, answer: m.get(word.slice(0, k)) };
}
/** Which steps of the plan are finished. Winding a nail the other way round throughout is just as good. */
export function stepsDone(word, level) {
  const plan = (PLANS[level.rule]?.steps ?? []).map((s) => s[1]).join(''), first = (w, id) => [...w].find((c) => c.toLowerCase() === id);
  word = [...word].map((c) => { const id = c.toLowerCase(); return first(word, id) === first(plan, id) ? c : inverse(c); }).join('');
  let w = '', n = 0; for (const [, s] of PLANS[level.rule]?.steps ?? []) { w += s; if (!word.startsWith(w)) break; n++; } return n;
}
export function check(word, level) {
  const { good } = nearest(word, level), extra = word.length - good, t = (n) => `${n} turn${n === 1 ? '' : 's'}`;
  if (!word) return { good, extra, text: 'No turns yet. Start with step 1.' };
  if (satisfies(word, level.rule, level.ids)) return { good: word.length, extra: 0, works: true, text: 'It works! Drag the end to the ring.' };
  if (!extra) return { good, extra, text: `Correct! ${t(level.par - good)} more.` };
  return { good, extra, text: good ? `${t(good)} correct. ${t(extra)} wrong.` : `${t(extra)} wrong.` };
}
