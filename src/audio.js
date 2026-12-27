// All sound is made on the spot: no files.
let ac, out, wet, hum, on = true;
const N = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784, 880, 1046.5];
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(comp).connect(ac.destination);
  const d = ac.createDelay(); d.delayTime.value = 0.19; const fb = ac.createGain(); fb.gain.value = 0.33; const lp = ac.createBiquadFilter(); lp.frequency.value = 2400;
  wet = ac.createGain(); wet.gain.value = 0.35; wet.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(out);
}
export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 0.5 : 0, ac.currentTime, 0.03); }
function tone(f, { t = 0, len = 0.15, type = 'sine', vol = 0.2, to = f, echo = 0, attack = 0.004 } = {}) {
  if (!ac || !on) return; const s = ac.currentTime + t, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + len);
  g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + attack); g.gain.exponentialRampToValueAtTime(0.0001, s + len);
  o.connect(g); g.connect(out); if (echo) { const e = ac.createGain(); e.gain.value = echo; g.connect(e).connect(wet); } o.start(s); o.stop(s + len + 0.02);
}
function noise({ t = 0, len = 0.2, vol = 0.2, f = 1200, to = f, q = 1, type = 'bandpass' } = {}) {
  if (!ac || !on) return; const s = ac.currentTime + t, n = Math.floor(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const src = ac.createBufferSource(); src.buffer = b; const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, s); fl.frequency.exponentialRampToValueAtTime(to, s + len); const g = ac.createGain(); g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.0001, s + len); src.connect(fl).connect(g).connect(out); src.start(s);
}
export const sfx = {
  tap: () => tone(620, { len: 0.07, type: 'triangle', vol: 0.12, to: 860 }),
  count: (n) => tone(n ? 392 : 784, { len: n ? 0.16 : 0.5, type: 'triangle', vol: 0.3, echo: 0.5 }),
  go: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, { t: i * 0.05, len: 0.3, type: 'triangle', vol: 0.2, echo: 0.6 })); noise({ len: 0.7, f: 400, to: 5000, vol: 0.14 }); },
  coin: (k) => tone(N[Math.min(10, 3 + Math.floor(k * 7))] * 2, { len: 0.09, type: 'sine', vol: 0.07, echo: 0.4 }),
  splat: (mine) => { noise({ len: mine ? 0.45 : 0.16, f: mine ? 900 : 1500, to: 120, vol: mine ? 0.55 : 0.14, q: 0.7 }); tone(mine ? 190 : 300, { len: mine ? 0.5 : 0.14, type: 'sawtooth', vol: mine ? 0.28 : 0.05, to: 45 }); },
  bail: (mine) => mine ? [659, 784, 988, 1319].forEach((f, i) => tone(f, { t: i * 0.07, len: 0.35, type: 'triangle', vol: 0.2, echo: 0.7 })) : tone(988, { len: 0.12, vol: 0.04, to: 1319 }),
  win: () => { [523, 659, 784, 1046, 1319, 1568].forEach((f, i) => { tone(f, { t: i * 0.09, len: 0.6, type: 'triangle', vol: 0.22, echo: 0.8 }); tone(f / 2, { t: i * 0.09, len: 0.5, type: 'square', vol: 0.05 }); }); },
  unlock: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, { t: 0.1 + i * 0.11, len: 0.5, vol: 0.16, echo: 0.8 })),
};
/** The background pulse: speeds up and brightens as the walls close in. */
let beatAt = 0, step = 0;
export function pulse(tension, danger, active) {
  if (!ac || !on || !active || ac.state !== 'running') { beatAt = 0; return; }
  const gap = 60 / (104 + tension * 62) / 2; if (!beatAt || beatAt < ac.currentTime - 0.3) beatAt = ac.currentTime + 0.03;
  while (beatAt < ac.currentTime + 0.12) {
    const t = beatAt - ac.currentTime, b = step % 8, root = [55, 55, 65.4, 49][Math.floor(step / 16) % 4];
    if (b % 4 === 0) tone(120, { t, len: 0.16, vol: 0.3, to: 42 });
    tone(root * (b % 2 ? 2 : 1), { t, len: gap * 0.9, type: 'sawtooth', vol: 0.035 + tension * 0.03 });
    if (b % 2) noise({ t, len: 0.035, f: 8000, vol: 0.05, type: 'highpass' });
    tone(root * [8, 12, 9.52, 16, 12, 8, 14.25, 12][b], { t, len: 0.1, type: 'triangle', vol: 0.03 + tension * 0.025, echo: 0.5 });
    if (danger > 0.75 && b % 2 === 0) tone(1245, { t, len: 0.06, type: 'square', vol: 0.03 * danger });
    step++; beatAt += gap;
  }
}
