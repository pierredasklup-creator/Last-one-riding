// Does one way of riding beat everything else? Two checks, across calm, normal and wild markets.
//  1. drift: players keep switching to whatever paid better. Where does the crowd settle?
//  2. invaders: if (nearly) everyone rides one way, does somebody else do better? If yes for every style, nothing dominates.
import { returns, uniform, play } from './lab.mjs'; import { STYLES } from '../src/bots.js'; import { RULES } from '../src/engine.js';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const over = JSON.parse(process.argv[2] ?? '{}'), rules = { ...RULES, ...over }, ks = Object.keys(STYLES), wilds = [0.6, 1, 1.6];
const evMix = (mix, games, seed) => { const e = {}; for (const wild of wilds) { const { acc } = returns({ mix, games, rules, wild, seed }); for (const k in acc) e[k] = (e[k] ?? 0) + acc[k].ev / 3; } return e; };
if (isMainThread) {
  const jobs = ['drift1', 'drift2', ...ks], out = {}; let done = 0;
  const spawn = () => { const j = jobs.shift(); if (!j) return; new Worker(new URL(import.meta.url), { workerData: j, argv: process.argv.slice(2) }).on('message', (m) => { out[j] = m; if (++done === ks.length + 2) report(out); spawn(); }); };
  for (let i = 0; i < 4; i++) spawn();
} else if (workerData.startsWith('drift')) {
  let mix = { ...uniform }, avg = Object.fromEntries(ks.map((k) => [k, 0])), ev; const T = 45;
  if (workerData === 'drift2') for (const k of ks) mix[k] = k === 'middle' ? 8 : 0.6;
  for (let t = 0; t < T; t++) { ev = evMix(mix, 45, t + 1 + (workerData === 'drift2') * 500); let sum = 0;
    for (const k of ks) { mix[k] = Math.max(0.03, mix[k] * Math.exp(0.35 * ((ev[k] ?? 1) - 0.97))); sum += mix[k]; } for (const k of ks) { mix[k] *= 8 / sum; if (t >= 25) avg[k] += mix[k] / 8 / (T - 25); } }
  parentPort.postMessage({ avg, ev: evMix(avg, 350, 99) });
} else { const row = {}; for (const inv of ks) { let x = 0; const G = 120; for (const wild of wilds) for (let g = 0; g < G; g++) { const seats = Array(24).fill(workerData); seats[g % 24] = inv; x += play({ seats, seed: g * 31 + 7, rules, wild }).s.riders[g % 24].payout / 1e8 / G / 3; } row[inv] = x; }
  parentPort.postMessage(row); }
function report(o) {
  for (const d of ['drift1', 'drift2']) console.log(`${d}: ` + ks.map((k) => `${k} ${(o[d].avg[k] * 100).toFixed(0)}% (${o[d].ev[k]?.toFixed(2)}x)`).join('  '));
  console.log('\neveryone rides ↓, one rider tries →\n' + ''.padEnd(10) + ks.map((k) => k.slice(0, 9).padStart(10)).join(''));
  let ok = true; for (const a of ks) { const best = ks.reduce((p, k) => (o[a][k] > o[a][p] ? k : p)); const beaten = o[a][best] > o[a][a] + 0.05; ok &&= beaten;
    console.log(a.padEnd(10) + ks.map((k) => o[a][k].toFixed(2).padStart(10)).join('') + `   ${beaten ? 'beaten by ' + best : 'NOT BEATEN'}`); }
  console.log(ok ? '\nno style dominates' : '\nPROBLEM: a style dominates');
}
