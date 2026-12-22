// ============================================================================
// Epoch Siege: sim.js. The whole war with no graphics in it, so it can be
// tested by itself. The view reads `sim` and drains `sim.ev` for effects.
// ============================================================================
import { UNITS, BLDS, BLD_IDS, unitStats, bldStats, ageCost, mineTime, SACK, UPGRADE_COST, MAX_AGE, WEAPON_OF, SHOT, WEATHERS, ABILITIES, levelOf, stars, THEMES, LEVELS } from './data.js';

export const HALF = 110;            // playable half size in metres
const CS = 2, N = (HALF * 2) / CS;  // path grid
export const WATER = -1.15;
const POP_MAX = 60;

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hyp = Math.hypot;

/** Seeded terrain: rolling ground, a river between the two capitals, stone bridges, mountains at the rim. */
export function makeMap(seed, theme) {
  const R = rng(seed), P = Array.from({ length: 256 }, () => R());
  const lat = (x, z) => P[(Math.imul(x, 73) + Math.imul(z, 151)) & 255];
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = smooth(0, 1, x - i), v = smooth(0, 1, z - j); const a = lat(i, j), b = lat(i + 1, j), c = lat(i, j + 1), d = lat(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const ang = Math.floor(R() * 4) * Math.PI / 2 + (R() - 0.5) * 0.9, ax = Math.cos(ang), az = Math.sin(ang);
  const uv = (x, z) => [x * ax + z * az, -x * az + z * ax], xz = (u, v) => ({ x: u * ax - v * az, z: u * az + v * ax });
  const ph = R() * 6.28, bend = 7 + R() * 6, riv = (v) => Math.sin(v * 0.045 + ph) * bend;
  const bridges = [-56 + R() * 10, -4 + R() * 8, 46 + R() * 10].map((v) => ({ v, u: riv(v), ...xz(riv(v), v), half: 9.5, wide: 3.6, ang }));
  const flats = [];
  const bases = [xz(-78, (R() - 0.5) * 36), xz(78, (R() - 0.5) * 36)];
  const nodes = [], node = (kind, u, v, amt) => { const p = xz(u, v); if (Math.abs(p.x) < HALF - 9 && Math.abs(p.z) < HALF - 9) nodes.push({ kind, x: p.x, z: p.z, amt }); };
  for (const [i, s] of [[0, -1], [1, 1]]) {
    const [u, v] = uv(bases[i].x, bases[i].z), sv = v > 0 ? -1 : 1;
    node('gold', u - s * 6, v + sv * 21, 4000); node('gold', u - s * 21, v - sv * 9, 3500); node('tech', u - s * 20, v + sv * 14, 3000);
    node('gold', s * 40, sv * 52, 3500); node('gold', s * 62, sv * 62, 3500); node('gold', s * 30, -sv * 74, 4000); node('tech', s * 34, -sv * 48, 2500);
  }
  node('gold', -21 , -22 , 3000); node('gold', 21 , 24 , 3000);
  const shrines = [xz(riv(-30) - 19, -34), xz(riv(30) + 19, 34)];
  for (const b of bases) flats.push([b.x, b.z, 26]); for (const n of nodes) flats.push([n.x, n.z, 9]); for (const s of shrines) flats.push([s.x, s.z, 7]);
  const raw = (x, z) => {
    let h = (noise(x * 0.035 + 9, z * 0.035 + 4) - 0.4) * 5 + (noise(x * 0.11, z * 0.11) - 0.5) * 0.9;
    return Math.max(h, 0.05 + (noise(x * 0.2, z * 0.2)) * 0.25);
  };
  for (const f of flats) f[3] = clamp(raw(f[0], f[1]), 0.3, 1.6);
  const height = (x, z) => {
    let h = raw(x, z);
    for (const f of flats) { const d = hyp(x - f[0], z - f[1]); if (d < f[2] + 10) h += (f[3] - h) * (1 - smooth(f[2], f[2] + 10, d)); }
    const [u, v] = uv(x, z), d = Math.abs(u - riv(v));
    if (d < 13) h = h * smooth(5, 13, d) - 3.4 * (1 - smooth(3.4, 9, d));
    const e = Math.max(Math.abs(x), Math.abs(z)); if (e > 98) h += smooth(98, 128, e) * (11 + noise(x * 0.06, z * 0.06) * 24 + noise(x * 0.2, z * 0.2) * 5);
    return h;
  };
  const onBridge = (x, z) => { const [u, v] = uv(x, z); return bridges.find((b) => Math.abs(v - b.v) < b.wide && Math.abs(u - b.u) < b.half) || null; };
  const ground = (x, z) => { const b = onBridge(x, z); if (!b) return height(x, z); const d = Math.abs(uv(x, z)[0] - b.u) / b.half; return Math.max(height(x, z), 0.5 + 0.9 * (1 - d * d)); };
  const wet = (x, z) => height(x, z) < WATER + 0.25 && !onBridge(x, z);
  return { seed, theme, ang, R, uv, xz, riv, bridges, bases, nodes, shrines, height, ground, wet, noise, onBridge };
}

export const TOWER_ROOM = 4, TOWER_REACH = 8;
export class Sim {
  constructor({ seed = 1, theme = 'plains', aggr = 1, age = 1, mode = 'citadel', demo = false, level = aggr < 0.5 ? 'easy' : 'hard', levels = null } = {}) {
    this.lv = (levels || [demo ? 'hard' : '', demo ? 'hard' : level]).map((k) => LEVELS[k] || null); // null: a person
    this.map = makeMap(seed, theme); this.R = rng(seed ^ 0x5bd1e995); this.theme = THEMES[theme];
    this.aggr = aggr; this.demo = demo; this.t = 0; this.id = 1; this.ev = []; this.over = 0;
    this.units = []; this.blds = []; this.shots = []; this.nodes = []; this.chests = []; this.zones = []; this.byId = new Map();
    this.teams = [0, 1].map(() => ({ gold: 400, tech: 0, age, aging: 0, kills: 0, lost: 0, mined: 0, pop: 0, cap: 0, queued: 0 }));
    this.ai = [0, 1].map((i) => ({ t: 1 + this.R(), wave: this.lv[i]?.first ?? 90, size: this.lv[i]?.size ?? 4, aged: 0 })); this.teams.forEach((T, i) => { T.gold += this.lv[i]?.start || 0; });
    this.weather = 'clear'; this.weatherT = 120; this.metT = 0;
    this.blocked = new Uint8Array(N * N); this.rev = 0; this.fields = new Map();
    this.shrines = this.map.shrines.map((s) => ({ ...s, own: -1, cap: 0 }));
    for (const n of this.map.nodes) this.nodes.push(this.reg({ type: 'node', ...n, max: n.amt, r: 3, mine: null }));
    for (let i = 0; i < 10; i++) { const p = this.freeSpot(this.map.xz((this.R() - 0.5) * 90, (this.R() - 0.5) * 170)); if (p) this.chests.push(this.reg({ type: 'chest', ...p, r: 0.8, gold: 60 + Math.floor(this.R() * 4) * 30, tech: this.R() < 0.35 ? 25 : 0 })); }
    this.map.bases.forEach((b, i) => {
      this.addBld('citadel', i, b.x, b.z, age, true);
      const o = this.map.bases[1 - i], d = hyp(o.x - b.x, o.z - b.z), fx = (o.x - b.x) / d, fz = (o.z - b.z) / d;
      for (let k = 0; k < 4; k++) { const p = { x: b.x + fx * 11 - fz * (k - 1.5) * 2.4, z: b.z + fz * 11 + fx * (k - 1.5) * 2.4 }; this.addUnit('builder', i, p.x, p.z, age); }
      if (mode === 'strike') { this.teams[i].gold = 250 + (this.lv[i]?.start || 0); ['melee', 'melee', 'melee', 'archer', 'archer', 'rapid', 'rider', 'mage'].forEach((u, k) => this.addUnit(u, i, b.x + fx * 15 - fz * (k - 3.5) * 2.4, b.z + fz * 15 + fx * (k - 3.5) * 2.4, age)); }
    });
    this.regrid();
  }
  reg(e) { e.id = this.id++; this.byId.set(e.id, e); return e; }
  emit(k, o) { this.ev.push({ k, ...o }); if (this.ev.length > 400) this.ev.shift(); }
  freeSpot(p) { for (let i = 0; i < 14; i++) { const q = { x: clamp(p.x + (this.R() - 0.5) * i * 3, -94, 94), z: clamp(p.z + (this.R() - 0.5) * i * 3, -94, 94) }; if (!this.map.wet(q.x, q.z) && !this.map.onBridge(q.x, q.z)) return q; } return null; }

  // ---- things ---------------------------------------------------------------
  addUnit(kind, team, x, z, age) {
    const st = unitStats(kind, age);
    const u = this.reg({ type: 'unit', kind, team, x, z, age, st, r: st.r, hp: st.hp, max: st.hp, yaw: 0, vx: 0, vz: 0, y: 0, cd: 0, abCd: 0, order: { k: 'idle' }, xp: 0, lv: 1, sack: 0, sackKind: 'gold', weapon: WEAPON_OF[kind][age - 1], scan: this.R() * 0.5, anim: 0, buff: 0, stun: 0, hidden: false, ctl: null, tower: null });
    u.y = this.map.ground(x, z) + (st.fly || 0); this.units.push(u); return u;
  }
  addBld(kind, team, x, z, age, done = false, node = null) {
    const st = bldStats(kind, age);
    const b = this.reg({ type: 'bld', kind, team, x, z, age, st, r: st.r, max: st.hp, hp: done ? st.hp : st.hp * 0.1, done, prog: done ? 1 : 0, queue: [], cd: 0, node, rally: null, y: this.map.ground(x, z), upg: 0 });
    if (node) node.mine = b; this.blds.push(b); this.regrid(); return b;
  }
  regrid() {
    const m = this.map; if (!this.base) { this.base = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * CS - HALF, z = (j + 0.5) * CS - HALF; this.base[j * N + i] = m.wet(x, z) || Math.max(Math.abs(x), Math.abs(z)) > 101 ? 1 : 0; } }
    this.blocked.set(this.base);
    for (const b of this.blds) { const r = b.r - 0.3; for (let j = Math.floor((b.z - r + HALF) / CS); j <= (b.z + r + HALF) / CS; j++) for (let i = Math.floor((b.x - r + HALF) / CS); i <= (b.x + r + HALF) / CS; i++) if (i >= 0 && j >= 0 && i < N && j < N && hyp((i + 0.5) * CS - HALF - b.x, (j + 0.5) * CS - HALF - b.z) < r) this.blocked[j * N + i] = 1; }
    this.rev++; this.fields.clear();
  }
  cell(x, z) { return clamp(Math.floor((z + HALF) / CS), 0, N - 1) * N + clamp(Math.floor((x + HALF) / CS), 0, N - 1); }
  /** Distance field to a spot (or to the edge of a building). Shared by everyone walking there. */
  field(x, z, r = 0) {
    const key = this.cell(x, z) * 16 + Math.min(15, Math.ceil(r)); let f = this.fields.get(key); if (f) return f;
    if (this.fields.size > 60) this.fields.delete(this.fields.keys().next().value);
    f = new Int32Array(N * N).fill(1e9); const q = [[], [], [], [], [], [], [], []]; let left = 0;
    const push = (c, d) => { f[c] = d; q[d & 7].push(c); left++; };
    if (r > 1.5) { for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const px = x + i * CS, pz = z + j * CS; if (hyp(i * CS, j * CS) < r + 1 && Math.abs(px) < HALF && Math.abs(pz) < HALF) { const c = this.cell(px, pz); if (f[c]) push(c, 0); } } }
    else push(this.cell(x, z), 0);
    for (let d = 0; left > 0; d++) { const b = q[d & 7]; q[d & 7] = []; for (const c of b) { left--; if (f[c] !== d) continue; const ci = c % N, cj = (c / N) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue; const n = j * N + i; if (this.blocked[n]) continue; if (di && dj && (this.blocked[cj * N + i] || this.blocked[j * N + ci])) continue; const nd = d + (di && dj ? 7 : 5); if (nd < f[n]) push(n, nd); } } }
    this.fields.set(key, f); return f;
  }
  /** The nearest place to (x, z) where someone can actually stand. */
  openSpot(x, z, u) { if (u?.st.fly || !this.blocked[this.cell(x, z)]) return { x, z }; for (let r = 2; r < 24; r += 2) for (let a = 0; a < 12; a++) { const t = a / 1.91 + (u ? u.id : 0), px = x + Math.cos(t) * r, pz = z + Math.sin(t) * r; if (Math.max(Math.abs(px), Math.abs(pz)) < 100 && !this.blocked[this.cell(px, pz)]) return { x: px, z: pz }; } return { x, z }; }
  clearLine(x1, z1, x2, z2) { const d = hyp(x2 - x1, z2 - z1), n = Math.ceil(d / 1); for (let i = 1; i < n; i++) if (this.blocked[this.cell(x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n)]) return false; return true; }

  // ---- questions the interface asks ------------------------------------------
  canPlace(kind, x, z, team) {
    if (Math.max(Math.abs(x), Math.abs(z)) > 96) return { ok: false, why: 'Too close to the mountains' };
    if (kind === 'mine') { const n = this.nodes.find((q) => !q.mine && q.amt > 0 && hyp(q.x - x, q.z - z) < 7); return n ? { ok: true, x: n.x, z: n.z, node: n } : { ok: false, why: 'A mine must sit on a free gold or crystal deposit' }; }
    const r = BLDS[kind].r;
    for (let a = 0; a < 12; a++) { const px = x + Math.cos(a / 1.91) * r, pz = z + Math.sin(a / 1.91) * r; if (this.map.wet(px, pz) || this.map.onBridge(px, pz)) return { ok: false, why: 'Needs dry, open ground' }; }
    if (this.blds.some((b) => hyp(b.x - x, b.z - z) < b.r + r + 2.2)) return { ok: false, why: 'Too close to another building' };
    if (this.nodes.some((n) => n.amt > 0 && hyp(n.x - x, n.z - z) < 4 + r)) return { ok: false, why: 'Leave room for the deposit' };
    return { ok: true, x, z };
  }
  place(kind, team, x, z, builders, queue = false) {
    const c = this.canPlace(kind, x, z, team); if (!c.ok) return c;
    const age = Math.max(...builders.map((b) => b.age)), st = bldStats(kind, age), T = this.teams[team];
    if (T.gold < st.cost) return { ok: false, why: `Needs ${st.cost} gold` };
    T.gold -= st.cost; const b = this.addBld(kind, team, c.x, c.z, age, false, c.node);
    for (const u of builders) this.give(u, { k: 'build', t: b }, queue); this.emit('place', { x: b.x, z: b.z, team }); return { ok: true, b };
  }
  train(b, kind) {
    const T = this.teams[b.team], st = unitStats(kind, b.kind === 'citadel' ? T.age : b.age);
    if (!b.done) return { ok: false, why: 'Still being built' };
    if (b.queue.length >= 8) return { ok: false, why: 'Queue is full' };
    if (T.gold < st.cost) return { ok: false, why: `Needs ${st.cost} gold` }; if (T.tech < st.tech) return { ok: false, why: `Needs ${st.tech} tech` };
    if (T.pop + T.queued >= T.cap) return { ok: false, why: T.cap >= POP_MAX ? 'Army is at its limit' : 'Not enough housing: build more barracks, ranges or stables' };
    T.gold -= st.cost; T.tech -= st.tech; T.queued++; b.queue.push({ kind, age: st.age, t: 0, time: st.time, cost: st.cost, tech: st.tech }); return { ok: true };
  }
  cancel(b, i = b.queue.length - 1) { const q = b.queue[i]; if (!q) return; b.queue.splice(i, 1); const T = this.teams[b.team]; T.gold += q.cost; T.tech += q.tech; T.queued--; }
  ageUp(team) {
    const T = this.teams[team], c = ageCost(T.age); if (T.age >= MAX_AGE) return { ok: false, why: 'Already in the final age' }; if (T.aging) return { ok: false, why: 'Already advancing' };
    if (T.gold < c.gold) return { ok: false, why: `Needs ${c.gold} gold` }; if (T.tech < c.tech) return { ok: false, why: `Needs ${c.tech} tech` };
    T.gold -= c.gold; T.tech -= c.tech; T.aging = c.time; T.agingMax = c.time; return { ok: true };
  }
  /** A builder learns the trade of a new age: better tools, more health, same person. */
  teach(u, age) { const k = u.hp / u.max; u.age = age; u.st = unitStats(u.kind, age); u.r = u.st.r; u.weapon = WEAPON_OF[u.kind][age - 1]; u.max = Math.round(u.st.hp * (1 + 0.006 * (u.lv - 1) + 0.08 * stars(u.lv))); u.hp = u.max * k; }
  setAge(b, age) { const k = b.hp / b.max; b.age = age; b.st = bldStats(b.kind, age); b.max = b.st.hp; b.hp = b.max * k; this.emit('upgrade', { x: b.x, z: b.z, r: b.r, team: b.team }); }

  // ---- orders ----------------------------------------------------------------
  /** Give an order. Queued orders wait until the ones before them are finished; anything else replaces the lot. */
  give(u, o, queue = false) { if (u.ctl || (u.tower && !queue && (o.k === 'hold' || (o.k === 'garrison' && o.t === u.tower)))) return; if (queue && (u.order.k !== 'idle' || u.q?.length)) { u.q ||= []; if (u.q.length < 20) u.q.push(o); return; } u.q = [];
    if ((o.k === 'amove' || o.k === 'move') && !u.st.fly && this.blocked[this.cell(o.x, o.z)]) { const g = this.openSpot(o.x, o.z, u); o.x = g.x; o.z = g.z; } // the middle of a building can't be reached: stop beside it
    if (u.hidden) u.hidden = false; u.tower = null; u.order = o; u.tgt = null; u.path = 0; }
  /** Start the next queued order that still makes sense. */
  next(u) { while (u.q?.length) { const o = u.q.shift(), t = o.t; if (t && (t.hp <= 0 || (o.k === 'build' && t.done && t.hp >= t.max && t.kind !== 'mine'))) continue; const rest = u.q; o.queued = true; this.give(u, o); u.q = rest; return true; } return false; }
  // Towers hold a few troops on top. They are out of reach up there until the tower falls.
  climbs(u) { return !u.st.fly && u.kind !== 'rider'; }
  crew(b) { return this.units.filter((u) => u.tower === b && u.hp > 0); }
  climb(u, b) {
    const c = this.crew(b); if (c.length >= TOWER_ROOM) return false; let n = 0; while (c.some((q) => q.slot === n)) n++; const a = n * 1.571 + 0.785; u.tower = b; u.slot = n; u.x = b.x + (u.ctl ? 0 : Math.cos(a) * 1.05); u.z = b.z + (u.ctl ? 0 : Math.sin(a) * 1.05); u.y = b.y + b.st.top; u.vx = u.vz = 0; this.emit('climb', { u, b }); return true;
  }
  /** On watch: ranged troops shoot further and harder from up there. */
  watch(u, foes, W, look) {
    const b = u.tower, reach = u.st.range + TOWER_REACH, near = (e) => hyp(e.x - u.x, e.z - u.z) - e.r <= reach; u.y = b.y + b.st.top; if (!u.st.ranged) { u.tgt = null; return; }
    if (u.tgt && !near(u.tgt)) u.tgt = null; if (look && !u.tgt) { let d = 1e9; for (const e of foes) { if (e.hidden || e.hp <= 0 || !near(e)) continue; const q = hyp(e.x - u.x, e.z - u.z) + (e.type === 'bld' ? 40 : 0); if (q < d) { d = q; u.tgt = e; } } } if (u.tgt) { this.face(u, u.tgt); if (u.cd <= 0) this.strike(u, u.tgt, W); }
  }
  /** Right-click on something or somewhere with a group. */
  command(us, x, z, target, attackMove = false, queue = false) {
    const n = us.length; if (!n) return;
    const from = us.map((u) => { const l = queue && u.q?.at(-1); return l ? { x: l.x ?? l.t?.x ?? u.x, z: l.z ?? l.t?.z ?? u.z } : u; }), cx = from.reduce((s, u) => s + u.x, 0) / n, cz = from.reduce((s, u) => s + u.z, 0) / n, a = Math.atan2(z - cz, x - cx), w = Math.ceil(Math.sqrt(n * 1.6));
    us.forEach((u, i) => {
      if (target && target.type !== 'chest') {
        if (target.team !== undefined && target.team !== u.team) return this.give(u, { k: 'attack', t: target }, queue);
        if (u.kind === 'builder') {
          if (target.type === 'bld' && (!target.done || target.hp < target.max) ) return this.give(u, { k: 'build', t: target }, queue);
          if (target.type === 'bld' && target.kind === 'mine') return this.give(u, { k: 'mine', t: target }, queue);
          if (target.type === 'node') { if (target.mine?.team === u.team) return this.give(u, { k: 'mine', t: target.mine }, queue); }
          if (target.kind === 'citadel' && u.sack) return this.give(u, { k: 'haul', t: null }, queue);
        }
        if (target.kind === 'tower' && target.done && this.climbs(u)) return this.give(u, { k: 'garrison', t: target }, queue);
        if (target.type === 'unit' && target !== u) return this.give(u, { k: 'follow', t: target }, queue);
      }
      const sp = 2 + (us.some((q) => q.kind === 'rider' || q.kind === 'flyer') ? 0.8 : 0), row = Math.floor(i / w), col = (i % w) - (Math.min(w, n - row * w) - 1) / 2;
      const tx = x - Math.cos(a) * row * sp - Math.sin(a) * col * sp, tz = z - Math.sin(a) * row * sp + Math.cos(a) * col * sp;
      const g = this.openSpot(clamp(tx, -100, 100), clamp(tz, -100, 100), u); this.give(u, { k: attackMove ? 'amove' : 'move', x: g.x, z: g.z, gx: g.x, gz: g.z }, queue);
    });
  }
  ability(u, x, z) {
    const a = UNITS[u.kind].ability; if (u.abCd > 0 || u.hp <= 0) return false;
    const foes = this.foes(u.team), dmg = this.dmgOf(u);
    if (x === undefined) { const t = u.tgt?.hp > 0 ? u.tgt : this.nearest(u, foes, 26); if (t) { x = t.x; z = t.z; } else { x = u.x + Math.sin(u.yaw) * 10; z = u.z + Math.cos(u.yaw) * 10; } }
    const d = hyp(x - u.x, z - u.z), lim = 26; if (d > lim) { x = u.x + ((x - u.x) / d) * lim; z = u.z + ((z - u.z) / d) * lim; }
    u.abCd = ABILITIES[a].cd; u.anim = 1; u.act = a; u.actT = 1.1;
    if (a === 'whirl') { for (const e of foes) if (hyp(e.x - u.x, e.z - u.z) < (u.st.ranged ? 10 : 5) + e.r && !(e.st?.fly)) this.hurt(e, dmg * 2.6, u); }
    else if (a === 'volley') this.zones.push({ k: 'volley', x, z, r: 5, t: 1.6, tick: 0, every: 0.2, dmg: dmg * 0.55, by: u, team: u.team });
    else if (a === 'barrage') u.buff = 4;
    else if (a === 'meteor') this.zones.push({ k: 'meteor', x, z, r: 6.5, t: 3, tick: 0.5, every: 0.42, dmg: dmg * 1.5, by: u, team: u.team });
    else if (a === 'inferno') this.zones.push({ k: 'inferno', x, z, r: 5, t: 2.6, tick: 0.2, every: 0.2, dmg: dmg * 0.45, by: u, team: u.team });
    else if (a === 'charge') { u.charge = 1.6; u.hitSet = new Set(); u.chX = u.ctl ? Math.sin(u.ctl.yaw) : (x - u.x) / (hyp(x - u.x, z - u.z) || 1); u.chZ = u.ctl ? Math.cos(u.ctl.yaw) : (z - u.z) / (hyp(x - u.x, z - u.z) || 1); }
    else if (a === 'bless') { u.buff = 12; for (const b of this.blds) if (b.team === u.team && hyp(b.x - u.x, b.z - u.z) < 18 + b.r) { b.hp = Math.min(b.max, b.hp + 250); this.emit('text', { x: b.x, z: b.z, y: b.y + 6, s: '+250', c: '#7dff8a' }); } for (const e of foes) if (e.type === 'unit' && hyp(e.x - u.x, e.z - u.z) < 7) e.stun = 2; }
    this.emit('ability', { a, u, x, z }); return true;
  }

  // ---- damage ----------------------------------------------------------------
  foes(team) { return this._f?.[team] || [...this.units, ...this.blds].filter((e) => e.team !== team && e.hp > 0 && !e.tower); }
  nearest(u, list, range) { let b = null, bd = range; for (const e of list) { if (e.hidden || e.hp <= 0) continue; const d = hyp(e.x - u.x, e.z - u.z) - e.r + (e.type === 'bld' ? (e.kind === 'tower' ? 3 : 9) : 0); if (d < bd) { bd = d; b = e; } } return b; }
  dmgOf(u) { const m = u.kind === 'mage' ? WEATHERS[this.weather].magic || 1 : 1; return u.st.dmg * (1 + 0.006 * (u.lv - 1) + 0.08 * stars(u.lv)) * m * (this.lv[u.team]?.dmg ?? 1) * (u.tower ? 1.25 : 1); }
  hurt(e, d, by) {
    if (e.hp <= 0 || this.over) return; if (e.type === 'bld') d *= by?.kind === 'melee' || by?.kind === 'rider' || by?.kind === 'flyer' ? 1.25 : 0.85;
    e.hp -= d; e.hitT = this.t; if (by?.type === 'unit') { by.xp += d * 0.12; e.lastBy = by; }
    this.emit('hit', { e, d, by });
    if (e.type === 'unit' && by && !e.ctl && !e.tgt && e.kind !== 'builder' && (e.order.k === 'idle' || e.order.k === 'hold')) e.tgt = by.hp > 0 ? by.tower || by : null;
    if (e.hp <= 0) this.kill(e, by);
  }
  kill(e, by) {
    e.hp = 0; this.byId.delete(e.id); if (by?.type === 'unit') by.xp += e.type === 'bld' ? 60 : 24; if (by) this.teams[by.team].kills++;
    this.teams[e.team].lost++; this.emit('die', { e, by });
    if (e.type === 'bld') { for (const q of e.queue) this.teams[e.team].queued--; if (e.node) e.node.mine = null; const fell = this.units.filter((u) => u.tower === e); this.blds.splice(this.blds.indexOf(e), 1); this.regrid(); for (const u of fell) { u.tower = null; u.order = { k: 'idle' }; this.hurt(u, u.max * 0.35, null); } if (e.kind === 'citadel' && !this.blds.some((b) => b.kind === 'citadel' && b.team === e.team)) { this.over = e.team === 0 ? 2 : 1; this.emit('over', { win: 1 - e.team }); } }
  }
  splash(x, z, r, d, by, skip) { for (const e of this.foes(by.team)) { if (e === skip) continue; const q = hyp(e.x - x, e.z - z) - e.r; if (q < r) this.hurt(e, d * (1 - 0.5 * clamp(q / r, 0, 1)), by); } }
  shoot(by, t, dmg, weapon, y) {
    const [kind, spd, arc] = SHOT[weapon] || SHOT.bow, sy = y ?? by.y + 1.4;
    this.shots.push({ kind, x: by.x, y: sy, z: by.z, sx: by.x, sy, sz: by.z, t, spd, arc, k: 0, dur: Math.max(0.05, hyp(t.x - by.x, t.z - by.z) / spd), dmg, by, team: by.team, splash: by.st.splash || 0, tx: t.x, tz: t.z }); this.emit('fire', { by, weapon, kind });
  }
  /** First person: a shot that goes exactly where you aim. */
  shootFree(u, o, d, dmg) { const [kind, spd, arc] = SHOT[u.weapon] || SHOT.bow; this.shots.push({ kind, free: true, x: o.x, y: o.y, z: o.z, vx: d.x * spd, vy: d.y * spd, vz: d.z * spd, arc, life: 2.2, dmg, by: u, team: u.team, splash: u.st.splash || 0 }); this.emit('fire', { by: u, weapon: u.weapon, kind, fp: true }); }

  // ---- one step --------------------------------------------------------------
  step(dt) {
    if (this.over) return; this.t += dt; const W = WEATHERS[this.weather];
    for (const i of [0, 1]) { const T = this.teams[i]; T.pop = 0; T.cap = 0; if (T.aging) { T.aging -= dt; if (T.aging <= 0) { T.aging = 0; T.age++; for (const b of this.blds) if (b.team === i) this.setAge(b, T.age); for (const u of this.units) if (u.team === i && u.kind === 'builder') this.teach(u, T.age); this.emit('age', { team: i, age: T.age }); } } }
    for (const T of this.teams) T.gold += dt * (0.9 + 0.15 * T.age); // taxes, so nobody is ever stuck with nothing
    for (const u of this.units) this.teams[u.team].pop++; for (const b of this.blds) if (b.done) this.teams[b.team].cap = Math.min(POP_MAX, this.teams[b.team].cap + (b.st.pop || 0));
    this._f = [0, 1].map((t) => [...this.units, ...this.blds].filter((e) => e.team !== t && e.hp > 0 && !e.tower));
    // neighbours, for keeping bodies apart
    const H = new Map(); for (const u of this.units) { const k = Math.floor(u.x / 3) * 1000 + Math.floor(u.z / 3); let l = H.get(k); if (!l) H.set(k, (l = [])); l.push(u); } this.H = H;
    for (const u of this.units) if (u.hp > 0) this.unit(u, dt, W);
    for (const b of this.blds.slice()) if (b.hp > 0) this.bld(b, dt, W);
    this.stepShots(dt); this.stepZones(dt); this.stepWorld(dt);
    if (this.units.some((u) => u.hp <= 0)) this.units = this.units.filter((u) => u.hp > 0);
    for (const i of this.demo ? [0, 1] : [1]) { const A = this.ai[i]; A.t -= dt; A.wave -= dt; if (A.t <= 0) { A.t = this.lv[i].think; this.think(i, A); } }
    this._f = null;
  }
  move(u, tx, tz, dt, r = 0, speed = 1) {
    const fly = u.st.fly; let dx, dz, d = hyp(tx - u.x, tz - u.z); if (d < 0.15) return true;
    if (fly || (d < 14 + r && this.clearLine(u.x, u.z, tx + ((u.x - tx) / d) * Math.min(d, r), tz + ((u.z - tz) / d) * Math.min(d, r)))) { dx = (tx - u.x) / d; dz = (tz - u.z) / d; }
    else {
      const f = this.field(tx, tz, r), c = this.cell(u.x, u.z), ci = c % N, cj = (c / N) | 0; let b = f[c], bi = 0, bj = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const x = ci + i, z = cj + j; if (x < 0 || z < 0 || x >= N || z >= N) continue; const n = z * N + x; if (i && j && !this.blocked[c] && (this.blocked[cj * N + x] || this.blocked[z * N + ci])) continue; if (f[n] < b) { b = f[n]; bi = i; bj = j; } }
      if (!bi && !bj) { if (f[c] >= 1e9) return true; dx = (tx - u.x) / d; dz = (tz - u.z) / d; } else { const gx = (ci + bi + 0.5) * CS - HALF - u.x, gz = (cj + bj + 0.5) * CS - HALF - u.z, g = hyp(gx, gz) || 1; dx = gx / g; dz = gz / g; }
    }
    const s = u.st.speed * speed; u.wx = dx * s; u.wz = dz * s; return false;
  }
  unit(u, dt, W) {
    u.cd -= dt; u.abCd = Math.max(0, u.abCd - dt); u.buff = Math.max(0, u.buff - dt); u.stun = Math.max(0, u.stun - dt); u.actT = Math.max(0, (u.actT || 0) - dt); u.anim = Math.max(0, u.anim - dt * 1.8); u.wx = u.wz = 0; u.work = false;
    const lv = levelOf(u.xp); if (lv > u.lv) { const s = stars(u.lv); u.lv = lv; const m = Math.round(u.st.hp * (1 + 0.006 * (lv - 1) + 0.08 * stars(lv))); u.hp += Math.max(0, m - u.max); u.max = m; if (stars(lv) > s) this.emit('star', { u, n: stars(lv) }); }
    const foes = this._f[u.team], sp = (W.speed || 1) * (u.stun > 0 ? 0 : 1);
    if (u.charge > 0) { u.charge -= dt; u.wx = u.chX * u.st.speed * 2.5; u.wz = u.chZ * u.st.speed * 2.5; u.yaw = Math.atan2(u.chX, u.chZ); for (const e of foes) if (!u.hitSet.has(e) && !e.st.fly && hyp(e.x - u.x, e.z - u.z) < 2.2 + e.r) { u.hitSet.add(e); this.hurt(e, this.dmgOf(u) * 2.2, u); if (e.type === 'unit') e.stun = 0.8; } }
    else if (u.ctl) this.control(u, dt, sp, foes); else if (u.stun <= 0) this.obey(u, dt, foes, W);
    // move, keep apart, stay on dry land
    if (!u.hidden && !u.tower) {
      let vx = u.wx * sp, vz = u.wz * sp; const k = 1 - Math.exp(-10 * dt); u.vx += (vx - u.vx) * k; u.vz += (vz - u.vz) * k; let nx = u.x + u.vx * dt, nz = u.z + u.vz * dt;
      const gi = Math.floor(u.x / 3), gj = Math.floor(u.z / 3);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const o of this.H.get((gi + i) * 1000 + gj + j) || []) { if (o === u || o.hidden || !!o.st.fly !== !!u.st.fly) continue; const ox = nx - o.x, oz = nz - o.z, d = hyp(ox, oz), m = u.r + o.r + 0.15; if (d < m) { const p = ((m - d) / 2) * Math.min(1, dt * 9), q = d || 1; nx += ((ox || this.R() - 0.5) / q) * p; nz += ((oz || this.R() - 0.5) / q) * p; } }
      if (!u.st.fly) { for (const b of this.blds) { const ox = nx - b.x, oz = nz - b.z, d = hyp(ox, oz), m = b.r + u.r * 0.6; if (d < m && d > 0.01) { nx = b.x + (ox / d) * m; nz = b.z + (oz / d) * m; } } if (this.map.wet(nx, nz) && !this.map.wet(u.x, u.z)) { if (!this.map.wet(nx, u.z)) nz = u.z; else if (!this.map.wet(u.x, nz)) nx = u.x; else { nx = u.x; nz = u.z; } } }
      nx = clamp(nx, -101, 101); nz = clamp(nz, -101, 101); u.speed = (u.speed || 0) * 0.7 + (hyp(nx - u.x, nz - u.z) / dt) * 0.3; u.x = nx; u.z = nz;
      if (hyp(u.wx, u.wz) > 1 && u.speed < 0.5 && !u.ctl) { if ((u.jam = (u.jam || 0) + dt) > 1.6) { u.jam = 0; if (u.order.k === 'move' || u.order.k === 'amove') u.order = { k: 'idle' }; else { u.x += (this.R() - 0.5) * 2; u.z += (this.R() - 0.5) * 2; } } } else u.jam = 0;
      const g = this.map.ground(u.x, u.z), ty = u.st.fly ? Math.max(g, WATER) + u.st.fly : g; u.y += (ty - u.y) * Math.min(1, dt * (u.st.fly ? 3 : 14));
      if (!u.ctl && u.speed > 0.6 && !(u.tgt && u.cd > 0 && u.actT > 0)) u.yaw += Math.atan2(Math.sin(Math.atan2(u.vx, u.vz) - u.yaw), Math.cos(Math.atan2(u.vx, u.vz) - u.yaw)) * Math.min(1, dt * 9);
    } else u.speed = 0;
    for (const c of this.chests) if (hyp(c.x - u.x, c.z - u.z) < 2.2 && !c.got) { c.got = true; const T = this.teams[u.team]; T.gold += c.gold; T.tech += c.tech; this.byId.delete(c.id); this.emit('chest', { c, team: u.team }); }
    const home = this.blds.find((b) => b.team === u.team && b.done && hyp(b.x - u.x, b.z - u.z) < b.r + 5); if (home) { if (home.kind === 'citadel' && u.hp < u.max) { u.hp = Math.min(u.max, u.hp + u.max * 0.03 * dt); if ((u.healT = (u.healT || 0) - dt) <= 0 && u.ctl) { u.healT = 1; this.emit('heal', { u, n: Math.round(u.max * 0.03) }); } } else if (home.kind !== 'mine' && home.st.trains.includes(u.kind) && u.order.k === 'idle' && !u.tgt && u.kind !== 'builder' && u.lv < 30) { u.xp += dt * 1.6; u.spar = true; if (u.cd <= 0) { u.cd = 1.6; u.anim = 1; } } else u.spar = false; } else u.spar = false;
  }
  face(u, t) { u.yaw = Math.atan2(t.x - u.x, t.z - u.z); }
  strike(u, t, W) {
    u.cd = u.st.rate * (u.buff > 0 && u.kind === 'rapid' ? 0.25 : 1) * (u.st.ranged ? W?.rate || 1 : 1); u.anim = 1; this.face(u, t);
    if (u.st.ranged) this.shoot(u, t, this.dmgOf(u), u.weapon); else { this.hurt(t, this.dmgOf(u), u); this.emit('swing', { u, t }); }
  }
  fight(u, t, dt, W, chase = true) {
    const d = hyp(t.x - u.x, t.z - u.z) - t.r, reach = u.st.range + (u.st.ranged ? 0 : u.r); if (!u.st.ranged && t.st?.fly && !u.st.fly) return false;
    if (d <= reach) { this.face(u, t); if (u.cd <= 0) this.strike(u, t, W); return true; }
    if (!chase) return false; this.move(u, t.x, t.z, dt, t.r + 0.6); return true;
  }
  obey(u, dt, foes, W) {
    if (u.q?.length) { const c = u.order, k = c.k; if (['idle', 'hold', 'follow'].includes(k) || (k === 'garrison' && u.tower) || ((k === 'mine' || k === 'haul') && !u.sack && !u.hidden && (!c.queued || c.hauled))) this.next(u); } // endless orders make way; miners deliver first
    const o = u.order; if (u.tgt?.tower) u.tgt = u.tgt.tower; if (o.k === 'attack' && o.t.tower) o.t = o.t.tower; // out of reach up there: go for the tower
    if (u.tgt && (u.tgt.hp <= 0 || u.tgt.hidden)) u.tgt = null;
    u.scan -= dt; const look = u.scan <= 0; if (look) u.scan = 0.4 + this.R() * 0.2;
    if (u.tower) return this.watch(u, foes, W, look);
    if (o.k === 'garrison') { const b = o.t; if (b.hp <= 0) { u.order = { k: 'idle' }; return; } if (hyp(b.x - u.x, b.z - u.z) - b.r > 1.8) this.move(u, b.x, b.z, dt, b.r + 0.6); else if (!this.climb(u, b)) { u.order = { k: 'idle', x: u.x, z: u.z }; this.emit('full', { u, b }); } return; }
    const canHit = (l) => (u.st.ranged ? l : l.filter((e) => !e.st.fly));
    if (o.k === 'build') return this.doBuild(u, o, dt); if (o.k === 'mine' || o.k === 'haul') return this.doMine(u, o, dt);
    if (o.k === 'attack') { if (o.t.hp <= 0 || !this.fight(u, o.t, dt, W)) u.order = { k: 'idle' }; else u.tgt = o.t; return; }
    if (o.k === 'follow') { if (o.t.hp <= 0) { u.order = { k: 'idle' }; return; } if (look && u.kind !== 'builder') u.tgt = this.nearest(u, canHit(foes), 14); if (u.tgt && hyp(o.t.x - u.x, o.t.z - u.z) < 22 && this.fight(u, u.tgt, dt, W)) return; if (hyp(o.t.x - u.x, o.t.z - u.z) > 5 + (u.id % 5)) this.move(u, o.t.x, o.t.z, dt, 0, 1.15); return; }
    if (o.k === 'move') { const d = hyp(o.x - u.x, o.z - u.z), bump = d < 4 && u.speed < 0.7; if (d < 0.7 || (bump && (o.w = (o.w || 0) + dt) > 0.8)) { u.order = { k: 'idle', x: u.x, z: u.z }; return; } if (this.blocked[this.cell(o.x, o.z)] && !u.st.fly) { o.x = o.gx; o.z = o.gz; if (d < 6 && bump) u.order = { k: 'idle' }; } if (this.move(u, o.x, o.z, dt)) u.order = { k: 'idle', x: u.x, z: u.z }; return; }
    if (u.kind === 'builder') { const n = u.lastMine; if (n && n.hp > 0 && n.done && n.node?.amt > 0 && u.sack) u.order = { k: 'haul', t: n }; return; }
    if (look && !u.tgt) u.tgt = this.nearest(u, canHit(foes), Math.max(15, u.st.range + 3));
    if (u.tgt) { if (o.k === 'hold') { if (this.fight(u, u.tgt, dt, W, false)) return; } else if (hyp(u.tgt.x - u.x, u.tgt.z - u.z) - u.tgt.r > 34 || !this.fight(u, u.tgt, dt, W)) u.tgt = null; else return; if (o.k === 'hold') { u.tgt = null; return; } }
    if (o.k === 'amove') { if (hyp(o.x - u.x, o.z - u.z) < 1.5 || this.move(u, o.x, o.z, dt)) u.order = { k: 'idle' }; }
    else if (o.k === 'idle' && o.x !== undefined && hyp(o.x - u.x, o.z - u.z) > 9) this.move(u, o.x, o.z, dt);
  }
  doBuild(u, o, dt) {
    const b = o.t; if (b.hp <= 0) { u.order = { k: 'idle' }; return; }
    if (b.done && b.hp >= b.max) { if (this.next(u)) return; if (b.kind === 'mine') this.give(u, { k: 'mine', t: b }); else { const w = this.blds.find((q) => q.team === u.team && !q.done && hyp(q.x - u.x, q.z - u.z) < 25); this.give(u, w ? { k: 'build', t: w } : u.lastMine?.hp > 0 && u.lastMine.node?.amt > 0 ? { k: 'mine', t: u.lastMine } : { k: 'idle' }); } return; }
    if (hyp(b.x - u.x, b.z - u.z) - b.r > 1.8) { this.move(u, b.x, b.z, dt, b.r + 0.6); return; }
    this.face(u, b); this.hammer(u, b, dt);
  }
  hammer(u, b, dt) { u.work = true; if (!b.done) { const k = (dt / b.st.time) * (1 + 0.08 * (u.age - 1)) * (u.buff > 0 ? 2 : 1); b.prog = Math.min(1, b.prog + k); b.hp = Math.min(b.max, b.hp + b.max * 0.9 * k); if (b.prog >= 1) { b.done = true; this.emit('built', { b }); } } else b.hp = Math.min(b.max, b.hp + b.max * 0.03 * dt); if (u.cd <= 0) { u.cd = 0.9; u.anim = 1; this.emit('hammer', { u }); } }
  /** Mine -> sack -> citadel -> repeat. */
  doMine(u, o, dt) {
    const m = o.t || u.lastMine; if (m) u.lastMine = m;
    if (u.sack) {
      let c = null, cd = 1e9; for (const b of this.blds) if (b.kind === 'citadel' && b.team === u.team && b.done) { const d = hyp(b.x - u.x, b.z - u.z); if (d < cd) { cd = d; c = b; } }
      if (!c) { u.order = { k: 'idle' }; return; } if (cd - c.r > 1.9) { this.move(u, c.x, c.z, dt, c.r + 0.6); return; } this.deposit(u); o.hauled = true; if (o.k === 'haul' && !m) u.order = { k: 'idle' }; return;
    }
    if (!m || m.hp <= 0 || !m.node || m.node.amt <= 0) { const n = this.blds.filter((b) => b.kind === 'mine' && b.team === u.team && b.done && b.node.amt > 0).sort((a, b) => hyp(a.x - u.x, a.z - u.z) - hyp(b.x - u.x, b.z - u.z))[0]; u.hidden = false; if (n) { o.t = n; o.k = 'mine'; } else u.order = { k: 'idle' }; return; }
    if (!m.done) { u.order = { k: 'build', t: m }; return; }
    if (hyp(m.x - u.x, m.z - u.z) - m.r > 1.8) { u.hidden = false; this.move(u, m.x, m.z, dt, m.r + 0.6); return; }
    u.hidden = true; this.dig(u, m, dt);
  }
  dig(u, m, dt) { u.digT = (u.digT || 0) + dt * (u.buff > 0 ? 3 : 1); u.work = true; if (u.digT >= mineTime(u.age)) { u.digT = 0; const n = Math.min(m.node.amt, SACK(u.age)); m.node.amt -= n; u.sack = n; u.sackKind = m.node.kind; u.hidden = false; this.emit('dug', { u, n }); if (m.node.amt <= 0) this.emit('dry', { n: m.node, team: u.team }); return true; } return false; }
  deposit(u) { const T = this.teams[u.team]; if (u.sackKind === 'tech') T.tech += Math.ceil(u.sack / 2); else T.gold += u.sack; T.mined += u.sack; this.emit('deposit', { u, n: u.sackKind === 'tech' ? Math.ceil(u.sack / 2) : u.sack, kind: u.sackKind }); u.xp += 2; u.sack = 0; }

  /** First-person hands on the wheel. ctl = {f, s, yaw, pitch, fire, sprint}. */
  control(u, dt, sp, foes) {
    const c = u.ctl; u.yaw = c.yaw; u.tgt = null; u.enterCd = Math.max(0, (u.enterCd || 0) - dt);
    const s = u.st.speed * (c.sprint ? 1.45 : 1) * (u.st.fly ? 1.6 : 1.12), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), l = Math.max(1, hyp(c.f, c.s));
    if (u.scene) { u.scene.t += dt; if (u.scene.k === 'mine') { if (u.scene.b.hp <= 0) { u.scene = null; u.hidden = false; return; } this.dig(u, u.scene.b, dt * Math.min(1, mineTime(u.age) / 3)); u.hidden = !u.sack; if ((u.scene.sw = (u.scene.sw || 0) - dt) <= 0) { u.scene.sw = 0.7; u.anim = 1; this.emit('hammer', { u }); } if (u.sack) { u.scene = null; u.enterCd = 3; } } else if (u.scene.k === 'train') { if (u.scene.b.hp <= 0) { u.scene = null; u.hidden = false; return; } if (u.scene.t > 6.5) { u.scene = null; u.hidden = false; u.enterCd = 3; u.schoolT = this.t + 45; if (u.lv < 100) u.xp = Math.max(u.xp, 6 * u.lv * u.lv + 1); u.hp = Math.min(u.max, u.hp + u.max * 0.4); this.emit('schooled', { u, lv: Math.min(100, u.lv + 1) }); } } else if (u.scene.t > 3.4) { if (u.sack) this.deposit(u); u.scene = null; u.hidden = false; u.enterCd = 4; } if (c.f < -0.5 && u.scene?.t > 0.4) { u.scene = null; u.hidden = false; u.enterCd = 2; } return; }
    if (u.tower) { if (c.down) { u.tower = null; u.enterCd = 2; } else { u.y = u.tower.y + u.tower.st.top; } }
    u.wx = ((fx * c.f - fz * c.s) / l) * s; u.wz = ((fz * c.f + fx * c.s) / l) * s;
    if (u.enterCd <= 0 && !u.tower && !u.st.fly) for (const b of this.blds) {
      if (b.team !== u.team || hyp(b.x - u.x, b.z - u.z) - b.r > 1.1) continue; const to = ((b.x - u.x) * u.wx + (b.z - u.z) * u.wz) > 0; if (!to) continue;
      if (u.kind === 'builder' && (!b.done || (b.hp < b.max && b.kind !== 'mine'))) { if (u.cd <= 0.01 || u.cd > 0) this.hammer(u, b, dt); break; }
      if (!b.done) continue; if (u.kind !== 'builder' && b.st.trains.includes(u.kind)) { const w = (u.schoolT || 0) - this.t; if (w > 0) { u.enterCd = 2; this.emit('text', { x: u.x + fx * 2, z: u.z + fz * 2, y: u.y + 1.9, s: `Rested enough to train in ${Math.ceil(w)} s`, c: '#ffd9a0' }); } else { u.scene = { k: 'train', b, t: 0 }; u.hidden = true; } break; } if (u.kind === 'rider') continue; if (b.kind === 'tower') { if (!this.climb(u, b)) { u.enterCd = 2; this.emit('full', { u, b }); } break; }
      if (b.kind === 'mine' && u.kind === 'builder' && !u.sack && b.node.amt > 0) { u.scene = { k: 'mine', b, t: 0 }; u.lastMine = b; break; }
      if (b.kind === 'citadel' && u.sack) { u.scene = { k: 'deposit', b, t: 0 }; u.hidden = true; break; }
    }
    if (c.fire && u.cd <= 0) {
      u.cd = u.st.rate * 0.85 * (u.buff > 0 && u.kind === 'rapid' ? 0.25 : 1) * (u.st.ranged ? WEATHERS[this.weather].rate || 1 : 1); u.anim = 1; const cp = Math.cos(c.pitch), d = { x: fx * cp, y: Math.sin(c.pitch), z: fz * cp }, mul = 1.7; // a player at the controls hits harder
      if (u.st.ranged) this.shootFree(u, { x: u.x + fx * 0.9, y: u.y + (u.st.fly ? 1.0 : 1.55), z: u.z + fz * 0.9 }, d, this.dmgOf(u) * mul);
      else { let hit = null, hd = 1e9; for (const e of foes) { const dx = e.x - u.x, dz = e.z - u.z, q = hyp(dx, dz); if (q - e.r > u.st.range + 1 || e.st.fly) continue; if ((dx * fx + dz * fz) / (q || 1) < (e.type === 'bld' ? 0.2 : 0.55)) continue; if (q < hd) { hd = q; hit = e; } } this.emit('swing', { u, t: hit, fp: true }); if (hit) this.hurt(hit, this.dmgOf(u) * mul, u);
        else if (u.kind === 'builder') { const n = this.nodes.find((q) => q.amt > 0 && hyp(q.x - u.x, q.z - u.z) < q.r + 2.8); if (n) { const g = Math.min(n.amt, u.buff > 0 ? 9 : 3), T = this.teams[u.team]; n.amt -= g; if (n.kind === 'tech') T.tech += g; else T.gold += g; this.emit('text', { x: u.x + fx * 2, z: u.z + fz * 2, y: u.y + 1.8, s: `+${g} ${n.kind === 'tech' ? 'TECH' : 'GOLD'}`, c: n.kind === 'tech' ? '#7fe3ff' : '#ffd45e' }); } } }
    }
  }
  /** Squad orders from first person. */
  squad(u, k) { const us = this.units.filter((q) => q !== u && q.team === u.team && q.kind !== 'builder' && hyp(q.x - u.x, q.z - u.z) < 38); for (const q of us) this.give(q, k === 'rally' ? { k: 'follow', t: u } : k === 'hold' ? { k: 'hold' } : { k: 'amove', x: clamp(u.x + Math.sin(u.yaw) * 34, -98, 98), z: clamp(u.z + Math.cos(u.yaw) * 34, -98, 98) }); return us.length; }

  /** Where a building's recruits gather: the flag you planted, or else the spot they pick themselves. */
  gather(b) {
    if (b.rally) { const t = this.byId.get(b.rally.id); if (t && (t.type === 'node' ? t.amt > 0 : t.hp > 0)) return { x: t.x, z: t.z, t }; return { x: b.rally.x, z: b.rally.z, t: null }; }
    if (b.kind === 'citadel') { const m = this.blds.filter((x) => x.kind === 'mine' && x.team === b.team && x.done && x.node.amt > 0).sort((x, y) => hyp(x.x - b.x, x.z - b.z) - hyp(y.x - b.x, y.z - b.z))[0]; if (m) return { x: m.x, z: m.z, t: m }; }
    const o = this.map.bases[1 - b.team], a = Math.atan2(o.z - b.z, o.x - b.x), p = this.openSpot(b.x + Math.cos(a) * (b.r + 7), b.z + Math.sin(a) * (b.r + 7)); return { x: p.x, z: p.z, t: null };
  }
  bld(b, dt, W) {
    if (!b.done) return; const T = this.teams[b.team];
    const q = b.queue[0]; if (q) { q.t += dt * (this.lv[b.team]?.train ?? 1); if (q.t >= q.time) { b.queue.shift(); T.queued--; const o = this.map.bases[1 - b.team], d = hyp(o.x - b.x, o.z - b.z) || 1, a = Math.atan2(o.z - b.z, o.x - b.x) + (this.R() - 0.5) * 1.2; const u = this.addUnit(q.kind, b.team, b.x + Math.cos(a) * (b.r + 1.4), b.z + Math.sin(a) * (b.r + 1.4), q.kind === 'builder' ? T.age : q.age); this.emit('trained', { u, b }); const g = this.gather(b); this.command([u], g.x + (g.t ? 0 : (this.R() - 0.5) * 3), g.z + (g.t ? 0 : (this.R() - 0.5) * 3), g.t); } }
    if (b.st.atk) { b.cd -= dt; if (b.cd <= 0) { const t = this._f[b.team].filter((e) => e.type === 'unit' && !e.hidden && hyp(e.x - b.x, e.z - b.z) < b.st.atk.range).sort((m, n) => hyp(m.x - b.x, m.z - b.z) - hyp(n.x - b.x, n.z - b.z))[0]; b.cd = t ? b.st.atk.rate * (W.rate || 1) : 0.3; if (t) this.shoot(b, t, b.st.atk.dmg, b.age >= 9 ? 'laser' : b.age === 8 ? 'rocket' : b.age >= 6 ? 'musket' : 'tower', b.y + b.st.top + 0.5); } }
  }
  stepShots(dt) {
    for (const s of this.shots) {
      if (s.free) {
        s.life -= dt; if (s.arc) s.vy -= 9 * s.arc * dt; const n = Math.max(1, Math.ceil((hyp(s.vx, s.vz) * dt) / 0.8));
        for (let i = 0; i < n && !s.dead; i++) { s.x += (s.vx * dt) / n; s.y += (s.vy * dt) / n; s.z += (s.vz * dt) / n; for (const e of this.foes(s.team)) { if (e.hidden) continue; const h = e.type === 'bld' ? 9 : e.st.fly ? 3 : 2.3, b0 = e.st.fly ? e.y - 1 : e.y; if (s.y > b0 - 0.3 && s.y < b0 + h && hyp(e.x - s.x, e.z - s.z) < e.r + 0.35) { const head = e.type === 'unit' && !e.st.fly && s.y > e.y + 1.55; this.hurt(e, s.dmg * (head ? 1.8 : 1), s.by); if (s.splash) this.splash(s.x, s.z, s.splash, s.dmg * 0.6, s.by, e); this.emit('impact', { s, e, head, fp: true }); s.dead = true; break; } } if (!s.dead && s.y < this.map.ground(s.x, s.z)) { s.dead = true; if (s.splash) this.splash(s.x, s.z, s.splash, s.dmg * 0.6, s.by); this.emit('impact', { s }); } }
        if (s.life <= 0) s.dead = true;
      } else {
        s.k += dt / s.dur; if (s.t.hp > 0) { s.tx = s.t.x; s.tz = s.t.z; s.ty = (s.t.y || 0) + (s.t.type === 'bld' ? 3 : 1); } const k = Math.min(1, s.k); s.x = s.sx + (s.tx - s.sx) * k; s.z = s.sz + (s.tz - s.sz) * k; s.y = s.sy + ((s.ty ?? s.sy) - s.sy) * k + s.arc * Math.sin(k * Math.PI) * Math.min(5, s.dur * 7);
        if (k >= 1) { s.dead = true; if (s.t.hp > 0) this.hurt(s.t, s.dmg, s.by); if (s.splash) this.splash(s.x, s.z, s.splash, s.dmg * 0.6, s.by, s.t); this.emit('impact', { s, e: s.t }); }
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }
  stepZones(dt) {
    for (const q of this.zones) { q.t -= dt; q.tick -= dt; if (q.by.ctl && q.k === 'inferno') { q.x = q.by.x + Math.sin(q.by.yaw) * 12; q.z = q.by.z + Math.cos(q.by.yaw) * 12; } if (q.tick <= 0) { q.tick = q.every; if (q.k === 'meteor') { const a = this.R() * 6.28, r = this.R() * q.r, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (q.by) this.splash(x, z, 3.6, q.dmg, q.by); else for (const u of this.units) if (hyp(u.x - x, u.z - z) < 3.4) this.hurt(u, q.dmg, null); this.emit('meteor', { x, z }); } else { this.splash(q.x, q.z, q.r, q.dmg, q.by); this.emit(q.k, { x: q.x, z: q.z, r: q.r, by: q.by }); } } }
    this.zones = this.zones.filter((q) => q.t > 0);
  }
  stepWorld(dt) {
    this.chests = this.chests.filter((c) => !c.got); this.weatherT -= dt;
    if (this.weatherT <= 0) { this.weatherT = 120; const k = Object.keys(WEATHERS).filter((w) => w !== this.weather); this.weather = this.weather !== 'clear' && this.R() < 0.5 ? 'clear' : k[Math.floor(this.R() * k.length)]; this.emit('weather', { w: this.weather }); }
    if (this.weather === 'meteor' && (this.metT -= dt) <= 0) { this.metT = 2.6; const p = this.map.xz((this.R() - 0.5) * 80, (this.R() - 0.5) * 180); for (const u of this.units) if (hyp(u.x - p.x, u.z - p.z) < 3.4) this.hurt(u, 45, null); this.emit('meteor', p); }
    for (const s of this.shrines) { let n = [0, 0]; for (const u of this.units) if (hyp(u.x - s.x, u.z - s.z) < 7) n[u.team]++; const w = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1; if (w >= 0 && w !== s.own) { s.cap += dt / 5; if (s.cap >= 1) { s.own = w; s.cap = 0; this.emit('shrine', { s, team: w }); } } else s.cap = Math.max(0, s.cap - dt / 5); if (s.own >= 0) this.teams[s.own].tech += dt * 0.6; }
  }

  // ---- the opposing commander -------------------------------------------------
  think(i, A) {
    const T = this.teams[i], mine = this.units.filter((u) => u.team === i), bs = this.blds.filter((b) => b.team === i), home = bs.find((b) => b.kind === 'citadel'); if (!home) return;
    const work = mine.filter((u) => u.kind === 'builder'), army = mine.filter((u) => u.kind !== 'builder'), has = (k) => bs.filter((b) => b.kind === k).length, Q = this.lv[i];
    T.gold += Q.gold * Q.think; T.tech += Q.tech * Q.think; // only the top two levels get a helping hand
    const mines = bs.filter((b) => b.kind === 'mine' && b.node.amt > 0), free = work.filter((u) => u.order.k === 'idle' || u.order.k === 'mine' || u.order.k === 'haul');
    const raidNow = (this._f?.[i] || this.foes(i)).some((e) => e.type === 'unit' && hyp(e.x - home.x, e.z - home.z) < 42); const wantB = Math.min(Q.workers, 6 + Math.floor(T.age * 0.9)); if (work.length + home.queue.length < wantB && home.queue.length < 2) this.train(home, 'builder');
    const site = bs.find((b) => !b.done || (b.hp < b.max * 0.7 && this.t - (b.hitT || 0) > 6)); if (site && work.filter((u) => u.order.k === 'build').length < 2 && free[0]) { free.sort((a, b) => hyp(a.x - site.x, a.z - site.z) - hyp(b.x - site.x, b.z - site.z)); this.give(free[0], { k: 'build', t: site }); }
    const put = (kind, ang) => { const u = free.find((q) => q.age === T.age) || free[0]; if (!u || bs.some((b) => !b.done)) return false; for (let n = 0; n < 30; n++) { const a = ang + (this.R() - 0.5) * 2.4, r = 16 + this.R() * 14, p = this.place(kind, i, home.x + Math.cos(a) * r, home.z + Math.sin(a) * r, [u]); if (p.ok) return true; } return false; };
    const o = this.map.bases[1 - i], front = Math.atan2(o.z - home.z, o.x - home.x);
    const nodes = this.nodes.filter((n) => !n.mine && n.amt > 0).sort((a, b) => hyp(a.x - home.x, a.z - home.z) - hyp(b.x - home.x, b.z - home.z)), gm = mines.filter((m) => m.node.kind === 'gold').length, tm = mines.length - gm;
    const wantNode = gm < 1 || (gm < 2 && T.age > 1) || (gm < 3 && T.age > 4) ? nodes.find((n) => n.kind === 'gold') : tm < 1 && (T.age > 1 || has('barracks')) ? nodes.find((n) => n.kind === 'tech') : null;
    if (wantNode && hyp(wantNode.x - home.x, wantNode.z - home.z) < 100 && free.length && !bs.some((b) => !b.done)) { free.sort((a, b) => hyp(a.x - wantNode.x, a.z - wantNode.z) - hyp(b.x - wantNode.x, b.z - wantNode.z)); this.place('mine', i, wantNode.x, wantNode.z, [free[0]]); }
    for (const u of work) if (u.order.k === 'idle' && mines.some((m) => m.done)) { const t = mines.filter((m) => m.done && m.node.kind === 'tech')[0], g = mines.filter((m) => m.done && m.node.kind === 'gold'); const n = t && work.filter((q) => q.lastMine === t).length < 2 && work.length > 4 ? t : g[u.id % Math.max(1, g.length)] || t; if (n) this.give(u, { k: 'mine', t: n }); }
    let want = null; const order = ['barracks', 'range', 'tower', 'stables', 'arcane', 'tower', 'barracks', 'tower', 'range', 'tower']; const cnt = {}; for (const b of order) { if (b === 'tower' && has(b) >= Q.towers) continue; cnt[b] = (cnt[b] || 0) + 1; if (has(b) < cnt[b]) { want = b; if (mines.length && T.gold > bldStats(b, T.age).cost + 40) put(b, b === 'tower' ? front : front + (this.R() < 0.5 ? 1 : -1)); break; } }
    const c = ageCost(T.age), armyOk = army.length >= 4 + T.age * 1.2; const ready = T.age < MAX_AGE && this.t - A.aged > Q.ageGap && T.age < this.teams[1 - i].age + Q.ahead; if (ready && armyOk && has('barracks') && this.ageUp(i).ok) A.aged = this.t;
    const hold = ready && armyOk && !T.aging && T.gold < c.gold && T.tech >= c.tech; // saving up
    const saving = (hold || (want && army.length >= 3 + T.age * 1.5)) && !raidNow; if ((!saving || army.length < 4) && army.length < Q.army) for (const b of bs) if (b.done && b.st.trains.length && b.kind !== 'citadel' && b.queue.length < 2) { const l = b.st.trains, kind = l[Math.floor(this.R() * l.length)]; this.train(b, kind); }
    // defend, then attack in growing waves
    const foes = this._f?.[i] || this.foes(i), raid = foes.find((e) => e.type === 'unit' && hyp(e.x - home.x, e.z - home.z) < 42);
    if (raid) for (const u of army) if (u.order.k !== 'attack' && !u.tgt && hyp(u.x - home.x, u.z - home.z) < 60) this.give(u, { k: 'amove', x: raid.x, z: raid.z });
    if (!raid && A.wave <= 0 && army.length >= A.size) { const send = Q.dmg < 0.7 ? A.size : Math.max(A.size, Math.floor(army.length * 0.8)); A.wave = Q.gap; A.size = Math.min(Q.max, A.size + Q.grow); army.length = Math.min(army.length, Math.min(send, Q.max)); const t = foes.filter((e) => e.type === 'bld').sort((a, b) => hyp(a.x - home.x, a.z - home.z) + (a.kind === 'citadel' ? 20 : 0) - hyp(b.x - home.x, b.z - home.z) - (b.kind === 'citadel' ? 20 : 0))[0]; if (t) { for (const u of army) this.give(u, { k: 'amove', x: t.x + (this.R() - 0.5) * 6, z: t.z + (this.R() - 0.5) * 6 }); this.emit('wave', { team: i, n: army.length }); } }
    for (const u of army) { if (u.order.k === 'idle' && !u.tgt && hyp(u.x - home.x, u.z - home.z) > 55) { const t = foes.filter((e) => e.type === 'bld').sort((a, b) => hyp(a.x - u.x, a.z - u.z) - hyp(b.x - u.x, b.z - u.z))[0]; if (t) this.give(u, { k: 'amove', x: t.x, z: t.z }); } if (u.abCd <= 0 && u.tgt?.hp > 0 && hyp(u.tgt.x - u.x, u.tgt.z - u.z) < (u.st.ranged ? 20 : 5) && this.R() < Q.skill) this.ability(u, u.tgt.x, u.tgt.z); }
  }
}
export { BLD_IDS };
