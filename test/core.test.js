import test from 'node:test';
import assert from 'node:assert/strict';
import { reduce, pull, falls, crossings, wordOfPath, inverse } from '../src/core/word.js';
import { SOLUTIONS, satisfies, idsOf, testsFor, subsets, shouldFall, parseRule } from '../src/core/rules.js';
import { taut, samplePath } from '../src/core/taut.js';

let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const randomWord = (ids, len) => Array.from({ length: len }, () => {
  const c = ids[Math.floor(rnd() * ids.length)]; return rnd() < 0.5 ? c : c.toUpperCase();
}).join('');

test('cancelling', () => {
  assert.equal(reduce('aA'), ''); assert.equal(reduce('abBA'), ''); assert.equal(reduce('abAB'), 'abAB');
  assert.equal(pull('abAB', 'a'), ''); assert.equal(pull('abAB', 'b'), ''); assert.equal(pull('ab', 'a'), 'b');
  assert.ok(falls('')); assert.ok(!falls('abAB'));
});

test('reduce: idempotent, order-independent, inverse cancels', () => {
  for (let i = 0; i < 20000; i++) {
    const w = randomWord('abcd', Math.floor(rnd() * 16)), r = reduce(w);
    assert.equal(reduce(r), r);
    let s = w, m;                                   // cancel in a random order instead
    while ((m = [...s].map((c, k) => k).filter((k) => k + 1 < s.length && s[k + 1] === inverse(s[k]))).length) {
      const k = m[Math.floor(rnd() * m.length)]; s = s.slice(0, k) + s.slice(k + 2);
    }
    assert.equal(s, r);
    assert.equal(reduce(w + [...w].reverse().map(inverse).join('')), '');
    const g = subsets('abcd')[Math.floor(rnd() * 16)];
    assert.equal(pull(w, g), pull(r, g));           // cancelling first never changes the verdict
  }
});

test('every published winding obeys its rule on every subset', () => {
  assert.equal(Object.keys(SOLUTIONS).length, 25);
  for (const [rule, w] of Object.entries(SOLUTIONS)) {
    assert.equal(reduce(w), w); assert.ok(satisfies(w, rule, idsOf(rule)), rule);
  }
});

test('the shown pulls decide every other pull', () => {
  for (const rule of Object.keys(SOLUTIONS)) {
    const ids = idsOf(rule), shown = testsFor(rule, ids);
    for (const s of subsets(ids)) {
      const has = (a, b) => [...b].every((c) => a.includes(c));
      const forced = shouldFall(rule, s) ? shown.some((t) => t.fall && has(s, t.gone))
        : s === '' || shown.some((t) => !t.fall && has(t.gone, s));
      assert.ok(forced, `${rule} ${s}`);
    }
  }
  assert.deepEqual(testsFor('a|b', 'ab').map((t) => t.gone + t.fall), ['atrue', 'btrue']);
});

test('ray crossings', () => {
  const n = [{ id: 'a', x: 0, y: 0 }];
  assert.equal(crossings({ x: -1, y: 1 }, { x: 1, y: 1 }, n), 'a');
  assert.equal(crossings({ x: 1, y: 1 }, { x: -1, y: 1 }, n), 'A');
  assert.equal(crossings({ x: -1, y: -1 }, { x: 1, y: -1 }, n), '');
  assert.equal(wordOfPath([{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 1 }], n), 'a');
  assert.equal(wordOfPath([{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }], n).length % 2, 0);
  // a circle, clockwise, any number of steps
  for (const k of [5, 16, 97]) {
    const c = Array.from({ length: k + 1 }, (_, i) => ({ x: -Math.cos((i / k) * 6.283185307), y: Math.sin((i / k) * 6.283185307) }));
    assert.equal(reduce(wordOfPath(c, n)), 'a');
  }
});

const LAYOUTS = [
  [{ id: 'a', x: 0.1, y: 3 }],
  [{ id: 'a', x: -1.9, y: 3 }, { id: 'b', x: 1.9, y: 3 }],
  [{ id: 'a', x: -2.2, y: 2.6 }, { id: 'b', x: 0, y: 3.8 }, { id: 'c', x: 2.2, y: 2.6 }],
  [{ id: 'a', x: -2.7, y: 2.6 }, { id: 'b', x: -0.9, y: 3.8 }, { id: 'c', x: 0.9, y: 2.6 }, { id: 'd', x: 2.7, y: 3.8 }],
];
const S = { x: -2.6, y: 0 }, E = { x: 2.6, y: 0 };

test('the drawn taut string always has the same word as the algebra', () => {
  let worst = 0;
  for (const nails of LAYOUTS) {
    const ids = nails.map((n) => n.id).join('');
    const words = Object.values(SOLUTIONS).filter((w) => [...w.toLowerCase()].every((c) => ids.includes(c)));
    for (let i = 0; i < 4000; i++) words.push(randomWord(ids, Math.floor(rnd() * 13)));
    for (const w of words) {
      const r = reduce(w), p = taut(r, S, E, nails, { r0: 0.277, gap: 0.05, coil: 0.3 }), pts = samplePath(p, 0.05);
      assert.equal(reduce(wordOfPath(pts, nails)), r, `${ids} ${w}`);
      for (const q of pts) assert.ok(Number.isFinite(q.x + q.y));
      for (const q of pts) for (const n of nails) worst = Math.max(worst, 0.277 - Math.hypot(q.x - n.x, q.y - n.y));
      let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
      assert.ok(Math.abs(len - p.length) < 0.02 * p.length + 0.02, `${w} length ${len} ${p.length}`);
    }
  }
  console.log('deepest cut into a nail', worst.toFixed(4));
  assert.ok(worst < 0.03);
});

test('while dragging anywhere: same word, and the string moves without jumps', () => {
  let jumps = 0, frames = 0;
  for (const nails of LAYOUTS) {
    const ids = nails.map((n) => n.id).join('');
    for (let run = 0; run < 60; run++) {
      let w = '', pos = { ...S }, vx = 0, vy = 0, last = null;
      for (let k = 0; k < 500; k++) {
        vx = vx * 0.9 + (rnd() - 0.5) * 0.12 - pos.x * 0.003; vy = vy * 0.9 + (rnd() - 0.5) * 0.12 - (pos.y - 2.6) * 0.003;
        const q = { x: pos.x + vx, y: pos.y + vy };
        // the game keeps the finger off the nail itself
        if (nails.some((n) => Math.hypot(q.x - n.x, q.y - n.y) < 0.75)) { vx *= -1; vy *= -1; continue; }
        w = reduce(w + crossings(pos, q, nails)); pos = q;
        const p = taut(w, S, pos, nails, { r0: 0.277, gap: 0.05, coil: 0.3 });
        assert.equal(reduce(wordOfPath(samplePath(p, 0.05), nails)), w, `${ids} ${w} ${JSON.stringify(pos)}`);
        if (last !== null) { frames++; if (Math.abs(p.length - last) > 0.25 + Math.hypot(vx, vy)) jumps++; }
        last = p.length;
      }
    }
  }
  console.log('length jumps', jumps, 'of', frames);
  assert.ok(jumps / frames < 0.002);
});

test('Safe Hands: every run is fair, solvable and never quietly lost', async () => {
  const { makeRun, study, balanced, RUN_LENGTH } = await import('../src/game/safe.js');
  for (let seed = 1; seed <= 300; seed++) {
    const run = makeRun(seed, seed % 5 === 0); assert.equal(run.length, RUN_LENGTH); assert.deepEqual(run.map((l) => l.word), makeRun(seed, seed % 5 === 0).map((l) => l.word));
    run.forEach((l, i) => {
      const { most, right, odds } = study(l.word, l.ids); assert.equal(reduce(l.word), l.word); assert.equal(most, l.take); assert.ok(odds < 0.7); if (i > 2) assert.ok(odds <= 0.5);
      if (l.ids.length > 2) assert.ok(balanced(l.word, l.ids));
      for (const g of subsets(l.ids)) if (g.length < most && !falls(l.word, g)) assert.ok(right.some((r) => [...g].every((c) => r.includes(c))), l.word + ' -' + g);
    });
  }
});

test('Daily: one run per calendar day, streaks, and a share text that gives nothing away', async () => {
  const { dayNumber, dailyRun, addDay, streakNow, shareText } = await import('../src/game/daily.js');
  assert.equal(dayNumber(new Date(2026, 11, 30, 0, 1)), 1); assert.equal(dayNumber(new Date(2026, 11, 30, 23, 59)), 1); assert.equal(dayNumber(new Date(2026, 11, 31, 0, 1)), 2);
  let last = 0; for (let i = 0; i < 800; i++) { const n = dayNumber(new Date(2026, 11, 30 + i, 2, 30)); assert.equal(n, last + 1); last = n; }  // through clock changes
  const seen = new Set(); for (let n = 1; n <= 365; n++) { const w = dailyRun(n).map((l) => l.word); assert.deepEqual(w, dailyRun(n).map((l) => l.word)); assert.equal(new Set(w).size, 5); seen.add(w.join()); } assert.equal(seen.size, 365);
  let s = addDay(null, 5, 5); assert.deepEqual([s.count, s.perfect], [1, 1]); s = addDay(s, 5, 0); assert.equal(s.played, 1); s = addDay(s, 6, 3); assert.equal(s.count, 2); assert.equal(streakNow(s, 7), 2); assert.equal(streakNow(s, 8), 0); s = addDay(s, 9, 1); assert.deepEqual([s.count, s.best, s.played], [1, 2, 3]);
  const t = shareText(3, ['ok', 'bad', 'ok', 'ok', 'ok'], 4, 'https://x/#daily'); assert.ok(t.includes('4/5') && !/red|blue|green|yellow/.test(t));
});

test('Hints: all shortest answers are known, every plan is one of them, and no good turn is called wrong', async () => {
  const { answers } = await import('../src/core/answers.js'), { PLANS, nearest, check, stepsDone } = await import('../src/game/hints.js'), { LEVELS, nextStep } = await import('../src/game/levels.js');
  const COUNT = { 'a|b': 8, abc: 48, 'ac|bc': 80, 'ab|ac|bc': 48, 'b|ac': 48, abcd: 384, 'acd|bcd': 960, 'abd|acd|bcd': 672, 'bd|acd': 672, 'abc|abd|acd|bcd': 384, 'ac|bc|ad|bd': 512, 'bc|ad': 256, 'ac|bc|bd': 256, 'b|acd': 384, 'bc|bd|acd': 256, 'bc|abd|acd': 256, 'a|b|c': 240, 'ad|bd|cd': 5280, 'c|ad|bd': 3264, 'ac|ad|bd|cd': 3456, 'abc|ad|bd|cd': 3456, 'ac|bc|ad|bd|cd': 384, 'a|b|cd': 384 };
  for (const l of LEVELS) {
    const all = answers(l.rule); assert.equal(all.size, COUNT[l.rule], l.rule); const plan = PLANS[l.rule]; assert.ok(plan.why);
    if (plan.steps) { const w = plan.steps.map((s) => s[1]).join(''); assert.ok(all.has(w), l.rule + ' plan ' + w); assert.ok(w.startsWith(l.start)); assert.equal(stepsDone(w, l), plan.steps.length); assert.equal(stepsDone([...w].map(inverse).join(''), l), plan.steps.length); }
    let i = 0; for (const w of all) { if (i++ % 7) continue; assert.equal(w.length, l.par); assert.ok(satisfies(w, l.rule, l.ids)); for (let k = 1; k < w.length; k++) assert.equal(check(w.slice(0, k), l).extra, 0); assert.ok(nextStep(w, l).hook); }
    for (let t = 0; t < 40; t++) { let w = reduce(randomWord(l.ids, 9)), n = 0; while (!nextStep(w, l).hook) { w = reduce(w + nextStep(w, l).letter); assert.ok(n++ < 40); } assert.ok(satisfies(w, l.rule, l.ids)); }   // following the hints always gets there
  }
});
