// A made-up market: used for the labelled "simulated price" fallback, the daily run and the tests.
// Changing volatility, sudden jumps, and prices that sit still between trades, like the real thing.
import { gauss } from './rng.js';
export function fakeMarket(rand, { wild = 1, hz = 20 } = {}) {
  let x = 0, shown = 0, lv = 0, drift = 0;
  const dt = 1 / hz;
  return () => { // next price, in sigmas
    lv += -lv * dt / 12 + 0.45 * Math.sqrt(dt / 6) * gauss(rand);
    drift += -drift * dt / 9 + 0.22 * Math.sqrt(dt) * gauss(rand) * 0.5;
    const vol = 0.82 * wild * Math.exp(lv - 0.1);
    x += drift * wild * dt + vol * Math.sqrt(dt) * gauss(rand);
    if (rand() < dt / 14) x += wild * gauss(rand) * 1.7;
    if (rand() < 0.45) shown = x;
    return shown;
  };
}
