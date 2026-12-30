// The daily run: the same five Safe Hands pictures for everyone, changing at local midnight.
import { makeRun, RUN_LENGTH } from './safe.js';

const DAY = 86400000, FIRST = Date.UTC(2026, 11, 30);      // the day of Daily #1
/** Calendar days are counted from the local date, so daylight saving never skips or repeats one. */
export const dayNumber = (d = new Date()) => Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - FIRST) / DAY) + 1);
export const dailyRun = (n) => makeRun(Math.imul(n, 0x9e3779b1) ^ 0x5afe, false);
export const ROOMS = ['salon', 'sun', 'toy', 'loft', 'museum', 'manor'];
export function untilNext(d = new Date()) {
  const m = Math.max(1, Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000)), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`;
}
/** A day counts once it is finished, however many pictures were dropped. */
export function addDay(s, n, saved) {
  const o = { last: 0, count: 0, best: 0, played: 0, perfect: 0, ...s }; if (o.last >= n) return o;
  o.count = o.last === n - 1 ? o.count + 1 : 1; o.last = n; o.best = Math.max(o.best, o.count); o.played++; if (saved === RUN_LENGTH) o.perfect++; return o;
}
export const streakNow = (s, n) => (s && s.last >= n - 1 ? s.count : 0);
/** Says how it went, never which nails. */
export const shareText = (n, results, streak, url) => `Two Nails Daily #${n}\n${results.map((r) => (r === 'ok' ? '\u{1F5BC}\uFE0F' : '\u{1F4A5}')).join('')} ${results.filter((r) => r === 'ok').length}/${RUN_LENGTH}${streak > 1 ? `\n\u{1F525} ${streak} days in a row` : ''}\n${url}`;
