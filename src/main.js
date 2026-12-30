import { Stage } from './scene/stage.js';
import { Game } from './game/game.js';
import { Audio } from './game/audio.js';
import { LEVELS, CHAPTERS, LESSONS, NAMES, PICTURES, starsFor } from './game/levels.js';
import { makeRun, DEMO, because, runStars, RUN_LENGTH } from './game/safe.js';
import { dayNumber, dailyRun, ROOMS, untilNext, addDay, streakNow, shareText } from './game/daily.js';
import { PLANS, NEW_IDEAS, check, stepsDone } from './game/hints.js';
import { THEMES } from './scene/themes.js';
import { NAIL_COLORS } from './scene/nails.js';
import { nailOf, inverse, pull } from './core/word.js';

const bestOf = (l) => Number(store.get('best.' + l.id)) || Infinity, gained = (l) => (bestOf(l) < Infinity ? starsFor(bestOf(l), l.par) : 0);
const list = (ids) => { const n = [...ids].map((c) => NAMES[c]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0]; };
const STAR = '<svg viewBox="0 0 24 24"><path d="m12 2.6 2.9 6.1 6.6.9-4.8 4.6 1.2 6.600L12 17.600l-5.9 3.2 1.2-6.600L2.5 9.600l6.6-.900z"/></svg>', starRow = (n) => [1, 2, 3].map((k) => STAR.replace('<svg', `<svg class="star${k <= n ? ' on' : ''}"`)).join('');
const turns = (n) => `${n} turn${n === 1 ? '' : 's'}`;
const ICON = { stay: '<svg viewBox="0 0 24 24"><path d="m5 10 7-6 7 6M4 10h16v10H4z"/></svg>', fall: '<svg viewBox="0 0 24 24"><path d="m7 9.5 13-3.5 2 9-13 3.500zM3 4v5m-1 5v5"/></svg>' };
const $ = (id) => document.getElementById(id), body = document.body, canvas = $('view');
const store = { get(k) { try { return localStorage.getItem('two-nails.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('two-nails.' + k, v); } catch { /* private mode */ } } };
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = '<svg viewBox="0 0 24 24"><path d="M5.5 15a7 7 0 1 1 12.8.8M21.5 12.3l-3.2 3.7-3.9-2.9"/></svg>';
const MARK = { ok: '<svg class="mark" viewBox="0 0 24 24"><path d="m4 13 5 5L20 6"/></svg>', bad: '<svg class="mark" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>' };
const dot = (id) => `<span class="dot" style="--c:${NAIL_COLORS[id]}"></span>`;

let game, shownWord = '', guideOn = false, handT = 0;
const root = document.documentElement;
function paintUi(id) {
  const u = THEMES[id].ui; root.classList.toggle('light', u.light); root.style.colorScheme = u.light ? 'light' : 'dark';
  for (const [k, v] of Object.entries({ ivory: u.ink, gold: u.gold, on: u.on, ink: u.bg, veil: u.veil, chip: u.chip, btn: u.btn, hover: u.hover, display: u.display })) root.style.setProperty('--' + k, v);
  document.querySelector('meta[name=theme-color]').content = u.bg;
}
const ui = {
  level(l) {
    choices = null; this.tipOn = this.reading = false; $('tip').hidden = true; body.classList.remove('tip', 'reading'); $('stars').className = ''; body.classList.toggle('safe', !!l.safe); body.classList.remove('looking', 'peeking'); if (l.safe) return this.safeLevel(l);
    $('rule').innerHTML = l.text; $('end').hidden = true; body.classList.remove('won');
    $('name').textContent = l.lesson ? '' : `Level ${l.index + 1}: ${l.title}`;
    const row = (fall) => { const chips = l.tests.map((t, i) => (t.fall === fall ? `<button data-t="${i}" aria-label="See it without ${list(t.gone)}. It must ${fall ? 'fall' : 'stay up'}.">${[...t.gone].map(dot).join('')}</button>` : '')).join(''); return chips && `<div class="${fall ? 'fall' : 'stay'}"><b>${ICON[fall ? 'fall' : 'stay']}${fall ? 'Falls' : 'Stays up'} without</b>${chips}</div>`; };
    $('tests').className = l.tests.length > 6 ? 'many' : ''; $('tests').innerHTML = row(false) + row(true); this.coach = l.coach ? 'peek' : null;
    $('hint').classList.remove('nudge'); shownWord = '';
    body.classList.toggle('lesson', !!l.lesson); [...$('steps').children].forEach((i, k) => i.classList.toggle('on', k < (l.lesson ?? 3)));
    this.guide(!!l.lesson); this.say(l.coach ? 'Tap the red nail. See what happens without it.' : l.index === 1 ? 'You can tap any nail to test it.' : l.lesson === 1 ? 'Drag the string over the nail, then to the ring.' : l.lesson ? 'Drag it over red, over blue, then to the ring.' : '');
  },
  word(w, par) {
    if (w !== shownWord) this.clearMarks();
    $('word').classList.toggle('long', w.length > 6); const keep = [...w].findIndex((c, i) => c !== shownWord[i]);
    $('word').innerHTML = [...w].map((c, i) => `<li class="${c === nailOf(c) ? 'cw' : 'ccw'}${w.length > shownWord.length && keep >= 0 && i >= keep ? ' new' : ''}" style="--c:${NAIL_COLORS[nailOf(c)]}" aria-label="${NAMES[nailOf(c)]} ${c === nailOf(c) ? 'clockwise' : 'anticlockwise'}">${TURN}</li>`).join('');
    $('count').innerHTML = `<span>${w ? turns(w.length) : ''}</span><span class="goal">${starRow(starsFor(w.length, par))}in ${par}</span>`;
    if (game?.mode === 'wind' && !game.level.lesson) { if (this.coach === 'wind' && w === 'abAB') this.say('The trap is ready! Drag the end to the ring.'); else if (w && !shownWord && !game.level.start) this.say('Tap a nail to test it. Ready? Drag the end to the ring.'); }
    const was = shownWord; shownWord = w; this.buttons(); if (was !== w) this.tipWord();
  },
  /** Messages and the hint card sit above the turns, however many lines those take. */
  lift() { const r = $('trail').getBoundingClientRect(); if (r.height) root.style.setProperty('--lift', `${Math.round(innerHeight - r.top + 8)}px`); else root.style.removeProperty('--lift'); },
  buttons() { this.lift(); const e = !shownWord; $('undo').disabled = $('clear').disabled = e; },
  // ----- the hint card: the idea, a check of what is wound, the next move -----
  tip(on, fresh = false) {
    const l = game.level, p = PLANS[l.rule]; if (on && (!p || l.safe || l.lesson || game.mode !== 'wind')) return; this.tipOn = on; $('tip').hidden = !on; body.classList.toggle('tip', on); if (!on) return this.full(false);
    $('hint').classList.remove('nudge'); this.hint(null); this.full(true); $('tipTitle').textContent = fresh ? 'New idea' : 'How it works'; $('tipText').className = ''; $('tipText').innerHTML = p.why; this.steps(); this.fix = 0; $('tipCheck').textContent = 'Check my string';
  },
  /** While the whole card is open the view makes room for it, so it never hides the nails. */
  full(on) { this.reading = on; $('tip').classList.toggle('min', !on); body.classList.toggle('reading', on); requestAnimationFrame(() => { if (game.mode === 'wind') game.refit(false); }); },
  steps() { const l = game.level, n = stepsDone(shownWord, l); $('tipSteps').innerHTML = (PLANS[l.rule].steps ?? []).map(([t], i) => `<li class="${i < n ? 'done' : i === n ? 'now' : ''}">${t}</li>`).join(''); },
  tipCheck() {
    if (this.fix) { const k = shownWord.length - this.fix; this.fix = 0; $('tipCheck').textContent = 'Check my string'; $('tipText').textContent = 'Going back…'; $('tipText').className = ''; return game.backTo(k); }
    const r = check(shownWord, game.level); $('tipTitle').textContent = 'Your string'; $('tipText').textContent = r.text; $('tipText').className = r.extra ? 'bad' : shownWord ? 'good' : ''; this.good = r.good; game.check();
    if (r.extra) { this.fix = r.extra; $('tipCheck').textContent = `Undo ${turns(r.extra)}`; }
  },
  /** The string changed: tick off steps, and drop a verdict that no longer applies. */
  tipWord() { if (!this.tipOn || game.level.lesson) return; this.steps(); if (this.fix || $('tipTitle').textContent === 'Your string') { this.fix = 0; $('tipCheck').textContent = 'Check my string'; $('tipTitle').textContent = 'How it works'; $('tipText').className = ''; $('tipText').innerHTML = PLANS[game.level.rule].why; } },
  /** A dotted path and a hand that shows the next move. */
  guide(on) { guideOn = on; handT = 0; if (!on) { $('guide').innerHTML = ''; $('hand').classList.remove('on'); } },
  drawGuide(dt) {
    if (this.pull) return this.placePulls();
    if (this.coach === 'peek' && game.mode === 'wind' && !game.peeked) { const q = game.stage.toScreen(game.nails[0].x, game.nails[0].y, 1.45), h = $('hand'); h.style.translate = `${q.x + 4}px ${q.y + 8}px`; h.classList.add('on', 'tap'); return; } if (!guideOn) return; const g = game.guidePath(), hand = $('hand'); if (!g) { $('guide').innerHTML = ''; hand.classList.remove('on'); return; }
    const p = g.map((q) => game.stage.toScreen(q.x, q.y, 0.9)); let len = 0; const at = p.map((q, i) => (len += i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0));
    $('guide').innerHTML = `<path d="M${p.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}"/>`;
    if (game.held) { handT = -0.5; hand.classList.remove('on'); return; }
    handT += dt; const T = 0.5 + len / 300, t = ((handT % (T + 0.9)) - 0.35) / T, d = Math.min(1, Math.max(0, t)) * len; let i = 1; while (i < p.length - 1 && at[i] < d) i++;
    const k = (d - at[i - 1]) / Math.max(1e-3, at[i] - at[i - 1]), x = p[i - 1].x + (p[i].x - p[i - 1].x) * k, y = p[i - 1].y + (p[i].y - p[i - 1].y) * k;
    hand.style.translate = `${x}px ${y}px`; hand.classList.toggle('on', handT > 0 && t < 1.12); hand.classList.remove('tap');
  },
  // ----- Safe Hands -----
  safeLevel(l) {
    if (l.demo) { $('end').hidden = true; body.classList.remove('won', 'lesson'); this.coach = null; this.guide(false); this.hint(null); this.say(''); return; }
    $('rule').innerHTML = l.text; $('end').hidden = true; body.classList.remove('won', 'lesson'); $('name').textContent = `${safe.day ? `Daily #${safe.day}` : 'Safe Hands'}: picture ${l.step + 1} of ${RUN_LENGTH}`; this.coach = null; this.guide(false); this.hint(null); shownWord = '';
    $('tests').className = ''; this.pips(); $('look').disabled = safe.looked; $('look').classList.remove('on');
    this.picked = null; this.say(''); if (safe.first && !l.step && !safe.tried) { this.say('Watch the string. Each turn is a circle below.'); safe.lead = setTimeout(() => { if (game.level === l && this.pull && !this.picked) { game.follow(); $('follow').classList.add('on'); } }, 900); }
  },
  pips() { $('tests').innerHTML = `<div class="pips" role="img" aria-label="Picture ${safe.at + 1} of ${RUN_LENGTH}">${safe.run.map((_, i) => { const r = safe.results[i]; return `<i class="${r ?? ''}${i === safe.at && !r ? 'now' : ''}">${r ? MARK[r] : ''}</i>`; }).join('')}</div>`; },
  tokens(w, out, take) {
    if (game.level.demo) return;
    $('word').classList.toggle('long', w.length > 6); $('word').innerHTML = [...w].map((c) => `<li class="${c === nailOf(c) ? 'cw' : 'ccw'}" style="--c:${NAIL_COLORS[nailOf(c)]}" aria-label="${NAMES[nailOf(c)]} ${c === nailOf(c) ? 'clockwise' : 'anticlockwise'}">${TURN}</li>`).join('');
    shownWord = w; $('count').textContent = `Out: ${out} of ${take}`; this.lift();
  },
  safePulled(was, id, out, take) { $('count').textContent = `Out: ${out} of ${take}`; this.say(because(was, id), 'good'); },
  /** Written down the moment it is decided, so a reload cannot take back a drop. */
  verdict(ok) { if (!safe || safe.results[safe.at]) return; safe.results[safe.at] = ok ? 'ok' : 'bad'; if (safe.day) saveDaily(); },
  safeEnd(ok, was, id) {
    this.pips(); if (safe.day) return this.dailyStep(ok, was, id);
    if (ok && safe.at < RUN_LENGTH - 1) { safe.at++; safe.tried = false; return showSafe(); }
    const saved = safe.results.filter((r) => r === 'ok').length, best = Number(store.get('safe.best')) || 0; if (ok) { safe.done = true; game.rest(); store.set('safe.best', Math.max(best, saved)); }
    $('endTitle').textContent = !ok ? 'It fell!' : saved === RUN_LENGTH ? 'Perfect!' : saved >= 3 ? 'Good job!' : 'Keep trying!';
    $('endText').textContent = !ok ? because(was, id) : saved === RUN_LENGTH ? 'You saved all 5 pictures.' : `You saved ${saved} of ${RUN_LENGTH} on the first try.${best > saved ? ` Your best is ${best}.` : ''}`;
    $('stars').hidden = !ok; $('stars').innerHTML = ok ? starRow(runStars(saved)) : ''; if (!ok) safe.tried = true;
    $('next').hidden = false; $('next').textContent = ok ? 'Play again' : 'Try again'; $('again').hidden = !ok; $('again').classList.remove('main'); $('again').textContent = 'Home'; $('replay').hidden = ok;
    $('end').hidden = false; body.classList.add('won'); this.say(''); $('next').focus({ preventScroll: true });
  },
  /** Next picture of the day; a double tap must not skip one. */
  dailyStep(ok, was, id) {
    const last = safe.at === RUN_LENGTH - 1, mine = safe, at = safe.at, on = () => { if (last) return showDaily(); if (safe !== mine || safe.at !== at) return; safe.at++; showSafe(); }; if (ok) { if (last) game.rest(); return on(); }
    choices = { next: on }; $('endTitle').textContent = 'It fell!'; $('endText').textContent = because(was, id); $('stars').hidden = true; $('next').hidden = false; $('next').textContent = last ? 'See result' : 'Next'; $('again').hidden = true; $('replay').hidden = false;
    $('end').hidden = false; body.classList.add('won'); this.say(''); $('next').focus({ preventScroll: true });
  },
  /** The glow reaches turn i of the string; null when it is done. */
  traced(i) {
    if (i === null) { $('follow').classList.remove('on'); for (const e of $('word').children) e.classList.remove('lit'); if (safe?.first && !safe.at && !this.picked && this.pull) this.say('Now tap a nail.'); return; }
    const e = $('word').children[i]; if (!e) return; e.classList.add('lit'); if (!game.level.safe) e.classList.add(i < this.good ? 'fine' : 'stray'); setTimeout(() => e.classList.remove('lit'), 420);
  },
  /** First tap: that nail's turns step aside so the rest can be read. Second tap: pull it. */
  pick(id) {
    if (this.picked === id) { this.picked = null; return game.pullNail?.(id); }
    game.unfollow(); this.picked = id; audio.wrap(); [...$('pulls').children].forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.querySelector('span')?.remove(); if (on) b.insertAdjacentHTML('beforeend', `<span>Pull ${NAMES[id]}</span>`); });
    [...$('word').children].forEach((e, i) => { e.classList.remove('gone', 'caught', 'lit', 'left', 'right'); e.classList.toggle('off', nailOf(shownWord[i]) === id); });
    this.pairs(safe.first || safe.tried); const l = game.level; if (safe.first && l.word === 'abA') this.say(pull(shownWord, id) ? '1 turn is left. It stays up. Tap again to pull.' : 'Same color, opposite arrows: they cancel. Nothing is left. It would fall.'); else if (safe.first || safe.tried) this.say('Next to each other, same color, opposite arrows: they cancel.'); else this.say('');
  },
  /** Turns that cancel bump into each other: the rule, without words. */
  pairs(on) {
    const live = [...$('word').children].map((e, i) => ({ e, c: shownWord[i] })).filter((q) => !q.e.classList.contains('off')); for (const q of live) q.e.classList.remove('left', 'right');
    if (on) for (let i = 0; i < live.length - 1; i++) if (live[i + 1].c === inverse(live[i].c)) { live[i].e.classList.add('left'); live[i + 1].e.classList.add('right'); i++; }
  },
  unpick() { this.picked = null; for (const e of $('word').children) e.classList.remove('off', 'left', 'right'); for (const b of $('pulls').children) { b.classList.remove('on'); b.querySelector('span')?.remove(); } },
  /** The one look of a run: the next nail tapped slides out and back instead of being pulled. */
  aim(on) { this.unpick(); game.unfollow(); body.classList.toggle('looking', on); $('look').classList.toggle('on', on); this.say(on ? 'Tap a nail to test it.' : ''); },
  async glance(id) {
    this.aim(false); safe.looked = true; if (safe.day) saveDaily(); $('look').disabled = true; const w = shownWord, left = pull(w, id), say = $('say'); game.glance(id); this.pulled(w, id);
    this.say(left ? `Without ${NAMES[id]}, it stays up.` : `Without ${NAMES[id]}, it falls.`, left ? 'good' : 'bad'); const said = say.textContent, l = game.level;
    await game.wait(2.6); if (game.level !== l || !this.pull) return; for (const e of $('word').children) e.classList.remove('gone', 'caught'); if (say.textContent === said) this.say('You have no more tests.');
  },
  askPull(nails, quiet) {
    if (game?.level?.demo) nails = null; this.picked = null;
    this.pull = nails; const box = $('pulls'); box.innerHTML = ''; $('hand').classList.remove('on', 'tap'); if (!nails) return;
    if (!quiet) this.say(nails.length > 1 ? 'Tap a nail to pull it out.' : 'Tap the nail to pull it out.');
    for (const n of nails) { // the nail itself is the button: a tap, a click or a tug all pull it
      const b = document.createElement('button'), go = (e) => { e.preventDefault(); lastTouch = performance.now(); audio.wake(); if (!quiet) return game.pullNail?.(n.id); if (e.type !== 'click' || dragged) return; if (body.classList.contains('looking')) return this.glance(n.id); this.pick(n.id); };
      b.dataset.id = n.id;
      b.innerHTML = quiet ? '<i></i>' : `<i></i><span>${nails.length > 1 ? `Pull ${NAMES[n.id]}` : 'Pull the nail'}</span>`; if (quiet) b.setAttribute('aria-label', `Pull the ${NAMES[n.id]} nail`); b.onpointerdown = go; b.onclick = go; box.append(b);
    }
    this.placePulls();
  },
  placePulls() {
    if (game.level.safe) { // tap areas may touch but never overlap, so a tap always means the nail under it
      const at = game.nails.map((n) => game.stage.toScreen(n.x, n.y, 1.45)); let gap = 76; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) gap = Math.min(gap, Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y)); $('pulls').style.setProperty('--d', `${Math.max(30, gap).toFixed(0)}px`);
    }
    this.pull.forEach((n, i) => { const q = game.stage.toScreen(n.x, n.y, 1.45), b = $('pulls').children[i]; if (b) { b.style.left = q.x + 'px'; b.style.top = q.y + 'px'; b.style.setProperty('--dx', `${Math.min(0, innerWidth - 66 - q.x) + Math.max(0, 66 - q.x)}px`); }
      if (safe?.first && game.level.word === 'abA' && n.id === 'a' && !body.classList.contains('looking')) { const h = $('hand'); h.style.translate = `${q.x + 4}px ${q.y + 8}px`; h.classList.toggle('on', !game.trace && this.picked !== 'b'); h.classList.add('tap'); }   // the first picture shows what to tap
      if (this.pull.length === 1 && !game.level.safe) { const h = $('hand'); h.style.translate = `${q.x + 4}px ${q.y + 8}px`; h.classList.add('on', 'tap'); } });
  },
  short() { this.say('No more string. Go back a little.'); },
  lessonDone(k, fell, id) {
    this.say(''); const other = NAMES[id === 'a' ? 'b' : 'a'];
    $('endTitle').textContent = k === 1 ? 'It fell!' : fell ? 'It fell!' : 'It stays up';
    $('endText').textContent = k === 1 ? 'No nail holds the string. Now try 2 nails.' : (fell ? 'Only 1 nail was holding it. ' : `The ${other} nail still holds it. `) + 'Now make a trap: pull any nail, and it falls.';
    $('stars').hidden = true; $('next').textContent = k === 1 ? 'Two nails' : 'Set a trap'; for (const b of ['again', 'replay']) $(b).hidden = true; $('next').hidden = false; $('end').hidden = false; body.classList.add('won'); $('next').focus({ preventScroll: true });
  },
  // ----- peeking -----
  clearMarks() { for (const b of $('tests').querySelectorAll('[data-t]')) { b.classList.remove('ok', 'bad'); b.querySelector('.mark')?.remove(); } },
  mark(i, ok) { const b = $('tests').querySelector(`[data-t="${i}"]`); b.querySelector('.mark')?.remove(); b.classList.remove('ok', 'bad', 'now'); b.classList.add(ok ? 'ok' : 'bad'); b.insertAdjacentHTML('beforeend', MARK[ok ? 'ok' : 'bad']); },
  peek(w, gone, left) {
    const l = game.level, i = l.tests.findIndex((t) => t.gone === [...gone].sort().join('')), falls = left === ''; $('hand').classList.remove('on', 'tap'); body.classList.add('peeking');
    if (i >= 0) this.mark(i, falls === l.tests[i].fall);
    const all = [...$('tests').querySelectorAll('[data-t]')].every((b) => b.classList.contains('ok')), held = list([...new Set(left.toLowerCase())]);
    this.say(!w ? 'First, put the string over a nail.' : all ? 'All correct! Drag the end to the ring.' : falls ? `Without ${list(gone)}, it falls.` : `Without ${list(gone)}, it stays up. ${held[0].toUpperCase() + held.slice(1)} ${left.toLowerCase().replace(/(.)\1+/g, '$1').length > 1 && held.includes(' and ') ? 'hold' : 'holds'} it.`, i < 0 ? '' : falls === l.tests[i].fall ? 'good' : 'bad');
    this.pulled(w, gone);
  },
  peekOver() {
    this.pk = (this.pk ?? 0) + 1; body.classList.remove('peeking'); const w = shownWord; shownWord = w; const li = [...$('word').children]; for (const e of li) e.classList.remove('gone', 'caught', 'new');
    if (this.coach === 'peek') { this.coach = 'wind'; this.say('Blue still holds it. Follow the dots.'); this.guide(true); }
  },
  /** The trail shows why: that nail's turns go, then opposites cancel. */
  async pulled(w, gone) {
    const pk = (this.pk = (this.pk ?? 0) + 1);
    const li = [...$('word').children]; for (const e of li) e.classList.remove('gone', 'caught', 'left', 'right'); let live = [...w].map((c, i) => ({ c, el: li[i] }));
    for (const q of live) if (gone.includes(nailOf(q.c))) q.el?.classList.add('gone');
    live = live.filter((q) => !gone.includes(nailOf(q.c)));
    await game.wait(0.45); if (pk !== this.pk) return;
    for (let k; (k = live.findIndex((q, i) => live[i + 1]?.c === inverse(q.c))) >= 0;) { live[k].el?.classList.add('gone'); live[k + 1].el?.classList.add('gone'); live.splice(k, 2); await game.wait(0.26); if (pk !== this.pk) return; }
    for (const q of live) q.el?.classList.add('caught');
  },
  say(t, cls = '') { this.lift(); const s = $('say'); s.textContent = t; s.className = cls; },
  grabbed() { if (this.tipOn) { if (PLANS[game.level.rule].steps) this.full(false); else this.tip(false); } if (this.coach === 'peek') { this.coach = 'wind'; this.guide(true); $('hand').classList.remove('on', 'tap'); this.say('Follow the dots.'); return; } if ($('say').className || /Drag|Take|Try|Both|Over|Go|That|Tap|Every|Without/.test($('say').textContent)) this.say(''); },
  mode(m) { body.classList.toggle('busy', m !== 'wind' && !game?.level?.demo); },
  testing(i) { if (i <= 0) this.clearMarks(); for (const b of $('tests').querySelectorAll('[data-t]')) b.classList.toggle('now', +b.dataset.t === i); if (i < 0 && game.fails >= 2) $('hint').classList.add('nudge'); },
  result(i, ok) { this.mark(i, ok); },
  rewinding() { },
  pads(mode) { if (game?.level?.demo) return innerHeight < 480 ? { top: 40, bottom: 160 } : { top: 110, bottom: innerWidth > 680 ? 270 : 330 }; if (game?.level?.safe && innerHeight < 480 && mode === 'hang') return { top: 74, bottom: 48 }; const h = innerHeight, hd = (game?.level?.safe ? 22 : 0) + document.querySelector('header').offsetHeight - (game?.level?.tests.length > 6 ? 6 : 34); if (mode === 'wind' && this.reading) { const t = $('tip').getBoundingClientRect(); return h < 480 ? { top: hd, bottom: 60, right: 345 } : { top: Math.min(hd + 24, h * 0.44), bottom: Math.min(h * 0.62, h - t.top + 14) }; } const goals = $('tests').offsetHeight + (h < 480 ? 14 : 26); if (!game?.level?.safe && !game?.level?.lesson && (mode === 'hang' || mode === 'pull')) return { top: Math.min(goals, h * 0.34), bottom: h < 480 ? 58 : Math.min(172, h * 0.24) }; return mode === 'fall' ? { top: Math.min(hd * 0.6, h * 0.12), bottom: Math.min(180, h * 0.24) } : { top: Math.min(hd + (h > innerWidth || h < 480 ? 0 : 26), h * (h > innerWidth ? 0.42 : 0.36)), bottom: mode === 'wind' ? Math.min(120, h * 0.18) : Math.min(196, h * 0.3) }; },
  hint(step, nails) {
    if (game?.level.lesson) return;
    const svg = $('arrows'); svg.innerHTML = ''; clearTimeout(this.ht); if (!step) return; $('hint').classList.remove('nudge');
    if (step.hook) return this.say('It works! Drag the end to the ring.');
    const n = nails.find((q) => q.id === step.nail), c = game.stage.toScreen(n.x, n.y, 1.2), e = game.stage.toScreen(n.x + 1.0, n.y, 1.2), r = e.x - c.x, s = step.letter === step.nail ? 1 : -1;
    const x = (a) => (c.x - s * Math.cos(a) * r).toFixed(1), y = (a) => (c.y - Math.sin(a) * r).toFixed(1), a0 = -0.7, a1 = Math.PI + 0.6;
    const tx = Math.sin(a1) * s, ty = -Math.cos(a1), px = +x(a1), py = +y(a1), L = 15, W = 10;   // travel direction at the tip
    svg.innerHTML = `<path class="run" pathLength="1" d="M${x(a0)} ${y(a0)}A${r} ${r} 0 1 ${s > 0 ? 1 : 0} ${px} ${py}"/><path class="tip" d="M${px + tx * L} ${py + ty * L}L${px - ty * W} ${py + tx * W}L${px + ty * W} ${py - tx * W}Z"/>`;
    this.say(step.undo ? `Go back: ${NAMES[step.nail]} nail. Follow the arrow.` : `Next: ${NAMES[step.nail]} nail. Follow the arrow.`);
    this.ht = setTimeout(() => { svg.innerHTML = ''; }, 9000);
  },
  win(n, l) {
    const par = l.par, before = gained(l), got = starsFor(n, par); store.set('best.' + l.id, Math.min(n, bestOf(l))); const next = LEVELS[l.index + 1], done = LEVELS.filter((q) => gained(q)).length;
    store.set('at', (next ?? l).id); const turned = next && next.chapter !== l.chapter;
    $('endTitle').textContent = turned ? `${CHAPTERS[l.chapter].name}: done` : done === LEVELS.length ? 'You did it all!' : got === 3 ? ['Great trap!', 'Perfect!', 'Well done!'][l.index % 3] : 'It works!';
    const why = ['You made a trap! Pull any nail, and it falls.', 'Go over both nails, then back over both. That is the trick.', 'Pull one nail, and the turns on the other nail cancel.'][l.index];
    $('endText').textContent = (why ?? (got === 3 ? `${turns(n)}. This is the best possible!` : '')) + (got < 3 ? ` You used ${turns(n)}. Use ${par} for 3 stars.` : '') + (turned ? ` Next: ${CHAPTERS[next.chapter].name}.` : done === LEVELS.length ? ' You finished every level.' : '');
    $('stars').innerHTML = starRow(got); $('stars').hidden = false; void before;
    for (const b of ['again', 'replay']) $(b).hidden = false; $('again').classList.toggle('main', !next); $('again').textContent = got < 3 ? 'Try for 3 stars' : 'Play again'; $('next').hidden = !next; $('next').textContent = 'Next';
    $('end').hidden = false; body.classList.add('won'); this.coach = null; this.guide(false); this.say(''); $(next ? 'next' : 'again').focus({ preventScroll: true });
  },
};

const coarse = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
const forced = document.documentElement.dataset.tier;
const tier = forced || (coarse ? (mem <= 3 || cores <= 4 ? 'low' : 'mid') : cores <= 4 ? 'mid' : 'high');
const manual = !!window.__manual;
const audio = new Audio(store.get('sound') === 'off');
const asked = store.get('design'), design = THEMES[asked] ? asked : store.get('learned') ? CHAPTERS[current().chapter].room : 'sun'; paintUi(design);

async function boot() {
  const stage = new Stage(canvas, tier);
  await stage.load((p) => { $('bar').style.width = `${p * 90}%`; }, design);
  await document.fonts.ready.catch(() => {});
  game = new Game(stage, audio, ui, { calm: calmQuery.matches });
  calmQuery.addEventListener?.('change', (e) => { game.calm = e.matches; });
  rooms(stage); const link = location.hash; if (window.__skipIntro) play(current()); else { showHome(); if (link === '#safe') startSafe(); else if (link === '#daily') startDaily(); } game.refit(); game.update(0.016); stage.render();
  $('bar').style.width = '100%'; requestAnimationFrame(() => { $('load').classList.add('done'); setTimeout(() => $('load').remove(), 1000); });
  input(stage);
  window.__tn = { game, stage, ui, step(s, dt = 1 / 60) { return (async () => { for (let t = 0; t < s; t += dt) { game.update(dt); ui.drawGuide(dt); closer?.tick(dt); await 0; await 0; await 0; await 0; } })(); } };
  if (!manual) loop(stage);
}

function play(level) {
  closePanels(); leaveSafe(); body.classList.remove('home'); $('home').hidden = true; game.start(level); game.stage.setPainting(level.lesson ? null : PICTURES[level.index % PICTURES.length]);
  if (!level.lesson && NEW_IDEAS.includes(level.id) && !store.get('idea.' + level.id)) { store.set('idea.' + level.id, '1'); ui.tip(true, true); }
  if (level.lesson) { if (!store.get('design')) window.__go?.('sun', true); return; } store.set('learned', '1'); store.set('at', level.id); if (!store.get('design')) window.__go?.(CHAPTERS[level.chapter].room, true);
}
/** Safe Hands: five pictures in a row, and which of them were saved first time. */
let safe = null, choices = null;
// ----- the daily run -----
const today = () => window.__day ?? dayNumber(), parse = (k) => { try { return JSON.parse(store.get(k)); } catch { return null; } };
/** Saved data, with anything that makes no sense left out. */
const read = (k) => { const d = parse(k); if (!d || typeof d !== 'object') return null; if (k === 'daily') { const r = Array.isArray(d.results) ? d.results : [], stop = r.findIndex((q) => q !== 'ok' && q !== 'bad'); d.results = (stop < 0 ? r : r.slice(0, stop)).slice(0, RUN_LENGTH); } return d; };
const saveDaily = () => store.set('daily', JSON.stringify({ n: safe.day, results: safe.results, looked: safe.looked }));
const finished = (d, n) => d?.n === n && d.results?.length === RUN_LENGTH;
function startDaily() {
  const n = today(), d = read('daily'), mine = d?.n === n ? d : { results: [], looked: false }; if (finished(d, n)) return showDaily();
  closePanels(); leaveSafe(); safe = { day: n, first: !store.get('safe.best') && !read('streak'), lead: 0, run: dailyRun(n), at: mine.results.length, results: mine.results, looked: mine.looked, tried: false }; showSafe();
}
/** The day's result, over whatever is on the wall. */
function showDaily() {
  const d = safe?.day ? { n: safe.day, results: safe.results } : read('daily'), saved = d.results.filter((r) => r === 'ok').length, s = addDay(read('streak'), d.n, saved), run = streakNow(s, today()); store.set('streak', JSON.stringify(s));
  closePanels(); body.classList.remove('home'); $('home').hidden = true; clearTimeout(safe?.lead); ui.say(''); $('tests').innerHTML = '';
  $('endTitle').textContent = `Daily #${d.n}: ${saved} of ${RUN_LENGTH}`; $('stars').className = 'marks'; $('stars').hidden = false; $('stars').innerHTML = d.results.map((r, i) => `<i class="${r}" style="--i:${i}">${MARK[r]}</i>`).join('');
  $('endText').textContent = `${saved === RUN_LENGTH ? 'You saved them all! ' : ''}${run > 1 ? `${run} days in a row. ` : ''}${s.played > 1 ? `Best: ${s.best} days. ` : ''}New pictures in ${untilNext()}.`;
  $('next').hidden = false; $('next').textContent = 'Share'; $('again').hidden = false; $('again').classList.remove('main'); $('again').textContent = 'Home'; $('replay').hidden = true; $('end').hidden = false; body.classList.add('won'); $('next').focus({ preventScroll: true });
  choices = { again: showHome, next: async () => {
    const text = shareText(d.n, d.results, run, `${location.origin}${location.pathname}#daily`), b = $('next');
    if (coarse && navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied!'; } catch { b.textContent = 'Could not copy'; } setTimeout(() => { if (choices) b.textContent = 'Share'; }, 2200);
  } };
}
function leaveSafe() { clearTimeout(safe?.lead); safe = null; $('cut').classList.remove('on'); }
/** The front door: both games, side by side, over a picture that is quietly hanging there. */
function showHome() {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  closePanels(); leaveSafe(); const n = today(), d = read('daily'), begun = d?.n === n && d.results?.length, days = streakNow(read('streak'), n);
  $('dailyDate').textContent = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); $('dailyStreak').textContent = days ? `${days} day${days > 1 ? 's' : ''} in a row` : '';
  $('dailyAt').textContent = finished(d, n) ? `${d.results.filter((r) => r === 'ok').length} of ${RUN_LENGTH} today. New in ${untilNext()}.` : begun ? `Continue: picture ${begun + 1} of ${RUN_LENGTH}.` : '5 new pictures every day.';
  const solved = LEVELS.filter((l) => gained(l)).length, best = Number(store.get('safe.best')) || 0, fresh = !store.get('learned') && !best;
  $('trapAt').textContent = solved ? `${solved} of ${LEVELS.length} done` : store.get('learned') ? `Level ${current().index + 1} of ${LEVELS.length}` : 'Start here'; $('safeAt').textContent = best ? `Best: ${best} of ${RUN_LENGTH}` : 'New'; $('goTrap').classList.toggle('first', fresh);
  body.classList.remove('safe', 'busy', 'looking', 'peeking'); body.classList.add('home'); $('home').hidden = false; game.start(DEMO);
}
function startSafe() { closePanels(); leaveSafe(); safe = { first: !store.get('safe.best'), lead: 0, run: makeRun(window.__seed ?? (Math.random() * 2 ** 31) | 0, !store.get('safe.best')), at: 0, results: [], looked: false, tried: false }; showSafe(); }
async function showSafe() {
  const cut = $('cut'), mine = safe; cut.classList.add('on'); await new Promise((r) => setTimeout(r, calmQuery.matches ? 20 : 300)); if (safe !== mine) return;
  if (!store.get('design')) await window.__go?.(safe.day ? ROOMS[safe.day % ROOMS.length] : 'salon', true); await game.stage.setPainting(PICTURES[(safe.at * 2 + 1 + (safe.day ?? 0)) % PICTURES.length]); if (safe !== mine) return cut.classList.remove('on');
  clearTimeout(safe.lead); body.classList.remove('home'); $('home').hidden = true; game.start(safe.run[safe.at]); cut.classList.remove('on');
}
function current() { return LEVELS.find((l) => l.id === store.get('at')) ?? LEVELS[Math.min(LEVELS.length - 1, LEVELS.findLastIndex((l) => gained(l)) + 1)]; }
const panels = [['menu', 'levels'], ['scenes', 'scene']];
function closePanels(except) { for (const [p, b] of panels) if (p !== except) { $(p).hidden = true; $(b).setAttribute('aria-expanded', false); } }
function togglePanel(p, b) { const open = $(p).hidden; closePanels(p); $(p).hidden = !open; $(b).setAttribute('aria-expanded', open); if (open) ui.say(''); return open; }
function menu() {
  const total = LEVELS.reduce((a, l) => a + gained(l), 0);
  $('menu').innerHTML = `<p>${STAR.replace('<svg', '<svg class="star on"')}${total} of ${LEVELS.length * 3} stars</p>` + CHAPTERS.map((c, i) => `<h2>${c.name}</h2><div>${LEVELS.filter((l) => l.chapter === i).map((l) => { const g = gained(l); return `<button data-i="${l.index}" class="${g ? 'done' : ''}" aria-label="Level ${l.index + 1}, ${l.title}${g ? `, ${g} of 3 stars` : ''}" title="${l.title}" aria-current="${l === game.level}">${l.index + 1}<span>${starRow(g)}</span></button>`; }).join('')}</div>`).join('') + '<button class="wide" data-i="how">How to play</button>';
}
/** Rooms: every design is the same game, so switching never loses your place. */
function rooms(stage) {
  const el = $('scenes'), btn = $('scene'); let busy = false, want = null;
  const mark = () => [...el.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === stage.themeId));
  el.innerHTML = Object.entries(THEMES).map(([id, t]) => `<button data-id="${id}"><i style="background:linear-gradient(135deg,${t.ui.bg} 50%,${t.rope[2] ?? t.rope[1]} 50%)"></i>${t.name}</button>`).join('');
  /** One change at a time; of any that arrive meanwhile, only the last matters. */
  const go = async (id, auto) => {
    if (!auto) store.set('design', id); want = id; if (busy) return; busy = true;
    try { while (want !== stage.themeId) { const next = want; await stage.setTheme(next); paintUi(next); mark(); game.refit(false); } } catch { /* no connection: stay in this room and play on */ } finally { busy = false; }
  };
  btn.onclick = () => togglePanel('scenes', 'scene'); el.onclick = (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.id); };
  canvas.addEventListener('pointerdown', () => closePanels()); addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePanels(); if (ui.tipOn) ui.tip(false); if (ui.picked) { ui.unpick(); ui.say(''); } } }); mark(); window.__go = go;
}

/** Frame loop with a quality governor: drop resolution first, never the rules. */
function loop(stage) {
  let last = performance.now(), slow = 0, warm = 0, before = 0, sum = 0, n = 0, off = false; const times = (window.__frames = []);
  const set = (k) => { stage.scale = k; if (k < 0.75) stage.post.dof = false; stage.resize(); game.refit(false); slow = sum = n = 0; warm = 12; };
  const frame = (now) => {
    requestAnimationFrame(frame); const ms = now - last;
    if ((game.mode === 'wind' || (game.level.safe && ((ui.pull && !game.trace) || game.level.demo))) && !game.held && !game.auto && !guideOn && now - lastTouch > 20000 && ms < 30) return;   // rest the battery when nobody is playing
    last = now; if (document.hidden) return;
    game.update(ms / 1000); stage.render(); ui.drawGuide(ms / 1000); closer?.tick(ms / 1000); times.push(ms); if (times.length > 600) times.shift();
    if (off || ++warm < 20 || ms > 1500) return;
    sum += ms; n++; slow = ms > 21 ? slow + 1 : Math.max(0, slow - 0.5);
    if (before && n === 20) { // a phone in power-saving mode is capped, not slow: give the sharpness back
      const avg = sum / n; if (avg > 21 && avg > before.avg * 0.93) { set(before.scale); off = true; return; } before = 0;
    }
    if (!before && slow > (ms > 60 ? 8 : 30) && stage.scale > 0.5) { const b = { avg: sum / n, scale: stage.scale }; set(Math.max(0.5, stage.scale * 0.8)); before = b; }
  };
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });
}
for (const t of ['pointerdown', 'click', 'keydown']) document.addEventListener(t, () => { lastTouch = performance.now(); }, true);   // any touch wakes the picture
let lastTouch = performance.now(), dragged = false, closer = null;

function input(stage) {
  let id = null, tap = null;
  // ----- a closer look: pinch, wheel, or the magnifier; in Safe Hands a drag moves the view -----
  const pts = new Map(), btn = $('zoom'); let pinch = null, pan = null, finger = null; dragged = false;
  const can = () => !body.classList.contains('home') && !body.classList.contains('lesson') && $('end').hidden && (game.mode === 'wind' || (game.level.safe && !!ui.pull));
  const shown = () => { const on = stage.zoom.k > 1.02; btn.setAttribute('aria-pressed', on); btn.setAttribute('aria-label', on ? 'Zoom out' : 'Zoom in'); };
  const mine = (e) => e.target === canvas || e.target.closest?.('#pulls'), changed = () => { $('arrows').innerHTML = ''; lastTouch = performance.now(); shown(); };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  document.addEventListener('pointerdown', (e) => {
    if (!mine(e)) return; if (e.isPrimary) { pts.clear(); pinch = pan = null; } pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { dragged = false; if (game.level.safe && stage.zoom.k > 1.02) pan = { x: e.clientX, y: e.clientY }; }
    if (pts.size < 2) return; e.stopPropagation(); e.preventDefault(); dragged = true; pan = null; if (pts.size !== 2 || !can()) return;
    if (id !== null) { id = tap = null; game.held = null; canvas.classList.remove('held'); } pinch = { ...two(), from: { ...stage.zoom } };
  }, true);
  document.addEventListener('pointermove', (e) => {
    const q = pts.get(e.pointerId); if (!q) return; q.x = e.clientX; q.y = e.clientY;
    if (pinch && pts.size === 2) { const n = two(), f = pinch.from, k = Math.min(2.8, Math.max(1, (f.k * n.d) / pinch.d)); stage.look(k, f.x + pinch.x / f.k - n.x / k, f.y + pinch.y / f.k - n.y / k); changed(); }
    else if (pan && can() && (dragged || Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 8)) { dragged = true; const z = stage.zoom; stage.look(z.k, z.x - (e.clientX - pan.x) / z.k, z.y - (e.clientY - pan.y) / z.k); pan = { x: e.clientX, y: e.clientY }; changed(); }
  }, true);
  for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => { if (!pts.delete(e.pointerId)) return; pan = null; if (pinch) { pinch = null; if (stage.zoom.k < 1.1) stage.unzoom(); shown(); } }, true);
  document.addEventListener('wheel', (e) => { if (!mine(e) || !can()) return; stage.zoomAt(stage.zoom.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : e.deltaMode ? 0.05 : 0.0016)), e.clientX, e.clientY); if (stage.zoom.k < 1.03) stage.unzoom(); changed(); }, { passive: true });
  /** The magnifier goes straight to the nails, where the string is. */
  const toggle = () => { if (!can()) return; if (stage.zoom.k > 1.02) stage.unzoom(); else { const p = game.nails.map((n) => stage.toScreen(n.x, n.y, 1)), xs = p.map((q) => q.x), ys = p.map((q) => q.y), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2, k = Math.min(2.2, Math.max(1.35, (stage.w - 70) / (Math.max(...xs) - Math.min(...xs) + 40))); stage.look(k, x - stage.w / 2 / k, y + 26 - (stage.h * 0.42) / k); } changed(); };
  btn.onclick = () => { audio.wake(); toggle(); }; closer = { toggle, shown, tick(dt) { // carrying the string to the edge moves the view along
    if (btn.getAttribute('aria-pressed') === 'true' !== stage.zoom.k > 1.02) shown(); if (!game.held || stage.zoom.k < 1.02 || !finger) return; const z = stage.zoom, m = 64, v = (p, L) => (p < m ? p - m : p > L - m ? p - L + m : 0) * 7 * dt / z.k, x = v(finger.x, stage.w), y = v(finger.y - stage.h * 0.08, stage.h * 0.8);
    if (x || y) { stage.look(z.k, z.x + x, z.y + y); game.drag(finger.x, finger.y); } } };
  canvas.addEventListener('pointerdown', (e) => { audio.wake(); lastTouch = performance.now(); if (id !== null || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault();
    if (!/wind|won/.test(game.mode) && !game.level.lesson && !game.level.safe) game.hurry = true;             // a tap hurries the pulls along
    const nail = game.mode === 'wind' && !game.level.lesson && game.nailAt(e.clientX, e.clientY); tap = nail ? { nail, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    finger = { x: e.clientX, y: e.clientY }; if (game.grab(e.clientX, e.clientY, !!nail)) { id = e.pointerId; canvas.classList.add('held'); try { canvas.setPointerCapture(id); } catch { /* synthetic pointers */ } } });
  canvas.addEventListener('pointermove', (e) => { lastTouch = performance.now();
    if (e.pointerId === id) { finger = { x: e.clientX, y: e.clientY }; for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.drag(c.clientX, c.clientY); } else if (e.pointerType === 'mouse' && !game.held) { canvas.style.cursor = game.mode === 'wind' && !game.level.lesson && game.nailAt(e.clientX, e.clientY) ? 'pointer' : ''; stage.tilt.x += ((e.clientX / innerWidth - 0.5) * 2 - stage.tilt.x) * 0.06; stage.tilt.y += ((0.5 - e.clientY / innerHeight) * 2 - stage.tilt.y) * 0.06; } });
  const up = (e) => { if (e.pointerId !== id) return; id = null; canvas.classList.remove('held'); if (tap && e.type === 'pointerup' && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 9 && e.timeStamp - tap.t < 500) { game.held = null; game.peek(tap.nail); return; } game.drop(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'wheel', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => { if (e.cancelable && !e.target.closest?.('button,#menu')) e.preventDefault(); }, { passive: false });
  const follow = () => { if (location.hash === '#daily') startDaily(); else if (location.hash === '#safe') startSafe(); };
  addEventListener('hashchange', follow); document.addEventListener('visibilitychange', () => { if (!document.hidden && body.classList.contains('home')) showHome(); });   // the day may have changed
  addEventListener('resize', () => { stage.resize(); game.refit(); ui.lift(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button')) return; audio.wake(); lastTouch = performance.now(); const k = e.key.toLowerCase();
    if (k.length === 1 && game.level.ids.includes(k)) game.autoWind(e.shiftKey ? k.toUpperCase() : k); else if (k === 'backspace' || k === 'z') game.undo(); else if (k === 'enter') game.autoHook(); else if (k === 'h') ui.tip(!ui.tipOn); else if ('+=-0'.includes(k)) { if ((k === '+' || k === '=') === stage.zoom.k < 1.02) closer.toggle(); return; } else return;
    ui.grabbed(); e.preventDefault();
  });
  const on = (b, f) => $(b).addEventListener('click', () => { audio.wake(); lastTouch = performance.now(); f(); });
  on('undo', () => game.undo()); on('clear', () => game.clear()); on('hint', () => { if (ui.tipOn && !$('tip').classList.contains('min')) return ui.tip(false); if (!game.level.lesson) ui.tip(true); }); on('tipClose', () => ui.tip(false)); on('tipCheck', () => ui.tipCheck()); on('tipMove', () => { ui.tip(false); game.hint(); }); $('tipSteps').addEventListener('click', () => { if ($('tip').classList.contains('min')) ui.tip(true); }); on('again', () => (choices?.again ? choices.again() : game.level.safe ? showHome() : game.again())); on('goHome', showHome); on('goTrap', () => play(store.get('learned') ? current() : LESSONS[0])); on('goSafe', startSafe); on('goDaily', startDaily); on('follow', () => { if (!ui.pull) return; if (game.trace) return game.unfollow(); ui.aim(false); game.follow(); $('follow').classList.add('on'); }); on('look', () => { if (game.level.safe && ui.pull) ui.aim(!body.classList.contains('looking')); }); on('replay', () => game.replay());
  on('next', () => (choices?.next ? choices.next() : game.level.safe ? (safe.done ? startSafe() : showSafe()) : play(game.level.lesson === 1 ? LESSONS[1] : game.level.lesson ? current() : LEVELS[game.level.index + 1]))); on('skip', () => play(current()));
  $('tests').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); const t = b && game.level.tests[b.dataset.t]; if (t) { audio.wake(); game.peek(t.gone); } });
  on('levels', () => { if (togglePanel('menu', 'levels')) menu(); });
  $('menu').addEventListener('click', (e) => { const i = e.target.closest('button')?.dataset.i; if (i) play(i === 'how' ? LESSONS[0] : LEVELS[i]); });
  on('sound', () => { const m = !audio.muted; audio.mute(m); store.set('sound', m ? 'off' : 'on'); $('sound').setAttribute('aria-pressed', !m); });
  $('sound').setAttribute('aria-pressed', !audio.muted);
}
boot().catch((e) => { console.error(e); $('load').innerHTML = '<h1>Two Nails</h1><p>This browser could not start the 3D view.</p>'; });
