// ============================================================================
// shared/hub.js — Coop Couch: who's on the couch (1–4, device each), a live
// controller tester per pad, controls guide per game, and the game picker.
// Works with a mouse or with any controller (D-pad/stick moves, A presses).
// ============================================================================
import { GAMES } from './games.js';
import { listPads, padName, drawPadSvg, loadSetup, saveSetup } from './pads.js';

const $ = (s) => document.querySelector(s);
const DEV = { kbm: ['🖱', 'Keyboard & mouse'], pad: ['🎮', 'Controller'], phone: ['📱', 'Phone'], net: ['🌐', 'Online friend'] };
let setup = loadSetup();
let lastPressedPad = -1;
const testers = new Map();

const players = () => setup.players;
const localCount = () => players().filter((p) => p.device !== 'phone' && p.device !== 'net').length;

function freePad() {
  const used = new Set(players().filter((p) => p.device === 'pad').map((p) => p.pad));
  const found = listPads().find((p) => !used.has(p.index));
  if (found) return found.index;
  for (let i = 0; i < 4; i++) if (!used.has(i)) return i;
  return 0;
}
function setCount(n) {
  const ps = players();
  while (ps.length < n) ps.push({ device: 'pad', pad: freePad() });
  ps.length = n;
  commit();
}
function preset(k) {
  const pads = listPads().map((p) => p.index);
  const pad = (i) => pads[i] ?? i;
  setup.players = {
    kbm: [{ device: 'kbm' }],
    'kbm+phone': [{ device: 'kbm' }, { device: 'phone' }],
    'kbm+net': [{ device: 'kbm' }, { device: 'net' }],
    '2pad': [{ device: 'pad', pad: pad(0) }, { device: 'pad', pad: pad(1) }],
    'kbm+pad': [{ device: 'kbm' }, { device: 'pad', pad: pad(0) }],
    '4pad': [0, 1, 2, 3].map((i) => ({ device: 'pad', pad: pad(i) })),
  }[k];
  commit();
}
function commit() {
  // there is only one keyboard
  let kb = false;
  for (const p of players()) { if (p.device === 'kbm') { if (kb) { p.device = 'pad'; p.pad = freePad(); } kb = true; } }
  saveSetup(setup);
  // redraw, then put focus back on the same control so controller navigation doesn't jump to the top
  const a = document.activeElement, d = a?.dataset || {};
  const key = ['seat', 'dev', 'pad', 'n', 'preset'].filter((k) => d[k] !== undefined).map((k) => `[data-${k}="${d[k]}"]`).join('');
  render();
  if (key) document.querySelector(`button${key}`)?.focus({ preventScroll: true });
}

function seatHtml(p, i) {
  const devs = Object.entries(DEV).map(([d, [ic, name]]) => `<button data-seat="${i}" data-dev="${d}" aria-pressed="${p.device === d}"><i>${ic}</i>${name}</button>`).join('');
  const pads = listPads();
  const pick = p.device === 'pad'
    ? `<div class="padpick">${[0, 1, 2, 3].map((k) => `<button data-seat="${i}" data-pad="${k}" aria-pressed="${p.pad === k}" class="${pads.some((x) => x.index === k) ? '' : 'missing'}" title="Controller ${k + 1}${pads.some((x) => x.index === k) ? '' : ' (not found yet)'}">${k + 1}</button>`).join('')}</div>
       <small>${pads.some((x) => x.index === p.pad) ? `Controller ${p.pad + 1} ✓ found` : `Controller ${p.pad + 1} not found yet: press a button on it`}</small>`
    : p.device === 'phone' ? '<small>Plays on their own phone: scans the QR code the game shows.</small>'
      : p.device === 'net' ? '<small>On their own computer, anywhere. The game gives you a link and a code to send them.</small>'
      : '<small>Uses this computer\'s keyboard and mouse.</small>';
  const where = p.device === 'phone' ? 'on phone' : p.device === 'net' ? 'online' : 'on screen';
  return `<div class="cushion p${i + 1}"><div class="who"><b>P${i + 1}</b><span>${where}</span></div><div class="devs">${devs}</div>${pick}</div>`;
}

function render() {
  const n = players().length, local = localCount();
  document.querySelectorAll('#countSeg button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n)));
  $('#splitNote').textContent = local <= 1 ? 'Full screen' : local === 2 ? 'Screen splits in half' : 'Screen splits in quarters';
  $('#seats').innerHTML = players().map(seatHtml).join('') +
    Array.from({ length: 4 - n }, (_, k) => `<div class="cushion empty"><button data-n="${n + k + 1}">+ Sit down</button></div>`).join('');

  // controller TVs (rebuilt only when the set of controllers changes)
  const pads = listPads(), wrap = $('#pads'), ids = pads.map((p) => p.index).join(',');
  if (wrap.dataset.ids !== ids) {
    wrap.dataset.ids = ids;
    for (const t of testers.values()) t.stop();
    testers.clear();
    wrap.innerHTML = pads.length ? '' : '<div class="nopads"><b>No controllers yet</b>Plug one in or turn it on, then press any button. Browsers only show a controller after a button is pressed.</div>';
    for (const p of pads) {
      const tv = document.createElement('div');
      tv.className = 'tv'; tv.dataset.idx = p.index;
      tv.innerHTML = `<div class="padhead"><b>${p.index + 1}</b><span>Controller ${p.index + 1} · ${padName(p)}</span><em></em></div><div class="screen"><div class="padbox"></div></div>`;
      wrap.appendChild(tv);
      testers.set(p.index, drawPadSvg(tv.querySelector('.padbox'), () => p.index));
    }
  }
  for (const tv of wrap.querySelectorAll('.tv')) {
    const who = players().findIndex((p) => p.device === 'pad' && p.pad === Number(tv.dataset.idx));
    tv.querySelector('em').textContent = who >= 0 ? `P${who + 1}` : 'not seated';
    tv.classList.toggle('assigned', who >= 0);
    tv.className = tv.className.replace(/\bp\d\b/g, '').trim() + (who >= 0 ? ` p${who + 1}` : '');
  }

  // games
  const devs = [...new Set(players().map((p) => p.device))];
  $('#games').innerHTML = GAMES.map((g) => {
    const over = local > g.local;
    const guide = devs.map((d) => `<div class="guide"><h4>${DEV[d][0]} ${DEV[d][1]}</h4><table>${(g.controls[d] || []).map(([a, k]) => `<tr><td>${a}</td><td>${k}</td></tr>`).join('')}</table></div>`).join('');
    return `<article class="game g-${g.id}">
      <div class="art"><span>${g.art}</span></div>
      <div class="gbody"><h3>${g.title}</h3><p class="tag">${g.tag}</p>
        <p class="fits">${g.fits(local, players())}</p>
        ${over ? `<p class="warn">${g.overWarn(local)}</p>` : ''}
        <details><summary>How to play with your setup</summary><div class="guides">${guide}</div></details>
        <button class="play" data-game="${g.id}">${g.playLabel}</button></div></article>`;
  }).join('') + '<article class="game g-soon"><div><b>Your next game</b>A new box goes on this shelf.</div></article>';
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.n) setCount(Number(t.dataset.n));
  else if (t.dataset.preset) preset(t.dataset.preset);
  else if (t.dataset.dev) {
    const p = players()[Number(t.dataset.seat)];
    p.device = t.dataset.dev;
    if (p.device === 'pad' && !Number.isInteger(p.pad)) p.pad = lastPressedPad >= 0 ? lastPressedPad : freePad();
    // picking keyboard here moves it off whoever had it
    if (p.device === 'kbm') players().forEach((q, i) => { if (i !== Number(t.dataset.seat) && q.device === 'kbm') { q.device = 'pad'; q.pad = freePad(); } });
    commit();
  } else if (t.dataset.pad) {
    const seat = Number(t.dataset.seat), k = Number(t.dataset.pad);
    const other = players().findIndex((p, i) => i !== seat && p.device === 'pad' && p.pad === k);
    if (other >= 0) players()[other].pad = players()[seat].pad; // swap
    players()[seat].pad = k;
    commit();
  } else if (t.dataset.game) {
    const g = GAMES.find((x) => x.id === t.dataset.game);
    saveSetup(setup);
    location.href = `${g.url}?players=${Math.max(1, Math.min(localCount(), g.local))}${g.online && players().some((p) => p.device === 'net') ? '&online=1' : ''}`;
  }
});

// ---- a friend's code: five characters is a race room, four letters is an Outbreak room
const codeOf = () => $('#joinCode').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
$('#joinCode').addEventListener('input', () => {
  $('#joinNote').innerHTML = codeOf().length === 4 ? 'Outbreak code: Join them makes you Survivor 2. <button type="button" data-cmd="1">Be the Commander instead</button>' : codeOf().length === 5 ? 'Raceway Realm code. You will land in their room.' : 'Race codes have five characters. Outbreak codes have four letters.';
});
$('#joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const c = codeOf();
  if (c.length === 5) location.href = `/race/index.html?join=${c}`;
  else if (c.length === 4) location.href = `/zombies.html?coop=${c}`;
  else { $('#joinNote').textContent = 'That code is too short. Race codes have five characters, Outbreak codes have four.'; $('#joinCode').focus(); }
});
$('#joinNote').addEventListener('click', (e) => { if (e.target.dataset.cmd) location.href = `/?join=${codeOf()}`; });

// ---- controllers: light up the pressed one, and drive the page (D-pad/stick moves focus, A presses, B goes back up)
const prevB = {};
let navT = 0;
function focusables() {
  return [...document.querySelectorAll('button, summary')].filter((el) => el.offsetParent !== null);
}
function moveFocus(dx, dy) {
  const list = focusables();
  const cur = document.activeElement && list.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { list[0]?.focus(); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bestD = Infinity;
  for (const el of list) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const along = dx ? (x - ax) * dx : (y - ay) * dy, across = dx ? Math.abs(y - ay) : Math.abs(x - ax);
    if (along <= 4) continue;
    const d = along + across * 2.2;
    if (d < bestD) { bestD = d; best = el; }
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function watch(now) {
  requestAnimationFrame(watch);
  let dir = null, press = false;
  for (const p of listPads()) {
    const b = p.buttons.map((x) => x.pressed || x.value > 0.5), pb = prevB[p.index] || [];
    const moved = Math.abs(p.axes[0] || 0) > 0.55 || Math.abs(p.axes[1] || 0) > 0.55;
    if (b.some(Boolean) || moved) {
      lastPressedPad = p.index;
      const tv = document.querySelector(`.tv[data-idx="${p.index}"]`);
      if (tv) { tv.classList.add('active'); clearTimeout(tv._t); tv._t = setTimeout(() => tv.classList.remove('active'), 400); }
    }
    if (b[12] || (p.axes[1] || 0) < -0.55) dir = [0, -1];
    else if (b[13] || (p.axes[1] || 0) > 0.55) dir = [0, 1];
    else if (b[14] || (p.axes[0] || 0) < -0.55) dir = [-1, 0];
    else if (b[15] || (p.axes[0] || 0) > 0.55) dir = [1, 0];
    if (b[0] && !pb[0]) press = true;
    prevB[p.index] = b;
  }
  if (!document.hasFocus()) return;
  if (dir && now > navT) { moveFocus(...dir); navT = now + 180; }
  if (!dir) navT = 0;
  if (press) { const el = document.activeElement; if (el && el !== document.body) el.click(); else focusables()[0]?.focus(); }
}

addEventListener('gamepadconnected', render);
addEventListener('gamepaddisconnected', render);
setInterval(() => { if ($('#pads').dataset.ids !== listPads().map((p) => p.index).join(',')) render(); }, 1000);
render();
requestAnimationFrame(watch);
