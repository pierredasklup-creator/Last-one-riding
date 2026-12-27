// Everything needed to draw a round again: used by the live view, the replay and the clip maker.
export const HZ = 20;
export class Tape {
  constructor(cast, meta = {}) {
    this.cast = cast; this.meta = meta; this.n = 0; this.start = 0; this.cap = 64 * HZ + 200; const c = this.cap, k = cast.length; this.k = k;
    this.line = new Float32Array(c); this.center = new Float32Array(c); this.wall = new Float32Array(c); this.push_ = new Float32Array(c); this.riding = new Uint8Array(c);
    this.off = new Float32Array(c * k); this.price = new Float64Array(c); this.coins = new Float32Array(c * k);
    this.exit = cast.map(() => null); // {i, status, side, x}
  }
  push(s, price, pre = false) {
    if (this.n >= this.cap) return;
    const i = this.n++, k = this.k;
    this.line[i] = s.line; this.center[i] = s.center; this.wall[i] = s.wall; this.push_[i] = s.push ?? 1; this.riding[i] = s.riding ?? k; this.price[i] = price;
    if (pre) { this.start = this.n; return; }
    for (let j = 0; j < k; j++) { const r = s.riders[j]; this.off[i * k + j] = r.off; this.coins[i * k + j] = r.coins / s.stake;
      if (!this.exit[j] && r.status !== 'riding') this.exit[j] = { i, status: r.status, side: r.side, pay: r.payout / s.stake }; }
  }
  /** fractional index -> interpolated value */
  at(arr, f) { const i = Math.max(0, Math.min(this.n - 1, f)), a = Math.floor(i), b = Math.min(this.n - 1, a + 1); return arr[a] + (arr[b] - arr[a]) * (i - a); }
  offAt(j, f) { const e = this.exit[j]; if (e && f > e.i) f = e.i; const i = Math.max(this.start, Math.min(this.n - 1, f)), a = Math.floor(i), b = Math.min(this.n - 1, a + 1), k = this.k; if (this.n <= this.start) return 0; return this.off[a * k + j] + (this.off[b * k + j] - this.off[a * k + j]) * (i - a); }
}
