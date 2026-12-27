import { returns, uniform } from './lab.mjs'; import { RULES } from '../src/engine.js';
const over = JSON.parse(process.argv[2] ?? '{}'), games = +(process.argv[3] ?? 1500);
for (const wild of [0.6, 1, 1.6]) { const { acc, shape } = returns({ mix: uniform, games, rules: { ...RULES, ...over }, wild });
  console.log(`wild ${wild} len ${shape.len.toFixed(1)}s winners ${shape.winners.toFixed(1)} top ${shape.top.toFixed(1)}x end ${JSON.stringify(shape.end)} riding@10s.. ${shape.alive.map((x) => x.toFixed(0)).join(' ')}`);
  console.log('   ' + Object.entries(acc).map(([k, a]) => `${k} ${a.ev.toFixed(2)}±${a.se.toFixed(2)}/${(a.win * 100).toFixed(0)}%`).join('  ')); }
