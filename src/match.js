// One round from lobby to payout. Knows the rules (engine), the riders and the tape. Knows nothing about the screen.
import { createRound, step, voidRound, lean, bail, booksBalance, shareOf, RULES, MICRO } from './engine.js';
import { makeBot, thinkBot } from './bots.js';
import { fakeMarket } from './market.js';
import { rng, hash } from './rng.js';
import { Tape, HZ } from './tape.js';
import { castById, CAST } from './cast.js';

const mk = (s) => s.split(' ').map((x) => { const [name, char, style, rival] = x.split(':'); return { name, char, style, rival: !!rival, bot: true }; });
/** Computer riders. Each keeps the same look and the same habits every round, so you can learn them. */
export const BOTS = mk('gulp:blip:edgy:r duchess:mochi:cruiser:r brick:grump:middle:r noodle:wee:cruiser fizz:swirl:daredevil waffles:toastie:edgy moth:boo:middle zoomie:pip:edgy pickle:spike:banker tofu:mochi:chicken biscuit:toastie:cruiser glorp:blip:cruiser nacho:pip:daredevil velcro:grump:banker mumbles:boo:cruiser prong:spike:edgy soda:swirl:cruiser button:wee:middle crumb:toastie:chicken yolk:pip:panicker plum:grump:cruiser spritz:blip:edgy jelly:swirl:panicker hush:boo:edgy tango:spike:cruiser snoot:mochi:edgy gizmo:blip:middle bean:wee:edgy ruckus:grump:edgy sorbet:swirl:middle peep:pip:cruiser marmite:toastie:middle wisp:boo:banker');
export const botByName = Object.fromEntries(BOTS.map((b) => [b.name, b]));
const shuffle = (a, r) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function lobby(rand, you) {
  const n = RULES.seats - (you ? 1 : 0), rivals = BOTS.filter((b) => b.rival), rest = shuffle(BOTS.filter((b) => !b.rival), rand).slice(0, n - rivals.length);
  const list = shuffle([...rivals, ...rest], rand).map((b) => ({ ...b })); if (you) list.unshift(you); return list;
}
export const dailyNo = (d) => Math.round((new Date(d + 'T12:00:00Z') - Date.UTC(2026, 11, 27, 12)) / 864e5) + 1;

export class Match {
  /** kind: 'live' | 'daily' | 'demo' */
  constructor({ kind, feed, you, stake, dayKey, count = 3 }) {
    this.kind = kind; const seed = kind === 'daily' ? hash('wheee-daily-' /* never change: it decides every day's tape */ + dayKey) : (Math.random() * 2 ** 32) >>> 0; this.rand = rng(seed); this.cast = lobby(this.rand, you); this.youSeat = you ? 0 : -1; this.stake = Math.round(stake * MICRO);
    if (kind === 'daily') { const m = fakeMarket(rng(seed ^ 0x5bd1e995), { wild: 1 }); this.line = { id: 'daily', live: false, sigma: 1.3e-4, p0: 60, ok: () => true }; this.next = () => m(); }
    else { this.line = feed.lock(); this.feed = feed; this.next = (t) => { const p = this.line.at(t); return p > 0 ? Math.log(p / this.line.p0) / this.line.sigma : 0; }; }
    this.tape = new Tape(this.cast, { kind, dayKey, asset: this.line.asset ?? 'SOL', source: this.line.id }); this.bots = this.cast.map((c, i) => c.bot && { ...makeBot(i, c.style, this.rand), seat: i });
    this.phase = 'count'; this.pre = { line: 0, center: 0, wall: RULES.wallStart * 1.25, riding: this.cast.length, push: 0.2, ticks: count * HZ }; this.t0 = performance.now(); this.n = 0; this.s = null; this.over = false;
    for (let i = 0; i < 60; i++) { this.tape.push({ line: 0, center: 0, wall: RULES.wallStart * (1.55 - (0.3 * i) / 60) }, this.line.p0, true); }
  }
  get countdown() { return this.phase === 'count' ? Math.ceil((this.pre.ticks - this.n) / HZ) : 0; }
  get you() { return this.s?.riders[this.youSeat]; }
  /** Run every step that is due. A slept tab catches up using the prices that really happened. */
  tick(now = performance.now()) { const ev = []; while (!this.over && this.t0 + (this.n + 1) * (1000 / HZ) <= now) { this.n++; this.#one(this.t0 + this.n * (1000 / HZ), now, ev); } return ev; }
  #one(t, now, ev) {
    const raw = this.next(t), price = this.line.p0 * Math.exp(raw * this.line.sigma), p = this.pre;
    if (this.phase === 'count') {
      p.line += (raw - p.line) * (1 - Math.exp(-1 / HZ / RULES.lineSmooth)); p.center += (p.line - p.center) * (1 - Math.exp(-1 / HZ / RULES.followTau)); p.wall += (RULES.wallStart - p.wall) * 0.09; this.tape.push(p, price, true);
      if (this.n >= p.ticks) { this.s = createRound({ entrants: this.cast.map((_, i) => ({ id: i })), stake: this.stake, startLine: p.line, startCenter: p.center }); this.phase = 'ride'; ev.push({ type: 'go' }); } return;
    }
    if (!this.line.ok(now)) { voidRound(this.s); this.#end(ev, price); return; }
    for (const b of this.bots) if (b) thinkBot(b, this.s, this.rand); step(this.s, raw); if (!booksBalance(this.s)) { voidRound(this.s, 'books'); }
    ev.push(...this.s.events); this.tape.push(this.s, price); if (this.s.over) this.#end(ev, price);
  }
  #end(ev, price) { this.over = true; this.phase = 'done'; if (this.s.voided) { this.tape.push(this.s, price); ev.push({ type: 'void' }); } this.feed?.unlock(); this.endAt = performance.now(); }
  abandon() { if (!this.over) { this.over = true; this.phase = 'done'; this.feed?.unlock(); } }
  lean(w) { if (this.s) lean(this.s, 0, w); }
  bail() { return this.phase === 'ride' && bail(this.s, 0); }
  slice() { return this.s ? shareOf(this.s) : { share: 0, bail: 0 }; }
}

/** Rounds played by bots alone, in a blink, so the season table starts with real results rather than invented ones. */
export function practice(rounds, seed, onResult) {
  for (let g = 0; g < rounds; g++) { const rand = rng(seed + g * 977), cast = lobby(rand), m = fakeMarket(rng(seed + g * 31 + 5), { wild: 0.6 + rand() }), s = createRound({ entrants: cast.map((_, i) => ({ id: i })), stake: 1e8 }), bots = cast.map((c, i) => ({ ...makeBot(i, c.style, rand), seat: i })); while (!s.over) { for (const b of bots) thinkBot(b, s, rand); step(s, m()); } s.riders.forEach((r, i) => onResult(cast[i].name, r.payout / s.stake)); }
}
export { CAST, castById };
