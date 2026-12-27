// Everything that carries the name lives here, so the working brand can be changed in one place.
export const BRAND = {
  name: 'splatto',
  line: 'last one riding',
  pitch: 'ride the live price. don’t go splat. last ones riding split the pot.',
  clip: 'splatto-clip',
  statement: 'sign in to splatto. this only proves the wallet is yours. it moves no money and gives no permissions.',
};
// The logo: gooey tube letters, and an "o" that has just hit the glass and loves it.
const LETTERS = [
  'M90 88C78 72 40 74 39 97C38 121 92 113 91 139C90 165 44 166 31 146',
  'M130 91V196M130 121a31 32 0 1 1 62 0a31 32 0 1 1 -62 0',
  'M229 46V134C229 149 236 155 247 153',
  'M340 121a31 32 0 1 1 -62 0a31 32 0 1 1 62 0M340 91V154',
  'M388 55V133C388 149 397 156 411 152M369 90H410',
  'M450 55V133C450 149 459 156 473 152M431 90H472',
], DRIPS = 'M62 160V186M309 154V179M388 90V90M450 140V150', DROPS = [[62, 203, 5], [309, 197, 6], [229, 14 + 8, 0]];
// goo: fat uneven lobes with webbing between them. [angle, reach, half-width in degrees]
const LOBES = [[-112, 66, 15], [-62, 75, 12], [-12, 63, 17], [30, 73, 11], [84, 80, 11], [132, 64, 16], [178, 71, 11], [212, 62, 13]], FLECKS = [[-38, 80, 5.5], [58, 83, 5]];
const at = (cx, cy, a, r) => [cx + Math.cos((a * Math.PI) / 180) * r, cy + Math.sin((a * Math.PI) / 180) * r];
/** Outline of the splat, shared by the logo and the goo riders leave on the glass. */
export const splatPoints = (cx, cy, k) => LOBES.flatMap(([a, r, w], i) => { const nx = LOBES[(i + 1) % LOBES.length], mid = (a + nx[0] + (i === LOBES.length - 1 ? 360 : 0)) / 2; return [[a - w, r - 7], [a, r], [a + w, r - 7], [mid, 50]]; }).map(([a, r]) => at(cx, cy, a, r * k));
const splat = (cx, cy, k, paint, grow = 0) => {
  const pts = splatPoints(cx, cy, k);
  const P = (i) => pts[(i + pts.length) % pts.length], f = (n) => n.toFixed(1); let d = `M${P(0).map(f)}`;
  for (let i = 0; i < pts.length; i++) { const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)], t = 5; d += `C${f(p1[0] + (p2[0] - p0[0]) / t)} ${f(p1[1] + (p2[1] - p0[1]) / t)} ${f(p2[0] - (p3[0] - p1[0]) / t)} ${f(p2[1] - (p3[1] - p1[1]) / t)} ${f(p2[0])} ${f(p2[1])}`; }
  return `<path d="${d}Z" fill="${paint}"${grow ? ` stroke="${paint}" stroke-width="${grow * 2}"` : ''}/>` + FLECKS.map(([a, r, q]) => { const [x, y] = at(cx, cy, a, r * k); return `<circle cx="${f(x)}" cy="${f(y)}" r="${q * k + grow}" fill="${paint}"/>`; }).join('');
};
const face = (cx, cy, k) => { const e = (x, r) => `<circle cx="${cx + x * k}" cy="${cy - 11 * k}" r="${r * k}" fill="#fff"/><circle cx="${cx + (x + 2.5) * k}" cy="${cy - 10 * k}" r="${r * 0.58 * k}" fill="#160838"/><circle cx="${cx + (x + 5.5) * k}" cy="${cy - 15 * k}" r="${r * 0.21 * k}" fill="#fff"/>`;
  return e(-17, 15) + e(17, 17) + `<path d="M${cx - 20 * k} ${cy + 12 * k}Q${cx} ${cy + 18 * k} ${cx + 20 * k} ${cy + 12 * k}Q${cx + 16 * k} ${cy + 37 * k} ${cx} ${cy + 37 * k}Q${cx - 16 * k} ${cy + 37 * k} ${cx - 20 * k} ${cy + 12 * k}Z" fill="#160838"/><ellipse cx="${cx + 2 * k}" cy="${cy + 30 * k}" rx="${9 * k}" ry="${5.5 * k}" fill="#ff5c80"/>`; };
const shine = (cx, cy, k) => `<path d="M${cx - 38 * k} ${cy - 16 * k}Q${cx - 30 * k} ${cy - 39 * k} ${cx - 8 * k} ${cy - 42 * k}" stroke="#fff" stroke-opacity=".75" stroke-width="${6 * k}"/>`;
let n = 0;
export function logoSVG(cls = 'logo') {
  const g = `lg${n++}`, d = LETTERS.join('');
  return `<svg class="${cls}" viewBox="0 12 632 216" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${BRAND.name}">
<defs><linearGradient id="${g}" x1="0" x2="480" y1="40" y2="190" gradientUnits="userSpaceOnUse"><stop stop-color="#7a2bff"/><stop offset=".55" stop-color="#b65cff"/><stop offset="1" stop-color="#ff6bc8"/></linearGradient><radialGradient id="${g}m" gradientUnits="userSpaceOnUse" cx="528" cy="88" r="92"><stop stop-color="#a5ffdc"/><stop offset=".55" stop-color="#3dffb0"/><stop offset="1" stop-color="#12c98a"/></radialGradient></defs>
<g stroke="#1c0a45"><path d="${d}" stroke-width="46"/><path d="${DRIPS}" stroke-width="29"/></g>${DROPS.map(([x, y, r]) => (r ? `<circle cx="${x}" cy="${y}" r="${r + 7}" fill="#1c0a45"/>` : '')).join('')}${splat(545, 114, 1, '#1c0a45', 8)}
<path class="track" d="${d}" stroke="url(#${g})" stroke-width="32"/><path d="${DRIPS}" stroke="url(#${g})" stroke-width="14"/>${DROPS.map(([x, y, r]) => (r ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${x < 100 ? '#7f33ff' : '#c266f5'}"/>` : '')).join('')}
<g stroke="#fff" stroke-opacity=".62" stroke-width="5.5"><path d="M78 79C62 72 41 79 36 92M124 88V112M151 88C166 85 180 95 184 107M223 46V92M300 87C287 91 276 102 275 116M382 55V80M444 55V80"/></g>
<g class="oh">${splat(545, 114, 1, `url(#${g}m)`)}${shine(545, 114, 1)}${face(547, 114, 1.02)}</g></svg>`;
}
/** Square icon: just the splat. */
export const iconSVG = () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect width="128" height="128" rx="34" fill="#4a17b8"/>${splat(64, 62, 0.7, '#1c0a45', 5)}${splat(64, 62, 0.7, '#3dffb0')}${shine(64, 62, 0.7)}${face(65, 62, 0.78)}</svg>`;
