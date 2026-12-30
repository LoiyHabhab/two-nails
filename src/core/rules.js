import { falls } from './word.js';

/** 'ac|bc' -> ['ac','bc']: it must fall when all of one group are gone. */
export const parseRule = (rule) => rule.split('|').map((g) => [...g].sort().join(''));

export function subsets(ids) {
  const out = [];
  for (let m = 0; m < 1 << ids.length; m++) out.push([...ids].filter((_, i) => (m >> i) & 1).join(''));
  return out;
}

export const shouldFall = (rule, gone) =>
  parseRule(rule).some((g) => [...g].every((n) => gone.includes(n)));

/** Exact check over every possible set of pulled nails. */
export const satisfies = (word, rule, ids) =>
  subsets(ids).every((s) => falls(word, s) === shouldFall(rule, s));

/**
 * The pulls worth showing. Rules are monotone, so the smallest falling sets
 * and the largest standing sets together decide every other set.
 */
export function testsFor(rule, ids) {
  const all = subsets(ids).map((gone) => ({ gone, fall: shouldFall(rule, gone) }));
  const inside = (a, b) => a !== b && [...a].every((c) => b.includes(c));
  const pick = all.filter((t) =>
    t.fall
      ? !all.some((o) => o.fall && inside(o.gone, t.gone))
      : t.gone !== '' && !all.some((o) => !o.fall && inside(t.gone, o.gone)));
  return pick.sort((a, b) => a.fall - b.fall || a.gone.length - b.gone.length || (a.gone < b.gone ? -1 : 1));
}

/** Shortest known windings (exhaustive search up to 13); length = par. */
export const SOLUTIONS = {
  a: 'a', ab: 'ab', abc: 'abc', 'a|b': 'abAB', abcd: 'abcd', 'ac|bc': 'abABc', 'acd|bcd': 'abABcd',
  'b|ac': 'abAcBC', 'ab|ac|bc': 'abcABC', 'bd|acd': 'abAcBCd', 'abd|acd|bcd': 'abcABCd',
  'ac|bc|ad|bd': 'abABcdCD', 'ac|bc|bd': 'abAcBdCD', 'bc|bd|acd': 'abAcdBCD', 'b|acd': 'abAcdBDC',
  'bc|abd|acd': 'abcAdBCD', 'bc|ad': 'abcAdCBD', 'abc|abd|acd|bcd': 'abcdABCD', 'a|b|c': 'abABcbaBAC',
  'ad|bd|cd': 'abABcbaBACd', 'c|ad|bd': 'abABcbaBAdCD', 'ac|ad|bd|cd': 'abABcbaBdACD',
  'abc|ad|bd|cd': 'abABcbadBACD', 'ac|bc|ad|bd|cd': 'abABcdbaBACD', 'a|b|cd': 'abABcdbaBADC',
};
export const idsOf = (rule) => [...new Set(rule.replace(/\|/g, ''))].sort().join('');
