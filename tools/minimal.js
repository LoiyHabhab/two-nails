// Exhaustive check that no shorter winding obeys each rule. node tools/minimal.js [maxLength]
import { SOLUTIONS, satisfies, idsOf } from '../src/core/rules.js';
const max = Number(process.argv[2] ?? 8);
for (const [rule, sol] of Object.entries(SOLUTIONS)) {
  const ids = idsOf(rule), letters = [...ids, ...ids.toUpperCase()];
  const upto = Math.min(sol.length, max + 1);
  let found = null, count = 0;
  const go = (w, len) => {
    if (found) return;
    if (w.length === len) { count++; if (satisfies(w, rule, ids)) found = w; return; }
    const last = w[w.length - 1];
    for (const c of letters) if (!last || last === c || last.toLowerCase() !== c.toLowerCase()) go(w + c, len);
  };
  for (let len = 0; len < upto && !found; len++) go('', len);
  console.log(rule.padEnd(16), sol.padEnd(13), found ? 'SHORTER: ' + found
    : upto === sol.length ? 'minimal' : `nothing up to ${upto - 1}`, `(${count} tried)`);
}
