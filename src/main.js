import './style.css';
import { BRAND, logoSVG, markSVG } from './brand.js';
import { RULES, MICRO } from './engine.js';
import { Feed } from './feed.js';
import { Match, CAST, castById, botByName, practice, dailyNo } from './match.js';
import { progress } from './cast.js';
import { World } from './world.js';
import { S, save, rollDay, stopped, setLimit, season, fmt, signed, times, day, STAKES, START, broke } from './store.js';
import { sfx, wake, setSound, pulse } from './audio.js';
import { listWallets, connect, disconnect, onWallets, short } from './wallet.js';
import { makeClip } from './clip.js';

const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), q = new URLSearchParams(location.search);
const ico = { ride: '<path d="M3 15c4 0 4-7 9-7s5 7 9 7"/><circle cx="12" cy="4.6" r="1.6"/><path d="M3 20h18"/>', daily: '<rect x="3.5" y="5" width="17" height="15.5" rx="4"/><path d="M8 2.8V7M16 2.8V7M8.5 14l2.4 2.4 4.6-4.8"/>', crew: '<circle cx="12" cy="9" r="5"/><path d="M4 18c0-2 3.5-3.4 8-3.4s8 1.4 8 3.4-3.5 3.2-8 3.2-8-1.2-8-3.200z"/>', season: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.500c0 3.5 1.5 5 3.8 5M17 6h3.500c0 3.5-1.5 5-3.8 5M12 15v3M8 20.500h8"/>', deal: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.300a2.8 2.8 0 1 1 3.9 2.700c-.8.4-1.2 1-1.2 1.900M12 17.200v.1"/>', limits: '<path d="M8.2 3h7.600L21 8.200v7.600L15.8 21H8.200L3 15.800V8.200z"/><path d="M8.5 12h7"/>', on: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a7.6 7.6 0 0 1 0 11"/>', off: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5"/>' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ico[k]}</svg>`;
let world, feed, match, view = 'home', faces = {}, holdUp = 0, holdDown = 0, drag = null, done = null, lastDemoEnd = 0, clipping = false, shownLeft = -1, lastRound = null;

/* ---------- boot ---------- */
document.querySelector('.bootmark').innerHTML = logoSVG(); $('logo').innerHTML = logoSVG(); $('home').innerHTML = logoSVG(); $('pitch').textContent = BRAND.pitch;
$('nav').innerHTML = [['daily', 'daily'], ['crew', 'riders'], ['season', 'season'], ['deal', 'the deal'], ['limits', 'limits']].map(([k, n]) => `<button data-open="${k}">${svg(k)}${n}</button>`).join('');
$('up').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 5.500c.8 0 1.3.4 1.8 1.100l5.7 8.300c1 1.5.1 3.1-1.6 3.100H6.100c-1.7 0-2.6-1.6-1.6-3.100l5.7-8.300c.5-.7 1-1.1 1.8-1.100z"/></svg>'; $('down').innerHTML = $('up').innerHTML.replace('<svg ', '<svg style="transform:rotate(180deg)" ');
if (S.open) { S.coins += S.open; S.open = 0; save(); } // the page closed mid-ride: stake back

requestAnimationFrame(() => setTimeout(() => {
  try { world = new World($('stage')); } catch (e) { console.error(e); document.querySelector('#boot p').textContent = 'this browser can’t draw 3d (webgl2 is off). try chrome, safari or firefox.'; return; }
  faces = world.faces; world.onLeave = left; world.onCoin = (u) => { if (view === 'ride') sfx.coin(u); const p = document.querySelector('.pocket'); p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); };
  const urls = {}; for (const k of ['binance', 'coinbase', 'kraken']) if (import.meta.env.DEV && q.get(k)) urls[k] = q.get(k);
  feed = new Feed({ onChange: chrome, forceSim: q.has('sim'), urls }); feed.setAsset(S.asset ?? 'SOL'); setSound(S.sound);
  chrome(); demo(); fit(); setInterval(beat, 25); requestAnimationFrame(frame); $('boot').style.opacity = 0; setTimeout(() => $('boot').remove(), 500);
  if (import.meta.env.DEV || q.has('debug')) window.wheee = { get match() { return match; }, world, feed, S, ride, show };
}, 30));

/* ---------- rounds ---------- */
const youCard = () => ({ name: S.name, char: S.me, bot: false });
function demo() { setView('home'); done = null; match?.abandon(); match = new Match({ kind: 'demo', feed, stake: 5, count: 0.5 }); world.load(match.tape, -1); chrome(); }
function ride(kind = 'live') {
  wake(); if (clipping) return; const no = stopped(); if (no) { toast(no); return; }
  if (kind === 'live') { if (S.stake * MICRO > S.coins) { const s = [...STAKES].reverse().find((x) => x * MICRO <= S.coins); if (!s) return refill(); S.stake = s; } S.coins -= S.stake * MICRO; S.open = S.stake * MICRO; S.today.net -= S.stake * MICRO; }
  else { const d = (S.daily[day()] ??= { tries: [] }); if (d.tries.length >= 3) return show('daily'); }
  S.today.rides++; save(); closeSheet(); match.abandon(); match = new Match({ kind, feed, you: youCard(), stake: S.stake, dayKey: day() }); world.load(match.tape, 0); done = null; $('result').hidden = true; $('feedline').innerHTML = ''; holdUp = holdDown = 0; drag = null; shownLeft = -1; lastCount = 0;
  $('heads').innerHTML = match.cast.map((c, i) => `<img src="${faces[c.char].thrilled}" alt="" class="${i ? '' : 'you'}" title="${esc(c.name)}${c.bot ? ' (bot)' : ''}">`).join(''); setView('ride'); chrome();
}
function refill() { if (view === 'ride') return; S.coins = START; save(); chrome(); toast(`back to ${fmt(START)} of play money. free, always.`); sfx.unlock(); }
let lastCount = 0;
function beat() {
  if (clipping || !match) return; const ev = match.tick();
  if (match.phase === 'count' && view === 'ride' && match.countdown !== lastCount) { lastCount = match.countdown; $('count').innerHTML = lastCount ? `<span>${lastCount}</span>` : ''; sfx.count(lastCount); }
  for (const e of ev) {
    if (e.type === 'go' && view === 'ride') { $('count').innerHTML = logoSVG(); setTimeout(() => ($('count').innerHTML = ''), 1000); sfx.go(); }
    if (e.type === 'void') { if (view === 'ride') settle(); toast('the price feed dropped, so this round is void. everyone got their stake back.'); }
  }
  if (match.s && match.youSeat === 0 && !done && match.you.status !== 'riding') settle();
  if (match.over && !lastDemoEnd) lastDemoEnd = performance.now(); if (!match.over) lastDemoEnd = 0;
  if (match.kind === 'demo' && !match.over && !match.line.live && feed.liveReady) demo();
  if (match.over && match.kind === 'demo' && performance.now() - lastDemoEnd > 2600) demo();
  if (view === 'ride' && match.phase === 'ride' && !done) { // hold to lean; let go to stay put
    const s = match.s, r = match.you, dir = holdUp - holdDown; if (dir) match.lean(r.off + dir * 3); else if (drag) match.lean(drag.off + (drag.y0 - drag.y) / world.pxPerUnit / world.geo(match.tape.n - 1).zoom); else match.lean(r.off);
    pulse(1 - s.wall / RULES.wallStart, Math.abs(r.u), true);
  } else pulse(0, 0, false);
}
/** Your round is over (whatever the reason): move the coins and work out what it means. Runs once. */
function settle() {
  if (done) return; const s = match.s, r = match.you, live = match.kind === 'live', x = r.payout / s.stake, before = new Set(S.unlocked), t = r.outAt ?? s.t; done = { r: { ...r }, x, live, voided: s.voided, t, kind: match.kind, stake: s.stake, extra: '' };
  if (live) { S.coins += r.payout; S.today.net += r.payout; S.open = 0; }
  if (s.voided) { S.today.rides--; if (!live) { /* nothing was staked */ } save(); chrome(); setTimeout(showResult, 500); return; }
  const st = S.stats; st.rides++; st.secs += t; st.longest = Math.max(st.longest, t); st.best = Math.max(st.best, x); if (r.coins > 0) st.coinRides = (st.coinRides ?? 0) + 1; if (r.status === 'bailed') st.bails++; if (r.status === 'won') st.wins++; if (r.place <= 3) st.top3++;
  if (match.kind === 'daily') { const d = S.daily[day()]; d.tries.push(+x.toFixed(4)); if (d.tries.length === 1) st.dailies++; done.best = Math.max(...d.tries); done.tries = d.tries.length; } else keep(BRAND.name, x);
  // who did you outlast? only counted when it is certain
  done.beat = []; match.cast.forEach((c, i) => { if (!i) return; const o = s.riders[i], won = r.status !== 'riding' && o.outAt !== null && o.outAt < t; if (c.rival) { const v = (S.vs[c.name] ??= [0, 0]); v[won ? 0 : 1]++; if (won) done.beat.push(c.name); } });
  for (const c of CAST) { const [a, b] = progress(c.id, st); if (a >= b && !S.unlocked.includes(c.id)) S.unlocked.push(c.id); } done.fresh = S.unlocked.filter((c) => !before.has(c)); if (done.fresh.length) S.newCrew = true;
  save(); chrome(); if (r.status === 'won') { sfx.win(); } lastRound = { tape: match.tape, done }; setTimeout(showResult, r.status === 'won' ? 1500 : 1000);
}
function keep(who, x) { const n = season().n, b = (S.best[n] ??= {}), l = (b[who] ??= []); l.push(+x.toFixed(3)); l.sort((a, c) => c - a); if (l.length > 10) l.length = 10; }
/** Called by the world at the moment a rider visibly leaves. */
function left(j, e) {
  if (!match || clipping) return; const c = match.cast[j], you = j === match.youSeat, ride = view !== 'home';
  if (ride) { const im = $('heads').children[j]; im?.classList.add(e.status === 'out' ? 'out' : e.status === 'bailed' ? 'bailed' : 'won'); if (e.status === 'out') { sfx.splat(you); if (im) im.src = faces[c.char].dead; } if (e.status === 'bailed') sfx.bail(you); }
  if (you) { const p = world.riders[j]; fly(e.status === 'out' ? 'splat' : e.status === 'bailed' ? 'safe' : 'last one riding', p, e.status === 'out'); if (navigator.vibrate) navigator.vibrate(e.status === 'out' ? [60, 40, 90] : 40); return; }
  if (match.kind === 'live' && e.status !== 'riding' && e.status !== 'refunded') keep(c.name, e.pay);
  if (ride && (e.status === 'out' || e.status === 'bailed')) { const p = document.createElement('p'); p.innerHTML = `<img src="${faces[c.char][e.status === 'out' ? 'dead' : 'thrilled']}" alt=""><span>${esc(c.name)} <i class="bot">bot</i> ${e.status === 'out' ? 'splatted' : 'bailed ' + times(e.pay)}</span>`; $('feedline').prepend(p); while ($('feedline').children.length > 5) $('feedline').lastChild.remove(); setTimeout(() => p.remove(), 4200); }
}

/* ---------- every frame ---------- */
let prev = 0; const els = {}; const tagEl = (k, cls) => (els[k] ??= $('tags').appendChild(Object.assign(document.createElement('div'), { className: cls })));
function put(k, cls, x, y, txt, ax = '-50%', ay = '-50%') { const e = tagEl(k, cls); if (e._t !== txt) { e.innerHTML = e._t = txt; } e.style.display = ''; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${ax},${ay})`; e._on = true; return e; }
function frame(now) {
  requestAnimationFrame(frame); if (clipping || !match) return; const dt = Math.min(0.1, (now - prev) / 1000 || 0.016); prev = now; const t = match.tape, f = Math.min(t.n - 1, Math.max(0, 60 + (performance.now() - match.t0) / 50 - 1.6)), o = world.draw(f, dt); if (!o) return;
  for (const k in els) els[k]._on = false; const w = innerWidth, [hx, hy] = world.screen(0, world.lineY), price = match.kind === 'daily' ? t.at(t.price, f) : feed.price || t.at(t.price, f), ptxt = '$' + price.toLocaleString('en', price > 1000 ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  if (now - (frame.p ?? 0) > 120) { frame.p = now; $('price').textContent = frame.t = feed.state === 'connecting' && match.kind !== 'daily' ? '…' : ptxt; }
  const tx = w - (w < 760 ? 8 : 18); const tag = put('price', 'tag', tx, hy, frame.t ?? ptxt, '-100%'); const d = put('dash', 'dash', hx + 10, hy, '', '0', '-50%'); d.style.width = Math.max(0, tx - tag.offsetWidth - hx - 16) + 'px';
  if (o.you?.live) { const [x, y] = world.screen(o.you.x, o.you.y - 1.06, o.you.z); put('you', 'nm you', x, y, esc(S.name), '-50%', '4px'); } if (view !== 'home') for (const r of o.tags) { const [x, y] = world.screen(r.x, r.y - 0.55, r.z); put('t' + r.j, 'nm', x, y, `${esc(t.cast[r.j].name)} <i class="bot">bot</i>`, '-50%', '0'); }
  for (const k in els) if (!els[k]._on) els[k].style.display = 'none';
  if (view !== 'home') hud(f);
}
function hud(f) {
  const t = match.tape, s = match.s, n = Math.round(t.riding[Math.floor(f)]) || (match.over ? 0 : 24); if (n !== shownLeft) { shownLeft = n; $('nleft').textContent = s?.over ? s.riders.filter((r) => r.status === 'won').length : n; $('nleft').nextElementSibling.textContent = s?.over ? (s.voided ? 'void' : 'made it') : 'still riding'; }
  $('pot').textContent = fmt(s ? s.pot : Math.floor(match.stake * 24 * (1 - RULES.houseBps / 10000))); $('bar').style.transform = `scaleX(${s ? Math.max(0, 1 - s.t / RULES.seconds) : 1})`; document.body.classList.toggle('hot', !!s && s.wall < RULES.wallStart * 0.35 && !s.over);
  if (view !== 'ride' || done) { $('coach').hidden = true; return; } const r = match.you, sl = match.slice(); $('pocket').textContent = fmt(r?.coins ?? 0);
  const b = $('bail'), wait = r?.fuse != null; b.disabled = match.phase !== 'ride'; b.classList.toggle('wait', wait); b.firstChild.textContent = wait ? 'bailing' : 'bail'; $('bailpay').textContent = match.phase !== 'ride' ? 'get ready' : wait ? 'hold on…' : `take ${fmt(sl.bail)} and go`;
  let c = ''; if (S.stats.rides < 3) { if (match.phase === 'count') c = 'you ride the live price. don’t touch the walls.'; else if (s.t < 5) c = 'hold ▲ or ▼ to steer. or drag.'; else if (s.t < 11) c = 'gold by the walls is yours to keep, even if you crash.'; else if (s.t < 17) c = 'bail any time for a cut. or stay: last ones riding split the pot.'; else if (r.u > 0.78) c = 'steer down!'; else if (r.u < -0.78) c = 'steer up!'; }
  if ($('coach').textContent !== c) $('coach').textContent = c; $('coach').hidden = !c;
}
function fly(txt, r, red) { if (!r) return; const [x, y] = world.screen(r.x, r.y, 0), e = document.createElement('div'); e.className = 'fly' + (red ? ' red' : ''); e.textContent = txt; e.style.transform = `translate(${x}px,${y - 50}px) translate(-50%,0)`; $('tags').append(e); setTimeout(() => e.remove(), 1300); }

/* ---------- interface ---------- */
function setView(v) { view = v; document.body.dataset.view = v; $('race').hidden = v === 'home'; if (v === 'home') { $('result').hidden = true; $('feedline').innerHTML = ''; $('coach').hidden = true; $('count').innerHTML = ''; } fit(); }
function fit() { if (!world || clipping) return; const w = innerWidth, h = innerHeight, small = w <= 760, low = h <= 540; world.resize(w, h); world.setRegion(...(view === 'home' ? (low ? [0.2, 0.9] : small ? [0.28, 0.72] : [0.33, 0.83]) : low ? [0.2, 0.95] : small ? [Math.min(0.2, 148 / h), 1 - 186 / h] : [w <= 1180 ? 165 / h : 100 / h, 1 - 118 / h])); }
function chrome() {
  if (!feed) return; rollDay(); $('coins').querySelector('b').textContent = fmt(S.coins); document.querySelectorAll('[data-asset]').forEach((b) => b.classList.toggle('on', b.dataset.asset === feed.asset));
  const daily = match?.kind === 'daily', src = $('src'), st = daily ? 'sim' : feed.state; src.className = st === 'live' ? 'live' : 'sim'; src.lastChild.textContent = daily ? 'daily tape' : st === 'live' ? `live · ${feed.active}` : st === 'sim' ? 'simulated price' : 'connecting…';
  $('stakes').innerHTML = STAKES.map((x) => `<button data-stake="${x}" class="${x === S.stake ? 'on' : ''}" ${x * MICRO > S.coins ? 'disabled' : ''}>$${x}<small>stake</small></button>`).join('');
  const no = stopped(); $('ride').firstChild.textContent = no ? 'done today' : broke() ? 'reset to $500' : 'ride'; $('ride').lastChild.textContent = ''; $('ride').disabled = !!no;
  $('fine').innerHTML = no ? esc(no) : `same stake for all 24. <b>half the pot rains by the walls, half goes to the last ones riding.</b> house keeps 3%. you ride with bots for now. play money only.`;
  $('sound').innerHTML = svg(S.sound ? 'on' : 'off'); $('connect').textContent = S.wallet ? short(S.wallet.address) : 'connect'; document.querySelector('[data-open=crew]').classList.toggle('new', !!S.newCrew); document.querySelector('[data-open=daily]').classList.toggle('new', !S.daily[day()]);
}
let tt; function toast(m) { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 3600); }

function showResult() {
  if (!done || view === 'home') return; setView('done'); const d = done, r = d.r, net = Math.round(d.live ? r.payout - d.stake : 0), rest = r.payout - r.coins; const h = d.voided ? 'round void. stake back.' : r.status === 'won' ? (r.outAt >= 59.9 ? 'you made it to the end!' : 'last one riding!') : r.status === 'bailed' ? `bailed with ${r.place - 1} still riding` : `splat. ${ord(r.place)} of 24`;
  const sub = d.voided ? 'the price feed dropped, so nobody won or lost.' : `${d.t.toFixed(1)} seconds on the slide.` + (d.beat.length ? ` you outlasted ${d.beat.map(esc).join(' and ')}.` : '');
  $('result').innerHTML = `<div class="rh"><img src="${faces[match.cast[0].char][r.status === 'out' ? 'dead' : 'thrilled']}" alt=""><div><h2>${h}</h2><p>${sub}</p></div><div class="net ${d.live ? (net >= 0 ? 'up' : 'down') : ''}">${d.live ? signed(net) : times(d.x)}<small>${d.live ? 'play money, net' : `try ${d.tries ?? 1} of 3`}</small></div></div>
  <div class="sum"><div><b>${d.live ? fmt(d.stake) : 'free'}</b>stake</div><div><b>${fmt(r.coins)}</b>wall coins</div><div><b>${fmt(rest)}</b>${r.status === 'bailed' ? 'for bailing' : d.voided ? 'refunded' : 'pot split'}</div></div>
  ${d.fresh?.length ? `<div class="opt"><span><b>${d.fresh.map((c) => castById[c].name).join(', ')}</b> joined your riders<small>just a new look. it never changes your odds.</small></span><button class="btn gold" data-open="crew">see</button></div>` : ''}
  <div class="row"><button class="btn mint" data-do="again">${d.live ? 'ride again' : d.tries >= 3 ? 'see today’s runs' : 'try again'}</button>${d.voided ? '' : '<button class="btn ghost" data-do="clip">get clip</button>'}<button class="btn ghost" data-do="home">home</button></div>`;
  $('result').hidden = false; if (d.fresh?.length) sfx.unlock();
}
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3) ^ 1 && n % 10] || 'th');

function show(k) {
  const head = (t) => `<header><h2 id="sheet-t">${t}</h2><button class="x" data-do="close" aria-label="close">✕</button></header>`; let h = '';
  if (k === 'daily') { const d = S.daily[day()] ?? { tries: [] }, best = d.tries.length ? Math.max(...d.tries) : 0; h = head(`daily run #${dailyNo(day())}`) + `<p>one price tape a day, <b>the same for everyone</b>, with the same 23 bots. no stake. you get three tries and your best one counts.</p>
    <div class="big3">${[0, 1, 2].map((i) => `<div><b>${d.tries[i] !== undefined ? times(d.tries[i]) : '–'}</b>try ${i + 1}</div>`).join('')}</div><div class="row"><button class="btn mint" data-do="daily" ${d.tries.length >= 3 ? 'disabled' : ''}>${d.tries.length >= 3 ? 'new tape tomorrow' : 'ride the daily'}</button>${best ? '<button class="btn ghost" data-do="sharedaily">copy result</button>' : ''}</div><h3>your last days</h3>
    <div class="table">${Object.entries(S.daily).sort((a, b) => (a[0] < b[0] ? 1 : -1)).filter((x) => x[1].tries.length).slice(0, 7).map(([n, x]) => `<div><em>#${dailyNo(n)}</em><img src="${faces[S.me].thrilled}" alt=""><span>${n === day() ? 'today' : n}</span><b>${times(Math.max(...x.tries))}</b></div>`).join('') || '<p>nothing yet. today is a good day to start.</p>'}</div><p>scores are what the round paid, as a multiple of the stake. a daily board across real players needs the game server, which isn’t built yet.</p>`; }
  if (k === 'crew') { S.newCrew = false; save(); chrome(); h = head('riders') + `<p>unlocked by riding, never sold. <b>looks only: every rider steers, scores and crashes the same.</b></p><div class="grid">${CAST.map((c) => { const has = S.unlocked.includes(c.id), [a, b] = progress(c.id, S.stats); return `<button class="card ${c.id === S.me ? 'on' : ''} ${has ? '' : 'locked'}" ${has ? `data-pick="${c.id}"` : 'disabled'}><img src="${faces[c.id].thrilled}" alt=""><b>${c.name}</b>${has ? (c.id === S.me ? 'riding now' : 'pick me') : esc(c.how) + `<div class="meter"><i style="width:${Math.min(100, (a / b) * 100)}%"></i></div>`}</button>`; }).join('')}</div>`; }
  if (k === 'season') { const s = season(); if (!S.best[s.n]?.gulp) { practice(36, s.n * 1000, keep); save(); } const rows = Object.entries(S.best[s.n]).map(([n, l]) => ({ n, sum: l.reduce((a, b) => a + b, 0), me: n === BRAND.name })).sort((a, b) => b.sum - a.sum); if (!rows.some((r) => r.me)) rows.push({ n: BRAND.name, sum: 0, me: true }); const at = rows.findIndex((r) => r.me), list = rows.map((r, i) => ({ ...r, i })).filter((r) => r.i < 7 || Math.abs(r.i - at) < 2);
    h = head(`season ${s.n}`) + `<p>your <b>ten best rides</b> added up, as multiples of the stake, so betting bigger doesn’t help. ${s.days} days left, then everyone starts fresh. the bots warmed up with 36 practice rounds.</p><div class="table">${list.map((r) => `<div class="${r.me ? 'me' : ''}"><em>${r.i + 1}</em><img src="${faces[r.me ? S.me : botByName[r.n]?.char ?? 'wee'].thrilled}" alt=""><span>${r.me ? esc(S.name) : `${esc(r.n)} <i class="bot">bot</i>`}</span><b>${times(r.sum)}</b></div>`).join('')}</div><h3>your three rivals</h3><p>these bots are in every lobby and always ride the same way, so you can learn them.</p>
    <div class="big3">${['gulp', 'duchess', 'brick'].map((n) => { const v = S.vs[n] ?? [0, 0]; return `<div><img src="${faces[botByName[n].char].thrilled}" alt="" style="width:74px"><b>${v[0]}–${v[1]}</b>you vs ${n}<br>${{ gulp: 'hugs the walls', duchess: 'cruises', brick: 'sits in the middle' }[n]}</div>`; }).join('')}</div>`; }
  if (k === 'deal') h = head('the deal') + `<div class="steps"><div>${pic(0)}<b>steer</b><span>the live price throws everyone around. keep off the walls.</span></div><div>${pic(1)}<b>grab</b><span>gold rains by the walls. what you grab is yours, even if you crash.</span></div><div>${pic(2)}<b>bail or stay</b><span>leave with a cut, or be one of the last and split the pot.</span></div></div>
    <h3>where 24 stakes of $5 go</h3><div class="split"><i style="width:9%;background:#ff5c80;color:#3a0012">$3.60</i><i style="width:45.5%;background:#ffd23d;color:#3a1f00">up to $58.20 wall coins</i><i style="width:45.5%;background:#3dffb0;color:#06281c">at least $58.20 split</i></div><p><b>the house keeps 3%</b>, taken once from each stake. all the rest is paid to riders, every round. so on average a $5 ride pays back $4.85, and over time most players lose a little. coins nobody grabs stay in the pot.</p>
    <h3>the fine print, short</h3><ul><li><b>bail</b> pays 80% of an equal slice of the pot, half a second after you press. the other 20% stays for those still riding. if you hit a wall first, the bail doesn’t count.</li><li><b>the walls</b> start wide and close over 60 seconds: faster when many are riding, slower when few are. their width is set from how much the price has been moving, and frozen before the start.</li><li><b>the line</b> is the middle of the exchange’s buy and sell price, weighted by order size and smoothed over a quarter of a second. a round uses one exchange from start to end, named next to the price.</li><li><b>if the feed drops</b> for 3 seconds the round is void and everyone gets their whole stake back, no house cut.</li><li><b>if the wall takes everyone at once</b>, those last riders split the pot.</li><li><b>bots</b> are always marked “bot”. they see only what you see. they never see future prices.</li><li><b>the dollars are play money.</b> everyone starts with $500. they can’t be bought or cashed out, and you can reset to $500 for free.</li><li><b>connecting a wallet</b> only signs a message. it moves no money.</li></ul>
    <h3>is there a best way to ride?</h3><p>we tested eight styles in thousands of made-up rounds. none wins against every crowd: when everyone sits in the middle, wall riders take all the gold, and when everyone hugs the walls, the middle wins the pot.</p>`;
  if (k === 'limits') { const l = S.limits, sel = (key, opts, unit) => `<select id="lim-${key}" data-limit="${key}">${opts.map((o) => `<option value="${o}" ${o === (l.next?.[key] ?? l[key]) ? 'selected' : ''}>${o ? (key === 'loss' ? '$' : '') + o + unit : 'no limit'}</option>`).join('')}</select>`; h = head('limits') + `<p>today: <b>${S.today.rides} ${S.today.rides === 1 ? 'ride' : 'rides'}, ${signed(S.today.net)}.</b> a tighter limit counts right away. a looser one starts tomorrow.</p>
    <div class="opt"><label for="lim-rides"><span>rides a day<small>closes the slide after this many</small></span></label>${sel('rides', [0, 10, 25, 50, 100], '')}</div><div class="opt"><label for="lim-loss"><span>play money lost a day<small>closes the slide once you’re down this much</small></span></label>${sel('loss', [0, 25, 100, 250, 500], '')}</div>${l.next ? '<p>your looser limit starts tomorrow.</p>' : ''}
    <div class="opt"><span>stop for today<small>closes the slide until midnight. can’t be undone.</small></span><button class="btn red" data-do="stop">${l.stopDay === day() ? 'stopped' : 'stop'}</button></div><p>this is play money, but the habit is real. if betting stops being fun, begambleaware.org and gamblersanonymous.org help for free.</p>`; }
  if (k === 'wallet') h = head(S.wallet ? 'your wallet' : 'connect a wallet') + (S.wallet ? `<p>signed in with <b>${esc(S.wallet.wallet)}</b> as <b>${esc(short(S.wallet.address))}</b>. we checked the signature on this device. no money moved, and this site can’t move any.</p><div class="row"><button class="btn ghost" data-do="copyaddr">copy address</button><button class="btn red" data-do="signout">sign out</button></div>` : `<p>you’ll sign a short message to prove the wallet is yours. <b>no transaction, no fee, no access to your funds.</b> you don’t need one to play.</p>${listWallets().map((w, i) => w.ready ? `<button class="wal" data-wallet="${i}">${w.icon && /^data:image\//.test(w.icon) ? `<img src="${esc(w.icon)}" alt="">` : `<i>${esc(w.name[0])}</i>`}${esc(w.name)}<span>ready</span></button>` : `<a class="wal" href="${esc(w.href)}" target="_blank" rel="noopener"><i>${esc(w.name[0])}</i>${esc(w.name)}<span>${esc(w.note)}</span></a>`).join('')}`);
  if (k === 'coins') h = head('play money') + `<div class="big3"><div><b>${fmt(S.coins)}</b>you have</div><div><b>${signed(S.today.net)}</b>today</div><div><b>${S.stats.best ? times(S.stats.best) : '–'}</b>best ride</div></div><p><b>just for play.</b> these dollars aren’t real: you can’t buy them or cash them out.</p><div class="row" style="margin-bottom:12px"><button class="btn mint" data-do="refill">reset to $500</button></div><div class="opt"><label for="nick"><span>your name on the slide</span></label><input id="nick" maxlength="12" value="${esc(S.name)}" style="font:900 16px 'Nunito Variable';width:9em;color:inherit;background:#3d2182;border:0;border-radius:13px;padding:11px 12px"></div><div class="opt"><span>sound</span><button class="btn ghost" data-do="sound">${S.sound ? 'on' : 'off'}</button></div>`;
  $('sheet').innerHTML = h; $('sheet').scrollTop = 0; $('veil').hidden = false; $('sheet').querySelector('.x').focus({ preventScroll: true }); show.at = k;
}
function pic(i) { const g = 'stroke-width="7" stroke-linecap="round" fill="none"', w = `<path d="M4 6H156" stroke="#ff4d9e" ${g}/><path d="M4 72H156" stroke="#ff4d9e" ${g}/>`, me = (x, y, c = '#3dffb0') => `<ellipse cx="${x}" cy="${y + 8}" rx="15" ry="6" fill="#8b3dff"/><circle cx="${x}" cy="${y}" r="10" fill="${c}"/><circle cx="${x - 3}" cy="${y - 1}" r="2.5" fill="#160838"/><circle cx="${x + 4}" cy="${y - 1}" r="2.5" fill="#160838"/>`;
  return `<svg viewBox="0 0 160 78" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${[w + `<path d="M8 44C28 20 40 60 62 42S88 24 104 38" stroke="#8b6bff" ${g}/>${me(110, 36)}<path d="M138 30V14M131 20l7-7 7 7M138 48V64M131 58l7 7 7-7" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`, w + [30, 52, 74, 118, 140].map((x) => `<circle cx="${x}" cy="19" r="7" fill="#ffd23d"/><circle cx="${x - 2}" cy="17" r="2" fill="#fff6c9"/>`).join('') + me(96, 24), `<path d="M4 6L156 24" stroke="#ff4d9e" ${g}/><path d="M4 72L156 54" stroke="#ff4d9e" ${g}/>${me(112, 38, '#ffd23d')}<path d="M100 26l4-10 8 6 8-6 4 10z" fill="#fff06b"/>${me(42, 34, '#a27bff')}`][i]}</svg>`; }
function closeSheet() { if (clipping) return; $('veil').hidden = true; $('sheet').innerHTML = ''; }

async function clip() {
  if (clipping || !lastRound) return; const { tape, done: d } = lastRound, net = d.x; $('sheet').innerHTML = `<header><h2 id="sheet-t">your clip</h2><button class="x" data-do="close" aria-label="close">✕</button></header><div class="clip"><canvas id="cv" width="720" height="1280"></canvas><div><p id="cp">recording the last stretch of your ride…</p><div class="meter"><i id="cb" style="width:0"></i></div><div class="row" id="ca" style="margin-top:14px"></div></div></div>`; $('veil').hidden = false; clipping = true; let out = null;
  try { out = await makeClip({ world, tape, seat: 0, canvas: $('cv'), face: faces[tape.cast[0].char][d.r.status === 'out' ? 'dead' : 'thrilled'], lines: [d.r.status === 'won' ? 'last one riding' : d.r.status === 'bailed' ? 'bailed out' : `splat at ${d.t.toFixed(1)}s`, times(net), net >= 1 ? '#3dffb0' : '#ff9ab0'], onProgress: (k) => { const b = $('cb'); if (b) b.style.width = k * 100 + '%'; } }); } catch (e) { console.error(e); } clipping = false; fit();
  if (!$('cv')) return; if (!out) { $('cp').textContent = 'this browser can’t record video, but you can screen-record the replay.'; $('ca').innerHTML = '<button class="btn ghost" data-do="clip">replay</button>'; return; }
  const url = URL.createObjectURL(out.blob), v = Object.assign(document.createElement('video'), { src: url, loop: true, muted: true, playsInline: true, autoplay: true, controls: true }); $('cv').replaceWith(v); v.play().catch(() => {}); $('cb').parentElement.remove(); $('cp').textContent = 'made on your device. nothing was uploaded.';
  const file = new File([out.blob], out.name, { type: out.blob.type }), can = navigator.canShare?.({ files: [file] }), host = window.claude?.use ? await window.claude.use('downloads').catch(() => null) : null; $('ca').innerHTML = `${can ? '<button class="btn mint" id="cshare">share</button>' : ''}<button class="btn ${can ? 'ghost' : 'mint'}" id="csave">save video</button>`;
  $('cshare')?.addEventListener('click', () => navigator.share({ files: [file], title: BRAND.name }).catch(() => {})); $('csave').addEventListener('click', async () => { if (host) { try { await host.save({ filename: out.name, data: out.blob }); } catch { toast('not saved.'); } } else Object.assign(document.createElement('a'), { href: url, download: out.name }).click(); });
}
const copy = (t, m) => navigator.clipboard?.writeText(t).then(() => toast(m), () => toast('copying is blocked here.'));
const acts = {
  close: closeSheet, clip, refill: () => { refill(); show('coins'); }, daily: () => ride('daily'), sound: () => { S.sound = !S.sound; setSound(S.sound); save(); chrome(); if (show.at === 'coins' && !$('veil').hidden) show('coins'); },
  again: () => { if (done?.kind === 'daily') { if ((done.tries ?? 0) >= 3) { demo(); show('daily'); } else ride('daily'); } else if (broke()) { refill(); demo(); } else ride(); }, home: () => demo(),
  stop: () => { if (S.limits.stopDay === day()) return; if (!acts.armed) { acts.armed = true; const b = document.querySelector('[data-do=stop]'); b.textContent = 'sure? tap again'; setTimeout(() => { acts.armed = false; if (b.isConnected && S.limits.stopDay !== day()) b.textContent = 'stop'; }, 3500); return; } S.limits.stopDay = day(); save(); chrome(); show('limits'); toast('done for today. see you tomorrow.'); },
  sharedaily: () => { const t = S.daily[day()].tries; copy(`${BRAND.name} daily #${dailyNo(day())}\n${t.map((x) => (x >= 3 ? '🟩' : x >= 1 ? '🟪' : '🟥') + ' ' + times(x)).join('\n')}\nbest ${times(Math.max(...t))}`, 'copied. go show off.'); },
  copyaddr: () => copy(S.wallet.address, 'address copied.'), signout: () => { const w = S.wallet; S.wallet = null; save(); chrome(); closeSheet(); disconnect(w.wallet); toast('signed out.'); },
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button,a'); if (e.target.id === 'veil') return closeSheet(); if (!b) return; wake(); const d = b.dataset;
  if (d.open) { sfx.tap(); if (view === 'done') demo(); show(d.open); } else if (d.do) { sfx.tap(); acts[d.do]?.(); } else if (d.stake) { S.stake = +d.stake; save(); chrome(); sfx.tap(); } else if (d.asset) { if (view === 'home' && d.asset !== feed.asset) { S.asset = d.asset; save(); match.abandon(); feed.setAsset(d.asset); demo(); sfx.tap(); } }
  else if (d.pick) { S.me = d.pick; save(); sfx.unlock(); show('crew'); } else if (d.wallet) { const w = listWallets()[+d.wallet]; b.lastChild.textContent = 'check your wallet…'; try { S.wallet = await connect(w); save(); chrome(); show('wallet'); sfx.unlock(); } catch (x) { if (b.isConnected) b.lastChild.textContent = 'try again'; toast(/reject|denied|cancel|declin/i.test(x?.message ?? '') ? 'no problem. nothing was signed.' : `that didn’t work: ${x?.message ?? 'unknown problem'}`); } }
});
$('ride').onclick = () => (broke() && !stopped() ? refill() : ride()); $('sound').onclick = acts.sound; $('coins').onclick = () => view === 'home' && show('coins'); $('connect').onclick = () => view !== 'ride' && show('wallet'); $('home').onclick = () => { if (view === 'done') demo(); };
document.addEventListener('change', (e) => { if (e.target.dataset.limit) { setLimit(e.target.dataset.limit, +e.target.value); chrome(); show('limits'); } if (e.target.id === 'nick') { S.name = e.target.value.trim().slice(0, 12) || 'you'; save(); } });
const doBail = () => { wake(); if (view === 'ride' && !done && match.bail()) { sfx.tap(); $('bail').classList.add('wait'); } }; $('bail').addEventListener('pointerdown', (e) => { e.preventDefault(); doBail(); });
for (const [id, set] of [['up', (v) => (holdUp = v)], ['down', (v) => (holdDown = v)]]) { const b = $(id), on = (e) => { e.preventDefault(); wake(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); set(1); }, off = () => { b.classList.remove('on'); set(0); }; b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
$('stage').addEventListener('pointerdown', (e) => { if (view !== 'ride' || !match.s) return; $('stage').setPointerCapture(e.pointerId); drag = { y0: e.clientY, y: e.clientY, off: match.you.off }; }); $('stage').addEventListener('pointermove', (e) => { if (drag) { drag.y = e.clientY; const want = drag.off + (drag.y0 - drag.y) / world.pxPerUnit / world.geo(match.tape.n - 1).zoom, r = match.you, lead = world.geo(match.tape.n - 1).W * 0.5; if (Math.abs(want - r.off) > lead) { drag.off = r.off + Math.sign(want - r.off) * lead; drag.y0 = e.clientY; } } }); for (const n of ['pointerup', 'pointercancel']) $('stage').addEventListener(n, () => (drag = null));
addEventListener('keydown', (e) => { if (e.target.matches?.('input,select')) return; const k = e.key.toLowerCase(); if (k === 'escape') return closeSheet(); if (!$('veil').hidden) return; if (view === 'ride') { if (['arrowup', 'w'].includes(k)) { holdUp = 1; e.preventDefault(); } if (['arrowdown', 's'].includes(k)) { holdDown = 1; e.preventDefault(); } if (k === ' ' || k === 'b') { e.preventDefault(); if (!e.repeat) doBail(); } } });
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (['arrowup', 'w'].includes(k)) holdUp = 0; if (['arrowdown', 's'].includes(k)) holdDown = 0; }); addEventListener('blur', () => { holdUp = holdDown = 0; drag = null; });
addEventListener('resize', fit); onWallets(() => show.at === 'wallet' && !$('veil').hidden && !S.wallet && show('wallet'));
