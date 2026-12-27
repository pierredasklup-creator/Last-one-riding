// Computer riders. They see exactly what a person sees (their own closeness to the wall, the
// clock, their share) and react with a human-like delay. They never see future prices.
import { lean, bail, shareOf } from './engine.js';

/** Styles: where they like to sit (0 = middle, 1 = wall), and when they bail. */
export const STYLES = {
  middle:  { sit: 0.0, late: 0.0,  react: 0.45, wobble: 0.06 },
  cruiser: { sit: 0.35, late: 0.2, react: 0.45, wobble: 0.08 },
  edgy:    { sit: 0.62, late: 0.35, react: 0.4, wobble: 0.08 },
  daredevil:{ sit: 0.8, late: 0.5, react: 0.38, wobble: 0.07 },
  banker:  { sit: 0.55, late: 0.3, react: 0.42, wobble: 0.08, bailAt: 1.6 },
  chicken: { sit: 0.4, late: 0.2, react: 0.42, wobble: 0.08, bailTime: 38 },
  panicker:{ sit: 0.5, late: 0.3, react: 0.4, wobble: 0.08, bailU: 0.86, bailMin: 0.6 },
  sleepy:  { sit: 0.0, late: 0.0, react: 1.2, wobble: 0.2 },
};

export function makeBot(id, styleName, rand) {
  const st = STYLES[styleName];
  return { id, st, styleName, side: rand() < 0.5 ? -1 : 1, next: rand() * 0.3, jitter: (rand() - 0.5) * 0.16, flip: 6 + rand() * 14 };
}

export function thinkBot(b, s, rand) {
  if (s.t < b.next) return;
  const r = s.riders[b.seat ??= s.riders.findIndex((x) => x.id === b.id)];
  if (r.status !== 'riding') return;
  const st = b.st;
  b.next = s.t + st.react * (0.7 + rand() * 0.6);
  if (s.t > b.flip) { b.flip = s.t + 8 + rand() * 16; if (rand() < 0.5) b.side *= -1; }
  const k = s.t / s.rules.seconds;
  let sit = st.sit + (st.late - st.sit) * k + b.jitter * (1 - k);
  // once the price has thrown them to one side, sit on that side rather than crossing the tunnel
  if (Math.abs(r.u) > 0.45 && Math.sign(r.u) !== b.side && rand() < 0.4) b.side *= -1;
  const u = Math.max(-0.92, Math.min(0.92, b.side * sit + (rand() - 0.5) * 2 * st.wobble));
  lean(s, b.id, u * s.wall - (s.line - s.center));
  if (r.fuse !== null) return;
  const x = () => (shareOf(s).bail + r.coins) / s.stake;
  if (st.bailTime && s.t > st.bailTime + b.jitter * 30 && x() > 1) bail(s, b.id);
  else if (st.bailAt && x() > st.bailAt * (1 + b.jitter)) bail(s, b.id);
  else if (st.bailU && Math.abs(r.u) > st.bailU && x() > st.bailMin) bail(s, b.id);
}
