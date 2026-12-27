// Re-plays the end of your ride in portrait and records it as a video, all on the device.
import { BRAND, logoSVG } from './brand.js';
import { HZ } from './tape.js';
const W = 720, H = 1280;
export async function makeClip({ world, tape, seat, canvas, lines, onProgress, face }) {
  const cx = canvas.getContext('2d'); canvas.width = W; canvas.height = H;
  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const logo = await img('data:image/svg+xml;utf8,' + encodeURIComponent(logoSVG().replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="632" height="216" '))), head = await img(face);
  const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported?.(t));
  const back = { w: world.w, h: world.h, region: world.region, tape: world.tape, you: world.youSeat, fixed: world.fixed, onLeave: world.onLeave, onCoin: world.onCoin };
  world.fixed = true; world.onLeave = world.onCoin = null; world.region = [0.17, 0.83]; world.resize(W, H, 1); world.load(tape, seat);
  const end = tape.exit[seat]?.i ?? tape.n - 1, f0 = Math.max(tape.start, end - 7.5 * HZ), f1 = Math.min(tape.n - 1 + 1.8 * HZ, end + 2.2 * HZ), len = (f1 - f0) / HZ; let rec, chunks = [];
  if (type && canvas.captureStream) { rec = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 7e6 }); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(); }
  const font = (n) => `1000 ${n}px "Nunito Variable", Nunito, sans-serif`;
  const text = (s, x, y, n, col, al = 'center') => { cx.font = font(n); cx.textAlign = al; cx.lineJoin = 'round'; cx.lineWidth = n * 0.24; cx.strokeStyle = '#12062f'; cx.strokeText(s, x, y); cx.fillStyle = col; cx.fillText(s, x, y); };
  await new Promise((done) => { let t0 = 0, prev = 0; const go = (now) => { if (!t0) t0 = prev = now; const s = (now - t0) / 1000, f = Math.min(f1, f0 + s * HZ), k = Math.min(1, s / len); world.draw(Math.min(f, tape.n - 1), (now - prev) / 1000); prev = now;
    cx.drawImage(world.canvas, 0, 0, W, H); if (logo) cx.drawImage(logo, W / 2 - 170, 46, 340, 116); text(`${Math.round(tape.at(tape.riding, f))} still riding`, W / 2, 224, 36, '#ffffff');
    const p = tape.at(tape.price, f); text(`${tape.meta.asset} $${p.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${tape.meta.source === 'daily' ? ' · daily tape' : tape.meta.source === 'sim' ? ' · simulated price' : ' · live price'}`, W / 2, 1110, 27, '#c9ffe9');
    if (f >= end) { const e = Math.min(1, (f - end) / 7), z = 1 + 0.5 * (1 - e) ** 2; cx.save(); cx.globalAlpha = e; cx.translate(W / 2, 640); cx.scale(z, z); if (head) cx.drawImage(head, -125, -320, 250, 250); text(lines[0], 0, 0, 62, '#ffffff'); text(lines[1], 0, 96, 96, lines[2]); cx.restore(); }
    text('play money · bots in the lobby', W / 2, 1226, 24, '#b9a9e2'); onProgress?.(k); s < len ? requestAnimationFrame(go) : done(); }; requestAnimationFrame(go); });
  let blob = null; if (rec) { await new Promise((r) => { rec.onstop = r; rec.stop(); }); blob = new Blob(chunks, { type: type.split(';')[0] }); }
  Object.assign(world, { region: back.region, onLeave: back.onLeave, onCoin: back.onCoin, fixed: back.fixed }); world.resize(back.w, back.h); if (back.tape) world.load(back.tape, back.you);
  return blob && { blob, name: `${BRAND.clip}.${type.includes('mp4') ? 'mp4' : 'webm'}` };
}
