import { Stage } from './scene/stage.js';
import { Game } from './game/game.js';
import { Audio } from './game/audio.js';
import { LEVELS, LESSONS, NAMES, PICTURES, proven } from './game/levels.js';
import { THEMES } from './scene/themes.js';
import { NAIL_COLORS } from './scene/nails.js';
import { nailOf, inverse } from './core/word.js';

const bestOf = (l) => Number(store.get('best.' + l.rule)) || Infinity;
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
    $('rule').innerHTML = l.text; $('end').hidden = true; body.classList.remove('won');
const many = l.nails.length > 2; $('tests').classList.toggle('many', many); $('name').textContent = l.lesson ? '' : `${l.index + 1}. ${l.title}`;
    $('tests').innerHTML = l.tests.map((t) => { const names = [...t.gone].map((c) => NAMES[c]).join(' and '), end = t.fall ? 'falls' : 'stays'; return `<li aria-label="Pull ${names}: it ${end}">${[...t.gone].map(dot).join('')}<span>${many ? end : `Pull ${names}: ${end}`}</span></li>`; }).join('');
    $('hint').classList.remove('nudge'); shownWord = '';
    body.classList.toggle('lesson', !!l.lesson); [...$('steps').children].forEach((i, k) => i.classList.toggle('on', k < (l.lesson ?? 3)));
    this.guide(!!l.lesson); this.say(l.lesson === 1 ? 'Drag the end of the string over the nail, then onto the ring' : l.lesson ? 'Over the red nail, over the blue nail, then onto the ring' : l.index ? '' : 'Both nails must matter. Wind the string any way you like.');
  },
  word(w, par) {
    $('word').classList.toggle('long', w.length > 6); const keep = [...w].findIndex((c, i) => c !== shownWord[i]);
    $('word').innerHTML = [...w].map((c, i) => `<li class="${c === nailOf(c) ? 'cw' : 'ccw'}${w.length > shownWord.length && keep >= 0 && i >= keep ? ' new' : ''}" style="--c:${NAIL_COLORS[nailOf(c)]}" aria-label="${NAMES[nailOf(c)]} ${c === nailOf(c) ? 'clockwise' : 'anticlockwise'}">${TURN}</li>`).join('');
    $('count').textContent = w ? `${w.length} winding${w.length > 1 ? 's' : ''}, par ${par}` : `Par ${par}`;
    if (game?.mode === 'wind' && !game.level.lesson) { if (w && !shownWord) this.say('When you are ready, hook it on the glowing ring'); else if (!w && shownWord) this.say(''); }
    shownWord = w; this.buttons();
  },
  buttons() { const e = !shownWord; $('undo').disabled = $('clear').disabled = e; },
  /** A dotted path and a hand that shows the next move. */
  guide(on) { guideOn = on; handT = 0; if (!on) { $('guide').innerHTML = ''; $('hand').classList.remove('on'); } },
  drawGuide(dt) {
    if (this.pull) return this.placePulls(); if (!guideOn) return; const g = game.guidePath(), hand = $('hand'); if (!g) { $('guide').innerHTML = ''; hand.classList.remove('on'); return; }
    const p = g.map((q) => game.stage.toScreen(q.x, q.y, 0.9)); let len = 0; const at = p.map((q, i) => (len += i ? Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0));
    $('guide').innerHTML = `<path d="M${p.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}"/>`;
    if (game.held) { handT = -0.5; hand.classList.remove('on'); return; }
    handT += dt; const T = 0.5 + len / 300, t = ((handT % (T + 0.9)) - 0.35) / T, d = Math.min(1, Math.max(0, t)) * len; let i = 1; while (i < p.length - 1 && at[i] < d) i++;
    const k = (d - at[i - 1]) / Math.max(1e-3, at[i] - at[i - 1]), x = p[i - 1].x + (p[i].x - p[i - 1].x) * k, y = p[i - 1].y + (p[i].y - p[i - 1].y) * k;
    hand.style.translate = `${x}px ${y}px`; hand.classList.toggle('on', handT > 0 && t < 1.12); hand.classList.remove('tap');
  },
  askPull(nails) {
    this.pull = nails; const box = $('pulls'); box.innerHTML = ''; $('hand').classList.remove('on', 'tap'); if (!nails) return;
    this.say(nails.length > 1 ? 'It holds. Tap one of the nails to pull it out.' : 'It holds. Tap the nail to pull it out.');
    for (const n of nails) { // the nail itself is the button: a tap, a click or a tug all pull it
      const b = document.createElement('button'), go = (e) => { e.preventDefault(); lastTouch = performance.now(); audio.wake(); game.pullNail?.(n.id); };
      b.innerHTML = `<i></i><span>${nails.length > 1 ? `Pull ${NAMES[n.id]}` : 'Pull the nail'}</span>`; b.onpointerdown = go; b.onclick = go; box.append(b);
    }
    this.placePulls();
  },
  placePulls() {
    this.pull.forEach((n, i) => { const q = game.stage.toScreen(n.x, n.y, 1.45), b = $('pulls').children[i]; if (b) { b.style.left = q.x + 'px'; b.style.top = q.y + 'px'; }
      if (this.pull.length === 1) { const h = $('hand'); h.style.translate = `${q.x + 4}px ${q.y + 8}px`; h.classList.add('on', 'tap'); } });
  },
  short() { this.say("That's all the string. Unwind a little."); },
  lessonDone(k, fell, id) {
    this.say(''); const other = NAMES[id === 'a' ? 'b' : 'a'];
    $('endTitle').textContent = k === 1 ? 'No nail, no picture' : fell ? 'Down it came' : 'Still up';
    $('endText').textContent = k === 1 ? 'The string slipped free, so it fell. Now try it with two nails.' : (fell ? 'That time only one nail was holding it. ' : `The ${other} nail is still holding it. That is the normal way to hang a picture. `) + 'Can you wind the string so it falls whichever nail is pulled?';
    $('next').textContent = k === 1 ? 'Two nails' : 'Try the trick'; for (const b of ['again', 'replay']) $(b).hidden = true; $('next').hidden = false; $('end').hidden = false; body.classList.add('won'); $('next').focus({ preventScroll: true });
  },
  /** During a pull the trail shows why: that nail's turns go, then opposites cancel. */
  async pulled(w, gone) {
    const li = [...$('word').children]; let live = [...w].map((c, i) => ({ c, el: li[i] }));
    for (const q of live) if (gone.includes(nailOf(q.c))) q.el?.classList.add('gone');
    live = live.filter((q) => !gone.includes(nailOf(q.c)));
    await game.wait(0.45);
    for (let k; (k = live.findIndex((q, i) => live[i + 1]?.c === inverse(q.c))) >= 0;) { live[k].el?.classList.add('gone'); live[k + 1].el?.classList.add('gone'); live.splice(k, 2); await game.wait(0.22); }
    for (const q of live) q.el?.classList.add('caught');
  },
  say(t, cls = '') { const s = $('say'); s.textContent = t; s.className = cls; },
  grabbed() { if ($('say').className || /Drag|Take|Try|Both|Over|Go|That/.test($('say').textContent)) this.say(''); },
  mode(m) { body.classList.toggle('busy', m !== 'wind'); },
  testing(i) { [...$('tests').children].forEach((li, k) => { li.classList.toggle('now', k === i); if (i < 0) { li.classList.remove('ok', 'bad'); li.querySelector('.mark')?.remove(); } }); if (i < 0 && game.fails >= 1) $('hint').classList.add('nudge'); },
  result(i, ok) { const li = $('tests').children[i]; li.classList.remove('now'); li.classList.add(ok ? 'ok' : 'bad'); li.insertAdjacentHTML('beforeend', MARK[ok ? 'ok' : 'bad']); },
  rewinding() { },
  pads(mode) { const h = innerHeight, hd = document.querySelector('header').offsetHeight - 34; return mode === 'fall' ? { top: Math.min(hd * 0.6, h * 0.12), bottom: Math.min(180, h * 0.24) } : { top: Math.min(hd, h * 0.24), bottom: mode === 'wind' ? Math.min(120, h * 0.18) : Math.min(196, h * 0.3) }; },
  hint(step, nails) {
    if (game?.level.lesson) return;
    const svg = $('arrows'); svg.innerHTML = ''; clearTimeout(this.ht); if (!step) return; $('hint').classList.remove('nudge');
    if (step.hook) return this.say('That will do it. Hook the end on the glowing ring.');
    const n = nails.find((q) => q.id === step.nail), c = game.stage.toScreen(n.x, n.y, 1.2), e = game.stage.toScreen(n.x + 1.0, n.y, 1.2), r = e.x - c.x, s = step.letter === step.nail ? 1 : -1;
    const x = (a) => (c.x - s * Math.cos(a) * r).toFixed(1), y = (a) => (c.y - Math.sin(a) * r).toFixed(1), a0 = -0.7, a1 = Math.PI + 0.6;
    const tx = Math.sin(a1) * s, ty = -Math.cos(a1), px = +x(a1), py = +y(a1), L = 15, W = 10;   // travel direction at the tip
    svg.innerHTML = `<path class="run" pathLength="1" d="M${x(a0)} ${y(a0)}A${r} ${r} 0 1 ${s > 0 ? 1 : 0} ${px} ${py}"/><path class="tip" d="M${px + tx * L} ${py + ty * L}L${px - ty * W} ${py + tx * W}L${px + ty * W} ${py - tx * W}Z"/>`;
    this.say(step.undo ? `Unwind the last turn: back over the ${NAMES[step.nail]} nail, ${s > 0 ? 'clockwise' : 'anticlockwise'}.` : `Next: over the ${NAMES[step.nail]} nail, ${s > 0 ? 'clockwise' : 'anticlockwise'}.`);
    this.ht = setTimeout(() => { svg.innerHTML = ''; }, 9000);
  },
win(n, l) {
    const par = l.par, best = Math.min(n, bestOf(l)); store.set('best.' + l.rule, best); store.set('level', Math.min(LEVELS.length - 1, l.index + 1));
    const next = LEVELS[l.index + 1], left = LEVELS.filter((q) => bestOf(q) === Infinity).length;
    $('endTitle').textContent = !next && !left ? 'Master thief' : n < par ? 'A new record' : n === par ? 'Perfectly sabotaged' : 'Down it comes';
    for (const b of ['again', 'replay']) $(b).hidden = false; $('again').classList.toggle('main', !next); $('next').hidden = !next; $('next').textContent = 'Next picture';
    $('endText').textContent = n < par ? `${n} windings. The best we knew was ${par}!` : n === par ? (proven(l) ? `${n} windings, and nobody can do it in fewer.` : `${n} windings, the shortest answer known.`) : `Solved in ${n} windings. It can be done in ${par}.`;
    if (!next && !left) $('endText').textContent += ' That was every picture in the house.';
    $('end').hidden = false; body.classList.add('won'); this.say(''); $(next ? 'next' : 'again').focus({ preventScroll: true });
  },
};

const coarse = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
const forced = document.documentElement.dataset.tier;
const tier = forced || (coarse ? (mem <= 3 || cores <= 4 ? 'low' : 'mid') : cores <= 4 ? 'mid' : 'high');
const manual = !!window.__manual;
const audio = new Audio(store.get('sound') === 'off');
const asked = store.get('design'), design = THEMES[asked] ? asked : 'sun'; paintUi(design);

async function boot() {
  const stage = new Stage(canvas, tier);
  await stage.load((p) => { $('bar').style.width = `${p * 90}%`; }, design);
  await document.fonts.ready.catch(() => {});
  game = new Game(stage, audio, ui, { calm: calmQuery.matches });
  calmQuery.addEventListener?.('change', (e) => { game.calm = e.matches; });
  play(store.get('learned') || window.__skipIntro ? current() : LESSONS[0]); rooms(stage); game.refit(); game.update(0.016); stage.render();
  $('bar').style.width = '100%'; requestAnimationFrame(() => { $('load').classList.add('done'); setTimeout(() => $('load').remove(), 1000); });
  input(stage);
  window.__tn = { game, stage, ui, step(s, dt = 1 / 60) { return (async () => { for (let t = 0; t < s; t += dt) { game.update(dt); ui.drawGuide(dt); await 0; await 0; await 0; await 0; } })(); } };
  if (!manual) loop(stage);
}

function play(level) {
  closePanels(); game.start(level); game.stage.setPainting(level.lesson ? null : PICTURES[level.index % PICTURES.length]); if (!level.lesson) { store.set('learned', '1'); store.set('level', level.index); }
}
const current = () => LEVELS[Math.min(LEVELS.length - 1, Math.max(0, Number(store.get('level')) || 0))];
const panels = [['menu', 'levels'], ['scenes', 'scene']];
function closePanels(except) { for (const [p, b] of panels) if (p !== except) { $(p).hidden = true; $(b).setAttribute('aria-expanded', false); } }
function togglePanel(p, b) { const open = $(p).hidden; closePanels(p); $(p).hidden = !open; $(b).setAttribute('aria-expanded', open); if (open) ui.say(''); return open; }
function menu() {
  const group = (title, n) => `<h2>${title}</h2><div>${LEVELS.filter((l) => l.nails.length === n).map((l) => { const b = bestOf(l); return `<button data-i="${l.index}" class="${b < Infinity ? 'done' : ''} ${b <= l.par ? 'par' : ''}" aria-label="Level ${l.index + 1}, ${l.title}${b < Infinity ? ', solved in ' + b : ''}" title="${l.title}" aria-current="${l === game.level}">${l.index + 1}</button>`; }).join('')}</div>`;
  $('menu').innerHTML = group('Two nails', 2) + group('Three nails', 3) + group('Four nails', 4) + '<button class="wide" data-i="how">How to play</button>';
}
/** Rooms: every design is the same game, so switching never loses your place. */
function rooms(stage) {
  const el = $('scenes'), btn = $('scene'); let busy = false;
  const mark = () => [...el.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === stage.themeId));
  el.innerHTML = Object.entries(THEMES).map(([id, t]) => `<button data-id="${id}"><i style="background:linear-gradient(135deg,${t.ui.bg} 50%,${t.rope[2] ?? t.rope[1]} 50%)"></i>${t.name}</button>`).join('');
  const go = async (id) => { if (busy || id === stage.themeId) return; busy = true; try { await stage.setTheme(id); paintUi(id); store.set('design', id); mark(); game.refit(false); } finally { busy = false; } };
  btn.onclick = () => togglePanel('scenes', 'scene'); el.onclick = (e) => { const b = e.target.closest('button'); if (b) go(b.dataset.id); };
  canvas.addEventListener('pointerdown', () => closePanels()); addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanels(); }); mark(); window.__go = go;
}

/** Frame loop with a quality governor: drop resolution first, never the rules. */
function loop(stage) {
  let last = performance.now(), slow = 0, warm = 0, before = 0, sum = 0, n = 0, off = false; const times = (window.__frames = []);
  const set = (k) => { stage.scale = k; if (k < 0.75) stage.post.dof = false; stage.resize(); game.refit(false); slow = sum = n = 0; warm = 12; };
  const frame = (now) => {
    requestAnimationFrame(frame); const ms = now - last;
    if (game.mode === 'wind' && !game.held && !game.auto && !guideOn && now - lastTouch > 20000 && ms < 30) return;   // rest the battery when nobody is playing
    last = now; if (document.hidden) return;
    game.update(ms / 1000); stage.render(); ui.drawGuide(ms / 1000); times.push(ms); if (times.length > 600) times.shift();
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
let lastTouch = performance.now();

function input(stage) {
  let id = null;
  canvas.addEventListener('pointerdown', (e) => { audio.wake(); lastTouch = performance.now(); if (id !== null || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault();
    if (!/wind|won/.test(game.mode) && !game.level.lesson) game.hurry = true;             // a tap hurries the pulls along
    if (game.grab(e.clientX, e.clientY)) { id = e.pointerId; canvas.classList.add('held'); try { canvas.setPointerCapture(id); } catch { /* synthetic pointers */ } } });
  canvas.addEventListener('pointermove', (e) => { lastTouch = performance.now();
    if (e.pointerId === id) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.drag(c.clientX, c.clientY); } else if (e.pointerType === 'mouse' && !game.held) { stage.tilt.x += ((e.clientX / innerWidth - 0.5) * 2 - stage.tilt.x) * 0.06; stage.tilt.y += ((0.5 - e.clientY / innerHeight) * 2 - stage.tilt.y) * 0.06; } });
  const up = (e) => { if (e.pointerId !== id) return; id = null; canvas.classList.remove('held'); game.drop(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'wheel', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => { if (e.cancelable && !e.target.closest?.('button,#menu')) e.preventDefault(); }, { passive: false });
  addEventListener('resize', () => { stage.resize(); game.refit(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button')) return; audio.wake(); lastTouch = performance.now(); const k = e.key.toLowerCase();
    if (k.length === 1 && game.level.ids.includes(k)) game.autoWind(e.shiftKey ? k.toUpperCase() : k); else if (k === 'backspace' || k === 'z') game.undo(); else if (k === 'enter') game.autoHook(); else if (k === 'h') game.hint(); else return;
    ui.grabbed(); e.preventDefault();
  });
  const on = (b, f) => $(b).addEventListener('click', () => { audio.wake(); lastTouch = performance.now(); f(); });
  on('undo', () => game.undo()); on('clear', () => game.clear()); on('hint', () => game.hint()); on('again', () => game.again()); on('replay', () => game.replay());
  on('next', () => play(game.level.lesson === 1 ? LESSONS[1] : game.level.lesson ? current() : LEVELS[game.level.index + 1])); on('skip', () => play(current()));
  on('levels', () => { if (togglePanel('menu', 'levels')) menu(); });
  $('menu').addEventListener('click', (e) => { const i = e.target.closest('button')?.dataset.i; if (i) play(i === 'how' ? LESSONS[0] : LEVELS[i]); });
  on('sound', () => { const m = !audio.muted; audio.mute(m); store.set('sound', m ? 'off' : 'on'); $('sound').setAttribute('aria-pressed', !m); });
  $('sound').setAttribute('aria-pressed', !audio.muted);
}
boot().catch((e) => { console.error(e); $('load').innerHTML = '<h1>Two Nails</h1><p>This browser could not start the 3D view.</p>'; });
