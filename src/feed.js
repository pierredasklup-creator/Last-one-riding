// Live SOL and BTC prices from public exchange websockets (no keys), with a labelled made-up price as fallback.
// One round is always played on one source. Sources only change between rounds.
import { fakeMarket } from './market.js';
import { rng } from './rng.js';
import { sigmaOf, PRIOR } from './sigma.js';

/** Mid price weighted by how much is waiting on each side. Moves smoothly between ticks, stays inside the spread. */
export const fair = (bid, bidQty, ask, askQty) => { const b = +bid, a = +ask, x = +bidQty, y = +askQty; return x > 0 && y > 0 ? (b * y + a * x) / (x + y) : (a + b) / 2; };
const SOURCES = [
  { id: 'binance', url: 'wss://data-stream.binance.vision/stream?streams=solusdt@bookTicker/btcusdt@bookTicker',
    read(m, put) { const d = m.data; if (d?.b && d?.a) put(d.s === 'SOLUSDT' ? 'SOL' : 'BTC', fair(d.b, d.B, d.a, d.A)); } },
  { id: 'coinbase', url: 'wss://ws-feed.exchange.coinbase.com',
    hello: { type: 'subscribe', product_ids: ['SOL-USD', 'BTC-USD'], channels: ['ticker', 'heartbeat'] },
    read(m, put) { if (m.type === 'ticker' && m.best_bid) put(m.product_id.slice(0, 3), fair(m.best_bid, m.best_bid_size, m.best_ask, m.best_ask_size)); } },
  { id: 'kraken', url: 'wss://ws.kraken.com/v2',
    hello: { method: 'subscribe', params: { channel: 'ticker', symbol: ['SOL/USD', 'BTC/USD'], event_trigger: 'bbo' } },
    read(m, put) { if (m.channel === 'ticker') for (const d of m.data ?? []) if (d.bid) put(d.symbol.slice(0, 3), fair(d.bid, d.bid_qty, d.ask, d.ask_qty)); } },
];
export const STALE_MS = 3000;

class Book { // recent prices for one asset on one source
  constructor() { this.recent = []; this.sec = []; this.lastSec = 0; this.p = 0; }
  put(p, now) {
    if (!(p > 0) || !Number.isFinite(p)) return;
    if (this.p && Math.abs(Math.log(p / this.p)) > 0.05) { if (++this.odd < 5) return; } this.odd = 0; // one-off bad prints
    this.p = p; this.recent.push([now, p]); if (this.recent.length > 4000) this.recent.splice(0, 2000);
  }
  beat(now) { if (this.p && now - this.lastSec >= 1000) { this.lastSec = now; this.sec.push(this.p); if (this.sec.length > 240) this.sec.shift(); } }
  at(t) { const a = this.recent; for (let i = a.length - 1; i >= 0; i--) if (a[i][0] <= t) return a[i][1]; return a[0]?.[1] ?? this.p; }
  sigma(asset) { return sigmaOf(this.sec, asset); }
}

export class Feed {
  constructor({ urls = {}, onChange = () => {}, forceSim = false } = {}) {
    this.asset = 'SOL'; this.onChange = onChange; this.active = 'sim'; this.locked = false; this.born = performance.now(); this.state = 'connecting';
    this.src = {};
    if (!forceSim) for (const S of SOURCES) this.src[S.id] = this.#open({ ...S, url: urls[S.id] ?? S.url });
    // the made-up market
    const base = { SOL: 60, BTC: 50000 }; this.sim = { SOL: new Book(), BTC: new Book() };
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0, mk = { SOL: fakeMarket(rng(seed)), BTC: fakeMarket(rng(seed + 1)) }; let last = performance.now() - 5000;
    const run = () => { const now = performance.now(); let n = 0; while (last + 50 <= now && n++ < 4000) { last += 50; for (const a of ['SOL', 'BTC']) this.sim[a].put(base[a] * Math.exp(mk[a]() * PRIOR[a]), last); } };
    this.tickSim = run; run();
    this.timer = setInterval(() => { const now = performance.now(); run(); for (const s of Object.values(this.src)) { s.books.SOL.beat(now); s.books.BTC.beat(now); } this.sim.SOL.beat(now); this.sim.BTC.beat(now); this.choose(); }, 250);
  }
  #open(S) {
    const s = { id: S.id, books: { SOL: new Book(), BTC: new Book() }, last: 0, tries: 0 };
    const go = () => {
      if (this.closed) return; let ws; try { ws = new WebSocket(S.url); } catch { return; }
      const retry = () => { if (s.ws !== ws) return; s.ws = null; setTimeout(go, Math.min(30000, 1000 * 2 ** s.tries++)); };
      s.ws = ws;
      ws.onopen = () => { if (S.hello) ws.send(JSON.stringify(S.hello)); };
      ws.onmessage = (e) => { const now = performance.now(); s.last = now; s.tries = 0; let m; try { m = JSON.parse(e.data); } catch { return; } try { S.read(m, (a, p) => s.books[a]?.put(p, now)); } catch { /* unexpected message: ignore it */ } };
      ws.onclose = retry; ws.onerror = () => { try { ws.close(); } catch { /* already closed */ } retry(); };
    };
    go(); return s;
  }
  healthy(id, now = performance.now()) { if (id === 'sim') return true; const s = this.src[id]; return !!s && s.books[this.asset].p > 0 && now - s.last < STALE_MS; }
  choose() {
    if (this.locked) return;
    const now = performance.now();
    let next = this.healthy(this.active) && this.active !== 'sim' ? this.active : SOURCES.map((s) => s.id).find((id) => this.healthy(id, now)) ?? 'sim';
    const state = next !== 'sim' ? 'live' : now - this.born < 4000 && Object.keys(this.src).length ? 'connecting' : 'sim';
    if (next !== this.active || state !== this.state) { this.active = next; this.state = state; this.onChange(); }
  }
  setAsset(a) { this.asset = a; this.active = 'sim'; this.choose(); this.onChange(); }
  book() { return this.active === 'sim' ? this.sim[this.asset] : this.src[this.active].books[this.asset]; }
  /** Freeze the source for a round. */
  lock() { this.locked = true; const book = this.book(), id = this.active, asset = this.asset; if (id === 'sim') this.tickSim();
    return { id, asset, live: id !== 'sim', sigma: book.sigma(asset), p0: book.p, at: (t) => { if (id === 'sim') this.tickSim(); return book.at(t); }, ok: (t) => this.healthy(id, t) }; }
  unlock() { this.locked = false; this.choose(); }
  /** a real exchange is ready, even if the current round is still on the made-up price */
  get liveReady() { return SOURCES.some((x) => this.src[x.id] && this.healthy(x.id)); }
  close() { clearInterval(this.timer); this.closed = true; for (const s of Object.values(this.src)) { const w = s.ws; s.ws = null; w?.close(); } }
  get price() { return this.book().p; }
}
