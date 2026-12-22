// ============================================================================
// commander.js — top-down tactical Commander (phone or desktop).
// Renders a live blueprint of the compound from Host state (fog-of-war masked by
// the server) and sends spawn / trap / detonate / upgrade / ability / possession
// commands (all validated by the server).
// ============================================================================
import {
  CONFIG, ZONES, ZONE_IDS, WALLS, LANES, DOORS, COVER, PERKS, PAP, ARMOR_STATION, BOX_SPOTS, EXTRACTION,
  UNITS, UNIT_IDS, SPAWNABLE_UNITS, TRAPS, TRAP_IDS, UPGRADES, UPGRADE_IDS, ABILITIES, PLANKS, BOUNDS, CATWALKS, TRAIN,
  POWERUPS, POWERUP_IDS, CRACKED_WALL, POWER_SWITCH, MODES, isPlaceable,
} from './mapData.js';
import { GameAudio } from './audio.js';
import { drawLineChart } from './chart.js';

const $ = (s) => document.querySelector(s);
const root = $('#cmd-root');
root.hidden = false;
document.body.classList.add('cmd');
const audio = new GameAudio();

const params = new URLSearchParams(location.search);
const C = {
  ws: null, code: (params.get('join') || '').toUpperCase(), joined: false, mode: 'versus', started: false, over: false, paused: false,
  econ: { e: 0, inc: 0, laneCd: {}, unitCd: {}, trapCd: {}, abilCd: {}, up: {}, cap: 0, pop: 0, traps: 0, maxTraps: 6, round: 1, possess: null, boss: 0 },
  econAt: 0, snap: null, tool: null, hover: null,
  zs: new Map(), surv: null, mate: null, pings: [], lastUnlocked: ['courtyard'], lastEx: 0, lastBoss: 0,
  rec: [], recT: 0, replay: null, joy: { x: 0, z: 0, atk: false, sendT: 0 },
};

// ============================================================================
// DOM
// ============================================================================
const el = {
  join: $('#c-join'), joinCode: $('#c-code'), joinBtn: $('#c-joinBtn'), joinErr: $('#c-err'),
  top: $('#c-top'), canvas: $('#c-map'), bar: $('#c-bar'), toast: $('#c-toast'), overlay: $('#c-overlay'),
  drawer: $('#c-drawer'), drawerBtn: $('#c-drawer-btn'), side: $('#c-side'), hint: $('#c-hint'),
};
const ctx = el.canvas.getContext('2d');

el.joinCode.value = C.code;
el.joinBtn.addEventListener('click', () => { C.code = el.joinCode.value.trim().toUpperCase(); audio.init(); connect(); });
el.joinCode.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.joinBtn.click(); });

function toast(msg, color = '#e8e0c8', ms = 2600) {
  const d = document.createElement('div');
  d.className = 'ctoast'; d.style.borderColor = color; d.innerHTML = msg;
  el.toast.prepend(d);
  setTimeout(() => d.classList.add('out'), ms);
  setTimeout(() => d.remove(), ms + 400);
  while (el.toast.children.length > 4) el.toast.lastChild.remove();
}

// ---- action bar: units (1-8) + traps (Z X C V B)
const TRAP_KEYS = ['z', 'x', 'c', 'v', 'b'];
const TOOLS = [
  ...SPAWNABLE_UNITS.map((id, i) => ({ kind: 'unit', id, def: UNITS[id], key: String(i + 1) })),
  ...TRAP_IDS.map((id, i) => ({ kind: 'trap', id, def: TRAPS[id], key: TRAP_KEYS[i] || '' })),
];
el.bar.innerHTML = TOOLS.map((t, i) => `
  <button class="tool ${t.kind}" data-i="${i}" style="--c:${t.def.color}" title="${t.def.name}: ${t.def.desc}">
    <span class="key">${t.key.toUpperCase()}</span>
    <span class="ico">${t.def.icon}</span>
    <span class="nm">${t.def.name}</span>
    <span class="cost">⚡${t.def.cost}</span>
    <span class="cd"></span>
  </button>`).join('');
const toolBtns = [...el.bar.querySelectorAll('.tool')];
toolBtns.forEach((b) => b.addEventListener('click', () => { audio.init(); selectTool(TOOLS[Number(b.dataset.i)]); }));

// ---- abilities rail (instant ones fire on tap; targeted ones arm a map tool)
const ABIL_KEYS = { surge: 'q', blackout: 'w', relock: 'e', phantom: 'r', taunt: 't', jinx: 'y', gouge: 'g', possess: 'p', steer: 'o' };
const ABIL_IDS = Object.keys(ABILITIES);
el.side.innerHTML = ABIL_IDS.map((id) => {
  const a = ABILITIES[id];
  return `<button class="abil" data-ab="${id}" style="--c:${a.color}" title="${a.name}: ${a.desc}">
    <span class="ico">${a.icon}</span><span class="nm">${a.name}</span><small></small><span class="key">${(ABIL_KEYS[id] || '').toUpperCase()}</span></button>`;
}).join('') + '<button id="c-drawer-btn2" class="abil upg-btn">⚗<span class="nm">Upgrades</span><span class="key">U</span></button>';
const abilBtns = [...el.side.querySelectorAll('[data-ab]')];
abilBtns.forEach((b) => b.addEventListener('click', () => { audio.init(); useAbility(b.dataset.ab); }));
$('#c-drawer-btn2').addEventListener('click', () => { audio.init(); toggleDrawer(); });
if (el.drawerBtn) el.drawerBtn.hidden = true;

function abilCd(id, since) { const v = C.econ.abilCd?.[id]; return v ? Math.max(0, v - since) : 0; }
function useAbility(id) {
  const a = ABILITIES[id];
  if (!a) return;
  if (id === 'steer' && !bossMine()) { toast('You have no Overlord right now — one rises every 5 rounds', '#aaa'); return; }
  if (!a.target) { send({ t: 'cmd', a: 'ability', id }); return; }
  selectTool({ kind: 'ability', id, def: a });
}
function bossMine() { return C.snap && C.snap.bh && C.snap.bh[2] === 1; }

function selectTool(t) {
  C.tool = C.tool && t && C.tool.id === t.id ? null : t;
  toolBtns.forEach((b) => b.classList.toggle('sel', !!(C.tool && TOOLS[Number(b.dataset.i)].id === C.tool.id)));
  abilBtns.forEach((b) => b.classList.toggle('sel', !!(C.tool && C.tool.kind === 'ability' && b.dataset.ab === C.tool.id)));
  audio.play('ui', { f: C.tool ? 1100 : 600 });
  updateHint();
}
function updateHint() {
  let h;
  const t = C.tool;
  if (C.econ.possess) h = '<b style="color:#ff5a4a">POSSESSING</b> — drag the joystick to move, hold ⚔ to attack';
  else if (!t) h = 'Pick a unit, trap or ability · tap an armed <b style="color:#ff8c2a">Explosive Rig</b> to detonate';
  else if (t.kind === 'unit') h = `<b style="color:${t.def.color}">${t.def.name}</b> — tap a glowing spawn lane outside an unlocked zone. ${t.def.desc}`;
  else if (t.kind === 'trap') h = `<b style="color:${t.def.color}">${t.def.name}</b> — tap inside an unlocked area, ≥${CONFIG.trapMinDist}m from survivors. ${t.def.desc}`;
  else if (t.def.target === 'door') h = `<b style="color:${t.def.color}">${t.def.name}</b> — tap a door the survivors have opened.`;
  else if (t.def.target === 'zombie') h = `<b style="color:${t.def.color}">${t.def.name}</b> — tap one of YOUR zombies (white ring).`;
  else h = `<b style="color:${t.def.color}">${t.def.name}</b> — tap a spot on the map. ${t.def.desc}`;
  el.hint.innerHTML = h;
}
updateHint();

// ---- upgrade drawer
function renderDrawer() {
  const groups = {};
  for (const id of UPGRADE_IDS) (groups[UPGRADES[id].group] ||= []).push(id);
  const sg = ABILITIES.surge;
  const sc = abilCd('surge', (performance.now() - C.econAt) / 1000);
  el.drawer.innerHTML = '<div class="dhead"><b>DARK AETHER UPGRADES</b><button id="c-close">✕</button></div>' +
    Object.entries(groups).map(([g, ids]) => `<h3>${g}</h3>` + ids.map((id) => {
      const u = UPGRADES[id]; const tier = C.econ.up[id] || 0; const max = u.costs.length;
      const cost = tier < max ? u.costs[tier] : null;
      return `<div class="upg">
        <div class="ut"><b>${u.name}</b><small>${u.desc}</small>
          <div class="pips">${u.costs.map((_, i) => `<i class="${i < tier ? 'on' : ''}"></i>`).join('')}</div></div>
        <button data-up="${id}" ${cost === null || C.econ.e < cost ? 'disabled' : ''}>${cost === null ? 'MAX' : `⚡${cost}`}</button>
      </div>`;
    }).join('')).join('') +
    `<h3>Ultimate</h3><div class="upg"><div class="ut"><b style="color:#c56bff">${sg.name}</b><small>${sg.desc} Lasts ${sg.dur}s. Cooldown ${sg.cd}s.</small></div>
      <button data-surge="1" ${sc > 0 || C.econ.e < sg.cost ? 'disabled' : ''}>${sc > 0 ? `${Math.ceil(sc)}s` : `⚡${sg.cost}`}</button></div>`;
  $('#c-close').addEventListener('click', () => toggleDrawer(false));
  el.drawer.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => send({ t: 'cmd', a: 'upgrade', key: b.dataset.up })));
  el.drawer.querySelectorAll('[data-surge]').forEach((b) => b.addEventListener('click', () => send({ t: 'cmd', a: 'ability', id: 'surge' })));
}
function toggleDrawer(v) {
  const open = v ?? !el.drawer.classList.contains('open');
  el.drawer.classList.toggle('open', open);
  if (open) renderDrawer();
  audio.play('ui', { f: 800 });
}

addEventListener('keydown', (e) => {
  if (document.activeElement === el.joinCode) return;
  const k = e.key.toLowerCase();
  const t = TOOLS.find((x) => x.key === k);
  if (t) { audio.init(); selectTool(t); return; }
  const ab = Object.entries(ABIL_KEYS).find(([, v]) => v === k);
  if (ab) { e.preventDefault(); audio.init(); useAbility(ab[0]); return; }
  if (e.key === 'Escape') { selectTool(null); C.tool = null; toggleDrawer(false); }
  if (k === 'u') toggleDrawer();
  if (k === 'f') fitView();
});

// ============================================================================
// Possession joystick
// ============================================================================
const joy = document.createElement('div');
joy.id = 'c-joy'; joy.hidden = true;
joy.innerHTML = '<div class="base"><div class="knob"></div></div><button class="atk">⚔</button><div class="lbl">POSSESSED <b></b></div>';
root.appendChild(joy);
const joyBase = joy.querySelector('.base'), joyKnob = joy.querySelector('.knob'), joyAtk = joy.querySelector('.atk');
let joyPtr = null;
joyBase.addEventListener('pointerdown', (e) => { joyPtr = e.pointerId; joyBase.setPointerCapture(e.pointerId); moveJoy(e); });
joyBase.addEventListener('pointermove', (e) => { if (e.pointerId === joyPtr) moveJoy(e); });
const endJoy = (e) => { if (e.pointerId !== joyPtr) return; joyPtr = null; C.joy.x = C.joy.z = 0; joyKnob.style.transform = ''; };
joyBase.addEventListener('pointerup', endJoy); joyBase.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = joyBase.getBoundingClientRect();
  const R = r.width / 2;
  let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
  const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  C.joy.x = dx / R; C.joy.z = dy / R; // screen x → world x, screen y → world z
}
joyAtk.addEventListener('pointerdown', () => { C.joy.atk = true; });
joyAtk.addEventListener('pointerup', () => { C.joy.atk = false; });
joyAtk.addEventListener('pointerleave', () => { C.joy.atk = false; });
const keyJoy = {};
addEventListener('keydown', (e) => { if (C.econ.possess && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) { keyJoy[e.code] = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { keyJoy[e.code] = false; });
function updatePossess(dt) {
  const p = C.econ.possess;
  joy.hidden = !p;
  if (!p) return;
  const left = Math.max(0, p.left - (performance.now() - C.econAt) / 1000);
  joy.querySelector('.lbl b').textContent = `${left.toFixed(1)}s`;
  let x = C.joy.x, z = C.joy.z;
  if (keyJoy.ArrowLeft) x -= 1; if (keyJoy.ArrowRight) x += 1; if (keyJoy.ArrowUp) z -= 1; if (keyJoy.ArrowDown) z += 1;
  C.joy.sendT -= dt;
  if (C.joy.sendT <= 0) {
    C.joy.sendT = 0.1;
    send({ t: 'cmd', a: 'pmove', id: p.id, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, atk: C.joy.atk || !!keyJoy.Space });
  }
}

// ============================================================================
// Networking
// ============================================================================
function send(o) { if (C.ws && C.ws.readyState === 1) C.ws.send(JSON.stringify(o)); }
function connect() {
  if (!C.code) { showJoin(''); return; }
  if (C.ws) { try { C.ws.close(); } catch { /* */ } }
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}`);
  C.ws = ws;
  ws.onopen = () => send({ t: 'join', code: C.code, role: 'cmd' });
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
  ws.onclose = () => {
    if (C.ws !== ws) return;
    C.joined = false;
    setOverlay('Connection lost', 'Reconnecting to the server…');
    setTimeout(connect, 2000);
  };
}
function onMsg(m) {
  switch (m.t) {
    case 'error': showJoin(m.msg); break;
    case 'joined':
      C.joined = true; C.mode = m.mode; C.started = m.started; C.over = false;
      el.join.hidden = true;
      history.replaceState(null, '', `/zombies.html?join=${C.code}`);
      refreshOverlay();
      toast(`Linked to room <b>${C.code}</b>`, '#7cf');
      break;
    case 'start':
      C.mode = m.mode; C.started = true; C.over = false; C.snap = null; C.zs.clear(); C.surv = null; C.mate = null;
      C.lastUnlocked = ['courtyard']; C.rec = []; C.replay = null; C.lastBoss = 0;
      refreshOverlay();
      if (m.mode === 'versus') { toast(`Match started${m.coop ? ' — TWO survivors (co-op)' : ''} — command the horde!`, '#ff5a4a', 3500); audio.play('roundStart'); }
      break;
    case 'econ': {
      const hadPossess = !!C.econ.possess;
      C.econ = { ...C.econ, ...m }; C.econAt = performance.now();
      if (hadPossess !== !!m.possess) updateHint();
      if (C.paused !== m.paused) { C.paused = m.paused; refreshOverlay(); }
      if (el.drawer.classList.contains('open')) renderDrawer();
      break;
    }
    case 'state': onState(m); break;
    case 'reject': toast(`✖ ${m.msg}`, '#ff5a4a'); audio.play('deny'); break;
    case 'ok':
      if (m.a === 'spawn') { audio.play('spawnCmd'); const l = LANES.find((x) => x.id === m.lane); if (l) ping(l.spawn.x, l.spawn.z, UNITS[m.unit].color); }
      else if (m.a === 'trap') { audio.play('ui', { f: 1400 }); ping(m.x, m.z, TRAPS[m.kind].color); }
      else if (m.a === 'detonate') audio.play('explosion', { vol: 0.5 });
      else if (m.a === 'upgrade') { audio.play('buy'); toast(`${UPGRADES[m.key].name} → Tier ${m.tier}`, '#c56bff'); }
      else if (m.a === 'ability') {
        const a = ABILITIES[m.id];
        if (m.id === 'surge') { audio.play('surge'); toast('DARK AETHER SURGE unleashed!', '#c56bff', 3500); }
        else if (m.id !== 'steer') { audio.play('ui', { f: 1300 }); toast(`${a.icon} ${a.name}`, a.color); }
        if (Number.isFinite(m.x)) ping(m.x, m.z, a.color);
        if (m.id !== 'steer' && C.tool && C.tool.id === m.id) selectTool(null);
      }
      break;
    case 'ev':
      if (m.msg) toast(m.msg, m.k === 'extract' ? '#ff5a4a' : m.k === 'boss' ? '#ff3cf0' : '#ffd27a', 3200);
      if (m.k === 'extract') audio.play('alarm');
      if (m.k === 'boss') { audio.play('roar'); selectTool({ kind: 'ability', id: 'steer', def: ABILITIES.steer }); }
      break;
    case 'pause': C.paused = m.v; refreshOverlay(); break;
    case 'gameover': showGameover(m); break;
    case 'lobby': C.over = false; C.started = false; refreshOverlay(); break;
    case 'hostLeft': C.started = false; setOverlay('Host disconnected', 'The host closed the game. Scan the new QR code to rejoin.'); break;
    default: break;
  }
}
function showJoin(err) {
  el.join.hidden = false;
  el.joinErr.textContent = err || '';
}
function setOverlay(title, body, color = '#e8e0c8') {
  el.overlay.hidden = false;
  el.overlay.innerHTML = `<div class="ov"><h2 style="color:${color}">${title}</h2><div class="ovb">${body}</div><a class="ghost to-hub-link" href="/">◀ Coop Couch (all games)</a></div>`;
}
function refreshOverlay() {
  if (!C.joined) return;
  if (C.over) return;
  if (!C.started) return setOverlay('STANDING BY', `Linked to room <b>${C.code}</b>.<br>Waiting for the host to start a <b>1v1 Versus</b> match…<br><br><small>You are the Commander: spend Dark Aether energy to spawn zombies at the exterior lanes, lay traps, cut the power, re-lock doors, possess zombies and steer your Overlord. You only see survivors your horde can see. Win by bringing every survivor down before they extract.</small>`);
  if (C.mode !== 'versus') return setOverlay(MODES[C.mode]?.name.toUpperCase() || 'SOLO', 'The host is playing against the AI director — you are spectating.<br>Ask them to start a <b>1v1 Versus</b> match to take command.<br><br><button class="primary" id="c-spec">WATCH</button>');
  if (C.paused) return setOverlay('PAUSED', 'The survivor paused the game. Energy income is frozen.');
  el.overlay.hidden = true;
}
el.overlay.addEventListener('click', (e) => {
  if (e.target.id === 'c-spec') el.overlay.hidden = true;
  if (e.target.id === 'c-replay') startReplay();
  if (e.target.id === 'c-ovclose') el.overlay.hidden = true;
});

function showGameover(m) {
  C.over = true; C.started = false; C.tool = null; selectTool(null);
  const win = m.winner === 'commander';
  const s = m.stats || {};
  const cs = m.cstats || {};
  const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
  const acc = s.shots ? Math.round((s.hits / s.shots) * 100) : 0;
  const body = `${win ? 'The survivors were overrun.' : m.winner === 'survivor' ? 'The survivors escaped by helicopter.' : (m.reason || '')}
    <div class="gstats"><h4>SURVIVOR${s.coop ? ' 1' : ''}</h4><div>
      <span><b>${s.round ?? '-'}</b>round</span><span><b>${s.kills ?? 0}</b>kills</span><span><b>${(s.earned ?? 0).toLocaleString()}</b>pts</span>
      <span><b>${acc}%</b>accuracy</span><span><b>${s.downs ?? 0}</b>downs</span></div>
      ${s.g ? `<h4>SURVIVOR 2</h4><div><span><b>${s.g.kills}</b>kills</span><span><b>${(s.g.earned || 0).toLocaleString()}</b>pts</span><span><b>${s.g.downs || 0}</b>downs</span><span><b>${s.g.revives || 0}</b>revives</span></div>` : ''}
      <h4>YOU (COMMANDER)</h4><div>
      <span><b>${Math.round(cs.spent || 0).toLocaleString()}</b>energy spent</span><span><b>${sum(cs.units)}</b>units</span><span><b>${sum(cs.traps)}</b>traps</span><span><b>${sum(cs.abilities)}</b>abilities</span><span><b>${cs.upgrades || 0}</b>upgrades</span></div></div>
    <canvas id="c-chart1"></canvas><canvas id="c-chart2"></canvas>
    <div class="ovbtns">${C.rec.length > 5 ? '<button class="ghost" id="c-replay">▶ KILL CAM</button>' : ''}<button class="ghost" id="c-ovclose">VIEW MAP</button></div>
    <small>Waiting for the host to start a new match…</small>`;
  setOverlay(win ? 'VICTORY' : m.winner === 'survivor' ? 'DEFEAT' : 'MATCH ENDED', body, win ? '#7dff8a' : '#ff5a4a');
  audio.play(win ? 'win' : 'lose');
  const xFormat = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const yFormat = (v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v)));
  const tl = m.timeline || [];
  const c1 = $('#c-chart1'), c2 = $('#c-chart2');
  if (tl.length > 1) {
    const series = [{ name: s.coop ? 'Survivor 1' : 'Survivor', points: tl.map((r) => [r[0], r[1]]) }];
    if (tl.some((r) => r[2] > 0)) series.push({ name: 'Survivor 2', points: tl.map((r) => [r[0], r[2]]) });
    drawLineChart(c1, series, { title: 'Survivor points over time', xFormat, yFormat, height: 160 });
  } else c1.hidden = true;
  if (cs.timeline && cs.timeline.length > 1) drawLineChart(c2, [{ name: 'Energy spent', points: cs.timeline.map((r, i) => [(i + 1) * 5, r[0]]), color: '#e76624' }], { title: 'Your Dark Aether spent', xFormat, yFormat, height: 140 });
  else c2.hidden = true;
}

// ============================================================================
// State handling
// ============================================================================
function onState(m) {
  C.snap = m;
  if (!C.started) { C.started = true; C.mode = m.md || 'versus'; refreshOverlay(); }
  const seen = new Set();
  for (const z of m.z) {
    const [id, ti, x, zz, hp, own, st, , fl] = z;
    seen.add(id);
    const e = C.zs.get(id);
    if (e) { e.tx = x; e.tz = zz; e.hp = hp; e.st = st; e.fl = fl || 0; }
    else C.zs.set(id, { id, type: UNIT_IDS[ti], x, z: zz, tx: x, tz: zz, hp, own, st, fl: fl || 0, born: performance.now() });
  }
  for (const id of C.zs.keys()) if (!seen.has(id)) C.zs.delete(id);
  const p = m.p;
  if (!C.surv) C.surv = { x: p[0], z: p[1], yaw: p[2] };
  C.surv.tx = p[0]; C.surv.tz = p[1]; C.surv.tyaw = p[2];
  if (m.g && m.g.length) { if (!C.mate) C.mate = { x: m.g[0], z: m.g[1], yaw: m.g[2] }; C.mate.tx = m.g[0]; C.mate.tz = m.g[1]; C.mate.tyaw = m.g[2]; } else C.mate = null;
  for (const u of m.u) if (!C.lastUnlocked.includes(u)) { toast(`Survivors opened <b>${ZONES[u].name}</b> — new lanes available`, '#ffd27a', 3500); audio.play('door', { vol: 0.4 }); }
  if (m.u.length !== C.lastUnlocked.length) { C.lastUnlocked = m.u; fitView(); }
  C.lastUnlocked = m.u;
  if (m.ex[0] !== C.lastEx) {
    if (m.ex[0] === 1) toast('⚠ EXTRACTION CALLED — stop the survivors within 45s!', '#ff5a4a', 5000);
    if (m.ex[0] === 2) toast('⚠ HELICOPTER LANDED — block the helipad!', '#ff5a4a', 5000);
    C.lastEx = m.ex[0];
  }
  const bossId = m.bh ? m.bh[0] : 0;
  if (bossId && !C.lastBoss && m.bh[2] !== 1) toast('An AI Overlord has risen', '#ff3cf0');
  if (!bossId && C.lastBoss) { toast('The Overlord has fallen', '#ff3cf0', 3000); if (C.tool && C.tool.id === 'steer') selectTool(null); }
  C.lastBoss = bossId;
  // replay buffer: last 10 seconds at 5 Hz
  const now = performance.now();
  if (now - C.recT > 200) {
    C.recT = now;
    C.rec.push({ p: m.p, g: m.g, vis: m.vis, z: m.z.map((z) => [z[2], z[3], z[1], z[5]]), tr: m.tr, u: m.u, d: m.d, b: m.b });
    while (C.rec.length > 50) C.rec.shift();
  }
}

// ============================================================================
// Kill cam (plays the buffered last 10 seconds on the main map)
// ============================================================================
function startReplay() {
  if (C.rec.length < 2) return;
  C.replay = { frames: C.rec.slice(), t0: performance.now() };
  el.overlay.hidden = true;
}

// ============================================================================
// View transform & input
// ============================================================================
const view = { cx: 0, cz: 0, s: 8, W: 0, H: 0, dpr: 1 };
function resize() {
  const r = el.canvas.getBoundingClientRect();
  view.dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.W = r.width; view.H = r.height;
  el.canvas.width = Math.round(r.width * view.dpr); el.canvas.height = Math.round(r.height * view.dpr);
  if (!view.fitted) fitView();
}
function fitView() {
  // frame the open districts (plus a margin for the spawn lanes), not the whole city
  const B = { x1: 1e9, x2: -1e9, z1: 1e9, z2: -1e9 };
  for (const id of new Set([...unlocked(), 'courtyard', 'street', 'bunker'])) if (id !== 'tunnel') for (const r of ZONES[id].rects) { B.x1 = Math.min(B.x1, r[0] - 11); B.z1 = Math.min(B.z1, r[1] - 11); B.x2 = Math.max(B.x2, r[2] + 11); B.z2 = Math.max(B.z2, r[3] + 11); }
  B.x1 = Math.max(B.x1, BOUNDS.x1); B.x2 = Math.min(B.x2, BOUNDS.x2); B.z1 = Math.max(B.z1, BOUNDS.z1); B.z2 = Math.min(B.z2, BOUNDS.z2);
  const bw = B.x2 - B.x1, bh = B.z2 - B.z1;
  view.cx = (B.x1 + B.x2) / 2; view.cz = (B.z1 + B.z2) / 2;
  view.s = Math.min(view.W / bw, view.H / bh) * 0.98;
  view.fitted = true;
}
addEventListener('resize', resize);
const W2S = (x, z) => [view.W / 2 + (x - view.cx) * view.s, view.H / 2 + (z - view.cz) * view.s];
const S2W = (sx, sy) => [view.cx + (sx - view.W / 2) / view.s, view.cz + (sy - view.H / 2) / view.s];

const pointers = new Map();
let gesture = null;
el.canvas.addEventListener('pointerdown', (e) => {
  el.canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY, sx: e.offsetX, sy: e.offsetY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    gesture = { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s };
  } else gesture = { pinch: false, moved: false };
  audio.init();
});
el.canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  C.hover = S2W(e.offsetX, e.offsetY);
  if (!p) return;
  const dx = e.offsetX - p.x, dy = e.offsetY - p.y;
  p.x = e.offsetX; p.y = e.offsetY;
  if (gesture?.pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    view.s = Math.max(1.5, Math.min(60, gesture.s * (d / gesture.d)));
  } else if (gesture && Math.hypot(e.offsetX - p.sx, e.offsetY - p.sy) > 12) {
    gesture.moved = true;
    view.cx -= dx / view.s; view.cz -= dy / view.s;
  }
});
el.canvas.addEventListener('pointerup', (e) => {
  const p = pointers.get(e.pointerId);
  pointers.delete(e.pointerId);
  if (gesture && !gesture.pinch && !gesture.moved && p) tapAt(e.offsetX, e.offsetY);
  if (pointers.size === 0) gesture = null;
});
el.canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); gesture = null; });
el.canvas.addEventListener('pointerleave', () => { C.hover = null; });
el.canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const [wx, wz] = S2W(e.offsetX, e.offsetY);
  view.s = Math.max(1.5, Math.min(60, view.s * (e.deltaY < 0 ? 1.12 : 0.89)));
  const [nx, nz] = S2W(e.offsetX, e.offsetY);
  view.cx += wx - nx; view.cz += wz - nz;
}, { passive: false });
el.canvas.addEventListener('dblclick', fitView);

function unlocked() { return C.snap ? C.snap.u : ['courtyard']; }
function laneAt(x, z) {
  let best = null, bd = 4.5;
  for (const l of LANES) {
    const d = Math.min(Math.hypot(l.spawn.x - x, l.spawn.z - z), Math.hypot(l.out.x - x, l.out.z - z) + 0.8);
    if (d < bd) { bd = d; best = l; }
  }
  return best;
}
function survivorPositions() {
  if (!C.snap) return [];
  const out = [[C.snap.p[0], C.snap.p[1]]];
  if (C.snap.g && C.snap.g.length) out.push([C.snap.g[0], C.snap.g[1]]);
  return out;
}
function trapValid(x, z) {
  if (!C.snap) return { ok: false, why: 'No live match' };
  if (!isPlaceable(x, z, unlocked())) return { ok: false, why: 'Must be inside an unlocked, open area' };
  if (survivorPositions().some(([sx, sz]) => Math.hypot(x - sx, z - sz) < CONFIG.trapMinDist)) return { ok: false, why: `Too close to a survivor (min ${CONFIG.trapMinDist}m)` };
  return { ok: true };
}
function tapAt(sx, sy) {
  const [x, z] = S2W(sx, sy);
  if (C.replay) { C.replay = null; return; }
  if (!C.snap || !C.started || C.over) { toast('No live match yet', '#aaa'); return; }
  const t = C.tool;
  if (!t) {
    const b = C.snap.tr.find((tt) => tt[1] === TRAP_IDS.indexOf('barrel') && Math.hypot(tt[2] - x, tt[3] - z) < 2.2);
    if (b) { if (b[4]) send({ t: 'cmd', a: 'detonate', id: b[0] }); else toast('That rig is still arming', '#ffb'); return; }
    toast('Pick a unit, trap or ability first', '#aaa', 1500);
    return;
  }
  const r1 = (v) => Math.round(v * 10) / 10;
  if (t.kind === 'unit') {
    const l = laneAt(x, z);
    if (!l) { toast('Tap a spawn lane marker outside the walls', '#ffb'); audio.play('deny'); return; }
    if (!unlocked().includes(l.zone)) { toast(`${l.name} is in a locked zone`, '#ffb'); audio.play('deny'); return; }
    send({ t: 'cmd', a: 'spawn', unit: t.id, lane: l.id });
  } else if (t.kind === 'trap') {
    const v = trapValid(x, z);
    if (!v.ok) { toast(v.why, '#ffb'); audio.play('deny'); return; }
    send({ t: 'cmd', a: 'trap', kind: t.id, x: r1(x), z: r1(z) });
  } else if (t.def.target === 'door') {
    let best = null, bd = 4;
    for (const d of DOORS) { const dd = Math.hypot((d.x1 + d.x2) / 2 - x, (d.z1 + d.z2) / 2 - z); if (dd < bd) { bd = dd; best = d; } }
    if (!best) { toast('Tap closer to a door', '#ffb'); return; }
    send({ t: 'cmd', a: 'ability', id: t.id, door: best.id });
  } else if (t.def.target === 'zombie') {
    let best = null, bd = 3;
    for (const zb of C.zs.values()) { if (!zb.own) continue; const dd = Math.hypot(zb.x - x, zb.z - z); if (dd < bd) { bd = dd; best = zb; } }
    if (!best) { toast('Tap one of YOUR zombies (white ring)', '#ffb'); return; }
    send({ t: 'cmd', a: 'ability', id: t.id, zid: best.id });
  } else {
    send({ t: 'cmd', a: 'ability', id: t.id, x: r1(x), z: r1(z) });
  }
}
function ping(x, z, color) { C.pings.push({ x, z, color, t: 0 }); }

// ============================================================================
// Rendering
// ============================================================================
const ZCOL = Object.fromEntries(UNIT_IDS.map((id) => [id, UNITS[id].color]));
function rectW(x1, z1, x2, z2) { const [a, b] = W2S(x1, z1); const [c, d] = W2S(x2, z2); return [a, b, c - a, d - b]; }

let hatch = null;
function hatchPattern() {
  if (hatch) return hatch;
  const c = document.createElement('canvas'); c.width = c.height = 12;
  const x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,0.07)'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, 12); x.lineTo(12, 0); x.stroke();
  hatch = ctx.createPattern(c, 'repeat');
  return hatch;
}

function drawSurvivorMarker(sx, sy, yaw, color, down, visible, label, s, now) {
  const ang = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
  const R = Math.max(6, s * 0.7);
  ctx.save();
  if (!visible) ctx.globalAlpha = 0.45 + 0.15 * Math.sin(now / 300);
  if (visible) {
    const fov = 0.62, range = 18 * s;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, range);
    g.addColorStop(0, hexA(color, 0.3)); g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy, range, ang - fov, ang + fov); ctx.closePath(); ctx.fill();
  }
  ctx.translate(sx, sy); ctx.rotate(ang + Math.PI / 2);
  ctx.beginPath(); ctx.moveTo(0, -R * 1.3); ctx.lineTo(R * 0.85, R); ctx.lineTo(-R * 0.85, R); ctx.closePath();
  if (visible) { ctx.fillStyle = down ? '#ff5a4a' : color; ctx.fill(); ctx.strokeStyle = '#082010'; ctx.lineWidth = 2; ctx.stroke(); }
  else { ctx.setLineDash([4, 3]); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
  ctx.font = `bold ${Math.max(9, s * 0.65)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = visible ? '#fff' : '#bbb';
  ctx.fillText(visible ? label : `${label} · LAST SEEN`, sx, sy - R * 2);
  return R;
}

function draw(now, dt) {
  const { W, H, dpr } = view;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#0a1220'; ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 1;
  for (let g = Math.floor(BOUNDS.x1 / 2) * 2; g <= BOUNDS.x2 + 20; g += 2) {
    const [sx] = W2S(g, 0); ctx.strokeStyle = g % 10 === 0 ? 'rgba(90,150,220,0.16)' : 'rgba(90,150,220,0.06)';
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
  }
  for (let g = Math.floor(BOUNDS.z1 / 2) * 2 - 20; g <= BOUNDS.z2 + 20; g += 2) {
    const [, sy] = W2S(0, g); ctx.strokeStyle = g % 10 === 0 ? 'rgba(90,150,220,0.16)' : 'rgba(90,150,220,0.06)';
    ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
  }
  // replay frame overrides live state
  let rf = null;
  if (C.replay) {
    const fr = C.replay.frames;
    const i = Math.floor((now - C.replay.t0) / 200);
    if (i >= fr.length + 8) { C.replay = null; if (C.over) el.overlay.hidden = false; }
    else rf = fr[Math.min(i, fr.length - 1)];
  }
  const snap = C.snap;
  const un = rf ? rf.u : unlocked();
  const doorsOpen = rf ? rf.d : snap ? snap.d : [];
  const s = view.s;
  // zones
  for (const id of ZONE_IDS) {
    const zn = ZONES[id];
    const open = un.includes(id);
    for (const r of zn.rects) {
      const [x, y, w, h] = rectW(r[0], r[1], r[2], r[3]);
      ctx.fillStyle = open ? (zn.dark ? 'rgba(30,40,70,0.55)' : id === 'rooftop' ? 'rgba(60,90,140,0.42)' : 'rgba(40,80,130,0.38)') : 'rgba(20,24,32,0.85)';
      ctx.fillRect(x, y, w, h);
      if (!open) { ctx.fillStyle = hatchPattern(); ctx.fillRect(x, y, w, h); }
    }
    const r = zn.rects[zn.rects.length - 1];
    const [cx, cy] = W2S((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
    ctx.font = `600 ${Math.max(9, s * 1.1)}px "Bebas Neue", Impact, sans-serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = open ? 'rgba(180,210,255,0.28)' : 'rgba(255,255,255,0.18)';
    ctx.fillText(`${zn.name.toUpperCase()}${open ? '' : ' · LOCKED'}`, cx, cy);
  }
  ctx.fillStyle = 'rgba(120,140,170,0.25)';
  for (const c of CATWALKS) { const [x, y, w, h] = rectW(c.x1, c.z1, c.x2, c.z2); ctx.fillRect(x, y, w, h); }
  // helipad
  {
    const pd = EXTRACTION.pad; const [x, y] = W2S(pd.x, pd.z);
    ctx.strokeStyle = 'rgba(230,190,40,0.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, pd.r * s, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(230,190,40,0.8)'; ctx.font = `bold ${Math.max(10, s * 2.4)}px "Bebas Neue", Impact`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('H', x, y);
    if (snap && snap.ex[0] > 0) {
      ctx.strokeStyle = `rgba(255,60,40,${0.5 + 0.5 * Math.sin(now / 150)})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(x, y, pd.r * s + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff5a4a'; ctx.font = `bold ${Math.max(12, s * 1.6)}px "Bebas Neue", Impact`;
      ctx.fillText(snap.ex[0] === 1 ? `EXTRACT ${Math.ceil(snap.ex[1])}s` : 'HELI LANDED', x, y - pd.r * s - 14);
    }
    ctx.textBaseline = 'alphabetic';
  }
  // the train
  if (snap && snap.tn) {
    const [x, y, w, h] = rectW(snap.tn[5] - TRAIN.half, TRAIN.z1, snap.tn[5] + TRAIN.half, TRAIN.z2);
    ctx.fillStyle = snap.tn[2] === 2 ? '#d0453a' : '#5fa8c0'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(8, s * 1.4)}px "Bebas Neue", Impact`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('TRAIN', x + w / 2, y + h / 2); ctx.textBaseline = 'alphabetic';
  }
  // walls
  for (const w of WALLS) {
    const [x, y, ww, hh] = rectW(w.x1, w.z1, w.x2, w.z2);
    ctx.fillStyle = w.tag === 'fence' ? 'rgba(160,190,220,0.55)' : w.tag === 'tile' ? 'rgba(170,200,230,0.7)' : 'rgba(200,220,245,0.85)';
    ctx.fillRect(x, y, ww, hh);
  }
  // cracked shortcut wall
  if (!snap || !snap.cw) {
    const [x, y, w, h] = rectW(CRACKED_WALL.x1, CRACKED_WALL.z1, CRACKED_WALL.x2, CRACKED_WALL.z2);
    ctx.fillStyle = 'rgba(200,170,120,0.85)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.4, y + h); ctx.lineTo(x + w * 0.7, y); ctx.lineTo(x + w, y + h); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(150,160,175,0.45)';
  for (const c of COVER) { const [x, y, w, h] = rectW(c.x1, c.z1, c.x2, c.z2); ctx.fillRect(x, y, w, h); }
  // props
  const icon = (x, z, txt, col, size = 1.2) => {
    const [sx, sy] = W2S(x, z);
    ctx.fillStyle = col; ctx.globalAlpha = 0.9;
    ctx.fillRect(sx - size * s / 2, sy - size * s / 2, size * s, size * s);
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(7, s * 0.55)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, sx, sy); ctx.textBaseline = 'alphabetic';
  };
  const powered = snap && snap.pw && snap.pw[0] && !snap.pw[1];
  for (const p of Object.values(PERKS)) icon(p.x, p.z, p.short[0], powered ? p.color : '#444', 1.1);
  icon(PAP.x, PAP.z, 'PaP', powered ? '#8a3ad0' : '#444', 1.7);
  icon(POWER_SWITCH.x, POWER_SWITCH.z, '⚡', snap && snap.pw && snap.pw[0] ? '#d0a020' : '#663', 1.2);
  icon(ARMOR_STATION.x, ARMOR_STATION.z, 'A', '#2a7ac0', 1.4);
  BOX_SPOTS.forEach((b, i) => icon(b.x, b.z, '?', snap && snap.box === i && snap.bv !== 0 ? '#2ab0ff' : 'rgba(80,100,120,0.6)', snap && snap.box === i ? 1.6 : 1.0));
  icon(EXTRACTION.terminal.x, EXTRACTION.terminal.z, '⌁', '#c03030', 1.2);
  // doors (+ commander re-locks)
  const relocked = snap && snap.rl ? snap.rl : [];
  const doorTool = C.tool && C.tool.def.target === 'door';
  for (const d of DOORS) {
    const open = doorsOpen.includes(d.id);
    const locked = relocked.includes(d.id);
    const [x, y, w, h] = rectW(d.x1, d.z1, d.x2, d.z2);
    const [cx, cy] = W2S((d.x1 + d.x2) / 2, (d.z1 + d.z2) / 2);
    if (locked) {
      ctx.fillStyle = `rgba(255,120,40,${0.7 + 0.3 * Math.sin(now / 150)})`; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = '#fff'; ctx.font = `${Math.max(12, s * 1.2)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⛓', cx, cy); ctx.textBaseline = 'alphabetic';
    } else if (!open) {
      ctx.fillStyle = '#d88a2a'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffd27a'; ctx.font = `bold ${Math.max(9, s * 0.9)}px "Bebas Neue", Impact`; ctx.textAlign = 'center';
      ctx.fillText(`${d.cost}`, cx + (w < h ? -s * 1.6 : 0), cy + (w < h ? 4 : -s * 0.8));
    } else {
      ctx.fillStyle = 'rgba(216,138,42,0.25)'; ctx.fillRect(x, y, w, h);
      if (doorTool) { ctx.strokeStyle = `rgba(255,154,58,${0.5 + 0.5 * Math.sin(now / 180)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, Math.max(14, s * 1.8), 0, Math.PI * 2); ctx.stroke(); }
    }
  }
  // barriers + lanes
  const selUnit = C.tool && C.tool.kind === 'unit';
  const bars = rf ? rf.b : snap ? snap.b : null;
  LANES.forEach((l, i) => {
    const planks = bars ? bars[i] : PLANKS;
    const k = planks / PLANKS;
    const [x, y, w, h] = rectW(l.box.x1, l.box.z1, l.box.x2, l.box.z2);
    ctx.fillStyle = planks === 0 ? '#ff3a2a' : `rgb(${Math.round(255 * (1 - k))},${Math.round(200 * k + 40)},60)`;
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    const [ox, oy] = W2S(l.out.x + l.nx * 0.6, l.out.z + l.nz * 0.6);
    for (let p = 0; p < PLANKS; p++) {
      const off = (p - (PLANKS - 1) / 2) * Math.max(3, s * 0.32);
      const px = ox + (l.nx !== 0 ? 0 : off), py = oy + (l.nx !== 0 ? off : 0);
      ctx.fillStyle = p < planks ? '#c8a060' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
    const open = un.includes(l.zone);
    const [sx, sy] = W2S(l.spawn.x, l.spawn.z);
    const cd = C.econ.laneCd[l.id] ? Math.max(0, C.econ.laneCd[l.id] - (now - C.econAt) / 1000) : 0;
    const r = Math.max(10, s * 1.6);
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
    if (open) {
      const pulse = selUnit ? 0.55 + 0.45 * Math.sin(now / 200 + i) : 0.4;
      ctx.fillStyle = selUnit ? `rgba(255,70,50,${0.25 * pulse + 0.1})` : 'rgba(255,80,60,0.12)';
      ctx.fill();
      ctx.strokeStyle = selUnit ? `rgba(255,90,70,${pulse})` : 'rgba(255,90,70,0.5)'; ctx.lineWidth = selUnit ? 2.5 : 1.5; ctx.stroke();
      if (cd > 0) { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + (cd / 1.4) * Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill(); }
      const [wx, wy] = W2S(l.out.x, l.out.z);
      ctx.strokeStyle = 'rgba(255,90,70,0.35)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(wx, wy); ctx.stroke(); ctx.setLineDash([]);
    } else {
      ctx.fillStyle = 'rgba(60,60,70,0.4)'; ctx.fill(); ctx.strokeStyle = 'rgba(120,120,130,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.fillStyle = open ? '#ffb0a0' : 'rgba(180,180,190,0.5)';
    ctx.font = `bold ${Math.max(8, s * 0.7)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(open ? l.id : '🔒', sx, sy); ctx.textBaseline = 'alphabetic';
  });
  // power-up drops
  if (snap && snap.pu && !rf) {
    for (const [, ki, x, z] of snap.pu) {
      const pu = POWERUPS[POWERUP_IDS[ki]]; if (!pu) continue;
      const [sx, sy] = W2S(x, z);
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(7, s * 0.7), 0, Math.PI * 2); ctx.fillStyle = hexA(pu.color, 0.25); ctx.fill();
      ctx.strokeStyle = pu.color; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = pu.color; ctx.font = `bold ${Math.max(9, s * 0.7)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(pu.icon, sx, sy); ctx.textBaseline = 'alphabetic';
    }
  }
  // traps
  const trs = rf ? rf.tr : snap ? snap.tr : [];
  for (const t of trs) {
    const [, ki, x, z, armed, rad] = t;
    const def = TRAPS[TRAP_IDS[ki]]; if (!def) continue;
    const [sx, sy] = W2S(x, z);
    ctx.beginPath(); ctx.arc(sx, sy, (rad || def.radius) * s, 0, Math.PI * 2);
    ctx.fillStyle = armed ? hexA(def.color, 0.16) : `rgba(255,60,40,${0.15 + 0.15 * Math.sin(now / 80)})`; ctx.fill();
    if (!armed) ctx.setLineDash([5, 4]);
    ctx.strokeStyle = armed ? hexA(def.color, 0.8) : '#ff5a4a'; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = def.color; ctx.font = `${Math.max(12, s * 1.3)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, sx, sy);
    if (TRAP_IDS[ki] === 'barrel' && armed && !C.tool && !rf) {
      ctx.strokeStyle = `rgba(255,140,40,${0.5 + 0.5 * Math.sin(now / 120)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(12, s * 1.3), 0, Math.PI * 2); ctx.stroke();
      ctx.font = `bold ${Math.max(8, s * 0.6)}px sans-serif`; ctx.fillText('TAP', sx, sy + Math.max(16, s * 1.7));
    }
    ctx.textBaseline = 'alphabetic';
  }
  // overlord waypoint
  if (snap && snap.ng && snap.bh && snap.bh[2] === 1 && !rf) {
    const [gx, gy] = W2S(snap.ng[0], snap.ng[1]);
    ctx.strokeStyle = '#ff3cf0'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    const bz = C.zs.get(snap.bh[0]);
    if (bz) { const [bx, by] = W2S(bz.x, bz.z); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(gx, gy); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(gx, gy, 8 + 3 * Math.sin(now / 150), 0, Math.PI * 2); ctx.stroke();
  }
  // zombies
  const kk = Math.min(1, dt * 12);
  const possessId = C.econ.possess ? C.econ.possess.id : 0;
  const zlist = rf ? rf.z.map(([x, z, ti, own]) => ({ x, z, type: UNIT_IDS[ti], own, hp: 100, fl: 0 })) : [...C.zs.values()];
  for (const zb of zlist) {
    if (!rf) { zb.x += (zb.tx - zb.x) * kk; zb.z += (zb.tz - zb.z) * kk; }
    const [sx, sy] = W2S(zb.x, zb.z);
    const u = UNITS[zb.type] || UNITS.walker;
    const r = Math.max(3, s * (u.boss ? 0.95 : zb.type === 'brute' ? 0.55 : 0.36));
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = zb.fl & 1 ? '#bfe8ff' : ZCOL[zb.type] || '#9f9'; ctx.fill();
    if (zb.own) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
    if (u.boss) { ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(10, r)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('♛', sx, sy); ctx.textBaseline = 'alphabetic'; }
    if (zb.id === possessId) { ctx.strokeStyle = `rgba(255,90,74,${0.6 + 0.4 * Math.sin(now / 100)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy, r + 5, 0, Math.PI * 2); ctx.stroke(); }
    if (C.tool && C.tool.def.target === 'zombie' && zb.own) { ctx.strokeStyle = 'rgba(255,90,74,0.6)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, r + 4, 0, Math.PI * 2); ctx.stroke(); }
    if (zb.hp < 100) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(sx - r, sy - r - 5, r * 2, 3);
      ctx.fillStyle = '#ff4a3a'; ctx.fillRect(sx - r, sy - r - 5, (r * 2 * zb.hp) / 100, 3);
    }
  }
  // survivors (fog of war: dashed ghost at last known position when unseen)
  const pArr = rf ? rf.p : snap ? snap.p : null;
  const gArr = rf ? rf.g : snap ? snap.g : null;
  const vis = (rf ? rf.vis : snap && snap.vis) || [1, 1];
  if (pArr && C.surv) {
    const sv = C.surv;
    if (rf) { sv.x = pArr[0]; sv.z = pArr[1]; sv.yaw = pArr[2]; }
    else {
      sv.x += (sv.tx - sv.x) * kk; sv.z += (sv.tz - sv.z) * kk;
      let dy = sv.tyaw - sv.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      sv.yaw += dy * kk;
    }
    const [sx, sy] = W2S(sv.x, sv.z);
    if (C.tool && C.tool.kind === 'trap') {
      ctx.beginPath(); ctx.arc(sx, sy, CONFIG.trapMinDist * s, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,40,40,0.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,60,60,0.6)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
    }
    const st = (snap && snap.st) || [];
    const R = drawSurvivorMarker(sx, sy, sv.yaw, '#7dff8a', st[0], !!vis[0], gArr && gArr.length ? 'S1' : 'SURVIVOR', s, now);
    if (vis[0]) {
      const hpK = pArr[3] / pArr[4];
      ctx.beginPath(); ctx.arc(sx, sy, R * 1.8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hpK);
      ctx.strokeStyle = hpK > 0.5 ? '#7dff8a' : hpK > 0.25 ? '#ffd24a' : '#ff4a3a'; ctx.lineWidth = 3; ctx.stroke();
      if (st[1] || st[2] || st[3]) {
        ctx.font = `bold ${Math.max(9, s * 0.7)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#e8d0ff';
        ctx.fillText([st[1] ? 'SLOWED' : '', st[2] ? 'EMP' : '', st[3] ? 'GASSED' : ''].filter(Boolean).join(' · '), sx, sy + R * 3);
      }
    }
  }
  if (gArr && gArr.length && (C.mate || rf)) {
    const m = C.mate || { x: gArr[0], z: gArr[1], yaw: gArr[2] };
    if (rf) { m.x = gArr[0]; m.z = gArr[1]; m.yaw = gArr[2]; } else { m.x += (m.tx - m.x) * kk; m.z += (m.tz - m.z) * kk; m.yaw = m.tyaw; }
    if (!gArr[9]) {
      const [sx, sy] = W2S(m.x, m.z);
      drawSurvivorMarker(sx, sy, m.yaw, '#7cf', gArr[8], !!vis[1], 'S2', s, now);
    }
  }
  // placement previews
  if (C.hover && C.tool && C.tool.kind === 'trap' && snap) {
    const [hx, hz] = C.hover; const v = trapValid(hx, hz);
    const [sx, sy] = W2S(hx, hz);
    ctx.beginPath(); ctx.arc(sx, sy, C.tool.def.radius * (1 + 0.15 * (C.econ.up.trapRad || 0)) * s, 0, Math.PI * 2);
    ctx.fillStyle = v.ok ? 'rgba(120,255,140,0.18)' : 'rgba(255,60,60,0.18)'; ctx.fill();
    ctx.strokeStyle = v.ok ? '#7dff8a' : '#ff5a4a'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  if (C.hover && selUnit) {
    const l = laneAt(C.hover[0], C.hover[1]);
    if (l) { const [sx, sy] = W2S(l.spawn.x, l.spawn.z); ctx.beginPath(); ctx.arc(sx, sy, Math.max(14, s * 2.1), 0, Math.PI * 2); ctx.strokeStyle = un.includes(l.zone) ? '#fff' : '#888'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  for (let i = C.pings.length - 1; i >= 0; i--) {
    const p = C.pings[i]; p.t += dt;
    if (p.t > 0.8) { C.pings.splice(i, 1); continue; }
    const [sx, sy] = W2S(p.x, p.z);
    ctx.beginPath(); ctx.arc(sx, sy, (0.5 + p.t * 5) * s, 0, Math.PI * 2);
    ctx.strokeStyle = hexA(p.color, 1 - p.t / 0.8); ctx.lineWidth = 3; ctx.stroke();
  }
  // surge / blackout vignettes
  if (snap && snap.sg > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(120,30,160,0)'); g.addColorStop(1, `rgba(140,40,200,${0.35 + 0.1 * Math.sin(now / 200)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  if (snap && snap.pw && snap.pw[1] > 0) { ctx.fillStyle = 'rgba(0,0,20,0.25)'; ctx.fillRect(0, 0, W, H); }
  if (rf) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = '#ff5a4a'; ctx.font = 'bold 18px "Bebas Neue", Impact'; ctx.textAlign = 'left';
    ctx.fillText(`● KILL CAM — ${((now - C.replay.t0) / 1000).toFixed(1)}s / ${(C.replay.frames.length / 5).toFixed(0)}s  (tap to exit)`, 12, 23);
  }
}
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, a)})`;
}

// ============================================================================
// Top bar + buttons per frame
// ============================================================================
function updateUi(now) {
  const e = C.econ;
  const since = (now - C.econAt) / 1000;
  const energy = Math.floor(e.e + (C.started && !C.paused ? e.inc * Math.min(since, 0.5) : 0));
  const snap = C.snap;
  const p = snap ? snap.p : null;
  const hpK = p ? p[3] / p[4] : 1;
  const q = snap ? snap.q : [0, 0, 0];
  const g = snap && snap.g && snap.g.length ? snap.g : null;
  const seen = snap && snap.vis ? snap.vis : [1, 1];
  const boss = snap && snap.bh;
  const html = `
    <div class="chip round"><small>ROUND</small><b>${snap ? snap.r : e.round}</b>${q[2] ? `<em>next in ${q[2]}s</em>` : `<em>${q[0]}/${q[1]}</em>`}</div>
    <div class="chip energy"><small>DARK AETHER</small><b>⚡${energy.toLocaleString()}</b><em>+${e.inc}/s</em></div>
    <div class="chip pop"><small>HORDE</small><b>${e.pop}/${e.cap}</b><em>traps ${e.traps}/${e.maxTraps}</em></div>
    <div class="chip surv"><small>SURVIVOR${g ? ' 1' : ''} ${seen[0] ? '<span class="seen">◉ SEEN</span>' : '<span class="hid">○ HIDDEN</span>'}</small>
      <div class="hpbar"><i style="width:${Math.round(hpK * 100)}%;background:${hpK > 0.5 ? '#7dff8a' : hpK > 0.25 ? '#ffd24a' : '#ff4a3a'}"></i></div>
      <em>${p ? `${p[3]} HP${p[5] ? ` · ${p[5]} armor` : ''} · ${p[6].toLocaleString()} pts` : '—'}</em>
      <em class="wpn">${snap ? `${snap.w}${snap.pk && snap.pk.length ? ' · ' + snap.pk.map((k) => PERKS[k]?.short || k).join(' ') : ''}` : ''}</em></div>
    ${g ? `<div class="chip surv"><small>SURVIVOR 2 ${seen[1] ? '<span class="seen">◉ SEEN</span>' : '<span class="hid">○ HIDDEN</span>'}</small>
      <div class="hpbar"><i style="width:${Math.round((g[3] / g[4]) * 100)}%;background:#7cf"></i></div><em>${g[9] ? 'BLED OUT' : g[8] ? 'DOWN!' : `${g[3]} HP · ${g[6].toLocaleString()} pts`}</em></div>` : ''}
    ${boss ? `<div class="chip boss"><small>OVERLORD${boss[2] ? ' (YOURS)' : ''}</small><div class="hpbar"><i style="width:${boss[1]}%;background:#ff3cf0"></i></div><em>${boss[1]}%</em></div>` : ''}
    ${snap && snap.pw ? `<div class="chip pwr"><small>POWER</small><b>${snap.pw[1] > 0 ? `OUT ${snap.pw[1]}s` : snap.pw[0] ? 'ON' : 'OFF'}</b></div>` : ''}`;
  if (el.top._h !== html) { el.top._h = html; el.top.innerHTML = html; }
  toolBtns.forEach((b) => {
    const t = TOOLS[Number(b.dataset.i)];
    const cdMap = t.kind === 'unit' ? e.unitCd : e.trapCd;
    const cd = cdMap[t.id] ? Math.max(0, cdMap[t.id] - since) : 0;
    const full = t.kind === 'unit' ? t.def.cd : t.def.cd * (1 - 0.2 * (e.up.trapCd || 0));
    const pct = cd > 0 && full ? (cd / full) * 100 : 0;
    b.style.setProperty('--cd', `${pct}%`);
    b.querySelector('.cd').textContent = cd > 0 ? `${Math.ceil(cd)}s` : '';
    const blocked = energy < t.def.cost || (t.kind === 'unit' && e.pop + t.def.pop > e.cap) || (t.kind === 'trap' && e.traps >= e.maxTraps);
    b.classList.toggle('poor', blocked);
  });
  abilBtns.forEach((b) => {
    const id = b.dataset.ab; const a = ABILITIES[id];
    const cd = abilCd(id, since);
    const small = b.querySelector('small');
    const txt = cd > 0 ? `${Math.ceil(cd)}s` : a.cost ? `⚡${a.cost}` : 'free';
    if (small.textContent !== txt) small.textContent = txt;
    const unavailable = (id === 'steer' && !bossMine()) || (id === 'possess' && !!e.possess);
    b.disabled = cd > 0 || energy < a.cost || unavailable;
    b.hidden = id === 'steer' && !bossMine();
    b.classList.toggle('ready', !b.disabled && id === 'surge');
  });
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  draw(now, dt);
  updateUi(now);
  updatePossess(dt);
}
resize();
requestAnimationFrame(frame);
if (C.code) connect(); else showJoin('');
