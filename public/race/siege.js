// Hold the Road: tower defence for the Hand of God. Build for a while, then eight riders try to reach the line.
// The host runs the rounds. The Hand's owner spends the coins and fires the towers. Each rider's owner decides what hit them.
const SIEGE = { id: 'siege', name: 'Hold the Road', laps: 1, how: () => 'One lap, start to finish, through everything the Hand has built. Enough riders across the line and the gate falls.' };
const SG_ROUNDS = 8, SG_GATE = 12, SG_BUILD = 45, SG_REST = 4;
const SG_DMG = { slap: 1, spikes: 1, axe: 2, tbolt: 1, rock: 2, bolt: 1, glob: 1, lava: 1 };
// road: stands on the road. pad = room it needs. r = reach. every = seconds between shots.
const TOWERS = {
  spikes: { name: 'Spikes', cost: 5, road: 1, pad: 3.4, r: 3.4, desc: 'Hurts whoever drives over it. Riders go round, so leave them no room.' },
  mire: { name: 'Mire', cost: 6, road: 1, pad: 5, r: 5, desc: 'Slows everyone who wades in. Put it under your other towers.' },
  ballista: { name: 'Ballista', cost: 9, pad: 4, r: 46, every: 2.3, zone: 'tbolt', desc: 'Quick bolts at one rider at a time.' },
  frost: { name: 'Frost Shrine', cost: 11, pad: 4, r: 26, every: 2.8, zone: 'chill', desc: 'Chills everyone nearby to a crawl.' },
  axe: { name: 'Great Axe', cost: 13, road: 1, mid: 1, pad: 5, r: 8, desc: 'Swings across the whole road. Cuts deep.' },
  catapult: { name: 'Catapult', cost: 15, pad: 4, r: 74, every: 4, zone: 'rock', desc: 'Heavy rocks that land on groups. Reaches far.' },
  storm: { name: 'Storm Spire', cost: 19, pad: 4, r: 42, every: 3.4, zone: 'bolt', shots: 3, desc: 'Strikes three riders at once.' },
  cauldron: { name: 'Lava Cauldron', cost: 26, pad: 4, r: 62, every: 3, zone: 'glob', shots: 2, desc: 'Lobs fire that keeps burning on the road.' },
};
const upCostT = t => t.lv >= 3 ? 0 : Math.round(TOWERS[t.k].cost * .8 * t.lv), sellT = t => { let v = TOWERS[t.k].cost; for (let l = 1; l < t.lv; l++) v += Math.round(TOWERS[t.k].cost * .8 * l); return Math.floor(v * .6); }, reachT = t => TOWERS[t.k].r * (TOWERS[t.k].road ? 1 : 1 + (t.lv - 1) * .13);

function towerMesh(k, icon) {
  const g = new THREE.Group(), head = new THREE.Group(), T = TOWERS[k], mk = (key, f, to = g) => { const m = new THREE.Mesh(GEO['tw' + key] || (GEO['tw' + key] = merge(f())), MAT.vc); m.castShadow = true; to.add(m); return m; }, ST = '#8d8678', ST2 = '#6f695f';
  if (!T.road) { mk('base', () => [part(cyl(2, 2.6, 6, 12), ST, 0, 2, 0), part(cyl(2.9, 2.9, .7, 12), WOOD2, 0, 5.1, 0), part(cyl(2.7, 2.9, .5, 12), ST2, 0, -.6, 0), part(box(1.1, 2, .3), WOOD, 0, .6, 2.45), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => part(box(.8, .8, .5), ST2, Math.sin(i * .785) * 2.6, 5.8, Math.cos(i * .785) * 2.6, 0, i * .785))]); head.position.y = 6; g.add(head); g.head = head; }
  if (k === 'ballista') mk(k, () => [part(cyl(.35, .5, 1.2, 8), WOOD2, 0, .4, 0), part(box(.6, .5, 4.6), WOOD, 0, 1.2, .3), part(box(2.5, .28, .4), IRON, 1.15, 1.35, 1.9, 0, .35), part(box(2.5, .28, .4), IRON, -1.15, 1.35, 1.9, 0, -.35), part(cyl(.12, .12, 4.4, 6), '#f4e6c4', 0, 1.6, .7, Math.PI / 2), part(cone(.3, .8, 6), IRON, 0, 1.6, 3.2, Math.PI / 2)], head);
  if (k === 'catapult') mk(k, () => [part(box(.4, .5, 4), WOOD, 1, .4, 0), part(box(.4, .5, 4), WOOD, -1, .4, 0), part(box(.35, 2.4, .35), WOOD2, 1, 1.5, .3), part(box(.35, 2.4, .35), WOOD2, -1, 1.5, .3), part(box(2.4, .35, .35), WOOD2, 0, 2.6, .3), part(box(.35, .35, 4), WOOD, 0, 2.2, -1.1, -.5), part(cyl(.9, .5, .6, 10), IRON, 0, 1.5, -2.8), part(sph(.7, 8), ST, 0, 2, -2.8)], head);
  if (k === 'frost') mk(k, () => [part(cone(.9, 4.2, 5), '#c9f1ff', 0, 2, 0), part(cone(.55, 2.6, 5), '#8fdcff', 1, 1.2, .3, 0, 0, -.35), part(cone(.55, 2.4, 5), '#eefbff', -.9, 1.1, .4, 0, 0, .35), part(cone(.5, 2.2, 5), '#8fdcff', 0, 1, -1, -.35), part(tor(1.9, .16), '#4fb8e8', 0, .4, 0, Math.PI / 2)], head);
  if (k === 'storm') mk(k, () => [part(cyl(.2, .6, 4, 8), IRON, 0, 2, 0), part(tor(1.2, .14), GOLD, 0, 1.8, 0, Math.PI / 2), part(tor(.8, .12), GOLD, 0, 2.8, 0, Math.PI / 2), part(sph(.75, 12), '#ffe14d', 0, 4.4, 0)], head);
  if (k === 'cauldron') mk(k, () => [part(cyl(2, 1.3, 1.9, 14), '#33242a', 0, 1.2, 0), part(tor(2, .22), IRON, 0, 2.1, 0, Math.PI / 2), part(cyl(1.75, 1.75, .2, 14), '#ff6a14', 0, 2.1, 0), part(sph(.5, 8), '#ffd24a', .5, 2.2, .3), part(sph(.35, 8), '#ffd24a', -.6, 2.2, -.4)], head);
  if (k === 'spikes') mk(k, () => [part(box(6.2, .24, 5), WOOD2, 0, .12, 0), ...Array.from({ length: 20 }, (_, i) => part(cone(.3, 1.3, 5), i % 2 ? '#cfd4dc' : IRON, (i % 5 - 2) * 1.25, .8, ((i / 5 | 0) - 1.5) * 1.2))]);
  if (k === 'mire') { const m = new THREE.Mesh(blobGeo(), MAT.mire || (MAT.mire = keep(new THREE.MeshLambertMaterial({ color: '#4a3520', polygonOffset: true, polygonOffsetFactor: -4 })))); m.rotation.x = -Math.PI / 2; m.position.y = .12; m.scale.setScalar(5); g.add(m); mk(k, () => [part(sph(.6, 8), '#6b5030', 1.6, .1, 1, 0, 0, 0, 1, .5, 1), part(sph(.45, 8), '#6b5030', -1.9, .1, -.8, 0, 0, 0, 1, .5, 1), part(sph(.5, 8), '#7d6038', .3, .1, -2.2, 0, 0, 0, 1, .5, 1)]); }
  if (k === 'axe' && icon !== 'live') mk(k, () => [part(cyl(.22, .22, 7, 8), WOOD2, 0, 5, 0), part(cyl(2.4, 2.4, .25, 20), '#b9c2d0', 0, 1.6, 0, Math.PI / 2, 0, 0, 1, 1, .8), part(cyl(.5, .5, .9, 10), IRON, 0, 2, 0, Math.PI / 2)]);
  return g;
}
const bandGeo = () => GEO.twband || (GEO.twband = merge([part(tor(2.45, .2), GOLD, 0, 0, 0, Math.PI / 2)]));

// ---------- setting up, lining up and the rounds
function siegeStart() { const R = race; R.sg = { n: 1, ph: 'build', left: SG_BUILD, gate: SG_GATE, tw: [], k: 'spikes', pick: null, through: 0, held: 0, seq: 0, stopped: 0 }; R.relics = []; R.karts.forEach(k => { k.top0 = k.top; }); if (R.hand) R.hand.coins = 32; siegeLine(); }
const sgHp = k => 2 + Math.floor(race.sg.n * .6 + race.sg.n ** 2 * .11) + (k.human ? 2 : 0);
function siegeLine() { // everyone back behind the start
  const R = race, P = R.P, s = R.sg; s.left0 = s.left; R.zones.forEach(dropZone); R.zones = []; R.proj.forEach(p => R.G.remove(p.rig)); R.proj = []; s.through = 0;
  for (const k of R.karts) {
    const off = 7 + k.n * 4.2, i = (P.N - Math.round(off / STEP)) % P.N, lat = (k.n % 2 ? 1 : -1) * 4.2, v = R.W.at(i, lat); for (const q of TM) k[q] = 0;
    Object.assign(k, { x: v.x, y: v.y, z: v.z, gy: v.y, d: lat, idx: i, prog: -Math.round(off / STEP), along: 0, v: 0, vy: 0, h: P.th[i], th: P.th[i], ex: 0, ez: 0, steer: 0, ground: true, gliding: false, canTrick: false, tricked: 0, lap: 1, lapT: [], lapStart: R.t, spin: 0, spinA: 0, fall: 0, held: 0, ram: 0, hookT: 0, drift: 0, charge: 0, tier: 0, air: 0, item: null, uses: 0, roll: 0, out: false, done: false, gone: undefined, stuck: 0, aiD: 0, visD: 0, net: null, cy: undefined, auto: false, hearts: sgHp(k), top: k.top0 * (1 + (s.n - 1) * .018) });
    k.m.g.visible = true; k.m.play('Sit_Chair_Idle'); if (k.me) { R.spect = false; R.focus = k; camYaw = k.h; }
  }
  if (R.hand && R.hand.local) { R.hand.follow = -1; }
}
function siegeEvent(m) {
  const R = race, s = R.sg, h = R.hand; if (!s) return; const t = s.tw.find(q => q.id === m.id);
  if (m.t === 'tw') { const D = TOWERS[m.k]; if (!D || s.tw.length >= 60 || t || ![m.x, m.z].every(Number.isFinite)) return; const i = clamp(m.i | 0, 0, R.P.N - 1), o = { id: String(m.id), k: m.k, lv: 1, i, cd: 1, hit: new Map(), g: towerMesh(m.k, 'live'), x: +m.x, z: +m.z }, q = { x: o.x, z: o.z, idx: i }; locate(q, 1); o.d = q.d; o.y = R.P.py[i]; o.g.position.set(o.x, o.y - (D.road ? 0 : .9), o.z); o.g.rotation.y = R.P.th[i];
    if (!D.road && !R.T.terrain) { const b = model('hex_grass', 5); b.position.y = -.9; o.g.add(b); } if (m.k === 'axe') { o.hz = makeHazard('axe', i, i * .7, R.W, R.T, R.P); o.g.add(new THREE.Group()); R.G.add(o.hz.rig); } rigTo(rigUp(o.g), i); s.tw.push(o); dust.burst(o.x, o.y + 2, o.z, ['#fff', R.T.col.road2, GOLD], 16, 9, .9); near3(o, 'slam', .5); if (h && !h.local) hud.feed(`The Hand builds a ${D.name}`); }
  if (m.t === 'tu' && t && t.lv < 3) { t.lv++; const b = new THREE.Mesh(bandGeo(), MAT.vc); b.position.y = TOWERS[t.k].road ? .15 : t.lv === 2 ? 1.2 : 3.2; if (TOWERS[t.k].road) b.scale.setScalar(.8 + t.lv * .25); t.g.add(b); dust.burst(t.x, t.y + 5, t.z, ['#ffe27a', '#fff'], 16, 9, .6); near3(t, 'got', .6); }
  if (m.t === 'ts' && t) { R.G.remove(t.g.parent); if (t.hz) R.G.remove(t.hz.rig); s.tw = s.tw.filter(q => q !== t); if (s.pick === t) s.pick = null; dust.burst(t.x, t.y + 2, t.z, ['#fff', '#8d8678'], 14, 8, .8); }
  if (m.t === 'sgo' && s.ph === 'build') s.left = Math.min(s.left, 3);
  if (m.t === 'sg') {
    if (Number.isFinite(m.gate)) s.gate = m.gate; s.ph = m.ph;
    if (m.ph === 'run') { s.n = m.n | 0; s.left = s.limit = siegeLimit(); hud.big(`Round ${s.n}`); Sound.fx('go'); if (h && h.local) h.follow = 0; if (s.n >= 4) R.karts.forEach(k => { if (k.own && !k.human && k.n < s.n - 3) k.ward = 40; }); }
    if (m.ph === 'rest') { s.left = SG_REST; R.karts.forEach(k => { if (!k.done && !k.out) knockOut(k); }); s.stopped = 8 - s.through; s.held += s.stopped; if (h && (h.local || h.ai)) { s.pay = 13 + s.n * 4 + s.stopped * 2; h.coins += s.pay; } hud.big(s.through ? `${s.through} got through` : 'None shall pass'); Sound.fx((h && h.local) === (s.through < 4) ? 'win' : 'lose'); if (h && h.local) hud.toast(`${s.pay} coins for round ${s.n + 1}`); }
    if (m.ph === 'build') { s.n = m.n | 0; s.left = SG_BUILD; siegeLine(); hud.toast(h && h.local ? 'Build' : 'Back to the line'); Sound.fx('drum', .7); }
  }
}
const siegeLimit = () => race.P.N * STEP / race.cls.speed / (race.cls.pace || 1) * 2.3 + 12;
function siegeFin(k) { const R = race, s = R.sg; s.through++; s.gate = Math.max(0, s.gate - 1); hud.feed(`${k.name} got through`); dust.burst(k.x, k.y + 3, k.z, ['#ffd24a', '#b3283f', '#fff'], 18, 11, .7); Sound.fx('slam', .7); if (k.me) { k.auto = true; k.item = null; k.roll = 0; hud.big('Through!'); Sound.fx('win'); k.m.play('Cheer'); } }
function stepSiege(dt) { // rounds, towers and what they do
  const R = race, s = R.sg, h = R.hand, P = R.P, N = P.N, boss = h && (h.local || h.ai); if (s.left > 0) { const a = Math.ceil(s.left); s.left -= dt; if (s.ph === 'build' && a <= 5 && Math.ceil(s.left) !== a) Sound.fx('tick', .6); }
  for (const t of s.tw) { const D = TOWERS[t.k]; if (t.hz) t.hz.upd(R.ht);
    if (s.ph !== 'run') { if (t.g.head && D.every) t.g.head.rotation.y += dt * .3; continue; }
    if (D.road) { for (const k of R.karts) { if (!k.own || k.out || k.done || k.fall > 0 || k.held > 0) continue; let q = k.idx - t.i; if (q > N / 2) q -= N; if (q < -N / 2) q += N; if (Math.abs(q) > 8 || Math.abs(k.y - t.y) > 4 && !t.hz) continue;
      if (t.k === 'mire') { if (k.y < k.gy + 1 && Math.hypot(k.x - t.x, k.z - t.z) < D.r && !tough(k)) k.slow = Math.max(k.slow, .3 + t.lv * .5); }
      else if (t.k === 'spikes') { if (k.y < k.gy + 1 && Math.hypot(k.x - t.x, k.z - t.z) < D.r && !(t.hit.get(k.id) > R.t)) { t.hit.set(k.id, R.t + 4); hit(k, 'spin', 'M', 'spikes', false, t.lv); } }
      else if (t.hz && t.hz.test(k, q * STEP + k.along)) hit(k, 'blast', 'M', 'axe', false, t.lv); } continue; }
    const L = R.karts.filter(k => !k.out && !k.done && !(k.fall > 0) && Math.hypot(k.x - t.x, k.z - t.z) < reachT(t)).sort((a, b) => b.prog - a.prog); if (L[0] && t.g.head) t.g.head.rotation.y = Math.atan2(L[0].x - t.x, L[0].z - t.z) - t.g.rotation.y;
    if (!boss) continue; t.cd -= dt; if (t.cd > 0 || !L.length) continue; t.cd = D.every * (1 - (t.lv - 1) * .2); const from = [t.x, t.y + 8, t.z];
    if (D.zone === 'chill') castZone({ k: 'chill', x: t.x, z: t.z, i: t.i, by: 'M', lv: t.lv, c: t.lv }); else for (const k of L.slice(0, D.shots || 1)) { const T = ZONES[D.zone].delay, i = Math.round(k.idx + k.v * T / STEP + N) % N, v = R.W.at(i, clamp(k.d + (Math.random() - .5) * 3, -P.hw, P.hw)); castZone({ k: D.zone, x: v.x, z: v.z, i, by: 'M', lv: 1, from, c: t.lv }); }
  }
  if (!R.host) return;
  if (s.ph === 'build' && s.left <= 0) emit({ t: 'sg', ph: 'run', n: s.n });
  else if (s.ph === 'run' && (s.gate <= 0 || s.left <= 0 || R.karts.every(k => k.out || k.done))) emit({ t: 'sg', ph: 'rest', gate: s.gate });
  else if (s.ph === 'rest' && s.left <= 0) { if (s.gate <= 0 || s.n >= SG_ROUNDS) emit({ t: 'end', res: results(), sg: { win: s.gate > 0, n: s.n, gate: s.gate, held: s.held } }); else emit({ t: 'sg', ph: 'build', n: s.n + 1, gate: s.gate }); }
}
function siegeHurt(k, what, c) { // towers wear riders down until they are out for the round
  const n = (SG_DMG[what] || 1) + (what !== 'slap' && c >= 3 ? 1 : 0); k.hearts -= n; if (k.me) hud.flash(.5); if (k.hearts <= 0) { emit({ t: 'out', id: k.id }); return true; } return false;
}
function siegeHit(h, m) { if (m.kind === 'ice') return; h.hits++; h.score++; h.coins += .5; if (h.local) { const k = race.karts.find(q => q.id === m.v); if (k) { const [x, y, on] = hud.at(k); if (on) hud.pop(x, y, m.k === 'slap' ? 'Slap' : '-' + (SG_DMG[m.k] || 1), m.k === 'axe' || m.k === 'rock' ? 'd' : ''); } } }
function siegeOut(h) { h.coins += 2; h.score += 5; }

// ---------- where things may stand
function siegeSpot(k, x, z) {
  const R = race, P = R.P, N = P.N, D = TOWERS[k], i = R.hand.idxOf(x, z, R.hand.local ? R.hand.ri : -1), dd = (x - P.px[i]) * P.rx[i] + (z - P.pz[i]) * P.rz[i], d = D.mid ? 0 : D.road ? clamp(dd, -P.hw + D.r * .7, P.hw - D.r * .7) : (dd < 0 ? -1 : 1) * (P.edge + 5), v = R.W.at(i, d), far = (a, b) => { const q = Math.abs(a - b) % N; return Math.min(q, N - q); }; let no = '';
  if (P.tun[i]) no = 'You cannot build underground'; else if (P.gap[i] || P.lip[i]) no = 'Too close to the cannon'; else
  if (i > N - 28 || i < 10) no = 'Too close to the start'; else if (R.sg.tw.some(t => Math.hypot(t.x - v.x, t.z - v.z) < (TOWERS[t.k].pad + D.pad) * .95 || (D.mid && TOWERS[t.k].road && far(t.i, i) < 4) || (D.road && TOWERS[t.k].mid && far(t.i, i) < 4))) no = 'Something already stands there';
  else if (D.road && R.W.haz.some(q => far(q.i, i) < 5)) no = 'The road is busy there'; else if (D.road && R.W.ramps.some(q => far(q.i - q.len / 2, i) < q.len / 2 + 3)) no = 'Not on a ramp';
  else if (!D.road) for (let j = 0; j < N; j += 2) if (far(j, i) > 8 && Math.hypot(P.px[j] - v.x, P.pz[j] - v.z) < P.edge + 3) { no = 'No room there'; break; }
  if (!no && R.sg.tw.length >= 60) no = 'The road is full'; return { i, d, x: v.x, y: v.y, z: v.z, no };
}
function siegeBuild(h, k, p) { const D = TOWERS[k]; h.coins -= D.cost; h.casts++; h.anim = .4; h.animK = 'barrel'; emit({ t: 'tw', id: (Net.id || 'solo') + '-t' + (++race.sg.seq), k, x: p.x, z: p.z, i: p.i }); }
function siegeUp(h, t) { const c = t && upCostT(t); if (!c || h.coins < c) { Sound.fx('back', .6); if (c) hud.toast('Not enough coins'); return false; } h.coins -= c; emit({ t: 'tu', id: t.id }); return true; }
function siegeSell(h, t) { if (!t) return; h.coins += sellT(t); Sound.fx('coin'); emit({ t: 'ts', id: t.id }); }
// the player building
function siegeHand(h, dt, go) {
  const R = race, s = R.sg, L = Object.keys(TOWERS), I = h.I, click = go && I.click; for (let n = 0; n < L.length; n++) if (pressed['Digit' + (n + 1)]) { s.k = L[n]; s.pick = null; Sound.fx('move'); } if (I.prev || I.next) { s.k = L[(L.indexOf(s.k) + (I.next ? 1 : L.length - 1)) % L.length]; s.pick = null; Sound.fx('move'); }
  const D = TOWERS[s.k], build = s.ph === 'build'; let p = null, over = null; h.sel = 'slap'; if (build) { over = s.tw.find(t => Math.hypot(t.x - h.ax, t.z - h.az) < (TOWERS[t.k].road ? 3 : 4.5)); p = siegeSpot(s.k, h.ax, h.az); }
  if (click) { if (!build) { if (s.ph === 'run' && h.can('slap')) h.release('slap', false); } else if (over) { s.pick = over; Sound.fx('ok'); } else if (p.no) { hud.toast(p.no); Sound.fx('back', .6); } else if (h.coins < D.cost) { hud.toast(`${D.name} costs ${D.cost} coins`); Sound.fx('back', .6); } else { s.pick = null; siegeBuild(h, s.k, p); } }
  if (I.up && s.pick) siegeUp(h, s.pick); if (I.sell && s.pick && build) siegeSell(h, s.pick); if (I.send && build) emit({ t: 'sgo' });
  if (s.gk !== s.k) { s.gr = s.gr || rigUp(new THREE.Group()); if (s.ghost) s.gr.remove(s.ghost); s.ghost = towerMesh(s.k); s.gk = s.k; s.gr.add(s.ghost); } s.gv = s.ghost.visible = build && go && !over && !p.no && h.coins >= D.cost; if (build) { s.ghost.position.set(p.x, p.y - (D.road ? 0 : .9), p.z); s.ghost.rotation.y = R.P.th[p.i]; rigTo(s.gr, p.i); s.ghost.scale.setScalar(.94 + Math.sin(clock * 5) * .05); }
  const q = over || (s.pick && build ? s.pick : null), at = !build ? { x: h.ax, y: h.ay, z: h.az } : q || p; h.ret.position.set(at.x, at.y + .4, at.z); h.ret.scale.setScalar(!build ? h.reach('slap') : q ? reachT(q) : Math.max(D.r, D.pad)); h.ret.material.color.set(!build ? h.can('slap') ? '#ffd24a' : '#8a7a70' : q ? '#8fd4ff' : p.no ? '#e0301e' : h.coins < D.cost ? '#8a7a70' : '#ffd24a');
}
// the game building, when you would rather ride
function siegeThink(h, dt) {
  const R = race, s = R.sg, P = R.P; h.aiT -= dt; if (s.ph === 'run') { const L = R.order.filter(k => !k.out && !k.done); if (L[0]) { h.aim(L[0], .35, [0, 0]); if (h.aiT <= 0 && h.can('slap')) { h.sel = 'slap'; h.aim(L[Math.random() * L.length | 0], .4, [(Math.random() - .5) * 8, (Math.random() - .5) * 10]); h.release('slap', false); h.aiT = 3.5 + Math.random() * 3; } } return; }
  if (s.ph !== 'build' || h.aiT > 0) return; h.aiT = .9; const W = Object.keys(TOWERS).filter(k => TOWERS[k].cost <= h.coins), dear = W.filter(k => TOWERS[k].cost > 8 || Math.random() < .5); if (!W.length) { if (s.left > 8) emit({ t: 'sgo' }); return; }
  if (s.tw.length > 5 && Math.random() < .35) { const t = any(s.tw); if (upCostT(t) && upCostT(t) <= h.coins) { h.ax = t.x; h.az = t.z; siegeUp(h, t); return; } }
  for (let n = 0; n < 20; n++) { const near = s.tw.length && Math.random() < .6 ? any(s.tw).i + (Math.random() - .5) * 40 : Math.random() * P.N, k = any(dear.length ? dear : W), v = R.W.at(near | 0, (Math.random() - .5) * 2.4 * P.edge), p = siegeSpot(k, v.x, v.z); if (p.no) continue; h.ax = p.x; h.az = p.z; h.ay = p.y; siegeBuild(h, k, p); return; }
}

// ---------- display
function siegeBar() {
  $('spells').innerHTML = Object.keys(TOWERS).map((k, i) => h`<button id="tw_${k}" title="${TOWERS[k].desc}"><u>${i + 1}</u><s>${TOWERS[k].cost}</s><img alt="" src="${ICON['t_' + k]}">${TOWERS[k].name}<i></i></button>`).join(''); Object.keys(TOWERS).forEach(k => $('tw_' + k).onpointerdown = e => { e.preventDefault(); race.sg.k = k; race.sg.pick = null; Sound.fx('move'); });
  $('purse').innerHTML = h`<strong><img alt="" src="${ICON.coin}"><span id="pc"></span></strong><div id="pt2"></div><button class="plank" id="asc"></button><button class="plank" id="upg"></button>`; $('asc').onclick = e => { const s = race.sg; if (s.pick) siegeUp(race.hand, s.pick); else emit({ t: 'sgo' }); e.target.blur(); }; $('upg').onclick = e => { if (race.sg.ph === 'build') siegeSell(race.hand, race.sg.pick); e.target.blur(); };
}
function siegeTop() { const s = race.sg; hud.set('duel', `<p><span>Round ${s.n} of ${SG_ROUNDS}</span><span>Gate ${s.gate} of ${SG_GATE}</span></p><i><b style="width:${s.gate / SG_GATE * 100}%"></b></i><strong>${s.ph === 'build' ? `Riders set off in ${Math.max(0, Math.ceil(s.left))}` : s.ph === 'run' ? `${race.karts.filter(k => !k.out && !k.done).length} on the road. Nightfall in ${Math.max(0, Math.ceil(s.left))}` : `${s.stopped} stopped, ${s.through} through`}</strong>`); }
function siegeHud() {
  const g = race.hand, s = race.sg, t = s.pick, b = s.ph === 'build', pad = /^pad/.test(g.dev), c = t && upCostT(t), txt = (id, v) => { if (hud.last['_' + id] !== v) $(id).textContent = hud.last['_' + id] = v; }; siegeTop(); hud.set('pc', String(Math.floor(g.coins))); if (!race.split) hud.set('stat', ''); hud.set('pt2', t ? `${TOWERS[t.k].name}, level ${t.lv}` : b ? TOWERS[s.k].desc : 'Click to slap the road');
  $('asc').style.display = t || b ? '' : 'none'; $('upg').style.display = t && b ? '' : 'none'; txt('asc', t ? c ? `Improve for ${c} (${pad ? 'X' : 'U'})` : 'At full strength' : `Send the riders${pad ? ' (Y)' : race.split ? '' : ' (Enter)'}`); txt('upg', t ? `Sell for ${sellT(t)}${pad ? ' (B)' : race.split ? '' : ' (X)'}` : ''); $('asc').classList.toggle('can', !t || (!!c && g.coins >= c));
  for (const k in TOWERS) { const q = $('tw_' + k), cls = (b && !t && s.k === k ? 'on ' : '') + (!b || g.coins < TOWERS[k].cost ? 'poor' : ''); if (q.className !== cls) q.className = cls; }
}
function siegeEnded(res) {
  const R = race, q = R.sgres || {}, god = R.hand && R.hand.local && !R.split, won = !!q.win === !!god, key = 'sg' + R.o.track, old = save.best[key] || 0, v = q.win ? SG_ROUNDS : Math.max(0, (q.n | 0) - 1); let rec = false; if (god && v > old) { save.best[key] = v; keepSave(); rec = true; }
  $('rt').textContent = R.split ? q.win ? `Player ${R.o.duo.god + 1} holds the road` : `Player ${2 - R.o.duo.god} breaks through` : god ? won ? 'The road is yours' : 'The gate has fallen' : won ? 'You broke the gate' : 'The road held'; $('rb').innerHTML = h`<div class="tally"><span><b>${v}</b>rounds held</span><span><b>${q.held | 0}</b>riders stopped</span><span><b>${q.gate | 0}</b>gate left</span><span><b>${R.sg.tw.length}</b>things built</span></div><p class="sum">${q.win ? `All ${SG_ROUNDS} rounds went by and the gate still stands.` : `The gate gave way in round ${q.n | 0}.`}${rec ? ' That is your best on this road.' : ''}</p>`;
  if (Net.on) return buttons([...(Net.host ? [['Same road again', () => Lobby.start(0)]] : []), ['Back to the inn', () => Lobby.open(1)]]); buttons([['Build again', () => { delete lastRace.grid; go(lastRace); }], ['Another road', () => { attract(); atlas(); }], ['Home', home]]);
}
