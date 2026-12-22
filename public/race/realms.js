// The people, animals and monsters that live beside the roads, and the set pieces of the Legend Cup maps.
// Called once while a map is built (see buildWorld). Everything here is for looks: none of it changes the race,
// except the acid in the lizard's stomach, which is an ordinary obstacle.
const FOLKOF = { // who lives where. Maps not listed get country folk
  gravewood: ['skel', 'monk', 'wizard'], crypt: ['skel', 'skelw', 'monk'], pumpkin: ['skel', 'farmer', 'wife', 'bard'], mire: ['skel', 'wizard', 'monk'],
  kitchen: ['chef'], skycitadel: ['wizard', 'monk', 'noble'], cloudreach: ['wizard', 'monk', 'bard'], moon: ['wizard'], worldsend: ['skelw', 'skel', 'wizard'],
  undercroft: ['drinker', 'guard', 'bard', 'monk'], banner: ['guard', 'noble', 'drinker', 'bard', 'wife', 'smith', 'porter'], tourney: ['guard', 'noble', 'fan', 'fan2', 'bard'],
  goblin: ['miner', 'porter', 'smith'], dragonmaw: ['skelw', 'miner'], bonefield: ['skel', 'miner'], dunes: ['porter', 'drinker', 'farmer'],
  deepdark: [], timeslip: ['farmer', 'wife', 'guard'],
  bigtop: ['fan', 'fan2', 'bard', 'wife', 'noble'], carousel: ['fan', 'fan2', 'bard', 'wife'], helter: ['fan', 'fan2', 'bard', 'farmer'], wheel: ['fan', 'fan2', 'bard', 'noble'],
  tidepools: ['porter', 'farmer', 'wife', 'drinker'], wreckers: ['porter', 'drinker', 'skel'], drowned: ['skel', 'skelw', 'monk'], leviathan: ['skel', 'skelw'],
  cogworks: ['smith', 'miner', 'porter'], minecart: ['miner', 'porter', 'smith'], foundry: ['smith', 'miner'], gearspire: ['smith', 'miner', 'guard'],
  library: ['wizard', 'monk'], stairs: ['wizard', 'monk', 'noble'], portals: ['wizard', 'monk', 'bard'], starspire: ['wizard'],
};
const ANIMAL_MAPS = /^(kingsroad|harvest|millers|saltmarsh|peasant|fairday|banner|tourney|northlight|frostpeak)$/, DRAGON_MAPS = /^(dragonmaw|worldsend|frostpeak|peasant|gravewood|skycitadel|deepdark|glacier)$/;

function dressRealm(W, c) {
  const { T, P } = W, N = P.N, E = P.edge, hw = P.hw, { put, lists, landY, rnd } = c, at = W.at, K = () => race && race.W === W ? race.karts : [], Q = Math.random;
  const all = []; // everything that walks or turns towards carts
  const folkT = FOLKOF[T.id] || ['farmer', 'wife', 'smith', 'porter', 'bard', 'drinker', 'guard', 'monk'], pick = L => L[rnd() * L.length | 0];
  const ground = (x, z) => landY(x, z), clear = (x, z) => { const q = c.near(x, z); return q[0] > E + 3 && !(P.tun[q[1]] && q[0] < E + 40); };
  const opt = ty => /drake|wyrm/.test(ty) ? { blob: false, far: 2500, shadow: false } : /apato|giant|troll/.test(ty) ? { far: 900 } : undefined, add = (type, o) => { const C = W.crowd(type, type in FOLK ? 120 : 60, opt(type)); if (!C.B || T.float && o.y < T.seaY) return null; o = C.add({ s: type in FOLK ? 2.8 : 2.4, ...o }); if (!o.c || !C.has(o.c)) o.c = C.has('Idle') ? 'Idle' : Object.keys(C.B.clips)[0]; o.base = o.c; o.C = C; all.push(o); return o; };
  const have = (type, clip) => { const C = W.crowd(type, type in FOLK ? 120 : 60, opt(type)); return C.B && C.has(clip) ? clip : null; };
  // ---------- people at their doors
  if (folkT.length) {
    let n = 0; const jobs = { home: ['sweep', 'talk', 'wave', 'work'], tavern: ['drink', 'strum', 'dance', 'Sit_Chair_Idle'], market: ['talk', 'carry', 'wave'], blacksmith: ['hammer'], church: ['pray', 'sweep', 'talk'], windmill: ['work', 'carry'], watermill: ['work', 'carry'], lumbermill: ['work', 'carry'], mine: ['work', 'carry'], barracks: ['guard', 'point'], tower: ['guard'], castle: ['guard', 'talk'], well: ['talk', 'drink'], tent: ['strum', 'dance', 'talk'], stew: ['hammer', 'talk'], food: ['talk'] };
    for (const id in lists) { const kind = Object.keys(jobs).find(k => id.startsWith(k)); if (!kind) continue;
      for (const [x, , z, ry, s] of lists[id]) { if (n > 150 || rnd() < .25) continue; const f = s * (kind === 'castle' ? 1.6 : kind === 'tower' ? .7 : .85), fx = x + Math.sin(ry) * f, fz = z + Math.cos(ry) * f; if (!clear(fx, fz)) continue; const y = ground(fx, fz), job = pick(jobs[kind]);
        const who = job === 'hammer' ? (folkT.includes('chef') ? 'chef' : 'smith') : job === 'guard' || job === 'point' ? (folkT.includes('guard') ? 'guard' : folkT.includes('skelw') ? 'skelw' : pick(folkT)) : job === 'pray' ? (folkT.includes('monk') ? 'monk' : pick(folkT)) : job === 'strum' ? 'bard' : job === 'drink' ? 'drinker' : job === 'work' ? (kind === 'mine' ? 'miner' : folkT.includes('farmer') ? 'farmer' : pick(folkT)) : job === 'carry' ? 'porter' : pick(folkT);
        const type = folkT.includes(who) || /bard|drinker|porter|smith|miner/.test(who) && folkT.length > 2 ? who : pick(folkT);
        if (job === 'talk') { const a = rnd() * 6.28; for (const q of [0, 1]) { const ox = fx + Math.cos(a) * (q ? .8 : -.8), oz = fz + Math.sin(a) * (q ? .8 : -.8); add(q ? pick(folkT) : type, { x: ox, y, z: oz, ry: a + (q ? -1.57 : 1.57), c: have(type, 'talk') || 'Idle', t: rnd() * 5, react: 1 }); } n += 2; continue; }
        if (job === 'carry' || (kind === 'home' && rnd() < .3)) { const b = rnd() * 6.28, L = 10 + rnd() * 14, bx = fx + Math.cos(b) * L, bz = fz + Math.sin(b) * L; if (!clear(bx, bz)) continue; add(type === 'porter' ? 'porter' : type, { x: fx, y, z: fz, c: type === 'porter' ? 'carry' : 'Walking_A', walk: { ax: fx, az: fz, ay: y, bx, bz, by: ground(bx, bz), u: rnd(), sp: 1.5 }, react: 1 }); n++; continue; }
        if (job === 'dance' || job === 'strum') { add('bard', { x: fx, y, z: fz, ry: ry + Math.PI, c: 'strum', react: 1 }); for (let q = 0; q < 2; q++) { const a = rnd() * 6.28; add(pick(folkT), { x: fx + Math.cos(a) * 2.2, y, z: fz + Math.sin(a) * 2.2, ry: a + Math.PI, c: have(folkT[0], 'dance') ? 'dance' : 'Cheer', t: rnd() * 5, react: 1 }); } n += 3; continue; }
        add(type, { x: fx, y, z: fz, ry: ry + Math.PI + (rnd() - .5), c: job, t: rnd() * 5, react: 1 }); n++; } }
    // folk walking the verges, who stop and wave when a cart goes by
    for (let k = 0; k < 18; k++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, d = s * (E + 3 + rnd() * 6), j = (i + 12 + (rnd() * 20 | 0)) % N, A = at(i, d), B = at(j, d); if (!clear(A.x, A.z) || !clear(B.x, B.z) || P.tun[i] || P.tun[j] || P.open[i] || P.gap[i]) continue; add(pick(folkT), { x: A.x, y: A.y, z: A.z, c: 'Walking_A', walk: { ax: A.x, az: A.z, ay: ground(A.x, A.z), bx: B.x, bz: B.z, by: ground(B.x, B.z), u: rnd(), sp: 1.3 }, react: 1 }); }
  }
  // ---------- crowds at the start and at the best corners
  const fans = T.id === 'deepdark' ? ['goblin'] : T.id === 'timeslip' ? ['fan', 'fan2', 'farmer'] : FOLKOF[T.id] && !FOLKOF[T.id].includes('fan') ? FOLKOF[T.id] : ['fan', 'fan2', ...folkT.slice(0, 3)];
  const stands = [0, ...[.17, .42, .63, .86].map(u => { for (let k = 0; k < 40; k++) { const i = Math.floor((u + k * .004) * N) % N; if (P.calm(i) && !P.tun[i] && !P.bridge[i]) return i; } return -1; }).filter(i => i > 0)];
  if (T.float) { const R = []; for (const i0 of stands) for (const s of [-1, 1]) for (let k = 0; k < (i0 ? 7 : 10); k++) { const i = (i0 + k * 2 - (i0 ? 7 : 3) + N) % N, v = at(i, s * (E + 3.9)); R.push(part(box(6.6, .3, 4.3), k % 2 ? '#9a6a3e' : '#86582f', v.x, P.py[i] + .55, v.z, 0, P.th[i], 0), part(box(5.6, .7, .8), '#5a3a24', v.x, P.py[i] + .1, v.z, 0, P.th[i], 0)); } const m = new THREE.Mesh(merge(R), MAT.vc); m.receiveShadow = true; W.G.add(m); } // rafts for the crowd
  for (const i0 of stands) for (const s of [-1, 1]) for (let r = 0; r < (T.id === 'fairday' ? 3 : 2); r++) for (let k = 0; k < (i0 ? 7 : 10); k++) { const i = (i0 + k * 2 - (i0 ? 7 : 3) + N) % N, d = s * (E + 2.2 + r * 2.4 + rnd() * .6), v = at(i, d); if (P.open[i] || P.gap[i] || P.tun[i] || !clear(v.x, v.z) && c.near(v.x, v.z)[0] < E + 1.5) continue; const ty = pick(fans), y = T.float ? P.py[i] + .75 : ground(v.x, v.z), face = Math.atan2(P.px[i] - v.x, P.pz[i] - v.z); add(ty, { x: v.x, y: Math.max(y, P.py[i] - .5), z: v.z, ry: face, c: ty === 'goblin' ? (rnd() < .5 ? 'Jump' : 'Idle') : pick(['Cheer', 'Cheer', 'wave', 'point', 'dance']), t: rnd() * 9, sp: .8 + rnd() * .4, fan: 1, react: 1 }); }
  // ---------- animals in the fields
  if (ANIMAL_MAPS.test(T.id) && T.terrain) {
    const herd = T.id === 'frostpeak' || T.id === 'northlight' ? ['sheep', 'horse'] : ['cow', 'sheep', 'pig', 'horse', 'sheep', 'cow'];
    for (let h = 0; h < 7; h++) { let p = null; for (let tr = 0; tr < 20 && !p; tr++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, v = at(i, s * (E + 22 + rnd() * 50)); if (clear(v.x, v.z) && c.near(v.x, v.z)[0] > E + 18) p = v; } if (!p) continue; const ty = herd[h % herd.length], n = ty === 'horse' ? 3 : 4 + (rnd() * 4 | 0), S = { cow: 2.3, horse: 2.5, pig: 1.2, sheep: 1.5 }[ty];
      for (let k = 0; k < n; k++) { const x = p.x + (rnd() - .5) * 14, z = p.z + (rnd() - .5) * 14; if (!clear(x, z)) continue; const o = add(ty, { x, y: ground(x, z), z, ry: rnd() * 6.28, s: S, c: rnd() < .6 ? (have(ty, 'Eating') || have(ty, 'Idle_Eating') || 'Idle') : 'Idle', t: rnd() * 9, roam: { cx: p.x, cz: p.z, r: 16, wait: rnd() * 8 }, shy: 1 }); } }
    for (const id in lists) if (/^(home|well|windmill)/.test(id)) for (const [x, , z, ry, s] of lists[id].slice(0, 6)) { if (rnd() < .5) continue; for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, hx = x + Math.sin(ry) * s * .9 + Math.cos(a) * 3, hz = z + Math.cos(ry) * s * .9 + Math.sin(a) * 3; if (!clear(hx, hz)) continue; add('hen', { x: hx, y: ground(hx, hz), z: hz, s: .75, ry: rnd() * 6.28, c: rnd() < .5 ? 'Idle_Peck' : 'Idle', t: rnd() * 5, roam: { cx: hx, cz: hz, r: 4, wait: rnd() * 4 }, shy: 1 }); } }
  }
  // ---------- dragons overhead
  if (DRAGON_MAPS.test(T.id)) { const [cx, cz] = W.c, sz = Math.max(W.bb[2] - W.bb[0], W.bb[3] - W.bb[1]); for (let k = 0; k < (T.id === 'dragonmaw' ? 4 : 2); k++) { const o = add('drake', { s: 7 + rnd() * 4, c: 'Fast_Flying', tint: ['#ffffff', '#ffd0c0', '#d0e0ff', '#e0ffd0'][k % 4], blob: 0 }); if (o) o.fly = { cx, cz, r: sz * (.25 + rnd() * .3), h: 70 + rnd() * 60, sp: .05 + rnd() * .04, a: rnd() * 6.28, dip: rnd() * 6 }; } }
  // ---------- the Legend Cup set pieces
  if (SET[T.id]) SET[T.id](W, c, { add, all, ground, clear, pick, at, E, hw, N, K });
  // ---------- movement and manners: walk, graze, fly, and turn to watch the carts
  let tick = 0; const _v = new V3();
  W.anim.push((dt, t) => {
    const KK = K(); tick++;
    for (let j = 0; j < all.length; j++) { const o = all[j];
      if (o.walk) { const w = o.walk, L = Math.hypot(w.bx - w.ax, w.bz - w.az) || 1; if (!o.stop) w.u += dt * w.sp / L; const q = w.u % 2, f = q > 1 ? 2 - q : q; o.x = lerp(w.ax, w.bx, f); o.z = lerp(w.az, w.bz, f); o.y = lerp(w.ay, w.by, f); o.ry = Math.atan2(w.bx - w.ax, w.bz - w.az) + (q > 1 ? Math.PI : 0); }
      if (o.roam) { const r = o.roam; if (r.to) { const dx = r.to[0] - o.x, dz = r.to[1] - o.z, d = Math.hypot(dx, dz), sp = r.run ? 7 : 1.3; if (d < .5) { r.to = null; r.run = 0; r.wait = 3 + Q() * 8; o.c = o.base; } else { o.x += dx / d * Math.min(d, sp * dt); o.z += dz / d * Math.min(d, sp * dt); o.ry += angd(o.ry, Math.atan2(dx, dz)) * Math.min(1, 6 * dt); o.y = lerp(o.y, r.ty, Math.min(1, dt * 2)); } } else if ((r.wait -= dt) < 0) { const a = Q() * 6.28, q = Q() * r.r; r.to = [r.cx + Math.cos(a) * q, r.cz + Math.sin(a) * q]; r.ty = o.y; o.c = o.C.has('Walk') ? 'Walk' : o.C.has('Run') ? 'Run' : o.base; } }
      if (o.fly) { const f = o.fly; f.a += dt * f.sp; const a = f.a, dip = Math.max(0, Math.sin(a * .7 + f.dip)) ** 6 * .55; o.x = f.cx + Math.cos(a) * f.r; o.z = f.cz + Math.sin(a) * f.r; o.y = f.h * (1 - dip) + 20 * dip; o.ry = Math.atan2(-Math.sin(a), Math.cos(a)); o.rz = -.35; continue; }
      if (!o.react || (j + tick) % 6) continue; // a sixth of them each frame
      let near = 1e9, nk = null; for (const k of KK) { const d = (k.x - o.x) ** 2 + (k.z - o.z) ** 2; if (d < near) { near = d; nk = k; } }
      if (o.shy && near < 200 && o.roam) { const a = Math.atan2(o.x - nk.x, o.z - nk.z); o.roam.to = [o.x + Math.sin(a) * 14, o.z + Math.cos(a) * 14]; o.roam.ty = o.y; o.roam.run = 1; o.c = o.C.has('Gallop') ? 'Gallop' : o.C.has('Run') ? 'Run' : o.base; continue; }
      if (o.fan) { if (near < 900 && nk) o.sp = 1.5; else o.sp = 1; continue; }
      if (near < 500 && nk) { if (!o.stop) { o.stop = 1; o.c = o.C.has('Cheer') && Q() < .5 ? 'Cheer' : o.C.has('wave') ? 'wave' : o.base; } if (!o.walk || o.stop) o.ry += angd(o.ry, Math.atan2(nk.x - o.x, nk.z - o.z)) * .5; }
      else if (o.stop) { o.stop = 0; o.c = o.base; }
    }
  });
}

// ---------- set pieces, one per Legend Cup map
const SET = {
  // ---- the Grand Carnival: a big wheel, a carousel and a big top on every road
  bigtop: (W, c, h) => FAIR(W, c, h, ['top', 'carousel', 'wheel']), carousel: (W, c, h) => FAIR(W, c, h, ['carousel', 'top', 'carousel']), helter: (W, c, h) => FAIR(W, c, h, ['slide', 'wheel', 'top']), wheel: (W, c, h) => FAIR(W, c, h, ['wheel', 'carousel', 'top']),
  tidepools: (W, c, h) => DEEP(W, c, h, 2), wreckers: (W, c, h) => DEEP(W, c, h, 4), drowned: (W, c, h) => DEEP(W, c, h, 5), leviathan: (W, c, h) => DEEP(W, c, h, 8),
  cogworks: (W, c, h) => COGS(W, c, h, 7), minecart: (W, c, h) => COGS(W, c, h, 4), foundry: (W, c, h) => COGS(W, c, h, 6), gearspire: (W, c, h) => COGS(W, c, h, 9),
  library: (W, c, h) => ARCANE(W, c, h, 1), stairs: (W, c, h) => ARCANE(W, c, h, 0), portals: (W, c, h) => ARCANE(W, c, h, 2), starspire: (W, c, h) => ARCANE(W, c, h, 0),
  // the castle: a red carpet up the stairs, guards along the walls, the King on his throne, and a window to ride through
  peasant(W, c, h) {
    const { T, P } = W, N = P.N, t = P.tuns.find(q => q.s === 'castle'); if (!t) return; const inT = i => (i - t.a + N) % N <= t.L, E = P.edge, hw = P.hw;
    const carpet = canvasTex(64, 256, (g, w, hh) => { g.fillStyle = '#a3202f'; g.fillRect(0, 0, w, hh); g.fillStyle = '#ffd24a'; g.fillRect(0, 0, 5, hh); g.fillRect(w - 5, 0, 5, hh); g.fillStyle = '#7a1824'; for (let y = 0; y < hh; y += 32) g.fillRect(8, y, w - 16, 3); g.fillStyle = '#e8b030'; for (let y = 16; y < hh; y += 64) { g.beginPath(); g.moveTo(w / 2, y - 8); g.lineTo(w / 2 + 7, y); g.lineTo(w / 2, y + 8); g.lineTo(w / 2 - 7, y); g.fill(); } }, true);
    c.strip([[-hw * .62, .07], [hw * .62, .07]], c.lam({ map: carpet, polygonOffset: true, polygonOffsetFactor: -2 }), 12, i => !inT(i) || !inT((i + 1) % N));
    const flags = canvasTex(128, 128, (g, w) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = ['#a39686', '#958878', '#aea08e', '#8a7f74'][(x * 3 + y * 5) % 4]; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } }, true), fm = c.lam({ map: flags, polygonOffset: true, polygonOffsetFactor: -1 }); for (const s of [-1, 1]) c.strip([[s * hw, .04], [s * (E + .9), .04]], fm, 8, i => !inT(i) || !inT((i + 1) % N), [0, 2]);
    // steps: a stone lip across the road every few metres where it climbs
    const steps = []; for (let k = 4; k < t.L - 3; k += 3) { const i = (t.a + k) % N; if (P.slope[i] < .06) continue; steps.push(i); } const sg = new THREE.BoxGeometry(1, 1, 1), sm = new THREE.InstancedMesh(sg, c.lam({ color: '#c8bca8' }), steps.length * 2), ob = new THREE.Object3D(); steps.forEach((i, n) => { for (const q of [-1, 1]) { const v = W.at(i, q * (hw + 1.6), .4); ob.position.copy(v); ob.rotation.set(0, P.th[i], 0); ob.scale.set(3.2, .8 + P.slope[i] * 3, 1.4); ob.updateMatrix(); sm.setMatrixAt(n * 2 + (q > 0), ob.matrix); } }); sm.castShadow = true; W.G.add(sm);
    for (let k = 6, n = 0; k < t.L - 4; k += 7, n++) { const i = (t.a + k) % N; for (const s of [-1, 1]) { const v = W.at(i, s * (E - .4), 0); c.put('banner_triple_red', v.x, v.y + 2.5, v.z, P.th[i] + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 3.4); if (n % 2 === 0) { const g = W.at(i, s * (hw + 3.6), 0); h.add('guard', { x: g.x, y: g.y, z: g.z, ry: P.th[i] - s * Math.PI / 2, c: 'guard', t: n, react: 1, base: 'guard' }); } } }
    // the throne room, near the top
    { const i = (t.a + Math.floor(t.L * .82)) % N, s = 1, v = W.at(i, s * (hw + 4.5), 0), ry = P.th[i] - s * Math.PI / 2, g = new THREE.Group(); g.position.copy(v); g.rotation.y = ry;
      g.add(new THREE.Mesh(merge([part(box(6, .8, 5), '#8a7f74', 0, .4, 0), part(box(5, .4, 4), '#a3202f', 0, .9, 0), part(box(2.6, .9, 2.2), GOLD, 0, 1.5, -.3), part(box(2.6, 4.4, .5), GOLD, 0, 3.2, -1.3), part(box(2.2, 3.6, .3), '#b3283f', 0, 3.2, -1.05), part(box(2.4, .5, 1.8), '#b3283f', 0, 2.05, -.2), ...[-1, 1].flatMap(q => [part(box(.4, 1.4, 2), GOLD, q * 1.3, 2.2, -.3), part(sph(.35, 8), GOLD, q * 1.3, 5.5, -1.3)]), part(cone(.5, 1, 4), GOLD, 0, 5.8, -1.3)]), MAT.vc)); g.traverse(o => { o.castShadow = true; }); W.G.add(g);
      const kv = W.at(i, s * (hw + 4.6), 2.1); h.add('noble', { x: kv.x - Math.sin(ry) * .3, y: kv.y - .1, z: kv.z - Math.cos(ry) * .3, ry, c: 'Sit_Chair_Idle', s: 2.9 });
      for (const [a, b, ty, cl] of [[-5, 1, 'noble', 'talk'], [5, 1, 'noble', 'talk'], [-3, 4, 'bard', 'dance'], [3, 4, 'guard', 'guard']]) { const j = (i + Math.round(a / 2) + N) % N, q = W.at(j, s * (hw + b), 0); h.add(ty, { x: q.x, y: q.y, z: q.z, ry: ry + (a > 0 ? -.4 : .4), c: cl, t: a, react: 1, base: cl }); } }
    // the chapel window over the way out. The first cart through breaks it; it mends itself when nobody is looking
    { const i = t.b, Wd = E + .9, sh = new THREE.Shape(); for (let k = 0; k <= 24; k++) { const a = Math.PI * k / 24, x = -Math.cos(a) * Wd, y = -1.2 + Math.sin(a) ** .85 * 13.6; k ? sh.lineTo(x, y) : sh.moveTo(x, y); }
      const tex = canvasTex(512, 512, (g, w, hh) => { g.fillStyle = '#1a1020'; g.fillRect(0, 0, w, hh); const C = ['#d8324a', '#2f6fe0', '#ffd24a', '#3fae5a', '#a050d0', '#ff8a2a', '#5fd0f0']; for (let r = 9; r > 0; r--) for (let a = 0; a < 18; a++) { g.fillStyle = C[(r * 3 + a) % C.length]; g.beginPath(); g.moveTo(w / 2, hh * .62); g.arc(w / 2, hh * .62, r * 32, a / 18 * 6.283, (a + 1) / 18 * 6.283); g.closePath(); g.fill(); g.strokeStyle = '#1a1020'; g.lineWidth = 6; g.stroke(); } g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(w / 2, hh * .62, 28, 0, 7); g.fill(); g.fillStyle = '#1a1020'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 6, hh); for (let y = 0; y < hh; y += 80) g.fillRect(0, y, w, 6); });
      const geoW = new THREE.ShapeGeometry(sh), uv = geoW.attributes.uv, pa = geoW.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, (pa.getX(k) + Wd) / (2 * Wd), (pa.getY(k) + 1.2) / 15); const glass = new THREE.Mesh(geoW, new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .88, side: THREE.DoubleSide })); const v = W.at(i, 0, 0); glass.position.copy(v); glass.rotation.y = P.th[i]; W.G.add(glass);
      let gone = 0; W.anim.push((dt, tt) => { const KK = h.K(); let near = false; for (const k of KK) { const q = (i - k.idx + N) % N; if (q < 3 && Math.abs(k.d) < Wd) near = true; } if (!gone && near) { gone = 4; glass.visible = false; const m = { x: v.x, y: v.y + 6, z: v.z }; fx.burst(m, ['#d8324a', '#2f6fe0', '#ffd24a', '#3fae5a', '#a050d0', '#ffffff'], 70, 22, 1.6); for (let n = 0; n < 40; n++) dust.add(v.x + (Math.random() - .5) * Wd * 1.6, v.y + 1 + Math.random() * 12, v.z, pickOf(['#d8324a', '#2f6fe0', '#ffd24a', '#3fae5a', '#a050d0', '#fff2b0']), .5, 1.6, P.tx[i] * 22 + (Math.random() - .5) * 14, 4 + Math.random() * 8, P.tz[i] * 22 + (Math.random() - .5) * 14, 18); near3(m, 'glass', 1); } if (gone > 0 && !near) { gone -= dt; if (gone <= 0) { gone = 0; glass.visible = true; } } }); }
    // the castle from outside: towers down both walls, a gatehouse at each end, battlements and flags on the roof
    { const tw = new Set(); for (let k = 0; k <= t.L; k += 26) tw.add(Math.min(k, t.L)); tw.add(t.L); for (const k of tw) { const i = (t.a + k) % N, end = k === 0 || k === t.L; for (const s of [-1, 1]) { const v = W.at(i, s * (E + (end ? 5.5 : 4.2)), 0); c.put(end ? 'tower_B_red' : 'tower_A_red', v.x, v.y - 3, v.z, P.th[i], end ? 15 : 11, T.tint); } }
      const mg = new THREE.BoxGeometry(1.3, 1.6, 1.3), L = []; for (let k = 1; k < t.L; k += 2) for (const s of [-1, 1]) L.push(W.at((t.a + k) % N, s * (E + 3.2), 16.6)); const mm = new THREE.InstancedMesh(mg, c.lam({ color: '#d8d0c4' }), L.length), ob = new THREE.Object3D(); L.forEach((v, n) => { ob.position.copy(v); ob.updateMatrix(); mm.setMatrixAt(n, ob.matrix); }); mm.castShadow = true; W.G.add(mm);
      for (let k = 10; k < t.L - 5; k += 22) { const v = W.at((t.a + k) % N, 0, 24); c.put('flag_red', v.x, v.y - .5, v.z, P.th[(t.a + k) % N], 4); }
      for (const [i, q] of [[t.a, -1], [t.b, 1]]) { const v = W.at(i, 0, 16.5); c.put('banner_triple_red', v.x - P.tx[i] * q * .2, v.y - 1, v.z - P.tz[i] * q * .2, P.th[i] + (q < 0 ? Math.PI : 0), 5); } }  },
  // the market: stalls, bunting across the road, and a maypole with dancers
  fairday(W, c, h) {
    const { P } = W, N = P.N, E = P.edge, hw = P.hw, rnd = c.rnd, CL = ['#d8324a', '#ffd24a', '#2f6fe0', '#3fae5a', '#ff8a2a', '#a050d0', '#ffffff'];
    // bunting
    const pos = [], col = []; for (let k = 0; k < 14; k++) { const i = Math.floor((k + .5) / 14 * N); if (P.tun[i] || P.open[i] || P.gap[i] || P.bridge[i]) continue; const A = W.at(i, -E - 1, 9.5), B = W.at(i, E + 1, 9.5), n = 22; for (let q = 0; q < n; q++) { const f0 = q / n, f1 = (q + .7) / n, sag = f => Math.sin(f * Math.PI) * 2.2, p0 = A.clone().lerp(B, f0), p1 = A.clone().lerp(B, f1), m = p0.clone().lerp(p1, .5); p0.y -= sag(f0); p1.y -= sag(f1); m.y -= sag((f0 + f1) / 2) + 1.3; pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, m.x, m.y, m.z); const cc = new THREE.Color(CL[q % CL.length]); for (let r = 0; r < 3; r++) col.push(cc.r, cc.g, cc.b); } for (const s of [-1, 1]) { const v = W.at(i, s * (E + 1), 0); c.put('flag_red', v.x, v.y, v.z, P.th[i], 2.2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); W.G.add(new THREE.Mesh(g, MAT.vc));
    // stalls along the verges, each with someone selling and someone buying
    const awn = (a, b) => merge([part(box(4.4, 1.2, 2.6), WOOD, 0, .6, 0), part(box(4.6, .2, 2.8), '#f4e6c4', 0, 1.25, 0), ...[-2, 2].flatMap(x => [part(box(.2, 3.2, .2), WOOD2, x, 1.6, -1.2), part(box(.2, 3.2, .2), WOOD2, x, 1.6, 1.2)]), ...[0, 1, 2, 3, 4, 5].map(q => part(box(.78, .12, 3.2), q % 2 ? a : b, -1.95 + q * .78, 3.3, 0, .25)), part(sph(.3, 6), '#d8324a', -1, 1.5, 0), part(sph(.3, 6), '#7fae3a', 0, 1.5, .3), part(sph(.3, 6), '#ffb03a', 1, 1.5, -.2)]);
    for (let k = 0; k < 26; k++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (E + 5 + rnd() * 6)); if (P.tun[i] || P.open[i] || !h.clear(v.x, v.z)) continue; const m = new THREE.Mesh(awn(CL[k % 5], '#ffffff'), MAT.vc), y = h.ground(v.x, v.z), ry = Math.atan2(P.px[i] - v.x, P.pz[i] - v.z); m.position.set(v.x, y, v.z); m.rotation.y = ry; m.castShadow = true; W.G.add(m); const bx = v.x - Math.sin(ry) * 1.8, bz = v.z - Math.cos(ry) * 1.8; h.add(h.pick(['farmer', 'wife', 'drinker']), { x: bx, y, z: bz, ry, c: 'talk', react: 1 }); const fx2 = v.x + Math.sin(ry) * 2.4, fz = v.z + Math.cos(ry) * 2.4; h.add(h.pick(['noble', 'wife', 'fan', 'fan2']), { x: fx2, y, z: fz, ry: ry + Math.PI, c: 'talk', t: 1, react: 1 }); }
    // the maypole, on the inside of the first long bend
    { let best = 0, bi = 0; for (let i = 0; i < N; i += 4) { if (Math.abs(P.curv[i]) > best && !P.tun[i]) { best = Math.abs(P.curv[i]); bi = i; } } const s = P.curv[bi] > 0 ? 1 : -1, v = W.at(bi, s * (E + 16)), y = h.ground(v.x, v.z), pole = new THREE.Group(); pole.position.set(v.x, y, v.z); W.G.add(pole);
      pole.add(new THREE.Mesh(merge([part(cyl(.35, .45, 16, 10), '#f4e6c4', 0, 8, 0), part(sph(.8, 10), GOLD, 0, 16.4, 0), part(cone(1.6, 1.2, 10), '#3fae5a', 0, 15.2, 0)]), MAT.vc)); const rib = []; for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283, d = h.add(h.pick(['wife', 'fan', 'fan2', 'farmer', 'bard']), { x: v.x, y, z: v.z, c: 'Walking_A', react: 0 }); const r = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: CL[q % CL.length], side: THREE.DoubleSide })); r.frustumCulled = false; pole.add(r); rib.push([a, d, r]); }
      W.anim.push((dt, t) => { rib.forEach(([a, d, r], q) => { const b = a + t * .5 * (q % 2 ? 1 : -1), R = 6 + Math.sin(t * 2 + q) * .8; if (d) { d.x = v.x + Math.cos(b) * R; d.z = v.z + Math.sin(b) * R; d.y = y; d.ry = b + (q % 2 ? 0 : Math.PI); } const P2 = [0, 15.5, 0, Math.cos(b) * R, 2.2, Math.sin(b) * R, Math.cos(b) * R, 1.8, Math.sin(b) * R, 0, 15.5, 0, Math.cos(b) * R, 1.8, Math.sin(b) * R, 0, 15.1, 0]; r.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); }); }); }
  },
  // the deep: a roof of stone teeth, goblin camps round their fires, and cages over the drop
  deepdark(W, c, h) {
    const { P, T } = W, N = P.N, E = P.edge, rnd = c.rnd, [x0, z0, x1, z1] = W.bb, n = 220, sg = merge([part(cone(1, 1, 6), '#4a4050', 0, -.5, 0, Math.PI), part(cone(.55, .6, 5), '#5a5060', .5, -.9, .2, Math.PI)]), im = new THREE.InstancedMesh(sg, MAT.vc, n), o = new THREE.Object3D(); let m = 0;
    for (let k = 0; k < n * 3 && m < n; k++) { const x = lerp(x0 - 80, x1 + 80, rnd()), z = lerp(z0 - 80, z1 + 80, rnd()), q = c.near(x, z), top = P.py[q[1]] + 52 + rnd() * 30; o.position.set(x, top, z); const s = 5 + rnd() * 12; o.scale.set(s * .6, s * (2 + rnd() * 3), s * .6); o.rotation.y = rnd() * 6; o.updateMatrix(); im.setMatrixAt(m++, o.matrix); } im.count = m; W.G.add(im);
    // a dim glow in the dark so the roof can be seen
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 600, z1 - z0 + 600), new THREE.MeshBasicMaterial({ color: '#140e18', side: THREE.DoubleSide, fog: true })); roof.rotation.x = Math.PI / 2; roof.position.set((x0 + x1) / 2, Math.max(...P.py) + 78, (z0 + z1) / 2); W.G.add(roof);
    // goblin camps
    const tents = c.lists.tent || [], fireM = new THREE.MeshBasicMaterial({ vertexColors: true }), fireG = merge([part(cone(1, 2.4, 7), '#ff6a14', 0, 1.2, 0), part(cone(.6, 1.8, 6), '#ffd24a', 0, 1, 0), ...[0, 1, 2, 3, 4].map(q => part(cyl(.18, .18, 2.2, 5), WOOD2, Math.cos(q * 1.26) * .8, .2, Math.sin(q * 1.26) * .8, 0, q * 1.26, 1.4))]), flames = [];
    for (const [x, , z, ry, s] of tents) { const fx2 = x + Math.sin(ry) * s * 1.1, fz = z + Math.cos(ry) * s * 1.1; if (!h.clear(fx2, fz)) continue; const y = h.ground(fx2, fz), f = new THREE.Mesh(fireG, fireM); f.position.set(fx2, y, fz); W.G.add(f); flames.push(f); c.glowPts.push(fx2, y + 2.4, fz); for (let q = 0; q < 6; q++) { const a = q / 6 * 6.283 + rnd(), r = 3.6 + rnd(); h.add('goblin', { x: fx2 + Math.cos(a) * r, y, z: fz + Math.sin(a) * r, ry: Math.atan2(-Math.cos(a), -Math.sin(a)), s: 2.5, c: h.pick(['Jump', 'Idle', 'Attack', 'Jump']), t: rnd() * 5, sp: .7 + rnd() * .5, react: 1 }); } }
    W.anim.push((dt, t) => flames.forEach((f, q) => { f.scale.set(1, .85 + Math.sin(t * 13 + q) * .15, 1); f.rotation.y = t * 2 + q; }));
    // giants at work far off: one carries a boulder, one sleeps against the wall
    for (let k = 0; k < 5; k++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (E + 50 + rnd() * 40)); if (!h.clear(v.x, v.z)) continue; const B = W.at((i + 40) % N, s * (E + 55 + rnd() * 40)); h.add(k % 2 ? 'troll' : 'giant', { x: v.x, y: h.ground(v.x, v.z), z: v.z, s: 22 + rnd() * 8, c: 'Walk', walk: { ax: v.x, az: v.z, ay: h.ground(v.x, v.z), bx: B.x, bz: B.z, by: h.ground(B.x, B.z), u: rnd(), sp: 2.4 } }); }
    // cages on chains, each with a hopeful skeleton
    for (let k = 0; k < 10; k++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (E + 4 + rnd() * 10)); if (P.tun[i]) continue; const y = P.py[i] + 9 + rnd() * 6, cg = new THREE.Mesh(GEO.cage || (GEO.cage = merge([part(cyl(1.6, 1.6, .2, 10), IRON, 0, 0, 0), part(cyl(1.6, 1.6, .2, 10), IRON, 0, 3.6, 0), part(cone(1.7, 1.2, 10), IRON, 0, 4.3, 0), ...Array.from({ length: 10 }, (_, q) => part(cyl(.07, .07, 3.6, 4), IRON, Math.cos(q * .628) * 1.55, 1.8, Math.sin(q * .628) * 1.55)), part(cyl(.08, .08, 40, 4), '#3a3a40', 0, 24.8, 0)])), MAT.vc); cg.position.set(v.x, y, v.z); W.G.add(cg); const sk = h.add('skel', { x: v.x, y: y + .1, z: v.z, s: 2.3, ry: Math.atan2(P.px[i] - v.x, P.pz[i] - v.z), c: 'fear', react: 0 }); W.anim.push((dt, t) => { const a = Math.sin(t * .9 + k) * .08; cg.rotation.z = a; if (sk) sk.x = v.x + Math.sin(a) * -1; }); }
    // the cells: bars down both walls and the inmates shouting for their lawyers
    const t = P.tuns.find(q => q.s === 'dungeon'); if (t) for (let k = 5, n2 = 0; k < t.L - 4; k += 6, n2++) { const i = (t.a + k) % N; for (const s of [-1, 1]) { if ((n2 + (s > 0)) % 2) continue; const v = W.at(i, s * (E - .2), 0); c.put('wall_gated', v.x, v.y - .2, v.z, P.th[i] + (s > 0 ? -Math.PI / 2 : Math.PI / 2), 2.2); const q = W.at(i, s * (E - 2.2), 0); h.add('skel', { x: q.x, y: q.y, z: q.z, ry: P.th[i] - s * Math.PI / 2, c: rnd() < .5 ? 'fear' : 'Cheer', t: k, react: 0 }); } }
  },
  // the portal, the lizards, and the inside of the biggest one
  timeslip(W, c, h) {
    const { P, T } = W, N = P.N, E = P.edge, hw = P.hw, rnd = c.rnd;
    // the portal you ride through every lap
    { const i = 12, v = W.at(i, 0, 0), g = new THREE.Group(); g.position.copy(v); g.rotation.y = P.th[i]; W.G.add(g); const R = E + 2, rings = [0, 1, 2].map(q => { const m = new THREE.Mesh(new THREE.TorusGeometry(R - q * 1.2, .5 + (2 - q) * .3, 10, 64), new THREE.MeshBasicMaterial({ color: ['#7af0ff', '#b48cff', '#ffffff'][q], transparent: true, opacity: .85 })); m.position.y = R * .55; g.add(m); return m; }), stone = new THREE.Mesh(new THREE.TorusGeometry(R + 1.3, 1.1, 8, 40, Math.PI), c.lam({ color: '#8a8070' })); stone.position.y = R * .55; g.add(stone);
      const sw = new THREE.Mesh(new THREE.CircleGeometry(R - 1.4, 48), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (q, w) => { const gr = q.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, '#ffffffcc'); gr.addColorStop(.4, '#9a7aff88'); gr.addColorStop(1, '#3ad0ff22'); q.fillStyle = gr; q.fillRect(0, 0, w, w); q.strokeStyle = '#ffffff66'; q.lineWidth = 6; for (let a = 0; a < 6; a++) { q.beginPath(); for (let r = 0; r < 120; r += 4) { const b = a * 1.05 + r * .04; q.lineTo(w / 2 + Math.cos(b) * r, w / 2 + Math.sin(b) * r); } q.stroke(); } }), transparent: true, depthWrite: false, side: THREE.DoubleSide })); sw.position.y = R * .55; g.add(sw);
      W.anim.push((dt, t) => { sw.rotation.z = t * 1.5; rings.forEach((m, q) => { m.rotation.z = t * (q % 2 ? -.7 : .9); m.scale.setScalar(1 + Math.sin(t * 3 + q) * .02); }); if (Math.random() < .5) fx.glow.add(v.x + (Math.random() - .5) * R * 1.6, v.y + Math.random() * R * 1.1, v.z, pickOf(['#7af0ff', '#b48cff', '#ffffff']), 1.6, .8, { vy: 2 }); }); }
    // herds of the old lizards
    const herd = (ty, n, s, clip, far, spread) => { for (let tr = 0; tr < 30; tr++) { const i = rnd() * N | 0, sd = rnd() < .5 ? -1 : 1, v = W.at(i, sd * (E + far + rnd() * 30)); if (!h.clear(v.x, v.z) || c.near(v.x, v.z)[0] < E + far * .6) continue; for (let k = 0; k < n; k++) { const x = v.x + (rnd() - .5) * spread, z = v.z + (rnd() - .5) * spread; h.add(ty, { x, y: h.ground(x, z), z, s: s * (.85 + rnd() * .3), ry: rnd() * 6.28, c: clip, t: rnd() * 9, roam: { cx: v.x, cz: v.z, r: spread, wait: rnd() * 9 }, shy: ty === 'para' ? 1 : 0, react: ty === 'para' ? 1 : 0 }); } return; } };
    herd('apato', 2, 22, 'Walk', 70, 50); herd('apato', 2, 18, 'Idle', 90, 40); herd('stego', 4, 6.5, 'Idle', 30, 26); herd('stego', 3, 6, 'Walk', 40, 26); herd('trike', 4, 6, 'Idle', 30, 26); herd('trike', 3, 6.5, 'Walk', 50, 30); herd('para', 6, 7, 'Idle', 20, 24); herd('para', 5, 7, 'Idle', 26, 24);
    // pterosaurs, which are dragons in a borrowed coat
    { const [cx, cz] = W.c; for (let k = 0; k < 5; k++) { const o = h.add('wyrm', { s: 5 + rnd() * 2, c: 'Flying', tint: '#c89a6a' }); if (o) o.fly = { cx: cx + (rnd() - .5) * 200, cz: cz + (rnd() - .5) * 200, r: 60 + rnd() * 120, h: 45 + rnd() * 40, sp: .1 + rnd() * .08, a: rnd() * 6.28, dip: rnd() * 6 }; } }
    // a volcano on the skyline
    { const [cx, cz] = W.c, a = rnd() * 6.28, R = Math.max(W.bb[2] - W.bb[0], W.bb[3] - W.bb[1]) * .75, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; c.put('mountain_C', x, -20, z, 0, 70, '#6a4a40'); const top = { x, y: 160, z }; W.anim.push((dt) => { if (Math.random() < .4) dust.add(top.x + (Math.random() - .5) * 20, top.y, top.z + (Math.random() - .5) * 20, Math.random() < .3 ? '#ff8a2a' : '#5a4a4a', 6, 3, (Math.random() - .5) * 3, 6, (Math.random() - .5) * 3, -1); }); }
    // the stomach
    const t = P.tuns.find(q => q.s === 'stomach'); if (!t) return; const Wd = E + .9, hm = c.lam({ color: '#4f7f34' }), hideM = () => hm;
    // the lizard itself: a head with a jaw that chews, a tongue down the road, legs, spines and a tail out the far end
    const fOf = i => ((i - t.a + N) % N) / t.L, belly = i => { const f = fOf(i); return .72 + .42 * Math.sin(Math.PI * Math.min(1, f * 1.15)) ** .7 - (f > .85 ? (f - .85) * 1.6 : 0); };
    const GR = '#4f7f34', DK = '#3a5f26', LT = '#9ac46a', TH = '#fff6e0', S0 = belly(t.a);
    { const i = t.a, g = new THREE.Group(), v = W.at(i, 0, 0); g.position.copy(v); g.rotation.y = P.th[i]; W.G.add(g); const hw2 = (E + 4) * S0 * 1.1, top = -2 + 30 * S0;
      const jaw = new THREE.Group(); jaw.position.set(0, top - 4, 0); g.add(jaw); const tg = [];
      tg.push(part(sph(1, 16), GR, 0, 2.6, -7, 0, 0, 0, hw2 * .98, 4.6, 12), part(box(hw2 * 1.9, 1.4, 17), DK, 0, -.6, -7), part(sph(1, 12), GR, 0, 3.4, -16, 0, 0, 0, hw2 * .6, 3.4, 4), ...[-1, 1].map(q => part(sph(.9, 8), '#1a1a10', q * 2.6, 5.4, -18.4)), ...[-1, 1].map(q => part(sph(1, 8), DK, q * hw2 * .55, 6.4, -6, 0, 0, 0, 2.4, 1.2, 6)));
      for (let k = 0; k < 9; k++) for (const q of [-1, 1]) tg.push(part(cone(.75, 3, 5), TH, q * (hw2 - .8), -1.6, -15 + k * 1.8, Math.PI)); for (let k = 0; k < 5; k++) tg.push(part(cone(.75, 3, 5), TH, (k - 2) * 3.2, -1.6, -15.4, Math.PI));
      jaw.add(new THREE.Mesh(merge(tg), MAT.vc)); jaw.children[0].castShadow = true;
      const hd = []; hd.push(part(sph(1, 18), GR, 0, top + 2, 4, 0, 0, 0, hw2 * 1.12, 8.5, 12), part(sph(1, 12), LT, 0, top - 3.2, 1, 0, 0, 0, hw2 * 1.02, 3, 10), ...[-1, 1].flatMap(q => [part(sph(2.6, 12), '#ffd84a', q * (hw2 * .98), top + 4.2, -1.5), part(sph(1, 10), '#101010', q * (hw2 * .98 + 1.4), top + 4.3, -2, 0, 0, 0, .7, 1.9, 1), part(sph(1, 8), DK, q * hw2 * .9, top + 6.8, -1.5, 0, 0, q * .3, 3.6, 1.3, 4.2)]));
      for (let k = 0; k < 8; k++) for (const q of [-1, 1]) hd.push(part(cone(.7, 2.6, 5), TH, q * (E + 1.5), 1.3, -14 + k * 1.8)); for (const q of [-1, 1]) hd.push(part(sph(1, 10), GR, q * (E + 2), .4, -7.5, 0, 0, 0, 2.4, 1.8, 9.5));
      const head = new THREE.Mesh(merge(hd), MAT.vc); head.castShadow = true; g.add(head);
      W.anim.push((dt, tt) => { const KK = h.K(); let near = 0; for (const k of KK) { const q = (i - k.idx + N) % N; if (q < 25) near = 1; } jaw.rotation.x = -(near ? .22 + Math.sin(tt * 9) * .08 : .05 + Math.max(0, Math.sin(tt * 1.3)) * .12); });
      const tongue = canvasTex(64, 128, (q, w, hh) => { q.fillStyle = '#d0506a'; q.fillRect(0, 0, w, hh); q.fillStyle = '#b03a54'; q.fillRect(w / 2 - 2, 0, 4, hh); for (let n = 0; n < 40; n++) { q.fillStyle = '#e07a8a'; q.beginPath(); q.arc(Math.random() * w, Math.random() * hh, 2 + Math.random() * 3, 0, 7); q.fill(); } }, true);
      c.strip([[-hw * .8, .06], [0, .25], [hw * .8, .06]], c.lam({ map: tongue, polygonOffset: true, polygonOffsetFactor: -2 }), 10, j => { const q = (t.a - j + N) % N; return !(q >= 1 && q <= 9) && !(((j - t.a + N) % N) < 30); }); }
    { const lg = merge([part(sph(1, 10), GR, 0, 0, 0, 0, 0, 0, 4.2, 6.5, 5.5), part(cyl(2, 2.6, 7, 8), GR, 0, -6.5, 1.5), part(box(5.5, 2, 7), DK, 0, -10, 3), ...[-1.6, 0, 1.6].map(x => part(cone(.6, 2.2, 5), TH, x, -10, 7, Math.PI / 2))]), ar = merge([part(cyl(.9, .7, 5, 6), GR, 0, -2, 1, .9), ...[-.5, .5].map(x => part(cone(.35, 1.4, 4), TH, x, -3.6, 3.2, 2))]);
      for (const [f, geo, y, out] of [[.33, lg, 13, 8], [.66, lg, 13, 8], [.1, ar, 20, 2]]) { const i = (t.a + Math.floor(f * t.L)) % N, s = belly(i); for (const q of [-1, 1]) { const v = W.at(i, q * ((E + 4) * s * 1.1 + out), y * s), m = new THREE.Mesh(geo, MAT.vc); m.position.copy(v); m.rotation.y = P.th[i]; m.scale.setScalar(s * (geo === lg ? 2 : 1.6)); m.castShadow = true; W.G.add(m); } } }
    { const L = []; for (let k = 4; k < t.L - 4; k += 5) { const i = (t.a + k) % N, s = belly(i); L.push([W.at(i, 0, -2 + 30 * s - .6), P.th[i], 3.5 + s * 4]); } const sg = new THREE.ConeGeometry(1.4, 1, 4); sg.translate(0, .5, 0); const sm = new THREE.InstancedMesh(sg, c.lam({ color: '#c8642a' }), L.length), ob = new THREE.Object3D(); L.forEach(([v, r, hh], n) => { ob.position.copy(v); ob.rotation.set(0, r, 0); ob.scale.set(.5, hh, 1.6); ob.updateMatrix(); sm.setMatrixAt(n, ob.matrix); }); W.G.add(sm); }
    { const parts = []; let s = (E + 4) * belly(t.b) * 1.1 * .55; const side = 1; for (let k = 0; k < 14; k++) { const i = (t.b + 2 + k * 3) % N, v = W.at(i, side * (E + 2 + k * k * .25), Math.max(2, 14 - k * .8)), r = Math.max(1, s * 1.3 * (1 - k / 15)); parts.push([v, r]); } parts.forEach(([v, r]) => { const m = new THREE.Mesh(GEO.tsph || (GEO.tsph = new THREE.SphereGeometry(1, 12, 9)), hideM()); m.position.copy(v); m.scale.set(r, r * .85, r); m.castShadow = true; W.G.add(m); }); }
    // ribs, things it ate earlier, and acid that bubbles
    const ribG = merge([part(new THREE.TorusGeometry(Wd - .6, .55, 6, 24, Math.PI), '#f4e6d8', 0, -1.2, 0)]); for (let k = 6; k < t.L - 4; k += 8) { const i = (t.a + k) % N, r = new THREE.Mesh(ribG, MAT.vc), v = W.at(i, 0, 0); r.position.copy(v); r.rotation.y = P.th[i]; r.scale.y = 12.6 / (Wd - .6); W.G.add(r); }
    for (let k = 0; k < 7; k++) { const i = (t.a + 8 + Math.floor(rnd() * (t.L - 16))) % N, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (hw + 2 + rnd() * 3), 0); c.put(['barrel_large', 'chest', 'crates_stacked', 'sword_shield_gold', 'keg'][k % 5], v.x, v.y, v.z, rnd() * 6, 2.4); if (k % 2) h.add('skel', { x: v.x + 1, y: v.y, z: v.z, ry: Math.atan2(P.px[i] - v.x, P.pz[i] - v.z), c: rnd() < .5 ? 'Cheer' : 'fear', t: k, react: 0 }); }
    for (const f of [.3, .55, .78]) { const i = (t.a + Math.floor(t.L * f)) % N, z = makeHazard('acid', i, f * 9, W, T, P); W.G.add(z.rig); W.haz.push(z); }
    { const L = []; for (let k = 0; k < 60; k++) { const i = (t.a + 3 + Math.floor(rnd() * (t.L - 6))) % N; L.push([i, (rnd() - .5) * 2 * Wd * .9, rnd() * 10]); } W.anim.push((dt, tt) => { if (Math.random() < .6) { const [i, d, y] = L[Math.random() * L.length | 0], v = W.at(i, d, Math.random() * 2); fx.glow.add(v.x, v.y, v.z, Math.random() < .5 ? '#c8ff6a' : '#ffb0c0', 1.4, 1.2, { vy: 3, k: 2 }); } }); }
  },
};

// ---------- the big things of the four newer cups: fair rides, cogs, towers. Each returns { g, upd(t) }.
// Used by the race maps (set pieces below) and by free roam, so both look the same.
const FAIR_C = ['#d8324a', '#ffd24a', '#2f6fe0', '#3fae5a', '#ff8a2a', '#a050d0', '#ffffff'];
const RIDES = {
  wheel() { // the great wheel, turning, with its seats hanging level
    const g = new THREE.Group(), R = 26, S = 14, WD = '#7a5434', DK = '#4a3020';
    g.add(new THREE.Mesh(merge([part(box(3, 2, 18), DK, 0, 1, 0), ...[-1, 1].flatMap(s => [part(box(1.4, R + 7, 1.4), WD, s * 8.5, (R + 6) / 2, -5, 0, 0, s * .3), part(box(1.4, R + 7, 1.4), WD, s * 8.5, (R + 6) / 2, 5, 0, 0, s * .3)]), part(cyl(.8, .8, 12, 10), '#8a8a90', 0, R + 3, 0, Math.PI / 2)]), MAT.vc));
    const rim = new THREE.Group(); rim.position.y = R + 3; g.add(rim);
    rim.add(new THREE.Mesh(merge([part(tor(R, .7), '#f4e6c4', 0, 0, -3), part(tor(R, .7), '#f4e6c4', 0, 0, 3), ...Array.from({ length: S }, (_, q) => part(box(.5, R * 2, .5), '#e8d8b8', 0, 0, 0, 0, 0, q / S * Math.PI))]), MAT.vc));
    rim.add(new THREE.Mesh(merge(Array.from({ length: 28 }, (_, q) => part(sph(.55, 6), FAIR_C[q % 6], Math.cos(q / 28 * 6.283) * R, Math.sin(q / 28 * 6.283) * R, 0))), new THREE.MeshBasicMaterial({ vertexColors: true })));
    const seats = []; for (let q = 0; q < S; q++) { const st = new THREE.Mesh(merge([part(box(4, 2.4, 3.4), FAIR_C[q % 6], 0, -2, 0), part(cyl(2.6, 2.6, .4, 10), '#ffffff', 0, -.6, 0), part(box(.2, 2, .2), '#555555', 0, .6, 0)]), MAT.vc); g.add(st); seats.push([st, q / S * 6.283]); }
    return { g, upd: t => { const a = t * .12; rim.rotation.z = a; for (const [st, b] of seats) st.position.set(Math.cos(a + b) * R, R + 3 + Math.sin(a + b) * R, 0); } };
  },
  carousel() { // horses going round, and up and down
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge([part(cyl(13, 13.5, 1.2, 24), '#f4e6c4', 0, .6, 0), part(cyl(1.2, 1.2, 12, 10), GOLD, 0, 6.5, 0), part(cone(15, 5, 24), '#d8324a', 0, 14.5, 0), part(cyl(15, 15, 1.4, 24), '#ffd24a', 0, 11.6, 0), part(sph(1, 8), GOLD, 0, 17.4, 0), ...Array.from({ length: 12 }, (_, q) => part(box(1.6, 1.4, .3), FAIR_C[q % 6], Math.cos(q * .5236) * 15.1, 11.6, Math.sin(q * .5236) * 15.1, 0, -q * .5236 + Math.PI / 2, 0))]), MAT.vc));
    const top = new THREE.Group(); g.add(top); const hs = []; for (let q = 0; q < 10; q++) { const a = q / 10 * 6.283, m = new THREE.Mesh(merge([part(box(1, 1.4, 3), FAIR_C[q % 6], 0, 0, 0), part(box(.8, 1.6, .9), FAIR_C[q % 6], 0, 1, 1.4, -.4), part(box(.2, 9, .2), GOLD, 0, 3, 0), part(box(.9, .3, 1.2), '#ffffff', 0, .8, -.3)]), MAT.vc); m.position.set(Math.cos(a) * 9.5, 4, Math.sin(a) * 9.5); m.rotation.y = -a; top.add(m); hs.push(m); }
    return { g, upd: t => { top.rotation.y = t * .6; hs.forEach((m, q) => { m.position.y = 4 + Math.sin(t * 2.4 + q * 1.3) * .9; }); } };
  },
  top() { // the big top: a striped tent with a flag on top
    const g = new THREE.Group(), st = canvasTex(256, 64, (c, w, h) => { for (let q = 0; q < 16; q++) { c.fillStyle = q % 2 ? '#ffffff' : '#d8324a'; c.fillRect(q * 16, 0, 16, h); } }), m = new THREE.MeshLambertMaterial({ map: st });
    const wall = new THREE.Mesh(cyl(20, 20, 9, 24), m); wall.position.y = 4.5; g.add(wall); const roof = new THREE.Mesh(cone(23, 13, 24), m); roof.position.y = 15.5; g.add(roof);
    const flag = new THREE.Mesh(merge([part(cyl(.4, .4, 8, 8), '#4a3020', 0, 25, 0), part(box(2.6, 1.6, .1), '#ffd24a', 1.4, 28, 0), part(box(6, 6.4, .4), '#2b1a10', 0, 3.2, 19.9), part(box(7.2, 1.2, .6), '#ffd24a', 0, 7, 20)]), MAT.vc); g.add(flag);
    return { g, upd: t => { flag.rotation.y = Math.sin(t * .8) * .15; } };
  },
  slide() { // the helter-skelter
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge([part(cyl(4.5, 6, 30, 14), '#f4e6c4', 0, 15, 0), part(cone(6, 6, 14), '#d8324a', 0, 33, 0), part(sph(.8, 8), GOLD, 0, 36.6, 0), ...Array.from({ length: 40 }, (_, q) => part(box(3.4, .5, 2.4), FAIR_C[q % 4], Math.cos(q * .5) * 7, 1 + q * .7, Math.sin(q * .5) * 7, 0, -q * .5, 0))]), MAT.vc)); return { g };
  },
  cog(R = 12, col = '#c8962a') { // a great cog turning on its post
    const g = new THREE.Group(), T2 = Math.round(R * 1.4), cg = new THREE.Mesh(merge([part(cyl(R, R, 2.4, 28), col, 0, 0, 0, Math.PI / 2), part(cyl(R * .3, R * .3, 3.4, 12), '#5a4a3a', 0, 0, 0, Math.PI / 2), ...Array.from({ length: T2 }, (_, q) => { const a = q / T2 * 6.283; return part(box(2, 2.2, 2.4), col, Math.cos(a) * (R + .9), Math.sin(a) * (R + .9), 0, 0, 0, a); }), ...[0, 1, 2].map(q => part(box(R * 1.8, 1.2, 1), '#6a5030', 0, 0, 0, 0, 0, q * 1.047))]), MAT.vc);
    cg.position.y = R + 1.5; g.add(cg); g.add(new THREE.Mesh(merge([part(box(2.4, R + 2, 2.4), '#4a3a30', 0, (R + 2) / 2, -2.2), part(box(6, 1, 6), '#4a3a30', 0, .5, -2.2)]), MAT.vc)); const sp = (Math.random() < .5 ? 1 : -1) * 3.6 / R;
    return { g, upd: t => { cg.rotation.z = t * sp; } };
  },
  chimney() { // a forge chimney with fire at the top
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge([part(cyl(2.4, 3.2, 26, 10), '#6a4a3a', 0, 13, 0), part(cyl(2.9, 2.9, 1.4, 10), '#3a2a24', 0, 26, 0), part(box(8, 6, 8), '#5a3e30', 0, 3, 0), part(box(3, 3, .4), '#ff8a2a', 0, 2.5, 4.1)]), MAT.vc));
    const glow = new THREE.Mesh(sph(2, 8), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: .85 })); glow.position.y = 27.5; g.add(glow);
    return { g, upd: t => glow.scale.setScalar(1 + Math.sin(t * 6) * .25) };
  },
  wizard() { // a wizard's tower, with a light at the top and a rune ring round its foot
    const g = new THREE.Group(); g.add(new THREE.Mesh(merge([part(cyl(4, 5.5, 34, 12), '#8a7ab8', 0, 17, 0), part(cone(6.5, 14, 12), '#4a2a8a', 0, 41, 0), part(box(2, 3, .4), '#ffe08a', 0, 24, 4.6), part(box(2, 3, .4), '#ffe08a', 0, 12, 4.8), part(cyl(6.5, 6.5, 1, 12), '#5a4a7a', 0, 34.5, 0)]), MAT.vc));
    const orb = new THREE.Mesh(sph(1.4, 10), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); orb.position.y = 49; g.add(orb);
    const ring = new THREE.Mesh(new THREE.RingGeometry(9, 10.5, 40), new THREE.MeshBasicMaterial({ color: '#c8a0ff', side: THREE.DoubleSide, transparent: true, opacity: .8 })); ring.rotation.x = -Math.PI / 2; ring.position.y = .3; g.add(ring);
    return { g, upd: t => { ring.rotation.z = t * .4; orb.position.y = 49 + Math.sin(t * 1.5) * .8; } };
  },
  crystal() { // a floating crystal over a rune circle
    const g = new THREE.Group(), c = new THREE.Mesh(new THREE.OctahedronGeometry(4, 0), new THREE.MeshBasicMaterial({ color: '#b8f0ff', transparent: true, opacity: .85 })); c.scale.y = 2; c.position.y = 14; g.add(c);
    const ring = new THREE.Mesh(new THREE.RingGeometry(6, 7, 6), new THREE.MeshBasicMaterial({ color: '#c8a0ff', side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = .3; g.add(ring);
    return { g, upd: t => { c.rotation.y = t * .5; c.position.y = 14 + Math.sin(t * .7) * 2; ring.rotation.z = -t * .6; } };
  },
  drowned() { // a leaning tower, half under the sea
    const g = new THREE.Group(), tw = new THREE.Mesh(merge([part(cyl(5, 6, 30, 10), '#7a8a8a', 0, 15, 0), part(cone(6.5, 9, 10), '#3a6a80', 0, 34, 0), part(box(2, 3, .4), '#204050', 0, 20, 5.2), part(box(2, 3, .4), '#204050', 0, 12, 5.4), part(cyl(6, 6, 1, 10), '#5a6a6a', 0, 26, 0)]), MAT.vc); tw.rotation.z = .2; g.add(tw); return { g };
  },
  tentacles() { // something large lives under here
    const g = new THREE.Group(), ts = []; for (let q = 0; q < 3; q++) { const t = new THREE.Group(); t.position.set((q - 1) * 7, 0, (q % 2) * 4); g.add(t); const segs = []; let p = t; for (let s = 0; s < 7; s++) { const seg = new THREE.Group(); seg.position.y = s ? 4 : 0; seg.add(new THREE.Mesh(merge([part(cyl(1.6 - s * .2, 1.8 - s * .2, 4.2, 8), s % 2 ? '#8a3a6a' : '#a84a80', 0, 2, 0), part(sph(.35, 6), '#ffd0e8', .9 - s * .1, 2, 0)]), MAT.vc)); p.add(seg); p = seg; segs.push(seg); } ts.push(segs); }
    return { g, upd: t => ts.forEach((segs, j) => segs.forEach((s, i) => { s.rotation.z = Math.sin(t * 1.1 + j * 2 + i * .5) * .2; s.rotation.x = Math.cos(t * .8 + j + i * .4) * .1; })) };
  },
};
// which big things stand in which places
const RIDES_OF = { bigtop: ['top', 'carousel', 'wheel'], carousel: ['carousel', 'top', 'slide'], helter: ['slide', 'wheel', 'top'], wheel: ['wheel', 'carousel', 'top'],
  tidepools: ['drowned', 'tentacles'], wreckers: ['tentacles', 'drowned', 'tentacles'], drowned: ['drowned', 'drowned', 'tentacles', 'drowned'], leviathan: ['tentacles', 'tentacles', 'drowned', 'tentacles'],
  cogworks: ['cog', 'cog', 'chimney', 'cog', 'cog'], minecart: ['cog', 'chimney', 'cog'], foundry: ['chimney', 'cog', 'chimney', 'cog'], gearspire: ['cog', 'cog', 'cog', 'chimney', 'cog'],
  library: ['crystal', 'crystal'], stairs: ['wizard', 'crystal'], portals: ['wizard', 'crystal', 'crystal', 'wizard'], starspire: ['crystal', 'wizard', 'crystal'] };
const RIDE_SIZE = { wheel: 46, top: 34, carousel: 26, slide: 18, cog: 22, chimney: 12, wizard: 20, crystal: 14, drowned: 16, tentacles: 18 }, RIDE_WET = { drowned: 1, tentacles: 1 };
function makeRide(id, rnd) { const R = RIDES[id](id === 'cog' ? 8 + rnd() * 10 : undefined, ['#c8962a', '#a8782a', '#8a8a90', '#b87a3a'][rnd() * 4 | 0]); R.g.traverse(o => { if (o.isMesh) o.castShadow = true; }); return R; }

// spot(): off the road on the inside of a bend, with room for something big
function bigSpot(W, h, k, gap, rnd) { const { P } = W, N = P.N, E = P.edge; for (let tr = 0; tr < 60; tr++) { const i = Math.floor(((k * .37 + .13 + tr * .029) % 1) * N), s = P.curv[i] > 0 ? 1 : -1, v = W.at(i, s * (E + gap + rnd() * 20)); if (P.tun[i] || P.open[i] || P.gap[i] || !h.clear(v.x, v.z)) continue; let ok = true; for (let j = 0; j < N; j += 3) if (Math.hypot(P.px[j] - v.x, P.pz[j] - v.z) < E + gap * .8) { ok = false; break; } if (ok) return v; } return null; }
function bigRides(W, c, h) {
  const rnd = c.rnd, T = W.T, L = RIDES_OF[T.id] || [], sea = T.sea ? T.seaY : null;
  L.forEach((id, k) => { const v = bigSpot(W, h, k, RIDE_SIZE[id], rnd); if (!v) return; const R = makeRide(id, rnd); let y = T.terrain ? h.ground(v.x, v.z) : v.y - 1; if (RIDE_WET[id] && sea !== null) y = sea - 6; R.g.position.set(v.x, y, v.z); R.g.rotation.y = Math.atan2(W.P.px[W.near(v.x, v.y, v.z) | 0] - v.x, W.P.pz[W.near(v.x, v.y, v.z) | 0] - v.z) || rnd() * 6.28; W.G.add(R.g); if (R.upd) W.anim.push((dt, t) => R.upd(t));
    if (/wheel|carousel|top|slide/.test(id)) for (let q = 0; q < 6; q++) { const a = rnd() * 6.28, r = RIDE_SIZE[id] * .7 + rnd() * 6; h.add(h.pick(['fan', 'fan2', 'wife', 'bard']), { x: v.x + Math.cos(a) * r, y, z: v.z + Math.sin(a) * r, ry: a + Math.PI, c: 'Cheer', t: rnd() * 5, react: 1 }); } });
}
function bunting(W) {
  const { P } = W, N = P.N, E = P.edge, pos = [], col = []; for (let k = 0; k < 16; k++) { const i = Math.floor((k + .5) / 16 * N); if (P.tun[i] || P.open[i] || P.gap[i] || P.bridge[i] || Math.abs(P.roll[i]) > .3) continue; const A = W.at(i, -E - 1, 9.5), B = W.at(i, E + 1, 9.5); for (let q = 0; q < 22; q++) { const f0 = q / 22, f1 = (q + .7) / 22, sag = f => Math.sin(f * Math.PI) * 2.2, p0 = A.clone().lerp(B, f0), p1 = A.clone().lerp(B, f1), m = p0.clone().lerp(p1, .5); p0.y -= sag(f0); p1.y -= sag(f1); m.y -= sag((f0 + f1) / 2) + 1.3; pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, m.x, m.y, m.z); const cc = new THREE.Color(FAIR_C[q % 7]); for (let z = 0; z < 3; z++) col.push(cc.r, cc.g, cc.b); } }
  if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); W.G.add(new THREE.Mesh(g, MAT.vc)); }
}
function FAIR(W, c, h) { bigRides(W, c, h); bunting(W); }
function DEEP(W, c, h) { // and jellyfish that glow over the water
  bigRides(W, c, h); const rnd = c.rnd, sea = W.T.sea ? W.T.seaY : 0, jg = merge([part(sph(1.2, 10), '#ffb8f0', 0, 0, 0, 0, 0, 0, 1, .6, 1), part(cyl(.08, .08, 2.4, 4), '#ffd8f8', .4, -1.4, 0), part(cyl(.08, .08, 2.4, 4), '#ffd8f8', -.4, -1.4, 0)]), jm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .75 }), J = [];
  for (let k = 0; k < 30; k++) { const i = rnd() * W.P.N | 0, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (W.P.edge + 6 + rnd() * 40)); const m = new THREE.Mesh(jg, jm); m.position.set(v.x, sea + 2 + rnd() * 6, v.z); W.G.add(m); J.push([m, m.position.y, rnd() * 6]); }
  W.anim.push((dt, t) => J.forEach(([m, y, p]) => { m.position.y = y + Math.sin(t * .9 + p) * 1.2; m.scale.y = 1 + Math.sin(t * 3 + p) * .15; }));
}
function COGS(W, c, h) { bigRides(W, c, h); }
function ARCANE(W, c, h) { // and spellbooks that fly in rings
  bigRides(W, c, h); const rnd = c.rnd, { P } = W, N = P.N, E = P.edge, books = [], bk = ['#7a2ab8', '#2a6ab8', '#b82a4a', '#2a8a5a', '#c8962a'];
  for (let k = 0; k < 40; k++) { const i = rnd() * N | 0, s = rnd() < .5 ? -1 : 1, v = W.at(i, s * (E + 4 + rnd() * 18), 6 + rnd() * 10); if (P.tun[i]) continue; const m = new THREE.Mesh(merge([part(box(2.2, .4, 3), bk[k % 5], -1.1, 0, 0, 0, 0, .3), part(box(2.2, .4, 3), bk[k % 5], 1.1, 0, 0, 0, 0, -.3), part(box(2, .3, 2.8), '#f4ecd8', -1, .2, 0, 0, 0, .3), part(box(2, .3, 2.8), '#f4ecd8', 1, .2, 0, 0, 0, -.3)]), MAT.vc); m.position.copy(v); W.G.add(m); books.push([m, v.x, v.y, v.z, rnd() * 6, .6 + rnd()]); }
  W.anim.push((dt, t) => books.forEach(([m, x, y, z, p, sp]) => { m.position.set(x + Math.cos(t * sp + p) * 3, y + Math.sin(t * 1.3 + p) * 1.5, z + Math.sin(t * sp + p) * 3); m.rotation.y = t * sp + p; m.rotation.z = Math.sin(t * 4 + p) * .3; }));
}
