// Controllers, and two players on one screen.
// Every rider and the Hand has a "dev": 'any' (solo: keyboard, mouse and every controller), 'kb', 'kbl', 'kbr', 'mouse' or 'pad0'..'pad3'.
const PADS = [null, null, null, null], NOPAD = { b: [], p: [], x: 0, y: 0, rx: 0, ry: 0 };
const KEYSET = {
  kb: { gas: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], drift: ['Space', 'ShiftLeft', 'ShiftRight'], use: ['KeyE', 'KeyX', 'Enter'], fire: ['KeyF'], look: ['KeyR', 'KeyC'], honk: ['KeyH'], rune: ['KeyQ'] },
  kbl: { gas: ['KeyW'], brake: ['KeyS'], left: ['KeyA'], right: ['KeyD'], drift: ['Space', 'ShiftLeft'], use: ['KeyE', 'KeyX'], fire: ['KeyF'], look: ['KeyR'], honk: ['KeyQ'], rune: ['KeyQ'] },
  kbr: { gas: ['ArrowUp'], brake: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], drift: ['Period', 'ShiftRight'], use: ['Slash', 'Enter'], fire: ['Comma'], look: ['KeyL'], honk: ['KeyK'], rune: ['KeyK'] },
};
const DEVNAME = { kb: 'Whole keyboard', kbl: 'Keyboard, left half', kbr: 'Keyboard, right half', mouse: 'Mouse' }, devName = d => DEVNAME[d] || 'Controller ' + (+d[3] + 1);
const DEVKEYS = { kb: 'Arrows or WASD to ride. Space drifts, E uses your item, F fires the ballista.', kbl: 'W A S D to ride. Space drifts, E uses your item, F fires the ballista.', kbr: 'Arrow keys to ride. Full stop drifts, slash uses your item, comma fires the ballista.', mouse: 'Move and click. The wheel zooms, the screen edges pan, and number keys pick.' }, PADRIDE = '{7} or {0} to go, {1} to brake, stick to steer. {5} drifts, {2} uses your item, {3} fires the ballista.', PADHAND = 'Left stick moves the hand, right stick pans. Hold {0} and let go to throw. {4} and {5} pick, {2} improves, {3} rises in rank.';
// Button names. {hop} in any text becomes the right key or button, and changes by itself when the player picks up something else.
const BTN = { gas: ['W', 7], brake: ['S', 6], hop: ['Space', 5], use: ['E', 2], fire: ['F', 3], rune: ['Q', 4], fly: ['G', 12], ok: ['E', 0], no: ['Esc', 1], skip: ['Space', 0], map: ['Tab', 8], horn: ['H', 12], call: ['T', 13], hold: ['Space', 1], pause: ['Esc', 9], look: ['R', 11], steer: ['A D', 'ls'], choose: ['W S', 'ls'], slap: ['Click', 0] };
const BTN2 = { kbl: { fly: 'G', look: 'R' }, kbr: { gas: '↑', brake: '↓', hop: '.', use: '/', fire: ',', rune: 'K', ok: 'Enter', look: 'L', steer: '← →', choose: '↑ ↓' } };
const PADNAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down'], nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'Left stick click', 'Right stick click', 'D-pad up', 'D-pad down'] };
const padKind = n => { const g = (PADS[n === undefined ? (PADS.used || 1) - 1 : n] || {}).g, id = g ? g.id : ''; return /054c|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|joy-?con|switch/i.test(id) ? 'nin' : 'xbox'; };
const onPad = () => !!PADS.last, padBtn = (n, i) => n === 'ls' ? 'Left stick' : PADNAMES[padKind(i)][n];
const btnName = (a, dev) => { const B = BTN[a]; if (!B) return a; if (/^pad/.test(dev || '')) return padBtn(B[1], +dev[3]); if (dev && dev !== 'any') return (BTN2[dev] || {})[a] || B[0]; return onPad() ? padBtn(B[1]) : B[0]; };
const btn = (a, dev) => `<b class="btnk ${/^pad/.test(dev || '') || (!dev || dev === 'any') && onPad() ? 'pad' : ''}" data-btn="${a}"${dev && dev !== 'any' ? ` data-dev="${dev}"` : ''}>${btnName(a, dev)}</b>`;
const keyed = (html, dev) => html.replace(/\{(\w+)\}/g, (m, a) => BTN[a] ? btn(a, dev) : m), padText = s => s.replace(/\{(\d+)\}/g, (m, n) => padBtn(+n));
function devIs(pad) { // the player has just used a controller, or gone back to the keys
  const kind = pad ? padKind() : 'kb'; if (PADS.kind === kind) return; PADS.kind = kind; PADS.last = pad; document.body.classList.toggle('onpad', pad); document.querySelectorAll('[data-btn]').forEach(e => { e.textContent = btnName(e.dataset.btn, e.dataset.dev); e.classList.toggle('pad', /^pad/.test(e.dataset.dev || '') || !e.dataset.dev && pad); }); document.dispatchEvent(new Event('device'));
}
addEventListener('keydown', () => devIs(false), true); addEventListener('pointerdown', () => devIs(false), true);
const fireKey = d => /^pad/.test(d) ? 'Y' : d === 'kbr' ? 'comma' : d === 'any' && PADS.used ? 'Y' : 'F';

function pollPads() {
  let L = []; try { L = navigator.getGamepads ? navigator.getGamepads() : []; } catch { }
  for (let i = 0; i < 4; i++) { const g = L[i]; if (!g || !g.connected) { PADS[i] = null; continue; } const o = PADS[i] || (PADS[i] = { b: [], p: [], rep: 0 }), dz = v => { v = v || 0; const a = Math.abs(v); return a < .18 ? 0 : Math.sign(v) * Math.min(1, (a - .18) / .74); }; o.g = g; o.x = dz(g.axes[0]); o.y = dz(g.axes[1]); o.rx = dz(g.axes[2]); o.ry = dz(g.axes[3]); g.buttons.forEach((q, n) => { const on = q.pressed || q.value > .35; if (on && !o.b[n]) { o.p[n] = true; PADS.used = i + 1; Sound.unlock(); devIs(true); } o.b[n] = on; }); if (Math.abs(o.x) > .5 || Math.abs(o.y) > .5) { PADS.used = i + 1; devIs(true); } }
}
const padUsed = () => PADS.used || 0, setPadUsed = v => { PADS.used = v; }, padAt = i => PADS[i];
const clearPads = () => { for (let i = 0; i < 4; i++) if (PADS[i]) PADS[i].p = []; }, padAny = n => [0, 1, 2, 3].some(i => PADS[i] && PADS[i].p[n]);
const padOf = dev => dev === 'any' ? PADS[(PADS.used || 1) - 1] || [0, 1, 2, 3].map(i => PADS[i]).find(Boolean) || NOPAD : /^pad/.test(dev) ? PADS[+dev[3]] || NOPAD : NOPAD;
function input(dev) { // one rider's controls, whatever they are holding
  const K = KEYSET[dev === 'any' ? 'kb' : dev], G = padOf(dev), on = k => !!K && K[k].some(c => keys[c]), hit = k => !!K && K[k].some(c => pressed[c]), x = G.b[15] ? 1 : G.b[14] ? -1 : G.x;
  return { gas: on('gas') || !!(G.b[0] || G.b[7]), brake: on('brake') || !!(G.b[1] || G.b[6]), steer: clamp((on('right') ? 1 : 0) - (on('left') ? 1 : 0) + x, -1, 1), drift: on('drift') || !!G.b[5], hop: hit('drift') || !!G.p[5], use: hit('use') || !!(G.p[2] || G.p[4]), back: on('brake') || !!(G.b[1] || G.b[6]) || G.y > .6, fire: hit('fire') || !!G.p[3], look: on('look') || !!(G.b[11] || G.b[10]), honk: hit('honk') || !!G.p[12], rune: hit('rune') || !!G.p[4], lb: !!G.p[4] && !G.p[2] && !hit('use') };
}
function rumble(dev, s) { const G = padOf(dev), v = G.g && G.g.vibrationActuator; if (v && v.playEffect && (dev !== 'any' || PADS.used)) try { v.playEffect('dual-rumble', { duration: 180, strongMagnitude: s, weakMagnitude: s * .6 }).catch(() => { }); } catch { } }
function handInput(h, dt) { // the Hand's controls
  const full = !h.split, M = h.dev === 'any' || h.dev === 'mouse', G = padOf(h.dev), on = (...c) => full && c.some(x => keys[x]), hit = c => full && !!pressed[c], C = h.dev === 'any' ? mouse : h.ptr || (h.ptr = { x: 0, y: 0 });
  if (G !== NOPAD) { const f = v => v * (.5 + Math.abs(v)) * dt * 1.1; if (G.x || G.y) { C.x = clamp(C.x + f(G.x), -1, 1); C.y = clamp(C.y - f(G.y), -1, 1); } } let x = C.x, y = C.y; if (h.dev === 'mouse') { x = clamp(h.side ? mouse.x * 2 - 1 : mouse.x * 2 + 1, -1, 1); y = mouse.y; }
  const edge = (h.split && (h.dev !== 'mouse' || mouse.moved)) || (G !== NOPAD && PADS.used), ed = v => edge && Math.abs(v) > .93 ? Math.sign(v) : 0, away = h.dev === 'mouse' && (h.side ? mouse.x < -.02 : mouse.x > .02);
  return { x, y, px: (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0) + G.rx + (away ? 0 : ed(x)), pz: (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - G.ry + (away ? 0 : ed(y)), dn: (M && mouse.down) || on('Space') || !!(G.b[0] || G.b[7]), click: (M && mouse.click) || hit('Space') || !!(G.p[0] || G.p[7]), prev: hit('KeyQ') || !!G.p[4], next: hit('KeyE') || !!G.p[5], follow: !!pressed.Tab || !!G.p[12], stop: hit('KeyF') || !!(G.p[13] || (G.p[1] && !race.sg)), tier: !!pressed.KeyT || !!G.p[3], up: !!pressed.KeyU || !!G.p[2], sell: hit('KeyX') || !!G.p[1], send: hit('Enter') || !!G.p[3], zoom: (G.b[15] ? -1 : 0) + (G.b[14] ? 1 : 0) };
}
let padT = 0, padDir = '', padStep = null;
function padType(dt) { // the on-screen keyboard (shared/padkeys.js) has the controller
  if (!padStep) padStep = padStepper(); const b = []; let x = 0, y = 0; for (let i = 0; i < 4; i++) { const q = PADS[i]; if (!q) continue; q.b.forEach((v, n) => { if (v) b[n] = true; }); if (Math.abs(q.x) > Math.abs(x)) x = q.x; if (Math.abs(q.y) > Math.abs(y)) y = q.y; }
  PadKeys.pad(padStep(b, x, y, dt), padAny); clearPads();
}
function padMenu(dt) { // controllers drive every menu too
  if (!scr) { if (Roam.on && Roam.joinPad()) return; if (padAny(9)) { clearPads(); pause(); } return; } if (!document.hasFocus()) return clearPads(); if (PadKeys.isOpen) return padType(dt); for (let i = 0; i < 4; i++) if (PADS[i] && PADS[i].ry) PadFocus.scroll($(scr), PADS[i].ry, dt); let d = [0, 0]; for (let i = 0; i < 4; i++) { const G = PADS[i]; if (!G) continue; if (G.b[14] || G.x < -.6) d = [-1, 0]; else if (G.b[15] || G.x > .6) d = [1, 0]; else if (G.b[12] || G.y < -.6) d = [0, -1]; else if (G.b[13] || G.y > .6) d = [0, 1]; }
  const key = d.join(); if (key === '0,0') padDir = ''; else { padT -= dt; if (key !== padDir || padT <= 0) { padT = key !== padDir ? .38 : .13; padDir = key; const a = document.activeElement; if (a && a.type === 'range' && d[0]) { a.value = +a.value + d[0] * +a.step; a.dispatchEvent(new Event('input')); } else nav(...d); } }
  if (padAny(0)) { clearPads(); const a = document.activeElement; if (a && a.type === 'text') PadKeys.open(a); else if (a && a !== document.body && a.click) a.click(); else nav(0, 1); } else if (padAny(1)) { clearPads(); back(); } else if (padAny(9) && scr === 'pause') { clearPads(); resume(); } clearPads();
}
addEventListener('gamepadconnected', e => { if (scr === 'duo') Duo.draw(1); if (!race || race.mode === 'attract') note('Controller ' + (e.gamepad.index + 1) + ' is ready'); });
addEventListener('gamepaddisconnected', () => { if (!scr && race && race.mode !== 'attract' && !Net.on) pause(); if (scr === 'duo') Duo.draw(1); });
// Seats chosen in the arcade hub (localStorage 'arcade_setup'): keyboard+mouse → 'kb', controller N → 'padN'.
function hubDevs() {
  let s; try { s = JSON.parse(localStorage.getItem('arcade_setup') || 'null'); } catch { return null; }
  if (HUBN < 2 || !s || !Array.isArray(s.players)) return null;
  const local = s.players.filter(p => p.device !== 'phone'); if (local.length < 2) return null;
  // Browsers hide a controller from a new page until a button is pressed, so trust the hub's number rather than PADS.
  const d = local.slice(0, 2).map(p => p.device === 'pad' && Number.isInteger(p.pad) ? 'pad' + p.pad : 'kb');
  if (d[0] === 'kb' && d[1] === 'kb') return ['kbl', 'kbr'];
  return d;
}
function note(t) { const d = document.createElement('div'); d.id = 'note'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }

// ---------- choosing who plays what
const Duo = {
  on: false, kind: 'race', game: 'race', cup: false, god: 1, pick: 0, dev: ['kb', 'pad0'],
  pads: () => [0, 1, 2, 3].filter(i => PADS[i]).map(i => 'pad' + i), seats() { return this.kind === 'race' ? [0, 1] : [1 - this.god]; },
  auto() { const P = this.pads(); const hub = hubDevs(); if (hub) { this.dev = this.kind === 'race' ? hub : hub.map((d, s) => s === this.god && /^kb/.test(d) ? 'mouse' : d === 'kbl' || d === 'kbr' ? 'kb' : d); return; } if (this.kind === 'race') this.dev = P.length > 1 ? [P[0], P[1]] : P.length ? ['kb', P[0]] : ['kbl', 'kbr']; else { const r = 1 - this.god; this.dev[this.god] = P.length > 1 ? P[this.god] : 'mouse'; this.dev[r] = P.length > 1 ? P[r] : P[0] || 'kb'; } },
  fix(s) { const a = this.dev[s], o = 1 - s, b = this.dev[o], hand = this.kind !== 'race' && o === this.god, half = { kb: 'kb', kbl: 'kbr', kbr: 'kbl' }; if (a === b || (/^kb/.test(a) && /^kb/.test(b) && half[a] !== b)) { if (a === 'kb') { const p = this.pads().find(q => q !== a); if (p) this.dev[o] = p; else { this.dev[s] = s ? 'kbr' : 'kbl'; this.dev[o] = s ? 'kbl' : 'kbr'; } } else this.dev[o] = /^kb/.test(a) ? half[a] : hand ? 'mouse' : 'kb'; } },
  open(kind = this.kind, game = this.game) { Object.assign(this, { on: true, kind, game, cup: game === 'cup', pick: 0, hub: false }); this.auto(); if (kind === 'race' && hubDevs()) { this.hub = true; return this.go(); } this.draw(); show('duo', $('dgo')); },
  draw(auto) {
    if (auto) this.auto(); const P = this.pads(), seat = s => { const hand = this.kind !== 'race' && s === this.god, L = hand ? ['mouse', ...P] : ['kb', 'kbl', 'kbr', ...P], d = this.dev[s]; return h`<div class="sheet"><h3>Player ${s + 1}, ${s ? 'right' : 'left'} side</h3><p><b>${hand ? 'The Hand of God' : 'Rider'}.</b> ${/^pad/.test(d) ? hand ? padText(PADHAND) : padText(PADRIDE) : DEVKEYS[d]}</p><div class="seg">${L.map(q => `<button data-s="${s}" data-d="${q}" aria-pressed="${q === d}">${devName(q)}</button>`).join('')}</div></div>`; };
    $('dtit').textContent = 'Who is holding what?'; $('duob').innerHTML = h`${seat(0)}${seat(1)}<div class="sheet">${this.kind === 'race' ? '<h3>Ready when you are</h3><p>Player 1 has the left half of the screen and player 2 the right. Change who holds what if it looks wrong.</p>' : h`<h3>Who is the Hand?</h3><p>${this.kind === 'hand' ? 'One rides. The other is the hand in the sky, and throws things.' : 'One builds traps and towers. The other tries to get through them.'}</p><div class="seg"><button id="dg0" aria-pressed="${this.god === 0}">Player 1</button><button id="dg1" aria-pressed="${this.god === 1}">Player 2</button></div>`}<p><i>${P.length ? `${P.length} ${P.length === 1 ? 'controller' : 'controllers'} found.` : 'No controller found yet. Plug one in and press any button on it.'}</i></p></div>`;
    const re = f => e => { Sound.fx('ok'); const b = e.currentTarget, sel = b.id ? '#' + b.id : `[data-s="${b.dataset.s}"][data-d="${b.dataset.d}"]`; f(b.dataset); this.draw(); const n = $('duob').querySelector(sel); n && n.focus(); };
    $('duob').querySelectorAll('[data-d]').forEach(b => b.onclick = re(d => { this.dev[+d.s] = d.d; this.fix(+d.s); })); for (const i of [0, 1]) { if ($('dg' + i)) $('dg' + i).onclick = re(() => { this.god = i; this.auto(); }); }
  },
  go() { mode = this.kind === 'siege' ? 'siege' : this.game; this.pick = this.seats()[0]; rider(); show('rider', $('face' + save['racer' + sx()])); },
  next() { if (this.pick === 0 && this.kind === 'race') { this.pick = 1; rider(); show('rider', $('face' + save.racer2)); return true; } return false; },
  back() { if (this.pick === 1 && this.kind === 'race') { this.pick = 0; rider(); show('rider', $('face' + save.racer)); } else if (this.hub) { this.on = false; home(); } else { this.draw(); show('duo', $('dgo')); } },
  grid(L) { const me = this.seats().map(s => ({ racer: save['racer' + (s ? '2' : '')], kart: save['kart' + (s ? '2' : '')], look: Purse.look(s), human: true, seat: s, name: 'Player ' + (s + 1) })); return [...L.filter(e => !me.some(m => m.racer === e.racer)).slice(0, 8 - me.length), ...me]; },
};
const sx = () => Duo.on && Duo.pick ? '2' : '';

// ---------- drawing two views
function splitStart(R, o) {
  const mk = v => ({ cam: new THREE.PerspectiveCamera(66, 1, .3, 3000), yaw: v.k ? v.k.h : 0, side2: 0, fov: 66, ...v }); R.split = true; R.views = [0, 1].map(s => s === o.duo.god ? mk({ god: true, side: s }) : mk({ k: R.karts.find(k => k.me && k.side === s), side: s }));
  for (const v of R.views) if (v.god) { Object.assign(R.hand, { split: true, side: v.side, dev: o.duo.dev[v.side], cam: v.cam }); const c = R.hand.c; v.cam.position.set(c.x, c.y + 88, c.z - 54); }
}
function chaseCam(cam, S, F, dt, look) { // sits behind a cart and follows it. Returns the angle of view wanted
  const pace = F.pace || 1; dt *= pace;
  const cp = cam.position; if (F.fall <= 0) S.yaw += angd(S.yaw, F.h - F.drift * .16) * (1 - Math.exp(-(F.drift ? 5 : 7.5) * dt)); const y = S.yaw + (look ? Math.PI : 0), D = 8.8 + (F.boost > 0 ? 1 : 0) + (S.far = lerp(S.far || 0, F.shot && !(F.shot.load > 0) ? 4 : 0, Math.min(1, 3 * dt))), sc = lerp(1, F.scale, .6), cy = F.y + 4.7 * sc; S.side2 = lerp(S.side2 || 0, F.drift * 1.1, 1 - Math.exp(-4 * dt));
  const M = F.rig.matrix; if (F.fall <= 0) { F.cy = lerp(F.cy === undefined ? cy : F.cy, cy, 1 - Math.exp(-12 * dt)); cp.set(F.x - Math.sin(y) * D * sc + Math.cos(y) * S.side2, F.cy, F.z - Math.cos(y) * D * sc - Math.sin(y) * S.side2).applyMatrix4(M); } cam.up.set(0, 1, 0).transformDirection(M); cam.lookAt(new V3(F.x + Math.sin(y) * 5, (F.cy || cy) - 2.7 * sc, F.z + Math.cos(y) * 5).applyMatrix4(M)); return 62 + clamp(F.v / 60, 0, 1) * 8 + (F.boost > 0 || F.ram > 0 ? 11 : 0) + (F.shot ? 12 : 0) + (pace - 1) * 8;
}
function frameSplit(dt) {
  const R = race, w = innerWidth, H = innerHeight, hand = R.hand, st = sun.target.position; if (shake > 0) shake -= dt * 1.8; renderer.setScissorTest(true); sun.castShadow = OPT.shadows;
  R.views.forEach((v, n) => {
    const cam = v.cam, cp = cam.position, x = v.side * w / 2; let fov = 58; cam.up.set(0, 1, 0);
    if (v.god) { hand.view(cam, dt); st.copy(hand.c); shadowBox(120); }
    else { let F = v.k; if (F.out && F.gone > 1) { if (!v.t || clock > v.t || v.f.out || v.f.done) { v.f = R.ranks.find(k => !k.out && !k.done) || R.ranks[0]; v.t = clock + 8; v.yaw = v.f.h; } F = v.f; } if (R.state === 'end' || (F.done && !R.sg) || (R.sg && F.done)) { const a = F.h + 2.6 + clock * .3; cp.lerp(new V3(F.wp.x + Math.sin(a) * 8.5, F.wp.y + 3.2, F.wp.z + Math.cos(a) * 8.5), Math.min(1, 4 * dt)); cam.lookAt(F.wp.x, F.wp.y + 1.5, F.wp.z); v.yaw = F.h; } else fov = chaseCam(cam, v, F, dt, F === v.k && input(F.dev).look) + 4; st.copy(F.wp); shadowBox(70); }
    if (shake > 0) { const q = shake * (v.god ? .2 : .5); cp.x += (Math.random() - .5) * q; cp.y += (Math.random() - .5) * q; cp.z += (Math.random() - .5) * q; }
    v.fov = lerp(v.fov, fov, Math.min(1, 5 * dt)); cam.fov = v.fov; cam.aspect = w / 2 / H; cam.updateProjectionMatrix(); sun.position.copy(st).add(new V3(70, 130, 60)); applyAir(v.god ? .25 : 1, cam);
    let gz = 0; if (hand && hand.local) { for (const c of [...hand.g.children, ...hand.inner.children]) if (c.cloud) c.visible = !v.god; hand.ret.visible = !!v.god; if (!v.god) { gz = hand.anim > 0 ? 0 : 20; hand.g.position.z += gz; } const G = R.sg && R.sg.ghost; if (G) G.visible = v.god && !!R.sg.gv; }
    R.W.update(n ? 0 : dt, clock, cp); renderer.setViewport(x, 0, w / 2, H); renderer.setScissor(x, 0, w / 2, H); renderer.render(scene, cam); if (gz) hand.g.position.z -= gz;
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, w, H); camera.position.copy(R.views[0].cam.position); Sound.engine(R.human && !R.human.out ? R.human : null);
}
function duoTitle(res) { const L = res.filter(r => r.human); if (L.length < 2) return ''; return L[0].place === 1 ? `${L[0].name} takes it` : `${L[0].name} beats ${L[1].name}`; }
