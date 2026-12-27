// Shared look: glossy material, light, and the little portraits used all over the interface.
import * as T from 'three';
import { CAST, makeRider, setMood } from './cast.js';
export function candyEnv(renderer) { // coloured softboxes: this is what makes everything look like wet candy
  const s = new T.Scene(), box = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color('#3b2470'); box('#ffffff', 9, -2, 7, 4, 5, 2.4); box('#ffffff', 5, 4, 5, 6, 1.2, 4); box('#ff6bd6', 4, 8, 0, 1, 3, 7); box('#3dffb0', 4, -8, -1, 1, 3, 7); box('#8b5bff', 3, 0, -7, 2, 9, 3); box('#5a36c8', 1.6, 0, 1, 9, 12, 5);
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}
export const candyMat = (env, fancy) => fancy
  ? new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, envMap: env, envMapIntensity: 0.62, clearcoat: 1, clearcoatRoughness: 0.06 })
  : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0, envMap: env, envMapIntensity: 0.75 });
export function lights(scene) { const h = new T.HemisphereLight('#ffffff', '#6a2bd0', 1.25), d = new T.DirectionalLight('#fff4ff', 1.8); d.position.set(-3, 7, 8); scene.add(h, d); }
export function portraits(renderer, env, px = 176) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.1, 50), rt = new T.WebGLRenderTarget(px, px, { samples: 4 }), mat = candyMat(env, true), out = {}, buf = new Uint8Array(px * px * 4), cv = document.createElement('canvas'), cx = cv.getContext('2d'); lights(scene);
  cv.width = cv.height = px; cam.position.set(-0.7, 0.75, 5.1); cam.lookAt(0, 0.12, 0);
  const lut = Uint8Array.from({ length: 256 }, (_, i) => { const v = i / 255; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); }), old = renderer.getClearAlpha(), oc = renderer.getClearColor(new T.Color()).clone();
  renderer.setClearColor(0, 0);
  for (const c of CAST) for (const mood of ['thrilled', 'dead']) {
    const r = makeRider(c.id, mat); setMood(r, mood); r.g.rotation.y = 0.12; if (mood === 'dead') r.g.rotation.z = 0.25; scene.add(r.g); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, px, px, buf); scene.remove(r.g);
    const im = cx.createImageData(px, px); for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) { const a = ((px - 1 - y) * px + x) * 4, b = (y * px + x) * 4, al = buf[a + 3]; for (let k = 0; k < 3; k++) im.data[b + k] = lut[al ? Math.min(255, (buf[a + k] * 255) / al) | 0 : 0]; im.data[b + 3] = al; }
    cx.putImageData(im, 0, 0); (out[c.id] ??= {})[mood] = cv.toDataURL();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(oc, old); rt.dispose(); mat.dispose(); return out;
}
