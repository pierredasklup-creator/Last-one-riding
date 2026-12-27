// How far the price typically moves in one second, from up to four minutes of once-a-second prices,
// blended with a sensible starting guess so the very first round is playable too.
export const PRIOR = { SOL: 0.6e-4, BTC: 0.36e-4 };
const FLOOR = { SOL: 0.3e-4, BTC: 0.1e-4 }, WEIGHT = 12;
export function sigmaOf(sec, asset, k0 = 1) { const k = 5; let v = 0, n = 0; for (let i = k; i < sec.length; i++) { v += Math.log(sec[i] / sec[i - k]) ** 2 / k; n++; } return Math.max(FLOOR[asset], Math.sqrt((v + WEIGHT * (k0 * PRIOR[asset]) ** 2) / (n + WEIGHT))); }
