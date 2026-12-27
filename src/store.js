// What this browser remembers. Play money only: nothing here is worth anything.
import { MICRO } from './engine.js';
import { BRAND } from './brand.js';
const KEY = 'wheee.v2'; // the game's first name: kept so nobody loses their balance or riders
export const START = 500 * MICRO, STAKES = [5, 20, 100];
export const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const blank = () => ({
  coins: START, stake: 5, me: 'wee', name: 'you', sound: true, seenHow: false,
  stats: { rides: 0, secs: 0, wins: 0, top3: 0, coins: 0, bails: 0, best: 0, dailies: 0, longest: 0 },
  unlocked: ['wee'], today: { day: day(), rides: 0, net: 0 },
  limits: { rides: 0, loss: 0, stopDay: null, next: null }, // next: a looser limit that starts tomorrow
  daily: {}, bots: {}, vs: {}, best: {}, wallet: null,
});
export let S = load();
for (const b of Object.values(S.best)) if (b.wheee) { b[BRAND.name] = b.wheee; delete b.wheee; }
function load() { try { const x = JSON.parse(localStorage.getItem(KEY)); const b = blank(); return x ? { ...b, ...x, stats: { ...b.stats, ...x.stats }, limits: { ...b.limits, ...x.limits } } : b; } catch { return blank(); } }
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode: play on without saving */ } }
export function rollDay() { const d = day(); if (S.today.day !== d) { S.today = { day: d, rides: 0, net: 0 }; if (S.limits.next) { Object.assign(S.limits, S.limits.next); S.limits.next = null; } save(); } }
/** null, or the plain reason riding is closed for today */
export function stopped() {
  rollDay(); const l = S.limits;
  if (l.stopDay === day()) return 'you stopped for today. see you tomorrow.';
  if (l.rides && S.today.rides >= l.rides) return `that was your ${l.rides} rides for today. see you tomorrow.`;
  if (l.loss && -S.today.net >= l.loss * MICRO) return `you hit your limit of $${l.loss} for today. see you tomorrow.`;
  return null;
}
/** Tighter limits count now. Looser ones wait until tomorrow. */
export function setLimit(key, val) {
  const cur = S.limits[key], tighter = val && (!cur || val < cur);
  if (tighter) { S.limits[key] = val; if (S.limits.next) delete S.limits.next[key]; } else if (val !== cur) S.limits.next = { ...S.limits.next, [key]: val };
  else if (S.limits.next) delete S.limits.next[key];
  if (S.limits.next && !Object.keys(S.limits.next).length) S.limits.next = null; save();
}
export function season(now = Date.now()) { const len = 28 * 864e5, t0 = Date.UTC(2026, 11, 27), n = Math.max(0, Math.floor((now - t0) / len)); return { n: n + 1, ends: t0 + (n + 1) * len, days: Math.ceil((t0 + (n + 1) * len - now) / 864e5) }; }
/** Dollars and cents, always rounded down. */
export const fmt = (micro) => '$' + (Math.floor(micro / 1e4) / 100).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const signed = (micro) => (Math.abs(micro) < 1e4 ? '$0.00' : (micro > 0 ? '+' : '−') + fmt(Math.abs(micro)));
export const broke = () => S.coins < STAKES[0] * MICRO;
export const times = (x) => (x >= 10 ? x.toFixed(1) : x.toFixed(2)) + 'x';
