import { Stage } from './scene/stage.js';
import { Game } from './game/game.js';
import { Audio } from './game/audio.js';
import { LEVELS, NAMES } from './game/levels.js';
import { NAIL_COLORS } from './scene/nails.js';
import { nailOf, inverse } from './core/word.js';

const $ = (id) => document.getElementById(id), body = document.body, canvas = $('view');
const store = { get(k) { try { return localStorage.getItem('two-nails.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('two-nails.' + k, v); } catch { /* private mode */ } } };
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const TURN = '<svg viewBox="0 0 24 24"><path d="M5.5 15a7 7 0 1 1 12.8.8M21.5 12.3l-3.2 3.7-3.9-2.9"/></svg>';
const MARK = { ok: '<svg class="mark" viewBox="0 0 24 24"><path d="m4 13 5 5L20 6"/></svg>', bad: '<svg class="mark" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>' };
const dot = (id) => `<span class="dot" style="--c:${NAIL_COLORS[id]}"></span>`;

let game, shownWord = '';
const ui = {
  level(l) {
    $('rule').innerHTML = l.text; $('end').hidden = true; body.classList.remove('won');
    $('tests').innerHTML = l.tests.map((t) => `<li>${[...t.gone].map(dot).join('')}<span>Pull ${t.gone.split('').map((c) => NAMES[c]).join(' + ')}: ${t.fall ? 'falls' : 'stays'}</span></li>`).join('');
    $('hint').classList.remove('nudge'); shownWord = '';
    this.say('Drag the brass end over and around the nails');
  },
  word(w, par) {
    const keep = [...w].findIndex((c, i) => c !== shownWord[i]);
    $('word').innerHTML = [...w].map((c, i) => `<li class="${c === nailOf(c) ? 'cw' : 'ccw'}${w.length > shownWord.length && keep >= 0 && i >= keep ? ' new' : ''}" style="--c:${NAIL_COLORS[nailOf(c)]}" aria-label="${NAMES[nailOf(c)]} ${c === nailOf(c) ? 'clockwise' : 'anticlockwise'}">${TURN}</li>`).join('');
    $('count').textContent = w ? `${w.length} winding${w.length > 1 ? 's' : ''}, par ${par}` : `Par ${par}`;
    if (game?.mode === 'wind') { if (w && !shownWord) this.say('When you are ready, hook it on the glowing ring'); else if (!w && shownWord) this.say(''); }
    shownWord = w; this.buttons();
  },
  buttons() { const e = !shownWord; $('undo').disabled = $('clear').disabled = e; },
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
  grabbed() { if ($('say').className || /Drag|Take|Tap/.test($('say').textContent)) this.say(''); },
  mode(m) { body.classList.toggle('busy', m !== 'wind'); },
  testing(i) { [...$('tests').children].forEach((li, k) => { li.classList.toggle('now', k === i); if (i < 0) { li.classList.remove('ok', 'bad'); li.querySelector('.mark')?.remove(); } }); if (i < 0 && game.fails >= 2) $('hint').classList.add('nudge'); },
  result(i, ok) { const li = $('tests').children[i]; li.classList.remove('now'); li.classList.add(ok ? 'ok' : 'bad'); li.insertAdjacentHTML('beforeend', MARK[ok ? 'ok' : 'bad']); },
  rewinding() { },
  pads(mode) { const h = innerHeight, hd = document.querySelector('header').offsetHeight - 34; return mode === 'fall' ? { top: Math.min(hd * 0.6, h * 0.12), bottom: Math.min(180, h * 0.24) } : { top: Math.min(hd, h * 0.24), bottom: Math.min(120, h * 0.18) }; },
  hint(step, nails) {
    const svg = $('arrows'); svg.innerHTML = ''; clearTimeout(this.ht); if (!step) return; $('hint').classList.remove('nudge');
    if (step.hook) return this.say('That will do it. Hook the end on the glowing ring.');
    const n = nails.find((q) => q.id === step.nail), c = game.stage.toScreen(n.x, n.y, 1.2), e = game.stage.toScreen(n.x + 1.0, n.y, 1.2), r = e.x - c.x, s = step.letter === step.nail ? 1 : -1;
    const x = (a) => (c.x - s * Math.cos(a) * r).toFixed(1), y = (a) => (c.y - Math.sin(a) * r).toFixed(1), a0 = -0.7, a1 = Math.PI + 0.6;
    const tx = Math.sin(a1) * s, ty = -Math.cos(a1), px = +x(a1), py = +y(a1), L = 15, W = 10;   // travel direction at the tip
    svg.innerHTML = `<path class="run" pathLength="1" d="M${x(a0)} ${y(a0)}A${r} ${r} 0 1 ${s > 0 ? 1 : 0} ${px} ${py}"/><path class="tip" d="M${px + tx * L} ${py + ty * L}L${px - ty * W} ${py + tx * W}L${px + ty * W} ${py - tx * W}Z"/>`;
    this.say(step.undo ? `Unwind the last turn: back over the ${NAMES[step.nail]} nail, ${s > 0 ? 'clockwise' : 'anticlockwise'}.` : `Next: over the ${NAMES[step.nail]} nail, ${s > 0 ? 'clockwise' : 'anticlockwise'}.`);
    this.ht = setTimeout(() => { svg.innerHTML = ''; }, 9000);
  },
  win(n, par) {
    const best = Math.min(n, +(store.get('best.' + game.level.rule) ?? 99)); store.set('best.' + game.level.rule, best);
    $('endTitle').textContent = n <= par ? 'Perfectly sabotaged' : 'Down it comes';
    $('endText').textContent = n <= par ? `${n} windings, and nobody can do it in fewer. Whichever nail goes, the picture goes.` : `Solved in ${n} windings. It can be done in ${par}.`;
    $('end').hidden = false; body.classList.add('won'); this.say(''); $('again').focus({ preventScroll: true });
  },
};

const coarse = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory ?? 8, cores = navigator.hardwareConcurrency ?? 8;
const forced = document.documentElement.dataset.tier;
const tier = forced || (coarse ? (mem <= 3 || cores <= 4 ? 'low' : 'mid') : cores <= 4 ? 'mid' : 'high');
const manual = !!window.__manual;
const audio = new Audio(store.get('muted') === '1');

async function boot() {
  const stage = new Stage(canvas, tier);
  await stage.load((p) => { $('bar').style.width = `${p * 90}%`; });
  await document.fonts.ready.catch(() => {});
  game = new Game(stage, audio, ui, { calm: calmQuery.matches });
  calmQuery.addEventListener?.('change', (e) => { game.calm = e.matches; });
  game.start(LEVELS[0]); game.refit(); game.update(0.016); stage.render();
  $('bar').style.width = '100%'; requestAnimationFrame(() => { $('load').classList.add('done'); setTimeout(() => $('load').remove(), 1000); });
  input(stage);
  window.__tn = { game, stage, step(s, dt = 1 / 60) { return (async () => { for (let t = 0; t < s; t += dt) { game.update(dt); await 0; await 0; await 0; await 0; } })(); } };
  if (!manual) loop(stage);
}

/** Frame loop with a quality governor: drop resolution first, never the rules. */
function loop(stage) {
  let last = performance.now(), slow = 0, warm = 0, before = 0, sum = 0, n = 0, off = false; const times = (window.__frames = []);
  const set = (k) => { stage.scale = k; if (k < 0.75) stage.post.dof = false; stage.resize(); game.refit(false); slow = sum = n = 0; warm = 12; };
  const frame = (now) => {
    requestAnimationFrame(frame); const ms = now - last;
    if (game.mode === 'wind' && !game.held && !game.auto && now - lastTouch > 20000 && ms < 30) return;   // rest the battery when nobody is playing
    last = now; if (document.hidden) return;
    game.update(ms / 1000); stage.render(); times.push(ms); if (times.length > 600) times.shift();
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
    if (game.grab(e.clientX, e.clientY)) { id = e.pointerId; canvas.classList.add('held'); try { canvas.setPointerCapture(id); } catch { /* synthetic pointers */ } } });
  canvas.addEventListener('pointermove', (e) => { lastTouch = performance.now();
    if (e.pointerId === id) { for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.drag(c.clientX, c.clientY); } else if (e.pointerType === 'mouse' && !game.held) { stage.tilt.x += ((e.clientX / innerWidth - 0.5) * 2 - stage.tilt.x) * 0.06; stage.tilt.y += ((0.5 - e.clientY / innerHeight) * 2 - stage.tilt.y) * 0.06; } });
  const up = (e) => { if (e.pointerId !== id) return; id = null; canvas.classList.remove('held'); game.drop(); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  for (const t of ['touchstart', 'touchmove', 'gesturestart', 'wheel', 'contextmenu', 'dblclick']) document.addEventListener(t, (e) => { if (e.cancelable && !e.target.closest?.('button')) e.preventDefault(); }, { passive: false });
  addEventListener('resize', () => { stage.resize(); game.refit(); });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button')) return; audio.wake(); lastTouch = performance.now(); const k = e.key.toLowerCase();
    if (k.length === 1 && game.level.ids.includes(k)) game.autoWind(e.shiftKey ? k.toUpperCase() : k); else if (k === 'backspace' || k === 'z') game.undo(); else if (k === 'enter') game.autoHook(); else if (k === 'h') game.hint(); else return;
    ui.grabbed(); e.preventDefault();
  });
  const on = (b, f) => $(b).addEventListener('click', () => { audio.wake(); lastTouch = performance.now(); f(); });
  on('undo', () => game.undo()); on('clear', () => game.clear()); on('hint', () => game.hint()); on('again', () => game.again()); on('replay', () => game.replay());
  on('slow', () => { game.slow = !game.slow; $('slow').setAttribute('aria-pressed', game.slow); if (!game.slow) game.speed = 1; ui.say(game.slow ? 'The next fall will be in slow motion' : ''); });
  on('sound', () => { const m = !audio.muted; audio.mute(m); store.set('muted', m ? '1' : '0'); $('sound').setAttribute('aria-pressed', !m); });
  $('sound').setAttribute('aria-pressed', !audio.muted);
}
boot().catch((e) => { console.error(e); $('load').innerHTML = '<h1>Two Nails</h1><p>This browser could not start the 3D view.</p>'; });
