import { createRound, step, RULES, booksBalance } from '../src/engine.js';
import { STYLES, makeBot, thinkBot } from '../src/bots.js';
import { fakeMarket } from '../src/market.js';
import { rng } from '../src/rng.js';
export function play({ seats, seed, rules = RULES, wild = 1, stake = 100_000_000 }) {
  const rand = rng(seed), next = fakeMarket(rng(seed ^ 0x9e3779b9), { wild });
  const s = createRound({ entrants: seats.map((_, i) => ({ id: i })), stake, rules });
  const bots = seats.map((n, i) => makeBot(i, n, rand));
  const alive = [];
  while (!s.over) { for (const b of bots) thinkBot(b, s, rand); step(s, next()); if (s.tick % 200 === 0) alive.push(s.riding);
    if (!booksBalance(s)) throw new Error('books'); }
  return { s, alive };
}
export function field(mix, n, rand) { const ks = Object.keys(mix); const tot = ks.reduce((a, k) => a + mix[k], 0);
  return Array.from({ length: n }, () => { let x = rand() * tot; for (const k of ks) if ((x -= mix[k]) < 0) return k; return ks[0]; }); }
export function returns({ mix, games, rules, wild, seed = 1, n = 24 }) {
  const acc = {}, rand = rng(seed); const shape = { len: 0, end: {}, winners: 0, alive: Array(6).fill(0), top: 0 };
  for (let g = 0; g < games; g++) {
    const seats = field(mix, n, rand), { s, alive } = play({ seats, seed: (seed * 1e6 + g * 7919) >>> 0, rules, wild });
    s.riders.forEach((r, i) => { const a = (acc[seats[i]] ??= { n: 0, x: 0, xx: 0, win: 0 }); const v = r.payout / s.stake; a.n++; a.x += v; a.xx += v * v; a.win += v > 1; });
    shape.len += s.t / games; shape.end[s.reason] = (shape.end[s.reason] ?? 0) + 1; shape.winners += s.riders.filter((r) => r.status === 'won').length / games;
    shape.top += Math.max(...s.riders.map((r) => r.payout / s.stake)) / games;
    for (let i = 0; i < 6; i++) shape.alive[i] += (alive[i] ?? s.riding) / games;
  }
  for (const k in acc) { const a = acc[k]; a.ev = a.x / a.n; a.se = Math.sqrt((a.xx / a.n - a.ev ** 2) / a.n); a.win /= a.n; }
  return { acc, shape };
}
export const uniform = Object.fromEntries(Object.keys(STYLES).map((k) => [k, 1]));
