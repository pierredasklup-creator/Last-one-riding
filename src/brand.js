// Everything that carries the name lives here, so the working brand can be changed in one place.
export const BRAND = {
  name: 'wheee',
  line: 'last one riding',
  pitch: 'ride the live price. dodge the walls. last ones riding split the pot.',
  clip: 'wheee-clip',
  statement: 'sign in to wheee. this only proves the wallet is yours. it moves no money and gives no permissions.',
};
const TRACK = 'M28 112C32 160 44 196 68 196C96 196 104 160 106 118C106 160 116 196 142 196C178 196 214 128 226 74C234 36 206 28 200 62C194 98 194 150 192 194C196 156 214 124 236 124C262 124 246 196 276 196C306 196 352 164 350 134C348 108 308 112 308 152C308 184 332 196 354 194C388 190 430 158 428 128C426 102 386 106 386 146C386 180 410 192 434 188C468 182 508 146 506 116C504 90 464 94 464 134C464 168 490 180 516 172C552 160 580 120 604 66';
let n = 0;
export function logoSVG(cls = 'logo') {
  const g = `lg${n++}`;
  return `<svg class="${cls}" viewBox="0 12 632 216" fill="none" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="${BRAND.name}">
<defs><linearGradient id="${g}" x1="0" x2="632" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop stop-color="#8b3dff"/><stop offset=".5" stop-color="#c08fff"/><stop offset="1" stop-color="#3dffb0"/></linearGradient></defs>
<path d="${TRACK}" stroke="#1c0a45" stroke-width="42"/><path class="track" d="${TRACK}" stroke="url(#${g})" stroke-width="29"/>
<path d="${TRACK}" stroke="#fff" stroke-opacity=".6" stroke-width="5" transform="translate(-3 -7)"/>
<g><circle cx="604" cy="64" r="19" fill="#fff"/><circle cx="608" cy="61" r="10" fill="#160838"/><circle cx="611" cy="57" r="3.5" fill="#fff"/></g></svg>`;
}
export const markSVG = `<svg viewBox="0 0 64 64" fill="none" stroke-linecap="round" aria-hidden="true"><defs><linearGradient id="mk" x1="0" x2="64" y1="50" y2="10" gradientUnits="userSpaceOnUse"><stop stop-color="#8b3dff"/><stop offset="1" stop-color="#3dffb0"/></linearGradient></defs><path d="M6 46C24 46 46 36 44 22C42 9 21 11 21 30C21 47 38 52 58 36" stroke="url(#mk)" stroke-width="10"/><path d="M7 43C24 43 43 34 41 22C39 13 23 13 22 28" stroke="#fff" stroke-opacity=".6" stroke-width="2"/></svg>`;
