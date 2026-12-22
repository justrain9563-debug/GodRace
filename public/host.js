// ============================================================================
// host.js — Survivor (first-person) + authoritative game simulation.
// Runs: lobby/QR, rendering, player controller, weapons, zombies + flow-field
// pathfinding, barriers, doors, machines, traps, rounds/AI director, extraction,
// and the 20 Hz state stream to the Commander via the server.
// ============================================================================
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CONFIG, ZONES, LANES, DOORS, WALLBUYS, PERKS, PAP, ARMOR_STATION, ARMOR_TIERS, ARMOR_REFILL_COST,
  BOX_COST, BOX_SPOTS, EXTRACTION, POINTS, ROUND, UNITS, TRAPS, TRAP_IDS, UNIT_IDS, PLANKS,
  WALLBUY_PRICES, staticBlockers, groundHeight, zoneAt, inBox2D,
  MODES, POWER_SWITCH, WORKBENCH, PART_SPOTS, PART_NAMES, SKULLS, S_TRAPS, CRACKED_WALL, POWERUPS, POWERUP_IDS,
  DROP_CHANCE, MAX_DROPS_PER_ROUND, EQUIPMENT, GAUNTLET_RULES, COMMANDER, ABILITIES, WEATHER, STATIONS, TUNNEL, TRAIN,
} from './mapData.js';
import { GameAudio } from './audio.js';
import { buildTextureLibrary, drawTexture } from './textures.js';
import { WEAPONS, weaponStats, buildWeaponModel, buildKnifeModel, rollBox, TIER_COLORS, EQUIP_IDS, EQUIP_NAMES } from './weapons.js';
import { makeZombieFactory, buildHelicopter, buildTeddy, buildSurvivor, buildTurret, buildDecoy, buildPart, buildDrop } from './models.js';
import { buildWorld } from './world.js';
import { drawLineChart } from './chart.js';
import './shared/padkeys.js'; // window.PadFocus / PadKeys / padStepper: menus by controller

const params = new URLSearchParams(location.search);
/** Co-op guest: second survivor. Renders host-owned zombies, owns its own economy. */
const GUEST = params.has('coop');

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const fmt = (n) => Math.floor(n).toLocaleString();

document.getElementById('host-root').hidden = false;
const audio = new GameAudio();

// ============================================================================
// DOM
// ============================================================================
const ui = {
  lobby: $('#lobby'), hud: $('#hud'), pause: $('#pause'), over: $('#gameover'),
  round: $('#round'), points: $('#points'), hp: $('#hp-bar i'), hpTxt: $('#hp-txt'), armor: $('#armor-bar i'), armorWrap: $('#armor-bar'),
  wname: $('#wname'), mag: $('#mag'), res: $('#res'), prompt: $('#prompt'), perks: $('#perks'), popups: $('#popups'),
  hit: $('#hitmarker'), cross: $('#crosshair'), scope: $('#scope'), blood: $('#blood'), gas: $('#gasfx'), slow: $('#slowfx'),
  dmgdir: $('#dmgdir'), banner: $('#banner'), ext: $('#ext-timer'), status: $('#status'), cmd: $('#cmd-status'), feed: $('#killfeed'),
  startBtn: $('#startBtn'), split: $('#splitTest'), openTab: $('#openCmdTab'), code: $('#roomCode'), qr: $('#qr img'), joinUrl: $('#joinUrl'),
  alts: $('#altUrls'), cmdState: $('#cmdState'), emp: $('#empfx'), down: $('#downfx'), ammoWarn: $('#ammo-warn'),
  equip: $('#equip'), pups: $('#pups'), streak: $('#streak'), mate: $('#mate'), revive: $('#revive-bar'), reviveFill: $('#revive-bar i'),
  rule: $('#rule'), flash: $('#flashfx'), downTxt: $('#downfx b'), downSub: $('#downfx span'),
  coopQr: $('#coopQr img'), coopUrl: $('#coopUrl'), guestState: $('#guestState'), coopToggle: $('#coopToggle'),
  series: $('#seriesToggle'), p1: $('#p1name'), p2: $('#p2name'), board: $('#leaderboard'), guestWait: $('#guestWait'),
};
const textCache = new WeakMap();
function setText(el, v) { if (!el) return; if (textCache.get(el) !== v) { textCache.set(el, v); el.textContent = v; } }

// ============================================================================
// Settings (persisted)
// ============================================================================
const SETTINGS_KEY = 'oo_settings';
const settings = Object.assign(
  { fov: 75, sens: Number(localStorage.getItem('oo_sens')) || 1, invert: false, master: 0.9, sfx: 1, amb: 0.8, shadows: true, bloom: true, res: 1.5 },
  JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'),
);
function saveSettings() { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
function bindSettingsUi() {
  const bind = (id, key, kind = 'num', fmtv = (v) => v) => {
    const el = $(id); if (!el) return;
    const out = el.parentElement.querySelector('output');
    if (kind === 'bool') el.checked = !!settings[key]; else el.value = settings[key];
    if (out) out.textContent = fmtv(settings[key]);
    el.addEventListener('input', () => {
      settings[key] = kind === 'bool' ? el.checked : Number(el.value);
      if (out) out.textContent = fmtv(settings[key]);
      saveSettings(); applySettings();
    });
  };
  bind('#setFov', 'fov', 'num', (v) => `${v}°`);
  bind('#setSens', 'sens', 'num', (v) => Number(v).toFixed(2));
  bind('#setInvert', 'invert', 'bool');
  bind('#setMaster', 'master', 'num', (v) => `${Math.round(v * 100)}%`);
  bind('#setSfx', 'sfx', 'num', (v) => `${Math.round(v * 100)}%`);
  bind('#setAmb', 'amb', 'num', (v) => `${Math.round(v * 100)}%`);
  bind('#setShadows', 'shadows', 'bool');
  bind('#setBloom', 'bloom', 'bool');
  bind('#setRes', 'res', 'num', (v) => `${Number(v).toFixed(2)}×`);
  const open = () => { $('#settings').hidden = false; };
  $('#settingsBtn')?.addEventListener('click', open);
  $('#pauseSettings')?.addEventListener('click', open);
  $('#setClose')?.addEventListener('click', () => { $('#settings').hidden = true; });
  document.querySelectorAll('.to-hub').forEach((b) => b.addEventListener('click', () => leaveToHub(b)));
}
/** Back to the game picker. Mid-match it asks for a second press so nobody quits by accident. */
let leaving = false;
function leaveToHub(btn) {
  if (S.running && !S.over && !btn.dataset.sure) {
    const label = btn.textContent;
    btn.dataset.sure = '1'; btn.textContent = 'Press again to leave this match';
    setTimeout(() => { delete btn.dataset.sure; btn.textContent = label; }, 4000);
    return;
  }
  leaving = true;
  audio.stopAll();
  location.href = '/';
}
function applySettings() {
  audio.setVolumes({ master: settings.master, sfx: settings.sfx, amb: settings.amb });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.res));
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  if (renderer.shadowMap.enabled !== settings.shadows) {
    renderer.shadowMap.enabled = settings.shadows;
    scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { m.needsUpdate = true; }); } });
  }
  bloom.enabled = settings.bloom;
}
// ============================================================================
// Networking
// ============================================================================
const net = {
  ws: null, code: null, cmdConnected: false, guestConnected: false,
  send(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); },
  /** host -> co-op guest */
  toGuest(m) { if (!GUEST && this.guestConnected && S.coop) this.send({ t: 'toG', m }); },
  /** guest -> host */
  toHost(o) { if (GUEST) this.send({ t: 'g', ...o }); },
};
function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${proto}://${location.host}`);
  net.ws = ws;
  ws.onopen = () => {
    if (GUEST) net.send({ t: 'join', code: String(params.get('coop') || '').toUpperCase(), role: 'guest' });
    else net.send({ t: 'create', host: location.host });
  };
  ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (GUEST) onGuestNet(m); else onNet(m); };
  ws.onclose = () => {
    net.cmdConnected = false; net.guestConnected = false;
    if (!GUEST) setText(ui.cmdState, 'Server connection lost — reconnecting…');
    if (S.running) toastFeed('Lost connection to server', '#f55');
    setTimeout(connect, 2000);
  };
}
function onNet(m) {
  switch (m.t) {
    case 'created':
      net.code = m.code;
      setText(ui.code, m.code);
      if (m.qr) ui.qr.src = m.qr;
      if (m.coopQr && ui.coopQr) ui.coopQr.src = m.coopQr;
      setText(ui.joinUrl, m.joinUrl);
      setText(ui.coopUrl, m.coopUrl);
      ui.alts.innerHTML = m.alts && m.alts.length ? `Other networks:<br>${m.alts.map((u) => `<code>${u}</code>`).join('<br>')}` : '';
      refreshLobby();
      break;
    case 'cmdJoined':
      net.cmdConnected = true; refreshLobby();
      if (S.running) toastFeed('Commander connected', '#7cf');
      break;
    case 'cmdLeft':
      net.cmdConnected = false; refreshLobby();
      if (S.running) toastFeed('Commander disconnected', '#f88');
      break;
    case 'guestJoined':
      net.guestConnected = true; refreshLobby();
      if (S.running && S.coop && !S.over) { guestJoinMidMatch(); toastFeed('Survivor 2 joined the fight', '#7cf'); }
      break;
    case 'guestLeft':
      net.guestConnected = false; refreshLobby();
      if (G.active) { G.active = false; G.avatar.root.visible = false; toastFeed('Survivor 2 disconnected', '#f88'); }
      break;
    case 'g': if (S.running && !S.over && S.coop) guestMessage(m); break;
    case 'cmd': if (S.running && !S.over) commanderCommand(m); break;
    case 'upgrades': S.up = { ...S.up, ...m.up }; break;
    case 'cstats': S.cstats = m.cstats; renderGameoverExtras(); break;
    default: break;
  }
}

// ============================================================================
// Lobby
// ============================================================================
let worldReady = false;
function selectedMode() { return document.querySelector('input[name="mode"]:checked').value; }
function refreshLobby() {
  if (GUEST) return;
  const mode = selectedMode();
  setText(ui.cmdState, net.cmdConnected ? 'Commander: CONNECTED ✔' : 'Commander: not connected');
  ui.cmdState.classList.toggle('ok', net.cmdConnected);
  setText(ui.guestState, net.guestConnected ? 'Survivor 2: CONNECTED ✔' : 'Survivor 2: not connected');
  ui.guestState.classList.toggle('ok', net.guestConnected);
  const coop = ui.coopToggle.checked;
  let label, enabled = worldReady;
  const extra = coop ? (net.guestConnected ? ' + CO-OP' : ' (CO-OP OPEN)') : '';
  if (!worldReady) label = 'PREPARING WORLD…';
  else if (mode !== 'versus') label = `START ${MODES[mode].name.toUpperCase()}${extra}`;
  else if (net.cmdConnected) label = `START VERSUS${extra}`;
  else if (ui.split.checked) label = `START VERSUS (SPLIT-TAB)${extra}`;
  else { label = 'WAITING FOR COMMANDER…'; enabled = false; }
  if (SERIES.active && SERIES.games.length === 1) label = `START MATCH 2 — ${SERIES.names[1].toUpperCase()} SURVIVES`;
  setText(ui.startBtn, label);
  ui.startBtn.disabled = !enabled;
  document.querySelector('.panel.join').classList.toggle('dim', mode !== 'versus');
  document.querySelector('.coop-join').classList.toggle('dim', !coop);
  $('#seriesRow').classList.toggle('dim', mode !== 'versus');
  $('#modeDesc').textContent = MODES[mode].desc;
  renderLeaderboard();
}
/** Opened from Coop Couch: pick the mode that fits who's playing and show only their controls. */
function applyHubSetup() {
  if (!HUB || GUEST) return;
  const DEV = { kbm: '🖱 Keyboard &amp; mouse', pad: '🎮 Controller', phone: '📱 Phone' };
  const local = HUB.players.filter((p) => p.device !== 'phone');
  const phones = HUB.players.length - local.length;
  const want = phones ? 'versus' : 'solo';
  const r = document.querySelector(`input[name="mode"][value="${want}"]`); if (r) r.checked = true;
  if (local.length >= 2) ui.coopToggle.checked = true;
  let n = 0;
  const rows = HUB.players.map((p, i) => {
    const role = p.device === 'phone' ? 'Commander (scans the QR code)' : `Survivor ${++n}`;
    return `<li><b class="pc p${i + 1}">P${i + 1}</b> ${DEV[p.device]}${p.device === 'pad' ? ` ${(p.pad ?? 0) + 1}` : ''} — ${role}</li>`;
  }).join('');
  const warn = local.length >= 2
    ? `<p class="warn">Split screen for 2–4 survivors isn't built yet. For now, Survivor 2 plays in a second window: press <b>⧉ Open Survivor 2</b> (that window uses Player ${HUB.players.indexOf(local[1]) + 1}'s controller).${local.length > 2 ? ' Survivors 3–4 can\'t join yet.' : ''}</p>`
    : '';
  $('#hubSetup').innerHTML = `<h2>On the couch</h2><ul class="keys">${rows}</ul>${warn}`;
  $('#hubSetup').hidden = false;
  if (HUB_SEAT?.device === 'pad') {
    $('.panel.controls .keys:not(#hubSetup .keys)').innerHTML = `
      <li><b>Left stick</b> move · <b>click it</b> sprint</li><li><b>Right stick</b> look · <b>LT</b> aim · <b>RT</b> fire</li>
      <li><b>A</b> jump · <b>B</b> crouch / slide</li><li><b>X</b> reload · tap to buy · hold to rebuild &amp; revive</li>
      <li><b>Y</b> swap weapon · <b>R-stick click</b> knife</li><li><b>RB</b> frag · <b>LB</b> tactical · <b>D-Up</b> flashlight</li>
      <li><b>Start</b> pause · in every menu: <b>D-pad</b> moves, <b>A</b> selects, <b>B</b> goes back, <b>right stick</b> scrolls</li>
      <li>In this lobby <b>Start</b> begins the match</li>`;
  }
}
document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', refreshLobby));
ui.split.addEventListener('change', refreshLobby);
ui.coopToggle.addEventListener('change', refreshLobby);
ui.series.addEventListener('change', refreshLobby);
ui.openTab.addEventListener('click', () => { if (net.code) window.open(`/zombies.html?join=${net.code}`, '_blank'); });
$('#openCoopTab').addEventListener('click', () => { if (net.code) window.open(`/zombies.html?coop=${net.code}${HUB ? '&players=2&seat=1' : ''}`, '_blank'); });
ui.startBtn.addEventListener('click', () => {
  audio.init();
  const mode = selectedMode();
  if (mode === 'versus' && ui.series.checked && !SERIES.active) {
    SERIES.active = true; SERIES.games = [];
    SERIES.names = [ui.p1.value.trim() || 'Player 1', ui.p2.value.trim() || 'Player 2'];
  }
  if (mode !== 'versus' || !ui.series.checked) { SERIES.active = false; SERIES.games = []; }
  startGame(mode);
});
$('#resumeBtn').addEventListener('click', () => lockPointer());
$('#quitBtn').addEventListener('click', () => endGame('none', 'Survivor quit to lobby'));
$('#lobbyBtn').addEventListener('click', () => toLobby());
$('#replayBtn').addEventListener('click', () => startReplay());

// ---- Best-of-two role-swap series ----------------------------------------------------------
const SERIES = { active: false, games: [], names: ['Player 1', 'Player 2'] };
function seriesScore(g) { return (g.extracted ? 1e6 : 0) + g.round * 1000 + g.kills; }
function renderSeries() {
  const el = $('#go-series');
  if (!SERIES.active || !SERIES.games.length) { el.hidden = true; return; }
  el.hidden = false;
  const rows = SERIES.games.map((g, i) => `<tr><td>Match ${i + 1}</td><td>${SERIES.names[i]} survived</td><td>${g.extracted ? 'EXTRACTED' : `Round ${g.round}`}</td><td>${g.kills} kills</td></tr>`).join('');
  let verdict = `Swap seats: <b>${SERIES.names[1]}</b> takes the Survivor role, <b>${SERIES.names[0]}</b> commands.`;
  if (SERIES.games.length >= 2) {
    const [a, b] = SERIES.games.map(seriesScore);
    verdict = a === b ? 'SERIES TIED!' : `<b style="color:#7dff8a">${SERIES.names[a > b ? 0 : 1]} WINS THE SERIES</b>`;
  }
  el.innerHTML = `<h4>BEST-OF-TWO ROLE SWAP</h4><table>${rows}</table><p>${verdict}</p>`;
}

// ---- Endless leaderboard (local) --------------------------------------------------------------
const BOARD_KEY = 'oo_endless_board';
function loadBoard() { try { return JSON.parse(localStorage.getItem(BOARD_KEY) || '[]'); } catch { return []; } }
function recordEndless() {
  const name = (ui.p1.value.trim() || 'Survivor').slice(0, 16);
  const entry = { name, round: S.round, kills: P.stats.kills, points: Math.round(P.stats.earned), date: new Date().toISOString().slice(0, 10) };
  const b = loadBoard(); b.push(entry);
  b.sort((x, y) => y.round - x.round || y.kills - x.kills);
  localStorage.setItem(BOARD_KEY, JSON.stringify(b.slice(0, 10)));
  return b.indexOf(entry);
}
function boardHtml(highlight = -1) {
  const b = loadBoard();
  if (!b.length) return '<p class="note">No Endless runs yet. Survive as long as you can!</p>';
  return `<table class="board"><tr><th>#</th><th>Name</th><th>Round</th><th>Kills</th><th>Points</th></tr>${b.map((e, i) => `<tr class="${i === highlight ? 'me' : ''}"><td>${i + 1}</td><td>${escapeHtml(e.name)}</td><td>${e.round}</td><td>${e.kills}</td><td>${fmt(e.points)}</td></tr>`).join('')}</table>`;
}
function renderLeaderboard() { if (ui.board) ui.board.innerHTML = boardHtml(); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// ============================================================================
// Renderer, scene, post-processing
// ============================================================================
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#viewport').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.04, 500);
camera.rotation.order = 'YXZ';
const vmScene = new THREE.Scene();
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const vmPass = new RenderPass(vmScene, camera);
vmPass.clear = false; vmPass.clearDepth = true;
composer.addPass(vmPass);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.75, 0.45, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
});
// Flashlight (always in the scene so the light count never changes → no shader recompiles)
const flashlight = new THREE.SpotLight(0xfff2dc, 0, 30, 0.42, 0.45, 1.4);
scene.add(flashlight, flashlight.target);
bindSettingsUi();
applySettings();

// Globals filled in by initWorld()
let T, world, ZF, vmMats;
const blockers = []; // collision AABBs {x1,x2,z1,z2,y1,y2,tag,active}
const doorBlock = {};
const fx = {};

// ============================================================================
// Game state
// ============================================================================
const S = {
  running: false, paused: false, over: false, mode: 'versus', coop: false, time: 0, gameTime: 0,
  round: 0, quota: 0, aiSpawned: 0, aiKilled: 0, spawnT: 0, inter: true, interT: 0,
  up: { speed: 0, hp: 0, dmg: 0, tear: 0, trapDur: 0, trapCd: 0, trapRad: 0 },
  surgeT: 0, shake: 0, netT: 0, nextZid: 1, unlocked: new Set(['courtyard']),
  // new systems
  power: false, blackoutT: 0, instaT: 0, doubleT: 0, dropsThisRound: 0, gouge: false, jinx: false,
  rule: null, weather: 'clear', lightningT: 0, flashK: 0, rainSound: null,
  parts: [], partsHave: 0, crafted: { host: false, guest: false }, skulls: 0, crackedOpen: false,
  relocked: {}, sTraps: {}, boss: null, seen: [true, true], lastKnown: [null, null], noiseT: [0, 0],
  timeline: [], tlT: 0, replay: [], cstats: null, hostDead: false,
};
const P = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), kb: new THREE.Vector3(),
  yaw: 0, pitch: 0, recoilP: 0, grounded: true, crouch: false, eye: 1.65, sprint: false,
  slideT: 0, slideDir: new THREE.Vector3(), mantle: null,
  hp: 100, maxHp: 100, armor: 0, armorTier: 0, points: 500, perks: new Set(), lastHurt: -99,
  weapons: [], cur: 0, fireCd: 0, reloadT: 0, reloadDur: 0, swapT: 0, swapTo: -1, knifeT: 0, knifeHit: false, drinkT: 0, drinkColor: '#fff',
  ads: false, adsK: 0, slowT: 0, stunT: 0, empT: 0, gasK: 0, down: false, downT: 0, invuln: 0,
  plankPts: 0, bob: 0, stepAcc: 0, spreadK: 0, trigger: false, clicked: false, heartT: 0,
  stats: { kills: 0, heads: 0, earned: 0, downs: 0, revives: 0, dmgTaken: 0, shots: 0, hits: 0 },
  // new systems
  frags: 2, tactical: null, melee: 'knife', streak: 0, bleedT: 0, dead: false, reviveK: 0, flash: false, firedT: 0,
};
/** Co-op teammate as seen by the authoritative host (or the host as seen by the guest). */
const G = {
  active: false, pos: new THREE.Vector3(0, 0, 0), yaw: 0, pitch: 0, hp: 100, maxHp: 100, down: false, dead: false,
  weapon: 'm1911', firing: 0, points: 0, kills: 0, avatar: null, lastMsg: 0, slowT: 0,
};
const zombies = [];
const traps = [];
const projectiles = [];
const puddles = [];
const barriers = {};
const doorsOpen = new Set();
const drops = [];       // power-ups on the ground
const gadgets = [];     // turrets + decoys
const grenades = [];    // live frags

// ============================================================================
// Input
// ============================================================================
const keys = {};
let pointerLocked = false;
addEventListener('keydown', (e) => {
  if (!S.running || S.over) return;
  if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ControlLeft', 'ControlRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (!pointerLocked || S.paused) return;
  switch (e.code) {
    case 'KeyR': startReload(); break;
    case 'KeyV': case 'KeyF': startKnife(); break;
    case 'Digit1': swapTo(0); break;
    case 'Digit2': swapTo(1); break;
    case 'Digit3': swapTo(2); break;
    case 'KeyG': throwFrag(); break;
    case 'KeyQ': useTactical(); break;
    case 'KeyL': P.flash = !P.flash; audio.play('click'); break;
    case 'KeyE': interactPress(); break;
    case 'Space': tryJump(); break;
    case 'KeyC': case 'ControlLeft': case 'ControlRight': tryCrouchOrSlide(); break;
    case 'ShiftLeft': case 'ShiftRight': if (P.reloadT > 0) cancelReload(); break;
    default: break;
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('mousedown', (e) => {
  if (!S.running || S.over) return;
  if (!pointerLocked) return;
  if (e.button === 0) { P.trigger = true; P.clicked = true; }
  if (e.button === 2) P.ads = true;
});
addEventListener('mouseup', (e) => { if (e.button === 0) P.trigger = false; if (e.button === 2) P.ads = false; });
addEventListener('contextmenu', (e) => { if (S.running) e.preventDefault(); });
addEventListener('wheel', (e) => {
  if (!S.running || !pointerLocked || S.paused || P.weapons.length < 2) return;
  swapTo((P.cur + (e.deltaY > 0 ? 1 : P.weapons.length - 1)) % P.weapons.length);
}, { passive: true });
function lookDelta(dx, dy) {
  const sens = 0.0022 * settings.sens * (P.adsK > 0.5 ? (curStats()?.scope ? 0.35 : 0.65) : 1);
  P.yaw -= dx * sens;
  P.pitch = clamp(P.pitch - dy * sens * (settings.invert ? -1 : 1), -1.5, 1.5);
  VM.swayX += dx * 0.00025; VM.swayY += dy * 0.00025;
}
addEventListener('mousemove', (e) => {
  if (!pointerLocked || S.paused || !S.running) return;
  lookDelta(e.movementX, e.movementY);
});
renderer.domElement.addEventListener('click', () => { if (S.running && !S.over) lockPointer(); });
function lockPointer() { if (PAD.active) { setPaused(false); return; } const r = renderer.domElement.requestPointerLock(); if (r && r.catch) r.catch(() => { if (performance.now() - padPressT < 600 && S.paused) { setPaused(false); toastFeed('Click the game to use the mouse', '#7cf'); } }); }
let padPressT = -1e9; // a controller can't capture the mouse for a keyboard player, so resuming that way just unpauses
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  if (!S.running || S.over) return;
  if (PAD.active && !pointerLocked) return; // gamepad players don't need the mouse
  setPaused(!pointerLocked);
});
function setPaused(v) {
  if (S.paused === v) return;
  S.paused = v;
  ui.pause.hidden = !v;
  if (!v) { $('#settings').hidden = true; PadFocus.clear(); }
  P.trigger = false; P.ads = false;
  for (const k in keys) keys[k] = false;
  if (!GUEST) net.send({ t: 'pause', v });
}

// ============================================================================
// Gamepad (standard mapping)
// ============================================================================
/** Coop Couch setup ({players:[{device, pad}]}) or null when the game was opened directly. */
const HUB = (() => {
  try {
    const s = JSON.parse(localStorage.getItem('arcade_setup') || 'null');
    return s && Array.isArray(s.players) && params.has('players') ? s : null;
  } catch { return null; }
})();
/** This window's seat: the Nth player on this screen (phones are not on this screen). `?seat=N` overrides; a co-op guest window is seat 1. */
const HUB_SEAT = (() => {
  if (!HUB) return null;
  const local = HUB.players.filter((p) => p.device !== 'phone');
  const i = Number(params.get('seat') || (GUEST ? 1 : 0));
  return local[i] || null;
})();
const PAD = { active: HUB_SEAT?.device === 'pad', prev: [], stick: { x: 0, y: 0 }, sprintLatch: false };
applyHubSetup();
/** The menu on top right now, or null while playing. */
function topMenu() {
  for (const id of ['#settings', '#replay', '#gameover', '#pause', '#guestWait', '#lobby']) { const e = $(id); if (e && !e.hidden) return e; }
  return null;
}
const padStep = padStepper();
/** Controller in menus: every button, toggle, slider and text box of the top menu is reachable. */
function padMenus(menu, b, press, axes, dt) {
  const dir = padStep(b, axes[0], axes[1], dt);
  const typing = PadKeys.isOpen;
  const first = menu === ui.lobby ? document.querySelector('input[name="mode"]:checked') : menu.id === 'settings' ? $('#setFov') : null;
  if (press(0) || press(1) || press(9)) padPressT = performance.now();
  const r = PadFocus.frame(menu, dir, press, first);
  if (typing) return;
  PadFocus.scroll(menu, axes[3], dt);
  if (r === 'back') {
    if (menu.id === 'settings') $('#setClose').click();
    else if (menu.id === 'replay') $('#replayClose').click();
    else if (menu.id === 'pause') lockPointer();
    else if (menu.id === 'gameover') $('#lobbyBtn').click();
    else PadFocus.focus(menu.querySelector('.arcade-back, .to-hub')); // lobby: B jumps to the way out
  } else if (press(9)) {
    if (menu.id === 'pause') lockPointer();
    else if (menu.id === 'settings') $('#setClose').click();
    else if (menu === ui.lobby && !ui.startBtn.disabled) ui.startBtn.click();
  }
}
/** Menus answer to this seat's controller; a keyboard player's window answers to any controller. */
function menuPad(pads) {
  const live = [...pads].filter((p) => p && p.connected);
  if (HUB_SEAT?.device === 'pad') return live.filter((p) => p.index === HUB_SEAT.pad);
  return document.hasFocus() ? live : [];
}
const menuPrev = [];
let menuWas = null, menuAt = 0;
function pollMenus(dt) {
  const menu = topMenu();
  if (!menu) { menuWas = null; return false; }
  const pads = menuPad(navigator.getGamepads ? navigator.getGamepads() : []);
  const b = [], axes = [0, 0, 0, 0];
  for (const p of pads) {
    p.buttons.forEach((q, i) => { if (q.pressed || q.value > 0.5) b[i] = true; });
    for (let i = 0; i < 4; i++) if (Math.abs(p.axes[i] || 0) > Math.abs(axes[i])) axes[i] = p.axes[i];
  }
  if (!menuWas) menuAt = performance.now();
  menuWas = menu;
  const fresh = performance.now() - menuAt < (menu.id === 'gameover' ? 900 : 60); // a button still held from the game must not click the menu
  const press = (i) => !!b[i] && !menuPrev[i] && !fresh;
  const used = b.some(Boolean) || Math.abs(axes[0]) > 0.5 || Math.abs(axes[1]) > 0.5 || Math.abs(axes[3]) > 0.3;
  if (used && !HUB_SEAT) PAD.active = true;
  if (used || PadKeys.isOpen || PadFocus.cur) padMenus(menu, b, press, axes, dt);
  menuPrev.length = 0; b.forEach((v, i) => { menuPrev[i] = v; });
  PAD.prev = b.slice(); // and the button that closed the menu must not fire a gun
  return true;
}
addEventListener('gamepadconnected', (e) => { toastFeed(`Controller connected: ${e.gamepad.id.slice(0, 32)}`, '#7cf'); });
function pollGamepad(dt) {
  if (pollMenus(dt)) return;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  // Use the controller the Arcade hub assigned to this player; keyboard players ignore pads.
  let gp;
  const seat = HUB_SEAT;
  if (seat && seat.device === 'kbm') { PAD.active = false; return; }
  if (seat && seat.device === 'pad') gp = [...pads].find((p) => p && p.connected && p.index === seat.pad);
  if (!gp && !seat) gp = [...pads].find((p) => p && p.connected);
  // A controller seat stays a controller seat even before the browser shows the pad (it appears after the first button press).
  if (!gp) { if (seat?.device !== 'pad') PAD.active = false; return; }
  const b = gp.buttons.map((x) => x.pressed || x.value > 0.5);
  const was = (i) => PAD.prev[i];
  const press = (i) => b[i] && !was(i);
  const ax = (i) => { const v = gp.axes[i] || 0; return Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85; };
  if (b.some(Boolean) || Math.abs(ax(0)) + Math.abs(ax(1)) + Math.abs(ax(2)) + Math.abs(ax(3)) > 0) PAD.active = true;
  if (!PAD.active || !S.running || S.over) { PAD.prev = b; return; }
  if (press(9)) setPaused(!S.paused); // Start
  if (S.paused) { PAD.prev = b; return; }
  PAD.stick.x = ax(0); PAD.stick.y = ax(1);
  const lx = ax(2), ly = ax(3);
  const look = 900 * dt;
  lookDelta(Math.sign(lx) * lx * lx * look * 1.6, Math.sign(ly) * ly * ly * look);
  P.ads = b[6];
  if (b[7] && !was(7)) P.clicked = true;
  P.trigger = b[7];
  if (press(0)) tryJump();
  if (press(1)) tryCrouchOrSlide();
  if (press(2)) { if (!activeInteract && !nearbyBarrier() && !reviveTarget()) startReload(); else interactPress(); }
  keys.PadE = b[2]; // hold X to rebuild / revive
  if (press(3)) swapTo((P.cur + 1) % Math.max(1, P.weapons.length));
  if (press(4)) useTactical();
  if (press(5)) throwFrag();
  if (press(10)) PAD.sprintLatch = !PAD.sprintLatch;
  if (press(11)) startKnife();
  if (press(12)) { P.flash = !P.flash; audio.play('click'); }
  if (Math.hypot(PAD.stick.x, PAD.stick.y) < 0.3) PAD.sprintLatch = false;
  PAD.prev = b;
}
addEventListener('beforeunload', (e) => { if (S.running && !S.over && !leaving) { e.preventDefault(); e.returnValue = ''; } });

// ============================================================================
// World init (procedural textures take a moment, so do it after first paint)
// ============================================================================
function initWorld() {
  T = buildTextureLibrary();
  world = buildWorld(scene, T);
  ZF = makeZombieFactory(T);
  for (const b of staticBlockers()) blockers.push({ ...b, active: true });
  for (const d of DOORS) { const b = { ...d, tag: 'door', active: true }; doorBlock[d.id] = b; blockers.push(b); }
  // subway ceilings (stop bullets, ignored by nav), cracked shortcut wall
  for (const { x } of STATIONS) {
    blockers.push({ x1: x - 12.5, x2: x + 12.5, z1: 35.7, z2: 46.3, y1: 0.2, y2: 0.6, tag: 'ceiling', active: true });
    blockers.push({ x1: x - 2.6, x2: x + 2.6, z1: 30, z2: 36, y1: 1.4, y2: 1.65, tag: 'ceiling', active: true });
  }
  blockers.push({ x1: TUNNEL.x1, x2: TUNNEL.x2, z1: 45.7, z2: TUNNEL.z2 + 0.4, y1: 0.2, y2: 0.6, tag: 'ceiling', active: true });
  initTrain();
  crackedBlock = { ...CRACKED_WALL, tag: 'cracked', active: true }; blockers.push(crackedBlock);
  for (const l of LANES) barriers[l.id] = { lane: l, planks: PLANKS, repairT: 0 };
  G.avatar = buildSurvivor(GUEST ? 0x4a6a3a : 0x3a4a7a); G.avatar.root.visible = false; scene.add(G.avatar.root);
  initNav();
  initViewmodel();
  initFx();
  initInteractables();
  placeBox(0);
  world.setPower(false);
  worldReady = true;
  refreshLobby();
  ui.lobby.classList.add('ready');
  if (GUEST) { ui.lobby.hidden = true; ui.guestWait.hidden = false; }
}
let crackedBlock = null;

// ============================================================================
// Collision helpers
// ============================================================================
const STEP = 0.4;
function collideCircle(p, r, feetY, height, ignoreWindows = false) {
  for (let it = 0; it < 2; it++) {
    for (const b of blockers) {
      if (!b.active) continue;
      if (ignoreWindows && b.tag === 'window') continue;
      if (b.y2 <= feetY + STEP || b.y1 >= feetY + height) continue;
      if (p.x < b.x1 - r - 0.1 || p.x > b.x2 + r + 0.1 || p.z < b.z1 - r - 0.1 || p.z > b.z2 + r + 0.1) continue;
      const cx = clamp(p.x, b.x1, b.x2), cz = clamp(p.z, b.z1, b.z2);
      const dx = p.x - cx, dz = p.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2);
        p.x += (dx / d) * (r - d); p.z += (dz / d) * (r - d);
      } else {
        const pen = [p.x - b.x1 + r, b.x2 - p.x + r, p.z - b.z1 + r, b.z2 - p.z + r];
        const m = Math.min(...pen);
        if (m === pen[0]) p.x = b.x1 - r; else if (m === pen[1]) p.x = b.x2 + r; else if (m === pen[2]) p.z = b.z1 - r; else p.z = b.z2 + r;
      }
    }
  }
}
function floorAt(x, z, feetY, r = 0.25) {
  let g = groundHeight(x, z);
  for (const b of blockers) {
    if (!b.active || b.tag === 'window') continue;
    if (b.y2 > feetY + STEP + 0.05) continue;
    if (x < b.x1 - r || x > b.x2 + r || z < b.z1 - r || z > b.z2 + r) continue;
    if (b.y2 > g) g = b.y2;
  }
  return g;
}
function rayAABB(o, d, b, maxT) {
  let tmin = 0, tmax = maxT;
  const mins = [b.x1, b.y1, b.z1], maxs = [b.x2, b.y2, b.z2], os = [o.x, o.y, o.z], ds = [d.x, d.y, d.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(ds[i]) < 1e-9) { if (os[i] < mins[i] || os[i] > maxs[i]) return -1; continue; }
    let t1 = (mins[i] - os[i]) / ds[i], t2 = (maxs[i] - os[i]) / ds[i];
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
    if (tmin > tmax) return -1;
  }
  return tmin;
}
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const h = b * b - cc;
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : -1;
}
function worldRayHit(o, d, maxT) {
  let best = maxT;
  for (const b of blockers) {
    if (!b.active || b.tag === 'window') continue;
    const t = rayAABB(o, d, b, best);
    if (t >= 0 && t < best) best = t;
  }
  if (d.y < -1e-4) {
    const gy = groundHeight(o.x, o.z);
    const t = (o.y - gy) / -d.y;
    if (t > 0 && t < best) {
      const hx = o.x + d.x * t, hz = o.z + d.z * t;
      if (Math.abs(groundHeight(hx, hz) - gy) < 0.5) best = t;
    }
  }
  return best;
}

// ============================================================================
// Navigation: grid + Dijkstra flow field toward the survivor
// ============================================================================
const NAV = { x0: -80, z0: -48, cs: 0.5, w: 0, h: 0, blocked: null, dist: null, dist2: null, hi: null, hk: null, hs: 0, timer: 0, lastKey: '', dirty: true, goal: null };
function initNav() {
  NAV.w = Math.ceil((86 - NAV.x0) / NAV.cs);
  NAV.h = Math.ceil((54 - NAV.z0) / NAV.cs);
  const n = NAV.w * NAV.h;
  NAV.blocked = new Uint8Array(n);
  NAV.dist = new Float32Array(n);
  NAV.dist2 = new Float32Array(n).fill(1e9); // Overlord waypoint field
  NAV.hi = new Int32Array(n * 8);
  NAV.hk = new Float32Array(n * 8);
  rebuildNav();
}
function rebuildNav() {
  // paint the zones open, then every solid thing shut (cell centres inside the box)
  const { x0, z0, cs, w, h, blocked } = NAV;
  const paint = (x1, z1, x2, z2, v) => {
    const i1 = Math.max(0, Math.ceil((x1 - x0) / cs - 0.5)), i2 = Math.min(w - 1, Math.floor((x2 - x0) / cs - 0.5));
    const j1 = Math.max(0, Math.ceil((z1 - z0) / cs - 0.5)), j2 = Math.min(h - 1, Math.floor((z2 - z0) / cs - 0.5));
    for (let j = j1; j <= j2; j++) if (i2 >= i1) blocked.fill(v, j * w + i1, j * w + i2 + 1);
  };
  blocked.fill(1);
  for (const zn of Object.values(ZONES)) for (const r of zn.rects) paint(r[0], r[1], r[2], r[3], 0);
  for (const b of blockers) if (b.active && b.tag !== 'ceiling' && !b.nonav) paint(b.x1 - 0.3, b.z1 - 0.3, b.x2 + 0.3, b.z2 + 0.3, 1);
  NAV.dirty = true;
  if (NAV.goal) computeField([NAV.goal], NAV.dist2);
}
function navIdx(x, z) {
  const i = Math.floor((x - NAV.x0) / NAV.cs), j = Math.floor((z - NAV.z0) / NAV.cs);
  if (i < 0 || j < 0 || i >= NAV.w || j >= NAV.h) return -1;
  return j * NAV.w + i;
}
function nearestOpen(x, z) {
  const i0 = Math.floor((x - NAV.x0) / NAV.cs), j0 = Math.floor((z - NAV.z0) / NAV.cs);
  for (let r = 1; r < 8; r++) {
    let best = -1, bd = 1e9;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= NAV.w || j >= NAV.h) continue;
      const k = j * NAV.w + i;
      if (NAV.blocked[k]) continue;
      const d = di * di + dj * dj;
      if (d < bd) { bd = d; best = k; }
    }
    if (best >= 0) return best;
  }
  return -1;
}
function heapPush(i, k) {
  let n = NAV.hs++;
  NAV.hi[n] = i; NAV.hk[n] = k;
  while (n > 0) {
    const p = (n - 1) >> 1;
    if (NAV.hk[p] <= NAV.hk[n]) break;
    [NAV.hi[p], NAV.hi[n]] = [NAV.hi[n], NAV.hi[p]]; [NAV.hk[p], NAV.hk[n]] = [NAV.hk[n], NAV.hk[p]];
    n = p;
  }
}
function heapPop() {
  const top = NAV.hi[0];
  NAV.hs--;
  NAV.hi[0] = NAV.hi[NAV.hs]; NAV.hk[0] = NAV.hk[NAV.hs];
  let n = 0;
  for (;;) {
    const l = n * 2 + 1, r = l + 1; let m = n;
    if (l < NAV.hs && NAV.hk[l] < NAV.hk[m]) m = l;
    if (r < NAV.hs && NAV.hk[r] < NAV.hk[m]) m = r;
    if (m === n) break;
    [NAV.hi[m], NAV.hi[n]] = [NAV.hi[n], NAV.hi[m]]; [NAV.hk[m], NAV.hk[n]] = [NAV.hk[n], NAV.hk[m]];
    n = m;
  }
  return top;
}
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
/** Flow field toward the closest live target (survivors, decoys). Multi-source Dijkstra. */
function computeFlow() {
  const goals = targets().map((t) => [t.x, t.z]);
  if (!goals.length) return;
  const cells = goals.map(([x, z]) => { let c = navIdx(x, z); if (c < 0 || NAV.blocked[c]) c = nearestOpen(x, z); return c; }).filter((c) => c >= 0);
  const key = cells.join(',');
  if (key === NAV.lastKey && !NAV.dirty) return;
  NAV.lastKey = key; NAV.dirty = false;
  computeField(goals, NAV.dist);
}
function computeField(goals, dist) {
  const { w, h, blocked } = NAV;
  dist.fill(1e9);
  NAV.hs = 0;
  for (const [x, z] of goals) {
    let s = navIdx(x, z);
    if (s < 0 || blocked[s]) s = nearestOpen(x, z);
    if (s < 0) continue;
    dist[s] = 0; heapPush(s, 0);
  }
  while (NAV.hs > 0) {
    const c = heapPop();
    const d = dist[c];
    const ci = c % w, cj = (c / w) | 0;
    for (const [dx, dz, cost] of DIRS) {
      const ni = ci + dx, nj = cj + dz;
      if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
      const n = nj * w + ni;
      if (blocked[n]) continue;
      if (dx && dz && (blocked[cj * w + ni] || blocked[nj * w + ci])) continue;
      const nd = d + cost;
      if (nd < dist[n]) { dist[n] = nd; heapPush(n, nd); }
    }
  }
}
function bestNeighbor(c, dist = NAV.dist) {
  const { w, h, blocked } = NAV;
  const ci = c % w, cj = (c / w) | 0;
  let best = -1, bd = dist[c];
  for (const [dx, dz] of DIRS) {
    const ni = ci + dx, nj = cj + dz;
    if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
    const n = nj * w + ni;
    if (blocked[n]) continue;
    if (dx && dz && (blocked[cj * w + ni] || blocked[nj * w + ci])) continue;
    if (dist[n] < bd) { bd = dist[n]; best = n; }
  }
  return best;
}
const _flow = { x: 0, z: 0 };
function flowDir(x, z, dist = NAV.dist) {
  let c = navIdx(x, z);
  if (c < 0) return null;
  if (NAV.blocked[c] || dist[c] >= 1e9) { c = nearestOpen(x, z); if (c < 0) return null; }
  let n1 = bestNeighbor(c, dist);
  if (n1 < 0) {
    if (dist[c] === 0) return null;
    n1 = c;
  }
  const n2 = bestNeighbor(n1, dist);
  const t = n2 >= 0 ? n2 : n1;
  const tx = NAV.x0 + ((t % NAV.w) + 0.5) * NAV.cs, tz = NAV.z0 + (((t / NAV.w) | 0) + 0.5) * NAV.cs;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1;
  _flow.x = dx / d; _flow.z = dz / d;
  return _flow;
}
function navLOS(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.ceil(d / 0.35);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const c = navIdx(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t);
    if (c < 0 || NAV.blocked[c]) return false;
  }
  return true;
}

// ============================================================================
// Viewmodel
// ============================================================================
const VM = { root: new THREE.Object3D(), holder: new THREE.Object3D(), pivot: new THREE.Object3D(), gun: null, cache: {}, knife: null, bottle: null, flash: null, flashT: 0, kick: 0, kickR: 0, swayX: 0, swayY: 0, light: null };
const ADS_Y = { pistol: 0.05, dmr: 0.045, dbl: 0.04, pump: 0.045, smg: 0.057, ar: 0.083, lmg: 0.055, sniper: 0.08, ray: 0.07, tesla: 0.115, cryo: 0.07, revolver: 0.072, ak: 0.068, auto12: 0.082, minigun: 0.115, launcher: 0.1, xbow: 0.102, flamer: 0.075, vortex: 0.1 };
function initViewmodel() {
  vmScene.add(VM.root);
  VM.root.add(VM.holder); VM.holder.add(VM.pivot);
  vmScene.add(new THREE.HemisphereLight(0x9aaacc, 0x2a2420, 1.1));
  const key = new THREE.DirectionalLight(0xfff2e0, 1.4); key.position.set(-1, 2, 1); VM.root.add(key);
  key.target = new THREE.Object3D(); key.target.position.set(0.3, -0.5, -1); VM.root.add(key.target);
  VM.light = new THREE.PointLight(0xffaa55, 0, 4, 2); VM.light.position.set(0.1, 0, -0.6); VM.root.add(VM.light);
  const std = (t, extra) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, ...extra });
  vmMats = {
    metal: std(T.gunmetal, { metalness: 0.85 }),
    polymer: std(T.polymer, { metalness: 0.2 }),
    wood: std(T.wood, { color: 0xc09070 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc89040, metalness: 0.9, roughness: 0.3 }),
    blade: new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 1, roughness: 0.15 }),
    glowG: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3.5, 0.8), toneMapped: false }),
    glowB: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.2, 4.5), toneMapped: false }),
    glass: new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.35, metalness: 0.2, roughness: 0.05 }),
    rayRed: new THREE.MeshStandardMaterial({ color: 0xa02020, metalness: 0.7, roughness: 0.35 }),
    camo: world.mats.camo,
    ice: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, metalness: 0.3, roughness: 0.2, emissive: 0x103050 }),
    glowV: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 4.5), toneMapped: false }),
    glowC: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.8, 4.5), toneMapped: false }),
    glove: new THREE.MeshStandardMaterial({ color: 0x2a2a26, roughness: 0.9, normalMap: T.clothDark.normalMap }),
    sleeve: new THREE.MeshStandardMaterial({ map: T.clothDark.map, normalMap: T.clothDark.normalMap, color: 0x5a6048, roughness: 1 }),
  };
  // arms (fixed relative to holder)
  const arm = (x1, y1, z1, x2, y2, z2) => {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, len, 8), vmMats.sleeve);
    m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    m.lookAt(new THREE.Vector3(x2, y2, z2)); m.rotateX(Math.PI / 2);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), vmMats.glove); glove.position.set(x1, y1, z1);
    const g = new THREE.Group(); g.add(m, glove); return g;
  };
  VM.arms = new THREE.Group();
  VM.arms.add(arm(0, -0.07, 0.07, 0.12, -0.28, 0.5));
  VM.arms.add(arm(-0.01, -0.03, -0.17, -0.22, -0.3, 0.2));
  VM.pivot.add(VM.arms);
  VM.knifeBasic = buildKnifeModel(vmMats);
  VM.bowie = buildKnifeModel(vmMats, true);
  VM.knifeBasic.visible = VM.bowie.visible = false;
  VM.root.add(VM.knifeBasic, VM.bowie);
  VM.knife = VM.knifeBasic;
  // frag in hand
  VM.frag = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.7, metalness: 0.3 }));
  VM.frag.visible = false; VM.root.add(VM.frag);
  VM.bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.16, 10), new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0x330000, transparent: true, opacity: 0.85, roughness: 0.1 }));
  VM.bottle.visible = false; VM.root.add(VM.bottle);
  // muzzle flash
  const flashTex = drawTexture(128, 128, (x, w) => {
    const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,200,90,0.9)'); g.addColorStop(1, 'rgba(255,90,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
    x.strokeStyle = 'rgba(255,230,160,0.9)'; x.lineWidth = 6;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; x.beginPath(); x.moveTo(w / 2, w / 2); x.lineTo(w / 2 + Math.cos(a) * w / 2, w / 2 + Math.sin(a) * w / 2); x.stroke(); }
  });
  const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(3, 2.6, 2), side: THREE.DoubleSide });
  VM.flash = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), flashMat);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.32), flashMat); f2.rotation.y = Math.PI / 2; f2.position.z = -0.12;
  const f3 = f2.clone(); f3.rotation.set(0, Math.PI / 2, Math.PI / 2);
  VM.flash.add(f1, f2, f3); VM.flash.visible = false;
}
function equipModel() {
  if (VM.gun) VM.pivot.remove(VM.gun.group);
  const w = P.weapons[P.cur];
  if (!w) { VM.gun = null; return; }
  const key = `${w.id}|${w.pap}`;
  if (!VM.cache[key]) {
    const m = buildWeaponModel(w.id, vmMats, w.pap);
    m.magBase = m.mag ? m.mag.position.clone() : null;
    VM.cache[key] = m;
  }
  VM.gun = VM.cache[key];
  VM.pivot.add(VM.gun.group);
  VM.gun.muzzle.add(VM.flash);
}
function curW() { return P.weapons[P.cur] || null; }
function curStats() { const w = curW(); return w ? w.stats : null; }

function updateViewmodel(dt) {
  VM.root.position.copy(camera.position);
  VM.root.quaternion.copy(camera.quaternion);
  const st = curStats();
  const w = curW();
  const moving = Math.hypot(P.vel.x, P.vel.z);
  // ADS blend
  const wantAds = P.ads && !P.sprint && P.reloadT <= 0 && P.knifeT <= 0 && P.drinkT <= 0 && P.swapT <= 0 && !!w && !P.down;
  P.adsK = damp(P.adsK, wantAds ? 1 : 0, 14, dt);
  const ay = st ? ADS_Y[WEAPONS[w.id].model] || 0.06 : 0.06;
  const hip = new THREE.Vector3(0.17, -0.17, -0.33);
  const ads = new THREE.Vector3(0, -ay, -0.24);
  const base = hip.lerp(ads, P.adsK);
  // bob + sway
  const bobAmt = (P.grounded ? Math.min(1, moving / 5) : 0) * (1 - P.adsK * 0.85);
  const bx = Math.cos(P.bob) * 0.012 * bobAmt, by = Math.abs(Math.sin(P.bob)) * 0.014 * bobAmt;
  VM.swayX = damp(VM.swayX, 0, 8, dt); VM.swayY = damp(VM.swayY, 0, 8, dt);
  VM.holder.position.set(base.x + bx - VM.swayX * (1 - P.adsK * 0.8), base.y - by + VM.swayY * (1 - P.adsK * 0.8), base.z);
  // sprint pose
  const sprintK = P.sprint && P.reloadT <= 0 ? 1 : 0;
  VM.holder.userData.sk = damp(VM.holder.userData.sk || 0, sprintK, 10, dt);
  const sk = VM.holder.userData.sk;
  // recoil spring
  VM.kick = damp(VM.kick, 0, 14, dt); VM.kickR = damp(VM.kickR, 0, 12, dt);
  // reload / swap / knife / drink offsets
  let rx = 0, rz = 0, ry = 0, oy = 0, oz = 0;
  if (P.reloadT > 0 && w) {
    const p = 1 - P.reloadT / P.reloadDur;
    const k = Math.sin(Math.min(1, p * 1.15) * Math.PI);
    rx = -0.35 * k; rz = 0.55 * k; oy = -0.05 * k;
    if (VM.gun && VM.gun.mag && VM.gun.magBase) {
      const m = p < 0.5 ? Math.min(1, p / 0.25) : Math.max(0, 1 - (p - 0.5) / 0.3);
      VM.gun.mag.position.set(VM.gun.magBase.x, VM.gun.magBase.y - 0.18 * m, VM.gun.magBase.z + 0.05 * m);
    }
  } else if (VM.gun && VM.gun.mag && VM.gun.magBase) VM.gun.mag.position.copy(VM.gun.magBase);
  if (P.swapT > 0) { const k = Math.sin((P.swapT / 0.45) * Math.PI); oy -= 0.3 * k; rx -= 0.6 * k; }
  if (P.drinkT > 0 || P.knifeT > 0 || P.down || P.throwT > 0) { oy -= 0.35; }
  if (P.throwT > 0) {
    VM.frag.visible = true;
    const p = 1 - P.throwT / 0.5;
    VM.frag.position.set(0.18 - p * 0.1, -0.15 + Math.sin(p * Math.PI) * 0.2, -0.3 - p * 0.3);
  } else VM.frag.visible = false;
  VM.knife.visible = false;
  VM.knife = P.melee === 'bowie' ? VM.bowie : VM.knifeBasic;
  VM.pivot.position.set(0, oy, VM.kick + oz);
  VM.pivot.rotation.set(VM.kickR + rx - sk * 0.25, ry + sk * 0.55, rz + sk * 0.2);
  VM.pivot.visible = !!w && !(st && st.scope && P.adsK > 0.85);
  if (VM.gun?.group.userData.spinner) VM.gun.group.userData.spinner.rotation.z += (P.spinK || 0) * 60 * dt;
  // knife swing
  if (P.knifeT > 0) {
    VM.knife.visible = true;
    const p = 1 - P.knifeT / 0.45;
    VM.knife.position.set(0.28 - p * 0.45, -0.16 + Math.sin(p * Math.PI) * 0.06, -0.3 - Math.sin(p * Math.PI) * 0.2);
    VM.knife.rotation.set(-0.2, 0.9 - p * 1.8, -1.2 + p * 0.6);
  } else VM.knife.visible = false;
  // perk bottle
  if (P.drinkT > 0) {
    VM.bottle.visible = true;
    const p = 1 - P.drinkT / 1.6;
    const up = Math.sin(Math.min(1, p * 1.4) * Math.PI);
    VM.bottle.position.set(0.02, -0.12 + up * 0.13, -0.22);
    VM.bottle.rotation.set(1.4 * up, 0, 0.2);
    VM.bottle.material.color.set(P.drinkColor);
  } else VM.bottle.visible = false;
  // flash
  if (VM.flashT > 0) { VM.flashT -= dt; VM.flash.visible = true; VM.flash.rotation.z = Math.random() * 6; const s = 0.7 + Math.random() * 0.6; VM.flash.scale.setScalar(s * (w && w.pap ? 1.4 : 1)); }
  else VM.flash.visible = false;
  VM.light.intensity = VM.flashT > 0 ? 6 : 0;
}

// ============================================================================
// FX: particles, tracers, arcs, smoke sprites, ash
// ============================================================================
class Particles {
  constructor(cap, size, tex, blending, opacity = 1) {
    this.cap = cap; this.i = 0;
    this.pos = new Float32Array(cap * 3).fill(-9999);
    this.col = new Float32Array(cap * 3);
    this.base = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending, opacity, sizeAttenuation: true });
    this.pts = new THREE.Points(g, this.mat);
    this.pts.frustumCulled = false;
    this.additive = blending === THREE.AdditiveBlending;
    scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, c, life, grav) {
    const i = this.i; this.i = (i + 1) % this.cap;
    const o = i * 3;
    this.pos[o] = x; this.pos[o + 1] = y; this.pos[o + 2] = z;
    this.vel[o] = vx; this.vel[o + 1] = vy; this.vel[o + 2] = vz;
    this.base[o] = c.r; this.base[o + 1] = c.g; this.base[o + 2] = c.b;
    this.life[i] = this.max[i] = life; this.grav[i] = grav;
  }
  burst(p, n, speed, color, life, grav = 9, dir = null, spread = 1) {
    for (let k = 0; k < n; k++) {
      let vx = rand(-1, 1), vy = rand(-0.2, 1), vz = rand(-1, 1);
      if (dir) { vx = dir.x + rand(-spread, spread); vy = dir.y + rand(-spread, spread) + 0.3; vz = dir.z + rand(-spread, spread); }
      const s = speed * rand(0.3, 1);
      this.emit(p.x, p.y, p.z, vx * s, vy * s, vz * s, color, life * rand(0.6, 1.2), grav);
    }
  }
  update(dt) {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      const o = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[o + 1] = -9999; continue; }
      this.vel[o + 1] -= this.grav[i] * dt;
      this.pos[o] += this.vel[o] * dt; this.pos[o + 1] += this.vel[o + 1] * dt; this.pos[o + 2] += this.vel[o + 2] * dt;
      const k = this.additive ? this.life[i] / this.max[i] : 1;
      this.col[o] = this.base[o] * k; this.col[o + 1] = this.base[o + 1] * k; this.col[o + 2] = this.base[o + 2] * k;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); this.pos.fill(-9999); }
}
const C = (r, g, b) => ({ r, g, b });
const COL = { blood: C(0.35, 0.02, 0.02), spark: C(3, 1.8, 0.6), green: C(0.6, 3, 0.6), blue: C(0.7, 1.6, 3.5), purple: C(2, 0.6, 3), orange: C(3, 1.2, 0.3), dust: C(0.5, 0.48, 0.45), white: C(2, 2, 2) };

function initFx() {
  fx.blood = new Particles(900, 0.09, T.dot, THREE.NormalBlending);
  fx.glow = new Particles(1400, 0.12, T.dot, THREE.AdditiveBlending);
  fx.dust = new Particles(300, 0.3, T.smoke, THREE.NormalBlending, 0.5);
  // ash / embers drifting around the camera
  const n = 420;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-25, 25); pos[i * 3 + 1] = rand(0, 14); pos[i * 3 + 2] = rand(-25, 25); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fx.ash = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.05, color: 0x9a9a9a, map: T.dot, transparent: true, depthWrite: false, opacity: 0.7 }));
  fx.ash.frustumCulled = false;
  scene.add(fx.ash);
  // tracers
  fx.tracers = [];
  const tm = new THREE.LineBasicMaterial({ color: new THREE.Color(3, 2.4, 1.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  for (let i = 0; i < 24; i++) {
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const l = new THREE.Line(lg, tm.clone()); l.visible = false; l.frustumCulled = false; scene.add(l); fx.tracers.push({ l, t: 0 });
  }
  // tesla / shock arcs
  fx.arcs = [];
  for (let i = 0; i < 16; i++) {
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    const l = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(1.5, 2.5, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    l.visible = false; l.frustumCulled = false; scene.add(l); fx.arcs.push({ l, t: 0 });
  }
  // explosion flash light (always present → no shader recompiles)
  fx.boom = new THREE.PointLight(0xff9040, 0, 18, 2); scene.add(fx.boom); fx.boomT = 0;
  fx.muzzle = new THREE.PointLight(0xffb060, 0, 9, 2); scene.add(fx.muzzle);
  // smoke sprite pool
  fx.smoke = [];
  for (let i = 0; i < 40; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.smoke, color: 0x555555, transparent: true, opacity: 0, depthWrite: false }));
    sp.visible = false; scene.add(sp); fx.smoke.push({ sp, t: 0, life: 1, vy: 0, grow: 1 });
  }
  // shock-wave ring
  fx.rings = [];
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.5, 0.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); fx.rings.push({ r, t: 0, size: 5 });
  }
  // projectile visuals
  fx.projGeo = new THREE.SphereGeometry(0.12, 10, 8);
  fx.projRay = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 5, 1), toneMapped: false });
  fx.projRayPap = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1, 3), toneMapped: false });
  fx.projAcid = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3, 0.3), toneMapped: false });
  fx.puddleMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.4, 0.1), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  fx.projCryo = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.2, 5), toneMapped: false });
  fx.projShell = new THREE.MeshStandardMaterial({ color: 0xc89040, metalness: 0.8, roughness: 0.35, emissive: 0x401800 });
  fx.projBolt = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 5, 1), toneMapped: false });
  fx.projVortex = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.6, 5), toneMapped: false });
  fx.fragGeo = new THREE.SphereGeometry(0.07, 10, 8);
  fx.fragMat = new THREE.MeshStandardMaterial({ color: 0x3a4a2a, roughness: 0.7, metalness: 0.3 });
  // rain streaks
  const rn = 1400;
  const rp = new Float32Array(rn * 6);
  for (let i = 0; i < rn; i++) { const x = rand(-22, 22), y = rand(0, 18), z = rand(-22, 22); rp.set([x, y, z, x + 0.03, y - 0.45, z + 0.02], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  fx.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x8faac8, transparent: true, opacity: 0.35, depthWrite: false }));
  fx.rain.frustumCulled = false; fx.rain.visible = false; scene.add(fx.rain);
}
function tracer(a, b, color) {
  const t = fx.tracers.find((x) => x.t <= 0) || fx.tracers[0];
  const p = t.l.geometry.attributes.position.array;
  p[0] = a.x; p[1] = a.y; p[2] = a.z; p[3] = b.x; p[4] = b.y; p[5] = b.z;
  t.l.geometry.attributes.position.needsUpdate = true;
  if (color) t.l.material.color.copy(color); else t.l.material.color.setRGB(3, 2.4, 1.2);
  t.l.visible = true; t.t = 0.06;
}
function arc(a, b, life = 0.22) {
  const t = fx.arcs.find((x) => x.t <= 0) || fx.arcs[0];
  const p = t.l.geometry.attributes.position.array;
  for (let i = 0; i < 16; i++) {
    const k = i / 15;
    const j = i === 0 || i === 15 ? 0 : 0.35;
    p[i * 3] = lerp(a.x, b.x, k) + rand(-j, j); p[i * 3 + 1] = lerp(a.y, b.y, k) + rand(-j, j); p[i * 3 + 2] = lerp(a.z, b.z, k) + rand(-j, j);
  }
  t.l.geometry.attributes.position.needsUpdate = true;
  t.l.visible = true; t.t = life;
}
function smokePuff(p, color, size, life, vy = 0.6, opacity = 0.6) {
  const s = fx.smoke.find((x) => x.t <= 0) || fx.smoke[0];
  s.sp.position.copy(p); s.sp.material.color.set(color); s.sp.scale.setScalar(size);
  s.t = s.life = life; s.vy = vy; s.grow = size; s.op = opacity; s.sp.visible = true;
}
function ring(p, size, color) {
  const r = fx.rings.find((x) => x.t <= 0) || fx.rings[0];
  r.r.position.set(p.x, p.y + 0.05, p.z); r.t = 0.5; r.size = size; r.r.visible = true;
  r.r.material.color.copy(color);
}
function updateFx(dt) {
  fx.blood.update(dt); fx.glow.update(dt); fx.dust.update(dt);
  for (const t of fx.tracers) if (t.t > 0) { t.t -= dt; if (t.t <= 0) t.l.visible = false; }
  for (const t of fx.arcs) if (t.t > 0) {
    t.t -= dt;
    if (t.t <= 0) t.l.visible = false;
    else { const p = t.l.geometry.attributes.position.array; for (let i = 3; i < 45; i++) p[i] += rand(-0.04, 0.04); t.l.geometry.attributes.position.needsUpdate = true; }
  }
  for (const s of fx.smoke) if (s.t > 0) {
    s.t -= dt;
    if (s.t <= 0) { s.sp.visible = false; continue; }
    const k = s.t / s.life;
    s.sp.position.y += s.vy * dt;
    s.sp.scale.setScalar(s.grow * (1.6 - k * 0.6));
    s.sp.material.opacity = s.op * Math.min(1, k * 2);
  }
  for (const r of fx.rings) if (r.t > 0) {
    r.t -= dt; if (r.t <= 0) { r.r.visible = false; continue; }
    const k = 1 - r.t / 0.5; r.r.scale.setScalar(0.5 + k * r.size); r.r.material.opacity = 1 - k;
  }
  if (fx.boomT > 0) { fx.boomT -= dt; fx.boom.intensity = Math.max(0, fx.boomT) * 120; } else fx.boom.intensity = 0;
  fx.muzzle.intensity = VM.flashT > 0 ? 8 : 0;
  // ash follows camera, wraps around
  const ap = fx.ash.geometry.attributes.position.array;
  for (let i = 0; i < ap.length; i += 3) {
    ap[i] += (0.25 + Math.sin(S.time * 0.3 + i) * 0.2) * dt; ap[i + 1] -= 0.35 * dt; ap[i + 2] += 0.12 * dt;
    if (ap[i + 1] < P.pos.y - 1) ap[i + 1] += 15;
    if (ap[i] - P.pos.x > 25) ap[i] -= 50; else if (ap[i] - P.pos.x < -25) ap[i] += 50;
    if (ap[i + 2] - P.pos.z > 25) ap[i + 2] -= 50; else if (ap[i + 2] - P.pos.z < -25) ap[i + 2] += 50;
  }
  fx.ash.geometry.attributes.position.needsUpdate = true;
  // rain follows the camera (hidden underground)
  const raining = S.running && (S.weather === 'rain' || S.weather === 'storm') && P.pos.y > -1;
  fx.rain.visible = raining;
  if (raining) {
    const rp = fx.rain.geometry.attributes.position.array;
    const fall = (S.weather === 'storm' ? 26 : 19) * dt;
    for (let i = 0; i < rp.length; i += 6) {
      rp[i + 1] -= fall; rp[i + 4] -= fall;
      if (rp[i + 1] < P.pos.y - 2) { const x = P.pos.x + rand(-22, 22), z = P.pos.z + rand(-22, 22), y = P.pos.y + rand(10, 18); rp[i] = x; rp[i + 1] = y; rp[i + 2] = z; rp[i + 3] = x + 0.04; rp[i + 4] = y - 0.5; rp[i + 5] = z + 0.03; }
    }
    fx.rain.geometry.attributes.position.needsUpdate = true;
  }
}
function explosionFx(p, radius, color = COL.orange) {
  fx.glow.burst(p, 70, 12, color, 0.8, 6);
  fx.glow.burst(p, 30, 5, COL.white, 0.3, 2);
  for (let i = 0; i < 6; i++) smokePuff(new THREE.Vector3(p.x + rand(-1, 1), p.y + rand(0, 1), p.z + rand(-1, 1)), 0x333333, rand(2, 3.5), rand(1.6, 2.6), 1.2, 0.7);
  fx.boom.position.set(p.x, p.y + 1, p.z); fx.boomT = 0.35;
  ring(p, radius * 1.1, new THREE.Color(3, 1.4, 0.4));
}

// ============================================================================
// HUD helpers
// ============================================================================
function popup(text, color = '#ffe28a', big = false) {
  const el = document.createElement('div');
  el.className = `pop${big ? ' big' : ''}`;
  el.textContent = text; el.style.color = color;
  el.style.left = `${50 + rand(-4, 6)}%`; el.style.top = `${46 + rand(-3, 3)}%`;
  ui.popups.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function pointsPop(text, color) {
  const el = document.createElement('div');
  el.className = 'ppop'; el.textContent = text; el.style.color = color;
  ui.points.parentElement.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}
let hitTimer = 0;
function hitmarker(kill, head) {
  ui.hit.className = `show${kill ? ' kill' : ''}${head ? ' head' : ''}`;
  hitTimer = 0.18;
}
function damageIndicator(fromX, fromZ) {
  const dx = fromX - P.pos.x, dz = fromZ - P.pos.z;
  const fx_ = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const ang = Math.atan2(dx * rx + dz * rz, dx * fx_ + dz * fz);
  const el = document.createElement('div');
  el.className = 'dind'; el.style.transform = `rotate(${ang}rad)`;
  el.innerHTML = '<i></i>';
  ui.dmgdir.appendChild(el);
  setTimeout(() => el.remove(), 1200);
}
function banner(text, sub = '', color = '#e8e0c8', time = 3) {
  ui.banner.innerHTML = `<b style="color:${color}">${text}</b>${sub ? `<span>${sub}</span>` : ''}`;
  ui.banner.classList.remove('show'); void ui.banner.offsetWidth; ui.banner.classList.add('show');
  clearTimeout(banner.t); banner.t = setTimeout(() => ui.banner.classList.remove('show'), time * 1000);
}
function toastFeed(text, color = '#ddd') {
  const el = document.createElement('div'); el.textContent = text; el.style.color = color;
  ui.feed.prepend(el); setTimeout(() => el.remove(), 5000);
  while (ui.feed.children.length > 5) ui.feed.lastChild.remove();
}
function renderPerks() {
  ui.perks.innerHTML = [...P.perks].map((id) => `<div class="perk" style="--c:${PERKS[id].color}">${PERKS[id].short}</div>`).join('');
}

// ============================================================================
// Economy
// ============================================================================
function pointMul() { return (S.doubleT > 0 ? 2 : 1) * (P.streak >= 10 ? 1.5 : 1); }
/** why: undefined = combat points (multipliers apply), 'silent' = refund, 'bonus' = flat bonus with popup */
function addPoints(n, why) {
  if (!why) n = Math.round(n * pointMul());
  P.points += n; P.stats.earned += n;
  if (why !== 'silent') popup(`+${n}`, n >= 100 ? '#ffd24a' : '#ffe9a8', n >= 100);
}
function spend(cost) {
  if (P.points < cost) {
    audio.play('deny');
    ui.points.classList.remove('deny'); void ui.points.offsetWidth; ui.points.classList.add('deny');
    return false;
  }
  P.points -= cost;
  pointsPop(`-${fmt(cost)}`, '#ff7a6a');
  audio.play('buy');
  return true;
}

// ============================================================================
// Weapons & firing
// ============================================================================
function makeWeapon(id, pap = false) {
  const stats = weaponStats(id, pap);
  return { id, pap, stats, mag: stats.mag, reserve: stats.reserve };
}
function maxSlots() { return P.perks.has('thirdhand') ? 3 : 2; }
function giveWeapon(id, pap = false) {
  const w = makeWeapon(id, pap);
  const existing = P.weapons.findIndex((x) => x.id === id);
  if (existing >= 0) { P.weapons[existing] = w; P.cur = existing; }
  else if (P.weapons.length < maxSlots()) { P.weapons.push(w); P.cur = P.weapons.length - 1; }
  else P.weapons[P.cur] = w;
  P.reloadT = 0; P.swapT = 0.45; P.swapTo = -1;
  audio.play('swap');
  equipModel();
}
function swapTo(i) {
  if (i === P.cur || !P.weapons[i] || P.swapT > 0 || P.knifeT > 0 || P.drinkT > 0 || P.down) return;
  if (P.reloadT > 0) cancelReload();
  P.swapT = 0.45; P.swapTo = i;
  audio.play('swap');
}
function startReload() {
  const w = curW();
  if (!w || P.reloadT > 0 || P.swapT > 0 || P.knifeT > 0 || P.drinkT > 0 || P.down) return;
  if (w.mag >= w.stats.mag || w.reserve <= 0) return;
  P.reloadDur = w.stats.reload * (P.perks.has('quickhands') ? 0.5 : 1);
  P.reloadT = P.reloadDur;
  P.sprint = false;
  audio.play('reload', { time: P.reloadDur });
}
function cancelReload() { P.reloadT = 0; }
function finishReload() {
  const w = curW(); if (!w) return;
  const take = Math.min(w.stats.mag - w.mag, w.reserve);
  w.mag += take; w.reserve -= take;
}
function startKnife() {
  if (P.knifeT > 0 || P.drinkT > 0 || P.down) return;
  if (P.reloadT > 0) cancelReload();
  P.knifeT = 0.45; P.knifeHit = false;
  audio.play('knife');
}
function knifeStrike() {
  const fwd = new THREE.Vector3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw));
  let best = null, bd = 2.3;
  for (const z of zombies) {
    if (z.state === 'dying') continue;
    const dx = z.x - P.pos.x, dz = z.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d > bd || Math.abs(z.y - P.pos.y) > 1.7) continue;
    if ((dx * fwd.x + dz * fwd.z) / (d || 1) < 0.55) continue;
    best = z; bd = d;
  }
  if (best) {
    const hp = new THREE.Vector3(best.x, best.y + 1.2 * best.rig.scale, best.z);
    fx.blood.burst(hp, 22, 3.5, COL.blood, 0.7, 9);
    let dmg = 150;
    if (P.melee === 'bowie') dmg = S.round <= 6 && best.type !== 'brute' && best.type !== 'overlord' ? best.hp + 1 : 1100;
    if (S.rule === 'knives') dmg *= 3;
    damageZombie(best, dmg, 'melee');
    audio.play('knife', { hit: true });
    best.flinch = 0.35;
  }
}

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3(), _hp = new THREE.Vector3();
function aimDir(spread) {
  _d.set(0, 0, -1);
  if (spread > 0) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread; _d.x += Math.cos(a) * r; _d.y += Math.sin(a) * r; }
  _d.normalize().applyQuaternion(camera.quaternion);
  return _d;
}
function headPos(z, out) { z.rig.head.getWorldPosition(out); return out; }
function bodyBox(z) {
  const s = z.rig.scale;
  return { x1: z.x - 0.3 * s, x2: z.x + 0.3 * s, z1: z.z - 0.3 * s, z2: z.z + 0.3 * s, y1: z.y, y2: z.y + 1.52 * s };
}
/** Hitscan through zombies/barrels/world. Returns impact point. */
function traceShot(o, d, st) {
  const range = st.range;
  const wallT = worldRayHit(o, d, range);
  const hits = [];
  for (const z of zombies) {
    if (z.state === 'dying') continue;
    if (Math.abs(z.x - o.x) > range || Math.abs(z.z - o.z) > range) continue;
    const tb = rayAABB(o, d, bodyBox(z), wallT);
    if (z.rig.core) {
      const tc = raySphere(o, d, z.rig.core.getWorldPosition(_hp), 0.26 * z.rig.scale);
      if (tc >= 0 && tc < wallT && (tb < 0 || tc <= tb + 0.4)) { hits.push({ t: tc, z, part: 'core' }); continue; }
    }
    const th = raySphere(o, d, headPos(z, _hp), 0.21 * z.rig.scale);
    if (th >= 0 && th < wallT && (tb < 0 || th <= tb + 0.15)) hits.push({ t: th, z, part: 'head' });
    else if (tb >= 0 && tb < wallT) hits.push({ t: tb, z, part: 'body' });
  }
  for (const tr of traps) {
    if (tr.kind !== 'barrel' || tr.dead) continue;
    const t = raySphere(o, d, _v.set(tr.x, tr.y + 0.5, tr.z), 0.55);
    if (t >= 0 && t < wallT) hits.push({ t, barrel: tr });
  }
  if (!S.crackedOpen) {
    const b = CRACKED_WALL.barrel;
    const t = raySphere(o, d, _v.set(b.x, 0.5, b.z), 0.5);
    if (t >= 0 && t < wallT) hits.push({ t, wallBarrel: true });
  }
  // easter-egg skulls and glass panes (don't stop the bullet's world trace)
  world.skulls.forEach((s, i) => {
    if (s.hit) return;
    const t = raySphere(o, d, s.group.position, 0.22);
    if (t >= 0 && t < wallT + 0.3) shootSkull(i);
  });
  for (const gl of world.glass) {
    if (gl.broken) continue;
    const box = gl.face[1] !== 0 ? { x1: gl.x - 0.6, x2: gl.x + 0.6, y1: gl.y - 0.48, y2: gl.y + 0.48, z1: gl.z - 0.05, z2: gl.z + 0.05 } : { x1: gl.x - 0.05, x2: gl.x + 0.05, y1: gl.y - 0.48, y2: gl.y + 0.48, z1: gl.z - 0.6, z2: gl.z + 0.6 };
    const t = rayAABB(o, d, box, wallT + 0.3);
    if (t >= 0) shatterGlass(gl);
  }
  hits.sort((a, b) => a.t - b.t);
  let pen = (st.pen || 0) + 1;
  let endT = wallT;
  if (hits.length) P.stats.hits++;
  for (const h of hits) {
    if (h.barrel) { explodeBarrel(h.barrel, true); endT = h.t; pen = 0; break; }
    if (h.wallBarrel) { blowCrackedWall(true); endT = h.t; pen = 0; break; }
    const p = _v.copy(d).multiplyScalar(h.t).add(o);
    fx.blood.burst(p, h.part !== 'body' ? 16 : 9, 3, COL.blood, 0.6, 9, d, 0.8);
    let dmg = st.dmg * (h.part !== 'body' ? st.head : 1);
    if (st.cls === 'shotgun') dmg *= clamp(1.25 - h.t / st.range, 0.35, 1);
    damageZombie(h.z, dmg, h.part);
    if (st.explosive) { splashDamage(p, st.splash, st.dmg * 1.2, h.z); explosionFx(p, st.splash, COL.purple); }
    endT = h.t;
    if (--pen <= 0) break;
  }
  const end = new THREE.Vector3().copy(d).multiplyScalar(endT).add(o);
  if (pen > 0 && endT >= wallT && wallT < range) {
    fx.glow.burst(end, 6, 3, COL.spark, 0.25, 9);
    fx.dust.burst(end, 1, 0.5, COL.dust, 0.6, -0.3);
    if (st.explosive) { splashDamage(end, st.splash, st.dmg, null); explosionFx(end, st.splash, COL.purple); }
  }
  return end;
}
function fire() {
  const w = curW(); const st = w.stats;
  w.mag--;
  P.fireCd = 60 / st.rpm;
  const moving = Math.hypot(P.vel.x, P.vel.z) > 1;
  let spread = lerp(st.spread, st.adsSpread, P.adsK) * (moving ? 1.4 : 1) * (P.crouch ? 0.75 : 1) * (P.grounded ? 1 : 1.8);
  spread *= 1 + P.spreadK * 0.8;
  P.spreadK = Math.min(1.5, P.spreadK + 0.25);
  camera.updateMatrixWorld();
  _o.copy(camera.position);
  const muzzleW = new THREE.Vector3();
  if (VM.gun) { VM.root.updateMatrixWorld(true); VM.gun.muzzle.getWorldPosition(muzzleW); } else muzzleW.copy(_o);

  P.stats.shots++; P.firedT = S.gameTime;
  if (st.cls === 'tesla') {
    teslaShot(muzzleW, aimDir(0).clone(), st);
  } else if (st.cls === 'flame') {
    flameShot(muzzleW, aimDir(0).clone(), st);
  } else if (st.projectile) {
    const d = aimDir(spread).clone();
    projectiles.push(makeProjectile(st.proj || (st.cls === 'cryo' ? 'cryo' : 'ray'), _o.clone().addScaledVector(d, 0.6), d.multiplyScalar(st.pspeed || (st.cls === 'cryo' ? 40 : 55)), st));
  } else {
    for (let i = 0; i < st.pellets; i++) {
      const d = aimDir(spread).clone();
      const end = traceShot(_o, d, st);
      if (i < 3 && (st.auto || st.cls === 'sniper' || st.pellets > 1 || Math.random() < 0.6)) tracer(muzzleW, end, w.pap ? new THREE.Color(2.5, 0.8, 3) : null);
    }
  }
  VM.flashT = 0.05;
  fx.muzzle.position.copy(camera.position).addScaledVector(aimDir(0), 0.8);
  const rk = st.recoil * (1 - P.adsK * 0.4);
  P.recoilP += rk; P.yaw += rand(-0.3, 0.3) * rk;
  VM.kick += 0.03 + rk * 0.6; VM.kickR += rk * 2.2;
  audio.play('shot', { kind: st.sound, pap: w.pap });
  if (w.mag <= 0 && w.reserve > 0) setTimeout(() => { if (curW() === w && w.mag <= 0) startReload(); }, 150);
}
/** Flamethrower: a short cone that hits everything in it and sets it burning. */
function flameShot(muzzle, d, st) {
  for (let i = 0; i < 5; i++) {
    const s = rand(8, 13) * (st.range / 9);
    fx.glow.emit(muzzle.x, muzzle.y, muzzle.z, d.x * s + rand(-1.2, 1.2), d.y * s + rand(-0.8, 1.2), d.z * s + rand(-1.2, 1.2), st.pap ? COL.purple : COL.orange, rand(0.4, 0.75), -1.5);
  }
  if (Math.random() < 0.25) smokePuff(muzzle.clone().addScaledVector(d, rand(3, 6)), 0x2a2420, 1.4, 0.8, 1, 0.3);
  let any = false;
  for (const z of [...zombies]) {
    if (z.state === 'dying') continue;
    _v.set(z.x - camera.position.x, z.y + 0.9 * z.rig.scale - camera.position.y, z.z - camera.position.z);
    const dist = _v.length(); if (dist > st.range) continue;
    const dot = _v.normalize().dot(d);
    if (dot < (dist < 1.8 ? 0.55 : 0.9)) continue;
    if (worldRayHit(camera.position, _v, dist) < dist - 0.5) continue;
    any = true; damageZombie(z, st.dmg, 'body', 'flame');
  }
  if (any) P.stats.hits++;
}
/** Vortex Cannon: a singularity that drags zombies in for 3 s, then collapses. The host simulates it. */
const vortexes = [];
function addVortex(p, r, dmg, by) {
  const g = new THREE.Group(); g.position.copy(p);
  const core = new THREE.Mesh(fx.projGeo, fx.projVortex); core.scale.setScalar(3.5); g.add(core);
  const rings_ = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.9 + i * 0.45, 0.03, 8, 40), fx.projVortex); m.rotation.set(rand(0, 3), rand(0, 3), 0); g.add(m); return m; });
  scene.add(g);
  vortexes.push({ p: p.clone(), r, dmg, by, t: 3, tick: 0, g, core, rings: rings_ });
  audio.play('vortexPull', { pos: p });
  if (!GUEST) shareFx('vortex', p, r);
}
function updateVortexes(dt) {
  for (let i = vortexes.length - 1; i >= 0; i--) {
    const v = vortexes[i];
    v.t -= dt;
    v.core.scale.setScalar(3.5 + Math.sin(S.time * 18) * 0.6);
    v.rings.forEach((m, k) => { m.rotation.x += dt * (4 + k * 2); m.rotation.y += dt * (6 - k); });
    for (let k = 0; k < 3; k++) { const a = rand(0, 6.28), rr = rand(0.5, 1) * v.r * 0.7; fx.glow.emit(v.p.x + Math.cos(a) * rr, v.p.y + rand(-0.6, 0.8), v.p.z + Math.sin(a) * rr, -Math.cos(a) * rr * 2, 0, -Math.sin(a) * rr * 2, COL.purple, 0.45, 0); }
    if (!GUEST) {
      v.tick -= dt; const hurt = v.tick <= 0; if (hurt) v.tick = 0.3;
      for (const z of [...zombies]) {
        if (z.state === 'dying') continue;
        const dx = v.p.x - z.x, dz = v.p.z - z.z, d = Math.hypot(dx, dz);
        if (d > v.r || Math.abs(z.y + 1 - v.p.y) > 3.5) continue;
        const big = z.type === 'overlord' ? 0 : z.type === 'brute' ? 0.45 : 1;
        if (z.state === 'chasing' && d > 0.3) { z.pvx = (dx / d) * 7.5 * big; z.pvz = (dz / d) * 7.5 * big; }
        if (hurt) damageZombie(z, v.dmg * 0.5 + (big ? z.maxHp * 0.08 : 0), 'body', v.by);
      }
    }
    if (v.t <= 0) {
      scene.remove(v.g); v.rings.forEach((m) => m.geometry.dispose()); vortexes.splice(i, 1);
      explosionFx(v.p, v.r * 0.8, COL.purple); audio.play('explosion', { pos: v.p });
      if (!GUEST) for (const z of [...zombies]) if (z.state !== 'dying' && Math.hypot(z.x - v.p.x, z.z - v.p.z) < v.r * 0.7 && Math.abs(z.y + 1 - v.p.y) < 3.5) damageZombie(z, v.dmg * 4 + (z.type === 'overlord' ? 0 : z.maxHp * 0.3), 'body', v.by);
    }
  }
}
function teslaShot(muzzle, d, st) {
  // primary target: along the aim ray, else nearest within a cone
  let first = null, bt = st.range;
  for (const z of zombies) {
    if (z.state === 'dying') continue;
    const tb = rayAABB(camera.position, d, bodyBox(z), bt);
    if (tb >= 0 && tb < bt) { bt = tb; first = z; }
  }
  if (!first) {
    let bs = 0.93;
    for (const z of zombies) {
      if (z.state === 'dying') continue;
      _v.set(z.x - camera.position.x, z.y + 1 - camera.position.y, z.z - camera.position.z);
      const dist = _v.length(); if (dist > 22) continue;
      const dot = _v.normalize().dot(d);
      if (dot > bs && worldRayHit(camera.position, _v, dist) >= dist - 0.3) { bs = dot; first = z; }
    }
  }
  if (!first) {
    const end = camera.position.clone().addScaledVector(d, Math.min(worldRayHit(camera.position, d, 25), 25));
    arc(muzzle, end); fx.glow.burst(end, 14, 4, COL.blue, 0.35, 3);
    return;
  }
  const chain = [first];
  let last = first;
  while (chain.length < st.chain) {
    let nb = null, nd = st.chainRange;
    for (const z of zombies) {
      if (z.state === 'dying' || chain.includes(z)) continue;
      const dd = Math.hypot(z.x - last.x, z.z - last.z);
      if (dd < nd && Math.abs(z.y - last.y) < 3) { nd = dd; nb = z; }
    }
    if (!nb) break;
    chain.push(nb); last = nb;
  }
  let prev = muzzle;
  for (const z of chain) {
    const p = new THREE.Vector3(z.x, z.y + 1.2 * z.rig.scale, z.z);
    arc(prev, p, 0.3); fx.glow.burst(p, 18, 4, COL.blue, 0.4, 3);
    damageZombie(z, st.dmg, 'body', 'tesla');
    prev = p;
  }
}
function makeProjectile(kind, pos, vel, st) {
  const mat = kind === 'acid' ? fx.projAcid : kind === 'shell' ? fx.projShell : kind === 'bolt' ? fx.projBolt : kind === 'vortex' ? fx.projVortex : kind === 'cryo' ? fx.projCryo : st && st.pap ? fx.projRayPap : fx.projRay;
  const m = new THREE.Mesh(fx.projGeo, mat);
  m.position.copy(pos);
  if (kind === 'acid') m.scale.setScalar(1.3);
  if (kind === 'cryo') m.scale.setScalar(1.5);
  if (kind === 'bolt') { m.scale.set(0.35, 0.35, 3); m.lookAt(pos.clone().add(vel)); }
  if (kind === 'vortex') m.scale.setScalar(2.2);
  scene.add(m);
  return { kind, pos, vel, st, mesh: m, life: kind === 'acid' ? 4 : 2.5 };
}
function splashDamage(p, radius, dmg, skip, fromPlayer = true) {
  for (const z of zombies) {
    if (z.state === 'dying' || z === skip) continue;
    const d = Math.hypot(z.x - p.x, z.y + 0.9 - p.y, z.z - p.z);
    if (d > radius) continue;
    damageZombie(z, dmg * clamp(1.2 - d / radius, 0.4, 1), 'body', fromPlayer ? 'explosive' : 'trap');
  }
  if (!GUEST && Math.hypot(p.x - (CRACKED_WALL.x1 + CRACKED_WALL.x2) / 2, p.z - CRACKED_WALL.z1) < radius + 1.5 && p.y < 4) blowCrackedWall(fromPlayer);
}
function freezeArea(p, radius, time) {
  for (const z of zombies) {
    if (z.state === 'dying') continue;
    if (Math.hypot(z.x - p.x, z.z - p.z) > radius) continue;
    if (GUEST) { net.toHost({ a: 'freeze', id: z.id, t: time }); continue; }
    freezeZombie(z, time);
  }
  audio.play('freeze', { pos: p });
}
function freezeZombie(z, time) {
  const t = z.type === 'overlord' ? time * 0.25 : z.type === 'brute' ? time * 0.6 : time;
  z.frozenT = Math.max(z.frozenT || 0, t);
  z.rig.ice.visible = true;
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.life -= dt;
    if (pr.kind === 'acid') pr.vel.y -= 7 * dt;
    else if (pr.kind === 'shell') pr.vel.y -= 13 * dt;
    else if (pr.kind === 'bolt') pr.vel.y -= 3 * dt;
    const step = pr.vel.length() * dt;
    const d = _d.copy(pr.vel).normalize();
    let hitT = worldRayHit(pr.pos, d, step);
    let hit = hitT < step;
    let hitZ = null;
    if (pr.kind !== 'acid') {
      for (const z of zombies) {
        if (z.state === 'dying') continue;
        const t = rayAABB(pr.pos, d, bodyBox(z), hitT);
        if (t >= 0 && t <= hitT) { hitT = t; hit = true; hitZ = z; }
      }
      const c = pr.kind === 'cryo' ? COL.blue : pr.kind === 'shell' ? COL.dust : pr.kind === 'vortex' || pr.st.pap ? COL.purple : COL.green;
      if (Math.random() < 0.8) fx.glow.emit(pr.pos.x, pr.pos.y, pr.pos.z, rand(-0.3, 0.3), rand(-0.3, 0.3), rand(-0.3, 0.3), c, 0.3, 0);
    } else if (!pr.remote) {
      // acid vs survivors
      let hitS = null;
      for (const s of survivors()) if (pr.pos.distanceTo(_v.set(s.x, s.y + 1.0, s.z)) < 0.75) { hitS = s; break; }
      if (hitS) {
        hurtSurvivor(hitS, UNITS.spitter.dmg * (1 + 0.2 * S.up.dmg), pr.pos.x, pr.pos.z, 'acid');
        fx.glow.burst(pr.pos, 20, 3, COL.green, 0.5, 6);
        audio.play('acid', { pos: pr.pos });
        scene.remove(pr.mesh); projectiles.splice(i, 1); continue;
      }
      if (Math.random() < 0.6) fx.glow.emit(pr.pos.x, pr.pos.y, pr.pos.z, 0, -0.2, 0, COL.green, 0.4, 1);
    }
    if (hit || pr.life <= 0) {
      const p = pr.pos.clone().addScaledVector(d, Math.max(0, hitT - 0.05));
      if (pr.kind === 'ray') {
        if (hitZ) damageZombie(hitZ, pr.st.dmg, 'body', 'explosive');
        splashDamage(p, pr.st.splash, pr.st.dmg * 0.6, hitZ);
        fx.glow.burst(p, 30, 5, pr.st.pap ? COL.purple : COL.green, 0.45, 5);
        ring(p, pr.st.splash, pr.st.pap ? new THREE.Color(2.5, 0.6, 3) : new THREE.Color(0.6, 3, 0.6));
      } else if (pr.kind === 'shell' || pr.kind === 'bolt') {
        if (hitZ) damageZombie(hitZ, pr.st.dmg, 'body', 'explosive');
        splashDamage(p, pr.st.splash, pr.st.dmg * 0.8, hitZ);
        explosionFx(p, pr.st.splash, pr.st.pap ? COL.purple : COL.orange);
        audio.play('explosion', { pos: p }); shareFx('boom', p, pr.st.splash);
        S.shake = Math.min(1, S.shake + Math.max(0, 0.6 - p.distanceTo(P.pos) / 25));
      } else if (pr.kind === 'vortex') {
        const vp = p.clone(); vp.y = Math.max(vp.y, groundHeight(vp.x, vp.z) + 1);
        if (GUEST) net.toHost({ a: 'vortex', x: vp.x, y: vp.y, z: vp.z, r: pr.st.splash, dmg: pr.st.dmg });
        else addVortex(vp, pr.st.splash, pr.st.dmg, 'explosive');
      } else if (pr.kind === 'cryo') {
        if (hitZ) damageZombie(hitZ, pr.st.dmg, 'body', 'explosive');
        splashDamage(p, pr.st.splash, pr.st.dmg * 0.35, hitZ);
        freezeArea(p, pr.st.splash, pr.st.freeze);
        fx.glow.burst(p, 45, 5, COL.blue, 0.6, 4);
        for (let k = 0; k < 3; k++) smokePuff(p.clone().add(new THREE.Vector3(rand(-1, 1), 0.3, rand(-1, 1))), 0xbfe8ff, 2.2, 1.4, 0.3, 0.5);
        ring(p, pr.st.splash, new THREE.Color(1, 2.5, 4));
      } else if (pr.remote) {
        fx.glow.burst(p, 12, 2.5, COL.green, 0.5, 6);
      } else {
        fx.glow.burst(p, 16, 2.5, COL.green, 0.5, 6);
        addPuddle(p.x, p.z);
        audio.play('acid', { pos: p });
      }
      scene.remove(pr.mesh); projectiles.splice(i, 1); continue;
    }
    pr.pos.addScaledVector(pr.vel, dt);
    pr.mesh.position.copy(pr.pos);
  }
}
function addPuddle(x, z, r = 1.4, life = 4, dps = 4) {
  const y = groundHeight(x, z);
  if (puddles.length > 10) { const old = puddles.shift(); scene.remove(old.mesh); }
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), fx.puddleMat);
  m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.03, z); scene.add(m);
  puddles.push({ x, z, y, t: life, mesh: m, tick: 0, r, dps });
  net.toGuest({ t: 'pd', x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, r, life });
}
function updatePuddles(dt) {
  for (let i = puddles.length - 1; i >= 0; i--) {
    const p = puddles[i];
    p.t -= dt;
    p.mesh.material.opacity = 0.55 * Math.min(1, p.t);
    if (p.t <= 0) { scene.remove(p.mesh); puddles.splice(i, 1); continue; }
    p.tick -= dt;
    if (p.tick <= 0 && !GUEST) {
      for (const s of survivors()) {
        if (Math.hypot(s.x - p.x, s.z - p.z) < (p.r || 1.4) && Math.abs(s.y - p.y) < 1) { p.tick = 0.5; hurtSurvivor(s, p.dps || 4, null, null, 'acid'); }
      }
    }
  }
}

function updateWeapon(dt) {
  const w = curW();
  P.fireCd -= dt;
  P.spreadK = damp(P.spreadK, 0, 5, dt);
  if (P.swapT > 0) {
    const prev = P.swapT;
    P.swapT -= dt;
    if (prev > 0.225 && P.swapT <= 0.225 && P.swapTo >= 0) { P.cur = P.swapTo; P.swapTo = -1; equipModel(); }
    if (P.swapT < 0) P.swapT = 0;
  }
  if (P.knifeT > 0) {
    P.knifeT -= dt;
    if (!P.knifeHit && P.knifeT < 0.3) { P.knifeHit = true; knifeStrike(); }
  }
  if (P.drinkT > 0) P.drinkT -= dt;
  if (P.throwT > 0) P.throwT -= dt;
  if (P.reloadT > 0) {
    P.reloadT -= dt;
    if (P.reloadT <= 0) { P.reloadT = 0; finishReload(); }
  }
  if (!w || P.down || P.dead) { P.clicked = false; return; }
  const busy = P.swapT > 0 || P.knifeT > 0 || P.drinkT > 0 || P.reloadT > 0 || P.throwT > 0;
  let wants = w.stats.auto ? P.trigger : P.clicked;
  if (w.stats.spin) { // minigun: barrels must be up to speed
    P.spinK = clamp((P.spinK || 0) + (P.trigger && !busy ? dt : -dt * 1.5) / w.stats.spin, 0, 1);
    if (P.spinK < 1 && w.mag > 0) wants = false;
  } else P.spinK = 0;
  if (wants && !busy && P.fireCd <= 0) {
    if (S.rule === 'knives') { if (P.clicked) { audio.play('dry'); startKnife(); } }
    else if (w.mag > 0) { if (P.sprint) P.sprint = false; fire(); }
    else if (P.clicked) { audio.play('dry'); if (w.reserve > 0) startReload(); }
  }
  P.clicked = false;
  P.recoilP = damp(P.recoilP, 0, 9, dt);
}

// ============================================================================
// Player movement
// ============================================================================
function tryJump() {
  if (P.down || P.mantle) return;
  if (!P.grounded) return;
  // mantle check
  const fx_ = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const px = P.pos.x + fx_ * 0.75, pz = P.pos.z + fz * 0.75;
  for (const b of blockers) {
    if (!b.active || b.tag === 'window' || b.tag === 'door' || b.tag === 'ceiling' || b.tag === 'cracked' || b.tag === 'train') continue;
    const rise = b.y2 - P.pos.y;
    if (rise < 0.5 || rise > 1.6) continue;
    if (!inBox2D(b, px, pz, 0.05)) continue;
    const tx = P.pos.x + fx_ * 1.1, tz = P.pos.z + fz * 1.1;
    P.mantle = { fx: P.pos.x, fz: P.pos.z, fy: P.pos.y, tx, tz, ty: b.y2, t: 0 };
    P.vel.set(0, 0, 0);
    audio.play('land', { vol: 0.6 });
    return;
  }
  P.vel.y = S.rule === 'lowgrav' ? 6.4 : 5.6; P.grounded = false;
  if (P.crouch) P.crouch = false;
}
function tryCrouchOrSlide() {
  if (P.down) return;
  if (P.sprint && P.grounded && P.slideT <= 0) {
    const stride = P.perks.has('stride');
    P.slideT = stride ? 1.0 : 0.7;
    P.slideDir.set(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)).multiplyScalar(stride ? 11 : 9.5);
    P.crouch = true; P.sprint = false;
    audio.play('slide');
    return;
  }
  P.crouch = !P.crouch;
}
function updatePlayer(dt) {
  P.slowT = Math.max(0, P.slowT - dt);
  P.empT = Math.max(0, P.empT - dt);
  if (P.dead) { P.eye = damp(P.eye, 0.35, 3, dt); return; }
  if (P.down) {
    P.eye = damp(P.eye, 0.5, 4, dt);
    if (P.selfRevive) { P.downT -= dt; if (P.downT <= 0) revive('self'); }
    else if (S.coop) {
      P.bleedT -= dt;
      setText(ui.downSub, `Bleeding out ${Math.ceil(Math.max(0, P.bleedT))}s — your teammate can revive you`);
      if (P.bleedT <= 0) bleedOut();
    }
    return;
  }
  if (P.mantle) {
    const m = P.mantle;
    m.t += dt / 0.38;
    const k = Math.min(1, m.t);
    P.pos.x = lerp(m.fx, m.tx, k); P.pos.z = lerp(m.fz, m.tz, k);
    P.pos.y = lerp(m.fy, m.ty, Math.min(1, k * 1.6)) + Math.sin(k * Math.PI) * 0.15;
    collideCircle(P.pos, 0.4, P.pos.y, 1.7);
    if (k >= 1) { P.mantle = null; P.grounded = true; P.vel.y = 0; }
    return;
  }
  const fwdX = -Math.sin(P.yaw), fwdZ = -Math.cos(P.yaw), rX = Math.cos(P.yaw), rZ = -Math.sin(P.yaw);
  let ix = 0, iz = 0;
  if (keys.KeyW) { ix += fwdX; iz += fwdZ; }
  if (keys.KeyS) { ix -= fwdX; iz -= fwdZ; }
  if (keys.KeyD) { ix += rX; iz += rZ; }
  if (keys.KeyA) { ix -= rX; iz -= rZ; }
  if (PAD.active) { ix += fwdX * -PAD.stick.y + rX * PAD.stick.x; iz += fwdZ * -PAD.stick.y + rZ * PAD.stick.x; }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const shift = keys.ShiftLeft || keys.ShiftRight;
  const fwdIn = keys.KeyW || (PAD.active && -PAD.stick.y > 0.5);
  P.sprint = (shift || PAD.sprintLatch) && fwdIn && P.adsK < 0.4 && P.slideT <= 0 && P.drinkT <= 0;
  if (P.sprint && P.crouch) P.crouch = false;
  if (P.sprint && P.reloadT > 0) cancelReload();
  const st = curStats();
  let speed = 4.6;
  if (P.sprint) speed = 7.0 * (P.perks.has('stride') ? 1.2 : 1);
  else if (P.crouch) speed = 2.3;
  if (P.adsK > 0.5) speed = Math.min(speed, 2.9);
  speed *= st ? st.move : 1;
  if (P.slowT > 0) speed *= 0.6;
  if (P.stunT > 0) speed *= 0.35;
  let tvx = ix * speed, tvz = iz * speed;
  if (P.slideT > 0) {
    P.slideT -= dt;
    const k = Math.max(0, P.slideT) / (P.perks.has('stride') ? 1.0 : 0.7);
    tvx = P.slideDir.x * k + ix * 1.5; tvz = P.slideDir.z * k + iz * 1.5;
    P.vel.x = tvx; P.vel.z = tvz;
  } else {
    const acc = P.grounded ? 12 : 2.5;
    P.vel.x = damp(P.vel.x, tvx, acc, dt); P.vel.z = damp(P.vel.z, tvz, acc, dt);
  }
  P.kb.multiplyScalar(Math.exp(-dt * 5));
  P.pos.x += (P.vel.x + P.kb.x) * dt; P.pos.z += (P.vel.z + P.kb.z) * dt;
  const height = P.crouch ? 1.2 : 1.8;
  collideCircle(P.pos, 0.4, P.pos.y, height);
  // Ram Rush: sprinting bowls zombies over
  if (P.sprint && P.perks.has('ramrush')) {
    for (const z of zombies) {
      if (z.state !== 'chasing' || z.knockT > 0 || z.type === 'brute' || z.type === 'overlord') continue;
      const dx = z.x - P.pos.x, dz = z.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d > 1.25 || Math.abs(z.y - P.pos.y) > 1.2 || (dx * fwdX + dz * fwdZ) / (d || 1) < 0.2) continue;
      knockZombie(z, dx / (d || 1), dz / (d || 1));
    }
  }
  // vertical
  P.vel.y -= (S.rule === 'lowgrav' ? 6.5 : 16) * dt;
  P.pos.y += P.vel.y * dt;
  const fl = floorAt(P.pos.x, P.pos.z, P.pos.y);
  if (P.pos.y <= fl) {
    if (!P.grounded && P.vel.y < -6) audio.play('land');
    P.pos.y = fl; P.vel.y = 0; P.grounded = true;
  } else if (P.pos.y - fl < 0.12 && P.vel.y <= 0) { P.pos.y = fl; P.vel.y = 0; P.grounded = true; }
  else P.grounded = false;
  // eye height
  P.eye = damp(P.eye, P.crouch ? 1.05 : 1.65, 12, dt);
  // bob & footsteps
  const hs = Math.hypot(P.vel.x, P.vel.z);
  if (P.grounded && hs > 0.5 && P.slideT <= 0) {
    P.bob += dt * hs * 1.9;
    P.stepAcc += hs * dt;
    if (P.stepAcc > (P.sprint ? 2.1 : 1.7)) { P.stepAcc = 0; audio.play('step', { vol: P.crouch ? 0.4 : 1 }); }
  }
  // stuck-under-geometry safety: never below ground
  const g = groundHeight(P.pos.x, P.pos.z);
  if (P.pos.y < g - 0.5) P.pos.y = g;
  // timers
  P.stunT = Math.max(0, P.stunT - dt);
  P.invuln = Math.max(0, P.invuln - dt);
  // regen
  if (S.gameTime - P.lastHurt > 3.5 && P.hp < P.maxHp) P.hp = Math.min(P.maxHp, P.hp + 55 * dt);
  // heartbeat
  if (P.hp < P.maxHp * 0.35) { P.heartT -= dt; if (P.heartT <= 0) { P.heartT = 0.9; audio.play('heart'); } }
}
function updateCamera(dt) {
  const st = curStats();
  let fov = settings.fov;
  if (P.sprint) fov += 8;
  if (P.slideT > 0) fov += 11;
  if (st) fov = lerp(fov, st.adsFov * (settings.fov / 75), P.adsK);
  camera.fov = damp(camera.fov, fov, 12, dt);
  camera.updateProjectionMatrix();
  const hs = Math.hypot(P.vel.x, P.vel.z);
  const bobK = P.grounded ? Math.min(1, hs / 6) * (1 - P.adsK * 0.8) : 0;
  camera.position.set(
    P.pos.x + Math.cos(P.bob) * 0.025 * bobK * Math.cos(P.yaw),
    P.pos.y + P.eye + Math.abs(Math.sin(P.bob)) * 0.045 * bobK,
    P.pos.z - Math.cos(P.bob) * 0.025 * bobK * Math.sin(P.yaw),
  );
  S.shake = Math.max(0, S.shake - dt * 1.8);
  const sh = S.shake * S.shake * 0.06;
  camera.rotation.set(P.pitch + P.recoilP + rand(-sh, sh), P.yaw + rand(-sh, sh), (P.slideT > 0 ? 0.06 : 0) + (P.down ? 0.4 : 0) + rand(-sh, sh));
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  audio.setListener(camera.position.x, camera.position.y, camera.position.z, f.x, f.y, f.z);
  // flashlight: auto in the dark tunnels / blackout / blind fog, or toggled with L
  const dark = !!ZONES[zoneAt(P.pos.x, P.pos.z)]?.dark || S.blackoutT > 0 || S.rule === 'fog' || S.weather === 'fog';
  const on = (P.flash || dark) && !P.dead;
  flashlight.intensity = damp(flashlight.intensity, on ? 38 : 0, 10, dt);
  flashlight.position.copy(camera.position).addScaledVector(f, 0.2).add(new THREE.Vector3(0, -0.15, 0));
  flashlight.target.position.copy(camera.position).addScaledVector(f, 10);
}

// ============================================================================
// Player damage, down, revive
// ============================================================================
function hurtPlayer(amount, fromX, fromZ, kind = 'melee') {
  if (P.down || P.dead || P.invuln > 0 || S.over || EXT.state === 'won') return;
  if (S.rule === 'glass') amount *= 2;
  const raw = amount;
  if (P.armor > 0 && P.armorTier > 0) {
    const mit = ARMOR_TIERS[P.armorTier - 1].mitigation;
    const absorbed = Math.min(P.armor, amount * mit);
    P.armor -= absorbed; amount -= absorbed;
  }
  P.hp -= amount;
  P.lastHurt = S.gameTime;
  P.stats.dmgTaken += raw;
  if (P.streak >= 10) toastFeed('Streak broken', '#aaa');
  P.streak = 0;
  S.shake = Math.min(1, S.shake + 0.35 + raw / 150);
  if (fromX !== null && fromX !== undefined) damageIndicator(fromX, fromZ);
  audio.play('hurt');
  ui.blood.classList.remove('hit'); void ui.blood.offsetWidth; ui.blood.classList.add('hit');
  if (GUEST) net.toHost({ a: 'dmg', v: Math.round(raw) });
  else if (S.mode === 'versus') net.send({ t: 'ev', k: 'dmg', v: Math.round(raw) });
  if (P.hp <= 0) playerDown();
}
function playerDown() {
  P.hp = 0;
  P.stats.downs++;
  P.reloadT = 0; P.trigger = false;
  audio.play('down');
  const shove = () => {
    for (const z of zombies) {
      const d = Math.hypot(z.x - P.pos.x, z.z - P.pos.z);
      if (d < 4 && z.state === 'chasing') { z.vx += ((z.x - P.pos.x) / (d || 1)) * 8; z.vz += ((z.z - P.pos.z) / (d || 1)) * 8; }
    }
  };
  if (P.perks.has('secondwind')) {
    P.down = true; P.downT = 4; P.selfRevive = true;
    loseAllPerks();
    banner('DOWNED', 'Second Wind is reviving you…', '#ff6a5a', 3.5);
    setText(ui.downTxt, 'DOWNED'); setText(ui.downSub, 'Second Wind is kicking in…');
    ui.down.hidden = false;
    shove();
    if (S.mode === 'versus' && !GUEST) net.send({ t: 'ev', k: 'down', msg: 'Survivor downed — Second Wind consumed' });
    return;
  }
  if (S.coop && (GUEST || (G.active && !G.down && !G.dead))) {
    // co-op: bleed out unless the teammate revives you
    P.down = true; P.selfRevive = false; P.bleedT = CONFIG.bleedOut;
    loseAllPerks();
    setText(ui.downTxt, 'DOWNED'); setText(ui.downSub, `Bleeding out ${CONFIG.bleedOut}s — your teammate can revive you`);
    ui.down.hidden = false;
    banner('DOWNED', 'Hold on — your teammate can revive you', '#ff6a5a', 3);
    shove();
    if (!GUEST && S.mode === 'versus') net.send({ t: 'ev', k: 'down', msg: 'Survivor 1 is down! Finish them!' });
    return;
  }
  if (GUEST) { P.down = true; P.selfRevive = false; P.bleedT = 0; bleedOut(); return; }
  endGame(S.mode === 'versus' ? 'commander' : 'dead', 'The survivor was overrun');
}
function loseAllPerks() {
  if (P.perks.has('thirdhand') && P.weapons.length > 2) { P.weapons.splice(2); if (P.cur > 1) { P.cur = 0; equipModel(); } }
  P.perks.clear(); P.maxHp = 100; renderPerks();
}
function revive(how) {
  P.down = false; P.selfRevive = false; P.hp = P.maxHp; P.invuln = 3; ui.down.hidden = true;
  if (how === 'self') banner('BACK ON YOUR FEET', 'Second Wind used — perks lost', '#7cf', 2.5);
  else { banner('REVIVED', 'Your teammate picked you up', '#7cf', 2.5); audio.play('revive'); }
}
/** Bleed-out: in co-op you spectate until the next round (if your teammate survives). */
function bleedOut() {
  P.dead = true; P.down = false;
  setText(ui.downTxt, 'BLED OUT'); setText(ui.downSub, 'You will respawn next round if your teammate survives');
  ui.down.hidden = false;
  if (GUEST) net.toHost({ a: 'dead' });
  else checkTeamWipe();
}
function respawnSelf() {
  if (!P.dead) return;
  P.dead = false; P.down = false; P.hp = P.maxHp = 100; P.invuln = 3; ui.down.hidden = true;
  P.weapons = [makeWeapon('m1911')]; P.cur = 0; equipModel();
  const sp = GUEST ? CONFIG.guestStart : CONFIG.playerStart;
  const anchor = !GUEST && G.active ? G.pos : sp;
  P.pos.set(anchor.x + 1, groundHeight(anchor.x + 1, anchor.z), anchor.z);
  banner('RESPAWNED', 'Back in the fight with a pistol', '#7cf', 2.5);
}
/** Host: game over once nobody is left standing. */
function checkTeamWipe() {
  if (GUEST || S.over || !S.running) return;
  const hostOut = P.dead || (P.down && !P.selfRevive);
  const guestOut = !G.active || G.dead || (G.down && !G.selfRev);
  if (hostOut && guestOut) endGame(S.mode === 'versus' ? 'commander' : 'dead', 'The survivors were overrun');
}

// ============================================================================
// Zombies
// ============================================================================
const STATE_IDX = { outside: 0, tearing: 1, entering: 2, chasing: 3, dying: 4 };

/** Standing survivors (zombie targets). Host = P, guest = G (as seen from the host). */
function survivors(includeDown = false) {
  const out = [];
  if (!P.dead && (includeDown || !P.down)) out.push({ x: P.pos.x, y: P.pos.y, z: P.pos.z, who: 'host', down: P.down });
  if (!GUEST && G.active && !G.dead && (includeDown || !G.down)) out.push({ x: G.pos.x, y: G.pos.y, z: G.pos.z, who: 'guest', down: G.down });
  return out;
}
/** Things zombies walk toward: survivors, plus active decoys. */
function targets() {
  const out = survivors();
  for (const g of gadgets) if (g.kind === 'decoy' && g.t > 0) out.push({ x: g.x, y: g.y, z: g.z, who: 'decoy', decoy: g });
  if (!out.length) out.push({ x: P.pos.x, y: P.pos.y, z: P.pos.z, who: 'host' });
  return out;
}
function hurtSurvivor(s, dmg, fx_, fz, kind) {
  if (s.who === 'host') hurtPlayer(dmg, fx_, fz, kind);
  else if (s.who === 'guest') {
    net.toGuest({ t: 'gh', dmg: Math.round(dmg * 10) / 10, fx: fx_, fz, kind });
    if (S.mode === 'versus') net.send({ t: 'ev', k: 'dmg', v: Math.round(dmg) });
  }
}
function survivorFx(s, k, v) {
  if (s.who === 'host') {
    if (k === 'slow') P.slowT = Math.max(P.slowT, v);
    else if (k === 'emp') { P.armor = 0; P.empT = v; P.stunT = 0.9; S.shake = 1; }
    else if (k === 'gas') P.gasK = Math.min(1, P.gasK + v);
    else if (k === 'kb') { P.kb.set(v[0], 0, v[1]); P.vel.y = 3.5; P.grounded = false; S.shake = 1; }
  } else if (s.who === 'guest') net.toGuest({ t: 'gfx', k, v });
}

function spawnZombie(type, laneId, owner, quiet = false) {
  const lane = LANES.find((l) => l.id === laneId);
  if (!lane) return null;
  if (zombies.filter((z) => z.state !== 'dying').length >= 64) return null;
  const u = UNITS[type];
  const rig = ZF.build(type);
  const perpX = lane.nz, perpZ = lane.nx; // along the wall
  const lat = lane.floor !== 0 ? rand(-0.9, 0.9) : rand(-1.2, 1.2); // catwalks and tunnels are narrow
  const x = lane.spawn.x + perpX * lat, z = lane.spawn.z + perpZ * lat;
  const y = groundHeight(x, z);
  let speed = u.speed * ROUND.speedMul(S.round) * (1 + 0.15 * S.up.speed);
  let runner = false;
  if (type === 'walker' && Math.random() < ROUND.runnerFrac(S.round)) { speed *= 2.1; runner = true; }
  if (S.rule === 'turbo') speed *= 1.4;
  speed = Math.min(speed, type === 'sprinter' ? 8.5 : 6.2);
  let hp = ROUND.zombieHp(S.round) * u.hpMul * (1 + 0.2 * S.up.hp);
  if (S.coop && G.active) hp *= type === 'overlord' ? 1.6 : 1.15;
  const zb = {
    id: S.nextZid++, type, owner, lane, x, y, z, vx: 0, vz: 0, heading: Math.atan2(-lane.nx, -lane.nz),
    hp, maxHp: hp, speed, runner, state: 'outside', rig, attackCd: 0.5, attacking: false, windT: 0,
    tearT: rand(0, 0.5), phase: rand(0, 6), groanT: rand(1, 4), flinch: 0, spitCd: rand(2, 4), slot: rand(-0.6, 0.6),
    los: false, losT: 0, deathT: 0, dmgMul: 1, stuckT: 0, lastX: x, lastZ: z,
    frozenT: 0, knockT: 0, enrageT: 0, screamCd: rand(3, 6), slamCd: 4, possessed: 0, pin: null, target: null,
    born: S.gameTime, ax: x, az: z, wt: 0, wdState: 'outside', nudged: false, lostT: 0, farT: 0, nearT: 0, pvx: 0, pvz: 0, burnT: 0,
  };
  rig.root.position.set(x, y, z);
  rig.root.rotation.y = zb.heading;
  scene.add(rig.root);
  if (S.surgeT > 0) ZF.setSurge(rig, true);
  zombies.push(zb);
  if (type === 'overlord') S.boss = zb;
  if (quiet) return zb;
  if (type === 'brute') audio.play('roar', { pos: { x, y: y + 1.5, z } });
  if (type === 'overlord') {
    audio.play('overlord', { pos: { x, y: y + 2, z } });
    banner('THE OVERLORD RISES', owner === 'cmd' ? 'The Commander is steering it — shoot the glowing core on its back!' : 'Shoot the glowing core on its back!', '#ff3cf0', 4);
  }
  return zb;
}
function knockZombie(z, nx, nz) {
  z.knockT = 1.6; z.attacking = false;
  z.vx = nx * 7; z.vz = nz * 7;
  damageZombie(z, 40, 'body', 'melee');
  audio.play('slam', { pos: { x: z.x, y: z.y + 0.5, z: z.z }, vol: 0.5 });
  fx.dust.burst(new THREE.Vector3(z.x, z.y + 0.2, z.z), 6, 1.5, COL.dust, 0.8, -0.3);
}
/** source: gun | melee | explosive | tesla | trap | guest-* (co-op teammate) */
function damageZombie(z, dmg, part, source = 'gun') {
  if (z.state === 'dying') return;
  if (GUEST && source !== 'trap') {
    // the host is authoritative; predict locally for feedback
    net.toHost({ a: 'hit', id: z.id, dmg: Math.round(dmg * (S.rule === 'glass' ? 2 : 1)), part, src: source });
    z.hp -= dmg; z.flinch = Math.max(z.flinch, 0.1);
    if (z.hp > 0) { if (source !== 'flame' || Math.random() < 0.12) addPoints(POINTS.hit); hitmarker(false, part === 'head'); audio.play(part === 'head' ? 'head' : 'hit'); }
    else { hitmarker(true, part === 'head'); audio.play(part === 'head' ? 'head' : 'kill'); z.predDead = true; }
    return;
  }
  const fromGuest = source.startsWith('guest');
  const src = fromGuest ? source.slice(6) || 'gun' : source;
  let d = dmg;
  if (S.rule === 'heads' && part === 'body' && (src === 'gun' || src === 'melee')) d = 0;
  if (S.rule === 'glass' && src !== 'trap' && !fromGuest) d *= 2;
  if (z.type === 'brute' && part === 'body' && src === 'gun') d *= 0.65;
  if (z.type === 'overlord') {
    if (part === 'core') d *= 4;
    else if (part === 'body' && src === 'gun') d *= 0.35;
  }
  if (z.frozenT > 0) d *= 1.5;
  if (S.instaT > 0 && src !== 'trap') d = z.type === 'overlord' ? Math.max(d, z.maxHp * 0.06) : z.hp + 1;
  if (d <= 0) { if (src === 'gun' && !fromGuest) audio.play('hit', { vol: 0.3 }); return; }
  z.hp -= d;
  z.flinch = Math.max(z.flinch, part !== 'body' ? 0.18 : 0.08);
  const playerCaused = src !== 'trap';
  if (src === 'flame') { z.burnT = 3; z.burnDps = d * 2.3; z.burnBy = fromGuest ? 'guest-burn' : 'burn'; if (z.frozenT > 0) z.frozenT = 0.01; }
  const pPart = part === 'core' ? 'head' : part;
  if (z.hp <= 0) {
    killZombie(z, pPart, src, playerCaused, fromGuest);
  } else if (playerCaused && !fromGuest && src !== 'burn') {
    const spray = src === 'flame' && Math.random() > 0.12; // a flamethrower hits 12x a second: don't pay for every lick
    if (!spray) addPoints(POINTS.hit);
    hitmarker(false, pPart === 'head');
    if (!spray) audio.play(pPart === 'head' ? 'head' : 'hit');
  }
}
function killZombie(z, part, source, playerCaused, byGuest = false) {
  z.state = 'dying'; z.deathT = 0; z.attacking = false; z.frozenT = 0; z.rig.ice.visible = false;
  z.deathDir = Math.random() < 0.5 ? 1 : -1;
  if (playerCaused && !byGuest) {
    let pts = part === 'melee' ? POINTS.melee : part === 'head' ? POINTS.head : POINTS.kill;
    if (z.type === 'overlord') pts = 1500;
    addPoints(pts);
    hitmarker(true, part === 'head');
    audio.play(part === 'head' ? 'head' : 'kill');
    P.stats.kills++;
    if (part === 'head') P.stats.heads++;
    P.streak++;
    if (P.streak === 10) { toastFeed('KILL STREAK — points ×1.5 until you get hit', '#ffd24a'); audio.play('streak'); }
  } else if (playerCaused && byGuest) {
    const pts = z.type === 'overlord' ? 1500 : part === 'melee' ? POINTS.melee : part === 'head' ? POINTS.head : POINTS.kill;
    net.toGuest({ t: 'gk', pts, head: part === 'head' });
    G.kills++;
  }
  audio.play('splat', { pos: { x: z.x, y: z.y + 1, z: z.z } });
  const hp = new THREE.Vector3(z.x, z.y + 1.3 * z.rig.scale, z.z);
  fx.blood.burst(hp, part === 'head' ? 40 : 22, 4, COL.blood, 0.9, 9);
  if (part === 'head') z.rig.head.visible = false;
  if (z.owner === 'ai') S.aiKilled++;
  else if (S.mode === 'versus') net.send({ t: 'ev', k: 'kill', unit: z.type });
  if (z.possessed > 0) endPossession(z);
  if (z.type === 'exploder') exploderBurst(z);
  if (z.type === 'overlord') {
    S.boss = null; NAV.goal = null;
    banner('OVERLORD DESTROYED', '+1500 points · Max Ammo dropped', '#ff3cf0', 4);
    explosionFx(hp, 4, COL.purple);
    spawnDrop('maxammo', z.x, z.z);
    if (S.mode === 'versus') net.send({ t: 'ev', k: 'bossDown', msg: 'Your Overlord has fallen!' });
  } else if (playerCaused) maybeDrop(z);
}
function exploderBurst(z) {
  if (z.burst) return;
  z.burst = true;
  const p = new THREE.Vector3(z.x, z.y + 0.9, z.z);
  fx.glow.burst(p, 60, 7, COL.green, 0.7, 6);
  for (let i = 0; i < 4; i++) smokePuff(p.clone().add(new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1))), 0x6aff3a, 2.5, 1.6, 0.6, 0.5);
  audio.play('burst', { pos: p });
  if (!GUEST) {
    shareFx('burst', p);
    addPuddle(z.x, z.z, 2.4, 5, 6);
    for (const s of survivors()) {
      const d = Math.hypot(s.x - z.x, s.z - z.z);
      if (d < 3 && Math.abs(s.y - z.y) < 1.8) hurtSurvivor(s, 32 * (1 + 0.2 * S.up.dmg) * (1 - d / 4), z.x, z.z, 'acid');
    }
  }
  z.rig.body.visible = false;
}
function endPossession(z) {
  z.possessed = 0; z.pin = null;
  if (S.mode === 'versus') net.send({ t: 'ev', k: 'possessEnd' });
}

/** Path length in metres from a spot to the nearest survivor (big number = no way there). */
function pathDist(x, z) {
  let c = navIdx(x, z); if (c < 0 || NAV.blocked[c]) c = nearestOpen(x, z);
  return c < 0 || NAV.dist[c] >= 1e9 ? 999 : NAV.dist[c] * NAV.cs;
}
/** Collapse where it stands and claw back in through a window near the survivors. Not a kill: no points, round count untouched. */
function recycleZombie(z) {
  const ratio = clamp(z.hp / z.maxHp, 0.05, 1), boss = z.type === 'overlord';
  z.state = 'dying'; z.deathT = 0; z.attacking = false; z.frozenT = 0; z.burnT = 0; z.rig.ice.visible = false; z.deathDir = Math.random() < 0.5 ? 1 : -1;
  fx.dust.burst(new THREE.Vector3(z.x, z.y + 0.6, z.z), 10, 1.5, COL.dust, 1, -0.3);
  if (boss) S.boss = null;
  const n = spawnZombie(z.type, pickLane().id, z.owner, true);
  if (n) { n.hp = n.maxHp * ratio; return; }
  if (boss) S.bossPending = true; else if (z.owner === 'ai') S.aiSpawned--; // the director sends another
}
/** Every zombie must keep getting somewhere. Stuck: nudge first, then recycle. Returns true if it was recycled. */
function watchZombie(z, dt, distP, dyP) {
  if (z.possessed > 0 || z.knockT > 0) return false;
  const steered = z.type === 'overlord' && z.owner === 'cmd' && NAV.goal;
  const busy = z.attacking || steered || (dyP < 2 && distP < (z.type === 'spitter' && z.spitting ? 18 : z.los ? 8 : 3.5));
  if (busy || z.wdState !== z.state || Math.hypot(z.x - z.ax, z.z - z.az) > 2.5) { z.ax = z.x; z.az = z.z; z.wt = 0; z.nudged = false; z.wdState = z.state; }
  else z.wt += dt;
  if (z.state === 'chasing') {
    // knocked back out through a window: walk round to the nearest one and come in again
    z.lostT = zoneAt(z.x, z.z) ? 0 : z.lostT + dt;
    if (z.lostT > 1) {
      z.lostT = 0;
      let best = null, bd = 9;
      for (const l of LANES) { const d = Math.hypot(l.out.x - z.x, l.out.z - z.z); if (d < bd && Math.abs(l.floor - z.y) < 1) { bd = d; best = l; } }
      if (best) { z.lane = best; z.state = 'outside'; z.nearT = 0; return false; }
      snapToNav(z);
    }
    if (z.wt > 5 && !z.nudged) { z.nudged = true; snapToNav(z); }
    // left behind on the big map
    const far = !steered && pathDist(z.x, z.z) > 60;
    z.farT = far ? z.farT + dt : 0;
    if (z.farT > 10) { recycleZombie(z); return true; }
  } else if (z.wt > 6 && !z.nudged) {
    z.nudged = true;
    const l = z.lane;
    if (z.state === 'outside') { z.x = l.out.x; z.z = l.out.z; z.nearT = 9; }
    else if (z.state === 'entering') { z.x = l.in.x; z.z = l.in.z; z.state = 'chasing'; }
  }
  const old = S.gameTime - z.born > 180 && distP > 14 && !z.los && !steered; // alive for 3 minutes and nowhere near anyone
  if (z.wt > (z.state === 'tearing' ? 60 : 20) || old) { recycleZombie(z); return true; }
  return false;
}
/** Put a zombie on the nearest walkable cell that actually leads to a survivor. */
function snapToNav(z) {
  const i0 = Math.floor((z.x - NAV.x0) / NAV.cs), j0 = Math.floor((z.z - NAV.z0) / NAV.cs);
  let best = -1, bd = 1e9;
  for (let dj = -8; dj <= 8; dj++) for (let di = -8; di <= 8; di++) {
    const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= NAV.w || j >= NAV.h) continue;
    const c = j * NAV.w + i, d = di * di + dj * dj;
    if (d < bd && !NAV.blocked[c] && NAV.dist[c] < 1e9) { bd = d; best = c; }
  }
  if (best < 0) return;
  z.x = NAV.x0 + ((best % NAV.w) + 0.5) * NAV.cs; z.z = NAV.z0 + (((best / NAV.w) | 0) + 0.5) * NAV.cs;
}

function updateZombies(dt) {
  const tearMul = (1 + 0.35 * S.up.tear) * (S.surgeT > 0 ? 1.5 : 1);
  const surgeSpd = S.surgeT > 0 ? 1.5 : 1;
  const surgeDmg = S.surgeT > 0 ? 1.25 : 1;
  const tg = targets();
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    const rig = z.rig;
    if (z.state === 'dying') {
      z.deathT += dt;
      const k = Math.min(1, z.deathT * 2.6);
      rig.body.rotation.x = -k * k * (Math.PI / 2) * 0.98;
      rig.body.rotation.z = k * 0.3 * z.deathDir;
      rig.armL.rotation.x = lerp(rig.armL.rotation.x, -2.6, k); rig.armR.rotation.x = lerp(rig.armR.rotation.x, -2.4, k);
      if (z.deathT > 2.5) rig.root.position.y -= dt * 0.5;
      if (z.deathT > 4) { scene.remove(rig.root); zombies.splice(i, 1); }
      continue;
    }
    const u = UNITS[z.type];
    // ---- frozen solid / knocked down ----
    if (z.frozenT > 0) {
      z.frozenT -= dt;
      if (z.frozenT <= 0) { rig.ice.visible = false; audio.play('shatter', { pos: { x: z.x, y: z.y + 1, z: z.z } }); }
      z.attacking = false;
      continue;
    }
    if (z.burnT > 0) {
      z.burnT -= dt; z.burnTick = (z.burnTick || 0) - dt;
      if (Math.random() < 0.5) fx.glow.emit(z.x + rand(-0.25, 0.25), z.y + rand(0.3, 1.6) * rig.scale, z.z + rand(-0.25, 0.25), 0, 1.4, 0, COL.orange, 0.4, -1);
      if (z.burnTick <= 0) { z.burnTick = 0.4; damageZombie(z, z.burnDps * 0.4, 'body', z.burnBy); if (z.state === 'dying') continue; }
    }
    z.attackCd -= dt;
    z.flinch = Math.max(0, z.flinch - dt);
    z.enrageT = Math.max(0, z.enrageT - dt);
    // nearest target
    let tgt = tg[0], bd = 1e9;
    for (const t of tg) {
      const d = Math.hypot(t.x - z.x, t.z - z.z) + Math.abs(t.y - z.y) * 4 - (t.decoy && Math.hypot(t.x - z.x, t.z - z.z) < 20 ? 30 : 0);
      if (d < bd) { bd = d; tgt = t; }
    }
    z.target = tgt;
    const px = tgt.x, pz = tgt.z;
    const lane = z.lane, bar = barriers[lane.id];
    const dxp = px - z.x, dzp = pz - z.z, distP = Math.hypot(dxp, dzp);
    const dyP = Math.abs(tgt.y - z.y);
    let dirX = 0, dirZ = 0, moving = true, ignoreWin = false;
    let spd = z.speed * surgeSpd * (z.enrageT > 0 ? 1.35 : 1) * (z.flinch > 0 ? 0.35 : 1) * (z.attacking ? 0.2 : 1);
    let faceX = null, faceZ = null;

    if (z.knockT > 0) {
      z.knockT -= dt; moving = false; z.attacking = false;
    } else if (z.state === 'outside') {
      ignoreWin = true;
      const tx = lane.out.x + lane.nz * z.slot, tz = lane.out.z + lane.nx * z.slot;
      const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz);
      if (d < 1.7) z.nearT += dt; // a crowd at the window can't all reach the exact spot
      if (d < 0.35 || z.nearT > 1) { z.state = bar.planks > 0 && z.type !== 'climber' ? 'tearing' : 'entering'; if (z.type === 'climber' && bar.planks > 0) z.vault = 0.6; }
      else { dirX = dx / d; dirZ = dz / d; }
    }
    if (z.knockT <= 0 && z.state === 'tearing') {
      moving = false; ignoreWin = true;
      faceX = -lane.nx; faceZ = -lane.nz;
      if (bar.planks <= 0) z.state = 'entering';
      else if (!z.attacking) {
        z.tearT += dt * tearMul;
        const tearTime = z.type === 'brute' || z.type === 'overlord' ? 0.7 : 1.3;
        if (z.tearT >= tearTime) { z.tearT = 0; removePlank(lane.id); }
      }
    }
    if (z.knockT <= 0 && z.state === 'entering') {
      ignoreWin = true; moving = true;
      // line up with the opening first, then climb through
      const off = (z.x - lane.x) * lane.nx + (z.z - lane.z) * lane.nz, side = (z.x - lane.x) * lane.nz + (z.z - lane.z) * lane.nx;
      const lineUp = off > 0.45 && Math.abs(side) > 0.5;
      const dx = (lineUp ? lane.x + lane.nx * 0.9 : lane.in.x) - z.x, dz = (lineUp ? lane.z + lane.nz * 0.9 : lane.in.z) - z.z, d = Math.hypot(dx, dz) || 1;
      if (!lineUp && d < 0.4) z.state = 'chasing';
      else { dirX = dx / d; dirZ = dz / d; spd = Math.min(spd, z.type === 'climber' ? 3.5 : 2.4); }
      if (z.vault > 0) z.vault -= dt;
    }
    let possessedCtl = false;
    if (z.knockT <= 0 && z.state === 'chasing') {
      z.losT -= dt;
      if (z.losT <= 0) { z.losT = 0.2 + Math.random() * 0.1; z.los = distP < 16 && dyP < 1.3 && navLOS(z.x, z.z, px, pz); }
      if (z.possessed > 0) {
        // Commander joystick control
        z.possessed -= dt;
        possessedCtl = true;
        const pin = z.pin || { x: 0, z: 0 };
        const l = Math.hypot(pin.x, pin.z);
        if (l > 0.1) { dirX = pin.x / Math.max(1, l); dirZ = pin.z / Math.max(1, l); spd = z.speed * 1.3 * surgeSpd * Math.min(1, l); faceX = dirX; faceZ = dirZ; } else moving = false;
        if (z.possessed <= 0) endPossession(z);
      } else if (z.type === 'overlord' && z.owner === 'cmd' && NAV.goal && Math.hypot(NAV.goal[0] - z.x, NAV.goal[1] - z.z) > 1.5 && distP > 6) {
        const f = flowDir(z.x, z.z, NAV.dist2);
        if (f) { dirX = f.x; dirZ = f.z; } else moving = false;
      } else if (distP < 0.9 || z.los) { dirX = dxp / (distP || 1); dirZ = dzp / (distP || 1); }
      else {
        const f = flowDir(z.x, z.z);
        if (f) { dirX = f.x; dirZ = f.z; } else { dirX = dxp / (distP || 1); dirZ = dzp / (distP || 1); }
      }
      if (!possessedCtl && distP < u.range * 0.75 && dyP < 1.5) moving = false;
      // Spitter: hold range and lob acid
      if (z.type === 'spitter' && !possessedCtl && tgt.who !== 'decoy') {
        z.spitCd -= dt;
        const canSee = z.los || (distP < 18 && dyP < 3 && worldRayHit(new THREE.Vector3(z.x, z.y + 1.6, z.z), new THREE.Vector3(dxp, tgt.y + 1 - (z.y + 1.6), dzp).normalize(), distP) >= distP - 0.5);
        z.spitting = canSee && distP < 17; // can shoot over low cover it can't walk through
        if (canSee && distP > 4 && distP < 17) {
          if (distP < 10) moving = false;
          faceX = dxp; faceZ = dzp;
          if (z.spitCd <= 0) {
            z.spitCd = 3.2 * (S.surgeT > 0 ? 0.6 : 1);
            const from = new THREE.Vector3(z.x, z.y + 1.65 * rig.scale, z.z);
            const tv = tgt.who === 'host' ? P.vel : { x: 0, z: 0 };
            const tgv = new THREE.Vector3(px + tv.x * 0.4, tgt.y + 1.0, pz + tv.z * 0.4);
            const flat = Math.hypot(tgv.x - from.x, tgv.z - from.z);
            const tt = flat / 15;
            const vel = new THREE.Vector3((tgv.x - from.x) / tt, (tgv.y - from.y) / tt + 0.5 * 7 * tt, (tgv.z - from.z) / tt);
            projectiles.push(makeProjectile('acid', from, vel, null));
            net.toGuest({ t: 'pj', p: [from.x, from.y, from.z].map((v) => Math.round(v * 100) / 100), v: [vel.x, vel.y, vel.z].map((v) => Math.round(v * 100) / 100) });
            audio.play('spit', { pos: from });
            z.attackAnim = 0.4;
          }
        }
      }
      // Screamer: periodic scream enrages nearby zombies
      if (z.type === 'screamer') {
        z.screamCd -= dt;
        if (z.screamCd <= 0 && distP < 22) {
          z.screamCd = 8;
          z.attackAnim = 0.9;
          audio.play('scream', { pos: { x: z.x, y: z.y + 1.7, z: z.z } });
          ring(new THREE.Vector3(z.x, z.y, z.z), 8, new THREE.Color(2.2, 0.6, 3.5));
          for (const o of zombies) if (o !== z && o.state !== 'dying' && Math.hypot(o.x - z.x, o.z - z.z) < 8) { o.enrageT = 6; ZF.setSurge(o.rig, true); }
        }
      }
      // Overlord: ground slam
      if (z.type === 'overlord') {
        z.slamCd -= dt;
        if (z.slamCd <= 0 && distP < 4.5 && dyP < 2) {
          z.slamCd = 6.5;
          z.attackAnim = 0.8;
          const p = new THREE.Vector3(z.x, z.y + 0.1, z.z);
          audio.play('slam', { pos: p }); audio.play('roar', { pos: p, vol: 0.6 });
          ring(p, 5, new THREE.Color(3, 0.6, 2.5));
          fx.dust.burst(p, 30, 4, COL.dust, 1.2, -0.4);
          for (const s of survivors()) {
            const d = Math.hypot(s.x - z.x, s.z - z.z);
            if (d < 5 && Math.abs(s.y - z.y) < 2) {
              hurtSurvivor(s, (35 + 20 * S.up.dmg) * (1 - d / 6), z.x, z.z, 'melee');
              survivorFx(s, 'kb', [((s.x - z.x) / (d || 1)) * 13, ((s.z - z.z) / (d || 1)) * 13]);
            }
          }
        }
      }
      // Exploder: detonate on contact
      if (z.type === 'exploder' && distP < 1.6 && dyP < 1.5 && tgt.who !== 'decoy') { killZombie(z, 'body', 'trap', false); continue; }
    }
    if (watchZombie(z, dt, distP, dyP)) continue;

    // ---- attacks ----
    const reach = (z.state === 'tearing' ? 2.3 : u.range) * Math.max(1, rig.scale * 0.85);
    const wantsAttack = possessedCtl ? z.pinAtk : true;
    if (wantsAttack && z.knockT <= 0 && !z.attacking && z.attackCd <= 0 && distP < reach && dyP < 1.6 && (z.state === 'chasing' || z.state === 'tearing') && tgt.who !== 'decoy' && z.type !== 'exploder') {
      z.attacking = true;
      z.windT = z.type === 'brute' || z.type === 'overlord' ? 0.85 : z.type === 'sprinter' ? 0.32 : 0.48;
      z.windMax = z.windT;
      z.attackTgt = tgt;
      audio.play('swipe', { pos: { x: z.x, y: z.y + 1.4, z: z.z } });
    }
    if (z.attacking) {
      z.windT -= dt;
      faceX = dxp; faceZ = dzp;
      if (z.windT <= 0) {
        z.attacking = false;
        z.attackCd = z.type === 'brute' || z.type === 'overlord' ? 2.2 : 1.1;
        const at = z.attackTgt || tgt;
        const ad = Math.hypot(at.x - z.x, at.z - z.z);
        if (ad < reach + 0.5 && Math.abs(at.y - z.y) < 1.8) {
          const dmg = u.dmg * (1 + 0.2 * S.up.dmg) * surgeDmg * (z.enrageT > 0 ? 1.15 : 1);
          hurtSurvivor(at, dmg, z.x, z.z, 'melee');
          if (z.type === 'brute') {
            survivorFx(at, 'kb', [((at.x - z.x) / (ad || 1)) * 11, ((at.z - z.z) / (ad || 1)) * 11]);
            audio.play('slam', { pos: { x: z.x, y: z.y, z: z.z } });
            fx.dust.burst(new THREE.Vector3(z.x + dxp * 0.3, z.y + 0.1, z.z + dzp * 0.3), 12, 2, COL.dust, 1, -0.5);
          }
        }
      }
    }

    // ---- movement ----
    let tvx = moving ? dirX * spd : 0, tvz = moving ? dirZ * spd : 0;
    z.vx = damp(z.vx, tvx, z.knockT > 0 ? 3 : 8, dt); z.vz = damp(z.vz, tvz, z.knockT > 0 ? 3 : 8, dt);
    // separation
    if (z.state === 'chasing' || z.state === 'outside') {
      for (const o of zombies) {
        if (o === z || o.state === 'dying') continue;
        const ox = z.x - o.x, oz = z.z - o.z;
        if (Math.abs(ox) > 1.2 || Math.abs(oz) > 1.2) continue;
        const d = Math.hypot(ox, oz), min = 0.38 * (rig.scale + o.rig.scale);
        if (d < min && d > 1e-4) { const push = (min - d) * 3.5; z.vx += (ox / d) * push; z.vz += (oz / d) * push; }
      }
    }
    _v.set(z.x + (z.vx + z.pvx) * dt, 0, z.z + (z.vz + z.pvz) * dt);
    z.pvx = z.pvz = 0;
    collideCircle(_v, 0.3 * Math.min(rig.scale, 1.3), z.y, 1.7, ignoreWin);
    // keep zombies off survivor capsules
    for (const s of survivors()) {
      const ox = _v.x - s.x, oz = _v.z - s.z, od = Math.hypot(ox, oz);
      if (od < 0.7 && Math.abs(s.y - z.y) < 1.5 && od > 1e-4) { _v.x = s.x + (ox / od) * 0.7; _v.z = s.z + (oz / od) * 0.7; }
    }
    z.x = _v.x; z.z = _v.z;
    z.y = groundHeight(z.x, z.z);
    // ---- facing ----
    const hv = Math.hypot(z.vx, z.vz);
    let th = z.heading;
    if (faceX !== null) th = Math.atan2(faceX, faceZ);
    else if (hv > 0.2) th = Math.atan2(z.vx, z.vz);
    let dh = th - z.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    z.heading += dh * Math.min(1, dt * 8);
    rig.root.position.set(z.x, z.y, z.z);
    rig.root.rotation.y = z.heading;
    animateZombie(z, dt, hv);
    if (z.enrageT <= 0 && z.wasEnraged) ZF.setSurge(rig, S.surgeT > 0);
    z.wasEnraged = z.enrageT > 0;
    // ---- voice ----
    z.groanT -= dt;
    if (z.groanT <= 0) {
      z.groanT = rand(3, 7);
      if (distP < 32) {
        const pos = { x: z.x, y: z.y + 1.6, z: z.z };
        if (z.type === 'sprinter' || z.type === 'climber') audio.play(Math.random() < 0.5 ? 'screech' : 'groan', { pos, pitch: 1.4 });
        else if (z.type === 'brute') audio.play(Math.random() < 0.3 ? 'roar' : 'groan', { pos, pitch: 0.6 });
        else if (z.type === 'overlord') audio.play(Math.random() < 0.4 ? 'overlord' : 'roar', { pos, pitch: 0.5 });
        else audio.play('groan', { pos, pitch: z.type === 'spitter' ? 1.15 : z.type === 'exploder' ? 0.8 : 1 });
      }
    }
  }
}
function animateZombie(z, dt, hv) {
  const r = z.rig;
  if (z.frozenT > 0) return;
  const fast = z.type === 'sprinter' || z.runner || z.type === 'climber';
  z.phase += dt * (1.2 + hv * (fast ? 1.6 : 2.6));
  const s = Math.sin(z.phase), c = Math.cos(z.phase);
  const walkAmp = Math.min(1, hv / 1.2);
  // knocked down: lie on the back, then get up
  if (z.knockT > 0) {
    const k = z.knockT > 1.2 ? (1.6 - z.knockT) / 0.4 : Math.min(1, z.knockT / 0.5);
    r.body.rotation.x = damp(r.body.rotation.x, -1.45 * k, 12, dt);
    r.armL.rotation.x = damp(r.armL.rotation.x, -2.5, 8, dt); r.armR.rotation.x = damp(r.armR.rotation.x, -2.5, 8, dt);
    return;
  }
  r.body.rotation.x = damp(r.body.rotation.x, z.type === 'crawler' ? 1.25 : 0, 10, dt);
  r.body.position.y = z.type === 'crawler' ? 0.12 : 0;
  r.legL.rotation.x = s * 0.65 * walkAmp; r.legR.rotation.x = -s * 0.65 * walkAmp;
  r.hips.position.y = 0.95 + Math.abs(c) * 0.05 * walkAmp;
  let lean = fast ? 0.42 : 0.18;
  if (z.type === 'brute' || z.type === 'overlord') lean = 0.25;
  if (z.type === 'exploder') lean = 0.05;
  let aL, aR;
  if (z.type === 'crawler') { aL = -2.2 + s * 0.9 * walkAmp; aR = -2.2 - s * 0.9 * walkAmp; lean = 0.1; r.legL.rotation.x *= 0.3; r.legR.rotation.x *= 0.3; }
  else if (fast) { aL = -s * 1.1 * walkAmp - 0.3; aR = s * 1.1 * walkAmp - 0.3; }
  else if (z.type === 'brute' || z.type === 'overlord') { aL = -0.4 + s * 0.4; aR = -0.4 - s * 0.4; }
  else if (z.type === 'spitter' || z.type === 'exploder') { aL = -0.2 + s * 0.3 * walkAmp; aR = -0.2 - s * 0.3 * walkAmp; }
  else { aL = -1.35 + s * 0.12; aR = -1.25 - s * 0.12; }
  if (z.state === 'tearing') { aL = -1.6 + Math.sin(z.phase * 3) * 0.5; aR = -1.6 - Math.sin(z.phase * 3) * 0.5; lean = 0.35; }
  if (z.vault > 0) { aL = aR = -2.8; lean = 0.6; r.hips.position.y = 0.95 + Math.sin((0.6 - z.vault) / 0.6 * Math.PI) * 0.7; }
  if (z.attacking) {
    const p = 1 - z.windT / z.windMax;
    aL = aR = lerp(-2.9, -0.8, p * p);
    lean = 0.1 + p * 0.4;
  }
  if (z.attackAnim > 0) {
    z.attackAnim -= dt;
    lean = -0.3;
    if (z.type === 'screamer') { aL = aR = -2.6; r.head.rotation.x = -0.5; }
    if (z.type === 'overlord') { aL = aR = -3.0 + (0.8 - z.attackAnim) * 3; }
  } else r.head.rotation.x = 0;
  r.armL.rotation.x = damp(r.armL.rotation.x, aL, 14, dt);
  r.armR.rotation.x = damp(r.armR.rotation.x, aR, 14, dt);
  r.spine.rotation.x = damp(r.spine.rotation.x, lean + (z.flinch > 0 ? -0.35 : 0), 10, dt);
  r.spine.rotation.z = Math.sin(z.phase * 0.5) * 0.06;
  r.head.rotation.z = Math.sin(z.phase * 0.7 + 1) * 0.15;
  if (z.type === 'exploder') { const k = 1 + Math.sin(S.time * 6 + z.phase) * 0.04; r.spine.scale.set(k, 1, k); }
}

// ============================================================================
// Barriers
// ============================================================================
const flyingPlanks = [];
function removePlank(laneId, quiet = false) {
  const b = barriers[laneId];
  if (b.planks <= 0) return;
  if (quiet) {
    b.planks--;
    const m = world.barriers[laneId].planks[b.planks];
    flyingPlanks.push({ m, t: 0, out: world.barriers[laneId].outSign });
    return;
  }
  b.planks--;
  const wb = world.barriers[laneId];
  const m = wb.planks[b.planks];
  flyingPlanks.push({ m, t: 0, out: wb.outSign });
  const l = b.lane;
  audio.play('plankTear', { pos: { x: l.x, y: l.floor + 1.2, z: l.z } });
  fx.dust.burst(new THREE.Vector3(l.x, l.floor + 1.2, l.z), 3, 1, COL.dust, 0.8, -0.2);
  if (S.mode === 'versus') net.send({ t: 'ev', k: 'plank' });
}
function addPlank(laneId, quiet = false) {
  const b = barriers[laneId];
  if (b.planks >= PLANKS) return;
  if (quiet && GUEST) {
    const m = world.barriers[laneId].planks[b.planks];
    const fpi = flyingPlanks.findIndex((f) => f.m === m); if (fpi >= 0) flyingPlanks.splice(fpi, 1);
    const base = m.userData.base; m.position.set(base.x, base.y, 0); m.rotation.set(base.rx, 0, 0); m.visible = true;
    b.planks++;
    return;
  }
  const m = world.barriers[laneId].planks[b.planks];
  const fpi = flyingPlanks.findIndex((f) => f.m === m); if (fpi >= 0) flyingPlanks.splice(fpi, 1);
  const base = m.userData.base;
  m.position.set(base.x, base.y, 0); m.rotation.set(base.rx, 0, 0); m.visible = true;
  m.scale.set(1, 1, 1.15);
  b.planks++;
  const l = b.lane;
  audio.play('plankRepair', { pos: { x: l.x, y: l.floor + 1.2, z: l.z } });
}
function updatePlanks(dt) {
  for (let i = flyingPlanks.length - 1; i >= 0; i--) {
    const f = flyingPlanks[i];
    f.t += dt;
    const b = f.m.userData.base;
    f.m.position.x = b.x + f.out * f.t * 3.2;
    f.m.position.y = b.y + f.t * 2 - f.t * f.t * 9;
    f.m.rotation.x = b.rx + f.t * 6;
    if (f.t > 0.7) { f.m.visible = false; flyingPlanks.splice(i, 1); }
  }
  for (const id in world.barriers) for (const m of world.barriers[id].planks) if (m.scale.z > 1) m.scale.z = Math.max(1, m.scale.z - dt);
}
function nearbyBarrier() {
  if (P.dead || P.down) return null;
  let best = null, bd = 2.4;
  for (const id in barriers) {
    const b = barriers[id], l = b.lane;
    if (Math.abs(P.pos.y - l.floor) > 1) continue;
    const d = Math.hypot(P.pos.x - l.in.x, P.pos.z - l.in.z);
    if (d < bd && b.planks < PLANKS) { bd = d; best = b; }
  }
  return best;
}
const holdE = () => keys.KeyE || keys.PadE;
function updateRepair(dt) {
  const b = nearbyBarrier();
  if (!b || !holdE() || P.down || P.dead || P.reloadT > 0 || reviveTarget()) { if (b) b.repairT = 0; return; }
  b.repairT += dt * (P.perks.has('quickhands') ? 2 : 1);
  if (b.repairT >= 0.8) {
    b.repairT = 0;
    addPlank(b.lane.id);
    if (GUEST) net.toHost({ a: 'plank', lane: b.lane.id });
    if (P.plankPts < POINTS.plankCapPerRound) { P.plankPts += POINTS.plank; addPoints(POINTS.plank, 'bonus'); }
  }
}
/** Sync plank visuals to an authoritative count (guest, Carpenter). */
function setPlanks(laneId, n) {
  const b = barriers[laneId];
  while (b.planks > n) removePlank(laneId, true);
  while (b.planks < n) addPlank(laneId, true);
}

// ---- co-op revive (hold E next to a downed teammate) ----
function reviveTarget() {
  if (!S.coop || P.down || P.dead) return null;
  const mate = G; // "the other survivor" on both machines
  if (!mate.active || !mate.down || mate.dead || mate.selfRev) return null;
  if (Math.hypot(mate.pos.x - P.pos.x, mate.pos.z - P.pos.z) > 2.2 || Math.abs(mate.pos.y - P.pos.y) > 1.5) return null;
  return mate;
}
function updateRevive(dt) {
  const t = reviveTarget();
  if (!t || !holdE()) { P.reviveK = 0; ui.revive.hidden = true; return; }
  P.reviveK += dt / CONFIG.reviveTime;
  ui.revive.hidden = false;
  ui.reviveFill.style.width = `${Math.min(100, P.reviveK * 100)}%`;
  if (P.reviveK >= 1) {
    P.reviveK = 0; ui.revive.hidden = true;
    P.stats.revives++;
    addPoints(250, 'bonus');
    audio.play('revive');
    if (GUEST) net.toHost({ a: 'revive' });
    else { G.down = false; net.toGuest({ t: 'revived' }); toastFeed('You revived Survivor 2', '#7cf'); }
  }
}

// ============================================================================
// Doors
// ============================================================================
function openDoor(d) {
  if (doorsOpen.has(d.id)) return;
  doorsOpen.add(d.id);
  doorBlock[d.id].active = false;
  S.unlocked.add(d.opens);
  world.doors[d.id].openT = 0;
  audio.play('door', { pos: { x: (d.x1 + d.x2) / 2, y: 1.5, z: (d.z1 + d.z2) / 2 } });
  fx.dust.burst(new THREE.Vector3((d.x1 + d.x2) / 2, 1, (d.z1 + d.z2) / 2), 25, 3, COL.dust, 1.5, -0.4);
  rebuildNav();
  toastFeed(`${ZONES[d.opens].name} opened`, '#ffd27a');
}
function relockDoor(id, dur) {
  const d = DOORS.find((x) => x.id === id);
  if (!d || !doorsOpen.has(id) || S.relocked[id]) return false;
  S.relocked[id] = dur;
  doorBlock[id].active = true;
  const wd = world.doors[id]; wd.openT = -1; wd.group.visible = true; wd.group.position.y = 0; wd.group.rotation.z = 0;
  const alongX = d.x2 - d.x1 > d.z2 - d.z1;
  const pushOut = (p) => {
    if (!inBox2D(d, p.x, p.z, 0.45)) return;
    if (alongX) p.z = p.z < (d.z1 + d.z2) / 2 ? d.z1 - 0.5 : d.z2 + 0.5;
    else p.x = p.x < (d.x1 + d.x2) / 2 ? d.x1 - 0.5 : d.x2 + 0.5;
  };
  pushOut(P.pos); for (const z of zombies) pushOut(z);
  rebuildNav();
  const pos = { x: (d.x1 + d.x2) / 2, y: 1.5, z: (d.z1 + d.z2) / 2 };
  audio.play('locked', { pos });
  toastFeed(`⛓ The ${d.name} slammed shut! (${Math.round(dur)}s)`, '#f96');
  return true;
}
function unlockRelocked(id) {
  delete S.relocked[id];
  doorBlock[id].active = false;
  world.doors[id].openT = 0;
  rebuildNav();
}
function updateDoors(dt) {
  if (!GUEST) for (const id of Object.keys(S.relocked)) { S.relocked[id] -= dt; if (S.relocked[id] <= 0) unlockRelocked(id); }
  for (const id in world.doors) {
    const wd = world.doors[id];
    if (wd.openT < 0 || wd.openT > 2) continue;
    wd.openT += dt;
    const k = Math.min(1, wd.openT / 1.2);
    if (wd.style === 'blast') wd.group.position.y = k * 3.5;
    else if (wd.style === 'gate') { wd.group.position.y = -k * 3.7; }
    else { wd.group.position.y = -k * k * 4; wd.group.rotation.z = k * 0.2; }
    if (wd.openT > 1.3) wd.group.visible = wd.style === 'blast';
  }
}

// ============================================================================
// The train: one car, three stations. The host drives; the guest follows `tn` in the state stream.
// ============================================================================
const TR = { at: TRAIN.home, to: TRAIN.home, state: 'docked', t: 0, dur: 1, x: 0, cd: 0, door: 1, blocks: [], doorBlocks: [], rollT: 0, hitT: 0 };
const TR_STATES = ['docked', 'leaving', 'moving'];
function initTrain() {
  const { half: h, wall: w, z1, z2, y } = TRAIN, [d1, d2] = TRAIN.doors;
  const add = (lx1, lx2, za, zb, active = true) => { const b = { lx1, lx2, x1: 0, x2: 0, z1: za, z2: zb, y1: y, y2: y + TRAIN.h, tag: 'train', active, nonav: false }; blockers.push(b); TR.blocks.push(b); return b; };
  add(-h, h, z2 - w, z2);
  add(-h, -h + w, z1, z2); add(h - w, h, z1, z2);
  add(-h, d1[0], z1, z1 + w); add(d1[1], d2[0], z1, z1 + w); add(d2[1], h, z1, z1 + w);
  for (const [a, b] of TRAIN.doors) TR.doorBlocks.push(add(a, b, z1, z1 + w, false));
  resetTrain();
}
function setTrainX(x) {
  TR.x = x;
  for (const b of TR.blocks) { b.x1 = x + b.lx1; b.x2 = x + b.lx2; }
  if (world.train) world.train.setX(x);
}
function resetTrain() {
  Object.assign(TR, { at: TRAIN.home, to: TRAIN.home, state: 'docked', t: 0, cd: 0, door: 1, hitT: 0 });
  for (const b of TR.doorBlocks) b.active = false;
  for (const b of TR.blocks) b.nonav = false;
  setTrainX(STATIONS[TRAIN.home].x);
  world.train.setDoors(1);
}
const inTrain = (p) => Math.abs(p.x - TR.x) < TRAIN.half - 0.05 && p.z > TRAIN.z1 + 0.05 && p.z < TRAIN.z2 - 0.05 && p.y < TRAIN.y + 1.6;
const trainPos = () => ({ x: TR.x, y: TRAIN.y + 1, z: (TRAIN.z1 + TRAIN.z2) / 2 });
/** Someone pressed a button: send the train to station `to`. */
function sendTrain(to) {
  if (TR.state !== 'docked' || TR.cd > 0 || to === TR.at || !STATIONS[to]) return;
  if (!hasPower()) { audio.play('deny'); return; }
  if (GUEST) { net.toHost({ a: 'train', to }); return; }
  trainLeaving(to);
}
function trainLeaving(to) { TR.to = to; TR.state = 'leaving'; TR.t = 0; audio.play('trainChime', { pos: trainPos() }); }
function trainGo() {
  TR.state = 'moving'; TR.t = 0; TR.dur = Math.abs(STATIONS[TR.to].x - STATIONS[TR.at].x) / TRAIN.speed + 2.5; TR.rollT = 0; TR.braked = false;
  for (const b of TR.doorBlocks) b.active = true;
  for (const b of TR.blocks) b.nonav = true; // pathfinding ignores it while it moves
  // nobody gets shut in the doors
  for (const p of [P.down || !P.dead ? P.pos : null, ...(GUEST ? [] : zombies)]) if (p && Math.abs(p.x - TR.x) < TRAIN.half && p.z > TRAIN.z1 - 0.35 && p.z < TRAIN.z1 + 0.65 && p.y < -1) p.z = TRAIN.z1 + 0.7;
  if (!GUEST) rebuildNav();
}
function trainDock(at) {
  TR.at = TR.to = at; TR.state = 'docked'; TR.t = 0; TR.cd = TRAIN.cooldown;
  const dx = STATIONS[at].x - TR.x; if (inTrain(P.pos)) P.pos.x += dx; setTrainX(STATIONS[at].x);
  for (const b of TR.doorBlocks) b.active = false;
  for (const b of TR.blocks) b.nonav = false;
  // anyone standing where a wall just stopped
  for (const p of [P.pos, ...(GUEST ? [] : zombies)]) if (p.y < -1) collideCircle(p, 0.35, TRAIN.y, 1.7);
  if (!GUEST) rebuildNav();
  audio.play('trainDoors', { pos: trainPos() });
  if (inTrain(P.pos)) banner(`${STATIONS[at].name} STATION`, 'Mind the gap', '#8fe0ff', 2.5);
}
function updateTrain(dt) {
  TR.cd = Math.max(0, TR.cd - dt); TR.hitT = Math.max(0, TR.hitT - dt);
  if (TR.state === 'leaving') { TR.t += dt; if (TR.t >= TRAIN.warn && !GUEST) trainGo(); }
  else if (TR.state === 'moving') {
    TR.t = Math.min(TR.dur, TR.t + dt);
    const k = TR.t / TR.dur, e = k * k * (3 - 2 * k);
    const x = lerp(STATIONS[TR.at].x, STATIONS[TR.to].x, e), dx = x - TR.x;
    const riders = [P.pos, ...(GUEST ? [] : zombies.filter((z) => z.state !== 'dying'))].filter(inTrain);
    setTrainX(x);
    for (const r of riders) { r.x += dx; if (r.ax !== undefined) { r.ax += dx; r.wt = 0; r.farT = 0; } }
    // hit anything on the track
    const onTrack = (p) => p.y < -1 && Math.abs(p.x - TR.x) < TRAIN.half + 0.5 && p.z > TRAIN.z1 - 0.3 && p.z < TRAIN.z2 + 0.3 && !riders.includes(p);
    if (Math.abs(dx) > 0.01) {
      if (!P.dead && onTrack(P.pos)) {
        P.pos.z = TRAIN.walkZ; P.kb.set(Math.sign(dx) * 7, 0, 0);
        if (TR.hitT <= 0) { TR.hitT = 1; hurtPlayer(70, TR.x, TRAIN.z1 + 1.5); toastFeed('Stay off the track!', '#f96'); }
      }
      if (!GUEST) for (const z of [...zombies]) {
        if (z.state === 'dying' || !onTrack(z)) continue;
        if (z.type === 'brute' || z.type === 'overlord') { z.z = TRAIN.walkZ; z.knockT = 1.6; damageZombie(z, z.maxHp * (z.type === 'brute' ? 0.5 : 0.06), 'body', 'trap'); } else killZombie(z, 'body', 'trap', false);
      }
    }
    TR.rollT -= dt; if (TR.rollT <= 0) { TR.rollT = 0.42; audio.play('trainRoll', { pos: trainPos(), vol: 0.25 + 0.75 * Math.sin(k * Math.PI) }); }
    if (k > 0.72 && !TR.braked) { TR.braked = true; audio.play('trainBrake', { pos: trainPos() }); }
    if (inTrain(P.pos)) S.shake = Math.max(S.shake, 0.22 * Math.sin(k * Math.PI));
    if (TR.t >= TR.dur && !GUEST) trainDock(TR.to);
  }
  const wantDoor = TR.state === 'docked' || (TR.state === 'leaving' && TR.t < TRAIN.warn - 0.7) ? 1 : 0;
  TR.door = damp(TR.door, wantDoor, 7, dt); world.train.setDoors(TR.door);
  const ok = hasPower() && TR.state === 'docked' && TR.cd <= 0;
  for (const l of world.callLamps) l.material.color.setRGB(ok ? 0.5 : 2.5, ok ? 3 : 0.4, ok ? 0.8 : 0.2);
}
/** Guest: follow the host's train. */
function syncTrain([at, to, si, t, cd]) {
  const st = TR_STATES[si] || 'docked';
  TR.cd = cd;
  if (st === 'docked') { if (TR.state !== 'docked' || TR.at !== at) trainDock(at); TR.cd = cd; return; }
  if (TR.at !== at) { TR.at = at; setTrainX(STATIONS[at].x); }
  if (st === 'leaving') { if (TR.state !== 'leaving') { trainLeaving(to); TR.t = t; } return; }
  TR.to = to;
  if (TR.state !== 'moving') { trainGo(); TR.t = t; } else if (Math.abs(TR.t - t) > 0.35) TR.t = t;
}
/** Walking (or riding) somewhere new wakes that district up: its windows start letting zombies in. */
function updateDistricts(dt) {
  S.distT = (S.distT || 0) - dt; if (S.distT > 0) return; S.distT = 0.25;
  for (const s of survivors(true)) {
    const id = zoneAt(s.x, s.z);
    if (!id || S.unlocked.has(id)) continue;
    S.unlocked.add(id);
    if (id === 'docks' || id === 'hospital') banner(ZONES[id].name.toUpperCase(), 'New district: the horde follows you here', '#ffb030', 3.5);
    else toastFeed(`Reached ${ZONES[id].name}`, '#ffd27a');
  }
}

// ============================================================================
// Mystery Box, Aether Forge, perks, armor, extraction
// ============================================================================
const BOX = { spot: 0, state: 'idle', t: 0, weapon: null, uses: 0, display: null, cycleT: 0, teddy: null, models: {} };
function boxDisplayModel(id) {
  if (!BOX.models[id]) {
    let m;
    if (id === 'turret') { m = buildTurret().group; m.scale.setScalar(0.55); m.rotation.set(0, 0, 0); }
    else if (id === 'decoy') { m = buildDecoy().group; m.scale.setScalar(1.4); }
    else { m = buildWeaponModel(id, vmMats, false).group; m.scale.setScalar(2.0); }
    BOX.models[id] = m;
  }
  return BOX.models[id];
}
const boxCost = () => BOX_COST * (S.gouge ? 2 : 1);
function boxItemName(id) { return WEAPONS[id] ? WEAPONS[id].name : EQUIP_NAMES[id]; }
function boxItemTier(id) { return WEAPONS[id] ? WEAPONS[id].tier : 'equip'; }
function placeBox(spotIdx) {
  BOX.spot = spotIdx;
  const s = BOX_SPOTS[spotIdx];
  const y = groundHeight(s.x, s.z);
  world.box.group.position.set(s.x, y + 0.14, s.z);
  world.box.group.rotation.y = Math.atan2(s.face[0], s.face[1]);
  world.box.group.visible = true;
  world.box.light.position.set(s.x + s.face[0] * 0.8, y + 1.6, s.z + s.face[1] * 0.8);
  world.box.lid.rotation.x = 0;
  world.box.group.scale.setScalar(1);
}
function setBoxDisplay(obj) {
  if (BOX.display) world.box.anchor.remove(BOX.display);
  BOX.display = obj;
  if (obj) { obj.rotation.set(0, Math.PI / 2, 0); world.box.anchor.add(obj); }
}
function useBox() {
  if (BOX.state === 'idle') {
    if (!spend(boxCost())) return;
    BOX.paid = boxCost();
    BOX.state = 'rolling'; BOX.t = 0; BOX.cycleT = 0; BOX.uses++;
    const others = BOX_SPOTS.map((s, i) => i).filter((i) => i !== BOX.spot && S.unlocked.has(BOX_SPOTS[i].zone));
    BOX.teddyRoll = (BOX.uses >= 3 && others.length > 0 && Math.random() < 0.16 && !GUEST) || S.jinx;
    if (S.jinx) { S.jinx = false; if (GUEST) net.toHost({ a: 'jinxUsed' }); }
    const exclude = P.weapons.map((w) => w.id);
    if (P.tactical) exclude.push(P.tactical.id);
    BOX.weapon = rollBox(exclude);
    audio.play('boxJingle', { pos: world.box.group.position });
  } else if (BOX.state === 'ready') {
    const id = BOX.weapon;
    if (EQUIP_IDS.includes(id)) {
      P.tactical = { id, charges: EQUIPMENT[id].charges };
      toastFeed(`Took ${EQUIP_NAMES[id]} — press Q to use (${P.tactical.charges})`, TIER_COLORS.equip);
      audio.play('swap');
    } else {
      giveWeapon(id);
      toastFeed(`Took ${WEAPONS[id].name}`, TIER_COLORS[WEAPONS[id].tier]);
    }
    setBoxDisplay(null);
    BOX.state = 'closing'; BOX.t = 0;
  }
}
function updateBox(dt) {
  const wb = world.box;
  BOX.t += dt;
  wb.beam.material.opacity = 0.14 + Math.sin(S.time * 2) * 0.04;
  if (BOX.state === 'rolling') {
    wb.lid.rotation.x = damp(wb.lid.rotation.x, -1.9, 6, dt);
    BOX.cycleT -= dt;
    const slow = BOX.t > 3 ? 0.35 : BOX.t > 2 ? 0.2 : 0.1;
    if (BOX.cycleT <= 0) {
      BOX.cycleT = slow;
      const ids = Object.keys(WEAPONS);
      setBoxDisplay(boxDisplayModel(ids[Math.floor(Math.random() * ids.length)]));
    }
    if (BOX.display) BOX.display.position.y = Math.min(0.7, BOX.t * 0.2);
    if (BOX.t >= 4.2) {
      BOX.t = 0;
      if (BOX.teddyRoll) {
        BOX.state = 'teddy';
        if (!BOX.teddy) BOX.teddy = buildTeddy();
        setBoxDisplay(BOX.teddy); BOX.teddy.position.y = 0.7;
        audio.play('teddy', { pos: wb.group.position });
      } else {
        BOX.state = 'ready';
        setBoxDisplay(boxDisplayModel(BOX.weapon)); BOX.display.position.y = 0.7;
        audio.play('boxReady', { pos: wb.group.position });
      }
    }
  } else if (BOX.state === 'ready') {
    if (BOX.display) { BOX.display.position.y = 0.7 - Math.max(0, BOX.t - 6) * 0.3; BOX.display.rotation.x = Math.sin(S.time * 2) * 0.05; }
    if (BOX.t > 8) { setBoxDisplay(null); BOX.state = 'closing'; BOX.t = 0; }
  } else if (BOX.state === 'closing') {
    wb.lid.rotation.x = damp(wb.lid.rotation.x, 0, 6, dt);
    if (BOX.t > 0.6) { BOX.state = 'idle'; wb.lid.rotation.x = 0; }
  } else if (BOX.state === 'teddy') {
    if (BOX.t > 1.6) {
      wb.group.position.y += dt * (BOX.t - 1.4) * 6;
      wb.group.rotation.y += dt * 4;
    }
    if (BOX.t > 3.4) {
      setBoxDisplay(null);
      const refund = BOX.paid || BOX_COST;
      addPoints(refund, 'silent'); pointsPop(`+${refund}`, '#9f9');
      if (GUEST) {
        // the host owns the box location; just reset our local box
        toastFeed('Teddy bear! (refunded)', '#9cf');
        placeBox(BOX.spot); BOX.state = 'idle';
      } else {
        wb.group.visible = false;
        toastFeed('The Mystery Box moved! (refunded)', '#9cf');
        BOX.state = 'moving'; BOX.t = 0;
      }
    }
  } else if (BOX.state === 'moving') {
    if (BOX.t > 2.5) {
      const others = BOX_SPOTS.map((s, i) => i).filter((i) => i !== BOX.spot && S.unlocked.has(BOX_SPOTS[i].zone));
      placeBox(others.length ? others[Math.floor(Math.random() * others.length)] : BOX.spot);
      BOX.uses = 0; BOX.state = 'idle';
    }
  }
  wb.light.intensity = BOX.state === 'rolling' || BOX.state === 'ready' ? 18 + Math.sin(S.time * 20) * 4 : 8;
}

const FORGE = { state: 'idle', t: 0, w: null, display: null };
function useForge() {
  const w = curW();
  if (FORGE.state === 'idle') {
    if (!w) return;
    if (!hasPower()) { audio.play('deny'); toastFeed('The Aether Forge has no power', '#f96'); return; }
    if (w.pap) { audio.play('deny'); toastFeed('Already Aether-Forged', '#c9f'); return; }
    if (!spend(PAP.cost)) return;
    FORGE.w = w; FORGE.state = 'working'; FORGE.t = 0;
    P.weapons.splice(P.cur, 1);
    P.cur = 0; P.reloadT = 0; equipModel();
    const disp = buildWeaponModel(w.id, vmMats, false).group; disp.scale.setScalar(1.8); disp.rotation.y = Math.PI / 2;
    FORGE.display = disp; world.pap.anchor.add(disp);
    audio.play('pap', { pos: world.pap.group.position });
  } else if (FORGE.state === 'ready') {
    giveWeapon(FORGE.w.id, true);
    toastFeed(`${weaponStats(FORGE.w.id, true).name} forged!`, '#e7f');
    world.pap.anchor.remove(FORGE.display); FORGE.display = null;
    FORGE.state = 'idle'; FORGE.w = null;
  }
}
function updateForge(dt) {
  FORGE.t += dt;
  const l = world.pap.light;
  l.intensity = FORGE.state === 'working' ? 16 + Math.random() * 30 : 16 + Math.sin(S.time * 1.5) * 4;
  if (FORGE.state === 'working') {
    if (FORGE.display) FORGE.display.position.z = -Math.min(1, FORGE.t / 1.2) * 0.9;
    if (Math.random() < 0.4) fx.glow.burst(world.pap.anchor.getWorldPosition(new THREE.Vector3()), 2, 2, COL.purple, 0.5, 1);
    if (FORGE.t > 3.4) {
      FORGE.state = 'ready'; FORGE.t = 0;
      world.pap.anchor.remove(FORGE.display);
      FORGE.display = buildWeaponModel(FORGE.w.id, vmMats, true).group; FORGE.display.scale.setScalar(1.8); FORGE.display.rotation.y = Math.PI / 2;
      world.pap.anchor.add(FORGE.display);
    }
  } else if (FORGE.state === 'ready') {
    if (FORGE.display) FORGE.display.position.z = Math.min(1, FORGE.t * 2) * 0.1;
    if (FORGE.t > 15) {
      world.pap.anchor.remove(FORGE.display); FORGE.display = null; FORGE.state = 'idle';
      toastFeed('The forged weapon was lost to the Aether…', '#f6a');
      if (P.weapons.length === 0) giveWeapon('m1911');
      FORGE.w = null;
    }
  }
}

const hasPower = () => S.power && S.blackoutT <= 0;
/** Easter-egg reward: instantly Aether-Forge the weapon in hand. */
function freeForge() {
  const w = curW();
  if (!w || w.pap) { addPoints(2500, 'bonus'); toastFeed('Free Forge: +2500 points instead', '#e7f'); return; }
  const idx = P.cur;
  P.weapons[idx] = makeWeapon(w.id, true);
  equipModel();
  audio.play('pap');
  toastFeed(`${P.weapons[idx].stats.name} — forged by the Aether!`, '#e7f');
}
function buyPerk(id) {
  const p = PERKS[id];
  if (P.perks.has(id)) return;
  if (P.down || P.drinkT > 0) return;
  if (!hasPower()) { audio.play('deny'); toastFeed('No power — throw the switch in the bunker', '#f96'); return; }
  if (!spend(p.cost)) return;
  P.perks.add(id);
  if (P.reloadT > 0) cancelReload();
  P.drinkT = 1.6; P.drinkColor = p.color;
  audio.play('perk');
  if (id === 'ironhide') { P.maxHp = 250; P.hp = 250; }
  renderPerks();
  toastFeed(`${p.name}: ${p.desc}`, p.color);
}

const EXT = { state: 'locked', t: 0, heli: null, sound: null, alarmT: 0 };
S.ext = EXT;
function callExtraction(paidByGuest = false) {
  if (EXT.state !== 'locked' || !MODES[S.mode].extraction) return;
  if (GUEST) { if (spend(CONFIG.extractionCost)) net.toHost({ a: 'ext' }); return; }
  if (!paidByGuest && !spend(CONFIG.extractionCost)) return;
  EXT.state = 'countdown'; EXT.t = CONFIG.extractionTime;
  if (!EXT.heli) { EXT.heli = buildHelicopter(T); scene.add(EXT.heli.group); }
  EXT.heli.group.visible = true;
  EXT.sound = audio.startHeli();
  banner('EXTRACTION INBOUND', `Survive ${CONFIG.extractionTime} seconds, then board on the helipad`, '#ff6a4a', 5);
  audio.play('alarm', { pos: { x: 0, y: 5, z: -45 } });
  if (S.mode === 'versus') net.send({ t: 'ev', k: 'extract', msg: 'Survivor called the extraction helicopter!' });
  ui.ext.hidden = false;
}
function updateExtraction(dt) {
  const term = world.terminal;
  if (EXT.state === 'locked') {
    const allowed = MODES[S.mode].extraction;
    const ready = allowed && P.points >= CONFIG.extractionCost;
    world.beaconLight.intensity = ready ? 8 + Math.sin(S.time * 4) * 6 : 0;
    term.beacon.material.color.setRGB(ready ? 6 : 0.6, ready ? 0.3 : 0.05, 0.05);
    if (Math.floor(S.time * 2) !== EXT._lastDraw) {
      EXT._lastDraw = Math.floor(S.time * 2);
      if (!allowed) term.draw(['EXTRACTION UPLINK', 'OFFLINE', 'ENDLESS MODE'], '#ff5040');
      else term.draw(['EXTRACTION UPLINK', `${fmt(CONFIG.extractionCost)} PTS`, ready ? '▶ READY ◀' : `${fmt(Math.max(0, CONFIG.extractionCost - P.points))} SHORT`], ready ? '#40ff70' : '#ff5040');
    }
    return;
  }
  if (!EXT.heli) { EXT.heli = buildHelicopter(T); scene.add(EXT.heli.group); }
  if (!EXT.sound && EXT.state !== 'won') { EXT.sound = audio.startHeli(); EXT.heli.group.visible = true; ui.ext.hidden = false; }
  const h = EXT.heli;
  const pad = EXTRACTION.pad;
  h.rotor.rotation.y += dt * 28; h.tailRotor.rotation.x += dt * 40;
  h.strobe.visible = Math.sin(S.time * 12) > 0.6;
  world.beaconLight.intensity = 14 * (Math.sin(S.time * 10) > 0 ? 1 : 0.1);
  term.beacon.material.color.setRGB(6, 0.3, 0.05);
  for (const [i, m] of world.padLights.entries()) m.visible = Math.floor(S.time * 8) % 12 === i || EXT.state === 'landed';
  if (EXT.state === 'countdown') {
    if (!GUEST) EXT.t -= dt;
    const k = 1 - Math.max(0, EXT.t) / CONFIG.extractionTime;
    const e = 1 - Math.pow(1 - k, 2.2);
    const start = new THREE.Vector3(-110, 45, -150), hover = new THREE.Vector3(pad.x, 22, pad.z - 4);
    const p = start.clone().lerp(hover, Math.min(1, e / 0.85));
    if (k > 0.85) p.y = lerp(22, 4.0, (k - 0.85) / 0.15);
    h.group.position.copy(p);
    h.group.rotation.y = Math.atan2(pad.x - p.x, pad.z - p.z) + Math.PI;
    h.group.rotation.z = Math.sin(S.time * 0.8) * 0.05;
    world.heliSpot.intensity = 400;
    world.heliSpot.position.copy(p).add(new THREE.Vector3(0, 1, 0));
    if (EXT.sound) { EXT.sound.setPos(p.x, p.y, p.z); EXT.sound.setVol(0.25 + k * 0.6); }
    setText(ui.ext, `EXTRACTION ${Math.max(0, EXT.t).toFixed(1)}s`);
    EXT.alarmT -= dt; if (EXT.alarmT <= 0) { EXT.alarmT = 5; audio.play('alarm', { pos: { x: 0, y: 5, z: -45 } }); }
    if (Math.floor(S.time * 2) !== EXT._lastDraw) { EXT._lastDraw = Math.floor(S.time * 2); term.draw(['HELO INBOUND', `${Math.ceil(Math.max(0, EXT.t))} SEC`, 'HOLD THE ROOF'], '#ffb030'); }
    if (EXT.t <= 0 && !GUEST) {
      EXT.state = 'landed';
      h.group.position.set(pad.x, 4.0, pad.z); h.group.rotation.z = 0;
      banner('BOARD THE HELICOPTER!', 'Get onto the helipad', '#7dff8a', 6);
      setText(ui.ext, 'BOARD THE HELICOPTER!');
      term.draw(['HELO ON PAD', 'BOARD NOW', ''], '#40ff70');
    }
  } else if (EXT.state === 'landed') {
    h.group.position.set(pad.x, 4.0 + Math.sin(S.time * 3) * 0.04, pad.z);
    if (!GUEST) {
      for (const s of survivors()) {
        if (Math.hypot(s.x - pad.x, s.z - pad.z) < CONFIG.boardRadius && s.y > 3) {
          EXT.state = 'won';
          endGame('survivor', s.who === 'guest' ? 'Survivor 2 reached the helicopter' : 'Extracted by helicopter');
          break;
        }
      }
    }
  }
}

// ============================================================================
// Interactables
// ============================================================================
const interactables = [];
function initInteractables() {
  const front = (o, dist = 0.9) => ({ x: o.x + o.face[0] * dist, z: o.z + o.face[1] * dist });
  for (const wb of WALLBUYS) {
    const p = front(wb, 0.7);
    if (wb.weapon === 'bowie') {
      interactables.push({
        x: p.x, z: p.z, y: groundHeight(p.x, p.z), r: 1.7,
        prompt() { return P.melee === 'bowie' ? null : `Press <kbd>E</kbd> to buy the Bowie Knife — one-hit kills through round 6 <em>[${fmt(WALLBUY_PRICES.bowie)}]</em>`; },
        use() { if (P.melee !== 'bowie' && spend(WALLBUY_PRICES.bowie)) { P.melee = 'bowie'; audio.play('knife'); toastFeed('Bowie Knife equipped (V / F to stab)', '#ddd'); } },
      });
      continue;
    }
    interactables.push({
      x: p.x, z: p.z, y: groundHeight(p.x, p.z), r: 1.7,
      prompt() {
        const def = WEAPONS[wb.weapon];
        const has = P.weapons.find((w) => w.id === wb.weapon);
        if (has) {
          const c = has.pap ? 2500 : Math.round(WALLBUY_PRICES[wb.weapon] / 2);
          return has.reserve >= has.stats.reserve ? null : `Press <kbd>E</kbd> for ${def.name} ammo <em>[${fmt(c)}]</em>`;
        }
        return `Press <kbd>E</kbd> to buy ${def.name} <em>[${fmt(WALLBUY_PRICES[wb.weapon])}]</em>`;
      },
      use() {
        const has = P.weapons.find((w) => w.id === wb.weapon);
        if (has) {
          const c = has.pap ? 2500 : Math.round(WALLBUY_PRICES[wb.weapon] / 2);
          if (has.reserve >= has.stats.reserve || !spend(c)) return;
          has.reserve = has.stats.reserve; has.mag = has.stats.mag; audio.play('reload', { time: 0.6 });
        } else if (spend(WALLBUY_PRICES[wb.weapon])) giveWeapon(wb.weapon);
      },
    });
  }
  for (const d of DOORS) {
    interactables.push({
      x: (d.x1 + d.x2) / 2, z: (d.z1 + d.z2) / 2, y: 0, r: 2.8, noFace: true,
      prompt() {
        if (S.relocked[d.id]) return `${d.name} is jammed shut by the Commander…`;
        return doorsOpen.has(d.id) ? null : `Press <kbd>E</kbd> to open ${d.name} → ${ZONES[d.opens].name} <em>[${fmt(d.cost)}]</em>`;
      },
      use() {
        if (doorsOpen.has(d.id) || !spend(d.cost)) return;
        if (GUEST) net.toHost({ a: 'door', id: d.id });
        openDoor(d);
      },
    });
  }
  for (const [id, p] of Object.entries(PERKS)) {
    const f = front(p, 0.9);
    interactables.push({
      x: f.x, z: f.z, y: groundHeight(f.x, f.z), r: 1.6,
      prompt() {
        if (P.perks.has(id)) return null;
        if (!hasPower()) return `<b style="color:${p.color}">${p.name}</b> — <span style="color:#f96">no power</span>`;
        return `Press <kbd>E</kbd> to buy <b style="color:${p.color}">${p.name}</b> — ${p.desc} <em>[${fmt(p.cost)}]</em>`;
      },
      use() { buyPerk(id); },
    });
  }
  // power switch
  {
    const f = front(POWER_SWITCH, 0.8);
    interactables.push({
      x: f.x, z: f.z, y: 0, r: 1.7,
      prompt() {
        if (S.blackoutT > 0) return 'The Commander has cut the power…';
        return S.power ? null : 'Press <kbd>E</kbd> to turn on the <b style="color:#ffd040">POWER</b> (perks + Aether Forge)';
      },
      use() { if (S.power) return; if (GUEST) net.toHost({ a: 'power' }); else turnPowerOn(); },
    });
  }
  // wonder-weapon workbench
  {
    const f = front(WORKBENCH, 0.9);
    interactables.push({
      x: f.x, z: f.z, y: 0, r: 1.8,
      prompt() {
        if (S.partsHave < 3) return `Workbench — <b style="color:#7ac8ff">${S.partsHave}/3</b> Cryo Blaster parts found`;
        if (P.weapons.some((w) => w.id === 'cryo')) return null;
        const me = GUEST ? 'guest' : 'host';
        return S.crafted[me] ? `Press <kbd>E</kbd> to re-take the <b style="color:#7ac8ff">Cryo Blaster</b> <em>[1500]</em>` : 'Press <kbd>E</kbd> to build the <b style="color:#7ac8ff">Cryo Blaster</b>';
      },
      use() {
        if (S.partsHave < 3 || P.weapons.some((w) => w.id === 'cryo')) return;
        const me = GUEST ? 'guest' : 'host';
        if (S.crafted[me] && !spend(1500)) return;
        S.crafted[me] = true;
        if (GUEST) net.toHost({ a: 'craft' });
        giveWeapon('cryo');
        audio.play('craft');
        banner('CRYO BLASTER', 'Wonder weapon assembled — freeze them solid', '#7ac8ff', 3);
      },
    });
  }
  // wonder-weapon parts (only the three chosen spots are live each game)
  PART_SPOTS.forEach((sp, i) => {
    interactables.push({
      x: sp.x, z: sp.z, y: groundHeight(sp.x, sp.z), r: 1.6, noFace: true,
      prompt() {
        const k = S.parts.findIndex((p) => p.spot === i && !p.got);
        return k < 0 ? null : `Press <kbd>E</kbd> to pick up the <b style="color:#7ac8ff">${PART_NAMES[S.parts[k].n]}</b>`;
      },
      use() { if (GUEST) net.toHost({ a: 'part', spot: i }); else collectPart(i, 'host'); },
    });
  });
  // survivor traps
  for (const [id, st] of Object.entries(S_TRAPS)) {
    const f = front(st.lever, 0.8);
    interactables.push({
      x: f.x, z: f.z, y: 0, r: 1.6,
      prompt() {
        const s = S.sTraps[id] || { t: 0, cd: 0 };
        if (s.t > 0) return `${st.name} is active (${Math.ceil(s.t)}s)`;
        if (s.cd > 0) return `${st.name} recharging (${Math.ceil(s.cd)}s)`;
        return `Press <kbd>E</kbd> to activate the <b style="color:${st.color}">${st.name}</b> <em>[${fmt(st.cost)}]</em>`;
      },
      use() {
        const s = S.sTraps[id] || { t: 0, cd: 0 };
        if (s.t > 0 || s.cd > 0 || !spend(st.cost)) return;
        if (GUEST) net.toHost({ a: 'strap', id }); else activateSTrap(id);
      },
    });
  }
  // train: panels inside the car, a call post at every station
  for (const dir of [-1, 1]) interactables.push({
    get x() { return TR.x + dir * 1.1; }, z: TRAIN.z2 - 0.8, y: TRAIN.y, r: 1.5,
    prompt() {
      const st = STATIONS[TR.at + dir];
      if (TR.state === 'moving') return null;
      if (TR.state === 'leaving') return `Departing for ${STATIONS[TR.to].name}…`;
      if (!hasPower()) return 'The train has no power — throw the switch in the bunker';
      if (!st) return 'End of the line';
      if (TR.cd > 0) return `Train ready in ${Math.ceil(TR.cd)}s`;
      return `Press <kbd>E</kbd> to ride ${dir < 0 ? 'west' : 'east'} to <b style="color:#8fe0ff">${st.name}</b>`;
    },
    use() { sendTrain(TR.at + dir); },
  });
  STATIONS.forEach((st, i) => interactables.push({
    x: st.x + 11.2, z: 44.8, y: TRAIN.y, r: 1.8,
    prompt() {
      if (TR.state !== 'docked') return TR.to === i ? 'The train is on its way' : `Train heading to ${STATIONS[TR.to].name}`;
      if (TR.at === i) return null;
      if (!hasPower()) return 'No power — throw the switch in the bunker to run the train';
      if (TR.cd > 0) return `Train ready in ${Math.ceil(TR.cd)}s`;
      return 'Press <kbd>E</kbd> to call the <b style="color:#8fe0ff">train</b>';
    },
    use() { sendTrain(i); },
  }));
  const pf = front(PAP, 1.2);
  interactables.push({
    x: pf.x, z: pf.z, y: 0, r: 1.8,
    prompt() {
      if (FORGE.state === 'working') return 'The Aether Forge is working…';
      if (FORGE.state === 'ready') return `Press <kbd>E</kbd> to take <b style="color:#e7f">${weaponStats(FORGE.w.id, true).name}</b>`;
      const w = curW();
      if (!w) return null;
      if (w.pap) return 'This weapon is already Aether-Forged';
      return `Press <kbd>E</kbd> to Aether-Forge ${w.stats.name} <em>[${fmt(PAP.cost)}]</em>`;
    },
    use: useForge,
  });
  const af = front(ARMOR_STATION, 0.9);
  interactables.push({
    x: af.x, z: af.z, y: 0, r: 1.8,
    prompt() {
      const tier = P.armorTier;
      const max = tier ? ARMOR_TIERS[tier - 1].max : 0;
      if (tier > 0 && P.armor < max - 0.5) return `Press <kbd>E</kbd> to refill armor plates <em>[${ARMOR_REFILL_COST}]</em>`;
      if (tier < 3) return `Press <kbd>E</kbd> to buy Tier ${tier + 1} Armor Vest <em>[${fmt(ARMOR_TIERS[tier].cost)}]</em>`;
      return 'Armor is maxed out';
    },
    use() {
      const tier = P.armorTier;
      const max = tier ? ARMOR_TIERS[tier - 1].max : 0;
      if (tier > 0 && P.armor < max - 0.5) { if (spend(ARMOR_REFILL_COST)) { P.armor = max; audio.play('armor'); } }
      else if (tier < 3 && spend(ARMOR_TIERS[tier].cost)) { P.armorTier = tier + 1; P.armor = ARMOR_TIERS[tier].max; audio.play('armor'); toastFeed(`Tier ${tier + 1} armor equipped`, '#7cf'); }
    },
  });
  interactables.push({
    box: true, x: 0, z: 0, y: 0, r: 1.9,
    prompt() {
      if (BOX.state === 'idle') return `Press <kbd>E</kbd> for a random weapon <em>[${fmt(boxCost())}]</em>${S.gouge ? ' <span style="color:#ffd24a">PRICE GOUGED</span>' : ''}`;
      if (BOX.state === 'ready') { const tier = boxItemTier(BOX.weapon); return `Press <kbd>E</kbd> to take <b style="color:${TIER_COLORS[tier]}">${boxItemName(BOX.weapon)}</b>${tier !== 'standard' ? ` <small>(${tier.toUpperCase()})</small>` : ''}`; }
      return null;
    },
    use: useBox,
  });
  const tf = front(EXTRACTION.terminal, 0.9);
  interactables.push({
    x: tf.x, z: tf.z, y: 4, r: 1.9,
    prompt() {
      if (EXT.state !== 'locked') return null;
      if (!MODES[S.mode].extraction) return 'Extraction is offline in Endless mode';
      if (P.points < CONFIG.extractionCost) return `Extraction requires <em>${fmt(CONFIG.extractionCost)}</em> points (you have ${fmt(P.points)})`;
      return `Press <kbd>E</kbd> to call the extraction helicopter <em>[${fmt(CONFIG.extractionCost)}]</em>`;
    },
    use: () => callExtraction(),
  });
}
let activeInteract = null;
function findInteract() {
  const fx_ = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let best = null, bd = 1e9;
  for (const it of interactables) {
    if (it.box) {
      if (!world.box.group.visible) continue;
      const s = BOX_SPOTS[BOX.spot];
      it.x = s.x + s.face[0] * 1.0; it.z = s.z + s.face[1] * 1.0; it.y = groundHeight(s.x, s.z);
    }
    if (Math.abs(P.pos.y - it.y) > 1.5) continue;
    const dx = it.x - P.pos.x, dz = it.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d > it.r) continue;
    if (!it.noFace && d > 0.5 && (dx * fx_ + dz * fz) / d < -0.2) continue;
    const pr = it.prompt();
    if (!pr) continue;
    if (d < bd) { bd = d; best = { it, pr }; }
  }
  return best;
}
function interactPress() {
  if (P.down || P.dead) return;
  if (activeInteract) activeInteract.it.use();
}

// ============================================================================
// Traps (Commander)
// ============================================================================
function trapMesh(kind, radius) {
  const g = new THREE.Group();
  const def = TRAPS[kind];
  const col = new THREE.Color(def.color);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(radius - 0.12, radius, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.3, 0.2), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.04; g.add(ringM);
  let extra = {};
  if (kind === 'wire') {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 0.25, 1.2), transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03; g.add(disc);
    const wm = new THREE.MeshStandardMaterial({ color: 0x777777, metalness: 0.9, roughness: 0.4 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.015, 4, 20), wm);
      t.position.set(Math.cos(a) * radius * 0.6, 0.3, Math.sin(a) * radius * 0.6); t.rotation.y = a; g.add(t);
    }
  } else if (kind === 'gas') {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.35, 10), world.mats.rust); vent.position.y = 0.17; g.add(vent);
    const grate = new THREE.Mesh(new THREE.CircleGeometry(0.3, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.5, 0.4), toneMapped: false })); grate.rotation.x = -Math.PI / 2; grate.position.y = 0.36; g.add(grate);
    extra.clouds = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.smoke, color: 0x7dff5a, transparent: true, opacity: 0, depthWrite: false }));
      sp.position.set(rand(-1, 1) * radius * 0.5, 0.8 + rand(0, 1), rand(-1, 1) * radius * 0.5); sp.scale.setScalar(radius * 1.2);
      g.add(sp); extra.clouds.push(sp);
    }
  } else if (kind === 'shock') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.12, 14), world.mats.darkMetal); base.position.y = 0.06; g.add(base);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 14), new THREE.MeshStandardMaterial({ color: 0xc88a40, metalness: 0.9, roughness: 0.3 })); coil.rotation.x = Math.PI / 2; coil.position.y = 0.16; g.add(coil);
    extra.light = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 2.5, 5), toneMapped: false })); extra.light.position.y = 0.25; g.add(extra.light);
  } else if (kind === 'barrel') {
    const tex = drawTexture(128, 128, (x) => { x.fillStyle = '#9a1a10'; x.fillRect(0, 0, 128, 128); for (let i = -2; i < 10; i++) { x.fillStyle = i % 2 ? '#111' : '#e0b020'; x.fillRect(0, 50 + i * 0, 128, 0); } x.fillStyle = '#e0b020'; x.fillRect(0, 54, 128, 20); x.fillStyle = '#111'; x.font = 'bold 22px monospace'; x.fillText('DANGER', 22, 70); });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 14), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.4, roughness: 0.6 }));
    b.position.y = 0.48; b.castShadow = true; g.add(b);
    extra.light = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.5, 0.2), toneMapped: false })); extra.light.position.y = 1.0; g.add(extra.light);
  } else if (kind === 'cursed') {
    // disguised as a random power-up; the warning ring is hidden once armed
    const fake = POWERUP_IDS[Math.floor(Math.random() * POWERUP_IDS.length)];
    const d = buildDrop(POWERUPS[fake].icon, POWERUPS[fake].color);
    d.group.position.y = 1.0; g.add(d.group);
    extra.drop = d;
  }
  return { g, ring: ringM, col, ...extra };
}
function createTrap(kind, x, z, id) {
  const def = TRAPS[kind];
  if (!def) return false;
  if (survivors(true).some((s) => Math.hypot(x - s.x, z - s.z) < CONFIG.trapMinDist)) return false;
  const radius = def.radius * (1 + 0.15 * S.up.trapRad);
  const y = groundHeight(x, z);
  const vis = trapMesh(kind, radius);
  vis.g.position.set(x, y, z);
  scene.add(vis.g);
  traps.push({ id, kind, x, z, y, radius, armT: CONFIG.trapArmTime, armed: false, life: def.life * (1 + 0.25 * S.up.trapDur), t: 0, vis, cdT: 0, inside: false, dead: false });
  audio.play('arm', { pos: { x, y: y + 0.5, z } });
  return true;
}
function removeTrap(tr) {
  tr.dead = true;
  scene.remove(tr.vis.g);
  const i = traps.indexOf(tr); if (i >= 0) traps.splice(i, 1);
}
function explodeBarrel(tr, byPlayer) {
  if (tr.dead) return;
  if (GUEST) { net.toHost({ a: 'barrel', id: tr.id }); return; }
  const p = new THREE.Vector3(tr.x, tr.y + 0.6, tr.z);
  removeTrap(tr);
  explosionFx(p, tr.radius);
  audio.play('explosion', { pos: p });
  S.shake = Math.min(1.2, S.shake + 0.8);
  splashDamage(p, tr.radius, 3000, null, byPlayer);
  shareFx('boom', p, tr.radius);
  for (const s of survivors(true)) {
    const d = Math.hypot(s.x - p.x, s.y + 1 - p.y, s.z - p.z);
    if (d >= tr.radius) continue;
    hurtSurvivor(s, 15 + 65 * (1 - d / tr.radius), p.x, p.z, 'explosion');
    const n = Math.hypot(s.x - p.x, s.z - p.z) || 1;
    survivorFx(s, 'kb', [((s.x - p.x) / n) * 7, ((s.z - p.z) / n) * 7]);
    if (S.mode === 'versus') net.send({ t: 'ev', k: 'trap', msg: 'Explosive Rig caught a survivor!' });
  }
}
function animateTrapVisual(tr, dt) {
  const v = tr.vis;
  tr.t = (tr.t || 0) + dt;
  if (v.light) v.light.visible = Math.sin(tr.t * (tr.kind === 'shock' ? 10 : 5)) > 0;
  if (v.drop) { v.drop.group.rotation.y += dt * 2; v.drop.group.position.y = 1.0 + Math.sin(tr.t * 3) * 0.1; }
  if (!tr.armed) {
    const pulse = 0.5 + 0.5 * Math.sin(tr.t * 18);
    v.ring.material.color.setRGB(3 * pulse + 0.5, 0.2, 0.15); v.ring.material.opacity = 0.9;
  } else {
    v.ring.material.color.copy(v.col).multiplyScalar(1.2);
    v.ring.material.opacity = tr.kind === 'cursed' ? 0 : 0.35;
  }
  if (tr.kind === 'gas' && v.clouds) {
    const venting = tr.armed && tr.t % 5 < 3;
    v.clouds.forEach((c, k) => { c.material.opacity = damp(c.material.opacity, venting ? 0.38 : 0, 3, dt); c.position.y = 0.8 + ((tr.t * 0.4 + k * 0.3) % 1.5); });
  }
}
function updateTraps(dt) {
  const tierDur = 1 + 0.2 * S.up.trapDur;
  P.gasK = damp(P.gasK, 0, 2, dt);
  if (GUEST) { for (const tr of traps) animateTrapVisual(tr, dt); return; }
  const surv = survivors();
  for (let i = traps.length - 1; i >= 0; i--) {
    const tr = traps[i];
    tr.cdT -= dt;
    if (!tr.armed) {
      tr.armT -= dt;
      if (tr.armT <= 0) tr.armed = true;
      animateTrapVisual(tr, dt);
      continue;
    }
    animateTrapVisual(tr, dt);
    tr.life -= dt;
    if (tr.life <= 0) { removeTrap(tr); continue; }
    const inside = surv.filter((s) => Math.hypot(s.x - tr.x, s.z - tr.z) < tr.radius && Math.abs(s.y - tr.y) < 1.5);
    const any = inside.length > 0;
    if (tr.kind === 'wire') {
      for (const s of inside) {
        if (s.who === 'host' && P.slowT <= 0.5) toastFeed('Barbed Mire — movement slowed!', '#b9f');
        survivorFx(s, 'slow', 12 * tierDur);
      }
      if (any && !tr.inside && tr.cdT <= 0) { tr.cdT = 3; if (S.mode === 'versus') net.send({ t: 'ev', k: 'trap', msg: 'Barbed Mire slowed a survivor' }); }
    } else if (tr.kind === 'gas') {
      const cyc = tr.t % 5;
      const venting = cyc < 3;
      if (venting && cyc < dt * 1.5) audio.play('gas', { pos: { x: tr.x, y: tr.y + 1, z: tr.z } });
      if (venting && any) {
        tr.tick = (tr.tick || 0) - dt;
        P.gasK = inside.some((s) => s.who === 'host') ? Math.min(1, P.gasK + dt * 3) : P.gasK;
        if (tr.tick <= 0) {
          tr.tick = 0.5;
          for (const s of inside) { hurtSurvivor(s, 4.5, null, null, 'hazard'); if (s.who === 'guest') survivorFx(s, 'gas', 0.6); }
        }
        if (!tr.inside && tr.cdT <= 0) { tr.cdT = 5; if (S.mode === 'versus') net.send({ t: 'ev', k: 'trap', msg: 'Acid Vent is choking a survivor' }); }
      }
    } else if (tr.kind === 'shock') {
      if (any) {
        for (const s of inside) {
          hurtSurvivor(s, 20, tr.x, tr.z, 'hazard');
          survivorFx(s, 'emp', 4 * tierDur);
          for (let k = 0; k < 4; k++) arc(new THREE.Vector3(tr.x, tr.y + 0.3, tr.z), new THREE.Vector3(s.x + rand(-0.5, 0.5), s.y + rand(0.5, 1.6), s.z + rand(-0.5, 0.5)), 0.35);
        }
        audio.play('shock', { pos: { x: tr.x, y: tr.y + 0.5, z: tr.z } });
        fx.glow.burst(new THREE.Vector3(tr.x, tr.y + 0.3, tr.z), 50, 6, COL.blue, 0.6, 3);
        if (inside.some((s) => s.who === 'host')) toastFeed('EMP Coil — HUD scrambled, armor drained!', '#7df');
        if (S.mode === 'versus') net.send({ t: 'ev', k: 'trap', msg: 'EMP Coil hit — armor drained' });
        removeTrap(tr);
        continue;
      }
    } else if (tr.kind === 'cursed') {
      if (any) {
        cursedBrute(tr);
        removeTrap(tr);
        continue;
      }
    }
    tr.inside = any;
  }
}
function cursedBrute(tr) {
  const lane = [...LANES].filter((l) => S.unlocked.has(l.zone)).sort((a, b) => Math.hypot(a.x - tr.x, a.z - tr.z) - Math.hypot(b.x - tr.x, b.z - tr.z))[0] || LANES[0];
  const z = spawnZombie('brute', lane.id, S.mode === 'versus' ? 'cmd' : 'ai');
  if (z) {
    z.x = tr.x; z.z = tr.z; z.y = groundHeight(tr.x, tr.z); z.state = 'chasing';
    z.rig.root.position.set(z.x, z.y, z.z);
    if (z.owner === 'ai') S.quota++;
  }
  const p = new THREE.Vector3(tr.x, tr.y + 1, tr.z);
  explosionFx(p, 3, COL.purple);
  audio.play('cursed', { pos: p });
  banner('CURSED!', 'That power-up was a trap…', '#ff3cf0', 2.5);
  shareFx('cursed', p);
  if (S.mode === 'versus') net.send({ t: 'ev', k: 'trap', msg: 'Cursed Drop grabbed — a Brute erupts!' });
}

// ============================================================================
// Commander commands
// ============================================================================
function refundCmd(v) { if (S.mode === 'versus') net.send({ t: 'ev', k: 'refund', v }); }
function commanderCommand(m) {
  switch (m.a) {
    case 'spawn': {
      const lane = LANES.find((l) => l.id === m.lane);
      if (!lane || !S.unlocked.has(lane.zone) || !UNITS[m.unit]) { refundCmd(UNITS[m.unit]?.cost || 0); return; }
      const z = spawnZombie(m.unit, m.lane, 'cmd');
      if (!z) { refundCmd(UNITS[m.unit].cost); return; }
      if (m.unit === 'brute') toastFeed('⚠ A Brute has been deployed', '#fb6');
      break;
    }
    case 'trap':
      if (!createTrap(m.kind, m.x, m.z, m.id)) refundCmd(TRAPS[m.kind]?.cost || 0);
      break;
    case 'detonate': {
      const tr = traps.find((t) => t.id === m.id && t.kind === 'barrel' && t.armed);
      if (tr) explodeBarrel(tr, false);
      break;
    }
    case 'surge': startSurge(m.dur || 15); break;
    case 'ability': useAbility(m); break;
    case 'pmove': {
      const z = zombies.find((zz) => zz.id === m.id && zz.possessed > 0 && zz.state !== 'dying');
      if (z) { z.pin = { x: Number(m.x) || 0, z: Number(m.z) || 0 }; z.pinAtk = !!m.atk; }
      break;
    }
    default: break;
  }
}
function useAbility(m) {
  const ab = ABILITIES[m.id];
  if (!ab) return;
  switch (m.id) {
    case 'surge': startSurge(ab.dur); break;
    case 'blackout': startBlackout(ab.dur); break;
    case 'relock': if (!relockDoor(m.door, ab.dur)) refundCmd(ab.cost); break;
    case 'phantom': phantomNoise(m.x, m.z); net.toGuest({ t: 'snd', n: 'phantom', x: m.x, z: m.z }); break;
    case 'taunt': {
      const pos = { x: m.x, y: groundHeight(m.x, m.z) + 1.5, z: m.z };
      audio.play(Math.random() < 0.5 ? 'roar' : 'scream', { pos, pitch: 0.7 });
      net.toGuest({ t: 'snd', n: 'roar', x: m.x, z: m.z });
      break;
    }
    case 'jinx': S.jinx = true; break; // silent on purpose
    case 'gouge': S.gouge = true; toastFeed('💲 The Commander gouged the Mystery Box price this round!', '#ffd24a'); break;
    case 'possess': {
      const z = zombies.find((zz) => zz.id === m.zid && zz.state !== 'dying');
      if (!z) { refundCmd(ab.cost); net.send({ t: 'ev', k: 'possessEnd' }); break; }
      z.possessed = ab.dur; z.pin = { x: 0, z: 0 };
      ring(new THREE.Vector3(z.x, z.y, z.z), 2, new THREE.Color(3, 0.4, 0.3));
      toastFeed('Something is steering one of them…', '#f66');
      break;
    }
    case 'steer':
      if (!S.boss) { refundCmd(ab.cost); break; }
      NAV.goal = [m.x, m.z];
      computeField([NAV.goal], NAV.dist2);
      break;
    default: break;
  }
}
function phantomNoise(x, z) {
  const y = groundHeight(x, z) + 1.4;
  const kind = ['rifle', 'smg', 'pistol', 'shotgun'][Math.floor(Math.random() * 4)];
  const n = kind === 'shotgun' ? 3 : kind === 'pistol' ? 4 : 8;
  for (let i = 0; i < n; i++) setTimeout(() => audio.play('shot', { kind, pos: { x: x + rand(-1, 1), y, z: z + rand(-1, 1) }, vol: 0.8 }), i * (kind === 'smg' ? 90 : kind === 'rifle' ? 120 : 380) + rand(0, 40));
  setTimeout(() => audio.play('footsteps', { pos: { x, y: y - 1.2, z } }), n * 120 + 200);
}
function startSurge(dur) {
  S.surgeT = dur;
  for (const z of zombies) if (z.state !== 'dying') ZF.setSurge(z.rig, true);
  banner('DARK AETHER SURGE', 'The horde is frenzied', '#c56bff', 3);
  audio.play('surge');
  S.shake = 0.8;
}
function startBlackout(dur) {
  S.blackoutT = dur;
  world.setPower(false);
  audio.play('powerOff');
  banner('BLACKOUT', 'The Commander cut the power — perks and the Forge are offline', '#6a7aff', 3.5);
}
function turnPowerOn(byGuest = false) {
  if (S.power) return;
  S.power = true;
  if (S.blackoutT <= 0) world.setPower(true);
  audio.play('powerOn');
  audio.play('lever', { pos: { x: POWER_SWITCH.x, y: 1.5, z: POWER_SWITCH.z } });
  banner('POWER ON', 'Perk machines and the Aether Forge are online', '#ffd040', 3);
  if (!GUEST && S.mode === 'versus') net.send({ t: 'ev', k: 'power', msg: `${byGuest ? 'Survivor 2' : 'The survivor'} turned the power on` });
}
/** Fog, blackout, weather, lightning — one place that owns the atmosphere. */
function updateAtmosphere(dt) {
  const fog = scene.fog;
  if (S.surgeT > 0) {
    S.surgeT -= dt;
    if (S.surgeT <= 0) for (const z of zombies) if (z.state !== 'dying') ZF.setSurge(z.rig, false);
  }
  if (S.blackoutT > 0) {
    S.blackoutT -= dt;
    if (S.blackoutT <= 0) { world.setPower(S.power); audio.play('powerOn'); toastFeed('Power restored', '#ffd040'); }
  }
  let dens = 0.03, col = 0x0b1018, hemi = 0x4a5a78;
  if (S.weather === 'rain') { dens = 0.038; col = 0x0c1219; }
  if (S.weather === 'storm') { dens = 0.042; col = 0x0a0f16; }
  if (S.weather === 'fog' || S.rule === 'fog') { dens = S.rule === 'fog' ? 0.11 : 0.065; col = 0x1a1e22; }
  if (S.surgeT > 0) { dens = Math.max(dens, 0.085); col = 0x1a0822; hemi = 0x7a3a90; }
  fog.density = damp(fog.density, dens, 1.5, dt);
  fog.color.lerp(new THREE.Color(col), 1 - Math.exp(-dt * 1.5));
  world.hemi.color.lerp(new THREE.Color(hemi), 1 - Math.exp(-dt * 1.5));
  world.lightScale = damp(world.lightScale, S.blackoutT > 0 ? 0.08 : 1, 4, dt);
  // lightning
  if (S.weather === 'storm' && S.running) {
    S.lightningT -= dt;
    if (S.lightningT <= 0) {
      S.lightningT = rand(7, 16);
      S.flashK = 1;
      setTimeout(() => audio.play('thunder', { vol: rand(0.6, 1) }), rand(200, 1400));
    }
  }
  S.flashK = Math.max(0, S.flashK - dt * 2.5);
  const flick = S.flashK > 0 ? S.flashK * (0.6 + Math.random() * 0.4) : 0;
  world.hemi.intensity = (0.55 + flick * 4) * (S.blackoutT > 0 ? 0.45 : 1);
  world.moon.intensity = (0.75 + flick * 3) * (S.blackoutT > 0 ? 0.5 : 1);
  ui.flash.style.opacity = (flick * 0.35).toFixed(3);
  scene.background.copy(fog.color).lerp(new THREE.Color(0xaabbdd), flick * 0.5);
  // rain bed
  const wet = (S.weather === 'rain' || S.weather === 'storm') && S.running && !S.over;
  if (wet && !S.rainSound) S.rainSound = audio.startRain();
  if (S.rainSound) S.rainSound.setVol(wet ? (P.pos.y < -1 ? 0.05 : S.weather === 'storm' ? 0.5 : 0.32) : 0.0001);
}
function setWeather(w) {
  if (S.weather === w) return;
  S.weather = w;
  if (w !== 'clear') toastFeed({ rain: '🌧 Rain rolls in…', storm: '⛈ A storm is breaking', fog: '🌫 A thick fog settles' }[w], '#9cd');
}

// ============================================================================
// Power-ups
// ============================================================================
let nextDropId = 1;
function maybeDrop(z) {
  if (GUEST || S.dropsThisRound >= MAX_DROPS_PER_ROUND) return;
  if (Math.random() > DROP_CHANCE) return;
  let kind = POWERUP_IDS[Math.floor(Math.random() * POWERUP_IDS.length)];
  if (kind === 'carpenter' && LANES.every((l) => barriers[l.id].planks === PLANKS || !S.unlocked.has(l.zone))) kind = 'double';
  spawnDrop(kind, z.x, z.z);
}
function spawnDrop(kind, x, z, id = null) {
  if (!zoneAt(x, z)) {
    const c = nearestOpen(x, z);
    if (c >= 0) { x = NAV.x0 + ((c % NAV.w) + 0.5) * NAV.cs; z = NAV.z0 + (((c / NAV.w) | 0) + 0.5) * NAV.cs; }
  }
  const def = POWERUPS[kind];
  const vis = buildDrop(def.icon, def.color);
  const y = groundHeight(x, z);
  vis.group.position.set(x, y + 1, z);
  scene.add(vis.group);
  drops.push({ id: id ?? nextDropId++, kind, x, z, y, t: 25, vis });
  if (!GUEST) S.dropsThisRound++;
  audio.play('powerup', { pos: { x, y: y + 1, z } });
}
function removeDrop(d) {
  scene.remove(d.vis.group);
  const i = drops.indexOf(d); if (i >= 0) drops.splice(i, 1);
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.vis.group.quaternion.copy(camera.quaternion);
    d.vis.halo.rotation.z += dt * 2;
    d.vis.group.position.y = d.y + 1 + Math.sin(S.time * 3 + d.x) * 0.12;
    if (GUEST) { d.vis.group.visible = d.t > 5 || Math.sin(S.time * 18) > 0; continue; }
    d.t -= dt;
    d.vis.group.visible = d.t > 5 || Math.sin(S.time * 18) > 0;
    if (d.t <= 0) { removeDrop(d); continue; }
    const s = survivors().find((sv) => Math.hypot(sv.x - d.x, sv.z - d.z) < 1.3 && Math.abs(sv.y - d.y) < 1.6);
    if (s) { removeDrop(d); applyPowerup(d.kind, s.who); }
  }
}
function refillAmmo() {
  for (const w of P.weapons) { w.reserve = w.stats.reserve; }
  P.frags = EQUIPMENT.frag.max;
}
function applyPowerup(kind, who) {
  const def = POWERUPS[kind];
  audio.play('grab');
  banner(def.name.toUpperCase(), who === 'guest' ? 'Grabbed by Survivor 2' : '', def.color, 2.2);
  switch (kind) {
    case 'maxammo': refillAmmo(); break;
    case 'instakill': S.instaT = def.dur; break;
    case 'double': S.doubleT = def.dur; break;
    case 'nuke': {
      S.flashK = 1; audio.play('nuke');
      const list = zombies.filter((z) => z.state !== 'dying' && z.type !== 'overlord');
      list.forEach((z, k) => setTimeout(() => { if (z.state !== 'dying') killZombie(z, 'body', 'trap', false); }, 80 + k * 35));
      addPoints(400, 'bonus');
      break;
    }
    case 'carpenter':
      for (const l of LANES) if (S.unlocked.has(l.zone)) while (barriers[l.id].planks < PLANKS) addPlank(l.id);
      addPoints(200, 'bonus');
      break;
    default: break;
  }
  net.toGuest({ t: 'pu', k: kind, who });
  if (S.mode === 'versus') net.send({ t: 'ev', k: 'powerup', msg: `${who === 'guest' ? 'Survivor 2' : 'Survivor'} grabbed ${def.name}` });
}
/** Guest side of a power-up grabbed by anyone. */
function guestPowerup(kind, who) {
  const def = POWERUPS[kind];
  audio.play('grab');
  banner(def.name.toUpperCase(), who === 'guest' ? '' : 'Grabbed by Survivor 1', def.color, 2.2);
  if (kind === 'maxammo') refillAmmo();
  if (kind === 'nuke') { S.flashK = 1; audio.play('nuke'); addPoints(400, 'bonus'); }
  if (kind === 'carpenter') addPoints(200, 'bonus');
}

// ============================================================================
// Wonder-weapon quest parts, skulls, glass, cracked wall
// ============================================================================
function setupParts(spots) {
  for (const p of S.parts) if (p.mesh) scene.remove(p.mesh);
  S.parts = spots.map((spot, n) => {
    const sp = PART_SPOTS[spot];
    const m = buildPart(n);
    m.position.set(sp.x, groundHeight(sp.x, sp.z) + 0.6, sp.z);
    scene.add(m);
    return { spot, n, got: false, mesh: m };
  });
  S.partsHave = 0;
  for (const s of world.bench.slots) s.clear();
}
function collectPart(spot, who) {
  const p = S.parts.find((pp) => pp.spot === spot && !pp.got);
  if (!p) return;
  p.got = true; scene.remove(p.mesh);
  S.partsHave = S.parts.filter((pp) => pp.got).length;
  const mini = buildPart(p.n); mini.scale.setScalar(0.6); world.bench.slots[p.n].add(mini);
  audio.play('part');
  toastFeed(`${who === 'guest' ? 'Survivor 2 found' : who === 'host' && GUEST ? 'Survivor 1 found' : 'Found'} the ${PART_NAMES[p.n]} (${S.partsHave}/3)`, '#7ac8ff');
  if (S.partsHave === 3) banner('ALL PARTS FOUND', 'Build the Cryo Blaster at the courtyard workbench', '#7ac8ff', 4);
}
function updateParts(dt) {
  for (const p of S.parts) if (!p.got) { p.mesh.rotation.y += dt * 1.5; p.mesh.position.y = groundHeight(p.mesh.position.x, p.mesh.position.z) + 0.6 + Math.sin(S.time * 2 + p.n) * 0.08; }
}
function shootSkull(i) {
  if (world.skulls[i].hit) return;
  if (GUEST) net.toHost({ a: 'skull', i });
  markSkull(i);
}
function markSkull(i) {
  const s = world.skulls[i];
  if (s.hit) return;
  s.hit = true; s.group.visible = false;
  fx.glow.burst(s.group.position, 30, 3, COL.green, 0.8, 1);
  audio.play('skull', { pos: s.group.position });
  S.skulls = world.skulls.filter((k) => k.hit).length;
  toastFeed(`A strange skull shatters… (${S.skulls}/5)`, '#7f9');
  if (S.skulls === 5 && !GUEST) secretReward();
}
function secretReward() {
  audio.play('secret');
  banner('SECRET UNLOCKED', 'The Aether rewards you: a free Forge and Max Ammo', '#7dff8a', 5);
  freeForge();
  spawnDrop('maxammo', P.pos.x - Math.sin(P.yaw) * 2, P.pos.z - Math.cos(P.yaw) * 2);
  net.toGuest({ t: 'secret' });
}
function shatterGlass(gl) {
  if (gl.broken) return;
  gl.broken = true; gl.pane.visible = false;
  const p = new THREE.Vector3(gl.x, gl.y, gl.z);
  fx.glow.burst(p, 40, 3, C(1.2, 1.5, 1.8), 1.2, 9, new THREE.Vector3(gl.face[0], 0, gl.face[1]), 0.8);
  audio.play('glass', { pos: p });
}
function blowCrackedWall(byPlayer) {
  if (S.crackedOpen) return;
  if (GUEST) { net.toHost({ a: 'wallBarrel' }); return; }
  openCrackedWall(byPlayer);
}
function openCrackedWall(byPlayer = true) {
  if (S.crackedOpen) return;
  S.crackedOpen = true;
  crackedBlock.active = false;
  const c = CRACKED_WALL;
  const p = new THREE.Vector3(c.barrel.x, 0.6, c.barrel.z);
  explosionFx(p, 4.5);
  audio.play('explosion', { pos: p });
  S.shake = Math.min(1.2, S.shake + 0.6);
  world.cracked.barrel.visible = false;
  for (const m of world.cracked.chunks) { m.userData.v = new THREE.Vector3(rand(-2.5, 2.5), rand(2, 6), rand(-7, -2.5)); m.userData.r = new THREE.Vector3(rand(-4, 4), rand(-4, 4), rand(-4, 4)); }
  S.crackT = 0;
  if (!S.unlocked.has('street')) { S.unlocked.add('street'); toastFeed('The cracked wall collapsed — Main Street is open!', '#ffd27a'); }
  rebuildNav();
  if (!GUEST) {
    splashDamage(p, 4.5, 2500, null, byPlayer);
    for (const s of survivors()) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < 4.5) hurtSurvivor(s, 15 + 45 * (1 - d / 4.5), p.x, p.z, 'explosion'); }
    shareFx('boom', p, 4.5);
  }
}
function updateCracked(dt) {
  if (!S.crackedOpen || S.crackT > 3) return;
  S.crackT += dt;
  for (const m of world.cracked.chunks) {
    const v = m.userData.v; if (!v) continue;
    v.y -= 16 * dt;
    m.position.addScaledVector(v, dt);
    m.rotation.x += m.userData.r.x * dt; m.rotation.z += m.userData.r.z * dt;
    if (m.position.y < 0.2) { m.position.y = 0.2; v.multiplyScalar(0.3); }
    if (S.crackT > 2.5) m.visible = false;
  }
}
function resetCracked() {
  S.crackedOpen = false; S.crackT = 0;
  crackedBlock.active = true;
  world.cracked.barrel.visible = true;
  for (const m of world.cracked.chunks) { m.position.copy(m.userData.base); m.rotation.set(0, 0, 0); m.visible = true; m.userData.v = null; }
}
/** Share a one-shot visual/sound with the co-op partner. */
function shareFx(k, p, r = 4) {
  const msg = { t: 'fx', k, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10, r };
  if (GUEST) net.toHost({ a: 'fx', ...msg, t: undefined });
  else net.toGuest(msg);
}
function playSharedFx(m) {
  const p = new THREE.Vector3(m.x, m.y, m.z);
  if (m.k === 'boom') { explosionFx(p, m.r || 4); audio.play('explosion', { pos: p }); }
  else if (m.k === 'cursed') { explosionFx(p, 3, COL.purple); audio.play('cursed', { pos: p }); }
  else if (m.k === 'vortex') { if (GUEST) addVortex(p, m.r || 7, 0, 'explosive'); }
  else if (m.k === 'burst') { fx.glow.burst(p, 60, 7, COL.green, 0.7, 6); audio.play('burst', { pos: p }); }
}

// ============================================================================
// Survivor-bought traps (Electro-Fence, Fire Grate)
// ============================================================================
function activateSTrap(id) {
  const st = S_TRAPS[id];
  const cur = S.sTraps[id];
  if (cur && (cur.t > 0 || cur.cd > 0)) return false;
  S.sTraps[id] = { t: st.dur, cd: st.dur + st.cd, tick: 0, snd: 0 };
  audio.play('lever', { pos: { x: st.lever.x, y: 1.4, z: st.lever.z } });
  toastFeed(`${st.name} activated!`, st.color);
  return true;
}
function updateSTraps(dt) {
  let lit = null;
  for (const [id, st] of Object.entries(S_TRAPS)) {
    const s = S.sTraps[id];
    const w = world.sTraps[id];
    if (!s) { w.lamp.material.color.set(st.color).multiplyScalar(1.4); w.lever.rotation.x = 0.4; if (w.area.userData.grate) w.area.userData.grate.material.emissiveIntensity = 0; continue; }
    if (!GUEST) { s.t -= dt; s.cd -= dt; }
    const active = s.t > 0;
    w.lever.rotation.x = active ? -1 : 0.4;
    w.lamp.material.color.setRGB(active ? 0.5 : 3, active ? 4 : 0.3, 0.3);
    const [x1, z1, x2, z2] = st.rect;
    if (active) {
      lit = { st, x: (x1 + x2) / 2, z: (z1 + z2) / 2 };
      s.snd = (s.snd || 0) - dt;
      if (s.snd <= 0) { s.snd = id === 'fire' ? 0.9 : 0.45; audio.play(id === 'fire' ? 'fire' : 'zap', { pos: { x: lit.x, y: 1, z: lit.z } }); }
      if (id === 'electric') {
        if (Math.random() < dt * 14) arc(new THREE.Vector3(x1, rand(0.4, 3), (z1 + z2) / 2), new THREE.Vector3(x2, rand(0.4, 3), (z1 + z2) / 2), 0.12);
      } else {
        w.area.userData.grate.material.emissiveIntensity = 1.5 + Math.random();
        for (let k = 0; k < 3; k++) fx.glow.emit(rand(x1, x2), st.y + 0.1, rand(z1, z2), rand(-0.3, 0.3), rand(2, 4), rand(-0.3, 0.3), COL.orange, rand(0.4, 0.8), -2);
        if (Math.random() < dt * 4) smokePuff(new THREE.Vector3(rand(x1, x2), 1.5, rand(z1, z2)), 0x222222, 1.6, 1.4, 1, 0.4);
      }
      if (!GUEST) {
        s.tick -= dt;
        if (s.tick <= 0) {
          s.tick = 0.25;
          for (const z of zombies) {
            if (z.state === 'dying' || z.x < x1 || z.x > x2 || z.z < z1 || z.z > z2 || Math.abs(z.y - st.y) > 1.5) continue;
            damageZombie(z, z.type === 'overlord' ? z.maxHp * 0.03 : z.maxHp * 0.45 + 40, 'body', 'trap');
            if (id === 'electric') arc(new THREE.Vector3(x1, 1.5, (z1 + z2) / 2), new THREE.Vector3(z.x, z.y + 1.2, z.z), 0.15);
          }
          for (const sv of survivors()) if (sv.x > x1 && sv.x < x2 && sv.z > z1 && sv.z < z2 && Math.abs(sv.y - st.y) < 1.5) hurtSurvivor(sv, 12, null, null, 'hazard');
        }
      }
    } else if (w.area.userData.grate) w.area.userData.grate.material.emissiveIntensity = 0;
    if (!GUEST && s.cd <= 0) delete S.sTraps[id];
  }
  world.trapLight.intensity = lit ? (lit.st.color === '#ff7a2a' ? 18 + Math.random() * 10 : 8 + Math.random() * 14) : 0;
  if (lit) { world.trapLight.position.set(lit.x, 1.6, lit.z); world.trapLight.color.set(lit.st.color); }
}

// ============================================================================
// Equipment: frag grenades, decoys, sentry turrets
// ============================================================================
let nextGid = 1;
function throwFrag() {
  if (P.down || P.dead || P.frags <= 0 || P.throwT > 0 || P.drinkT > 0) return;
  if (P.reloadT > 0) cancelReload();
  P.frags--; P.throwT = 0.5;
  audio.play('throw');
  camera.updateMatrixWorld();
  const d = aimDir(0).clone();
  const pos = camera.position.clone().addScaledVector(d, 0.5);
  const vel = d.multiplyScalar(15).add(new THREE.Vector3(0, 3.2, 0)).add(new THREE.Vector3(P.vel.x * 0.5, 0, P.vel.z * 0.5));
  const m = new THREE.Mesh(fx.fragGeo, fx.fragMat); m.position.copy(pos); scene.add(m);
  grenades.push({ pos, vel, fuse: 1.7, mesh: m });
}
function updateGrenades(dt) {
  const grav = S.rule === 'lowgrav' ? 6.5 : 16;
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    g.fuse -= dt;
    g.vel.y -= grav * dt;
    const step = g.vel.length() * dt;
    if (step > 1e-4) {
      const dir = _d.copy(g.vel).normalize();
      const t = worldRayHit(g.pos, dir, step + 0.08);
      if (t < step + 0.08 && dir.y > -0.7) {
        g.vel.x *= -0.4; g.vel.z *= -0.4; g.vel.y *= 0.6;
        audio.play('clink', { pos: g.pos });
      } else g.pos.addScaledVector(g.vel, dt);
    }
    const fl = floorAt(g.pos.x, g.pos.z, g.pos.y);
    if (g.pos.y < fl + 0.07) {
      g.pos.y = fl + 0.07;
      if (g.vel.y < -2) audio.play('clink', { pos: g.pos });
      g.vel.y = -g.vel.y * 0.3; g.vel.x *= 0.6; g.vel.z *= 0.6;
    }
    g.mesh.position.copy(g.pos);
    g.mesh.rotation.x += dt * 8;
    if (g.fuse <= 0) {
      scene.remove(g.mesh); grenades.splice(i, 1);
      const p = g.pos.clone(); p.y += 0.2;
      const r = 4.5, dmg = 200 + ROUND.zombieHp(S.round) * 0.9;
      explosionFx(p, r);
      audio.play('explosion', { pos: p });
      S.shake = Math.min(1.2, S.shake + 0.5);
      splashDamage(p, r, dmg, null, true);
      shareFx('boom', p, r);
      const d = Math.hypot(P.pos.x - p.x, P.pos.y + 0.9 - p.y, P.pos.z - p.z);
      if (d < r) hurtPlayer(10 + 35 * (1 - d / r), p.x, p.z, 'explosion');
    }
  }
}
function useTactical() {
  if (P.down || P.dead) return;
  if (!P.tactical) { toastFeed('No tactical equipment — find a Decoy or Sentry in the Mystery Box', '#aaa'); audio.play('deny'); return; }
  const id = P.tactical.id;
  camera.updateMatrixWorld();
  if (id === 'decoy') {
    const dir = aimDir(0).clone();
    const dist = Math.min(8, worldRayHit(camera.position, dir, 8) - 0.4);
    const p = camera.position.clone().addScaledVector(dir, Math.max(1, dist));
    p.y = floorAt(p.x, p.z, p.y + 0.5);
    placeGadget('decoy', p.x, p.y, p.z, P.yaw);
  } else {
    const fx_ = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    const p = new THREE.Vector3(P.pos.x + fx_ * 1.2, 0, P.pos.z + fz * 1.2);
    collideCircle(p, 0.35, P.pos.y, 1.2);
    p.y = floorAt(p.x, p.z, P.pos.y + 0.3);
    placeGadget('turret', p.x, p.y, p.z, P.yaw);
  }
  audio.play('throw');
  P.tactical.charges--;
  if (P.tactical.charges <= 0) P.tactical = null;
}
function placeGadget(kind, x, y, z, yaw, owner = 'host') {
  if (GUEST) { net.toHost({ a: 'gadget', kind, x, y, z, yaw }); return; }
  const vis = kind === 'turret' ? buildTurret() : buildDecoy();
  vis.group.position.set(x, y, z); vis.group.rotation.y = yaw + Math.PI;
  scene.add(vis.group);
  gadgets.push({ id: nextGid++, kind, x, y, z, yaw, t: kind === 'turret' ? 40 : 9, vis, fireCd: 0, sirenT: 0, owner, aim: yaw + Math.PI });
  if (kind === 'turret') toastFeed('Sentry turret deployed (40s)', '#7dff8a');
}
function removeGadget(g) { scene.remove(g.vis.group); const i = gadgets.indexOf(g); if (i >= 0) gadgets.splice(i, 1); }
function updateGadgets(dt) {
  for (let i = gadgets.length - 1; i >= 0; i--) {
    const g = gadgets[i];
    if (g.kind === 'decoy') {
      g.vis.light.visible = Math.sin(S.time * 14) > 0;
      if (GUEST) continue;
      g.t -= dt;
      g.sirenT -= dt;
      if (g.sirenT <= 0) { g.sirenT = 2; audio.play('siren', { pos: { x: g.x, y: g.y + 0.4, z: g.z } }); }
      if (g.t <= 0) {
        const p = new THREE.Vector3(g.x, g.y + 0.3, g.z);
        explosionFx(p, 3); audio.play('explosion', { pos: p, vol: 0.7 });
        splashDamage(p, 3, 300 + ROUND.zombieHp(S.round) * 0.5, null, true);
        shareFx('boom', p, 3);
        removeGadget(g);
      }
    } else {
      if (GUEST) { g.vis.head.rotation.y = damp(g.vis.head.rotation.y, g.aim - g.vis.group.rotation.y, 10, dt); continue; }
      g.t -= dt;
      if (g.t <= 0) { removeGadget(g); continue; }
      g.fireCd -= dt;
      const eye = new THREE.Vector3(g.x, g.y + 0.9, g.z);
      let best = null, bd = 18;
      for (const z of zombies) {
        if (z.state === 'dying') continue;
        const d = Math.hypot(z.x - g.x, z.z - g.z);
        if (d >= bd || Math.abs(z.y - g.y) > 3) continue;
        const to = new THREE.Vector3(z.x - eye.x, z.y + 1.1 - eye.y, z.z - eye.z);
        const len = to.length(); to.normalize();
        if (worldRayHit(eye, to, len) < len - 0.3) continue;
        best = z; bd = d;
      }
      if (best) {
        g.aim = Math.atan2(best.x - g.x, best.z - g.z);
        g.vis.head.rotation.y = g.aim - g.vis.group.rotation.y;
        if (g.fireCd <= 0) {
          g.fireCd = 0.16;
          const end = new THREE.Vector3(best.x, best.y + 1.1 * best.rig.scale, best.z);
          tracer(eye, end, new THREE.Color(2, 3, 1.2));
          fx.blood.burst(end, 4, 2, COL.blood, 0.4, 9);
          audio.play('turret', { pos: eye });
          damageZombie(best, 45 + ROUND.zombieHp(S.round) * 0.07, 'body', g.owner === 'guest' ? 'guest-turret' : 'turret');
        }
      } else g.vis.head.rotation.y += dt * 0.6;
      g.vis.eye.visible = g.t > 5 || Math.sin(S.time * 12) > 0;
    }
  }
}
// ============================================================================
// Rounds / AI director
// ============================================================================
function pickRule(n) {
  const pool = GAUNTLET_RULES.filter((r) => r.id !== S.lastRule && (r.id !== 'tanks' || n >= 4) && (r.id !== 'knives' || n <= 12));
  const r = pool[Math.floor(Math.random() * pool.length)];
  S.lastRule = r.id;
  return r.id;
}
function showRule() {
  const r = GAUNTLET_RULES.find((x) => x.id === S.rule);
  ui.rule.hidden = !r;
  if (r) ui.rule.innerHTML = `<b>${r.name}</b><span>${r.desc}</span>`;
}
function startRound(n) {
  S.round = n;
  const base = ROUND.zombieCount(n);
  let quota = MODES[S.mode].ai === 'solo' ? base : Math.max(4, Math.round(base * ROUND.versusQuotaMul));
  if (S.coop && G.active) quota = Math.round(quota * ROUND.coopMul);
  if (S.rule === 'tanks') quota = Math.round(quota * 0.7);
  S.quota = quota;
  S.aiSpawned = 0; S.aiKilled = 0; S.spawnT = 1.5; S.inter = false;
  S.dropsThisRound = 0; S.gouge = false;
  P.plankPts = 0;
  if (n > 1) P.frags = Math.min(EQUIPMENT.frag.max, P.frags + EQUIPMENT.frag.perRound);
  if (S.coop) {
    if (P.dead) respawnSelf();
    if (G.active && G.dead) { G.dead = false; net.toGuest({ t: 'respawn' }); }
  }
  // weather shifts every few rounds
  if (n === 1) setWeather('clear');
  else if (n % 3 === 0) setWeather(WEATHER[Math.floor(Math.random() * WEATHER.length)]);
  // gauntlet: a new twisted rule each round
  S.rule = S.mode === 'gauntlet' ? pickRule(n) : null;
  if (S.rule === 'tanks') S.quota = Math.round(S.quota * 0.7);
  showRule();
  // boss every N rounds
  S.bossPending = n % COMMANDER.bossEvery === 0;
  ui.round.classList.remove('flash'); void ui.round.offsetWidth; ui.round.classList.add('flash');
  setText(ui.round, String(n));
  audio.play('roundStart');
  const rule = GAUNTLET_RULES.find((x) => x.id === S.rule);
  if (rule) banner(`ROUND ${n}: ${rule.name}`, rule.desc, '#ffb030', 3.5);
  else if (n > 1) banner(`ROUND ${n}`, S.bossPending ? 'Something huge is coming…' : n === 10 ? 'The horde grows stronger…' : '', '#d33', 2.5);
}
function endRound() {
  S.inter = true; S.interT = MODES[S.mode].ai === 'solo' ? 10 : 8;
  audio.play('roundEnd');
  ui.round.classList.add('flash');
}
function pickAiType(r) {
  if (S.rule === 'sprinters') return 'sprinter';
  const alive = (t) => zombies.filter((z) => z.type === t && z.state !== 'dying').length;
  const x = Math.random();
  if (S.rule === 'tanks' && x < 0.35 && alive('brute') < 5) return 'brute';
  if (r >= 5 && x < 0.035 + 0.008 * (r - 5) && alive('brute') < 1 + Math.floor(r / 8)) return 'brute';
  if (r >= 4 && x < 0.1 + 0.01 * (r - 4) && alive('spitter') < 2 + Math.floor(r / 6)) return 'spitter';
  if (r >= 6 && x < 0.15 && alive('screamer') < 1 + Math.floor(r / 10)) return 'screamer';
  if (r >= 4 && x < 0.21 && alive('exploder') < 2 + Math.floor(r / 6)) return 'exploder';
  if (r >= 3 && x < 0.28) return 'crawler';
  if (r >= 5 && x < 0.34) return 'climber';
  if (r >= 3 && x < Math.min(0.62, 0.4 + 0.04 * (r - 3))) return 'sprinter';
  return 'walker';
}
function pickLane() {
  const open = LANES.filter((l) => S.unlocked.has(l.zone));
  const surv = survivors(true);
  if (!surv.length) surv.push({ x: P.pos.x, y: P.pos.y, z: P.pos.z });
  const scored = open.map((l) => { const p = pathDist(l.in.x, l.in.z); return { l, d: p < 999 ? p : 999 + Math.min(...surv.map((s) => Math.hypot(l.x - s.x, l.z - s.z) + Math.abs(l.floor - s.y) * 6)) }; });
  scored.sort((a, b) => a.d - b.d);
  const pool = scored.slice(0, Math.max(2, Math.min(5, Math.ceil(scored.length * 0.6))));
  return pool[Math.floor(Math.random() * pool.length)].l;
}
function spawnBoss() {
  const owner = S.mode === 'versus' && net.cmdConnected ? 'cmd' : 'ai';
  const z = spawnZombie('overlord', pickLane().id, owner);
  if (!z) return;
  if (owner === 'ai') S.quota++;
  else net.send({ t: 'ev', k: 'boss', msg: 'Your OVERLORD has risen — use Overlord Orders to steer it' });
}
function updateDirector(dt) {
  if (S.inter) {
    S.interT -= dt;
    if (S.interT <= 0) startRound(S.round + 1);
    return;
  }
  const solo = MODES[S.mode].ai === 'solo';
  const aiAlive = zombies.filter((z) => z.owner === 'ai' && z.state !== 'dying').length;
  const extracting = EXT.state === 'countdown' || EXT.state === 'landed';
  S.spawnT -= dt;
  const want = S.aiSpawned < S.quota || extracting;
  const cap = ROUND.maxAlive(S.round) * (solo ? 1 : 0.6) * (S.coop && G.active ? 1.25 : 1);
  if (want && S.spawnT <= 0 && aiAlive < cap) {
    const z = spawnZombie(pickAiType(S.round), pickLane().id, 'ai');
    if (z) S.aiSpawned++;
    S.spawnT = ROUND.spawnInterval(S.round) * (solo ? 1 : 1.5) * (extracting ? 0.5 : 1) * (S.coop && G.active ? 0.8 : 1) * rand(0.7, 1.3);
  }
  if (S.bossPending && S.aiSpawned >= Math.floor(S.quota * 0.3)) { S.bossPending = false; spawnBoss(); }
  const bossAlive = S.boss && S.boss.state !== 'dying';
  if (S.aiKilled >= S.quota && !extracting && !bossAlive && !S.bossPending) endRound();
}
function updateBuffs(dt) {
  if (S.instaT > 0) { S.instaT -= dt; if (S.instaT <= 0) toastFeed('Insta-Kill wore off', '#aaa'); }
  if (S.doubleT > 0) { S.doubleT -= dt; if (S.doubleT <= 0) toastFeed('Double Points wore off', '#aaa'); }
}

// ============================================================================
// Commander fog of war: survivors are visible only to zombie / trap line of sight
// ============================================================================
function updateVisibility(dt) {
  S.visT = (S.visT || 0) - dt;
  if (S.visT > 0) return;
  S.visT = 0.25;
  const list = [
    P.dead ? null : { x: P.pos.x, y: P.pos.y, z: P.pos.z, yaw: P.yaw, fired: S.gameTime - P.firedT < 1.2 },
    G.active && !G.dead ? { x: G.pos.x, y: G.pos.y, z: G.pos.z, yaw: G.yaw, fired: S.gameTime - (G.firedT || -99) < 1.2 } : null,
  ];
  for (let i = 0; i < 2; i++) {
    const s = list[i];
    if (!s) { S.seen[i] = false; continue; }
    let seen = false;
    for (const z of zombies) {
      if (z.state === 'dying') continue;
      const d = Math.hypot(z.x - s.x, z.z - s.z);
      if (d < 5 || (s.fired && d < 26)) { seen = true; break; } // close enough to smell / hear gunfire
      if (d < COMMANDER.sightRange && Math.abs(z.y - s.y) < 2.5 && navLOS(z.x, z.z, s.x, s.z)) { seen = true; break; }
    }
    if (!seen) for (const t of traps) if (t.armed && Math.hypot(t.x - s.x, t.z - s.z) < t.radius + 5) { seen = true; break; }
    S.seen[i] = seen;
    if (seen || !S.lastKnown[i]) S.lastKnown[i] = [Math.round(s.x * 10) / 10, Math.round(s.z * 10) / 10, Math.round(s.yaw * 100) / 100, Math.round(s.y * 10) / 10];
  }
}

// ============================================================================
// Match timeline + kill-cam replay buffer (host)
// ============================================================================
function updateRecording(dt) {
  S.tlT -= dt;
  if (S.tlT <= 0) {
    S.tlT = 5;
    S.timeline.push([Math.round(S.gameTime), Math.round(P.stats.earned), Math.round(G.active ? G.earned || 0 : 0), S.round]);
  }
  S.recT = (S.recT || 0) - dt;
  if (S.recT <= 0) {
    S.recT = 0.2;
    const r1 = (v) => Math.round(v * 10) / 10;
    S.replay.push({
      t: S.gameTime,
      p: P.dead ? null : [r1(P.pos.x), r1(P.pos.z), Math.round(P.yaw * 100) / 100, P.down ? 1 : 0],
      g: G.active && !G.dead ? [r1(G.pos.x), r1(G.pos.z), Math.round(G.yaw * 100) / 100, G.down ? 1 : 0] : null,
      z: zombies.filter((z) => z.state !== 'dying').map((z) => [r1(z.x), r1(z.z), UNIT_IDS.indexOf(z.type), z.owner === 'cmd' ? 1 : 0]),
      tr: traps.map((t) => [r1(t.x), r1(t.z), TRAP_IDS.indexOf(t.kind), t.radius]),
      u: [...S.unlocked],
    });
    while (S.replay.length > 50) S.replay.shift();
  }
}

// ============================================================================
// Net state stream (host → server → Commander [fog-masked] + co-op guest [raw])
// ============================================================================
const ZF_FROZEN = 1, ZF_KNOCK = 2, ZF_ATTACK = 4, ZF_HEADLESS = 8, ZF_ENRAGED = 16, ZF_POSSESSED = 32;
function sendState() {
  const cmdPop = zombies.reduce((s, z) => s + (z.owner === 'cmd' && z.state !== 'dying' ? UNITS[z.type].pop : 0), 0);
  const r1 = (v) => Math.round(v * 10) / 10;
  const r2 = (v) => Math.round(v * 100) / 100;
  const w = curW();
  const boss = S.boss && S.boss.state !== 'dying' ? S.boss : null;
  net.send({
    t: 'state',
    r: S.round,
    md: S.mode,
    p: [r1(P.pos.x), r1(P.pos.z), r2(P.yaw), Math.ceil(P.hp), P.maxHp, Math.ceil(P.armor), Math.floor(P.points), r1(P.pos.y)],
    g: G.active ? [r1(G.pos.x), r1(G.pos.z), r2(G.yaw), Math.ceil(G.hp), G.maxHp, 0, Math.floor(G.points), r1(G.pos.y), G.down ? 1 : 0, G.dead ? 1 : 0] : [],
    vis: [S.seen[0] ? 1 : 0, S.seen[1] ? 1 : 0],
    lk: [S.lastKnown[0], S.lastKnown[1]],
    z: zombies.filter((z) => z.state !== 'dying' || z.deathT < 0.5).map((z) => [
      z.id, UNIT_IDS.indexOf(z.type), r1(z.x), r1(z.z), Math.max(0, Math.round((z.hp / z.maxHp) * 100)), z.owner === 'cmd' ? 1 : 0, STATE_IDX[z.state],
      Math.round(z.heading * 100),
      (z.frozenT > 0 ? ZF_FROZEN : 0) | (z.knockT > 0 ? ZF_KNOCK : 0) | (z.attacking ? ZF_ATTACK : 0) | (!z.rig.head.visible ? ZF_HEADLESS : 0) | (z.enrageT > 0 ? ZF_ENRAGED : 0) | (z.possessed > 0 ? ZF_POSSESSED : 0),
      Math.ceil(z.hp),
    ]),
    b: LANES.map((l) => barriers[l.id].planks),
    d: [...doorsOpen],
    rl: Object.keys(S.relocked),
    u: [...S.unlocked],
    tr: traps.map((t) => [t.id, TRAP_IDS.indexOf(t.kind), r1(t.x), r1(t.z), t.armed ? 1 : 0, Math.round(t.radius * 10) / 10]),
    box: BOX.spot,
    bv: world.box.group.visible ? 1 : 0,
    ex: [['locked', 'countdown', 'landed', 'won'].indexOf(EXT.state), r1(Math.max(0, EXT.t))],
    sg: Math.max(0, Math.round(S.surgeT)),
    cp: cmdPop,
    q: [S.aiKilled, S.quota, S.inter ? Math.ceil(S.interT) : 0],
    st: [P.down ? 1 : 0, P.slowT > 0 ? 1 : 0, P.empT > 0 ? 1 : 0, P.gasK > 0.2 ? 1 : 0, P.armorTier],
    pk: [...P.perks],
    w: w ? w.stats.name : 'Knife',
    k: P.stats.kills,
    bo: boss && boss.owner === 'cmd' ? boss.id : 0,
    bh: boss ? [boss.id, Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)), boss.owner === 'cmd' ? 1 : 0] : null,
    ng: NAV.goal,
    pu: drops.map((d) => [d.id, POWERUP_IDS.indexOf(d.kind), r1(d.x), r1(d.z), Math.ceil(d.t)]),
    px: [Math.ceil(S.instaT), Math.ceil(S.doubleT)],
    pt: S.parts.map((p) => [p.spot, p.n, p.got ? 1 : 0]),
    eq: gadgets.map((g) => [g.id, g.kind === 'turret' ? 1 : 0, r1(g.x), r1(g.y), r1(g.z), r2(g.yaw), r2(g.aim || 0)]),
    pw: [S.power ? 1 : 0, Math.ceil(S.blackoutT)],
    sk: world.skulls.reduce((m, s, i) => m | (s.hit ? 1 << i : 0), 0),
    gs: world.glass.reduce((m, g, i) => m | (g.broken ? 1 << i : 0), 0),
    cw: S.crackedOpen ? 1 : 0,
    sx: Object.entries(S.sTraps).map(([id, s]) => [id, r1(Math.max(0, s.t)), Math.ceil(Math.max(0, s.cd))]),
    wx: WEATHER.indexOf(S.weather),
    ru: S.rule,
    tn: [TR.at, TR.to, TR_STATES.indexOf(TR.state), r2(TR.t), r1(TR.cd), r1(TR.x)],
    jx: S.jinx ? 1 : 0,
    gg: S.gouge ? 1 : 0,
    hs: [r2(P.pitch), P.stats.shots, P.down ? 1 : 0, P.dead ? 1 : 0, w ? w.id : 'knife', P.crouch ? 1 : 0, P.selfRevive ? 1 : 0],
  });
}

// ============================================================================
// Co-op (host side)
// ============================================================================
function guestStartPacket(mid) {
  return { t: 'start', mode: S.mode, coop: true, parts: S.parts.map((p) => p.spot), round: S.round, mid };
}
function guestJoinMidMatch() {
  G.active = true; G.dead = false; G.down = false; G.hp = G.maxHp = 100; G.points = 500; G.earned = 0; G.kills = 0;
  G.pos.set(CONFIG.guestStart.x, 0, CONFIG.guestStart.z);
  G.avatar.root.visible = true;
  net.toGuest(guestStartPacket(true));
}
function guestMessage(m) {
  G.lastMsg = S.time;
  switch (m.a) {
    case 'pos': {
      const wasDown = G.down, wasDead = G.dead;
      G.active = true;
      G.pos.set(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0);
      G.yaw = Number(m.yaw) || 0; G.pitch = Number(m.pitch) || 0;
      G.hp = Number(m.hp) || 0; G.maxHp = Number(m.mhp) || 100;
      G.down = !!m.dn; G.dead = !!m.dd; G.selfRev = !!m.sr; G.crouch = !!m.c;
      G.weapon = String(m.w || 'm1911'); G.points = Number(m.pts) || 0; G.earned = Number(m.ern) || 0; G.kills = Number(m.k) || G.kills;
      G.stats = m.st || G.stats;
      if (m.f > (G.shots || 0)) { G.firedT = S.gameTime; mateShot(G, m.f - (G.shots || 0)); }
      G.shots = m.f;
      if (G.down && !wasDown) {
        toastFeed('Survivor 2 is DOWN — hold E next to them to revive!', '#ff6a5a');
        audio.play('down', { vol: 0.6 });
        if (S.mode === 'versus') net.send({ t: 'ev', k: 'down', msg: 'Survivor 2 is down!' });
        checkTeamWipe();
      }
      if (G.dead && !wasDead) { toastFeed('Survivor 2 bled out — back next round', '#f88'); checkTeamWipe(); }
      break;
    }
    case 'hit': {
      const z = zombies.find((zz) => zz.id === m.id);
      if (z) damageZombie(z, clamp(Number(m.dmg) || 0, 0, 60000), ['head', 'body', 'core', 'melee'].includes(m.part) ? m.part : 'body', `guest-${String(m.src || 'gun').slice(0, 12)}`);
      break;
    }
    case 'freeze': { const z = zombies.find((zz) => zz.id === m.id); if (z) freezeZombie(z, clamp(Number(m.t) || 0, 0, 8)); break; }
    case 'plank': if (barriers[m.lane]) addPlank(m.lane); break;
    case 'door': { const d = DOORS.find((dd) => dd.id === m.id); if (d && !doorsOpen.has(d.id)) openDoor(d); break; }
    case 'power': turnPowerOn(true); break;
    case 'part': collectPart(Number(m.spot), 'guest'); break;
    case 'craft': S.crafted.guest = true; break;
    case 'strap': if (S_TRAPS[m.id]) activateSTrap(m.id); break;
    case 'ext': callExtraction(true); break;
    case 'skull': if (world.skulls[m.i]) markSkull(m.i); break;
    case 'wallBarrel': openCrackedWall(true); break;
    case 'barrel': { const tr = traps.find((t) => t.id === m.id && t.kind === 'barrel'); if (tr) explodeBarrel(tr, true); break; }
    case 'gadget': if (m.kind === 'turret' || m.kind === 'decoy') placeGadget(m.kind, Number(m.x), Number(m.y), Number(m.z), Number(m.yaw) || 0, 'guest'); break;
    case 'revive': if (P.down && !P.selfRevive) revive('mate'); break;
    case 'dead': G.dead = true; G.down = false; checkTeamWipe(); break;
    case 'jinxUsed': S.jinx = false; break;
    case 'fx': playSharedFx(m); break;
    case 'train': sendTrain(Number(m.to)); break;
    case 'vortex': addVortex(new THREE.Vector3(Number(m.x) || 0, Number(m.y) || 0, Number(m.z) || 0), clamp(Number(m.r) || 7, 1, 12), clamp(Number(m.dmg) || 0, 0, 5000), 'guest-explosive'); break;
    default: break;
  }
}
/** Teammate gunfire: positional sound + a tracer from their avatar. */
function mateShot(mate, n) {
  const st = WEAPONS[mate.weapon];
  const from = new THREE.Vector3(mate.pos.x, mate.pos.y + (mate.crouch ? 1.0 : 1.45), mate.pos.z);
  audio.play('shot', { kind: st ? st.sound : 'pistol', pos: from, vol: 0.8 });
  if (n > 0 && st && !st.projectile && st.cls !== 'tesla' && st.cls !== 'flame') {
    const d = new THREE.Vector3(-Math.sin(mate.yaw) * Math.cos(mate.pitch), Math.sin(mate.pitch), -Math.cos(mate.yaw) * Math.cos(mate.pitch));
    const t = Math.min(worldRayHit(from, d, 40), 40);
    tracer(from.clone().addScaledVector(d, 0.6), from.clone().addScaledVector(d, t), null);
  }
}
function updateMateAvatar(dt) {
  const a = G.avatar;
  if (!a) return;
  const show = G.active && !G.dead && S.running;
  a.root.visible = show;
  if (!show) return;
  const prev = a.root.position.clone();
  a.root.position.x = damp(a.root.position.x, G.pos.x, 14, dt);
  a.root.position.z = damp(a.root.position.z, G.pos.z, 14, dt);
  a.root.position.y = damp(a.root.position.y, G.pos.y, 14, dt);
  let dy = G.yaw + Math.PI - a.root.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
  a.root.rotation.y += dy * Math.min(1, dt * 14);
  const sp = prev.distanceTo(a.root.position) / Math.max(dt, 1e-3);
  a.phase += dt * sp * 2.4;
  const s = Math.sin(a.phase) * Math.min(1, sp / 3);
  a.legL.rotation.x = s * 0.7; a.legR.rotation.x = -s * 0.7;
  a.spine.rotation.x = -G.pitch * 0.5;
  a.root.rotation.z = damp(a.root.rotation.z, G.down ? 1.35 : 0, 6, dt);
  a.hips.position.y = damp(a.hips.position.y, G.down ? 0.3 : G.crouch ? 0.65 : 0.95, 8, dt);
}

// ============================================================================
// Co-op (guest side): proxies of host-owned simulation
// ============================================================================
const STATE_NAMES = ['outside', 'tearing', 'entering', 'chasing', 'dying'];
const proxyMap = new Map();
let guestRoundSeen = 0;
function onGuestNet(m) {
  switch (m.t) {
    case 'joined':
      setText($('#guestWait p'), m.started && m.coop ? 'Joining the match in progress…' : 'Connected! Waiting for Survivor 1 to start a co-op match…');
      break;
    case 'error': setText($('#guestWait p'), m.msg); break;
    case 'start': if (m.coop) guestStart(m); break;
    case 'state': if (S.running) guestState(m); break;
    case 'gh': if (S.running && !S.over) hurtPlayer(Number(m.dmg) || 0, m.fx ?? null, m.fz ?? null, m.kind || 'melee'); break;
    case 'gfx': if (S.running) survivorFx({ who: 'host' }, m.k, m.v); break;
    case 'gk':
      addPoints(Number(m.pts) || 0);
      P.stats.kills++; if (m.head) P.stats.heads++;
      P.streak++;
      if (P.streak === 10) { toastFeed('KILL STREAK — points ×1.5 until you get hit', '#ffd24a'); audio.play('streak'); }
      break;
    case 'revived': if (P.down) revive('mate'); break;
    case 'respawn': respawnSelf(); break;
    case 'pu': guestPowerup(m.k, m.who); break;
    case 'snd': {
      const pos = { x: m.x, y: groundHeight(m.x, m.z) + 1.4, z: m.z };
      if (m.n === 'phantom') phantomNoise(m.x, m.z); else audio.play('roar', { pos, pitch: 0.7 });
      break;
    }
    case 'fx': playSharedFx(m); break;
    case 'pj': {
      const pr = makeProjectile('acid', new THREE.Vector3(...m.p), new THREE.Vector3(...m.v), null);
      pr.remote = true; projectiles.push(pr);
      audio.play('spit', { pos: pr.pos });
      break;
    }
    case 'pd': addPuddle(m.x, m.z, m.r, m.life); break;
    case 'secret': audio.play('secret'); banner('SECRET UNLOCKED', 'The Aether rewards you: a free Forge', '#7dff8a', 5); freeForge(); break;
    case 'pause': if (S.running) toastFeed(m.v ? 'Survivor 1 paused the game' : 'Survivor 1 resumed', '#ccc'); break;
    case 'gameover': if (S.running) endGame(m.winner === 'survivor' ? 'survivor' : m.winner === 'none' ? 'none' : MODES[m.mode]?.ai === 'solo' ? 'dead' : 'commander', m.reason || '', m); break;
    case 'lobby': if (S.running || S.over) guestToWait(); break;
    case 'hostLeft':
      if (S.running && !S.over) endGame('none', 'Survivor 1 left the game');
      setText($('#guestWait p'), 'The host closed the room. Refresh after they start a new one.');
      break;
    default: break;
  }
}
function guestStart(m) {
  if (!worldReady) { setTimeout(() => guestStart(m), 200); return; }
  S.mode = MODES[m.mode] ? m.mode : 'solo';
  S.coop = true;
  resetWorld();
  resetPlayer();
  setupParts(m.parts || [0, 1, 2]);
  Object.assign(S, { running: true, paused: false, over: false, gameTime: 0, round: m.round || 1, shake: 0 });
  guestRoundSeen = m.round || 1;
  setText(ui.round, String(S.round));
  G.active = true; G.dead = false; G.down = false;
  ui.guestWait.hidden = true; ui.lobby.hidden = true; ui.hud.hidden = false; ui.over.hidden = true; ui.down.hidden = true;
  ui.feed.innerHTML = '';
  audio.init(); audio.startAmbient();
  banner('CO-OP: SURVIVOR 2', m.mid ? 'You joined a match in progress. Stick together!' : 'Back each other up. Hold E to revive your partner.', '#7cf', 4.5);
  setPaused(true); // click to lock the mouse and play
}
function guestToWait() {
  S.running = false; S.over = false;
  ui.over.hidden = true; ui.hud.hidden = true; ui.pause.hidden = true; ui.guestWait.hidden = false;
  setText($('#guestWait p'), 'Waiting for Survivor 1 to start the next co-op match…');
  renderer.domElement.style.filter = '';
  clearDynamic();
  audio.stopAll();
  document.exitPointerLock?.();
}
function guestState(m) {
  if (S.over) return;
  // round changes
  if (m.r > guestRoundSeen) {
    guestRoundSeen = m.r; S.round = m.r;
    P.plankPts = 0; S.gouge = false;
    P.frags = Math.min(EQUIPMENT.frag.max, P.frags + EQUIPMENT.frag.perRound);
    setText(ui.round, String(m.r));
    ui.round.classList.remove('flash'); void ui.round.offsetWidth; ui.round.classList.add('flash');
    audio.play('roundStart');
    const rule = GAUNTLET_RULES.find((x) => x.id === m.ru);
    banner(rule ? `ROUND ${m.r}: ${rule.name}` : `ROUND ${m.r}`, rule ? rule.desc : '', rule ? '#ffb030' : '#d33', 2.5);
  }
  S.rule = m.ru || null; showRule();
  if (Array.isArray(m.q)) { S.aiKilled = m.q[0]; S.quota = m.q[1]; S.inter = m.q[2] > 0; S.interT = m.q[2]; }
  // host avatar (G = "the other survivor")
  if (Array.isArray(m.p)) {
    G.pos.set(m.p[0], m.p[7] || 0, m.p[1]); G.yaw = m.p[2]; G.hp = m.p[3]; G.maxHp = m.p[4]; G.points = m.p[6];
  }
  if (Array.isArray(m.hs)) {
    const [pitch, shots, dn, dd, wid, cr, sr] = m.hs;
    G.pitch = pitch; G.down = !!dn; G.dead = !!dd; G.weapon = wid; G.crouch = !!cr; G.selfRev = !!sr;
    if (shots > (G.shots || 0) && G.shots !== undefined) mateShot(G, shots - G.shots);
    G.shots = shots;
  }
  if (Array.isArray(m.z)) syncProxies(m.z);
  if (Array.isArray(m.b)) LANES.forEach((l, i) => { if (Number.isFinite(m.b[i])) setPlanks(l.id, m.b[i]); });
  if (Array.isArray(m.u)) S.unlocked = new Set(m.u);
  if (Array.isArray(m.d)) for (const id of m.d) { if (!doorsOpen.has(id)) { const d = DOORS.find((x) => x.id === id); if (d) openDoor(d); } }
  if (Array.isArray(m.rl)) {
    for (const id of m.rl) if (!S.relocked[id]) relockDoor(id, ABILITIES.relock.dur);
    for (const id of Object.keys(S.relocked)) if (!m.rl.includes(id)) unlockRelocked(id);
  }
  if (Array.isArray(m.tr)) syncTraps(m.tr);
  if (Number.isFinite(m.box) && m.box !== BOX.spot && BOX.state === 'idle') placeBox(m.box);
  if (BOX.state === 'idle') world.box.group.visible = m.bv !== 0;
  if (Array.isArray(m.ex)) {
    const st = ['locked', 'countdown', 'landed', 'won'][m.ex[0]] || 'locked';
    if (st === 'countdown' && EXT.state === 'locked') { banner('EXTRACTION INBOUND', `Survive ${CONFIG.extractionTime} seconds, then board on the helipad`, '#ff6a4a', 5); audio.play('alarm'); }
    if (st === 'landed' && EXT.state !== 'landed') { banner('BOARD THE HELICOPTER!', 'Get onto the helipad', '#7dff8a', 6); setText(ui.ext, 'BOARD THE HELICOPTER!'); }
    if (st !== 'won') { EXT.state = st; EXT.t = m.ex[1]; }
  }
  if (m.sg > 0 && S.surgeT <= 0) startSurge(m.sg); else if (m.sg > 0) S.surgeT = m.sg;
  if (Array.isArray(m.pw)) {
    if (m.pw[0] && !S.power) turnPowerOn();
    if (m.pw[1] > 1 && S.blackoutT <= 0) startBlackout(m.pw[1]);
    else if (m.pw[1] > 0) S.blackoutT = m.pw[1];
  }
  if (Array.isArray(m.pu)) {
    const ids = new Set(m.pu.map((r) => r[0]));
    for (const d of [...drops]) if (!ids.has(d.id)) removeDrop(d);
    for (const r of m.pu) {
      const d = drops.find((x) => x.id === r[0]);
      if (!d) spawnDrop(POWERUP_IDS[r[1]], r[2], r[3], r[0]); else d.t = r[4];
    }
  }
  if (Array.isArray(m.px)) { S.instaT = m.px[0]; S.doubleT = m.px[1]; }
  if (Array.isArray(m.pt)) for (const [spot, , got] of m.pt) if (got && S.parts.some((p) => p.spot === spot && !p.got)) collectPart(spot, 'host');
  if (Array.isArray(m.eq)) syncGadgets(m.eq);
  if (Number.isFinite(m.sk)) world.skulls.forEach((s, i) => { if (m.sk & (1 << i)) markSkull(i); });
  if (Number.isFinite(m.gs)) world.glass.forEach((g, i) => { if (m.gs & (1 << i)) shatterGlass(g); });
  if (m.cw && !S.crackedOpen) openCrackedWall(false);
  if (Array.isArray(m.sx)) {
    const next = {};
    for (const [id, t, cd] of m.sx) next[id] = { t, cd, tick: 0, snd: S.sTraps[id]?.snd || 0 };
    S.sTraps = next;
  }
  if (Number.isFinite(m.wx) && WEATHER[m.wx]) setWeather(WEATHER[m.wx]);
  if (Array.isArray(m.tn)) syncTrain(m.tn);
  S.jinx = !!m.jx; S.gouge = !!m.gg;
  S.boss = m.bh ? proxyMap.get(m.bh[0]) || null : null;
}
function syncProxies(rows) {
  const seen = new Set();
  for (const r of rows) {
    const [id, ti, x, zz, , own, st, hd, fl, hpA] = r;
    seen.add(id);
    let z = proxyMap.get(id);
    if (!z) {
      const type = UNIT_IDS[ti] || 'walker';
      const rig = ZF.build(type);
      const y = groundHeight(x, zz);
      z = {
        id, type, owner: own ? 'cmd' : 'ai', x, z: zz, y, tx: x, tz: zz, vx: 0, vz: 0, heading: (hd || 0) / 100, th: (hd || 0) / 100,
        hp: hpA || 100, maxHp: hpA || 100, state: STATE_NAMES[st] || 'chasing', rig, phase: rand(0, 6), flinch: 0, attacking: false, windT: 0, windMax: 0.45,
        frozenT: 0, knockT: 0, enrageT: 0, deathT: 0, deathDir: 1, groanT: rand(2, 6), proxy: true, attackAnim: 0,
      };
      rig.root.position.set(x, y, zz); rig.root.rotation.y = z.heading;
      scene.add(rig.root);
      if (S.surgeT > 0) ZF.setSurge(rig, true);
      if (type === 'brute') audio.play('roar', { pos: { x, y: y + 1.5, z: zz } });
      if (type === 'overlord') { audio.play('overlord', { pos: { x, y: y + 2, z: zz } }); banner('THE OVERLORD RISES', 'Shoot the glowing core on its back!', '#ff3cf0', 4); }
      zombies.push(z); proxyMap.set(id, z);
    }
    z.tx = x; z.tz = zz; z.th = (hd || 0) / 100;
    if (!z.predDead && Number.isFinite(hpA)) { if (hpA < z.hp) z.flinch = 0.1; z.hp = hpA; }
    if (hpA > z.maxHp) z.maxHp = hpA;
    const ns = STATE_NAMES[st] || 'chasing';
    if (ns === 'dying' && z.state !== 'dying') proxyDie(z, fl & ZF_HEADLESS);
    else if (z.state !== 'dying') z.state = ns;
    z.flags = fl || 0;
  }
  for (const z of [...zombies]) {
    if (seen.has(z.id) || z.state === 'dying') continue;
    // vanished without a death frame (e.g. nuke batch): play the death anyway
    proxyDie(z, false);
  }
}
function proxyDie(z, headless) {
  z.state = 'dying'; z.deathT = 0; z.attacking = false; z.deathDir = Math.random() < 0.5 ? 1 : -1;
  z.rig.ice.visible = false;
  const hp = new THREE.Vector3(z.x, z.y + 1.3 * z.rig.scale, z.z);
  fx.blood.burst(hp, headless ? 40 : 22, 4, COL.blood, 0.9, 9);
  if (headless) z.rig.head.visible = false;
  if (z.type === 'exploder') z.rig.body.visible = false;
  audio.play('splat', { pos: hp });
}
function updateGuestZombies(dt) {
  for (let i = zombies.length - 1; i >= 0; i--) {
    const z = zombies[i];
    const rig = z.rig;
    if (z.state === 'dying') {
      z.deathT += dt;
      const k = Math.min(1, z.deathT * 2.6);
      rig.body.rotation.x = -k * k * (Math.PI / 2) * 0.98;
      rig.body.rotation.z = k * 0.3 * z.deathDir;
      if (z.deathT > 2.5) rig.root.position.y -= dt * 0.5;
      if (z.deathT > 4) { scene.remove(rig.root); zombies.splice(i, 1); proxyMap.delete(z.id); }
      continue;
    }
    const fl = z.flags || 0;
    const frozen = !!(fl & ZF_FROZEN);
    rig.ice.visible = frozen;
    z.frozenT = frozen ? 1 : 0;
    z.knockT = fl & ZF_KNOCK ? Math.max(z.knockT, 1.0) : Math.max(0, z.knockT - dt);
    if (fl & ZF_ATTACK && !z.attacking) { z.attacking = true; z.windT = z.windMax = z.type === 'brute' || z.type === 'overlord' ? 0.85 : 0.45; audio.play('swipe', { pos: { x: z.x, y: z.y + 1.4, z: z.z } }); }
    if (z.attacking) { z.windT -= dt; if (z.windT <= 0) z.attacking = false; }
    const enr = !!(fl & ZF_ENRAGED);
    if (enr !== !!z.wasEnraged) ZF.setSurge(rig, enr || S.surgeT > 0);
    z.wasEnraged = enr;
    z.flinch = Math.max(0, z.flinch - dt);
    const px = z.x, pz = z.z;
    z.x = damp(z.x, z.tx, 10, dt); z.z = damp(z.z, z.tz, 10, dt);
    if (Math.hypot(z.tx - z.x, z.tz - z.z) > 4) { z.x = z.tx; z.z = z.tz; }
    z.y = groundHeight(z.x, z.z);
    const hv = Math.hypot(z.x - px, z.z - pz) / Math.max(dt, 1e-3);
    let dh = z.th - z.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
    z.heading += dh * Math.min(1, dt * 10);
    rig.root.position.set(z.x, z.y, z.z);
    rig.root.rotation.y = z.heading;
    animateZombie(z, dt, Math.min(hv, 8));
    z.groanT -= dt;
    if (z.groanT <= 0) {
      z.groanT = rand(3, 7);
      if (Math.hypot(z.x - P.pos.x, z.z - P.pos.z) < 32) audio.play(z.type === 'sprinter' ? 'screech' : 'groan', { pos: { x: z.x, y: z.y + 1.6, z: z.z }, pitch: z.type === 'brute' ? 0.6 : 1 });
    }
  }
}
function syncTraps(rows) {
  const ids = new Set(rows.map((r) => r[0]));
  for (const t of [...traps]) if (!ids.has(t.id)) {
    if (t.kind === 'barrel') { const p = new THREE.Vector3(t.x, t.y + 0.6, t.z); explosionFx(p, t.radius); audio.play('explosion', { pos: p }); }
    removeTrap(t);
  }
  for (const [id, ki, x, z, armed, radius] of rows) {
    let t = traps.find((tt) => tt.id === id);
    if (!t) {
      const kind = TRAP_IDS[ki];
      if (!kind) continue;
      const y = groundHeight(x, z);
      const vis = trapMesh(kind, radius);
      vis.g.position.set(x, y, z); scene.add(vis.g);
      t = { id, kind, x, z, y, radius, armed: false, t: 0, vis, dead: false };
      traps.push(t);
      audio.play('arm', { pos: { x, y: y + 0.5, z } });
    }
    t.armed = !!armed;
  }
}
function syncGadgets(rows) {
  const ids = new Set(rows.map((r) => r[0]));
  for (const g of [...gadgets]) if (!ids.has(g.id)) removeGadget(g);
  for (const [id, isTurret, x, y, z, yaw, aim] of rows) {
    let g = gadgets.find((gg) => gg.id === id);
    if (!g) {
      const kind = isTurret ? 'turret' : 'decoy';
      const vis = kind === 'turret' ? buildTurret() : buildDecoy();
      vis.group.position.set(x, y, z); vis.group.rotation.y = yaw + Math.PI;
      scene.add(vis.group);
      g = { id, kind, x, y, z, yaw, t: 99, vis, aim: yaw + Math.PI };
      gadgets.push(g);
    }
    if (g.kind === 'turret' && aim !== g.aim) { if (Math.abs(aim - g.aim) > 0.01) audio.play('turret', { pos: { x, y: y + 0.9, z }, vol: 0.5 }); g.aim = aim; }
  }
}
function sendGuestPos() {
  const w = curW();
  const r2 = (v) => Math.round(v * 100) / 100;
  net.toHost({
    a: 'pos', x: r2(P.pos.x), y: r2(P.pos.y), z: r2(P.pos.z), yaw: r2(P.yaw), pitch: r2(P.pitch),
    hp: Math.ceil(P.hp), mhp: P.maxHp, dn: P.down ? 1 : 0, dd: P.dead ? 1 : 0, sr: P.selfRevive ? 1 : 0, c: P.crouch ? 1 : 0,
    w: w ? w.id : 'knife', f: P.stats.shots, pts: Math.floor(P.points), ern: Math.round(P.stats.earned), k: P.stats.kills,
    st: { kills: P.stats.kills, heads: P.stats.heads, downs: P.stats.downs, revives: P.stats.revives, shots: P.stats.shots, hits: P.stats.hits, dmgTaken: Math.round(P.stats.dmgTaken) },
  });
}

// ============================================================================
// HUD per frame
// ============================================================================
function updateHud(dt) {
  setText(ui.points, fmt(P.points));
  ui.hp.style.width = `${(Math.max(0, P.hp) / P.maxHp) * 100}%`;
  setText(ui.hpTxt, `${Math.max(0, Math.ceil(P.hp))}`);
  const amax = P.armorTier ? ARMOR_TIERS[P.armorTier - 1].max : 0;
  ui.armorWrap.style.display = P.armorTier ? '' : 'none';
  if (amax) ui.armor.style.width = `${(P.armor / amax) * 100}%`;
  const w = curW();
  setText(ui.wname, S.rule === 'knives' ? (P.melee === 'bowie' ? 'BOWIE KNIFE' : 'KNIFE') : w ? w.stats.name : 'KNIFE');
  ui.wname.classList.toggle('pap', !!(w && w.pap));
  setText(ui.mag, w ? String(w.mag) : '—');
  setText(ui.res, w ? String(w.reserve) : '');
  ui.mag.classList.toggle('low', !!(w && w.mag <= Math.ceil(w.stats.mag * 0.25)));
  ui.ammoWarn.hidden = !(w && w.mag === 0 && w.reserve === 0 && P.weapons.every((x) => x.mag + x.reserve === 0));
  // equipment
  const eq = `<span class="eqi" title="Frag grenades (G)"><kbd>G</kbd> ◉×${P.frags}</span>${P.tactical ? `<span class="eqi" title="Tactical (Q)"><kbd>Q</kbd> ${EQUIP_NAMES[P.tactical.id]} ×${P.tactical.charges}</span>` : ''}${P.melee === 'bowie' ? '<span class="eqi">🔪 Bowie</span>' : ''}`;
  if (ui.equip._h !== eq) { ui.equip._h = eq; ui.equip.innerHTML = eq; }
  // power-ups
  const pu = [];
  if (S.instaT > 0) pu.push(`<span class="pu" style="--c:${POWERUPS.instakill.color}"><b>${POWERUPS.instakill.icon}</b>${Math.ceil(S.instaT)}</span>`);
  if (S.doubleT > 0) pu.push(`<span class="pu" style="--c:${POWERUPS.double.color}"><b>${POWERUPS.double.icon}</b>${Math.ceil(S.doubleT)}</span>`);
  const puh = pu.join('');
  if (ui.pups._h !== puh) { ui.pups._h = puh; ui.pups.innerHTML = puh; }
  // streak
  const sk = P.streak >= 5 ? (P.streak >= 10 ? `STREAK ${P.streak} · ×1.5 PTS` : `STREAK ${P.streak}`) : '';
  setText(ui.streak, sk);
  ui.streak.classList.toggle('hot', P.streak >= 10);
  // teammate
  if (S.coop && G.active) {
    const name = GUEST ? 'SURVIVOR 1' : 'SURVIVOR 2';
    const dist = Math.round(Math.hypot(G.pos.x - P.pos.x, G.pos.z - P.pos.z));
    const st = G.dead ? '<em class="dead">BLED OUT</em>' : G.down ? '<em class="down">DOWN — REVIVE!</em>' : `<i style="width:${Math.round((G.hp / G.maxHp) * 100)}%"></i>`;
    const mh = `<b>${name}</b><span class="bar">${st}</span><small>${dist}m · ${fmt(G.points)} pts</small>`;
    if (ui.mate._h !== mh) { ui.mate._h = mh; ui.mate.innerHTML = mh; }
    ui.mate.hidden = false;
  } else ui.mate.hidden = true;
  // prompt
  activeInteract = P.down || P.dead ? null : findInteract();
  const rv = reviveTarget();
  const rb = !activeInteract && !P.down && !rv ? nearbyBarrier() : null;
  let html = '';
  if (rv) html = `Hold <kbd>E</kbd> to revive ${GUEST ? 'Survivor 1' : 'Survivor 2'}`;
  else if (activeInteract) html = activeInteract.pr;
  else if (rb) html = `Hold <kbd>E</kbd> to rebuild barrier${P.plankPts >= POINTS.plankCapPerRound ? ' (no more points this round)' : ' <em>[+10]</em>'}`;
  if (PAD.active) html = html.replace(/<kbd>E<\/kbd>/g, '<kbd>X</kbd>');
  if (ui.prompt._h !== html) { ui.prompt._h = html; ui.prompt.innerHTML = html; }
  // crosshair
  const st = curStats();
  const spread = st ? lerp(st.spread, st.adsSpread, P.adsK) * (1 + P.spreadK) : 0.02;
  const gap = 6 + spread * 500 + Math.hypot(P.vel.x, P.vel.z) * 1.5;
  ui.cross.style.setProperty('--gap', `${gap}px`);
  ui.cross.style.opacity = P.adsK > 0.6 || P.sprint || P.empT > 0 || P.dead ? 0 : 1;
  ui.scope.hidden = !(st && st.scope && P.adsK > 0.85);
  if (hitTimer > 0) { hitTimer -= dt; if (hitTimer <= 0) ui.hit.className = ''; }
  // screen fx
  const hpK = Math.max(0, P.hp) / P.maxHp;
  ui.blood.style.opacity = clamp((0.55 - hpK) * 2, 0, 1);
  ui.gas.style.opacity = P.gasK;
  renderer.domElement.style.filter = P.gasK > 0.05 ? `blur(${(P.gasK * 3).toFixed(1)}px) hue-rotate(${(P.gasK * 40).toFixed(0)}deg)` : P.dead ? 'grayscale(0.85) brightness(0.7)' : '';
  ui.slow.style.opacity = P.slowT > 0 ? 0.8 : 0;
  ui.emp.hidden = P.empT <= 0;
  ui.hud.classList.toggle('emp', P.empT > 0);
  const status = [];
  if (P.slowT > 0) status.push(`<span class="st slow">SLOWED ${Math.ceil(P.slowT)}s</span>`);
  if (P.empT > 0) status.push(`<span class="st emp">EMP ${Math.ceil(P.empT)}s</span>`);
  if (S.surgeT > 0) status.push(`<span class="st surge">SURGE ${Math.ceil(S.surgeT)}s</span>`);
  if (S.blackoutT > 0) status.push(`<span class="st blackout">BLACKOUT ${Math.ceil(S.blackoutT)}s</span>`);
  else if (!S.power) status.push('<span class="st nopower">NO POWER</span>');
  if (S.boss && S.boss.state !== 'dying') status.push(`<span class="st boss">OVERLORD ${Math.max(0, Math.round((S.boss.hp / S.boss.maxHp) * 100))}%</span>`);
  if (S.partsHave > 0 && S.partsHave < 3) status.push(`<span class="st parts">CRYO PARTS ${S.partsHave}/3</span>`);
  if (TR.state !== 'docked' && P.pos.y < -1) status.push(`<span class="st train">TRAIN → ${STATIONS[TR.to].name}${TR.state === 'moving' ? ` ${Math.ceil(TR.dur - TR.t)}s` : ''}</span>`);
  if (S.inter && S.round > 0) status.push(`<span class="st inter">NEXT ROUND ${Math.ceil(S.interT)}s</span>`);
  const sh = status.join('');
  if (ui.status._h !== sh) { ui.status._h = sh; ui.status.innerHTML = sh; }
  let label = MODES[S.mode].name.toUpperCase();
  if (S.mode === 'versus') label = net.cmdConnected || GUEST ? '◉ COMMANDER ONLINE' : '○ NO COMMANDER';
  if (S.coop) label += GUEST ? ' · CO-OP (S2)' : G.active ? ' · CO-OP' : ' · CO-OP (waiting)';
  setText(ui.cmd, label);
}

// ============================================================================
// Game lifecycle
// ============================================================================
function clearDynamic() {
  for (const z of zombies) scene.remove(z.rig.root);
  zombies.length = 0; proxyMap.clear();
  for (const t of [...traps]) removeTrap(t);
  for (const p of projectiles) scene.remove(p.mesh);
  projectiles.length = 0;
  for (const p of puddles) scene.remove(p.mesh);
  puddles.length = 0;
  for (const v of vortexes) scene.remove(v.g);
  vortexes.length = 0;
  for (const d of [...drops]) removeDrop(d);
  for (const g of [...gadgets]) removeGadget(g);
  for (const g of grenades) scene.remove(g.mesh);
  grenades.length = 0;
  S.boss = null;
  fx.blood.clear(); fx.glow.clear(); fx.dust.clear();
}
function resetWorld() {
  clearDynamic();
  doorsOpen.clear();
  for (const d of DOORS) {
    doorBlock[d.id].active = true;
    const wd = world.doors[d.id];
    wd.openT = -1; wd.group.visible = true; wd.group.position.y = 0; wd.group.rotation.z = 0;
  }
  S.relocked = {};
  S.unlocked = new Set(['courtyard']);
  resetCracked();
  resetTrain();
  NAV.goal = null;
  rebuildNav();
  for (const l of LANES) {
    barriers[l.id].planks = PLANKS;
    for (const m of world.barriers[l.id].planks) { const b = m.userData.base; m.position.set(b.x, b.y, 0); m.rotation.set(b.rx, 0, 0); m.visible = true; m.scale.set(1, 1, 1); }
  }
  flyingPlanks.length = 0;
  setBoxDisplay(null);
  Object.assign(BOX, { spot: 0, state: 'idle', t: 0, weapon: null, uses: 0, paid: 0 });
  world.box.group.rotation.set(0, 0, 0);
  placeBox(0);
  if (FORGE.display) world.pap.anchor.remove(FORGE.display);
  Object.assign(FORGE, { state: 'idle', t: 0, w: null, display: null });
  if (EXT.sound) EXT.sound.stop();
  if (EXT.heli) EXT.heli.group.visible = false;
  Object.assign(EXT, { state: 'locked', t: 0, sound: null, alarmT: 0 });
  world.heliSpot.intensity = 0;
  ui.ext.hidden = true;
  // new systems
  if (S.rainSound) { S.rainSound.stop(); S.rainSound = null; }
  Object.assign(S, {
    surgeT: 0, power: false, blackoutT: 0, instaT: 0, doubleT: 0, dropsThisRound: 0, gouge: false, jinx: false,
    rule: null, lastRule: null, weather: 'clear', lightningT: 8, flashK: 0, crafted: { host: false, guest: false }, skulls: 0,
    sTraps: {}, bossPending: false, seen: [true, true], lastKnown: [null, null], timeline: [], tlT: 0, replay: [], recT: 0, cstats: null,
  });
  world.setPower(false);
  world.lightScale = 1;
  for (const s of world.skulls) { s.hit = false; s.group.visible = true; }
  for (const g of world.glass) { g.broken = false; g.pane.visible = true; }
  for (const s of world.bench.slots) s.clear();
  for (const p of S.parts) if (p.mesh) scene.remove(p.mesh);
  S.parts = []; S.partsHave = 0;
  ui.rule.hidden = true;
  scene.fog.density = 0.03;
}
function resetPlayer() {
  const ps = GUEST ? { ...CONFIG.guestStart, yaw: CONFIG.playerStart.yaw } : CONFIG.playerStart;
  Object.assign(P, {
    yaw: ps.yaw ?? CONFIG.playerStart.yaw, pitch: 0, recoilP: 0, grounded: true, crouch: false, eye: 1.65, sprint: false, slideT: 0, mantle: null,
    hp: 100, maxHp: 100, armor: 0, armorTier: 0, points: 500, lastHurt: -99,
    weapons: [], cur: 0, fireCd: 0, reloadT: 0, swapT: 0, swapTo: -1, knifeT: 0, drinkT: 0, throwT: 0,
    ads: false, adsK: 0, slowT: 0, stunT: 0, empT: 0, gasK: 0, down: false, downT: 0, invuln: 0, plankPts: 0,
    trigger: false, clicked: false,
    stats: { kills: 0, heads: 0, earned: 0, downs: 0, revives: 0, dmgTaken: 0, shots: 0, hits: 0 },
    frags: EQUIPMENT.frag.start, tactical: null, melee: 'knife', streak: 0, bleedT: 0, dead: false, selfRevive: false, reviveK: 0, flash: false, firedT: -99,
  });
  P.perks.clear();
  P.pos.set(ps.x, 0, ps.z); P.vel.set(0, 0, 0); P.kb.set(0, 0, 0);
  const w = makeWeapon('m1911'); w.reserve = 40;
  P.weapons.push(w);
  equipModel();
  renderPerks();
  ui.revive.hidden = true;
}
function startGame(mode) {
  if (!worldReady) return;
  S.mode = mode;
  S.coop = !GUEST && ui.coopToggle.checked;
  resetWorld();
  resetPlayer();
  // wonder-weapon parts: 3 of the hiding spots, random each match
  const spots = PART_SPOTS.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, 3);
  setupParts(spots);
  Object.assign(S, { running: true, paused: false, over: false, gameTime: 0, round: 0, up: { speed: 0, hp: 0, dmg: 0, tear: 0, trapDur: 0, trapCd: 0, trapRad: 0 }, surgeT: 0, shake: 0 });
  Object.assign(G, { active: false, dead: false, down: false, hp: 100, maxHp: 100, points: 500, earned: 0, kills: 0, shots: 0, stats: null });
  G.pos.set(CONFIG.guestStart.x, 0, CONFIG.guestStart.z);
  if (S.coop && net.guestConnected) { G.active = true; G.avatar.root.visible = true; }
  S.lastKnown = [[P.pos.x, P.pos.z, P.yaw, 0], G.active ? [G.pos.x, G.pos.z, 0, 0] : null];
  ui.lobby.hidden = true; ui.hud.hidden = false; ui.over.hidden = true; ui.pause.hidden = true; ui.down.hidden = true;
  ui.feed.innerHTML = '';
  audio.init(); audio.startAmbient();
  net.send({ t: 'start', mode, coop: S.coop, parts: spots });
  startRound(1);
  const sub = {
    versus: 'The Commander controls the horde. Reach 25,000 points and extract.',
    solo: 'Survive. Earn 25,000 points. Extract from the roof.',
    endless: 'No way out. How long can you last?',
    gauntlet: 'Every round has a twisted rule. Earn 25,000 and extract.',
  }[mode];
  banner(MODES[mode].name.toUpperCase() + (S.coop ? ' · CO-OP' : ''), `${sub} Turn on the power in the bunker!`, '#e8dcc0', 4.5);
  lockPointer();
}
function statBlock(st, extra = '') {
  const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
  return `
    <div><b>${st.kills}</b><span>Kills</span></div>
    <div><b>${st.heads}</b><span>Headshots</span></div>
    <div><b>${acc}%</b><span>Accuracy</span></div>
    <div><b>${st.downs || 0}</b><span>Downs</span></div>
    <div><b>${st.revives || 0}</b><span>Revives</span></div>
    <div><b>${fmt(st.dmgTaken || 0)}</b><span>Damage taken</span></div>${extra}`;
}
function endGame(winner, reason, remote = null) {
  if (S.over) return;
  S.over = true;
  P.trigger = false;
  document.exitPointerLock?.();
  ui.pause.hidden = true; ui.revive.hidden = true;
  if (S.rainSound) S.rainSound.setVol(0.0001);
  const mins = Math.floor(S.gameTime / 60), secs = Math.floor(S.gameTime % 60);
  const endless = S.mode === 'endless';
  const titles = {
    survivor: ['EXTRACTED', S.coop ? 'SURVIVORS WIN' : 'SURVIVOR WINS', '#7dff8a'],
    commander: ['OVERRUN', 'COMMANDER WINS', '#ff4a3a'],
    dead: ['GAME OVER', `${S.coop ? 'You' : 'You'} survived ${S.round} round${S.round === 1 ? '' : 's'}`, '#ff4a3a'],
    none: ['MATCH ENDED', reason, '#ccc'],
  }[winner] || ['MATCH ENDED', reason, '#ccc'];
  $('#go-title').textContent = titles[0];
  $('#go-title').style.color = titles[2];
  $('#go-sub').textContent = `${titles[1]}${reason && winner !== 'none' ? ` — ${reason}` : ''}`;
  const common = `<div><b>${S.round}</b><span>Rounds</span></div><div><b>${fmt(P.stats.earned)}</b><span>Points earned</span></div><div><b>${mins}:${String(secs).padStart(2, '0')}</b><span>Time</span></div>`;
  let html = `<h4>${GUEST ? 'YOU (SURVIVOR 2)' : S.coop ? 'YOU (SURVIVOR 1)' : 'SURVIVOR'}</h4><div class="grid">${common}${statBlock(P.stats)}</div>`;
  if (!GUEST && S.coop && G.stats) html += `<h4>SURVIVOR 2</h4><div class="grid"><div><b>${fmt(G.earned || 0)}</b><span>Points earned</span></div>${statBlock(G.stats)}</div>`;
  $('#go-stats').innerHTML = html;
  // endless leaderboard
  const board = $('#go-board');
  if (endless && !GUEST) { const rank = recordEndless(); board.innerHTML = `<h4>ENDLESS LEADERBOARD</h4>${boardHtml(rank)}`; board.hidden = false; }
  else board.hidden = true;
  // role-swap series
  if (!GUEST && SERIES.active) {
    SERIES.games.push({ extracted: winner === 'survivor', round: S.round, kills: P.stats.kills });
    renderSeries();
  } else $('#go-series').hidden = true;
  ui.over.hidden = false;
  $('#replayBtn').hidden = GUEST || S.replay.length < 5;
  $('#lobbyBtn').textContent = GUEST ? 'WAIT FOR NEXT MATCH' : SERIES.active && SERIES.games.length === 1 ? 'SWAP SEATS → MATCH 2' : 'BACK TO LOBBY';
  audio.play(winner === 'survivor' ? 'win' : 'lose');
  if (EXT.sound && winner !== 'survivor') { EXT.sound.stop(); EXT.sound = null; }
  if (S.timeline.length === 0 || S.timeline[S.timeline.length - 1][0] !== Math.round(S.gameTime)) S.timeline.push([Math.round(S.gameTime), Math.round(P.stats.earned), Math.round(G.active ? G.earned || 0 : 0), S.round]);
  if (GUEST) {
    if (remote && remote.cstats) S.cstats = remote.cstats;
    if (remote && remote.timeline) S.timeline = remote.timeline;
    renderGameoverExtras();
    return;
  }
  S.cstats = null;
  renderGameoverExtras();
  net.send({
    t: 'gameover', winner: winner === 'dead' ? 'commander' : winner, reason, timeline: S.timeline,
    stats: { round: S.round, kills: P.stats.kills, heads: P.stats.heads, earned: P.stats.earned, time: Math.round(S.gameTime), shots: P.stats.shots, hits: P.stats.hits, downs: P.stats.downs, revives: P.stats.revives, dmgTaken: Math.round(P.stats.dmgTaken), coop: S.coop && !!G.stats, g: G.stats ? { ...G.stats, earned: G.earned } : null },
  });
}
/** Commander stats + the points timeline chart (filled in once the server answers). */
function renderGameoverExtras() {
  const box = $('#go-cmd');
  const cs = S.cstats;
  if (cs && S.mode === 'versus') {
    const top = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${UNITS[k]?.name || TRAPS[k]?.name || ABILITIES[k]?.name || k} ×${v}`).join(', ') || '—';
    const units = Object.values(cs.units || {}).reduce((a, b) => a + b, 0);
    const trapsN = Object.values(cs.traps || {}).reduce((a, b) => a + b, 0);
    const abil = Object.values(cs.abilities || {}).reduce((a, b) => a + b, 0);
    box.innerHTML = `<h4>COMMANDER</h4><div class="grid">
      <div><b>${fmt(cs.spent)}</b><span>Energy spent</span></div>
      <div><b>${units}</b><span>Units deployed</span></div>
      <div><b>${trapsN}</b><span>Traps placed</span></div>
      <div><b>${abil}</b><span>Abilities used</span></div>
      <div><b>${cs.upgrades}</b><span>Upgrades</span></div></div>
      <p class="note">Favourite units: ${top(cs.units)} · Traps: ${top(cs.traps)} · Abilities: ${top(cs.abilities)}</p>`;
    box.hidden = false;
  } else box.hidden = true;
  const canvas = $('#go-chart');
  if (!canvas) return;
  const tl = S.timeline;
  if (tl.length < 2) { canvas.parentElement.hidden = true; return; }
  canvas.parentElement.hidden = false;
  const xFormat = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
  const yFormat = (v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v)));
  const series = [{ name: S.coop ? 'Survivor 1' : 'Survivor', points: tl.map((r) => [r[0], r[1]]) }];
  if (S.coop && tl.some((r) => r[2] > 0)) series.push({ name: 'Survivor 2', points: tl.map((r) => [r[0], r[2]]) });
  drawLineChart(canvas, series, { title: 'Points earned over time', xFormat, yFormat });
  // Commander energy is a different measure → its own chart (never a second y-axis)
  const c2 = $('#go-chart2');
  if (c2) {
    const ok = cs && cs.timeline && cs.timeline.length > 1 && S.mode === 'versus';
    c2.hidden = !ok;
    if (ok) drawLineChart(c2, [{ name: 'Energy spent', points: cs.timeline.map((r, i) => [(i + 1) * 5, r[0]]), color: '#e76624' }], { title: 'Commander: Dark Aether energy spent', xFormat, yFormat, height: 150 });
  }
}
function toLobby() {
  if (GUEST) { guestToWait(); return; }
  if (SERIES.active && SERIES.games.length >= 2) SERIES.active = false;
  S.running = false; S.over = false;
  ui.over.hidden = true; ui.hud.hidden = true; ui.lobby.hidden = false;
  $('#replay').hidden = true;
  renderer.domElement.style.filter = '';
  clearDynamic();
  G.avatar.root.visible = false;
  if (S.rainSound) { S.rainSound.stop(); S.rainSound = null; }
  audio.stopAll();
  net.send({ t: 'lobby' });
  refreshLobby();
}

// ============================================================================
// Kill-cam: top-down replay of the last 10 seconds
// ============================================================================
const MAP_BOUNDS = (() => {
  let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
  for (const zn of Object.values(ZONES)) for (const r of zn.rects) { x1 = Math.min(x1, r[0]); z1 = Math.min(z1, r[1]); x2 = Math.max(x2, r[2]); z2 = Math.max(z2, r[3]); }
  return { x1: x1 - 2, z1: z1 - 2, x2: x2 + 2, z2: z2 + 2 };
})();
let replayAnim = 0;
function startReplay() {
  const frames = S.replay.slice();
  if (frames.length < 2) return;
  const wrap = $('#replay');
  const cv = $('#replayCanvas');
  wrap.hidden = false;
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.min(innerWidth * 0.9, 900), H = Math.min(innerHeight * 0.8, 820);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  // map is tall (z): rotate so +z is down, fit by height
  const B = MAP_BOUNDS;
  const sc = Math.min((W - 20) / (B.x2 - B.x1), (H - 40) / (B.z2 - B.z1));
  const ox = (W - (B.x2 - B.x1) * sc) / 2, oz = 30;
  const X = (x) => ox + (x - B.x1) * sc, Z = (z) => oz + (z - B.z1) * sc;
  const t0 = performance.now();
  const dur = (frames[frames.length - 1].t - frames[0].t) * 1000;
  cancelAnimationFrame(replayAnim);
  const draw = () => {
    const el = performance.now() - t0;
    const ft = frames[0].t + Math.min(el, dur) / 1000;
    let i = frames.findIndex((f) => f.t >= ft); if (i < 0) i = frames.length - 1;
    const f = frames[i];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0e0c'; ctx.fillRect(0, 0, W, H);
    for (const [id, zn] of Object.entries(ZONES)) {
      const open = f.u.includes(id);
      for (const r of zn.rects) {
        ctx.fillStyle = open ? (zn.dark ? '#1b2026' : '#232a22') : '#131613';
        ctx.fillRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * sc, (r[3] - r[1]) * sc);
        ctx.strokeStyle = '#3a4434'; ctx.lineWidth = 1; ctx.strokeRect(X(r[0]), Z(r[1]), (r[2] - r[0]) * sc, (r[3] - r[1]) * sc);
      }
    }
    for (const d of DOORS) { ctx.fillStyle = doorsOpen.has(d.id) ? '#6a5a2a' : '#c9a040'; ctx.fillRect(X(d.x1), Z(d.z1), Math.max(2, (d.x2 - d.x1) * sc), Math.max(2, (d.z2 - d.z1) * sc)); }
    for (const [x, z, k, r] of f.tr) { ctx.strokeStyle = TRAPS[TRAP_IDS[k]]?.color || '#f80'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(x), Z(z), r * sc, 0, Math.PI * 2); ctx.stroke(); }
    for (const [x, z, k, own] of f.z) {
      const u = UNITS[UNIT_IDS[k]];
      const rr = (u && (u.boss ? 7 : u.pop >= 3 ? 5 : 3.2)) || 3.2;
      ctx.fillStyle = u ? u.color : '#9f9';
      ctx.beginPath(); ctx.arc(X(x), Z(z), rr, 0, Math.PI * 2); ctx.fill();
      if (own) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    const surv = (s, col, label) => {
      if (!s) return;
      const [x, z, yaw, down] = s;
      ctx.save(); ctx.translate(X(x), Z(z)); ctx.rotate(-yaw);
      ctx.fillStyle = down ? '#ff4a3a' : col;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText(label, X(x) + 9, Z(z) - 6);
    };
    surv(f.p, '#7cf', 'S1'); surv(f.g, '#7dff8a', 'S2');
    ctx.fillStyle = '#e8dcc0'; ctx.font = 'bold 15px system-ui';
    ctx.fillText(`KILL CAM — last ${Math.round(dur / 1000)}s   ${(-((frames[frames.length - 1].t - ft))).toFixed(1)}s`, 12, 20);
    if (el < dur + 1500) replayAnim = requestAnimationFrame(draw);
  };
  draw();
}
$('#replayClose')?.addEventListener('click', () => { cancelAnimationFrame(replayAnim); $('#replay').hidden = true; });
$('#replayAgain')?.addEventListener('click', () => startReplay());

// ============================================================================
// Main loop
// ============================================================================
const clock = new THREE.Clock();
function update(dt) {
  S.gameTime += dt;
  if (GUEST) return updateGuest(dt);
  NAV.timer -= dt;
  if (NAV.timer <= 0) { NAV.timer = 0.18; computeFlow(); }
  updateTrain(dt);
  updatePlayer(dt);
  updateDistricts(dt);
  updateWeapon(dt);
  updateRepair(dt);
  updateRevive(dt);
  updateVortexes(dt);
  updateZombies(dt);
  updateProjectiles(dt);
  updatePuddles(dt);
  updateTraps(dt);
  updateSTraps(dt);
  updateGrenades(dt);
  updateGadgets(dt);
  updateDrops(dt);
  updateParts(dt);
  updateCracked(dt);
  updatePlanks(dt);
  updateDoors(dt);
  updateBox(dt);
  updateForge(dt);
  updateExtraction(dt);
  updateAtmosphere(dt);
  updateBuffs(dt);
  updateMateAvatar(dt);
  updateDirector(dt);
  if (S.mode === 'versus') updateVisibility(dt);
  updateRecording(dt);
  checkTeamWipe();
  updateCamera(dt);
  updateViewmodel(dt);
  updateHud(dt);
  S.netT -= dt;
  if (S.netT <= 0) { S.netT = 1 / CONFIG.netHz; sendState(); }
}
function updateGuest(dt) {
  updateTrain(dt);
  updatePlayer(dt);
  updateVortexes(dt);
  updateWeapon(dt);
  updateRepair(dt);
  updateRevive(dt);
  updateGuestZombies(dt);
  updateProjectiles(dt);
  updatePuddles(dt);
  updateTraps(dt);
  updateSTraps(dt);
  updateGrenades(dt);
  updateGadgets(dt);
  updateDrops(dt);
  updateParts(dt);
  updateCracked(dt);
  updatePlanks(dt);
  updateDoors(dt);
  updateBox(dt);
  updateForge(dt);
  updateExtraction(dt);
  updateAtmosphere(dt);
  updateMateAvatar(dt);
  updateCamera(dt);
  updateViewmodel(dt);
  updateHud(dt);
  S.netT -= dt;
  if (S.netT <= 0) { S.netT = 1 / CONFIG.netHz; sendGuestPos(); }
}
function lobbyCamera(t) {
  const a = t * 0.05;
  camera.position.set(Math.cos(a) * 42 + 6, 26, Math.sin(a) * 42 - 8);
  camera.lookAt(6, 0, -8);
  camera.fov = 55; camera.updateProjectionMatrix();
}
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  S.time += dt;
  if (!worldReady) return;
  pollGamepad(dt); // also drives the lobby and game-over screens
  // the guest keeps simulating while its own menu is open: the host owns the clock
  if (S.running && !S.over && (GUEST || !S.paused)) update(dt);
  else if (!S.running) lobbyCamera(S.time);
  if (!GUEST && S.running && !S.over && S.paused) { S.netT -= dt; if (S.netT <= 0) { S.netT = 0.25; sendState(); } }
  world.eye.copy(camera.position);
  if (!S.paused || GUEST) { world.update(dt, S.time); updateFx(dt); }
  if (S.over) { updateExtraction(dt); updateFx(dt); }
  composer.render(dt);
}

connect();
requestAnimationFrame(() => setTimeout(() => { initWorld(); loop(); }, 30));