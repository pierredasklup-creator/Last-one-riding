import test from 'node:test'; import assert from 'node:assert/strict';
import { createRound, step, bail, lean, voidRound, booksBalance, shareOf, RULES, pullAt } from '../src/engine.js';
import { rng } from '../src/rng.js'; import { fakeMarket } from '../src/market.js';
const seats = (n) => Array.from({ length: n }, (_, i) => ({ id: i }));
const total = (s) => s.riders.reduce((a, r) => a + r.payout, 0);

test('fuzz: 3000 rounds of random steering, bailing and feed loss never pay more than came in', () => {
  const rand = rng(42);
  for (let g = 0; g < 3000; g++) {
    const n = 2 + Math.floor(rand() * 30), stake = 1 + Math.floor(rand() * 5e9);
    const s = createRound({ entrants: seats(n), stake }), next = fakeMarket(rand, { wild: 0.3 + rand() * 4 });
    const cut = rand() < 0.08 ? rand() * 50 : Infinity;
    while (!s.over) {
      if (rand() < 0.3) lean(s, Math.floor(rand() * n), (rand() - 0.5) * 14);
      if (rand() < 0.02) bail(s, Math.floor(rand() * n));
      if (s.t > cut) voidRound(s); else step(s, next());
      assert.ok(booksBalance(s), `books off in game ${g}`);
    }
    if (s.voided) { assert.equal(total(s), stake * n); assert.ok(s.riders.every((r) => r.payout === stake)); }
    else { assert.equal(total(s) + s.house, stake * n); assert.equal(s.house, Math.floor(stake * n * 0.03)); }
    assert.ok(s.t <= RULES.seconds + 1e-9);
  }
});
test('the last one riding gets the whole remaining pot', () => {
  const s = createRound({ entrants: seats(2), stake: 1e8 }); lean(s, 1, 99);
  while (!s.over) step(s, 0);
  assert.equal(s.reason, 'last'); assert.equal(s.riders[0].status, 'won'); assert.equal(s.riders[1].status, 'out');
  assert.ok(s.riders[1].coins > 0, 'the crasher keeps the wall coins picked up on the way'); assert.equal(s.riders[1].payout, s.riders[1].coins);
});
test('a bail pays 80% of an equal slice after half a second, and leaves the rest', () => {
  const s = createRound({ entrants: seats(4), stake: 1e8 }); step(s, 0);
  const pot = s.pot, q = shareOf(s); assert.ok(bail(s, 2)); assert.equal(bail(s, 2), false);
  for (let i = 0; i < 9; i++) step(s, 0); assert.equal(s.riders[2].status, 'riding');
  step(s, 0); assert.equal(s.riders[2].status, 'bailed'); assert.equal(s.riders[2].payout, q.bail); assert.equal(s.pot, pot - q.bail);
  assert.ok(shareOf(s).share > q.share);
});
test('a pending bail does not save you from the wall', () => {
  const s = createRound({ entrants: seats(3), stake: 1e8 }); lean(s, 0, 99);
  while (s.riders[0].u < 0.97) step(s, 0);
  bail(s, 0); for (let i = 0; i < 9; i++) step(s, 0);
  assert.equal(s.riders[0].status, 'out'); assert.equal(s.riders[0].payout, s.riders[0].coins);
});
test('everyone hit at once splits the pot', () => {
  const s = createRound({ entrants: seats(5), stake: 1e8 }); while (!s.over) step(s, 60);
  assert.equal(s.reason, 'wipeout'); assert.equal(total(s) + s.house, 5e8);
});
test('no coins in the middle, and more towards the wall', () => {
  assert.equal(pullAt(0.2), 0); assert.ok(pullAt(0.6) > 0 && pullAt(-0.9) > pullAt(0.6));
});
test('same tape and same inputs give the same payouts', () => {
  const run = () => { const n = fakeMarket(rng(5)), s = createRound({ entrants: seats(6), stake: 7e7 }); while (!s.over) { lean(s, s.tick % 6, Math.sin(s.tick) * 6); step(s, n()); } return s.riders.map((r) => r.payout); };
  assert.deepEqual(run(), run());
});
