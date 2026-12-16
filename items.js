// Power-ups, things lying on the road ("zones"), and the Hand of God's spells.
// Everything here runs on every player's machine from the same event and seed.
// Only the machine that owns a cart decides whether that cart was hit.

// ---------- zones: r = reach, delay = warning time, life = how long it stays, once = gone after one hit
const ZONES = {
  slime: { r: 2.4, life: 60, once: 1, fx: 'spin', icon: 'slime', avoid: 1 },
  spike: { r: 1.9, life: 60, once: 1, fx: 'spin', icon: 'spike', avoid: 1 },
  trap: { r: 2.2, life: 60, once: 1, fx: 'trap', icon: 'trap', avoid: 1 },
  decoy: { r: 2.7, life: 60, once: 1, fx: 'blast', icon: 'decoy' },
  wall: { r: 3.4, life: 14, once: 1, fx: 'spin', avoid: 1 },
  tar: { r: 5, life: 14, fx: 'tar', flat: '#1c141a', avoid: 1 },
  goo: { r: 4.4, life: 14, fx: 'spin', flat: '#5fc93a', avoid: 1 },
  ice: { r: 11, life: 11, fx: 'ice', flat: '#bff0ff' },
  lava: { r: 3.6, life: 11, fx: 'spin', flat: '#ff5a14', glow: 1, avoid: 1 },
  flame: { r: 3.2, life: .7, fx: 'spin' },
  // thrown by the hand or the lava monster: they fly, land, then do their worst
  slap: { r: 4.8, delay: .34, life: .12, fx: 'spin', boom: '#f4e6c4' },
  barrel: { r: 3.5, delay: .8, life: 4, fx: 'spin', fly: 'barrel', roll: 15, boom: '#b5702e' },
  boulder: { r: 5, delay: 1, life: 5.5, fx: 'blast', fly: 'stone', roll: 24, boom: '#8d8678' },
  bolt: { r: 5.2, delay: .4, life: .12, fx: 'blast', boom: '#ffe14d' },
  meteor: { r: 8.5, delay: 1.5, life: .15, fx: 'blast', fly: 'stone', big: 2.1, boom: '#ff7a1f', after: 'lava' },
  rock: { r: 4.6, delay: 1.35, life: .15, fx: 'blast', fly: 'stone', big: 1.1, boom: '#6b5257' },
  glob: { r: 3.8, delay: 1.2, life: .12, fx: 'spin', fly: 'glob', boom: '#ff9a2a', after: 'lava1' },
  wave: { r: 15, delay: .5, life: 1.1, fx: 'push' },
  pinch: { r: 4, delay: .55, life: .12, fx: 'pinch' },
  gift: { r: 4.4, delay: .5, life: .5, fx: 'bless', boom: '#ffe27a' },
  aegis: { r: 4.4, delay: .5, life: .5, fx: 'bless', boom: '#8fd4ff' },
  tbolt: { r: 2.9, delay: .42, life: .12, fx: 'spin', fly: 'arrow', boom: '#f4e6c4' },
  chill: { r: 24, delay: .5, life: .25, fx: 'chill', boom: '#c9f1ff' },
  haunt: { r: 2.8, delay: .7, life: 9, fx: 'spin', chase: 1 },
};
let zoneSeq = 0;
const zoneId = () => (Net.id || 'solo') + '-' + (++zoneSeq);
const castZone = z => emit({ t: 'zone', z: { id: zoneId(), ...z } });
function addZone(z) {
  const D = ZONES[z.k]; if (!D || !race) return; const n = { t: 0, delay: D.delay || 0, life: D.life, ...z, D, lv: clamp(z.lv | 0, 1, 3) }; n.r = D.r * (1 + (n.lv - 1) * .12); n.prog = undefined;
  const o = { x: n.x, z: n.z, idx: clamp(n.i | 0, 0, race.P.N - 1) }; locate(o, 1); n.idx = o.idx; n.d = o.d; n.along = o.along; n.y = groundY(n); n.hits = new Set(); n.g = new THREE.Group(); n.g.position.set(n.x, n.y, n.z);
  if (D.flat) { const m = new THREE.Mesh(blobGeo(), D.glow ? new THREE.MeshBasicMaterial({ color: D.flat, polygonOffset: true, polygonOffsetFactor: -5 }) : new THREE.MeshLambertMaterial({ color: D.flat, transparent: true, opacity: D.fx === 'ice' ? .7 : .95, polygonOffset: true, polygonOffsetFactor: -5 })); m.rotation.x = -Math.PI / 2; m.position.y = .12; m.scale.setScalar(.01); n.flat = m; n.g.add(m); if (D.glow) { const c = new THREE.Mesh(blobGeo(), new THREE.MeshBasicMaterial({ color: '#ffd24a', polygonOffset: true, polygonOffsetFactor: -6 })); c.scale.setScalar(.55); c.position.z = .02; c.rotation.z = 1; m.add(c); } }
  if (D.icon) { const m = itemMesh(D.icon); n.g.add(m); n.g.rotation.y = race.P.th[n.idx]; }
  if (z.k === 'wall') { const m = model('wall', 1.5); n.g.add(m); n.g.rotation.y = race.P.th[n.idx]; m.scale.y = .9; n.rise = m; }
  if (z.k === 'haunt') { const m = itemMesh('ghostly'); m.scale.setScalar(1.6); n.g.add(m); }
  if (D.delay) { const m = new THREE.Mesh(GEO.ring || (GEO.ring = keep(new THREE.RingGeometry(.86, 1, 36))), new THREE.MeshBasicMaterial({ color: D.fx === 'bless' ? '#ffe27a' : '#ff3b1f', transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 })); m.rotation.x = -Math.PI / 2; m.position.y = .2; m.scale.setScalar(n.r); n.ring = m; n.g.add(m); }
  if (D.fly) { const m = n.fly = new THREE.Group(); let q; if (D.fly === 'barrel') { q = model('barrel_large', 1.5); q.position.y = -1.5; } else if (D.fly === 'arrow') { q = new THREE.Group(); const a = model('arrow', 8); a.rotation.x = Math.PI / 2; q.add(a); } else if (D.fly === 'glob') q = new THREE.Mesh(GEO.glob || (GEO.glob = merge([part(sph(1.3, 10), '#ff6a14'), part(sph(.8, 8), '#ffd24a', .3, .5, .4)])), GLOWM()); else { q = model('projectile_catapult', 14 * (D.big || .95)); if (z.k === 'meteor') q.material = METM(); } m.add(q); race.G.add(m); n.from = z.from || [n.x, n.y + 60, n.z]; }
  race.G.add(n.g); race.zones.push(n); return n;
}
const GLOWM = () => MAT.vcb || (MAT.vcb = keep(new THREE.MeshBasicMaterial({ vertexColors: true }))), METM = () => MAT.met || (MAT.met = keep(new THREE.MeshLambertMaterial({ color: '#5a3a3a', emissive: '#c43a0a' })));
function blobGeo() { if (GEO.blob) return GEO.blob; const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, r = 1 + Math.sin(a * 3) * .09 + Math.sin(a * 7 + 1) * .06 + Math.sin(a * 5) * .04; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return GEO.blob = keep(new THREE.ShapeGeometry(s)); }
function dropZone(n) { race.G.remove(n.g); if (n.fly) race.G.remove(n.fly); n.g.traverse(o => { if (o.material && !o.material.userData.keep) o.material.dispose(); }); }
function stepZones(dt) {
  const R = race, P = R.P;
  R.zones = R.zones.filter(n => {
    n.t += dt; const D = n.D, a = n.t - n.delay, live = a >= 0;
    if (n.fly) { if (!live) { const u = n.t / n.delay, e = n.k === 'glob' ? Math.sin(u * Math.PI) * 14 : 0; n.fly.position.set(lerp(n.from[0], n.x, u), lerp(n.from[1], n.y + 1.5, n.k === 'glob' ? u : u * u) + e, lerp(n.from[2], n.z, u)); if (D.fly === 'arrow') n.fly.lookAt(n.x, n.y, n.z); else { n.fly.rotation.x += dt * 6; n.fly.rotation.y += dt * 2; } if (n.k === 'meteor' || n.k === 'glob') dust.add(n.fly.position.x, n.fly.position.y, n.fly.position.z, Math.random() < .5 ? '#ff8a2a' : '#ffd24a', n.k === 'meteor' ? 2.6 : 1, .5, 0, 2, 0); } }
    if (n.ring) { n.ring.material.opacity = live ? 0 : .5 + Math.sin(n.t * 26) * .35; n.ring.scale.setScalar(n.r * (live ? 1 : 1.5 - .5 * n.t / n.delay)); }
    if (live && !n.landed) { n.landed = true; if (D.boom) { dust.burst(n.x, n.y + .8, n.z, [D.boom, '#fff', R.T.col.road2], n.k === 'meteor' ? 46 : 18, n.k === 'meteor' ? 24 : 13, n.k === 'meteor' ? 2 : 1); near3(n, n.k === 'bolt' ? 'thunder' : n.k === 'meteor' ? 'boom' : 'slam', n.k === 'meteor' ? 1.3 : .7); } if (n.k === 'bolt') boltFx(n); if (n.fly && !D.roll) n.fly.visible = false;
      if (D.after && n.own) { const c = D.after === 'lava1' ? 1 : 2 + n.lv; for (let i = 0; i < c; i++) castZone({ k: 'lava', x: n.x + (c > 1 ? (Math.random() - .5) * 12 : 0), z: n.z + (c > 1 ? (Math.random() - .5) * 12 : 0), i: n.idx, by: n.by, lv: 1 }); } }
    if (live && D.roll) { const i = n.idx; n.x -= P.tx[i] * D.roll * dt; n.z -= P.tz[i] * D.roll * dt; locate(n, 1); n.x -= P.rx[n.idx] * n.d * .25 * dt; n.z -= P.rz[n.idx] * n.d * .25 * dt; n.y = groundY(n); n.fly.position.set(n.x, n.y + 1.5, n.z); n.fly.rotation.set(0, P.th[n.idx], 0); n.fly.children[0].rotation.x = -n.t * D.roll / 1.5; n.g.position.set(n.x, n.y, n.z); }
    if (live && D.chase) { let b, bd = 1e9; for (const k of R.karts) if (!k.out && !k.done && !n.hits.has(k.id)) { const d = Math.hypot(k.x - n.x, k.z - n.z); if (d < bd) { bd = d; b = k; } } if (b && bd < 130) { const s = Math.min(1, R.cls.speed * 1.22 * dt / bd); n.x += (b.x - n.x) * s; n.z += (b.z - n.z) * s; n.y = lerp(n.y, b.y, 4 * dt); n.g.position.set(n.x, n.y + .3 + Math.sin(n.t * 5) * .3, n.z); n.g.rotation.y = Math.atan2(b.x - n.x, b.z - n.z); } }
    if (n.flat) n.flat.scale.setScalar(n.r * Math.min(1, n.t * 4) * Math.min(1, (n.life + n.delay - n.t) * 1.5) + .01);
    if (n.rise) n.rise.position.y = -5.4 * (1 - Math.min(1, n.t * 3)) * 1;
    if (D.fx === 'push' && live) for (let i = 0; i < 3; i++) dust.add(n.x + (Math.random() - .5) * n.r * 2, n.y + 1 + Math.random() * 3, n.z + (Math.random() - .5) * n.r * 2, '#ffffff', .5, .35, n.vx * 40, 0, n.vz * 40);
    if (live && n.t > .25) for (const k of R.karts) {
      hud.who = k.me ? k : null;
      if (!k.own || k.out || k.fall > 0 || k.held > 0 || (n.by === k.id && n.t < 1.2) || Math.abs(k.y - n.y) > 4) continue; const d = Math.hypot(k.x - n.x, k.z - n.z); if (D.fx === 'bless') { if (d < n.r + .8 && !n.hits.has(k.id)) { n.hits.add(k.id); if (n.k === 'gift') k.boost = Math.max(k.boost, 1.8); else k.ward = 14; emit({ t: 'hit', v: k.id, by: 'M', kind: 'bless', k: n.k }); if (k.me) { Sound.fx('crown', .7); hud.toast(n.k === 'gift' ? 'The Hand speeds you on' : 'The Hand shields you'); } } continue; } if (n.by === 'M' && n.ring && k.ground && !n.hits.has(k.id) && a < .1 && d > n.r + .6 && d < n.r + 5 && !(k.dodgeT > R.t)) { k.dodgeT = R.t + 2; k.boost = Math.max(k.boost, .45); gain(k, 'style', 40, 'Dodged'); if (k.me) { Sound.fx('trick'); if (race.duel) duelAdd('me', 10, 'Dodged'); else hud.toast('Dodged!'); } } if (d > n.r + .6 || (n.by === 'M' && k.graceM > 0)) continue; if (n.by === 'M' && /ice|push/.test(D.fx)) k.lastM = R.t;
      if (D.fx === 'chill') { if (!n.hits.has(k.id)) { n.hits.add(k.id); if (!tough(k)) k.slow = Math.max(k.slow, 1.5 + n.lv * .3); emit({ t: 'hit', v: k.id, by: 'M', kind: 'ice', k: 'chill' }); } continue; }
      if (D.fx === 'tar') { if (!tough(k)) k.slow = Math.max(k.slow, .25); continue; } if (D.fx === 'ice') { k.slick = .3; if (!n.hits.has(k.id)) { n.hits.add(k.id); emit({ t: 'hit', v: k.id, by: n.by, kind: 'ice', k: n.k, c: n.c }); } continue; }
      if (D.fx === 'push') { if (!tough(k)) { k.ex += n.vx * 60 * dt; k.ez += n.vz * 60 * dt; if (!n.hits.has(k.id)) { n.hits.add(k.id); emit({ t: 'hit', v: k.id, by: n.by, kind: 'push', k: n.k, c: n.c }); } } continue; }
      if (n.hits.has(k.id)) continue; n.hits.add(k.id); const got = hit(k, D.fx, n.by, n.k, d < n.r * .42, n.c); if (D.once) { emit({ t: 'zx', id: n.id }); n.dead = true; }
    }
    hud.who = null; if (n.dead || a > n.life) { if (n.k === 'decoy' && n.dead) dust.burst(n.x, n.y + 1, n.z, ['#ff8a2a', '#ffd84a', '#5b4a44'], 24, 16, 1.2); dropZone(n); return false; } return true;
  });
}
function boltFx(n) { hud.flash(.5); for (let i = 0; i < 26; i++) dust.add(n.x + Math.sin(i * 1.7) * 1.3, n.y + i * 1.7, n.z + Math.cos(i * 2.3) * 1.3, i % 2 ? '#fff' : '#ffe14d', 1.2, .35, 0, 0, 0); }
const near3 = (p, s, v = 1) => { const f = race.focus; if (!f) return; const d = Math.hypot(f.x - p.x, f.z - p.z); Sound.fx(s, clamp(v * (1.2 - d / 110), 0, 1)); if (d < 40 && !race.hand?.local) shake = Math.max(shake, v * (1 - d / 40)); };

// ---------- using an item
function pickItem(k) {
  const r = clamp(Math.round(race.order.indexOf(k) / Math.max(1, race.order.length - 1) * 7), 0, 7), only = race.T.way && race.rule.id === race.T.way.rule && race.T.way.twist.items; let L = Object.keys(ITEMS).filter(n => !only || only.includes(n)).map(n => [n, only ? Math.max(4, ITEMS[n].w[r]) : ITEMS[n].w[r]]);
  if (race.sg) L = L.filter(([n]) => /^(potion|potion3|ward|mirror|phoenix|boots|gold|magnet)$/.test(n)).map(([n]) => [n, n === 'ward' || n === 'potion' ? 5 : 2]); if (race.t < 20) L = L.filter(([n]) => !/^(stone|storm|ram|hourglass|quake)$/.test(n)); let s = L.reduce((a, b) => a + b[1], 0) * Math.random(); for (const [n, w] of L) if ((s -= w) < 0) return n; return L[0][0];
}
function useItem(k, back) {
  if (!k.item || k.spin > 0 || k.fall > 0 || k.ram > 0 || k.held > 0 || k.trapT > 0 || k.out) return; const key = k.item, n = ITEMS[key].use || key; if (--k.uses <= 0) k.item = null;
  emit({ t: 'use', id: k.id, item: n, back: !!back, seed: Math.random() * 1e9 | 0 }); if (k.me) hud.used(key);
}
const tough = k => k.star > 0 || k.ram > 0 || k.ghostly > 0 || k.inv > 0 || k.fall > 0 || k.out || k.done;
function doUse(k, it, back, seed) { // runs everywhere
  const R = race, rnd = rng(seed), own = k.own, r = R.order.indexOf(k), ahead = R.order.slice(0, r).filter(o => !o.done && !o.out), next = ahead[ahead.length - 1], others = R.karts.filter(o => o !== k), h = k.h + (back ? Math.PI : 0), s = Math.sin(k.h), c = Math.cos(k.h);
  const each = (L, f) => L.forEach(o => { if (o.own && !tough(o)) f(o); }), guard = o => { if (o.ward > 0) { o.ward = 0; return true; } return false; }, drop = (key, dist = 3.6, side = 0, o) => { if (own) castZone({ k: key, x: k.x - s * dist + c * side, z: k.z - c * dist - s * side, i: k.idx, by: k.id, ...o }); };
  const shoot = (type, o) => { const a = o.h === undefined ? h : o.h, m = itemMesh(o.m || type); R.G.add(m); R.proj.push({ type, by: k.id, idx: k.idx, x: k.x + Math.sin(a) * 3.6, z: k.z + Math.cos(a) * 3.6, y: k.y, h: a, t: 0, m, d: 0, ...o, h: a }); }, snd = (n, v = 1) => { const f = R.focus, d = f ? Math.hypot(k.x - f.x, k.z - f.z) : 0; if (k.me || d < 70) Sound.fx(n, k.me ? v : v * .4); };
  const puff = (p, cs, n = 14) => dust.burst(p.x, p.y + 1.5, p.z, cs, n, 10, .7);
  switch (it) {
    case 'slime': drop('slime'); snd('throw'); break;
    case 'caltrops': for (const q of [-4.5, -1.5, 1.5, 4.5]) drop('spike', 4, q); snd('throw'); break;
    case 'trap': drop('trap'); snd('throw'); break; case 'tar': drop('tar', 7); snd('throw'); break; case 'decoy': drop('decoy', 4.5); snd('throw'); break; case 'wall': drop('wall', 6.5); snd('slam', .6); break;
    case 'potion': k.boost = 1.5; snd('boost'); break; case 'ward': k.ward = 14; snd('ward'); break; case 'mirror': k.mirror = 8; snd('ward'); break; case 'phoenix': k.phoenix = 25; snd('ward'); break;
    case 'gold': if (own) { k.coins = Math.min(10, k.coins + 3); gain(k, 'gold', 3); } k.boost = Math.max(k.boost, .5); snd('coin'); break; case 'magnet': k.magnet = 9; snd('got'); break;
    case 'shield': shoot('shield', { v: Math.max(62, k.v + 24) * (back ? .7 : 1), life: 9 }); snd('throw'); break;
    case 'arrow': shoot('arrow', { v: R.cls.speed * 1.65, life: 10, target: back ? null : next || null }); snd('throw'); break;
    case 'volley': for (let i = -2; i <= 2; i++) shoot('bolt', { h: h + i * .13, v: R.cls.speed * 2, life: 1.7 }); snd('throw'); break;
    case 'bomb': shoot('bomb', { v: back ? 0 : k.v + 22, vy: back ? 0 : 11, life: back ? 2.5 : 2.2, y: k.y + 1.5 }); snd('throw'); break;
    case 'frost': shoot('frost', { v: k.v + 26, vy: 8, life: 2, y: k.y + 1.5 }); snd('throw'); break;
    case 'fire': k.fire = 1.6; snd('roar'); break;
    case 'gale': puff(k, ['#fff', '#dff2ff'], 30); each(others, o => { const dx = o.x - k.x, dz = o.z - k.z, d = Math.hypot(dx, dz) || 1; if (d < 34) { o.ex += dx / d * 46; o.ez += dz / d * 46; o.v *= .7; emit({ t: 'hit', v: o.id, by: k.id, kind: 'push' }); } }); snd('gust'); break;
    case 'hook': if (next && own) { k.hookT = 1.4; k.hookTo = next.id; } k.boost = Math.max(k.boost, 1.4); snd('throw'); break;
    case 'swap': if (next) { puff(k, ['#b48cff', '#fff']); puff(next, ['#b48cff', '#fff']); const a = [k.x, k.y, k.z, k.h, k.idx, k.prog], b = [next.x, next.y, next.z, next.h, next.idx, next.prog]; const set = (o, v) => { [o.x, o.y, o.z, o.h, o.idx, o.prog] = v; o.th = o.h; o.net = null; o.inv = 1.5; }; if (!tough(next)) { set(k, b); set(next, a); } } snd('hex'); break;
    case 'thief': { const v = ahead.filter(o => o.item)[0]; if (own) { k.item = v && v.own ? v.item : pickItem(k); k.uses = ITEMS[k.item].n || 1; k.itT = 2; } if (v) { if (v.own) { v.item = null; if (v.me) hud.toast(k.name + ' stole your item!'); } puff(v, ['#3f5a3a', '#ffd24a']); } snd('got'); break; }
    case 'wand': if (next) { boltFx(next); if (next.own) hit(next, 'blast', k.id, 'wand'); } else k.boost = 1; snd('thunder'); break;
    case 'chicken': if (next) { puff(next, ['#fff6e6', '#f2a02a'], 24); each([next], o => { if (!guard(o)) { o.chicken = 5; emit({ t: 'hit', v: o.id, by: k.id, kind: 'chicken' }); } }); } snd('cluck'); break;
    case 'raven': ahead.slice(0, 3).forEach(o => { puff(o, ['#23202e', '#312c40'], 22); if (o.own && !tough(o) && !guard(o)) { o.slow = 2.6; o.hex = 1.6; emit({ t: 'hit', v: o.id, by: k.id, kind: 'raven' }); } }); snd('cluck'); break;
    case 'giant': k.giant = 7; k.small = 0; k.chicken = 0; snd('crown'); break; case 'boots': if (own) { k.vy = 15; k.ground = false; k.gliding = true; k.canTrick = true; k.air = 0; } k.boost = Math.max(k.boost, .8); snd('jump'); break;
    case 'lance': k.lance = 10; snd('got'); break; case 'flail': k.flail = 9; snd('got'); break; case 'ghostly': k.ghostly = 6; snd('hex'); break;
    case 'drum': k.boost = 2; puff(k, ['#b3283f', '#ffd24a'], 24); each(others, o => { if (Math.hypot(o.x - k.x, o.z - k.z) < 32) { o.slow = 2; emit({ t: 'hit', v: o.id, by: k.id, kind: 'push' }); } }); snd('drum'); break;
    case 'dice': if (own) { const P = Object.keys(ITEMS).filter(q => !ITEMS[q].use && q !== 'dice'); for (let i = 0; i < 2; i++) { const q = P[rnd() * P.length | 0]; if (k.me) setTimeout(() => hud.toast('Dice: ' + ITEMS[q].name), i * 900); emit({ t: 'use', id: k.id, item: q, back: false, seed: rnd() * 1e9 | 0 }); } } break;
    case 'crown': k.star = 7.5; k.small = k.chicken = 0; snd('crown'); break; case 'ram': k.ram = 3 + r / Math.max(1, R.order.length - 1) * 3.2; k.small = k.chicken = 0; k.spin = 0; k.drift = 0; snd('crown'); break;
    case 'hex': each(ahead, o => { if (!guard(o)) { o.hex = 5.5; emit({ t: 'hit', v: o.id, by: k.id, kind: 'hex' }); } }); Sound.fx('hex', .8); break;
    case 'quake': shake = Math.max(shake, 1); each(ahead, o => { if (o.ground) hit(o, 'spin', k.id, 'quake'); }); Sound.fx('boom', .7); break;
    case 'hourglass': each(others, o => { if (!guard(o)) { o.slow = 4; emit({ t: 'hit', v: o.id, by: k.id, kind: 'push' }); } }); Sound.fx('hex', .8); break;
    case 'storm': Sound.fx('thunder'); hud.flash(1); each(others, o => { if (guard(o)) return; o.small = 3 + (7 - R.order.indexOf(o)) * .45; hit(o, 'spin', k.id, 'storm'); }); break;
    case 'stone': { const L = R.order.find(o => !o.done && !o.out) || R.order[0]; shoot('stone', { y: k.y + 14, target: L, life: 40 }); snd('throw'); break; }
  }
}

// ---------- flying things thrown by riders
function blast(p, r, frost) { dust.burst(p.x, p.y + 1, p.z, frost ? ['#8fdcff', '#fff', '#c9f1ff'] : ['#ff8a2a', '#ffd84a', '#5b4a44', '#fff'], 46, 22, 1.7); for (const k of race.karts) if (k.own && Math.hypot(k.x - p.x, k.z - p.z) < r && Math.abs(k.y - p.y) < 7) hit(k, frost ? 'freeze' : 'blast', p.by); near3(p, frost ? 'ward' : 'boom', 1.2); }
function stepProj(p, dt) {
  const R = race, P = R.P, N = P.N; p.t += dt; p.life -= dt; const lob = p.type === 'bomb' || p.type === 'frost'; if (p.life <= 0 && !lob) return false;
  if (p.type === 'stone') {
    const L = p.target; let di = L.idx - p.idx; if (di < 0) di += N;
    if (!p.drop && di > 14) { p.acc = (p.acc || 0) + dt * R.cls.speed * 2.5 / STEP; const n = Math.floor(p.acc); p.acc -= n; p.idx = (p.idx + Math.min(n, di)) % N; const v = R.W.at(p.idx, 0, 15), e = Math.min(1, 10 * dt); p.x = lerp(p.x, v.x, e); p.y = lerp(p.y, v.y, e); p.z = lerp(p.z, v.z, e); }
    else { p.drop = (p.drop || 0) + dt; const f = Math.min(1, p.drop / 1.2), e = Math.min(1, 12 * dt); p.x = lerp(p.x, L.x, e); p.z = lerp(p.z, L.z, e); p.y = L.y + 1 + (1 - f * f) * 17; if (L.me) hud[L.side ? 'warn2' : 'warn'] = .3; if (f >= 1) { blast(p, 8); return false; } }
    dust.add(p.x, p.y + 1, p.z, Math.random() < .5 ? '#ff8a2a' : '#ffd84a', 1.5, .5, 0, 1, 0); p.m.position.set(p.x, p.y, p.z); p.m.rotation.x += 5 * dt; return true;
  }
  if (p.type === 'arrow') { const T = p.target; let a, dd = 1e9; if (T && !T.done && !T.out) dd = Math.hypot(T.x - p.x, T.z - p.z); if (dd < 32) a = Math.atan2(T.x - p.x, T.z - p.z); else { const i = (p.idx + 8) % N; a = Math.atan2(P.px[i] - p.x, P.pz[i] - p.z); } if (T && T.me && dd < 90) hud[T.side ? 'warn2' : 'warn'] = .3; p.h += angd(p.h, a) * Math.min(1, 8 * dt); }
  p.x += Math.sin(p.h) * p.v * dt; p.z += Math.cos(p.h) * p.v * dt; locate(p, 1);
  if (Math.abs(p.d) > P.edge - .8) { if (P.open[p.idx]) { if (Math.abs(p.d) > P.edge + 2) return false; } else if (p.type === 'shield') { const s = Math.sign(p.d), i = p.idx, nx = P.rx[i] * s, nz = P.rz[i] * s, vx = Math.sin(p.h), vz = Math.cos(p.h), q = vx * nx + vz * nz; if (q > 0) { p.h = Math.atan2(vx - 2 * q * nx, vz - 2 * q * nz); p.bn = (p.bn || 0) + 1; dust.burst(p.x, p.y + .6, p.z, ['#fff', '#ffd24a'], 5, 6, .35); if (p.bn > 6) return false; } } else if (lob) p.v *= .5; else if (!p.target) return false; }
  const gy = groundY(p); if (lob) { p.vy -= 26 * dt; p.y += p.vy * dt; if (p.y < gy) { p.y = gy; p.vy = 0; p.v *= Math.exp(-3 * dt); if (p.type === 'frost') { blast(p, 8, 1); return false; } } if (p.life <= 0) { blast(p, 9, p.type === 'frost'); return false; } } else p.y = gy;
  p.m.position.set(p.x, p.y, p.z); if (p.type === 'arrow' || p.type === 'bolt') p.m.rotation.y = p.h; else p.m.rotation.y += 14 * dt;
  for (const k of R.karts) { if ((k.id === p.by && p.t < .5) || k.fall > 0 || k.out || k.ghostly > 0 || Math.abs(k.y - p.y) > 3.2) continue; if (Math.hypot(k.x - p.x, k.z - p.z) < 2.6 * Math.max(1, k.scale)) { if (lob) { blast(p, 9, p.type === 'frost'); return false; } if (k.mirror > 0 && !p.re) { p.h += Math.PI; p.by = k.id; p.target = null; p.t = 0; p.re = 1; Sound.fx('ward', .5); return true; } if (k.own) hit(k, 'spin', p.by, p.type); dust.burst(p.x, p.y + 1, p.z, ['#fff', '#ffd24a'], 10, 8, .5); return false; } }
  return true;
}

// ---------- the Hand of God's spells. tier = level needed, cost in coins
const SPELLS = {
  slap: { name: 'Slap', icon: 'quake', tier: 1, cost: 0, cd: 2.6, desc: 'Flatten the road with your palm. Always free.' },
  barrel: { name: 'Barrel', icon: 'tar', tier: 1, cost: 2, cd: .7, desc: 'Throw one down. It rolls back through the pack.' },
  slime: { name: 'Slime', icon: 'slime', tier: 1, cost: 3, cd: .9, desc: 'Flick a puddle that keeps on spinning carts.' },
  traps: { name: 'Bear Traps', icon: 'trap', tier: 2, cost: 5, cd: 1.5, desc: 'Scatter a handful of iron jaws.' },
  wave: { name: 'Wave', icon: 'gale', tier: 2, cost: 5, cd: 2, desc: 'Sweep your hand and blow riders sideways.' },
  boulder: { name: 'Boulder', icon: 'stone', tier: 3, cost: 8, cd: 1.5, desc: 'Lands hard, then rolls a long way.' },
  pinch: { name: 'Pluck', icon: 'hook', tier: 3, cost: 7, cd: 2.5, desc: 'Pick a rider up between finger and thumb.' },
  bolt: { name: 'Lightning', icon: 'wand', tier: 4, cost: 9, cd: 1.2, desc: 'Point. The quickest strike you own.' },
  ice: { name: 'Frost', icon: 'frost', tier: 4, cost: 8, cd: 2, desc: 'Glaze a whole corner with ice.' },
  meteor: { name: 'Meteorite', icon: 'fire', tier: 5, cost: 15, cd: 2, desc: 'Slow to fall, enormous when it does. Leaves lava.' },
  haunt: { name: 'Hauntings', icon: 'ghostly', tier: 5, cost: 13, cd: 3, desc: 'Let three ghosts off the leash.' },
  gift: { name: 'Tailwind', icon: 'potion', tier: 1, cost: 3, cd: 4, bless: 1, desc: 'A blessing. Speeds up riders in the ring. You earn when they gain places.' },
  aegis: { name: 'Guardian', icon: 'ward', tier: 2, cost: 4, cd: 6, bless: 1, desc: 'A blessing. Shields riders in the ring. You earn when they gain places.' },
  monster: { name: 'Lava Monster', icon: 'golem', tier: 6, cost: 50, cd: 60, desc: 'Wake the thing under the mountain.' },
};
const TIER_COST = [0, 0, 12, 20, 30, 42, 56], TIER_NAME = ['', 'Curious Spirit', 'Meddling Angel', 'Minor Deity', 'Thunderer', 'Wrathful God', 'Ender of Roads'];
// turns an aimed spell into zones; from = where the palm is, quick = wound-up throw
function castSpell(key, x, z, idx, from, lv, dir, quick, c) {
  const base = { x, z, i: idx, by: 'M', lv, from, c }, q = quick ? .62 : 1;
  switch (key) {
    case 'slap': castZone({ ...base, k: 'slap' }); break;
    case 'barrel': for (let i = 0; i < lv; i++) castZone({ ...base, k: 'barrel', delay: .8 * q + i * .18, x: x + (i ? (Math.random() - .5) * 11 : 0), z: z + (i ? (Math.random() - .5) * 11 : 0) }); break;
    case 'slime': castZone({ ...base, k: 'goo' }); break;
    case 'traps': for (let i = 0; i < 3 + lv * 2; i++) { const a = i * 2.4, r = 2.2 * Math.sqrt(i) + .5; castZone({ ...base, lv: 1, k: 'trap', x: x + Math.cos(a) * r * 1.5, z: z + Math.sin(a) * r * 1.5 }); } break;
    case 'wave': castZone({ ...base, k: 'wave', vx: dir[0], vz: dir[1] }); break;
    case 'boulder': castZone({ ...base, k: 'boulder', delay: 1 * q }); break;
    case 'pinch': castZone({ ...base, k: 'pinch' }); break;
    case 'bolt': for (let i = 0; i < lv; i++) castZone({ ...base, lv: 1, k: 'bolt', delay: .4 + i * .3, x: x + dir[0] * i * 9, z: z + dir[1] * i * 9 }); break;
    case 'ice': castZone({ ...base, k: 'ice' }); break;
    case 'meteor': castZone({ ...base, k: 'meteor', delay: 1.5 * q }); break;
    case 'haunt': for (let i = 0; i < 2 + lv; i++) castZone({ ...base, lv: 1, k: 'haunt', x: x + (Math.random() - .5) * 9, z: z + (Math.random() - .5) * 9 }); break;
    case 'gift': case 'aegis': castZone({ ...base, k: key }); break;
    case 'monster': emit({ t: 'monster', i: idx, lv }); break;
  }
}
