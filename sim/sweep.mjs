import { returns, uniform } from './lab.mjs'; import { RULES } from '../src/engine.js'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const cfgs = []; for (const finalists of [2, 4]) for (const coinBps of [3000, 4500]) for (const coinPow of [1, 2]) cfgs.push({ finalists, coinBps, coinPow, steer: 1.2, wallStart: 6.5, wallEnd: 1.1, crowdPush: 2 });
if (isMainThread) { const W = 4; for (let w = 0; w < W; w++) new Worker(new URL(import.meta.url), { workerData: w }).on('message', (m) => console.log(m)); }
else cfgs.forEach((c, i) => { if (i % 4 !== workerData) return; const ks = ['sleepy','middle','cruiser','edgy','daredevil','banker','chicken','panicker'];
  const o = [0.6, 1, 1.6].map((wild) => { const { acc, shape } = returns({ mix: uniform, games: 450, rules: { ...RULES, ...c }, wild }); return ks.map((k) => acc[k].ev.toFixed(2)).join(' ') + ` | ${shape.len.toFixed(0)}s w${shape.winners.toFixed(1)} top${shape.top.toFixed(0)}`; });
  parentPort.postMessage(JSON.stringify(c) + '\n  ' + o.join('\n  ')); });
