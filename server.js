// ============================================================================
// Outbreak: Overlord — relay + Commander economy authority.
//   * Serves /public
//   * Rooms with 4-letter codes, QR join URLs on the LAN IP
//   * Host (Survivor 1, 3D, authoritative sim) streams state @20Hz
//       -> relayed to the Commander (with fog-of-war masking applied here)
//       -> relayed raw to the co-op Guest (Survivor 2)
//   * Commander commands are validated here (energy, cooldowns, pop cap,
//     lane/zone legality, trap distance) before being forwarded to the Host
// ============================================================================
import express from 'express';
import { createServer } from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { handleRaceUpgrade } from './race-relay.js';
import {
  UNITS, TRAPS, UPGRADES, ABILITIES, COMMANDER, LANES, DOORS, CONFIG, isPlaceable, inBounds, UPGRADE_IDS, SPAWNABLE_UNITS, MODES,
} from './public/mapData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

const app = express();
// Old Outbreak links (/?join=CODE, /?coop=CODE) now land on the hub; send them to the game page.
app.get('/', (req, res, next) => {
  const q = new URLSearchParams(req.query).toString();
  if (req.query.join || req.query.coop) return res.redirect(`/zombies.html?${q}`);
  next();
});
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get(['/relay', '/race/relay'], (_req, res) => res.send('relay')); // /race/relay is how the race game finds out that it can play through this server
// Where this computer is on the home network, for invite links. Only told to the computer itself.
app.get('/api/where', (req, res) => res.json({ lan: /^(localhost|127\.|\[?::1)/.test(req.hostname) ? lanIPs()[0] || '' : '' }));
// // the old Raceway health check, still used by Render
app.get('/api/health', (_req, res) => res.json({ ok: true, rooms: rooms.size }));

const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });
// One HTTP server, two WebSocket services: Raceway's relay at /race/relay, Outbreak at /.
server.on('upgrade', (req, sock, head) => {
  if (handleRaceUpgrade(req, sock, head)) return;
  wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
});

// --- helpers -------------------------------------------------------------------
function lanIPs() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      out.push({ name, address: a.address });
    }
  }
  const score = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3);
  out.sort((a, b) => score(a.address) - score(b.address));
  return out.map((o) => o.address);
}

const rooms = new Map();
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
}
function send(ws, obj) {
  if (ws && ws.readyState === 1) ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
}
const now = () => Date.now();
const open = (ws) => ws && ws.readyState === 1;

function freshEconomy(room) {
  room.energy = COMMANDER.startEnergy;
  room.upgrades = Object.fromEntries(UPGRADE_IDS.map((k) => [k, 0]));
  room.laneCd = {};
  room.unitCd = {};
  room.trapCd = {};
  room.abilCd = {};
  room.pendingPop = 0;
  room.pendingTraps = 0;
  room.over = false;
  room.paused = false;
  room.round = 1;
  room.possess = null;
  room.snap = {
    surv: [[CONFIG.playerStart.x, CONFIG.playerStart.z]], unlocked: ['courtyard'], cmdPop: 0, trapCount: 0,
    barrels: [], cmdZ: [], doorsOpen: [], relocked: [], boss: 0,
  };
  room.nextTrapId = 1;
  room.cstats = { spent: 0, earned: 0, units: {}, traps: {}, abilities: {}, upgrades: 0, timeline: [] };
}

function makeRoom(hostWs) {
  const room = { code: newCode(), host: hostWs, cmd: null, guest: null, mode: 'versus', coop: false, started: false };
  freshEconomy(room);
  rooms.set(room.code, room);
  return room;
}

function econPacket(room) {
  const t = now();
  const left = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.max(0, (v - t) / 1000)]).filter(([, v]) => v > 0));
  return {
    t: 'econ',
    e: Math.floor(room.energy),
    inc: COMMANDER.passive(room.round),
    laneCd: left(room.laneCd),
    unitCd: left(room.unitCd),
    trapCd: left(room.trapCd),
    abilCd: left(room.abilCd),
    up: room.upgrades,
    cap: COMMANDER.popCap(room.round),
    pop: room.snap.cmdPop + room.pendingPop,
    traps: room.snap.trapCount + room.pendingTraps,
    maxTraps: COMMANDER.maxTraps,
    round: room.round,
    paused: room.paused,
    possess: room.possess && room.possess.until > t ? { id: room.possess.id, left: (room.possess.until - t) / 1000 } : null,
    boss: room.snap.boss,
  };
}
const sendEcon = (room) => send(room.cmd, econPacket(room));

function addEnergy(room, v) {
  if (!Number.isFinite(v) || v <= 0) return;
  const before = room.energy;
  room.energy = Math.min(COMMANDER.maxEnergy, room.energy + v);
  room.cstats.earned += room.energy - before;
}
function spendEnergy(room, v) {
  room.energy -= v;
  room.cstats.spent += v;
}
const bump = (obj, k) => { obj[k] = (obj[k] || 0) + 1; };

// --- Commander validation -------------------------------------------------------------
function commanderAction(room, ws, m) {
  const reject = (msg) => send(ws, { t: 'reject', msg });
  if (!room.started || room.over) return reject('Match is not running');
  if (room.mode !== 'versus') return reject(`Host is playing ${MODES[room.mode]?.name || room.mode}`);
  if (room.paused) return reject('Survivor has paused the game');
  const s = room.snap;
  const t = now();

  switch (m.a) {
    case 'spawn': {
      const u = UNITS[m.unit];
      const lane = LANES.find((l) => l.id === m.lane);
      if (!u || !SPAWNABLE_UNITS.includes(m.unit) || !lane) return reject('Unknown unit or lane');
      if (!s.unlocked.includes(lane.zone)) return reject(`${lane.name} is in a locked zone`);
      if ((room.laneCd[lane.id] || 0) > t) return reject(`${lane.name} is cooling down`);
      if ((room.unitCd[m.unit] || 0) > t) return reject(`${u.name} is on cooldown`);
      const cap = COMMANDER.popCap(room.round);
      if (s.cmdPop + room.pendingPop + u.pop > cap) return reject(`Population cap reached (${cap})`);
      if (room.energy < u.cost) return reject('Not enough Dark Aether energy');
      spendEnergy(room, u.cost);
      room.laneCd[lane.id] = t + COMMANDER.laneCd * 1000;
      if (u.cd) room.unitCd[m.unit] = t + u.cd * 1000;
      room.pendingPop += u.pop;
      bump(room.cstats.units, m.unit);
      send(room.host, { t: 'cmd', a: 'spawn', unit: m.unit, lane: lane.id });
      send(ws, { t: 'ok', a: 'spawn', unit: m.unit, lane: lane.id });
      break;
    }
    case 'trap': {
      const tr = TRAPS[m.kind];
      const x = Number(m.x), z = Number(m.z);
      if (!tr) return reject('Unknown trap');
      if (!isPlaceable(x, z, s.unlocked)) return reject('Traps must go inside an unlocked, open area');
      if (s.surv.some((p) => Math.hypot(x - p[0], z - p[1]) < CONFIG.trapMinDist)) return reject(`Too close to a survivor (min ${CONFIG.trapMinDist}m)`);
      if (s.trapCount + room.pendingTraps >= COMMANDER.maxTraps) return reject(`Trap limit reached (${COMMANDER.maxTraps})`);
      if ((room.trapCd[m.kind] || 0) > t) return reject(`${tr.name} is on cooldown`);
      if (room.energy < tr.cost) return reject('Not enough Dark Aether energy');
      spendEnergy(room, tr.cost);
      const cdMul = 1 - 0.2 * room.upgrades.trapCd;
      room.trapCd[m.kind] = t + tr.cd * cdMul * 1000;
      room.pendingTraps += 1;
      bump(room.cstats.traps, m.kind);
      send(room.host, { t: 'cmd', a: 'trap', kind: m.kind, x, z, id: room.nextTrapId++ });
      send(ws, { t: 'ok', a: 'trap', kind: m.kind, x, z });
      break;
    }
    case 'detonate': {
      const id = Number(m.id);
      if (!s.barrels.includes(id)) return reject('That rig is not armed');
      send(room.host, { t: 'cmd', a: 'detonate', id });
      send(ws, { t: 'ok', a: 'detonate', id });
      break;
    }
    case 'upgrade': {
      const up = UPGRADES[m.key];
      if (!up) return reject('Unknown upgrade');
      const tier = room.upgrades[m.key];
      if (tier >= up.costs.length) return reject('Already at max tier');
      const cost = up.costs[tier];
      if (room.energy < cost) return reject('Not enough Dark Aether energy');
      spendEnergy(room, cost);
      room.upgrades[m.key] = tier + 1;
      room.cstats.upgrades++;
      send(room.host, { t: 'upgrades', up: room.upgrades });
      send(ws, { t: 'ok', a: 'upgrade', key: m.key, tier: tier + 1 });
      break;
    }
    case 'surge': return commanderAction(room, ws, { ...m, a: 'ability', id: 'surge' });
    case 'ability': {
      const ab = ABILITIES[m.id];
      if (!ab) return reject('Unknown ability');
      if ((room.abilCd[m.id] || 0) > t) return reject(`${ab.name} is recharging`);
      if (room.energy < ab.cost) return reject('Not enough Dark Aether energy');
      const out = { t: 'cmd', a: 'ability', id: m.id, dur: ab.dur };
      if (ab.target === 'point') {
        const x = Number(m.x), z = Number(m.z);
        if (!inBounds(x, z)) return reject('Pick a spot on the map');
        out.x = x; out.z = z;
        if (m.id === 'steer' && !s.boss) return reject('You have no Overlord right now');
      } else if (ab.target === 'door') {
        const d = DOORS.find((dd) => dd.id === m.door);
        if (!d) return reject('Tap an opened door');
        if (!s.doorsOpen.includes(d.id)) return reject(`${d.name} is still closed`);
        if (s.relocked.includes(d.id)) return reject(`${d.name} is already locked`);
        out.door = d.id;
      } else if (ab.target === 'zombie') {
        const id = Number(m.zid);
        if (!s.cmdZ.includes(id)) return reject('Tap one of YOUR zombies (white ring)');
        out.zid = id;
        room.possess = { id, until: t + ab.dur * 1000 };
      }
      spendEnergy(room, ab.cost);
      room.abilCd[m.id] = t + ab.cd * 1000;
      if (m.id !== 'steer') bump(room.cstats.abilities, m.id);
      send(room.host, out);
      send(ws, { t: 'ok', a: 'ability', id: m.id, x: out.x, z: out.z, door: out.door, zid: out.zid });
      break;
    }
    case 'pmove': {
      // possession joystick input — free, but only for the possessed zombie
      const p = room.possess;
      if (!p || p.until < t || p.id !== Number(m.id)) return;
      const x = Math.max(-1, Math.min(1, Number(m.x) || 0)), z = Math.max(-1, Math.min(1, Number(m.z) || 0));
      send(room.host, { t: 'cmd', a: 'pmove', id: p.id, x, z, atk: !!m.atk });
      return; // no econ refresh for joystick spam
    }
    default:
      return reject('Unknown command');
  }
  sendEcon(room);
}

// --- Fog of war: the Commander only sees survivors its zombies/traps can see ----------------
function maskForCommander(m) {
  if (!Array.isArray(m.vis) || !Array.isArray(m.lk)) return m;
  const out = { ...m };
  if (!m.vis[0] && Array.isArray(m.p) && m.lk[0]) { out.p = m.p.slice(); out.p[0] = m.lk[0][0]; out.p[1] = m.lk[0][1]; out.p[2] = m.lk[0][2]; out.p[7] = m.lk[0][3] ?? m.p[7]; }
  if (!m.vis[1] && Array.isArray(m.g) && m.g.length && m.lk[1]) { out.g = m.g.slice(); out.g[0] = m.lk[1][0]; out.g[1] = m.lk[1][1]; out.g[2] = m.lk[1][2]; }
  delete out.lk;
  return out;
}

// --- Host messages ------------------------------------------------------------------------
function hostMessage(room, ws, m, raw) {
  switch (m.t) {
    case 'start':
      room.mode = MODES[m.mode] ? m.mode : 'versus';
      room.coop = !!m.coop;
      room.started = true;
      freshEconomy(room);
      send(room.cmd, { t: 'start', mode: room.mode, coop: room.coop, round: 1 });
      send(room.guest, { t: 'start', mode: room.mode, coop: room.coop, seed: m.seed, parts: m.parts });
      send(room.host, { t: 'upgrades', up: room.upgrades });
      sendEcon(room);
      break;
    case 'state': {
      const s = room.snap;
      const surv = [];
      if (Array.isArray(m.p)) surv.push([m.p[0], m.p[1]]);
      if (Array.isArray(m.g) && m.g.length) surv.push([m.g[0], m.g[1]]);
      s.surv = surv;
      if (Array.isArray(m.u)) s.unlocked = m.u.filter((z) => typeof z === 'string');
      s.cmdPop = Number(m.cp) || 0;
      s.trapCount = Array.isArray(m.tr) ? m.tr.length : 0;
      s.barrels = Array.isArray(m.tr) ? m.tr.filter((tt) => tt[1] === 3 && tt[4] === 1).map((tt) => tt[0]) : [];
      s.cmdZ = Array.isArray(m.z) ? m.z.filter((z) => z[5] === 1).map((z) => z[0]) : [];
      s.doorsOpen = Array.isArray(m.d) ? m.d : [];
      s.relocked = Array.isArray(m.rl) ? m.rl : [];
      s.boss = Number(m.bo) || 0;
      if (Number.isFinite(m.r) && m.r !== room.round) room.round = m.r;
      room.pendingPop = 0;
      room.pendingTraps = 0;
      if (room.cmd) send(room.cmd, room.mode === 'versus' ? maskForCommander(m) : m);
      if (room.guest) send(room.guest, raw);
      break;
    }
    case 'toG': // host -> guest private message
      send(room.guest, m.m);
      break;
    case 'ev': {
      if (room.over) break;
      if (room.mode === 'versus') {
        const v = Math.min(Number(m.v) || 0, 500);
        if (m.k === 'dmg') addEnergy(room, v * COMMANDER.energyPerDmg);
        else if (m.k === 'plank') addEnergy(room, COMMANDER.energyPerPlank);
        else if (m.k === 'trap') addEnergy(room, COMMANDER.energyPerTrap);
        else if (m.k === 'kill' && UNITS[m.unit]) addEnergy(room, UNITS[m.unit].cost * COMMANDER.killRefund);
        else if (m.k === 'extract') addEnergy(room, COMMANDER.extractionBonus);
        else if (m.k === 'refund') addEnergy(room, Math.min(Number(m.v) || 0, 2000));
        else if (m.k === 'possessEnd') room.possess = null;
      }
      send(room.cmd, { t: 'ev', k: m.k, v: m.v, unit: m.unit, msg: m.msg, x: m.x, z: m.z });
      break;
    }
    case 'pause':
      room.paused = !!m.v;
      send(room.cmd, { t: 'pause', v: room.paused });
      send(room.guest, { t: 'pause', v: room.paused });
      break;
    case 'gameover':
      room.over = true;
      room.started = false;
      {
        const msg = { t: 'gameover', winner: m.winner, stats: m.stats, reason: m.reason, timeline: m.timeline, cstats: room.cstats, mode: room.mode };
        send(room.cmd, msg);
        send(room.guest, msg);
        send(room.host, { t: 'cstats', cstats: room.cstats });
      }
      break;
    case 'lobby':
      room.started = false;
      room.over = false;
      send(room.cmd, { t: 'lobby' });
      send(room.guest, { t: 'lobby' });
      break;
    default:
      break;
  }
}

// --- Connections --------------------------------------------------------------------------
wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', async (buf) => {
    const raw = buf.toString();
    if (raw.length > 64 * 1024) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;

    if (m.t === 'create') {
      if (ws.room) return;
      const room = makeRoom(ws);
      ws.room = room;
      ws.role = 'host';
      // Build join URLs phones can actually reach (never "localhost").
      const hostHeader = String(m.host || req.headers.host || '');
      const [hName, hPort] = hostHeader.split(':');
      const port = hPort || PORT;
      const ips = lanIPs();
      const local = !hName || hName === 'localhost' || hName.startsWith('127.') || hName === '[::1]';
      const base = local ? `http://${ips[0] || 'localhost'}:${port}` : `http://${hostHeader}`;
      const joinUrl = `${base}/?join=${room.code}`;
      const coopUrl = `${base}/?coop=${room.code}`;
      const qrOpts = { margin: 1, width: 300, color: { dark: '#0a0d0b', light: '#e9eedf' } };
      let qr = '', coopQr = '';
      try {
        qr = await QRCode.toDataURL(joinUrl, qrOpts);
        coopQr = await QRCode.toDataURL(coopUrl, qrOpts);
      } catch (e) { console.error('QR error', e); }
      const alts = local ? ips.slice(1).map((ip) => `http://${ip}:${port}/?join=${room.code}`) : [];
      send(ws, { t: 'created', code: room.code, joinUrl, qr, alts, coopUrl, coopQr });
      console.log(`[room ${room.code}] created → ${joinUrl}`);
      return;
    }

    if (m.t === 'join') {
      const code = String(m.code || '').toUpperCase().trim();
      const role = m.role === 'guest' ? 'guest' : 'cmd';
      const room = rooms.get(code);
      if (!room) return send(ws, { t: 'error', msg: `Room "${code}" not found. Check the code on the host screen.` });
      const slot = role === 'guest' ? 'guest' : 'cmd';
      if (room[slot] && room[slot] !== ws && open(room[slot])) {
        return send(ws, { t: 'error', msg: role === 'guest' ? 'A second Survivor is already connected.' : 'A Commander is already connected to this room.' });
      }
      room[slot] = ws;
      ws.room = room;
      ws.role = role;
      send(ws, { t: 'joined', code, role, mode: room.mode, started: room.started, round: room.round, coop: room.coop });
      send(room.host, { t: role === 'guest' ? 'guestJoined' : 'cmdJoined' });
      if (role === 'cmd') sendEcon(room);
      console.log(`[room ${code}] ${role === 'guest' ? 'co-op survivor' : 'commander'} joined`);
      return;
    }

    const room = ws.room;
    if (!room) return;
    if (ws.role === 'host') hostMessage(room, ws, m, raw);
    else if (ws.role === 'cmd' && m.t === 'cmd') commanderAction(room, ws, m);
    else if (ws.role === 'guest' && m.t === 'g') send(room.host, raw); // guest -> host (host validates)
  });

  ws.on('close', () => {
    const room = ws.room;
    if (!room) return;
    if (ws.role === 'host') {
      send(room.cmd, { t: 'hostLeft' });
      send(room.guest, { t: 'hostLeft' });
      rooms.delete(room.code);
      console.log(`[room ${room.code}] closed`);
    } else if (ws.role === 'cmd' && room.cmd === ws) {
      room.cmd = null;
      send(room.host, { t: 'cmdLeft' });
      console.log(`[room ${room.code}] commander left`);
    } else if (ws.role === 'guest' && room.guest === ws) {
      room.guest = null;
      send(room.host, { t: 'guestLeft' });
      console.log(`[room ${room.code}] co-op survivor left`);
    }
  });
});

// Passive income + econ broadcast + commander energy timeline
let tickN = 0;
setInterval(() => {
  tickN++;
  for (const room of rooms.values()) {
    const live = room.started && !room.over && !room.paused && room.mode === 'versus';
    if (live) {
      addEnergy(room, COMMANDER.passive(room.round) * 0.1);
      if (tickN % 50 === 0) room.cstats.timeline.push([Math.round(room.cstats.spent), Math.round(room.energy)]);
    }
    if (tickN % 2 === 0 && room.cmd) sendEcon(room);
  }
}, 100);

// Heartbeat to drop dead sockets
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch { /* ignore */ }
  }
}, 15000);

server.listen(PORT, '0.0.0.0', () => {
  const ips = lanIPs();
  console.log('\n  OUTBREAK: OVERLORD server running');
  console.log(`  Host screen (this PC):  http://localhost:${PORT}`);
  for (const ip of ips) console.log(`  On your LAN:            http://${ip}:${PORT}`);
  console.log('  Phones on the same Wi-Fi join by scanning the QR code in the host lobby.\n');
});
