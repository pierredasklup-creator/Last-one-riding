import test from 'node:test'; import assert from 'node:assert/strict'; import { WebSocketServer } from 'ws';
import { Feed, fair, STALE_MS } from '../src/feed.js'; import { Match } from '../src/match.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), DEAD = 'ws://127.0.0.1:9';
function server(onOpen, onMsg) { const s = new WebSocketServer({ port: 0 }); s.on('connection', (c) => { onOpen?.(c); c.on('message', (m) => onMsg?.(c, JSON.parse(m))); }); return { url: `ws://127.0.0.1:${s.address().port}`, kill() { for (const c of s.clients) c.terminate(); s.close(); }, silence() { this.quiet = true; } }; }
const every = (c, ms, f) => { const t = setInterval(() => (c.readyState === 1 ? c.send(JSON.stringify(f())) : clearInterval(t)), ms); };

test('fair price stays inside the spread and leans the right way', () => { assert.equal(fair(10, 1, 12, 1), 11); assert.ok(fair(10, 9, 12, 1) > 11.5); assert.equal(fair(10, 0, 12, 0), 11); });
test('binance message shape', async () => { const s = server((c) => every(c, 20, () => ({ stream: 'x', data: { s: 'SOLUSDT', b: '60.10', B: '5', a: '60.20', A: '5' } }))); const f = new Feed({ urls: { binance: s.url, coinbase: DEAD, kraken: DEAD } }); await wait(700); assert.equal(f.state, 'live'); assert.equal(f.active, 'binance'); assert.ok(Math.abs(f.price - 60.15) < 1e-9); f.close(); s.kill(); });
test('coinbase and kraken: subscribe, then read', async () => {
  const cb = server(null, (c, m) => { assert.equal(m.type, 'subscribe'); assert.ok(m.channels.includes('ticker')); every(c, 30, () => ({ type: 'ticker', product_id: 'SOL-USD', best_bid: '61', best_bid_size: '1', best_ask: '62', best_ask_size: '1' })); });
  const kr = server(null, (c, m) => { assert.equal(m.params.channel, 'ticker'); every(c, 30, () => ({ channel: 'ticker', type: 'update', data: [{ symbol: 'BTC/USD', bid: 50000, bid_qty: 1, ask: 50002, ask_qty: 1 }] })); });
  const f = new Feed({ urls: { binance: DEAD, coinbase: cb.url, kraken: kr.url } }); await wait(700); assert.equal(f.active, 'coinbase'); assert.equal(f.price, 61.5); f.setAsset('BTC'); assert.equal(f.active, 'kraken'); assert.equal(f.price, 50001); f.close(); cb.kill(); kr.kill(); });
test('nothing reachable: says it is simulated', async () => { const f = new Feed({ urls: { binance: DEAD, coinbase: DEAD, kraken: DEAD } }); assert.equal(f.state, 'connecting'); await wait(4600); assert.equal(f.state, 'sim'); assert.ok(f.price > 0); f.close(); });
test('feed drops mid-round: round is void, stakes come back whole, no switch to another source', async () => {
  let p = 60; const a = server((c) => every(c, 20, () => ({ data: { s: 'SOLUSDT', b: p, B: 1, a: p, A: 1 } }))), b = server(null, (c) => every(c, 20, () => ({ type: 'ticker', product_id: 'SOL-USD', best_bid: '61', best_bid_size: '1', best_ask: '61', best_ask_size: '1' })));
  const f = new Feed({ urls: { binance: a.url, coinbase: b.url, kraken: DEAD } }); await wait(700); const m = new Match({ kind: 'live', feed: f, you: { name: 'you', char: 'wee' }, stake: 100, count: 0.2 }); assert.equal(m.line.id, 'binance');
  const t = setInterval(() => m.tick(), 25); await wait(900); assert.equal(m.phase, 'ride'); a.kill(); await wait(STALE_MS + 700); clearInterval(t);
  assert.ok(m.s.voided); assert.equal(m.s.house, 0); assert.ok(m.s.riders.every((r) => r.payout === m.stake)); await wait(300); assert.equal(f.active, 'coinbase', 'next round moves to a healthy exchange'); f.close(); b.kill(); });
