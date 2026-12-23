// What makes each map feel alive: a second obstacle, drifting air, and an event that comes round every half minute.
// Events run off the race clock, so online players all see the same thing without sending anything.
const MAPFX = { // [second obstacle, air, event kind, event name, what it does, colour]
  kingsroad: ['sheep', 'petals', 'tail', 'Tailwind', 'The wind is behind you', '#fff'], saltmarsh: ['wave', 'spray', 'mist', 'Sea fret', 'Fog rolls in off the water', '#dfe9e6'],
  harvest: ['bale', 'leaves', 'coins', 'The gold cart spills', 'Coins count double', '#ffd24a'], millers: ['sheep', 'chaff', 'storm', 'Mill wind', 'Lean into it', '#f6e7b0'],
  frostpeak: ['slick', 'snow', 'rocks', 'Avalanche', 'Watch the rings', '#ffffff'], fjord: ['snow', 'snow', 'tail', 'The northern lights blaze', 'Everyone runs faster', '#7dffcf'],
  glacier: ['slick', 'snow', 'blizzard', 'Whiteout', 'No sight, no grip', '#f2fbff'], northlight: ['snow', 'snow', 'coins', 'Lantern night', 'Coins count double', '#ffd98a'],
  goblin: ['mud', 'dust', 'rocks', 'Blasting hour', 'The goblins have found powder', '#c98549'], dunes: ['mud', 'dust', 'storm', 'Sandstorm', 'It pushes, and you cannot see', '#e8bf6c'],
  bonefield: ['mud', 'dust', 'quake', 'The beast stirs', 'The ground jumps', '#d9cbb4'], dragonmaw: ['comet', 'embers', 'globs', 'The dragon coughs', 'Fire from above', '#ff8a2a'],
  gravewood: ['mushroom', 'flies', 'mist', 'Grave fog', 'You can hear them, at least', '#5a4f86'], crypt: ['bats', 'flies', 'dark', 'The candles go out', 'Steer by memory', '#0c140f'],
  pumpkin: ['bats', 'leaves', 'coins', 'Treat hour', 'Coins count double', '#ffb85a'], mire: ['mushroom', 'flies', 'mist', 'Swamp breath', 'Do not inhale', '#7f9a4c'],
  banner: ['arrows', 'confetti', 'cheer', 'Royal salute', 'A push from the cannons', '#ffd66b'], undercroft: ['arrows', 'motes', 'dark', 'A draught in the cellar', 'The torches blow out', '#080506'],
  tourney: ['arrows', 'confetti', 'cheer', 'The crowd roars', 'Hold on', '#ffd66b'], kitchen: ['slider', 'chaff', 'quake', 'The giant sits down', 'The table jumps', '#f4ead8'],
  skycitadel: ['updraft', 'stars', 'tail', 'Starfall', 'Everyone runs faster', '#fff3b8'], cloudreach: ['updraft', 'petals', 'storm', 'Crosswind', 'The edges are open', '#ffffff'],
  moon: ['updraft', 'motes', 'lowg', 'The moon lets go', 'Half the weight again', '#8ff0ff'], worldsend: ['fire', 'embers', 'globs', 'The cracks open', 'Fire from below, and above', '#ff5a14'],
  peasant: ['sheep', 'chaff', 'cheer', 'The town turns out', 'A push from the crowd', '#ffd66b'], fairday: ['pigs', 'confetti', 'coins', 'Fair day', 'Coins count double', '#ffd24a'],
  deepdark: ['goblins', 'embers', 'rocks', 'Cave-in', 'The roof comes down', '#8a7a9a'], timeslip: ['trex', 'leaves', 'quake', 'Stampede', 'The ground shakes', '#8fd04a'],
  bigtop: ['pigs', 'confetti', 'cheer', 'The ringmaster bows', 'A push from the crowd', '#ffd66b'], carousel: ['sheep', 'confetti', 'tail', 'The organ plays faster', 'Everyone runs faster', '#ff9ad8'],
  helter: ['barrel', 'confetti', 'coins', 'Prize draw', 'Coins count double', '#ffd24a'], wheel: ['bats', 'confetti', 'cheer', 'Fireworks', 'The crowd roars you on', '#ff6ad8'],
  tidepools: ['wave', 'spray', 'mist', 'Sea fret', 'Fog rolls in off the water', '#dfe9e6'], wreckers: ['wave', 'spray', 'storm', 'Squall', 'The wind comes off the sea', '#bfe4ea'],
  drowned: ['wave', 'spray', 'dark', 'The lamps drown', 'Steer by memory', '#0a1a24'], leviathan: ['wave', 'spray', 'quake', 'It wakes', 'The sea floor jumps', '#5ab0d0'],
  cogworks: ['slider', 'dust', 'rocks', 'Shift change', 'Loose bolts fall', '#c8a060'], minecart: ['mud', 'dust', 'rocks', 'Blasting hour', 'The roof comes down', '#c98549'],
  foundry: ['fire', 'embers', 'globs', 'The furnace roars', 'Molten iron from above', '#ff8a2a'], gearspire: ['slider', 'dust', 'tail', 'The great clock strikes', 'Everyone runs faster', '#ffe08a'],
  library: ['bats', 'motes', 'dark', 'Quiet, please', 'The candles go out', '#0c0814'], stairs: ['updraft', 'stars', 'tail', 'Starfall', 'Everyone runs faster', '#fff3b8'],
  portals: ['mushroom', 'flies', 'mist', 'Glamour', 'The garden hides the road', '#5ac8b0'], starspire: ['updraft', 'stars', 'lowg', 'The stars let go', 'Half the weight again', '#8ff0ff'],
};
const AIR = { petals: ['#ffd9e6', .42, -2.4, 260], spray: ['#ffffff', .3, 1.2, 260], leaves: ['#e0792a', .55, -3, 300], chaff: ['#f6e7b0', .32, -1, 300], snow: ['#ffffff', .5, -9, 700], dust: ['#f2d3a0', .3, .6, 380], embers: ['#ffb03a', .35, 5, 700], flies: ['#d8ff8a', .45, .5, 220], confetti: ['#ffd24a', .42, -4, 300], motes: ['#ffe9c0', .22, .3, 320], stars: ['#fff3b8', .5, -2, 380] };
const EV_FIRST = 14, EV_EVERY = 30, EV_LEN = 9;

function stepEvent(dt) {
  const R = race, F = MAPFX[R.T.id]; if (!F || R.mode === 'attract' || R.mode === 'trial') return; const u = R.t - EV_FIRST, n = Math.floor(u / EV_EVERY), p = u - n * EV_EVERY, on = R.state === 'race' && !(R.sg && R.sg.ph !== 'run') && u >= 0 && p < EV_LEN, k = F[2]; if (on && R.evN !== n) { R.evN = n; R.evT = 0; R.evR = rng(n * 131 + R.T.id.length * 17); hud.event(F); Sound.fx(/rocks|globs|quake/.test(k) ? 'boom' : /storm|blizzard|tail/.test(k) ? 'gust' : k === 'dark' ? 'hex' : 'drum', .7); }
  R.ev = on ? k : null; R.mistTo = on && /mist|storm|blizzard/.test(k) ? (k === 'storm' ? .6 : 1) : 0; R.darkTo = on && k === 'dark' ? 1 : 0; R.evGrav = on && k === 'lowg' ? .5 : 1; if (!on) return; R.evT += dt; const r = R.evR, beat = g => { const a = Math.floor(R.evT / g); if (a === R.evB) return false; R.evB = a; return true; };
  if (k === 'storm') { const s = n % 2 ? 1 : -1; for (const q of R.karts) if (q.own && !q.out) { q.ex += R.P.rx[q.idx] * s * 13 * dt; q.ez += R.P.rz[q.idx] * s * 13 * dt; } const f = R.focus, v = s * 40; for (let i = 0; i < 2; i++) dust.add(f.x + (Math.random() - .5) * 50, f.y + Math.random() * 9, f.z + (Math.random() - .5) * 50, F[5], .4, .5, R.P.rx[f.idx] * v, 0, R.P.rz[f.idx] * v); }
  if (k === 'blizzard') for (const q of R.karts) if (q.own) q.slick = Math.max(q.slick, .1);
  if (k === 'quake' && beat(1.6)) { shake = Math.max(shake, .9); Sound.fx('slam', .7); for (const q of R.karts) if (q.own && q.ground && !q.out && !q.done) { q.vy = 6.5 * Math.sqrt(R.grav); q.ground = false; q.canTrick = true; dust.add(q.x, q.y + .3, q.z, F[5], .8, .4, 0, 3, 0); } }
  if (k === 'cheer' && beat(4)) for (const q of R.karts) if (q.own && !q.out && !q.done) { q.boost = Math.max(q.boost, .9); dust.burst(q.x, q.y + 3, q.z, ['#ffd24a', '#b3283f', '#fff', '#3f8fe0'], 10, 9, .4); }
  if (/rocks|globs/.test(k) && beat(.75)) { const L = R.P.N, f = R.karts[(R.evB * 3) % R.karts.length], i = Math.floor(r() * L); for (const [j, a] of [[i, r()], [(i + (L >> 1)) % L, r()], [(i + (L >> 2)) % L, r()]]) { const v = R.W.at(j, (a - .5) * 1.7 * R.P.hw); addZone({ id: 'ev' + n + '-' + R.evB + '-' + j, k: 'rock', x: v.x, z: v.z, i: j, lv: 1, delay: 1.5 }); } if (k === 'globs') shake = Math.max(shake, .2); }
}
// fog, ash, mist and darkness together
const DEEPC = { water: '#15769c', lava: '#e8480c', soup: '#a83a18', swamp: '#3f6a22' };
function applyAir(top, cam = camera) {
  const R = race, T = R.T, F = MAPFX[T.id], a = R.ash, m = R.mist * top, d = R.dark * top;
  const c = (R.cA = R.cA || new THREE.Color()).set(T.col.fog), t = R.cB = R.cB || new THREE.Color(); if (m > .01) c.lerp(t.set(F[5]), m * .8); if (a > .01) c.lerp(t.set('#3a2824'), a * .85); if (d > .01) c.lerp(t.set('#040303'), d * .9); scene.fog.color.copy(c);
  let n = R.fog[0], f = R.fog[1]; n = lerp(n, 25, a * top); f = lerp(f, 190, a * top); n = lerp(n, 12, m); f = lerp(f, R.ev === 'storm' ? 150 : 105, m); n = lerp(n, 10, d); f = lerp(f, 80, d); scene.fog.near = n; scene.fog.far = f;
  hemi.intensity = T.light[0] * (1 - a * .25) * (1 - d * .72); sun.intensity = T.light[1] * (1 - d * .85); sun.color.set(T.col.sun).lerp(t.set('#ff7a3a'), a * .7); R.W.sky.material.color.set('#ffffff').lerp(t.set('#5a3a34'), a); if (m > .01) R.W.sky.material.color.lerp(t.set(F[5]), m * .5); if (d > .01) R.W.sky.material.color.lerp(t.set('#0a0808'), d);
  // beneath the surface
  const p = cam.position, j = R.W.near(p.x, p.y, p.z), in_ = top > .5 && p.y < (T.sea ? Math.max(T.seaY, j < 0 ? -1e6 : R.P.lvl[j]) : j < 0 ? -1e6 : R.P.lvl[j]) - .1; R.W.sky.visible = !in_; const cave = j >= 0 && top > .5 && p.y < R.P.py[j] + 13 ? R.P.tunD[j] : 0; if (cave > 0) { c.lerp(t.set(T.id === 'glacier' ? '#17364a' : T.lava ? '#2a0f0c' : '#0d0b10'), cave * .92); scene.fog.color.copy(c); scene.fog.near = lerp(scene.fog.near, 14, cave); scene.fog.far = lerp(scene.fog.far, 190, cave); hemi.intensity *= 1 - cave * .42; sun.intensity *= 1 - cave; } if (R.W.wx) R.W.wx.visible = !in_ && cave < .5; if (in_) { const k = R.W.wetKind; c.set(DEEPC[k]); scene.fog.color.copy(c); scene.fog.near = k === 'water' ? 6 : 2; scene.fog.far = k === 'water' ? 150 : k === 'lava' ? 95 : 85; hemi.intensity = Math.max(hemi.intensity, .95); } scene.background.copy(scene.fog.color); if (cam === camera || !R.split) R.sunk = in_;
}
function stepAsh(dt) {
  const R = race, T = R.T, F = MAPFX[T.id], e = r => 1 - Math.exp(-r * dt); R.ash = lerp(R.ash || 0, R.ashTo || 0, e(1.2)); R.mist = lerp(R.mist || 0, R.mistTo || 0, e(1.1)); R.dark = lerp(R.dark || 0, R.darkTo || 0, e(2)); const a = R.ash; if (!R.split) applyAir(R.hand && R.hand.local ? .25 : 1);
  if (Math.random() < a) for (let i = 0; i < 3; i++) dust.add(camera.position.x + (Math.random() - .5) * 50, camera.position.y + 12 + Math.random() * 8, camera.position.z + (Math.random() - .5) * 50, Math.random() < .12 ? '#ff9a3a' : '#8d7f7a', .22 + Math.random() * .25, 3, 2, -6, 1);
}

// ---------- relics and the ballista: how riders fight back against the Hand
function setupRelics() {
  const R = race, N = R.P.N, W = R.W; R.relics = []; if (!R.hand || R.mode !== 'race') return; const far = (i, j) => { const d = Math.abs(i - j) % N; return Math.min(d, N - d); };
  for (let q = 0; q < 3; q++) { let i = Math.floor((.2 + q * .29) * N); for (let n = 0; n < 60 && ([...W.ramps, ...W.pads, ...W.haz, ...W.boxes].some(r => far(r.i, i) < 11) || !R.P.calm(i)); n++) i = (i + 4) % N; const d = [-.5, .5, 0][q] * R.P.hw, v = W.at(i, d, 1.7), g = new THREE.Group(), m = new THREE.Mesh(GEO['relic' + q] || (GEO['relic' + q] = merge(q === 0 ? [part(cyl(.75, .3, .9, 14), GOLD, 0, .7, 0), part(cyl(.12, .12, .8, 8), GOLD, 0, 0, 0), part(cyl(.5, .6, .15, 14), GOLD, 0, -.4, 0), part(sph(.16, 8), '#d8324a', 0, .7, .62)] : q === 1 ? [part(box(.28, 2, .28), GOLD, 0, .4, 0), part(box(1.2, .28, .28), GOLD, 0, .8, 0), part(new THREE.OctahedronGeometry(.3), '#3f8fe0', 0, .8, .15)] : [part(sph(.6, 14), GOLD, 0, .2, 0), part(tor(.62, .1), '#fff3b8', 0, .2, 0, Math.PI / 2), part(box(.14, .7, .14), GOLD, 0, 1.05, 0), part(box(.45, .14, .14), GOLD, 0, 1.15, 0)])), MAT.vc), beam = new THREE.Mesh(GEO.relbeam || (GEO.relbeam = keep(new THREE.CylinderGeometry(1.3, 1.3, 26, 16, 1, true))), MAT.relbeam || (MAT.relbeam = keep(new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide })))); m.scale.setScalar(1.25); beam.position.y = 12; g.add(m, beam); g.position.copy(W.lift(v.clone(), i)); R.G.add(g); R.relics.push({ i, d, x: v.x, z: v.z, g, m, got: null }); }
}
function stepRelics(dt) {
  const R = race; if (!R.relics || !R.relics.length) return; if (R.relBack && R.t > R.relBack) { R.relBack = 0; R.relics.forEach(r => r.got = null); }
  R.relics.forEach((r, n) => { r.g.visible = r.got === null; r.m.rotation.y = clock * 1.8; r.m.position.y = Math.sin(clock * 2.4 + n) * .3; if (r.got === null && R.state === 'race') for (const k of R.karts) if (k.own && !k.out && !k.done && !(k.fall > 0) && Math.hypot(k.x - r.x, k.z - r.z) < (R.final ? Math.max(4, 2.2 * (k.pace || 1)) : 3) && Math.abs(k.y - k.gy) < 4) { emit({ t: 'relic', n, id: k.id }); break; } });
  for (const k of R.karts) { if (k.arm > 0) { k.arm -= dt; if (k.own && (k.arm <= 0 || (k.aiRate !== undefined && k.arm < 6.5) || (k.out || k.done))) fireBallista(k); } if (k.ballM) k.ballM.visible = k.arm > 0; }
  const b = R.bolt; if (b) { b.t += dt; if (R.final && R.hand && !b.dz) b.b = [R.hand.x, R.hand.y, R.hand.z]; /* in the last fight a bolt follows the Hand, unless it saw it coming */ const u = Math.min(1, b.t / 1.1); b.m.position.set(lerp(b.a[0], b.b[0], u), lerp(b.a[1], b.b[1], u), lerp(b.a[2], b.b[2], u)); b.m.lookAt(b.b[0], b.b[1], b.b[2]); dust.add(b.m.position.x, b.m.position.y, b.m.position.z, '#ffe27a', 1, .5, 0, 0, 0); if (u >= 1) { R.G.remove(b.m); R.bolt = null; const h = R.hand; if (h && (h.local || h.ai)) emit({ t: 'stun', id: b.by, ok: Math.hypot(h.x - b.b[0], h.z - b.b[2]) < 15 }); } }
}
function fireBallista(k) { const h = race.hand; if (!(k.arm > -1) || !h || race.bolt) return; k.arm = 0; const P = [h.x + clamp(h.vx, -55, 55) * .95, h.y, h.z + clamp(h.vz, -55, 55) * .95]; emit({ t: 'fire', id: k.id, p: P }); }
function relicEvent(m, k) {
  const R = race, h = R.hand; if (!h || !R.relics) return; if (m.t === 'relic') { const r = R.relics[m.n | 0]; if (!r || r.got !== null || !k) return; r.got = k.id; dust.burst(r.x, k.y + 2, r.z, ['#ffe27a', '#fff'], 22, 12, .7); near3(r, 'got', .9); k.relics = (k.relics || 0) + 1; gain(k, 'style', 60, 'Relic'); const n = R.relics.filter(q => q.got !== null).length; hud.feed(`${k.name} found a relic, ${n} of 3`); if (k.me) duelAdd('me', 15, 'Relic'); if (n === 3 && R.host) emit({ t: 'armed', id: k.id }); }
  if (m.t === 'armed' && k) { k.arm = 8; hud.armed(k); Sound.fx('drum', .9); }
  if (m.t === 'fire' && k && Array.isArray(m.p) && m.p.every(Number.isFinite)) { k.arm = 0; if (R.bolt) R.G.remove(R.bolt.m); const g = new THREE.Group(), a = model('arrow', 9); a.rotation.x = Math.PI / 2; g.add(a); R.G.add(g); R.bolt = { t: 0, by: k.id, a: [k.x, k.y + 3, k.z], b: m.p, m: g }; near3(k, 'throw', 1); Sound.fx('whoosh'); hud.feed(`${k.name} fires the ballista`); if (h.local) hud.toast('A bolt! Move your hand', 'god'); }
  if (m.t === 'stun') { if (R.final) R.final.shot = m.ok ? 1 : 2; R.relBack = R.t + 12; if (m.ok) { h.stun = 10; h.streak = 0; h.wind = -1; h.plan = null; h.hold(null); dust.burst(h.x, h.y, h.z, ['#ffe27a', '#fff', '#d8324a'], 60, 30, 1.8); Sound.fx('roar'); hud.big('The Hand is struck'); if (k && k.me) duelAdd('me', 60, 'Struck the Hand'); if (k) gain(k, 'style', 200, 'Ballista'); if (k) gain(k, 'hits', 2, 'Ballista'); } else hud.toast('The bolt missed'); }
}
// ---------- Defy the Hand: a duel of points between one rider and the computer's Hand
function duelAdd(side, v, label) { const D = race.duel; if (!D || race.state !== 'race') return; D[side] += v; const x = who => hud.midX(who); if (side === 'me') hud.pop(x(race.human), innerHeight * .36, `${label} +${v}`); else hud.pop(x(race.split ? 'god' : null), innerHeight * .36, `The Hand +${v}`, 'd'); }
const DUEL_PLACE = [120, 90, 70, 50, 40, 30, 20, 10], TEMPERS = [{ name: 'Playful', gap: [6, 5], err: 1.5, you: .5, pay: .8 }, { name: 'Cross', gap: [4, 4.5], err: 1, you: .6, pay: 1 }, { name: 'Wrathful', gap: [2.3, 2.4], err: .5, you: .75, pay: 1.5 }];

// ---------- the opening: high over the whole map, down to its trouble spot, then in behind the grid
const introLen = R => cup ? 10.5 : 8;
function introCam(R, cam, s) {
  if (R.split && R.ash !== undefined) applyAir(1);
  const P = R.P, W = R.W, N = P.N, a = cup ? 5.4 : 3.6, b = a + 2.3, end = introLen(R), bb = W.bb, at = (f, d, y) => { const i = Math.floor(f), u = f - i, p = W.lift(W.at(i, d, y), i), q = W.lift(W.at(i + 1, d, y), i + 1); return p.lerp(q, u); }, sm = x => x * x * (3 - 2 * x); let cut = Math.min(s, Math.abs(s - a), Math.abs(s - b)), far = false;
  if (s < a) { const u = s / a, size = Math.max(bb[2] - bb[0], bb[3] - bb[1]), r = size * (cup ? .8 : .66) + 40, g = P.th[0] + 2.5 + s * .17, y = P.py[0], up = size * lerp(.62, .5, u) + 25; cam.position.set(W.c[0] + Math.sin(g) * r, y + up, W.c[1] + Math.cos(g) * r); cam.lookAt(W.c[0], y + size * (cup ? .12 : -.06), W.c[1]); far = true; }
  else if (s < b) { const u = (s - a) / 2.3, h = W.haz[0] ? W.haz[0].i : N / 3, f = h - 34 + u * 24; cam.position.copy(at(f + N, P.hw * lerp(.85, .35, u), lerp(8.5, 5.5, u))); cam.lookAt(at(f + 22 + N, 0, 2.6)); }
  else { const u = sm(clamp((s - b) / (end - b), 0, 1)), F = R.human || R.focus, y = F.h, hi = [F.x - Math.sin(y) * 60 + Math.cos(y) * 34, F.y + 46, F.z - Math.cos(y) * 60 - Math.sin(y) * 34]; cam.position.set(lerp(hi[0], F.x - Math.sin(y) * 8.8, u), lerp(hi[1], F.y + 4.7, u), lerp(hi[2], F.z - Math.cos(y) * 8.8, u)); cam.lookAt(F.x + Math.sin(y) * 5, F.y + 2, F.z + Math.cos(y) * 5); cut = s - b; }
  if (far) { scene.fog.near = 900; scene.fog.far = 3200; } return { veil: clamp(1 - cut / .28, 0, 1), far };
}
