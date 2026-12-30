// Every shortest answer to every puzzle, unfolded by symmetry from a few of them.
import { inverse, reduce } from './word.js';
import { SOLUTIONS, idsOf, satisfies } from './rules.js';

/** Further shortest answers that symmetry cannot reach from the first (tools/count.cpp listed them all). */
const MORE = {'acd|bcd': ['DABacb', 'DABCab'], 'bd|acd': ['CaBAcDb'], 'ad|bd|cd': ['CdbcaCBcbAB', 'aCAbadcACBc'], 'c|ad|bd': ['AdbcBDCacbCB', 'AdbcBDabACaB', 'bcBCAcbDCdBa', 'CDacABaCAcbd', 'bCBAdbacABDa'], 'ac|ad|bd|cd': ['cAdbaBCDbABa', 'bcACBdcbaBDC', 'DBcaCAbacdAC', 'CBcdACDabAca'], 'abc|ad|bd|cd': ['AdbaBcbDABaC']};

const perms = (s) => (s.length < 2 ? [s] : [...s].flatMap((c, i) => perms(s.slice(0, i) + s.slice(i + 1)).map((p) => c + p)));
/**
 * What never changes whether a winding is right: winding round any one nail the other way,
 * running the string backwards, starting elsewhere along it, and swapping nails the rule treats alike.
 */
export function unfold(seeds, rule) {
  const ids = idsOf(rule), out = new Set(), n = ids.length;
  for (const p of perms(ids)) {
    const move = (w) => [...w].map((c) => { const k = p[ids.indexOf(c.toLowerCase())]; return c < 'a' ? k.toUpperCase() : k; }).join('');
    if (!satisfies(move(seeds[0]), rule, ids)) continue;
    for (const seed of seeds) for (let f = 0; f < 1 << n; f++) {
      const a = [...move(seed)].map((c) => ((f >> ids.indexOf(c.toLowerCase())) & 1 ? inverse(c) : c)).join('');
      for (const b of [a, [...a].reverse().map(inverse).join('')]) for (let k = 0; k < b.length; k++) { const w = b.slice(k) + b.slice(0, k); if (reduce(w) === w) out.add(w); }
    }
  }
  return out;
}

const known = new Map();
/** All shortest answers to a rule. */
export function answers(rule) { if (!known.has(rule)) known.set(rule, unfold([SOLUTIONS[rule], ...(MORE[rule] ?? [])], rule)); return known.get(rule); }
