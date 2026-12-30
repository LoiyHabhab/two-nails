// Hints that teach: the idea behind a puzzle in steps, how far a winding is right, and the next move.
import { inverse } from '../core/word.js';
import { SOLUTIONS, satisfies } from '../core/rules.js';
import { answers } from '../core/answers.js';

const LIKE_ONE = 'A trap acts like <b>one nail</b>: it lets go as soon as either of its nails does.', EACH = 'One part after another: it only falls when <b>every part</b> has let go.';
const trap = (w = 'abAB') => ['Trap red and blue', w], undoTrap = ['Undo that trap, turn by turn', 'baBA'];
/** Each plan's steps, put together, are a shortest answer. */
export const PLANS = {
  'a|b': { why: 'Go out over both nails, then back over both <b>in the same order</b>. Lose one nail and the other’s turns undo each other.', steps: [['Over red', 'a'], ['Over blue', 'b'], ['Back over red', 'A'], ['Back over blue', 'B']] },
  abc: { why: EACH, steps: [['Once over each nail', 'abc']] },
  abcd: { why: EACH, steps: [['Once over each nail', 'abcd']] },
  'ac|bc': { why: `${EACH} And a trap counts as one part.`, steps: [trap(), ['Over green', 'c']] },
  'acd|bcd': { why: `${EACH} And a trap counts as one part.`, steps: [trap(), ['Over green', 'c'], ['Over amber', 'd']] },
  'ac|bc|ad|bd': { why: `${EACH} Here both parts are traps.`, steps: [trap(), ['Trap green and amber', 'cdCD']] },
  'ab|ac|bc': { why: 'Out over all three, then back over all three <b>in the same order</b>. One nail out leaves a tangle, two out leaves nothing.', steps: [['Over red, blue, green', 'abc'], ['Back over red, blue, green', 'ABC']] },
  'abd|acd|bcd': { why: 'Red, blue and green fall when any two go. Then add amber as <b>its own part</b>.', steps: [['Over red, blue, green', 'abc'], ['Back over red, blue, green', 'ABC'], ['Over amber', 'd']] },
  'abc|abd|acd|bcd': { why: 'Out over all four, then back over all four <b>in the same order</b>.', steps: [['Over all four, left to right', 'abcd'], ['Back over all four, left to right', 'ABCD']] },
  'b|ac': { why: 'Treat red and green as <b>one part</b>, and trap that part with blue.', steps: [['Over red, over green', 'ac'], ['Over blue', 'b'], ['Undo step 1', 'CA'], ['Back over blue', 'B']] },
  'bd|acd': { why: 'Trap the pair <b>red and green</b> with blue. Then add amber as its own part.', steps: [['Over red, over green', 'ac'], ['Over blue', 'b'], ['Undo step 1', 'CA'], ['Back over blue', 'B'], ['Over amber', 'd']] },
  'bc|ad': { why: 'Two pairs, trapped together: <b>red with amber</b>, and <b>blue with green</b>.', steps: [['Over red, over amber', 'ad'], ['Over blue, over green', 'bc'], ['Undo step 1', 'DA'], ['Undo step 2', 'CB']] },
  'b|acd': { why: 'Treat red, green and amber as <b>one part</b>, and trap that part with blue.', steps: [['Over red, green, amber', 'acd'], ['Over blue', 'b'], ['Undo step 1', 'DCA'], ['Back over blue', 'B']] },
  'a|b|c': { why: `${LIKE_ONE} So trap <b>that trap</b> with green.`, steps: [trap(), ['Over green', 'c'], undoTrap, ['Back over green', 'C']] },
  'ad|bd|cd': { why: 'A trap of all three, then amber as <b>its own part</b>.', steps: [trap(), ['Over green', 'c'], undoTrap, ['Back over green', 'C'], ['Over amber', 'd']] },
  'c|ad|bd': { why: `${LIKE_ONE} Pair it with amber, then trap that pair with green.`, steps: [[...trap()], ['Over amber', 'd'], ['Over green', 'c'], ['Back over amber', 'D'], undoTrap, ['Back over green', 'C']] },
  'ac|bc|ad|bd|cd': { why: `${LIKE_ONE} Go out over that trap, green and amber, then back <b>in the same order</b>.`, steps: [trap(), ['Over green, over amber', 'cd'], undoTrap, ['Back over green, back over amber', 'CD']] },
  'a|b|cd': { why: `${LIKE_ONE} Trap it with the pair green and amber.`, steps: [trap(), ['Over green, over amber', 'cd'], undoTrap, ['Undo step 2', 'DC']] },
  'ac|bc|bd': { why: 'No neat parts here. But every nail is used just <b>twice, once each way</b>, so only the order matters.' },
  'bc|bd|acd': { why: 'No neat parts here. But every nail is used just <b>twice, once each way</b>, so only the order matters.' },
  'bc|abd|acd': { why: 'No neat parts here. But every nail is used just <b>twice, once each way</b>, so only the order matters.' },
  'ac|ad|bd|cd': { why: 'A true tangle, with no neat parts. Take it a turn at a time, and <b>check your string</b> as you go.' },
  'abc|ad|bd|cd': { why: 'A true tangle, with no neat parts. Take it a turn at a time, and <b>check your string</b> as you go.' },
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
  if (!word) return { good, extra, text: 'Nothing is wound yet. Start with step 1.' };
  if (satisfies(word, level.rule, level.ids)) return { good: word.length, extra: 0, works: true, text: 'This already works. Hook it on the ring!' };
  if (!extra) return { good, extra, text: `Every turn is right so far. ${t(level.par - good)} to go.` };
  return { good, extra, text: good ? `The first ${good === 1 ? 'turn is' : `${good} turns are`} right. The last ${extra === 1 ? 'one leads' : `${extra} lead`} away from the shortest answer.` : 'This start leads away from the shortest answer.' };
}
