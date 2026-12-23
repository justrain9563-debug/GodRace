// Racing: handling, drifting, AI riders, camera, and keeping online players in step.
const CLASSES = [{ name: 'Trot', speed: 37, ai: .86 }, { name: 'Canter', speed: 44, ai: .92 }, { name: 'Gallop', speed: 51, ai: .945 }, { name: 'Mirror', speed: 51, ai: .955, mirror: true }, { name: 'Insane', speed: 44, ai: .9, pace: 2 }];
const RADIUS = 1.75, GRAV = 32, DRIFT_T = [.8, 1.75, 2.9, 4, 5.1, 6.2], DRIFT_B = [.7, 1.25, 2, 2.8, 3.6, 4.5], DRIFT_C = ['#f4e6c4', '#4fc3ff', '#ff9a2a', '#ff4fc8', '#8dff72', '#c98aff', '#ffe27a'];
// What the wheelwright's drift parts do. e: how steady the slide is, 0 to 1. f: how fast the boost fills. n: extra chambers. b: how long each boost lasts
// what the one upgrade of each ride does, here and in free roam: leaf springs, the swan fairing, and the silver service
function sprung(k) { const n = dfx(k).sp || 0; if (n && k.air > .5) { k.boost = Math.max(k.boost, .3 * n); return true; } }
function tucked(k, dt) { const n = dfx(k).tu || 0; if (!n) return 1; k.tuck = Math.abs(k.steer || 0) < .3 && !k.drift && k.v > 10 ? Math.min(1, (k.tuck || 0) + dt / 1.2) : Math.max(0, (k.tuck || 0) - dt * 3); return 1 + .025 * n * k.tuck; }
function fed(k) { const n = dfx(k).fe || 0; if (n) k.boost = Math.max(k.boost, .3 * n); }
const DFX0 = { e: 0, f: 1, n: 0, b: 1, sp: 0, tu: 0, fe: 0 }, dfx = k => k.dfx || DFX0, driftMax = k => Math.min(DRIFT_T.length, (k.bike ? 2 : 3) + dfx(k).n), driftTier = k => { let t = 0; const m = driftMax(k); while (t < m && k.charge > DRIFT_T[t]) t++; return t; };
const slideRate = (k, into) => { const e = dfx(k).e, mid = .72 - .22 * e; return into >= 0 ? lerp(mid, 1.34 + .2 * e, into) : lerp(mid, .16 - .3 * e, -into); }; // a steadier slide runs straighter by itself, bites harder when you lean in, and can be held dead straight
const chamberBar = (C, k) => { const mx = driftMax(k); C.style.opacity = k.drift ? 1 : 0; if (!k.drift) return; if (C.children.length !== mx) C.innerHTML = '<i><b></b></i>'.repeat(mx); [...C.children].forEach((e, i) => { const a = i ? DRIFT_T[i - 1] : 0; e.firstChild.style.setProperty('--v', clamp((k.charge - a) / (DRIFT_T[i] - a), 0, 1)); e.firstChild.style.setProperty('--c', DRIFT_C[i + 1]); }); };
const keys = {}, pressed = {}, OPT = { music: .5, sfx: .7, assist: false, shadows: true, autoRune: true };
let renderer, scene, camera, sun, hemi, race = null, clock = 0, camYaw = 0, shake = 0, camFov = 62, dust, skids;
const engine = { ratio: 1 };

function initEngine(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .3, 3000);
  hemi = new THREE.HemisphereLight('#fff', '#888', .8); sun = new THREE.DirectionalLight('#fff', .7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .4; shadowBox(70); scene.add(hemi, sun, sun.target);
  dust = new Particles(); skids = new Skids(); fx.init(); engine.ratio = Math.min(devicePixelRatio || 1, 1.75); resize(); addEventListener('resize', resize);
}
function shadowBox(r) { if (sun.boxR === r) return; sun.boxR = r; Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 420 }); sun.shadow.camera.updateProjectionMatrix(); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(engine.ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

class Particles {
  constructor() { this.n = 620; this.m = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(.5, 0)), keep(new THREE.MeshBasicMaterial()), this.n); this.m.frustumCulled = false; this.p = Array.from({ length: this.n }, () => ({ l: 0 })); this.i = 0; this.o = new THREE.Object3D(); this.c = new THREE.Color(); for (let i = 0; i < this.n; i++) this.m.setColorAt(i, this.c); scene.add(this.m); }
  add(x, y, z, c, s = .5, l = .5, vx = 0, vy = 2, vz = 0, g = 0) { const q = this.p[this.i]; if (race && race.W.tipped) { const w = liftPoint({ x, y, z, vx, vy, vz }); x = w.x; y = w.y; z = w.z; vx = w.vx; vy = w.vy; vz = w.vz; } q.x = x; q.y = y; q.z = z; q.s = s; q.l = q.L = l; q.vx = vx; q.vy = vy; q.vz = vz; q.g = g; this.m.setColorAt(this.i, this.c.set(c)); this.m.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.n; }
  clear() { this.p.forEach(q => { q.l = 0; q.off = false; }); this.update(0); }
  burst(x, y, z, cs, n = 18, sp = 10, s = .8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.add(x, y, z, cs[i % cs.length], s * (.5 + Math.random()), .4 + Math.random() * .6, Math.cos(a) * sp * u, sp * (.3 + Math.random() * .8), Math.sin(a) * sp * u, 18); } }
  update(dt) { this.p.forEach((q, i) => { if (q.l > 0) { q.l -= dt; q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; } else if (q.off) return; q.off = q.l <= 0; this.o.position.set(q.x || 0, q.y || 0, q.z || 0); this.o.rotation.set(i, i + q.l * 4, 0); this.o.scale.setScalar(q.l > 0 ? q.s * Math.min(1, q.l / q.L * 1.6) : 0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
}
class Skids { // tyre marks left by drifting wheels
  constructor() { this.n = 900; this.p = new Float32Array(this.n * 12); this.i = 0; const ix = []; for (let i = 0; i < this.n; i++) { const a = i * 4; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', this.a = new THREE.BufferAttribute(this.p, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ color: '#1a1210', transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7 }))); m.frustumCulled = false; scene.add(m); }
  add(a, b, w) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz); if (l < .01 || l > 4) return; const x = -dz / l * w, z = dx / l * w, o = this.i * 12; const L = [[a[0] + x, a[1], a[2] + z], [a[0] - x, a[1], a[2] - z], [b[0] + x, b[1], b[2] + z], [b[0] - x, b[1], b[2] - z]].flatMap(v => { const w = liftPoint({ x: v[0], y: v[1], z: v[2] }); return [w.x, w.y, w.z]; }); this.p.set(L, o); this.i = (this.i + 1) % this.n; this.a.needsUpdate = true; }
  clear() { this.p.fill(0); this.a.needsUpdate = true; }
}

// ---------- starting and ending
// o: { track, cls, mode: 'race' | 'trial' | 'attract', classic, hand: null | 'me' | 'ai' | 'net', handName, host, grid: [{ id, racer, kart, human, own, name }], ghost, onEnd }
function startRace(o) {
  if (race) stopRace(); const cls = o.roam ? { ...CLASSES[1], name: 'Free roam', pace: 1 } : CLASSES[o.cls], W = buildWorld(o.track, cls.mirror), T = W.T, P = W.P, classic = !!o.classic || o.mode !== 'race', rule = o.siege ? SIEGE : ruleOf(T, classic), twist = o.siege ? {} : twistOf(T, classic); skids.clear(); fx.clear();
  const fog = [T.indoor ? 40 : T.night ? 70 : 110, T.indoor ? 300 : T.night ? 520 : 680]; scene.add(W.G); scene.fog = new THREE.Fog(T.col.fog, ...fog); scene.background = new THREE.Color(T.col.fog); W.sky.material.color.set('#fff');
  hemi.color.set(T.col.amb); hemi.groundColor.set(T.col.gnd); hemi.intensity = T.light[0]; sun.color.set(T.col.sun); sun.intensity = T.light[1];
  race = { o, W, T, P, cls, rule, twist, classic, fog, mode: o.mode, host: o.host !== false, laps: o.laps || (o.siege ? 1 : o.mode === 'attract' ? 999 : lapsOf(T, classic)), karts: [], proj: [], zones: [], t: 0, ht: 0, state: o.mode === 'attract' ? 'race' : o.wait ? 'wait' : 'intro', st: 0, human: null, ranks: [], order: [], rec: [], G: new THREE.Group(), crown: null, koAt: 24, grav: T.gravity || 1 };
  const R = race; R.handOwner = o.handOwner; scene.add(R.G); if (rule.clock) R.gateAdd = P.N * STEP / 6 / cls.speed / (cls.pace || 1) * 1.45; R.pace = cls.pace || 1;
  R.boss = bossOf(o) ? o.boss : null; const grid = R.boss ? [...o.grid.filter(e => e.id !== BOSS_ID), bossEntry(o)].filter(Boolean) : o.grid;
  grid.forEach((e, n) => {
    const r = RACERS[e.racer], kt = KARTS[e.kart], s = q => clamp(r[q] + kt[q], 0, 7) - 3, look = cleanLook(e.look), m = floatFit(makeKart(e.racer, e.kart, look), e.kart, T), off = 7 + n * 4.2, i = ((P.N - Math.round(off / STEP)) % P.N);
    const K = { id: e.id === undefined ? n : e.id, n, racer: e.racer, kart: e.kart, human: !!e.human, owner: e.owner, own: e.own !== false, me: !!e.human && e.own !== false, name: e.name || r.name, r, m, look, bike: !!kt.bike, rough: !!kt.rough, top: cls.speed * (1 + s('spd') * .012) * (e.wet || 1), acc: 19 + s('acc') * 2.5, han: 1 + s('han') * .045, wgt: Math.max(.5, 1 + s('wgt') * .14), idx: i, prog: -Math.round(off / STEP), along: 0, d: 0, v: 0, vy: 0, h: P.th[i], th: P.th[i], ex: 0, ez: 0, steer: 0, ground: true, gy: 0,
      lap: 1, coins: 0, item: twist.start && !classic ? twist.start : null, uses: twist.start ? ITEMS[twist.start].n || 1 : 0, roll: 0, spin: 0, spinA: 0, fall: 0, held: 0, trapT: 0, hookT: 0, drift: 0, charge: 0, dr: 0, tier: 0, air: 0, draft: 0, lapT: [], lapStart: 0, scale: 1, vis: 0, score: 0, hearts: twist.hearts || 3, clock: twist.clock || 25, out: false, done: false, kos: 0,
      lane: (n % 2 ? .4 : -.4), skill: 1 + (Math.random() - .5) * .055, itT: 3, laneT: 0, wrong: 0, in: {}, sk: [null, null], side: e.seat || 0, dev: o.duo ? o.duo.dev[e.seat || 0] : 'any' };
    K.rp = e.rp || 0; if (e.mul) { K.acc *= e.mul.acc; K.han *= e.mul.han; } K.dfx = e.dr || null; for (const q of TM) K[q] = 0; K.draw = 0; const lat = (n % 2 ? 1 : -1) * 4.2, v = W.at(i, lat); K.x = v.x; K.y = v.y; K.z = v.z; K.d = lat; K.gy = v.y; K.cy = undefined;
    K.bub = new THREE.Mesh(GEO.bub || (GEO.bub = keep(new THREE.SphereGeometry(2.5, 18, 12))), MAT.bub || (MAT.bub = keep(new THREE.MeshLambertMaterial({ color: '#8fd4ff', emissive: '#2a6fb0', transparent: true, opacity: .34, depthWrite: false })))); K.bub.position.y = 1.4; K.bub.visible = false; m.g.add(K.bub); K.halo = new THREE.Mesh(GEO.halo || (GEO.halo = keep(new THREE.TorusGeometry(.85, .065, 8, 28))), MAT.halo || (MAT.halo = keep(new THREE.MeshBasicMaterial({ color: '#ffe27a' })))); K.halo.rotation.x = Math.PI / 2 - .6; K.halo.position.y = 3.7; K.halo.visible = false; m.g.add(K.halo);
    const ex = (k, s, x, y, z) => { const q = itemMesh(k); q.scale.setScalar(s); q.position.set(x, y, z); q.visible = false; m.inner.add(q); return q; }; K.ramM = ex('ram', 1.9, 0, .3, 1.5); K.lanceM = ex('lance', 1.15, .95, .5, 2); K.flailM = ex('flail', 1.4, 0, 0, 0); K.chickM = ex('chicken', 1.25, 0, RIG[e.kart].S[0] - .05, RIG[e.kart].S[1]);
    K.iceM = new THREE.Mesh(GEO.iceb || (GEO.iceb = keep(new THREE.BoxGeometry(3, 3.2, 4.2))), MAT.iceb || (MAT.iceb = keep(new THREE.MeshLambertMaterial({ color: '#a9e6ff', emissive: '#2a6f90', transparent: true, opacity: .55 })))); K.iceM.position.y = 1.6; K.iceM.visible = false; m.g.add(K.iceM);
    K.glide = new THREE.Mesh(gliderGeo(m.paint), MAT.vc); K.glide.castShadow = true; K.glide.visible = false; m.inner.add(K.glide); K.rig = new THREE.Group(); K.rig.matrixAutoUpdate = false; K.rig.add(m.g); R.G.add(K.rig); K.wp = new V3(K.x, K.y, K.z); K.hov = 0;
    K.runeM = new THREE.Group(); for (const [a, b, o] of [[1.5, 1.75, .9], [.9, 1, .6], [0, 1.5, .16]]) { const q = new THREE.Mesh(GEO['rune' + a] || (GEO['rune' + a] = keep(new THREE.RingGeometry(a, b, a ? 6 : 24))), MAT['rune' + a] || (MAT['rune' + a] = keep(new THREE.MeshBasicMaterial({ color: '#6fe3ff', transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })))); q.rotation.x = -Math.PI / 2; K.runeM.add(q); } K.runeM.position.y = .12; K.runeM.visible = false; m.g.add(K.runeM);
    K.diveM = new THREE.Mesh(GEO.dive || (GEO.dive = keep(new THREE.SphereGeometry(2.9, 22, 16))), MAT.dive || (MAT.dive = keep(new THREE.MeshPhongMaterial({ color: '#bfefff', emissive: '#1c5a78', shininess: 120, specular: '#ffffff', transparent: true, opacity: .2, depthWrite: false })))); K.diveM.position.y = 1.5; K.diveM.visible = false; m.g.add(K.diveM); R.karts.push(K); if (K.me && !(K.side && R.human)) R.human = K;
  });
  if (R.mode === 'trial') { R.human.item = 'potion3'; R.human.uses = 3; W.boxes.forEach(b => b.t = 1e9); if (o.ghost) { const g = R.ghost = makeKart(o.ghost.r, o.ghost.k); g.g.traverse(q => { if (q.isMesh) { q.castShadow = false; q.material = q.material.clone(); q.material.userData = {}; q.material.transparent = true; q.material.opacity = .35; q.material.depthWrite = false; } }); R.ghostRig = new THREE.Group(); R.ghostRig.matrixAutoUpdate = false; R.ghostRig.add(g.g); R.G.add(R.ghostRig); } }
  if (rule.id === 'crown') { const c = R.crownM = itemMesh('crown'); c.scale.setScalar(1.5); c.visible = false; R.G.add(c); }
  if (R.boss) bossStart(R); R.ranks = R.karts.slice(); R.order = R.karts.slice(); R.focus = R.human || R.karts[0]; camYaw = R.focus.h; if (o.hand) R.hand = new Hand({ local: o.hand === 'me', ai: o.hand === 'ai', name: o.handName || 'The Hand of God', temper: o.temper === undefined ? 1 : o.temper }); if (o.duel) R.duel = { me: 0, hand: 0 }; if (o.final) finalStart(R); if (o.siege) siegeStart(); else setupRelics(); if (R.relics && R.relics.length) R.karts.forEach(k => { const b = k.ballM = new THREE.Group(), c = model('crossbow_1handed', 3); c.rotation.x = 1.45; b.add(c); b.position.set(0, 3.4, .6); b.visible = false; k.m.inner.add(b); });
  mouse.moved = false; if (o.duo) splitStart(R, o); hud.who = null; hud.warn2 = 0;
  if (R.mode === 'attract') R.karts.forEach(k => k.v = 20); Sound.track(T, R.boss || R.final ? 'boss' : R.mode); return R;
}
// Insane speed: the whole race runs at twice the pace, and every lap pushes it on towards three times.
// Time itself is sped up for the carts, so corners are no tighter than usual. There is just less time to think.
const paceOf = k => { if (k.rp) return k.rp; const R = race, b = R.cls.pace; return b ? b + Math.min(1, (k.lap - 1) * (R.laps > 1 && R.laps < 9 ? 1 / (R.laps - 1) : .25)) : 1; };
// things in road space sit in a frame that rolls with the road
const rigUp = o => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.add(o); race.G.add(g); return g; }, rigTo = (g, i, al = 0) => { race.W.rig(i, al, g.matrix); g.matrixWorldNeedsUpdate = true; };
function stopRace() { if (!race) return; fx.clear(); race.W.dispose(); scene.remove(race.G); race.G.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); race = null; }

// ---------- events: things that happen once and that everyone must see
function emit(m) { if (race && race.mode !== 'attract' && Net.racing) Net.send(m); onEvent({ ...m, mine: true }); }
function onEvent(m) {
  const R = race; if (!R) return; const by = i => R.karts.find(k => k.id === i);
  switch (m.t) {
    case 'use': { const k = by(m.id); if (k && ITEMS[m.item]) doUse(k, m.item, !!m.back, m.seed | 0); break; }
    case 'zone': { const z = m.z; if (!z || !ZONES[z.k] || R.zones.length > 260 || ![z.x, z.z].every(Number.isFinite)) break; const n = addZone(z); if (n) n.own = !!m.mine; break; }
    case 'zx': { const n = R.zones.find(z => z.id === m.id); if (n) n.dead = true; break; }
    case 'bounce': { const k = by(m.v); if (k && k.own) hit(k, 'spin', m.by, 'mirror'); break; }
    case 'hit': { const v = by(m.v), k = by(m.by); if (!v) break; if (k && k !== v) { if (m.kind !== 'push') { k.kos++; gain(k, 'hits', 1, 'Hit!'); gain(k, 'style', 40, 'Hit'); } if (R.host && R.crown === v.id && R.t > (R.crownT || 0)) emit({ t: 'crown', id: k.id }); } if (m.by === 'M' && v.me && R.duel && !/push|ice|bless/.test(m.kind)) duelAdd('hand', m.direct ? 20 : 12); if (m.by === 'M' && v.me && R.final && !/push|ice|bless/.test(m.kind)) finalHurt(v); if (m.by === 'M' && R.hand && (R.hand.local || R.hand.ai)) R.hand.onHit(m); hud.hit(v, k, m); hitFx(v, m); break; }
    case 'tw': case 'tu': case 'ts': case 'sgo': case 'sg': siegeEvent(m); break;
    case 'relic': case 'armed': case 'fire': case 'stun': relicEvent(m, by(m.id)); break;
    case 'out': { const k = by(m.id); if (m.next) R.koAt = +m.next; if (k) { if (R.sg && !k.out && R.hand && (R.hand.local || R.hand.ai)) siegeOut(R.hand); knockOut(k); } break; }
    case 'crown': { const k = by(m.id); if (!k) break; if (R.crown !== k.id) { R.crown = k.id; R.crownT = R.t + 2.5; hud.crown(k); if (k.me) Sound.fx('crown'); dust.burst(k.x, k.y + 4, k.z, ['#ffd24a', '#fff'], 16, 9, .6); } break; }
    case 'fin': { const k = by(m.id); if (!k || k.done) break; k.done = true; k.time = +m.time; if (R.sg) { siegeFin(k); break; } k.place = R.karts.filter(q => q.done).length; if (k.own) gain2(k); hud.finish(k); if (k.me) { k.auto = true; k.item = null; k.roll = 0; R.ranks.sort(compareKarts); Sound.fx(k.place <= 3 ? 'win' : 'lose'); if (k.place <= 3) k.m.play('Cheer'); } break; }
    case 'monster': if (!R.monster) R.monster = new Monster(m); break;
    case 'honk': { const k = by(m.id), n = k && k.look[4]; if (n && clock > (k.honkT || 0)) { k.honkT = clock + .5; const f = R.focus, d = f ? Math.hypot(f.x - k.x, f.z - k.z) : 0; if (k.me || d < 80) Sound.fx('horn' + n, k.me ? .8 : .4 * (1 - d / 90)); fx.ring(k, '#fff6da', 6, .35); } break; }
    case 'hanim': if (R.hand && !m.mine && SPELLS[m.k]) { R.hand.anim = /slap|pinch/.test(m.k) ? .9 : .4; R.hand.animK = m.k; } break;
    case 'tier': if (R.hand && !m.mine) R.hand.tier = clamp(m.n | 0, 1, 6); if (R.hand) hud.tier(clamp(m.n | 0, 1, 6)); break;
    case 'end': if (R.state !== 'end' && Array.isArray(m.res)) { if (R.duel && R.human) { const q = m.res.findIndex(r => r.id === R.human.id); R.duel.bonus = m.res[q] && !m.res[q].out ? DUEL_PLACE[q] : 0; R.duel.me += R.duel.bonus; } R.state = 'end'; R.st = R.sg ? 2 : 0; R.res = m.res; R.sgres = m.sg; R.hres = m.hand || (R.hand ? { score: R.hand.score, hits: R.hand.hits, best: R.hand.best, casts: R.hand.casts, name: R.hand.name, tier: R.hand.tier } : null); if (R.sg) hud.big(m.sg && m.sg.win ? 'The road holds' : 'The gate falls'); else if (R.final) { if (!R.final.won) hud.big('The Hand closes'); } else hud.big(R.human ? (m.res.findIndex(q => q.id === R.human.id) === 0 ? 'Victory' : 'Race over') : 'The dust settles'); } break;
  }
}
function gain2(k) { if (race.rule.score === 'gold') k.score += [10, 8, 6, 4, 3, 2, 1, 0][k.place - 1] || 0; }

// ---------- position on track
function locate(k, noProg) {
  const P = race.P, N = P.N; let b = 1e9, bi = k.idx; for (let o = -9; o <= 12; o++) { const i = (k.idx + o + N) % N, x = k.x - P.px[i], z = k.z - P.pz[i], d = x * x + z * z; if (d < b) { b = d; bi = i; } }
  let di = bi - k.idx; if (di > N / 2) di -= N; if (di < -N / 2) di += N; k.idx = bi; if (!noProg) k.prog += di;
  const x = k.x - P.px[bi], z = k.z - P.pz[bi]; k.d = x * P.rx[bi] + z * P.rz[bi]; k.along = x * P.tx[bi] + z * P.tz[bi];
}
function groundY(k) { const P = race.P; let y = P.py[k.idx] + P.slope[k.idx] * k.along; k.onRamp = null; for (const r of race.W.ramps) { let q = k.idx + k.along / STEP - r.i; if (q < -P.N / 2) q += P.N; if (q > -r.len && q <= 0 && Math.abs(k.d) < r.w) { y += (1 + q / r.len) * r.H; k.onRamp = r; } } return y; }

// ---------- one cart, one step
// air tricks: the stick picks which. Up or nothing: a flip. Left or right: a barrel roll. Back: a tailwhip
const TRICKS = ['Flip', 'Barrel roll', 'Barrel roll', 'Tailwhip'], TRICK_C = ['#ffd24a', '#7af0ff', '#7af0ff', '#ff7ad0'];
const trickOf = k => k.aiRate !== undefined ? Math.random() * 4 | 0 : k.in.brake ? 3 : Math.abs(k.in.steer || 0) > .35 ? (k.in.steer > 0 ? 1 : 2) : 0;
const stuck = (k, n) => { const c = TRICK_C[k.tk || 0]; fx.ring(k, c, 4 + n * 2, .45); fx.burst({ x: k.x, y: k.y + .8, z: k.z }, [c, '#ffffff', '#ffd24a'], 10 + n * 8, 10 + n * 3, 1.2); if (k.me) shake = Math.max(shake, .25 + n * .1); };
const TM = ['boost', 'inv', 'star', 'small', 'ward', 'hex', 'trick', 'slow', 'slick', 'freeze', 'giant', 'lance', 'flail', 'magnet', 'chicken', 'trapT', 'mirror', 'phoenix', 'ghostly', 'fire', 'fog', 'graceM'];
function stepKart(k, dt) {
  const R = race, P = R.P, N = P.N, I = k.in, me = k.me && !k.auto, under = P.lvl[k.idx] - k.y, sunk = under > 1.4, G = GRAV * R.grav * (R.evGrav || 1) * (sunk ? .5 : 1), grade = P.slope[k.idx] * Math.cos(angd(k.h, P.th[k.idx])); for (const q of TM) if (k[q] > 0) k[q] -= dt;
  if (k.dizzy > 0) k.dizzy -= dt; if (k.out) { k.v *= Math.exp(-2 * dt); k.drift = 0; k.x += Math.sin(k.th) * k.v * dt; k.z += Math.cos(k.th) * k.v * dt; locate(k); k.y = lerp(k.y, groundY(k) - .0, .2); return; }
  if (k.roll > 0) { k.roll -= dt; if (k.roll <= 0) { k.item = pickItem(k); k.uses = ITEMS[k.item].n || 1; k.itT = 1.5 + Math.random() * 6; if (me) { Sound.fx('got'); hud.got(k.item); } } }
  if (k.held > 0) { k.held -= dt; k.v = 0; k.drift = 0; k.spinA += dt * 3; k.y = lerp(k.y, k.gy + 15, Math.min(1, 4 * dt)); if (k.held <= 0) { k.vy = 0; k.ground = false; k.inv = 2; k.spinA = 0; } return; }
  if (k.fall > 0) { k.fall -= dt; k.vy -= G * dt; k.y += k.vy * dt; if (k.fall <= 0) { const i = (k.idx + N - 2) % N, v = R.W.at(i, 0); Object.assign(k, { x: v.x, z: v.z, y: v.y + 9, vy: 0, v: 0, h: P.th[i], th: P.th[i], ex: 0, ez: 0, inv: 2.5, ground: false, gliding: false, boost: 0, ram: 0 }); k.coins = Math.max(0, k.coins - 3); } return; }
  if (!k.shot && R.state !== 'intro') for (const c of P.cans) { const q = (k.idx - c.a + N) % N; if (q < c.L) { k.shot = { c, s: q * STEP, load: q < 6 ? c.warp ? .05 : .5 : 0 }; k.ram = 0; k.drift = 0; k.spin = 0; k.spinA = 0; k.trapT = 0; k.freeze = 0; if (me && q < 6) Sound.fx('tick'); } }
  if (k.shot) return flyShot(k, dt);
  if (k.ram > 0) { k.ram -= dt; if (k.ram <= 0) { k.boost = .6; k.inv = 1; } }
  const go = R.state === 'race', strong = k.star > 0 || k.ram > 0, fast = k.boost > 0 || strong, off = Math.abs(k.d) > P.hw && k.ground && !fast && !(k.ghostly > 0), ctl = go && k.spin <= 0 && !(k.trapT > 0) && !(k.freeze > 0);
  let top = k.top * (1 + k.coins * .006) * tucked(k, dt); if (!me) top *= k.rb || 1; if (k.small > 0) top *= .74; if (k.chicken > 0) top *= .66; if (k.giant > 0) top *= 1.08; if (k.star > 0) top *= 1.16; if (off) top *= k.rough ? .82 : .58; if (k.ground && !strong) top *= 1 - clamp(grade * .5, -.2, .17); if (sunk) top *= .94; else if (under > .2 && !fast) top *= .9; if (R.crown === k.id) top *= .89; if (k.lance > 0) top *= 1.1; if (k.slow > 0) top *= .62; if (R.ev === 'tail') top *= 1.1; if (k.boost > 0) top *= 1.34; if (k.ram > 0) top = R.cls.speed * 1.62;
  if (k.trapT > 0) k.v *= Math.exp(-14 * dt);
  if (k.hookT > 0) { k.hookT -= dt; const o = R.karts.find(q => q.id === k.hookTo); if (o) { const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz); if (d < 5 || d > 150) k.hookT = 0; else { k.ex += dx / d * 60 * dt; k.ez += dz / d * 60 * dt; } } }
  if (k.spin > 0) { k.spin -= dt; k.spinA += dt * 12.5; k.v *= Math.exp(-2.2 * dt); k.drift = 0; if (k.spin <= 0) k.spinA = 0; }
  else if (ctl) {
    if (k.stall > 0) { k.stall -= dt; k.v *= Math.exp(-6 * dt); if (Math.random() < dt * 9) dust.add(k.x - Math.sin(k.h) * 1.4, k.y + .8, k.z - Math.cos(k.h) * 1.4, '#55504a', .9, .9, 0, 2, 0, -1); }
    else if (I.gas || k.boost > 0 || k.ram > 0) { if (k.v < top) k.v += (k.boost > 0 || k.ram > 0 ? Math.max(20, (top - k.v) * 5) : k.acc * (1.15 - .75 * k.v / top)) * dt; }
    else if (!I.brake) k.v -= k.v * .55 * dt;
    if (I.brake && !(k.ram > 0)) { if (k.v > .5) k.v -= 42 * dt; else k.v = Math.max(-13, k.v - 18 * dt); }
    if (k.v > top) k.v -= (k.v - top) * (off || k.slow > 0 ? 3.2 : 1.6) * dt;
  } else if (R.state === 'end') k.v *= Math.exp(-.8 * dt);
  const raw = ctl ? I.steer || 0 : 0; k.steer = lerp(k.steer, raw, 1 - Math.exp(-10 * dt)); const sp = clamp(k.v / 13, -1, 1);

  // Drifting. Space hops; keep holding Space and steer, and the cart locks into a slide that way.
  // Steer into the bend to tighten the slide, away to widen it. The nose swings out about 30 degrees. The line the cart travels always
  // follows the steering, the body just swings out, so it never spins away from you.
  if (I.hop && k.ground && ctl && !(k.ram > 0)) { k.vy = 4.4 * Math.sqrt(R.grav); k.ground = false; k.hopped = true; k.armed = true; if (me) Sound.fx('hop'); }
  if (I.hop && !k.ground && k.canTrick && k.trick <= 0) { k.trick = .6; k.tk = trickOf(k); k.tricked = (k.tricked || 0) + 1; if (!k.gliding) k.canTrick = false; gain(k, 'style', 80, TRICKS[k.tk]); if (me) Sound.fx('trick'); }
  if (!I.drift) k.armed = false;
  if (!k.drift && k.armed && k.ground && ctl && Math.abs(raw) > .2 && k.v > 15) { k.drift = Math.sign(raw); k.charge = 0; k.tier = 0; k.dr = k.steer * .85 * k.han; k.kick = .16; if (me) Sound.fx('skid'); }
  let rate;
  if (k.drift) {
    const into = raw * k.drift, stop = !I.drift || !ctl || k.v < 12 || (off && k.v < 20);
    if (stop) { if (k.tier && ctl && !I.brake) { k.boost = Math.max(k.boost, DRIFT_B[k.tier - 1] * dfx(k).b); gain(k, 'style', [40, 90, 180, 240, 300, 380][k.tier - 1], ['Drift', 'Great drift', 'Perfect drift', 'Royal drift', 'Heroic drift', 'Drift of legend'][k.tier - 1]); if (me) Sound.fx('boost'); dust.burst(k.x, k.y + .6, k.z, [DRIFT_C[k.tier], '#fff'], 10, 9, .6); fx.ring(k, DRIFT_C[k.tier], 3 + k.tier * 2, .35); } k.drift = 0; k.charge = 0; k.tier = 0; k.armed = false; rate = k.steer * sp * 1.5 * k.han; }
    else {
      const want = k.drift * slideRate(k, into) * k.han * (k.bike ? 1.08 : 1); k.dr = lerp(k.dr, want, 1 - Math.exp(-5 * dt)); rate = k.dr; k.v *= Math.exp(-.045 * dt);
      if (k.ground) { k.charge += dt * (1 + Math.max(0, into) * .45) * (k.bike ? 1.12 : 1) * dfx(k).f; const t = driftTier(k); if (t > k.tier) { k.tier = t; if (me) Sound.fx('tier' + Math.min(3, t)); dust.burst(k.x - Math.sin(k.h) * 1.4, k.y + .4, k.z - Math.cos(k.h) * 1.4, [DRIFT_C[t], '#fff'], 14, 8, .6); } }
      if (k.kick > 0) { k.kick -= dt; const i = k.idx; const kq = 4 * (1 - .75 * dfx(k).e); k.x -= Math.cos(k.h) * -k.drift * kq * dt; k.z += Math.sin(k.h) * -k.drift * kq * dt; }
    }
  } else rate = k.steer * sp * 1.5 * k.han * (1 - .12 * Math.min(1, k.v / 60));
  if (k.aiRate !== undefined) rate = ctl ? k.aiRate * (k.dizzy > 0 ? -.35 + Math.sin(clock * 5) * .7 : 1) : 0;
  if (k.spin <= 0 && !(k.ram > 0)) k.h -= rate * (k.ground ? 1 : k.gliding ? .8 : .55) * dt;
  const grip = k.freeze > 0 ? .3 : k.drift ? Math.max(8, R.T.grip) + 7 * dfx(k).e : k.slick > 0 ? 1.8 : R.T.grip; k.th += angd(k.th, k.h) * Math.min(1, grip * dt);
  if (k.ram > 0) { const t = (k.idx + 9) % N; k.h += angd(k.h, Math.atan2(P.px[t] - k.x, P.pz[t] - k.z)) * Math.min(1, 9 * dt); k.th = k.h; }
  const dc = Math.exp(-3.5 * dt); k.ex *= dc; k.ez *= dc; k.x += (Math.sin(k.th) * k.v + k.ex) * dt; k.z += (Math.cos(k.th) * k.v + k.ez) * dt; locate(k);
  // walls
  const lim = P.edge - 1.5; if (Math.abs(k.d) > lim && !(P.open[k.idx] && !(k.ram > 0) && !(R.hand && k.lastM && R.t - k.lastM < 1.6))) {
    const s = Math.sign(k.d), o = k.d - s * lim, i = k.idx; k.x -= P.rx[i] * o; k.z -= P.rz[i] * o; k.d = s * lim; const out = (Math.sin(k.th) * P.rx[i] + Math.cos(k.th) * P.rz[i]) * s * Math.sign(k.v || 1);
    if (out > 0) { if (out > .25 && k.v > 14) { if (me) { Sound.fx('bump'); shake = Math.max(shake, out * .6); } k.drift = 0; k.charge = 0; k.tier = 0; dust.burst(k.x, k.y + 1, k.z, ['#ffd36b', '#fff'], 5, 7, .4); } k.v *= 1 - Math.min(.6, out * 15.6 * dt); const f = P.th[i] + (Math.cos(angd(k.h, P.th[i])) < 0 ? Math.PI : 0); k.h += angd(k.h, f) * Math.min(1, 5 * dt); k.th = k.h; k.ex -= P.rx[i] * s * 2; k.ez -= P.rz[i] * s * 2; } }
  // height
  const was = k.onRamp, gy = groundY(k); k.gy = gy; const over = P.open[k.idx] && Math.abs(k.d) > P.edge + .3;
  if (was && !k.onRamp && k.ground && k.v > 12 && gy < k.y - .5) { k.ground = false; k.gliding = !!was.glide; k.vy = (was.glide ? 13 : clamp(k.v * .2, 6, 10.5)) * Math.sqrt(R.grav); k.canTrick = true; if (me) Sound.fx('jump'); }
  if (k.ground && !over && !k.onRamp && !sunk && k.v > 22 && grade > .05 && Math.abs(P.roll[k.idx]) < .35) { const i = k.idx, bend = (P.slope[(i + N - 2) % N] - P.slope[(i + 6) % N]) / (8 * STEP); if (bend * k.v * k.v > G * 1.02) { k.ground = false; k.canTrick = true; k.vy = Math.min(grade * k.v * .9 + 1, 15 * Math.sqrt(R.grav)); if (me) Sound.fx('jump', .5); } }
  if (k.ground && !over) { k.y = gy; k.vy = 0; }
  else { if (P.tun[k.idx] && k.y > P.py[k.idx] + 8) { k.y = P.py[k.idx] + 8; k.vy = Math.min(0, k.vy); } k.ground = false; k.vy -= (k.gliding ? (k.vy > 0 ? 15 : 8) * R.grav * (R.evGrav || 1) : G) * dt; k.y += k.vy * dt; k.air += dt;
    if (!over && k.y <= gy) { k.y = gy; k.ground = true; if (k.air > .5) { for (let i = 0; i < 6; i++) dust.add(k.x, k.y + .3, k.z, R.T.col.road2, .7, .4, (Math.random() - .5) * 9, 2, (Math.random() - .5) * 9); fx.ring(k, R.T.col.edge, 5, .4); if (me) { Sound.fx('land'); shake = Math.max(shake, Math.min(.5, k.air * .25)); } if (k.air > .9) gain(k, 'style', k.air * 35, 'Air time'); sprung(k); } if (k.tricked) { k.boost = Math.max(k.boost, .7 + .25 * k.tricked); if (k.tricked > 1) gain(k, 'style', 60 * k.tricked, 'Combo x' + k.tricked); stuck(k, k.tricked); k.tricked = 0; if (me) Sound.fx('boost'); } k.gliding = false; k.canTrick = false; k.air = 0; k.vy = 0; }
    if (over && k.y < gy - 5) { k.fall = 1.3; k.drift = 0; k.spin = 0; k.spinA = 0; const M = R.hand && k.lastM && R.t - k.lastM < 4; if (!M) loseHeart(k); if (!M && R.rule.score === 'gold') k.score = Math.max(0, k.score - 3); if (R.hand && k.lastM && R.t - k.lastM < 4) emit({ t: 'hit', v: k.id, by: 'M', kind: 'blast' }); if (me) Sound.fx('fall'); if (R.T.lava) dust.burst(k.x, R.T.seaY, k.z, ['#ffb52e', '#ff5a1a'], 20, 14, 1.2); } }
  const lap = Math.floor((k.prog + .001) / N) + 1; if (lap > k.lap && !k.done) { k.lapT.push(R.t - k.lapStart); k.lapStart = R.t; k.lap = lap; if (lap > R.laps) { if (R.mode !== 'attract') emit({ t: 'fin', id: k.id, time: R.t }); } else if (me && R.laps < 90) { Sound.fx('lap'); hud.lap(k); } }
  pickups(k);
  if (k.fire > 0 && Math.random() < .5) { const a = k.h + (Math.random() - .5) * .5; dust.add(k.x + Math.sin(k.h) * 2.6, k.y + 1.2, k.z + Math.cos(k.h) * 2.6, Math.random() < .5 ? '#ff8a2a' : '#ffd24a', 1.5, .4, Math.sin(a) * (k.v + 26), 1, Math.cos(a) * (k.v + 26)); }
  if (k.ghostly <= 0 || k.ghostly === undefined) for (const h of R.W.haz) { let q = k.idx - h.i; if (q > N / 2) q -= N; if (q < -N / 2) q += N; if (Math.abs(q) > 12) continue; const r = h.test(k, q * STEP + k.along); if (r) hit(k, r, undefined, h.second ? 'soft' : h.k); }
}
// Fired from a cannon: the cart follows the arc over the canyon, and steering slides it sideways through the rings.
function flyShot(k, dt) {
  const R = race, P = R.P, N = P.N, S = k.shot, c = S.c, me = k.me && !k.auto, I = k.in; k.hookT = 0; k.ex = k.ez = 0; k.steer = lerp(k.steer, I.steer || 0, 1 - Math.exp(-8 * dt));
  if (S.load > 0) { S.load -= dt; const i = (c.a + 1) % N, v = R.W.at(i, 0), e = 1 - Math.exp(-12 * dt); k.x = lerp(k.x, v.x, e); k.z = lerp(k.z, v.z, e); k.y = lerp(k.y, c.ya + .6, e); k.h += angd(k.h, P.th[i]) * e; k.th = k.h; k.v *= Math.exp(-6 * dt); locate(k); k.ground = true; k.gy = k.y; S.s = 4; S.d = 0; if (S.load <= 0) { if (!c.warp) fx.ring({ x: k.x, y: k.y + 4, z: k.z }, '#ffd24a', 16, .5); const m = R.W.arc(c, c.warp ? 1 : 9); fx.burst(m, c.warp ? ['#c08aff', '#7fe8ff', '#fff'] : ['#ff8a2a', '#ffd24a', '#fff'], 46, 26, 2.6); if (!c.warp) for (let n = 0; n < 16; n++) dust.add(m.x, m.y, m.z, n % 2 ? '#e8e4dc' : '#8d867c', 1.6, 1.4, rnd1() * 22, 3 + Math.random() * 6, rnd1() * 22, 2); if (c.warp) { S.s = (c.L - 3) * STEP; fx.ring({ x: k.x, y: k.y + 3, z: k.z }, '#c08aff', 14, .4); } k.trick = c.warp ? 0 : .6; k.air = 0; near3(m, c.warp ? 'crown' : 'boom', me ? 1 : .6); if (me) { shake = Math.max(shake, 1); rumble(k.dev, 1); } } return; }
  const v = R.cls.speed * 1.75 * (k.boost > 0 ? 1.1 : 1), was = k.y; if (S.d === undefined) S.d = k.d; S.s += v * dt; S.d = clamp(S.d + k.steer * 15 * dt, -P.hw * .9, P.hw * .9); const f = S.s / STEP, p = R.W.arc(c, f, S.d), ni = (c.a + Math.min(c.L, Math.floor(f))) % N; let di = ni - k.idx; if (di > N / 2) di -= N; if (di < -N / 2) di += N; k.prog += di; k.idx = ni; k.along = 0; k.d = S.d; k.x = p.x; k.y = p.y; k.z = p.z; k.vy = clamp((k.y - was) / Math.max(dt, .001), -40, 40); k.v = v; k.h += angd(k.h, P.th[ni]) * Math.min(1, 8 * dt); k.th = k.h; k.gy = k.y; k.ground = false; k.canTrick = true; k.air += dt; k.gliding = f > c.L * .55;
  if (I.hop && k.trick <= 0) { k.trick = .6; k.tk = trickOf(k); k.tricked = Math.min(3, (k.tricked || 0) + 1); gain(k, 'style', 80, TRICKS[k.tk]); if (me) Sound.fx('trick'); }
  pickups(k); if (f >= c.L) { k.shot = null; k.gliding = false; k.vy = -8; k.y = c.yb + .8; k.v = R.cls.speed * 1.2; locate(k); if (me) Sound.fx('jump'); }
}
function loseHeart(k) { if (race.rule.hearts && race.state === 'race' && !k.done) { k.hearts--; if (k.me) hud.heart(); if (k.hearts <= 0) emit({ t: 'out', id: k.id }); } }
function pickups(k) { // coins, chests and boost runes. Shown for everyone, counted only by the owner.
  const R = race, me = k.me && !k.auto; if (k.out) return; if (k.ground || k.y < k.gy + 2) for (const p of R.W.pads) if (Math.abs(p.i - k.idx) < 3 && Math.abs(p.d - k.d) < 4.4 && k.boost < .9) { k.boost = 1; if (me) Sound.fx('boost'); }
  if (k.y > k.gy + 3.5) return; const cr = k.magnet > 0 ? 15 : 2.6;
  for (const c of R.W.coins) if (c.t <= 0 && Math.abs(c.i - k.idx) < (k.magnet > 0 ? 9 : 3) && Math.hypot(c.x - k.x, c.z - k.z) < cr) { c.t = R.rule.score === 'gold' ? .5 : 9; if (k.own) { const cv = R.ev === 'coins' ? 2 : 1; k.coins = Math.min(10, k.coins + cv); gain(k, 'gold', cv); } if (me) Sound.fx('coin'); }
  for (const b of R.W.boxes) if (b.t <= 0 && Math.abs(b.i - k.idx) < 3 && Math.hypot(b.x - k.x, b.z - k.z) < 2.9) { b.t = 2.2; dust.burst(b.x, b.y + 1, b.z, ['#ffd24a', '#fff2b0', '#b5702e'], 10, 8, .5); if (me) Sound.fx('chest'); if (k.own && !k.item && k.roll <= 0 && !k.done) k.roll = me ? 1.4 : 1; }
}

// The Hand of God delays riders. It never costs hearts, coins, gold or clock time, and leaves them a few seconds of peace.
function stagger(k, kind) {
  const held = kind === 'pinch' ? .9 : 0, stun = held || (kind === 'blast' ? .8 : kind === 'trap' ? .9 : .55); k.drift = 0; k.tier = 0; k.boost = 0; k.graceM = stun + (race.sg ? .8 : race.final ? 3.2 : 5); k.inv = stun + (race.sg ? .3 : .6); k.clock += stun + .8; if (k.me) { Sound.fx('hit'); shake = Math.max(shake, .7); rumble(k.dev, .7); }
  if (kind === 'trap') k.trapT = stun; else if (held) k.held = held; else { k.spin = stun; k.spinA = 0; k.v *= kind === 'blast' ? .5 : .62; if (kind === 'blast' && !race.P.open[k.idx]) { k.vy = 6 * Math.sqrt(race.grav); k.ground = false; k.gliding = false; } } return true;
}
function hit(k, kind, by, what, direct, cast) { // only ever called for carts this machine owns
  if (!k.own || k.star > 0 || k.ram > 0 || k.ghostly > 0 || k.inv > 0 || k.fall > 0 || k.held > 0 || k.out || k.done || k.shot || race.state === 'end') return false; if (by === 'M' && (k.graceM > 0 || race.P.tun[k.idx])) return false; if (k.giant > 0 && kind !== 'blast' && kind !== 'pinch') return false;
  if (k.mirror > 0) { k.inv = .5; if (typeof by !== 'undefined' && by !== 'M') emit({ t: 'bounce', v: by, by: k.id }); Sound.fx('ward', .7); dust.burst(k.x, k.y + 1.5, k.z, ['#d8f4ff', '#fff'], 14, 9, .5); return false; }
  if (k.ward > 0) { k.ward = 0; k.inv = .8; if (k.me) Sound.fx('ward'); dust.burst(k.x, k.y + 1.5, k.z, ['#8fd4ff', '#fff'], 14, 9, .5); return false; }
  if (k.phoenix > 0) { k.phoenix = 0; k.inv = 1.5; k.boost = 2; if (k.me) { Sound.fx('crown'); hud.toast('Risen from the ashes'); } dust.burst(k.x, k.y + 1, k.z, ['#ff7a1f', '#ffd84a'], 24, 12, .9); return false; }
  if (by === 'M') k.lastM = race.t; emit({ t: 'hit', v: k.id, by, kind, k: what, direct: !!direct, c: cast }); if (by === 'M') { if (race.sg && siegeHurt(k, what, cast)) return true; return stagger(k, kind); } if (what !== 'soft' && !(what === 'rock' && by === undefined)) loseHeart(k); if (k.out) return true;
  k.drift = 0; k.tier = 0; k.boost = 0; const lost = Math.min(3, k.coins); k.coins -= lost; if (race.rule.score === 'gold') k.score = Math.max(0, k.score - 3); for (let i = 0; i < lost; i++) dust.add(k.x, k.y + 2, k.z, '#ffcf3f', .6, .9, (Math.random() - .5) * 8, 9, (Math.random() - .5) * 8, 20); if (k.me) { Sound.fx('hit'); shake = Math.max(shake, 1); rumble(k.dev, 1); }
  if (kind === 'trap') { k.trapT = 1.8; k.inv = 3; return true; } if (kind === 'freeze') { k.freeze = 1.8; k.inv = 3; return true; } if (kind === 'pinch') { k.held = 1.5; return true; }
  k.spin = kind === 'blast' ? 1.5 : 1.05; k.spinA = 0; k.v *= .35; k.inv = k.spin + 1.6; if (kind === 'blast') { k.vy = 10 * Math.sqrt(race.grav); k.ground = false; k.gliding = false; } return true;
}

// ---------- AI riders
function think(k, dt) {
  const R = race, P = R.P, N = P.N, I = k.in, hum = R.human || R.karts.find(q => q.human); I.gas = true; I.brake = false; I.hop = false; I.drift = false;
  let rb = R.cls.ai * k.skill; if (hum && !hum.done && !hum.out && k !== hum) { const gap = (hum.prog - k.prog) * STEP; rb *= 1 + clamp(gap / 1500, -.08, .045); } if (k.done) rb *= .8; k.rb = rb; if (k.boss && hum && !k.done) k.rb = R.cls.ai * clamp(1.02 + (hum.prog - k.prog) * STEP / 240, .8, 1.2); // a boss keeps close, whichever side of you it is
  const look = 7 + k.v * .22 | 0; let c = 0; for (let i = 6; i < 34; i += 4) c += P.curv[(k.idx + i) % N]; c /= 7; k.laneT -= dt; if (k.laneT < 0) { k.laneT = 1.5 + Math.random() * 3; k.wander = (Math.random() - .5) * .9; k.dodge = Math.random() < .8; }
  let lane = clamp(c * 26, -.6, .6) + k.wander * .6, W = R.W, near = 99; const ahead = i => { let q = i - k.idx; if (q < 0) q += N; return q; }, pass = (d, w) => { if (Math.abs(d - lane * P.hw) < w) lane = clamp((d + (d > 0 ? -w - 1 : w + 1)) / P.hw, -.85, .85); };
  if (R.rule.score === 'gold') for (const x of W.coins) { const q = ahead(x.i); if (q > 2 && q < 24 && x.t <= 0 && q < near) { near = q; lane = x.d / P.hw; } }
  if (!k.item && k.roll <= 0) { let b; for (const x of W.boxes) { const q = ahead(x.i); if (q > 2 && q < 34 && x.t <= .4) { const s = Math.abs(x.d - k.d - ((k.n % 4) - 1.5) * 2); if (!b || s < b.s) b = { s, l: x.d / P.hw }; } } if (b) lane = b.l; }
  for (const x of W.pads) { const q = ahead(x.i); if (q > 2 && q < 30) lane = x.d / P.hw + k.wander * .25; } for (const x of W.gates) { const q = ahead(x.i); if (q > 0 && q < 34) lane = x.d / P.hw + k.wander * .2; }
  for (const h of W.haz) { const q = ahead(h.i); if (q > 0 && q < 22 && k.dodge) { if (h.k === 'quintain') lane = (k.d > 0 ? 1 : -1) * 9.6 / P.hw; else if (h.safe !== undefined) lane = h.safe / P.hw; else if (!h.free) pass(h.d, (h.r || 3) + 1.4); } }
  if (R.rule.score === 'hits' && (k.lance > 0 || k.flail > 0 || k.fire > 0)) { let b, bd = 45; for (const o of R.karts) if (o !== k && !o.out && !(o.inv > 0)) { const q = ahead(o.idx) * STEP; if (q > 3 && q < bd) { bd = q; b = o; } } if (b) lane = b.d / P.hw; }
  if (R.sg) for (const t of R.sg.tw) if (TOWERS[t.k].road && k.dodge) { const q = ahead(t.i); if (q > 0 && q < 16) pass(t.hz ? t.hz.d : t.d, t.hz ? 4.5 : TOWERS[t.k].r + 1.5); }
  if (R.relics) for (const r of R.relics) if (r.got === null) { const q = ahead(r.i); if (q > 2 && q < 32 && (k.n + R.relics.indexOf(r)) % 3 === 0) lane = r.d / P.hw; }
  for (const z of R.zones) if ((z.D.avoid || z.t < z.delay) && z.D.fx !== 'bless' && k.dodge && z.k !== 'wave') { const q = ahead(z.idx); if (q > 0 && q < 17) pass(z.d, z.r + 1.6); }
  for (let i = 0; i < 24; i += 4) if (P.open[(k.idx + i) % N]) { lane = clamp(lane, -.42, .42); break; } if (k.gliding || !k.ground) lane = clamp(lane, -.3, .3);
  k.lane = lerp(k.lane, clamp(lane, -1, 1), Math.min(1, 2.4 * dt)); const i = (k.idx + look) % N, tx = P.px[i] + P.rx[i] * k.lane * P.hw, tz = P.pz[i] + P.rz[i] * k.lane * P.hw, df = angd(k.h, Math.atan2(tx - k.x, tz - k.z)), mx = 2.15 * k.han;
  k.aiRate = clamp(-df * 3.4, -mx, mx) * clamp(k.v / 13, -1, 1); I.steer = clamp(-df * 2.4, -1, 1); if (Math.abs(df) > .75 && k.v > 26) I.brake = true;
  const bend = Math.abs(c) > .012 && k.v > 24 && k.ground; if (bend) { k.aiD = (k.aiD || 0) + dt; k.visD = Math.sign(c); } else { if (k.aiD > 1.1 && k.ground) { k.boost = Math.max(k.boost, k.aiD > 2.2 ? .9 : .55); gain(k, 'style', k.aiD > 2.2 ? 90 : 40); } k.aiD = 0; k.visD = 0; }
  if (k.canTrick && k.trick <= 0 && Math.random() < dt * 1.6) I.hop = true;
  if (R.state === 'race' && !k.out && Math.abs(k.v) < 4 && k.spin <= 0 && k.fall <= 0 && !(k.trapT > 0) && !(k.freeze > 0) && !(k.held > 0)) { k.stuck = (k.stuck || 0) + dt; if (k.stuck > 2.5) { k.fall = .05; k.stuck = 0; } } else k.stuck = 0;
  if (k.done || k.out || k.human || R.state !== 'race') return;
  if (k.item) { k.itT -= dt; if (k.itT < 0) { const b = ITEMS[k.item].use || k.item, r = R.order.indexOf(k), f = R.order[r - 1], gF = f ? (f.prog - k.prog) * STEP : 999, bk = R.order[r + 1], gB = bk ? (k.prog - bk.prog) * STEP : 999, late = k.itT < -8; let go = true, back = false;
    const pw = ITEMS[b].only && ITEMS[b].when; if (pw) { go = late || (pw === 'ahead' ? gF < 130 : pw === 'drop' ? gB < 35 : pw === 'near' ? Math.min(gF, gB) < 22 : true); } else if (b === 'potion') go = Math.abs(c) < .01 || Math.abs(k.d) > P.hw; else if (/^(shield|volley|fire|tornado|tide)$/.test(b)) { if (gF < (b === 'fire' ? 16 : 45)) go = Math.abs(df) < .15; else if (gB < 22 && b === 'shield') back = true; else go = late; } else if (/^(slime|caltrops|trap|tar|decoy|wall|vines)$/.test(b)) go = gB < 35 || late; else if (/^(arrow|wand|hook|swap|bubble|kraken|meteors|bees|voidorb)$/.test(b)) go = gF < 120 || late; else if (/^(bomb|frost)$/.test(b)) { if (gF > 12 && gF < 60) go = true; else if (gB < 20) back = true; else go = late; } else if (/^(gale|drum)$/.test(b)) go = Math.min(gF, gB) < 24 || late; else if (b === 'ram') go = r > 2 || late; else if (b === 'lance' || b === 'flail') go = gF < 70 || gB < 12 || late;
    if (go) { useItem(k, back); k.itT = k.item ? 1 + Math.random() * 2 : 0; } } }
}
function readPlayer(k) {
  const I = k.in, q = input(k.dev); Object.assign(I, { gas: q.gas, brake: q.brake, steer: k.dizzy > 0 ? -q.steer : q.steer, drift: q.drift, hop: q.hop });
  if (q.use && race.state === 'race') { if (k.item) useItem(k, q.back); else if (k.roll > 0 && k.roll < 1) k.roll = .01; }
  if (q.fire && k.arm > 0) fireBallista(k); if (q.honk && k.look[4] && clock > (k.honkT || 0)) emit({ t: 'honk', id: k.id });
  if (OPT.assist) { const P = race.P, a = (k.idx + 8) % P.N, lim = P.hw * .8; if (Math.abs(k.d) > lim && !k.drift) { const df = angd(k.h, Math.atan2(P.px[a] - k.x, P.pz[a] - k.z)); I.steer = clamp(I.steer * .35 - df * 2, -1, 1); } }
}

// ---------- online: each machine runs its own carts and shares where they are
const BITS = [...TM, 'ram', 'spin', 'fall', 'held'], r2 = v => Math.round(v * 100) / 100;
function packKarts() { return race.karts.filter(k => k.own).map(k => { let m = 0; BITS.forEach((b, i) => { if (k[b] > 0) m |= 1 << i; }); if (k.ground) m |= 1 << 26; if (k.gliding) m |= 1 << 27; m |= (k.tk || 0) << 28; return [k.id, r2(k.x), r2(k.y), r2(k.z), r2(k.h), r2(k.th), r2(k.v), r2(k.steer), k.drift || (k.aiRate !== undefined ? k.visD || 0 : 0), k.aiRate !== undefined ? (k.aiD > 2.2 ? 2 : k.aiD > 1.1 ? 1 : 0) : k.tier, m, k.prog, r2(k.score), k.hearts, k.coins, r2(k.clock), k.item ? ITEMK.indexOf(k.item) + 1 : 0, k.lap]; }); }
function unpackKarts(L, from) { if (!race || !Array.isArray(L)) return; for (const a of L.slice(0, 12)) { if (!Array.isArray(a) || !a.every(Number.isFinite)) continue; const k = race.karts.find(q => q.id === a[0]); if (!k || k.own || (from && k.owner && k.owner !== from)) continue; const N = race.P.N; k.net = { x: a[1], y: a[2], z: a[3], h: a[4], th: a[5], v: a[6], at: clock }; k.steer = a[7]; k.ndrift = Math.sign(a[8]); k.tier = clamp(a[9] | 0, 0, 3); BITS.forEach((b, i) => { const on = a[10] >> i & 1; k[b] = on ? Math.max(.3, b === 'ward' || b === 'mirror' ? 3 : .3) : 0; }); k.ground = !!(a[10] >> 26 & 1); k.gliding = !!(a[10] >> 27 & 1); k.tk = a[10] >> 28 & 3; k.prog = a[11]; k.score = a[12]; k.hearts = a[13]; k.coins = a[14]; k.clock = a[15]; k.hasItem = a[16]; k.lap = a[17]; const i = ((Math.round(k.prog) % N) + N) % N; if (Math.abs(i - k.idx) > 12 && Math.abs(i - k.idx) < N - 12) k.idx = i; } }
function stepRemote(k, dt) {
  if (k.out) return; const n = k.net; if (n) { if (clock - n.at < 1) { n.x += Math.sin(n.th) * n.v * dt * (k.pace || 1); n.z += Math.cos(n.th) * n.v * dt * (k.pace || 1); } const far = Math.hypot(n.x - k.x, n.z - k.z) > 25, e = far ? 1 : 1 - Math.exp(-12 * dt); k.x = lerp(k.x, n.x, e); k.y = lerp(k.y, n.y, far ? 1 : 1 - Math.exp(-14 * dt)); k.z = lerp(k.z, n.z, e); k.h += angd(k.h, n.h) * (far ? 1 : 1 - Math.exp(-12 * dt)); k.th = n.th; k.v = n.v; }
  locate(k, 1); k.gy = groundY(k); if (k.spin > 0) k.spinA += dt * 12.5; else if (k.held > 0) k.spinA += dt * 3; else k.spinA = 0; pickups(k);
}

// ---------- world step
// starts: press the gas as the 2 turns to 1; press it during the 3 and the engine floods
function stepRace(dt) {
  const R = race, H = R.human; R.st += dt;
  if (R.state === 'intro') { const skip = (pressed.Space || pressed.Enter || mouse.click || padAny(0) || padAny(9)) && R.st > .4 && !Net.on; if (R.warm < 4) R.st = 0; if (R.st > introLen(R) || skip) { if (R.sg) { R.state = 'race'; R.st = 0; if (H) camYaw = H.h; hud.intro(false); Sound.start(); if (R.hand && R.hand.local) R.hand.zoom = 110; } else { R.state = 'count'; R.st = 0; R.cd = 4; if (H) camYaw = H.h; hud.intro(false); } } }
  else if (R.state === 'count') { const c = Math.ceil(3.4 - R.st); if (c !== R.cd && c > 0 && c < 4) { R.cd = c; hud.count(c); Sound.fx('tick'); } const M = R.karts.filter(k => k.me); for (const q of M) { q.rev = input(q.dev).gas ? (q.rev || 0) + dt : 0; if (q.rev > 0 && Math.random() < dt * (q.rev > 1.5 ? 14 : 6)) dust.add(q.x - Math.sin(q.h) * 1.4, q.y + .6, q.z - Math.cos(q.h) * 1.4, q.rev > 1.5 ? '#3a3632' : '#b8b0a4', .6, .6, 0, 1.5, 0, -1); } if (R.st >= 3.4) { R.state = 'race'; hud.count(0); Sound.fx('go'); Sound.start(); for (const q of M) { if (q.rev > 1.9) { q.stall = 1.1; hud.toast('Flooded the engine', q); if (!q.auto) Sound.fx('bump'); } else if (q.rev > .25 && q.rev < 1.15) { q.boost = 1.3; q.v = 15; hud.toast('Perfect start', q); stuck(q, 2); } else if (q.rev > .05) { q.boost = .5; q.v = 8; hud.toast('Good start', q); } } R.karts.forEach(k => { if (k.own && !k.human && Math.random() < .3) k.boost = .7; }); } }
  else if (R.state === 'race') { R.t += dt; }
  if (R.state !== 'wait') R.ht += dt; R.W.stepHaz(R.ht); stepEvent(dt); stepRelics(dt); stepBoss(dt);
  for (const k of R.karts) { if (!k.own) continue; if (R.sg && R.sg.ph === 'build') { k.in = {}; k.aiRate = k.me ? undefined : 0; k.v = 0; continue; } if (k.me && !k.auto) { k.aiRate = undefined; readPlayer(k); } else if (R.state === 'intro' || R.state === 'count' || R.state === 'wait') k.in = {}; else if (!R.cls.pace) think(k, dt); if (k.auto) k.in.hop = false; }
  for (const k of R.karts) { hud.who = k.me ? k : null; k.pace = lerp(k.pace || 1, R.state === 'race' || R.state === 'end' ? paceOf(k) : 1, Math.min(1, 1.6 * dt)); if (!k.own) { stepRemote(k, dt); continue; } if (!R.cls.pace) { stepKart(k, dt); continue; } const n = Math.ceil(k.pace), q = dt * k.pace / n, ai = !(k.me && !k.auto) && R.state !== 'intro' && R.state !== 'count' && R.state !== 'wait' && !(R.sg && R.sg.ph === 'build'); for (let j = 0; j < n; j++) { if (ai) { think(k, q); if (k.auto) k.in.hop = false; } stepKart(k, q); k.in.hop = false; } } hud.who = null; if (R.cls.pace) R.pace = Math.max(...R.karts.map(k => k.done || k.out ? 1 : k.pace));
  bumps(dt); R.proj = R.proj.filter(p => { const ok = !p.dead && stepProj(p, dt * R.pace) && !p.dead; if (!ok) R.G.remove(p.rig); else rigTo(p.rig, p.idx); return ok; }); stepZones(dt * (R.final ? Math.min(R.pace, FINAL_ZP) : R.pace)); if (R.hand) R.hand.update(dt); if (R.monster && !R.monster.step(dt)) R.monster = null; stepAsh(dt);
  R.order = R.karts.slice().sort((a, b) => (a.out - b.out) || (b.done - a.done) || (a.done ? a.time - b.time : b.prog + b.along / STEP - a.prog - a.along / STEP)); R.ranks = R.karts.slice().sort(compareKarts); stepRules(dt); if (!race) return;
  if (R.state === 'race') for (const q of R.karts) if (q.me) { const w = Math.cos(angd(q.h, R.P.th[q.idx])) < -.35 && q.v > 6; q.wrong = w ? q.wrong + dt : 0; }
  if (R.mode === 'trial' && R.state === 'race' && !H.done && R.t * 10 >= R.rec.length / 4) R.rec.push(+H.x.toFixed(1), +H.y.toFixed(1), +H.z.toFixed(1), +H.h.toFixed(2));
  if (R.state === 'end' && !R.ended && R.st > 3.6) { R.ended = true; for (const k in pressed) delete pressed[k]; mouse.click = false; R.o.onEnd && R.o.onEnd(R.res); return; }
  for (const k in pressed) delete pressed[k]; mouse.click = false; clearPads();
}
function bumps(dt) {
  const R = race, big = q => q.star > 0 || q.ram > 0; if (R.state === 'intro' || R.state === 'count' || R.state === 'wait') return;
  for (let a = 0; a < R.karts.length; a++) for (let b = a + 1; b < R.karts.length; b++) {
    const p = R.karts[a], q = R.karts[b]; if (p.shot || q.shot || p.fall > 0 || q.fall > 0 || p.held > 0 || q.held > 0 || p.out || q.out || p.ghostly > 0 || q.ghostly > 0 || (!p.own && !q.own)) continue; const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01; if (Math.abs(p.y - q.y) > 2.8 || d > 9) continue;
    for (const [k, o, s] of [[p, q, 1], [q, p, -1]]) { if (k.lance > 0) { const f = s * (dx * Math.sin(k.h) + dz * Math.cos(k.h)), l = Math.abs(dx * Math.cos(k.h) - dz * Math.sin(k.h)); if (f > 0 && f < 7.2 && l < 1.9 && hit(o, 'blast', k.id, 'lance')) Sound.fx('slam', .6); } if (k.flail > 0 && d < 5.6) hit(o, 'spin', k.id, 'flail'); if (k.fire > 0) { const f = s * (dx * Math.sin(k.h) + dz * Math.cos(k.h)); if (f > 0 && d < 8.5 && f / d > .8) hit(o, 'spin', k.id, 'fire'); } }
    const rr = RADIUS * (p.scale + q.scale); if (d >= rr) continue; const A = big(p), B = big(q), sm = k => k.small > 0 || k.chicken > 0, gi = k => k.giant > 0;
    if (A && !B) hit(q, p.ram > 0 ? 'blast' : 'spin', p.id, 'charge'); else if (B && !A) hit(p, q.ram > 0 ? 'blast' : 'spin', q.id, 'charge'); else if ((gi(q) && !gi(p)) || (sm(p) && !sm(q) && q.v > 15)) hit(p, 'spin', q.id, 'squash'); else if ((gi(p) && !gi(q)) || (sm(q) && !sm(p) && p.v > 15)) hit(q, 'spin', p.id, 'squash');
    const nx = dx / d, nz = dz / d, o = rr - d, m = q.wgt / (p.wgt + q.wgt), f = 7; if (p.own) { p.x -= nx * o * m; p.z -= nz * o * m; p.ex -= nx * f * m; p.ez -= nz * f * m; } if (q.own) { q.x += nx * o * (1 - m); q.z += nz * o * (1 - m); q.ex += nx * f * (1 - m); q.ez += nz * f * (1 - m); } if ((p.me || q.me) && clock - (R.bt || 0) > .35) { R.bt = clock; Sound.fx('bump', .6); }
  }
  if (R.state === 'race') for (const k of R.karts) if (k.own) { let dr = false; if (k.v > k.top * .8 && k.boost <= 0) for (const q of R.karts) if (q !== k && !q.out) { const dx = q.x - k.x, dz = q.z - k.z, f = dx * Math.sin(k.h) + dz * Math.cos(k.h), s = Math.abs(dx * Math.cos(k.h) - dz * Math.sin(k.h)); if (f > 3 && f < 24 && s < 2.4 + f * .04) dr = true; } k.draft = dr ? k.draft + dt : Math.max(0, k.draft - dt * 1.5); if (dr) k.v += 2.5 * dt * Math.min(1, k.draft); if (k.draft > 1.6) { k.boost = 1.1; k.draft = 0; gain(k, 'style', 50, 'Slingshot'); fx.ring(k, '#e8f4ff', 6, .35); if (k.me) { Sound.fx('boost'); shake = Math.max(shake, .3); } } }
}

// ---------- drawing each frame
// a trick: a little wind-up, a fast turn through the middle, and a hang at the end before landing it
const ease = p => p < .12 ? -Math.sin(p / .12 * Math.PI) * .04 : (q => q * q * q * (q * (q * 6 - 15) + 10))((p - .12) / .88);
function trickPose(k, dt) {
  const m = k.m, on = k.trick > 0; if (on && !k.tOn) { k.tOn = 1; k.tp = 0; } k.wasT = on; if (k.tOn) { k.tp += dt / .62; if (k.tp >= 1 || k.ground && k.tp > .3 && !k.shot) { k.tOn = 0; k.tp = 0; } }
  const p = k.tOn ? k.tp : 0, e = k.tOn ? ease(p) : 0, tk = k.tk || 0, R = 6.2832 * e; let x = 0, y = 0, z = 0;
  if (tk === 0) x = -R; else if (tk === 3) { y = R; x = -Math.sin(p * Math.PI) * .45; } else { z = (tk === 1 ? -1 : 1) * R; x = -Math.sin(p * Math.PI) * .25; }
  m.inner.rotation.set(x, y, k.rz0 + z); m.inner.position.y = k.tOn ? Math.sin(p * Math.PI) * 1.25 : k.ground && k.v > 6 ? Math.abs(Math.sin(clock * 19 + k.n)) * .05 : 0;
  m.inner.scale.set(1, k.tOn && p < .12 ? 1 - Math.sin(p / .12 * Math.PI) * .14 : 1, 1); k.tpose = k.tOn ? [tk, p] : null;
  if (k.draft > .15 && k.own) for (let n = 0; n < 2; n++) { const a = Math.random() * 6.28, r = 1.3 + Math.random() * .8, w = Math.min(1, k.draft / 1.6), sx = Math.cos(k.h), sz = -Math.sin(k.h); fx.glow.add(k.x + Math.sin(k.h) * 5 + sx * Math.cos(a) * r, k.y + 1 + Math.sin(a) * r * .7, k.z + Math.cos(k.h) * 5 + sz * Math.cos(a) * r, w > .8 ? '#bfe4ff' : '#ffffff', .35 + w * .5, .3, { vx: -Math.sin(k.h) * 40, vz: -Math.cos(k.h) * 40 }); } // wind past the cart while it rides in another's wake
  if (k.tOn && p > .1 && p < .9) { const c = TRICK_C[tk]; for (const q of [-1, 1]) fx.glow.add(k.x + Math.cos(k.h) * q * 1.1, k.y + .6 + m.inner.position.y, k.z - Math.sin(k.h) * q * 1.1, c, 1.1, .45, { vy: .5 }); }
}
function drawKart(k, dt) {
  const m = k.m, R = race, P = R.P; R.W.rig(k.idx, k.along, k.rig.matrix); k.rig.matrixWorldNeedsUpdate = true; k.wp.set(k.x, k.y, k.z).applyMatrix4(k.rig.matrix); const ts = k.bossS ? k.bossS * (k.small > 0 ? .6 : 1) : k.giant > 0 ? 1.9 : k.small > 0 ? .55 : k.chicken > 0 ? .85 : k.ram > 0 ? 1.15 : 1; k.scale = lerp(k.scale, ts, Math.min(1, 6 * dt)); if (k.out) { k.gone = (k.gone || 0) + dt; m.g.visible = k.gone < .5; m.g.scale.setScalar(Math.max(.01, k.scale * (1 - k.gone * 2))); m.g.position.set(k.x, k.y, k.z); return; }
  m.g.scale.setScalar(k.scale); m.g.position.set(k.x, k.y, k.z); const ai = k.aiRate !== undefined, dir = k.own ? k.drift || (ai ? (k.visD || 0) * .75 : 0) : k.ndrift || 0, tier = dir ? (ai && k.own ? (k.aiD > 2.2 ? 2 : k.aiD > 1.1 ? 1 : 0) : k.tier) : -1, into = k.steer * Math.sign(dir);
  // the nose swings into the bend while the cart keeps to its line
  k.vis = lerp(k.vis, dir * (1 - .35 * dfx(k).e) * (.43 + .1 * into), 1 - Math.exp(-(dir ? 11 : 7) * dt));
  const pitch = k.ground ? -Math.atan(P.slope[k.idx] * Math.cos(angd(k.h, P.th[k.idx])) + (k.onRamp ? .3 : 0)) : -clamp((k.vy || 0) * .018, -.3, .3); k.pit = lerp(k.pit || 0, pitch, Math.min(1, 10 * dt)); m.g.rotation.set(k.pit, k.h - k.vis + k.spinA, 0);
  k.rz0 = lerp(k.rz0 || 0, k.bike ? k.steer * .3 + dir * .34 : -k.steer * .05 - dir * .1, 1 - Math.exp(-9 * dt)); trickPose(k, dt);
  const wall = Math.abs(P.roll[k.idx]) > .3 && k.y < k.gy + 4; k.hov = lerp(k.hov, wall ? 1 : 0, 1 - Math.exp(-7 * dt)); k.runeM.visible = k.hov > .04; if (k.runeM.visible) { k.runeM.scale.setScalar(k.hov * (1 + Math.sin(clock * 9) * .06)); k.runeM.rotation.y = clock * 2.5; m.inner.position.y += k.hov * (.35 + Math.sin(clock * 5 + k.n) * .07); } if (wall && !k.wasW && k.me && k.v > 10) Sound.fx('rune'); k.wasW = wall; k.diveM.visible = P.lvl[k.idx] - k.y > 1.8; if (k.diveM.visible) { const q = 1 + Math.sin(clock * 4 + k.n) * .03; k.diveM.scale.set(q, 2 - q, q); }
  const cnt = dir ? -k.steer * .2 + dir * .5 : -k.steer * .4; for (const w of m.wheels) { w.m.rotation.x += k.v * dt / w.r; if (w.front) w.rotation.y = lerp(w.rotation.y, cnt, Math.min(1, 14 * dt)); w.rotation.z = Math.max(k.hov, R.T.float ? 1 : 0) * (w.position.x > 0 ? -1 : 1) * (k.bike ? 0 : 1.35); } m.flag.rotation.y = Math.sin(clock * 9 + k.n) * .28 + k.vis * .6; k.dir = dir; m.pose(k, dt);
  k.bub.visible = (k.ward > 0 && (k.ward > 2 || !k.own || clock * 8 % 2 < 1)) || k.mirror > 0; k.ramM.visible = k.ram > 0; k.halo.visible = k.graceM > 0 && (k.graceM > 1 || clock * 8 % 2 < 1); k.glide.visible = !!k.gliding; k.lanceM.visible = k.lance > 0; k.iceM.visible = k.freeze > 0; k.chickM.visible = k.chicken > 0; m.drv.visible = !(k.chicken > 0); k.flailM.visible = k.flail > 0; if (k.flail > 0) { const a = clock * 6.5; k.flailM.position.set(Math.sin(a) * 4.2, .2, Math.cos(a) * 4.2); }
  if (k.gliding) { k.gl = Math.min(1, (k.gl || 0) + dt * 4); k.glide.scale.set(k.gl, k.gl, k.gl); k.glide.rotation.z = -k.steer * .12; } else k.gl = 0; const mole = k.mole > clock; m.g.visible = !mole && !(k.inv > 0 && k.spin <= 0 && k.fall <= 0 && clock * 14 % 2 < .8) && !(k.ghostly > 0 && clock * 20 % 2 < (k.me ? .5 : 1.2));
  const back = k.h - k.vis, bx = k.x - Math.sin(back) * 1.15 * k.scale, bz = k.z - Math.cos(back) * 1.15 * k.scale, cx = Math.cos(back), sz = -Math.sin(back), Q = Math.random, W = k.bike ? 0 : 1.15 * k.scale;
  for (const [i, s] of [[0, -1], [1, 1]]) { const p = [bx + cx * s * W, k.y + .09, bz + sz * s * W]; if (dir && k.ground && k.v > 12 && !R.T.float) { if (k.sk[i]) skids.add(k.sk[i], p, .17); k.sk[i] = p; } else k.sk[i] = null; if (k.bike) break; }
  if (!R.split && Math.hypot(k.wp.x - camera.position.x, k.wp.z - camera.position.z) > 130) return; if (mole) { for (let i = 0; i < 3; i++) dust.add(k.x + rnd1() * 2.4, k.y + .2, k.z + rnd1() * 2.4, i % 2 ? '#7a5232' : '#9a7048', 1 + Q(), .55, rnd1() * 5, 4 + Q() * 4, rnd1() * 5, 16); return; } auraFx(k, dt); trailFx(k, dt);
  if (tier >= 0 && k.ground) for (const s of k.bike ? [0] : [-1, 1]) { const px = bx + cx * s * W, pz = bz + sz * s * W; dust.add(px, k.y + .25, pz, tier ? DRIFT_C[tier] : R.T.col.road2, tier ? .22 + tier * .07 : .28, .24, (Q() - .5) * 4 - Math.sin(k.th) * 5 - cx * dir * -3, 2 + Q() * (2 + tier * 1.6), (Q() - .5) * 4 - Math.cos(k.th) * 5 - sz * dir * -3, 12); if (tier && Q() < .4) dust.add(px, k.y + .3, pz, '#fff', .2, .2, (Q() - .5) * 9, 4, (Q() - .5) * 9, 16); }
  if (k.boost > 0 || k.ram > 0) for (const s of [-.5, .5]) dust.add(bx + cx * s, k.y + .7, bz + sz * s, Q() < .5 ? '#ffd24a' : '#ff6a2a', .5, .22, (Q() - .5) * 2, .5, (Q() - .5) * 2);
  if (k.star > 0 && Q() < .7) dust.add(k.x + (Q() - .5) * 3, k.y + Q() * 3, k.z + (Q() - .5) * 3, ['#ffe14d', '#ff6ad5', '#62e0ff', '#8dff72'][Q() * 4 | 0], .5, .5, 0, 2, 0); if (k.phoenix > 0 && Q() < .25) dust.add(k.x + (Q() - .5) * 2, k.y + 1, k.z + (Q() - .5) * 2, '#ff9a2a', .4, .5, 0, 3, 0);
  if (R.T.float && k.ground && k.v > 8) for (const s of [-1, 1]) if (Q() < .6) dust.add(bx + cx * s * 1.3, k.y + .2, bz + sz * s * 1.3, CHANNEL[R.T.float][2 + (Q() * 2 | 0)], .4 + Q() * .3, .5, cx * s * 5 + (Q() - .5) * 3, 3 + Q() * 3, sz * s * 5 + (Q() - .5) * 3, 14);
  if (Math.abs(k.d) > P.hw && k.ground && k.v > 10 && Q() < .6) dust.add(bx, k.y + .3, bz, R.T.col.ground2, .7, .45, (Q() - .5) * 4, 2, (Q() - .5) * 4);
}
function frame(dt) {
  const R = race; if (!R) return; clock += dt; for (const k of R.karts) drawKart(k, dt); dust.update(dt); fx.step(dt);
  if (R.crownM) { const k = R.karts.find(q => q.id === R.crown); R.crownM.visible = !!k && !k.out; if (k) { R.crownM.position.set(k.wp.x, k.wp.y + 4 * k.scale + Math.sin(clock * 3) * .25, k.wp.z); R.crownM.rotation.y = clock * 2; } }
  if (R.ghost && R.o.ghost) { const g = R.o.ghost.p, f = R.t * 10, i = Math.min(f | 0, g.length / 4 - 2) * 4, u = Math.min(1, f - (f | 0)); if (i >= 0) { R.ghost.g.position.set(lerp(g[i], g[i + 4], u), lerp(g[i + 1], g[i + 5], u), lerp(g[i + 2], g[i + 6], u)); R.ghost.g.rotation.y = g[i + 3] + angd(g[i + 3], g[i + 7]) * u; const q = R.ghost.g.position, n = R.W.near(q.x, q.y, q.z); if (n >= 0) rigTo(R.ghostRig, n); } R.ghost.pose({ v: 40 }, dt); }
  if (R.split && R.state !== 'intro' && R.state !== 'wait') return frameSplit(dt);
  if (R.spect || (!R.human && R.mode !== 'attract' && !(R.hand && R.hand.local))) { const L = R.ranks.find(k => !k.out && !k.done) || R.ranks[0]; if (R.focus.out || R.focus.done || clock > (R.fk || 0)) { R.focus = L; R.fk = clock + 8; } }
  const F = R.focus, cp = camera.position, P = R.P, W = R.W; let fov = 62; camera.up.set(0, 1, 0);
  if (R.mode === 'attract') { const a = clock * .16, O = F.wp, tx = O.x + Math.sin(a) * 17, tz = O.z + Math.cos(a) * 17, e = Math.min(1, 3 * dt); cp.set(lerp(cp.x, tx, e), lerp(cp.y, O.y + 6.5, e), lerp(cp.z, tz, e)); if (Math.hypot(cp.x - tx, cp.z - tz) > 60) cp.set(tx, O.y + 7, tz); camera.lookAt(O.x, O.y + 2, O.z); if (Math.floor(clock / 14) !== R.fk) { R.fk = Math.floor(clock / 14); R.focus = R.karts[Math.random() * R.karts.length | 0]; } }
  else if (R.state === 'intro' || R.state === 'wait') { R.warm = (R.warm || 0) + 1; const s = R.state === 'wait' ? (Math.sin(clock * .25) + 1) * 1.5 + .3 : R.st, q = introCam(R, camera, s); R.far = q.far; camera.fov = 55; camera.updateProjectionMatrix(); hud.introFrame(s, R.state === 'wait' ? 0 : R.warm < 4 ? 1 : q.veil, q.far); }
  else if (R.hand && R.hand.local) { R.hand.view(camera, dt); fov = 50; }
  else if (R.state === 'end' || F.done) { const a = F.h + 2.6 + clock * .3; cp.lerp(new V3(F.wp.x + Math.sin(a) * 8.5, F.wp.y + 3.2, F.wp.z + Math.cos(a) * 8.5), Math.min(1, 4 * dt)); camera.lookAt(F.wp.x, F.wp.y + 1.5, F.wp.z); }
  else {
    const S = { yaw: camYaw, side2: R.side || 0, far: R.camFar || 0 }; fov = chaseCam(camera, S, F, dt, input(F.me ? F.dev : 'any').look); camYaw = S.yaw; R.side = S.side2; R.camFar = S.far;
  }
  if (shake > 0) { shake -= dt * 1.8; const q = Math.max(0, shake) * (R.hand && R.hand.local ? .2 : .5); cp.x += (Math.random() - .5) * q; cp.y += (Math.random() - .5) * q; cp.z += (Math.random() - .5) * q; }
  camFov = lerp(camFov, fov, Math.min(1, 5 * dt)); if (Math.abs(camera.fov - camFov) > .05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
  const top = R.hand && R.hand.local && R.state !== 'intro', st = sun.target.position; const intro = R.state === 'intro' || R.state === 'wait'; shadowBox(intro && R.far ? 250 : top ? 120 : 70); if (top) st.copy(R.hand.c); else if (intro && R.far) st.set(W.c[0], P.py[0], W.c[1]); else if (intro && R.st < introLen(R) - 2.6) st.copy(W.haz[0].g.position); else st.copy(F.wp); sun.position.copy(st).add(new V3(70, 130, 60)); sun.castShadow = OPT.shadows;
  W.update(dt, clock, cp); Sound.engine(R.human && R.state !== 'intro' && !R.human.out ? R.human : null); renderer.render(scene, camera);
}
function advance(dt) { const n = Math.max(1, Math.ceil(dt * 60 - .01)); for (let i = 0; i < n && race; i++) stepRace(dt / n); }
