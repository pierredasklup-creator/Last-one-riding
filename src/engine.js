// The rules of a round, and nothing else: no DOM, no clock, no network, no randomness.
// The app, the simulator and (later) a server all run this same file, so a round can be
// re-played from its price tape and its inputs and always lands on the same payouts.
//
// Units: price is measured in "sigmas", 1 = how far the price typically moves in one second,
// measured before the round and then frozen. Money is integer micro-coins (never floats).

export const RULES = Object.freeze({
  hz: 20,               // engine steps per second
  seconds: 60,          // the longest a round can last
  seats: 24,
  houseBps: 300,        // 3% of every stake, taken once, up front
  bailKeepBps: 8000,    // bailing pays 80% of your share; the other 20% stays in the pot
  bailDelay: 0.5,       // seconds between pressing bail and being out safely
  lineSmooth: 0.25,     // seconds of smoothing on the raw price
  followTau: 6,         // the tunnel follows the line with this lag (seconds)
  wallStart: 4.6,       // half-width of the tunnel at 0s, in sigmas
  wallEnd: 1.1,         // where it would be at 60s if riders drop out on schedule
  wallMin: 0.35,
  crowdPush: 2.5,       // more riders left than planned -> walls close faster (and slower if fewer)
  crowdMin: 0.4, crowdMax: 6,
  finalists: 4,         // the plan: this many left at 60s
  steer: 1.2,           // slowest top speed for leaning, in sigmas per second...
  steerWide: 0.3,       // ...or this many tunnel half-widths per second, whichever is more
  coinBps: 5000,        // half of the pot rains out as wall coins over the full 60s
  coinFrom: 0.35,       // coins start this far out (0 = middle, 1 = wall)
  coinPow: 1.2,         // and get thicker towards the wall
});

export const MICRO = 1_000_000;

/** How many riders the plan expects at time t; the walls speed up when more are left than this. */
export function plannedAt(t, seats, R = RULES) {
  return Math.max(1, seats + (R.finalists - seats) * Math.min(1, t / R.seconds));
}
/** How fast the walls close right now, compared with the plan (1 = on plan). */
export function pushAt(t, riding, seats, R = RULES) {
  return Math.max(R.crowdMin, Math.min(R.crowdMax, Math.pow(riding / plannedAt(t, seats, R), R.crowdPush)));
}
/** How strongly a rider pulls in wall coins at closeness u (0 = middle, 1 = touching). */
export function pullAt(u, R = RULES) {
  const k = (Math.min(1, Math.abs(u)) - R.coinFrom) / (1 - R.coinFrom);
  return k <= 0 ? 0 : Math.pow(k, R.coinPow);
}

/** entrants: [{id, ...}] ; stake in integer micro-coins, the same for everybody */
export function createRound({ entrants, stake, rules = RULES, startLine = 0, startCenter = startLine }) {
  if (!Number.isInteger(stake) || stake <= 0) throw new Error('stake must be a positive integer');
  const gross = stake * entrants.length;
  const house = Math.floor((gross * rules.houseBps) / 10000);
  return {
    rules, stake, gross, house,
    pot: gross - house,   // what is still up for grabs
    drip: Math.floor(((gross - house) * rules.coinBps) / 10000 / (rules.seconds * rules.hz)), // wall coins per step
    paid: 0,
    tick: 0, t: 0, over: false, voided: false, reason: null,
    line: startLine, center: startCenter, wall: rules.wallStart, push: 1,
    riders: entrants.map((e, i) => ({
      id: e.id, seat: i, off: 0, want: 0, pos: 0, u: 0,
      coins: 0, // wall coins, safe in the pocket whatever happens next
      status: 'riding', // riding | bailed | out | won | refunded
      payout: 0, outAt: null, fuse: null, place: null, side: 0,
    })),
    riding: entrants.length,
    events: [],
  };
}

const alive = (r) => r.status === 'riding';

/** An equal slice of the pot, and what pressing bail would pay on top of the coins already kept. */
export function shareOf(s) {
  if (!s.riding) return { share: 0, bail: 0 };
  const share = Math.floor(s.pot / s.riding);
  return { share, bail: Math.floor((share * s.rules.bailKeepBps) / 10000) };
}

/** Steering: ask for a lean (in sigmas from the line). The engine limits how fast you get there. */
export function lean(s, id, want) {
  const r = s.riders.find((x) => x.id === id);
  if (r && alive(r) && Number.isFinite(want)) r.want = want;
}
export function bail(s, id) {
  const r = s.riders.find((x) => x.id === id);
  if (s.over || !r || !alive(r) || r.fuse !== null) return false;
  r.fuse = Math.round(s.rules.bailDelay * s.rules.hz);
  return true;
}

function splitExactly(amount, riders) {
  // equal parts in whole micro-coins; the odd ones out go to the lowest seats. Nothing created, nothing lost.
  const each = Math.floor(amount / riders.length);
  let left = amount - each * riders.length;
  for (const r of riders) { r.payout += each + (left > 0 ? 1 : 0); left--; }
}

function finish(s, winners, reason) {
  splitExactly(s.pot, winners);
  s.paid += s.pot; s.pot = 0;
  for (const r of winners) { r.status = 'won'; r.place = 1; if (r.outAt === null) r.outAt = s.t; }
  s.over = true; s.reason = reason; s.riding = 0;
  s.events.push({ type: 'end', reason, ids: winners.map((r) => r.id) });
}

/** Advance one step. `raw` is the price in sigmas relative to the start of the round. */
export function step(s, raw) {
  if (s.over) return s;
  const R = s.rules, dt = 1 / R.hz;
  s.events.length = 0;
  s.tick++; s.t = s.tick / R.hz;
  s.line += (raw - s.line) * (1 - Math.exp(-dt / R.lineSmooth));
  s.center += (s.line - s.center) * (1 - Math.exp(-dt / R.followTau));
  s.push = pushAt(s.t, s.riding, s.riders.length, R);
  s.wall = Math.max(R.wallMin, s.wall * Math.pow(R.wallEnd / R.wallStart, (dt / R.seconds) * s.push));
  const sway = s.line - s.center;

  const before = s.riders.filter(alive);
  // 1. move, and see who touches
  const hit = [];
  for (const r of before) {
    const d = r.want - r.off, m = Math.max(R.steer, R.steerWide * s.wall) * dt;
    r.off += Math.max(-m, Math.min(m, d));
    r.pos = sway + r.off;
    r.u = r.pos / s.wall;
    if (Math.abs(r.u) >= 1) hit.push(r);
  }
  // 2. knock-outs come first: a bail that has not landed yet does not save you
  if (hit.length === before.length) {
    // the wall took everybody left at the same instant: they are the last ones riding
    for (const r of hit) { r.outAt = s.t; r.side = Math.sign(r.u); }
    finish(s, hit, 'wipeout');
    return s;
  }
  for (const r of hit) {
    r.status = 'out'; r.outAt = s.t; r.side = Math.sign(r.u);
    r.place = before.length - hit.length + 1;
    s.events.push({ type: 'out', id: r.id, side: r.side });
  }
  s.riding = before.length - hit.length;
  // 3. wall coins rain on whoever is close to a wall. No takers = they stay in the pot.
  let pull = 0;
  for (const r of before) if (alive(r)) pull += pullAt(r.u, R);
  if (pull > 0) for (const r of before) {
    if (!alive(r)) continue;
    const c = Math.floor((s.drip * pullAt(r.u, R)) / Math.max(pull, 1));
    r.coins += c; r.payout += c; s.pot -= c; s.paid += c;
  }
  // 4. bails that have landed, in seat order; each is paid from the pot as it stands
  for (const r of before) {
    if (!alive(r) || r.fuse === null || --r.fuse > 0) continue;
    if (s.riding === 1) break; // the last one never needs to bail
    const { bail: pay } = shareOf(s);
    r.place = s.riding;
    r.payout += pay; s.pot -= pay; s.paid += pay;
    r.status = 'bailed'; r.outAt = s.t; s.riding--;
    s.events.push({ type: 'bail', id: r.id, pay });
  }
  const left = before.filter(alive);
  // 5. the end
  if (left.length === 1) finish(s, left, 'last');
  else if (s.t >= R.seconds) finish(s, left, 'time');
  return s;
}

/** Price feed gone: everyone gets the whole stake back, the house keeps nothing. */
export function voidRound(s, reason = 'feed') {
  if (s.over) return s;
  for (const r of s.riders) { r.payout = s.stake; r.status = 'refunded'; }
  s.house = 0; s.pot = 0; s.paid = s.gross; s.over = true; s.voided = true; s.reason = reason; s.riding = 0;
  s.events = [{ type: 'void', reason }];
  return s;
}

/** Must be true at every moment of every round. */
export function booksBalance(s) {
  return s.riders.reduce((a, r) => a + r.payout, 0) === s.paid && s.paid + s.pot + s.house === s.gross && s.pot >= 0;
}
