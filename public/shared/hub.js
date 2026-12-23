// ============================================================================
// shared/hub.js — Coop Couch: who's on the couch (1–4, device each), a live
// controller tester per pad, and the game picker: boxes on the table, the chosen one on the TV.
// Works with a mouse or with any controller (D-pad/stick moves, A presses).
// ============================================================================
import { GAMES } from './games.js';
import { listPads, padName, drawPadSvg, loadSetup, saveSetup } from './pads.js';

const $ = (s) => document.querySelector(s);
// pictures of the four ways to play, drawn for this page
const ico = (d) => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
const ICON = {
  kbm: ico('<path fill-rule="evenodd" d="M2 9h18a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 20 23H2a1.5 1.5 0 0 1-1.5-1.5v-11A1.5 1.5 0 0 1 2 9Zm1.5 3v2h2v-2Zm3.6 0v2h2v-2Zm3.6 0v2h2v-2Zm3.6 0v2h2v-2Zm3.4 0v2h1.6v-2ZM3.5 15.200v2h2v-2Zm3.600 0v2h2v-2Zm3.600 0v2h2v-2Zm3.600 0v2h2v-2Zm3.400 0v2h1.600v-2ZM6 18.500v2h10v-2Z"/><path fill-rule="evenodd" d="M27.500 9c2.500 0 4 1.800 4 4.300v5.400c0 2.500-1.500 4.300-4 4.300s-4-1.800-4-4.300v-5.400c0-2.500 1.500-4.300 4-4.300Zm-.7 2.500v3.800h1.400v-3.800Z"/>'),
  pad: ico('<path fill-rule="evenodd" d="M9.500 7.500c2 0 2.500 1.300 6.500 1.300s4.500-1.300 6.500-1.300c4.500 0 6.300 4.500 7.300 10 .9 5-.2 7.500-2.600 7.500-2.700 0-4-3.200-5.700-5h-11c-1.700 1.800-3 5-5.700 5-2.400 0-3.500-2.500-2.600-7.500 1-5.500 2.800-10 7.300-10ZM8.800 11v2H6.700v2.200h2.100v2.100H11v-2.100h2.100V13H11v-2Zm13.400-.3a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Zm0 4.700a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Zm-2.400-2.300a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Zm4.800 0a1.400 1.400 0 1 0 0 2.800 1.400 1.400 0 0 0 0-2.800Z"/>'),
  phone: ico('<path fill-rule="evenodd" d="M10 1.500h12a2.500 2.500 0 0 1 2.500 2.500v24a2.500 2.500 0 0 1-2.500 2.500H10A2.500 2.500 0 0 1 7.500 28V4A2.500 2.500 0 0 1 10 1.500Zm0 4V24.500h12V5.500Zm6 20.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3Z"/>'),
  net: ico('<path fill-rule="evenodd" d="M4 4h24a1.800 1.800 0 0 1 1.800 1.800v14.400A1.800 1.800 0 0 1 28 22h-9l.8 3.500H23V28H9v-2.500h3.200L13 22H4a1.800 1.800 0 0 1-1.800-1.800V5.800A1.800 1.800 0 0 1 4 4Zm12 3.200a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm-5.500 11.600h11c0-3-2.300-4.600-5.500-4.600s-5.500 1.600-5.500 4.600Z"/>'),
};
const DEV = { kbm: 'Keyboard & mouse', pad: 'Controller', phone: 'Phone', net: 'Online friend' };
const PRESET = [['kbm', 'Just me', ['kbm']], ['kbm+phone', 'Me and a phone', ['kbm', 'phone']], ['2pad', 'Two controllers', ['pad', 'pad']], ['kbm+pad', 'Keyboard and controller', ['kbm', 'pad']], ['kbm+net', 'Me and an online friend', ['kbm', 'net']], ['4pad', 'Four controllers', ['pad', 'pad', 'pad', 'pad']]];
$('#presets').insertAdjacentHTML('beforeend', PRESET.map(([k, n, d]) => `<button data-preset="${k}">${d.map((x) => ICON[x]).join('')}${n}</button>`).join(''));
let pick = GAMES.find((g) => g.id === localStorage.getItem('hub_game')) || GAMES[0];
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
  const devs = Object.entries(DEV).map(([d, name]) => `<button data-seat="${i}" data-dev="${d}" aria-pressed="${p.device === d}">${ICON[d]}${name}</button>`).join('');
  const pads = listPads();
  const pick = p.device === 'pad'
    ? `<div class="padpick">${[0, 1, 2, 3].map((k) => `<button data-seat="${i}" data-pad="${k}" aria-pressed="${p.pad === k}" class="${pads.some((x) => x.index === k) ? '' : 'missing'}" title="Controller ${k + 1}${pads.some((x) => x.index === k) ? '' : ' (not found yet)'}">${k + 1}</button>`).join('')}</div>
       <small>${pads.some((x) => x.index === p.pad) ? `Controller ${p.pad + 1} is here` : `Controller ${p.pad + 1} not found yet: press a button on it`}</small>`
    : p.device === 'phone' ? '<small>Plays on their own phone: scans the QR code the game shows.</small>'
      : p.device === 'net' ? '<small>On their own computer, anywhere. The game gives you a link and a code to send them.</small>'
      : '<small>Uses this computer\'s keyboard and mouse.</small>';
  const where = p.device === 'phone' ? 'on phone' : p.device === 'net' ? 'online' : 'on screen';
  return `<div class="seat p${i + 1}"><div class="who"><b>P${i + 1}</b><span>${where}</span></div><div class="devs">${devs}</div>${pick}</div>`;
}

function render() {
  const n = players().length, local = localCount();
  document.querySelectorAll('#countSeg button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n)));
  $('#splitNote').textContent = local <= 1 ? 'Full screen' : local === 2 ? 'Screen splits in half' : 'Screen splits in quarters';
  $('#seats').innerHTML = players().map(seatHtml).join('') +
    Array.from({ length: 4 - n }, (_, k) => `<div class="seat empty"><button data-n="${n + k + 1}">Sit down here</button></div>`).join('');

  // controller TVs (rebuilt only when the set of controllers changes)
  const pads = listPads(), wrap = $('#pads'), ids = pads.map((p) => p.index).join(',');
  if (wrap.dataset.ids !== ids) {
    wrap.dataset.ids = ids;
    for (const t of testers.values()) t.stop();
    testers.clear();
    wrap.innerHTML = pads.length ? '' : '<div class="nopads"><div class="tv"></div><p><b>No controllers yet</b>Plug one in or turn it on, then press any button. Browsers only show a controller after a button is pressed.</p></div>';
    for (const p of pads) {
      const tv = document.createElement('div');
      tv.className = 'tv'; tv.dataset.idx = p.index;
      tv.innerHTML = `<div class="screen"><div class="padbox"></div></div><div class="cap">Controller ${p.index + 1}, ${padName(p)}<em></em></div>`;
      wrap.appendChild(tv);
      testers.set(p.index, drawPadSvg(tv.querySelector('.padbox'), () => p.index));
    }
  }
  for (const tv of wrap.querySelectorAll('.tv[data-idx]')) {
    const who = players().findIndex((p) => p.device === 'pad' && p.pad === Number(tv.dataset.idx));
    tv.querySelector('em').textContent = who >= 0 ? `P${who + 1}` : 'not seated';
    tv.classList.toggle('assigned', who >= 0);
    tv.className = tv.className.replace(/\bp\d\b/g, '').trim() + (who >= 0 ? ` p${who + 1}` : '');
  }

  games();
}

// ---- the boxes on the table, the picture on the TV and the words beside it
const over = () => localCount() > pick.local;
function games() {
  if (!$('.case')) $('#games').innerHTML = GAMES.map((g) => `<button class="case" data-game="${g.id}" style="--spine:${g.spine}" aria-label="${g.title.replace(/<[^>]+>/g, '')}"><img src="shared/art/box_${g.id}.jpg" alt=""></button>`).join('') + '<button class="tocouch" data-couch="1"><b></b><span></span></button>';
  document.querySelectorAll('.case').forEach((c) => c.classList.toggle('on', c.dataset.game === pick.id));
  const n = players().length; $('.tocouch b').textContent = n === 1 ? '1 player' : `${n} players`; $('.tocouch span').textContent = 'Change who is on the couch';
  $('#about').innerHTML = `<h3 class="t-${pick.id}">${pick.title}</h3><p class="tag">${pick.tag}</p><p class="fits">${pick.fits(localCount(), players())}</p>${over() ? `<p class="warn">${pick.overWarn(localCount())}</p>` : ''}<div class="go"><button class="play" data-play="1">${pick.playLabel}</button><button class="how" data-how="1">How to play</button></div>`;
}
let slide = 0;
function tune() { // change the channel
  slide = 0; $('#show').innerHTML = pick.shots.map((s, i) => `<img src="${s}" alt="" class="${i ? '' : 'on'}">`).join('');
  const T = $('.tube'); T.classList.remove('turn'); void T.offsetWidth; T.classList.add('turn');
}
function choose(id) { if (pick.id === id) return; pick = GAMES.find((g) => g.id === id); localStorage.setItem('hub_game', id); games(); tune(); }
setInterval(() => { const L = document.querySelectorAll('#show img'); if (L.length < 2 || document.hidden) return; L[slide].classList.remove('on'); slide = (slide + 1) % L.length; L[slide].classList.add('on'); }, 5000);
function play() {
  saveSetup(setup);
  location.href = `${pick.url}?players=${Math.max(1, Math.min(localCount(), pick.local))}${pick.online && players().some((p) => p.device === 'net') ? '&online=1' : ''}`;
}
function guide() {
  const devs = [...new Set(players().map((p) => p.device))];
  $('#guide').innerHTML = `<h3 class="t-${pick.id}">${pick.title}</h3><div class="cols">${devs.map((d) => `<div><h4>${ICON[d]}${DEV[d]}</h4><table>${(pick.controls[d] || []).map(([a, k]) => `<tr><td>${a}</td><td>${k}</td></tr>`).join('')}</table></div>`).join('')}</div><button class="shut" data-shut="1">Got it</button>`;
  $('#guide').showModal(); $('#guide').scrollTop = 0;
}
$('#games').addEventListener('pointerover', (e) => { const c = e.target.closest('.case'); if (c && e.pointerType === 'mouse') choose(c.dataset.game); });
$('#games').addEventListener('focusin', (e) => { const c = e.target.closest('.case'); if (c && c.matches(':focus-visible')) choose(c.dataset.game); });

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
  } else if (t.dataset.game) { if (pick.id === t.dataset.game) play(); else choose(t.dataset.game); // a first tap picks, the next one plays
  } else if (t.dataset.play) play();
  else if (t.dataset.how) guide();
  else if (t.dataset.shut) $('#guide').close();
  else if (t.dataset.couch) { $('#couch').scrollIntoView(); $('#countSeg button').focus({ preventScroll: true }); }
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
  const root = $('#guide').open ? $('#guide') : document;
  return [...root.querySelectorAll('button')].filter((el) => el.offsetParent !== null || root !== document);
}
// holding a controller: show where you are, and tune the TV to the box you land on
addEventListener('mousemove', () => document.body.classList.remove('padnav'));
function moveFocus(dx, dy) {
  const list = focusables();
  const cur = document.activeElement && list.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { (list.find((x) => x.matches('.case.on')) || list[0])?.focus(); return; }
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
  if (best) { best.focus({ preventScroll: true }); if (best.dataset.game) choose(best.dataset.game); best.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
}
function watch(now) {
  requestAnimationFrame(watch);
  let dir = null, press = false, back = false;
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
    if (b[1] && !pb[1]) back = true;
    prevB[p.index] = b;
  }
  if (!document.hasFocus()) return;
  if (dir || press || back) document.body.classList.add('padnav');
  if (dir && now > navT) { moveFocus(...dir); navT = now + 180; }
  if (!dir) navT = 0;
  if (back) { if ($('#guide').open) $('#guide').close(); else { $('.case.on').focus({ preventScroll: true }); scrollTo(0, 0); } }
  if (press) { const el = document.activeElement; if (el && el !== document.body) el.click(); else ($('#guide').open ? focusables()[0] : $('.case.on'))?.focus(); }
}

addEventListener('gamepadconnected', render);
addEventListener('gamepaddisconnected', render);
setInterval(() => { if ($('#pads').dataset.ids !== listPads().map((p) => p.index).join(',')) render(); }, 1000);
render();
tune();
requestAnimationFrame(watch);
