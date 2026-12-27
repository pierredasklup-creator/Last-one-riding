// The riders: glossy candy creatures sitting in inflatable rings, arms up. All built in code, no model files.
// Looks only. Nobody rides better or worse because of who they are.
import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const paint = (g, col, col2, axis = 'y') => { // vertex colours, optionally a two-colour fade
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), a = new T.Color(col), b = new T.Color(col2 ?? col), k = new T.Color();
  g.computeBoundingBox(); const lo = g.boundingBox.min[axis], hi = g.boundingBox.max[axis];
  for (let i = 0; i < n; i++) { const v = axis === 'y' ? p.getY(i) : axis === 'x' ? p.getX(i) : p.getZ(i); k.copy(a).lerp(b, hi > lo ? (v - lo) / (hi - lo) : 0).toArray(c, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g; };
const ball = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, d = 20) => new T.SphereGeometry(r, d, Math.round(d * 0.7)).scale(sx, sy, sz).translate(x, y, z);
const capsule = (r, l, x, y, z, rz = 0, rx = 0) => new T.CapsuleGeometry(r, l, 5, 10).rotateX(rx).rotateZ(rz).translate(x, y, z);
const cone = (r, h, x, y, z, rz = 0, n = 14) => new T.ConeGeometry(r, h, n).rotateZ(rz).translate(x, y, z);
const blockish = (w, h, d, e = 3.2) => { const g = new T.SphereGeometry(1, 30, 22), p = g.attributes.position; // squircle
  for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i), m = Math.pow(Math.abs(v.x) ** e + Math.abs(v.y) ** e + Math.abs(v.z) ** e, 1 / e); p.setXYZ(i, (v.x / m) * w, (v.y / m) * h, (v.z / m) * d); } g.computeVertexNormals(); return g; };
const lathe = (pts, n = 28) => new T.LatheGeometry(new T.SplineCurve(pts.map(([x, y]) => new T.Vector2(x, y))).getPoints(26), n);
const ring = (a, b, stripes = 6) => { const g = new T.TorusGeometry(0.6, 0.235, 16, 48).rotateX(Math.PI / 2).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3), A = new T.Color(a), B = new T.Color(b);
  for (let t = 0; t < p.count; t += 3) { const x = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, z = (p.getZ(t) + p.getZ(t + 1) + p.getZ(t + 2)) / 3, k = Math.floor(((Math.atan2(z, x) / Math.PI + 1) / 2) * stripes * 2) % 2; for (let j = 0; j < 3; j++) (k ? A : B).toArray(c, (t + j) * 3); }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); return g.translate(0, -0.36, 0); };
const join = (list) => { const g = mergeGeometries(list.map((x) => { if (x.index) x = x.toNonIndexed(); if (x.attributes.uv) x.deleteAttribute('uv'); return x; })); return mergeVertices(g, 1e-4); };

const INK = '#150733', WHITE = '#ffffff', BLUSH = '#ff8fb8';
/** eyes + mouth in different moods. w = distance between eyes, z = how far out the face sits */
function faces({ y = 0.2, z = 0.5, w = 0.2, r = 0.15, one = false, mouth = -0.2, beak = false }) {
  const xs = one ? [0] : [-w, w], R = one ? r * 1.55 : r;
  const eyes = (pr, up = 0, dx = 0.02) => xs.flatMap((x) => [paint(ball(R, x, y, z, 1, 1.12, 0.55), WHITE), paint(ball(R * pr, x + dx, y + up, z + R * 0.36, 1, 1.12, 0.5), INK), paint(ball(R * pr * 0.36, x + dx + R * 0.22, y + up + R * 0.26, z + R * 0.36 + R * pr * 0.42, 1, 1, 0.5, 8), WHITE)]);
  const cheeks = one ? [] : [-1, 1].map((s) => paint(ball(0.07, s * (w + 0.17), y - 0.15, z - 0.05, 1.2, 0.7, 0.4, 10), BLUSH));
  if (beak) mouth = -9;
  const smile = (k = 1) => paint(new T.TorusGeometry(0.085 * k, 0.026, 8, 16, Math.PI).rotateZ(Math.PI).translate(0, y + mouth + 0.03, z + 0.06), INK);
  const open = (sx, sy) => beak ? [] : [paint(ball(0.1, 0, y + mouth, z + 0.03, sx, sy, 0.45, 14), INK), paint(ball(0.06, 0, y + mouth - 0.05 * sy, z + 0.06, sx, sy * 0.6, 0.4, 10), '#ff5c80')];
  const bar = (x, a, l = R * 1.5) => paint(new T.CapsuleGeometry(0.035, l, 4, 8).rotateZ(a).translate(x, y, z + 0.07), INK);
  return {
    happy: join([...eyes(0.62), ...cheeks, ...(beak ? [] : [smile()])]),
    thrilled: join([...eyes(0.68, 0.02), ...cheeks, ...open(1.15, 1)]),
    scared: join([...eyes(0.36, 0, 0), ...open(0.85, 1.35)]),
    blink: join([...xs.map((x) => bar(x, Math.PI / 2)), ...cheeks, ...(beak ? [] : [smile()])]),
    dead: join([...xs.flatMap((x) => [bar(x, 0.8), bar(x, -0.8)]), ...open(0.7, 0.6)]),
    win: join([...xs.map((x) => paint(new T.TorusGeometry(R * 0.75, 0.036, 8, 16, Math.PI).translate(x, y - 0.03, z + 0.06), INK)), ...cheeks, ...open(1.4, 1.2)]),
  };
}
const armsUp = (c, x = 0.5, y = 0.12, hand = c) => join([-1, 1].flatMap((s) => [paint(capsule(0.085, 0.34, s * (x + 0.1), y + 0.2, 0.05, -s * 0.5), c), paint(ball(0.125, s * (x + 0.23), y + 0.44, 0.05, 1, 1, 1, 14), hand)]));

const D = {
  wee: { name: 'wee', hue: '#3dffb0', how: 'yours from the start', need: () => true, rings: ['#8b3dff', '#ffffff'],
    build: () => ({ body: [paint(lathe([[0, -0.5], [0.42, -0.46], [0.54, -0.15], [0.5, 0.2], [0.34, 0.52], [0.13, 0.68], [0, 0.71]]), '#12c98a', '#7dffd0'), paint(capsule(0.05, 0.16, 0.03, 0.8, 0, -0.35), '#12c98a'), paint(ball(0.13, 0.13, 0.93, 0, 1.5, 0.7, 0.8).rotateZ(0), '#b6ff5c')], face: {}, arm: ['#26d99a'] }) },
  grump: { name: 'grump', hue: '#a06bff', how: 'ride 3 rounds', need: (s) => [s.rides, 3], rings: ['#ffd23d', '#ff7a2b'],
    build: () => ({ body: [paint(blockish(0.52, 0.55, 0.45).translate(0, 0.1, 0), '#6a24ff', '#b48bff'), paint(cone(0.12, 0.3, -0.33, 0.72, 0, 0.35), '#ffe9b0'), paint(cone(0.12, 0.3, 0.33, 0.72, 0, -0.35), '#ffe9b0'), ...[-1, 1].map((s) => paint(capsule(0.045, 0.2, s * 0.2, 0.44, 0.49, Math.PI / 2 + s * 0.38), '#2c0a80'))], face: { z: 0.45, w: 0.2, y: 0.22 }, arm: ['#7c3bff'] }) },
  pip: { name: 'pip', hue: '#ffd93d', how: 'pocket wall coins in 5 rounds', need: (s) => [s.coinRides ?? 0, 5], rings: ['#ff5c9e', '#ffffff'],
    build: () => ({ body: [paint(ball(0.54, 0, 0.08, 0, 1, 1.02, 0.95, 28), '#ffb01f', '#fff07a'), ...[-0.12, 0, 0.12].map((x, i) => paint(capsule(0.045, 0.16, x, 0.68 + (i === 1 ? 0.05 : 0), 0, -x * 4), '#ff8a1f')), paint(cone(0.12, 0.2, 0, 0, 0, 0, 16).rotateX(Math.PI / 2).scale(1.25, 0.8, 1).translate(0, 0.03, 0.6), '#ff7a1f')], face: { y: 0.24, z: 0.45, beak: true }, arm: ['#ffc42e'] }) },
  boo: { name: 'boo', hue: '#e9e2ff', how: 'bail safely 3 times', need: (s) => [s.bails, 3], rings: ['#3db8ff', '#c7f0ff'],
    build: () => ({ body: [paint(lathe([[0, -0.45], [0.5, -0.5], [0.5, -0.1], [0.52, 0.25], [0.38, 0.58], [0, 0.72]]), '#c9b8ff', '#ffffff')], face: { y: 0.26, z: 0.47 }, arm: ['#efe9ff'] }) },
  toastie: { name: 'toastie', hue: '#ffb36b', how: 'ride for 5 minutes in total', need: (s) => [Math.floor(s.secs / 60), 5], rings: ['#ff5c5c', '#fff2dc'],
    build: () => ({ body: [paint(blockish(0.52, 0.46, 0.26, 5).translate(0, 0.05, 0), '#b8622a'), paint(ball(0.32, -0.23, 0.43, 0, 1, 0.75, 0.75), '#b8622a'), paint(ball(0.32, 0.23, 0.43, 0, 1, 0.75, 0.75), '#b8622a'), paint(blockish(0.44, 0.4, 0.26, 5).translate(0, 0.07, 0.045), '#ffd9a0', '#ffe9c4'), paint(ball(0.26, -0.18, 0.42, 0.045, 1, 0.72, 0.9), '#ffe6bd'), paint(ball(0.26, 0.18, 0.42, 0.045, 1, 0.72, 0.9), '#ffe6bd'), paint(blockish(0.13, 0.1, 0.05).rotateZ(0.2).translate(0.22, 0.5, 0.27), '#fff06b')], face: { y: 0.17, z: 0.31 }, arm: ['#c8712f'] }) },
  spike: { name: 'spike', hue: '#5fe36b', how: 'finish in the top 3, twice', need: (s) => [s.top3, 2], rings: ['#ff9a3d', '#8a3a12'],
    build: () => { const q = []; for (let i = 0; i < 26; i++) { const y = 1 - (i / 25) * 1.5, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)); if (Math.cos(a) * r > 0.55 && y < 0.8) continue; q.push(paint(new T.ConeGeometry(0.035, 0.14, 6).rotateX(Math.PI / 2).lookAt(new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)).translate(Math.sin(a) * r * 0.5, 0.14 + y * 0.58, Math.cos(a) * r * 0.5), '#eaffd0')); }
      return { body: [paint(ball(0.5, 0, 0.12, 0, 1, 1.2, 0.95, 28), '#1fa84a', '#8dff7a'), ...q, ...[0, 1, 2, 3, 4].map((i) => paint(ball(0.1, Math.cos(i * 1.257) * 0.11, 0.74, Math.sin(i * 1.257) * 0.11, 1, 0.6, 1, 10), '#ff6bb5')), paint(ball(0.08, 0, 0.78, 0, 1, 1, 1, 10), '#ffe14d')], face: { y: 0.24, z: 0.45 }, arm: ['#35c65a'] }; } },
  mochi: { name: 'mochi', hue: '#ffb3d9', how: 'do 3 daily runs', need: (s) => [s.dailies, 3], rings: ['#ffffff', '#ff8fc7'],
    build: () => ({ body: [paint(ball(0.56, 0, 0.03, 0, 1.05, 0.95, 0.95, 28), '#ff9fcf', '#fff0f8'), ...[-1, 1].flatMap((s) => [paint(cone(0.2, 0.34, s * 0.33, 0.56, 0, -s * 0.35), '#ffe3f1'), paint(cone(0.11, 0.2, s * 0.33, 0.54, 0.09, -s * 0.35), '#ff7dbb')]), ...[-1, 1].flatMap((s) => [0, 1].map((k) => paint(capsule(0.014, 0.2, s * 0.44, 0.06 - k * 0.09, 0.46, Math.PI / 2 + s * (0.1 - k * 0.25)), '#c4559a')))], face: { y: 0.17, z: 0.47, w: 0.21 }, arm: ['#ffc7e3'] }) },
  swirl: { name: 'swirl', hue: '#ff7ad1', how: 'end a round at 3x or better', need: (s) => [Math.min(3, Math.floor(s.best * 10) / 10), 3], rings: ['#3dffb0', '#ffffff'],
    build: () => ({ body: [paint(new T.TorusGeometry(0.36, 0.24, 14, 28).rotateX(Math.PI / 2).translate(0, -0.18, 0), '#ff5fc4'), paint(ball(0.45, 0, -0.1, 0), '#ff6cc9'), paint(new T.TorusGeometry(0.27, 0.23, 14, 28).rotateX(Math.PI / 2).rotateZ(0.08).translate(0, 0.14, 0), '#ff93d8'), paint(ball(0.36, 0, 0.18, 0), '#ff93d8'), paint(new T.TorusGeometry(0.15, 0.18, 14, 24).rotateX(Math.PI / 2).rotateZ(0.12).translate(0, 0.43, 0), '#ffc0ea'), paint(ball(0.15, 0, 0.7, 0), '#ff2b56'), paint(capsule(0.018, 0.14, 0.04, 0.88, 0, -0.4), '#3fae4a'), ...[...Array(12)].map((_, i) => paint(capsule(0.022, 0.06, Math.cos(i * 2.1) * (0.5 - i * 0.022), -0.12 + i * 0.055, Math.abs(Math.sin(i * 2.1)) * (0.5 - i * 0.022), i), ['#3dffb0', '#ffe14d', '#7a5bff'][i % 3]))], face: { y: 0.18, z: 0.48, w: 0.18, r: 0.135 }, arm: ['#ff7ad1'] }) },
  blip: { name: 'blip', hue: '#4dd8ff', how: 'survive 55 seconds in one round', need: (s) => [Math.floor(s.longest), 55], rings: ['#b6ff3d', '#1c8a5a'],
    build: () => ({ body: [paint(blockish(0.5, 0.52, 0.45, 2.6).translate(0, 0.1, 0), '#0b8fe0', '#8ff0ff'), ...[-1, 1].flatMap((s) => [paint(capsule(0.03, 0.22, s * 0.22, 0.72, 0, -s * 0.35), '#0b8fe0'), paint(ball(0.1, s * 0.29, 0.9, 0), '#ff4d9e')])], face: { one: true, y: 0.24, z: 0.43, mouth: -0.34 }, arm: ['#23a9f0'] }) },
  champ: { name: 'champ', hue: '#ffcf4d', how: 'be the last one riding', need: (s) => [s.wins, 1], rings: ['#7a2bff', '#ffd23d'],
    build: () => ({ body: [paint(lathe([[0, -0.5], [0.46, -0.45], [0.56, -0.1], [0.5, 0.28], [0.32, 0.5], [0, 0.56]]), '#ff9d1f', '#ffe27a'), paint(new T.CylinderGeometry(0.31, 0.27, 0.16, 24, 1).translate(0, 0.58, 0), '#ff4d8d'), ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const a = (i / 6) * 6.283 + 0.5; return [paint(cone(0.09, 0.24, Math.cos(a) * 0.27, 0.76, Math.sin(a) * 0.27, 0, 10).translate(0, -0.03, 0), '#fff06b'), paint(ball(0.05, Math.cos(a) * 0.27, 0.87, Math.sin(a) * 0.27, 1, 1, 1, 8), '#ffffff')]; }), paint(new T.TorusGeometry(0.3, 0.05, 8, 26).rotateX(Math.PI / 2).translate(0, 0.51, 0), '#fff06b')], face: { y: 0.12, z: 0.5 }, arm: ['#ffb02e'] }) },
};
export const CAST = Object.entries(D).map(([id, d]) => ({ id, name: d.name, hue: d.hue, how: d.how, need: d.need, rings: d.rings }));
export const castById = Object.fromEntries(CAST.map((c) => [c.id, c]));
const cache = {};
export function parts(id) {
  if (cache[id]) return cache[id]; const d = D[id] ?? D.wee, b = d.build();
  return (cache[id] = { body: join([...b.body, ring(...d.rings)]), arms: armsUp(b.arm[0]), faces: faces(b.face) });
}
/** progress towards a character: [have, need] */
export function progress(id, stats) { const n = D[id].need(stats); return n === true ? [1, 1] : n; }

export function makeRider(id, mat, scale = 1) {
  const p = parts(id), g = new T.Group(), inner = new T.Group(), body = new T.Mesh(p.body, mat), arms = new T.Mesh(p.arms, mat), face = new T.Mesh(p.faces.happy, mat);
  inner.add(body, arms, face); g.add(inner); g.scale.setScalar(scale); return { g, inner, body, arms, face, parts: p, id, mood: 'happy' };
}
export function setMood(r, m) { if (r.mood !== m) { r.mood = m; r.face.geometry = r.parts.faces[m]; } }
