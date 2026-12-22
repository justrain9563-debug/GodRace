// Deeds: what there is to do in free roam between the errands and the tales.
//   The Ballad        drifts, tricks, near misses and smashed fences build one song. Ride on without a crash and it pays.
//   The King's Trials one test on every road, one to three stars each: a speed gate, a leap, a drift or a timed dash.
//   The Hue and Cry   five levels of trouble with the Watch, for riders who will not mind their manners.
//   The Great Houses  every land has a house of four riders. Beat them all and the land flies your colours.
//   Spare parts       hidden, won or earned. Each makes the cart 2% faster and shows on its side.
//   Guild work        four trades with ranks: coachman, physician, beast hauler and royal post.
//   Misfortunes       boulders, bees, whirlwinds, falling stars, ambushes and trolls.
// roam.js makes one of these and hands over what it needs. Things that change are read through X, never copied.
const Deeds = X => {
  const { S, lv, total, level, richer, coin, stats, refit, tip, big, banner, pop, say, choose, close, cine, evStart, evEnd, evWin, evRace, wreck, evCart, hide, onRoad, draw, nearI, gapTo, near, dist, side, shot, look, prop, fig, pose, stand, seat, sweep, reach, safeNow, timeFor, spots, nearest, spark, knock, ouch, lob, lobs, roadAhead, roadNow, roadPt, chaseStep, groundAt, meshY, liquidAt, openAt, roadDist, inCity, plat, marker, crowd, five, who, chance, pickR, topAt, EVX, ROADS, RAMPS, NPCS, SHOPS, TR, CITY, REC, TIER, NAMES, UPI } = X;
  const tierHere = () => X.nearD ? X.nearD.tier : 0, refTop = t => X.BASE * topAt(REC[t]), leagues = v => Math.round(v * 1.6), stars3 = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const lands = {}; // land id -> its four maps
  const pay = v => { const n = richer(v); save.purse += n; keepSave(); return n; };
  const pinch = (share, cap) => { const v = Math.min(save.purse, cap, five(save.purse * share)); save.purse -= v; keepSave(); return v; }; // coins lost
  const later = (ms, f) => setTimeout(() => { if (Roam.on && X.built) f(); }, ms), carts = () => X.car2 ? [X.car, X.car2] : [X.car];

  // ---------- spare parts
  const PART_UP = .02, HIDDEN = { shire: "The Miller's Axle Pin", carnival: 'A Carousel Bearing', frost: 'The Frozen Flywheel', crown: "The King's Spare Hub", sunken: 'A Pearl Bushing', shadow: 'The Gravedigger\'s Spring', ember: 'A Dragon-Forged Cog', forge: 'The First Gear', legend: "A Giant's Cufflink", astral: 'A Fallen Star Bearing', arcane: 'The Wheel That Turns Itself' };
  const MILES = [8, 20, 36, 56, 80, 108, 132], JOBN = 4, PARTS_ALL = 11 + 11 + MILES.length + JOBN + 1;
  const owned = () => S().parts || (S().parts = {}), partN = () => Object.keys(S().parts || {}).length, partMul = () => 1 + PART_UP * partN();
  function award(id, name) {
    if (owned()[id]) return; owned()[id] = 1; keepSave(); refit(); Sound.fx('crown'); fx.ring(X.car, '#ffd24a', 14, .7); fx.burst(X.car, ['#ffd24a', '#fff6c8'], 40, 15, 1.5);
    banner('win', 'Spare part!', `${name}. Your cart is 2% faster for it. ${partN()} of ${PARTS_ALL} found.`, 0);
  }
  const HID = []; let gearG = null;
  function hidePart(land, ds) {
    const R = rng(TIER[land] * 991 + 17); let p = null;
    for (let n = 0; n < 900 && !p; n++) {
      const d = ds[(TIER[land] + n) % 4], r = d.road, i = R() * r.n | 0, s = R() < .5 ? -1 : 1, off = r.hw + (n < 500 ? 16 : 6) + R() * 26, x = r.x[i] + r.rx[i] * s * off, z = r.z[i] + r.rz[i] * s * off, y = meshY(x, z), lq = liquidAt(x, z);
      if (lq && y < lq.lvl + .5 || Math.abs(y - r.y[i]) > 7 || !openAt(x, z) || roadDist(x, z)[0] < r.hw + 5) continue; p = { x, y, z, d };
    }
    if (!p) { const d = ds[1], r = d.road, i = r.n >> 1; p = { ...roadPt(r, i, r.hw - 2), d }; }
    gearG = gearG || merge([part(cyl(.75, .75, .3, 20), GOLD, 0, 0, 0, Math.PI / 2), part(cyl(.28, .28, .42, 10), '#8a5a30', 0, 0, 0, Math.PI / 2), ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283; return part(box(.3, .3, .3), GOLD, Math.cos(a) * .85, Math.sin(a) * .85, 0, 0, 0, a); })]);
    const m = new THREE.Mesh(gearG, MAT.vc); m.position.set(p.x, p.y + 1.7, p.z); m.scale.setScalar(1.3); X.G.add(m); HID.push(Object.assign(p, { land, m }));
  }
  function stepParts(dt, k) {
    for (const p of HID) {
      const got = owned()[p.land]; p.m.visible = !got; if (got) continue; const d = dist(k, p); if (d > 260) continue;
      p.m.rotation.y += dt * 2; if (d < 200 && chance(.35)) fx.glow.add(p.x + (Math.random() - .5) * 2, p.y + 1 + Math.random() * 14, p.z + (Math.random() - .5) * 2, '#ffd24a', 1.6, 1, { vy: 4 });
      if (d < 5.5 && Math.abs(k.y - p.y) < 6) award(p.land, HIDDEN[p.land]);
    }
  }

  // ---------- the Ballad
  function deed(k, kind, pts, label) {
    if (k.fly > 0) return; const B = k.bal || (k.bal = { p: 0, m: 1, t: 0, kinds: {}, say: '', sayT: 0 }), n = B.kinds[kind] | 0; B.kinds[kind] = n + 1;
    const v = Math.max(1, Math.round(pts / (1 + n * .18))); B.p += v; B.m = Math.min(8, B.m + (n ? .15 : .5)); B.t = 4.5; B.say = `${label} +${v}`; B.sayT = 1.6; Sound.fx('tick', .35); // the same deed over and over is worth less each time
  }
  let balEnd = null; // the last song, shown for a moment
  function balLost(k) { const B = k.bal; k.bal = null; if (!B || B.p < 40) return; if (k === X.car) balEnd = { t: 1.8, bad: 1, txt: 'Crash! The ballad ends there' }; Sound.fx('lose', .3); }
  function balBank(k) {
    const B = k.bal, score = Math.round(B.p * B.m); k.bal = null; const v = Math.min(400, Math.round(score / 45 * (1 + total() / 25))); if (v < 1) return;
    const s = S(), best = score > (s.bal | 0); if (best) { s.bal = score; } coin(v); keepSave(); if (k === X.car) balEnd = { t: 2.6, txt: `${best && score > 300 ? 'Your best ballad yet' : 'The bards will sing of that'}: ${score} renown, ${v} coins` }; else tip(`Player 2: a ballad worth ${v} coins`);
  }
  function stepBallad(dt, k) {
    const hit = k.crash || k.stall > .2; k.crash = 0; if (hit) { k.dz = 0; k.aT = 0; return balLost(k); }
    if (k.drift && k.ground && k.v > 15) k.dz = (k.dz || 0) + dt; else { if (k.dz > .7) deed(k, 'drift', 18 * k.dz * Math.min(2.2, k.v / 34), k.dz > 2.4 ? 'Long drift' : 'Drift'); k.dz = 0; }
    if (!k.ground && !(k.fly > 0) && !k.gliding) k.aT = (k.aT || 0) + dt; else { if (k.ground && k.aT > 1) deed(k, 'leap', 40 * k.aT, 'Great leap'); if (k.ground) k.aT = 0; }
    const tr = k.tricked || 0; if (tr > (k.trW || 0)) deed(k, 'trick', 60, 'Trick'); k.trW = tr;
    if ((k.smashN || 0) > (k.smW || 0)) deed(k, 'smash', 25, 'Smashed it'); k.smW = k.smashN || 0;
    k.gal = k.v > k.top * .96 && k.ground ? (k.gal || 0) + dt : 0; if (k.gal > 3) { k.gal = 0; deed(k, 'gallop', 22, 'Full gallop'); }
    const nm = k.p2 ? 'f2' : 'f1'; for (const t of TR) { if (!t.on || t.out > 0) continue; const dx = near(t.x, k.x, X.WB.W), dz = near(t.z, k.z, X.WB.H), f = dx * Math.sin(k.h) + dz * Math.cos(k.h), l = Math.abs(dx * Math.cos(k.h) - dz * Math.sin(k.h)), was = t[nm]; t[nm] = f; if (was > 0 && f <= 0 && was < 12 && l < 6 && l > 2 && Math.abs(t.y - k.y) < 3.5 && t.cd <= 0 && k.v > 20) { deed(k, 'miss', 55, l < 4 ? 'By a whisker' : 'Near miss'); fx.ring(k, '#ffffff', 5, .3); } }
    const B = k.bal; if (!B) return; if (B.sayT > 0) B.sayT -= dt; if (!k.drift && k.ground) B.t -= dt; if (B.t <= 0) balBank(k);
  }

  // ---------- the King's Trials
  const TRIALS = [], KINDS = {
    gate: ['The Swift Gate', '#2f5fa8', T => `Ride through at ${T.th.map(leagues).join(', ')} leagues an hour`, v => `${leagues(v)} leagues an hour`],
    leap: ['The Leap', '#8a3fa0', T => `Clear ${T.th.map(Math.round).join(', ')} paces. No wings`, v => `${Math.round(v)} paces`],
    sweep: ['The Sweep', '#b0581c', T => `Drift for ${T.th.map(Math.round).join(', ')} paces before the far flag`, v => `${Math.round(v)} paces of drift`],
    dash: ["The Messenger's Dash", '#2f7a4a', T => `Reach the far flag in ${T.th.map(v => v.toFixed(0)).join(', ')} seconds`, v => `${v.toFixed(1)} seconds`],
  };
  const got = T => (S().trials || {})[T.d.id] || { s: 0, b: 0 }, starN = () => Object.values(S().trials || {}).reduce((a, t) => a + t.s, 0);
  let clothM = {}; function arch(r, i, d, kind, end) {
    const g = new THREE.Group(), w = r.hw + 1.1, c = KINDS[kind][1]; g.position.set(r.x[i], r.y[i], r.z[i]); g.rotation.y = Math.atan2(r.tx[i], r.tz[i]);
    const m = new THREE.Mesh(merge([-1, 1].flatMap(q => [part(cyl(.26, .34, 9.6, 8), '#e9dcc0', q * w, 3.6, 0), part(sph(.5, 10), GOLD, q * w, 8.6, 0), part(box(.08, 2, 1.5), c, q * w, 7, -.85)])), MAT.vc); m.castShadow = true; g.add(m);
    const key = kind + (end ? 'e' : ''), mt = clothM[key] || (clothM[key] = X.lam({ map: canvasTex(1024, 128, (q, W, H) => { q.fillStyle = c; q.fillRect(0, 0, W, H); q.strokeStyle = '#ffd767'; q.lineWidth = 10; q.strokeRect(8, 8, W - 16, H - 16); q.fillStyle = '#fff6dc'; q.font = '700 72px UnifrakturCook,Georgia,serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('★  ' + KINDS[kind][0] + '  ★', W / 2, H / 2 + 4); }) }));
    for (const q of [0, Math.PI]) { const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, 1.9), mt); s.position.set(0, 7.5, q ? -.04 : .04); s.rotation.y = q; g.add(s); } d.G.add(g);
  }
  function mkTrial(d) {
    const r = d.road, n = r.n, seg = r.s[n] / n, idx = m => Math.round(m / seg), w = i => ((i % n) + n) % n, R = refTop(d.tier); let kind = ['gate', 'leap', 'sweep', 'dash'][(d.j + d.tier) % 4]; if (kind === 'leap' && (d.T.float || d.liq === 'cloud')) kind = 'dash';
    const ang = Float32Array.from({ length: n }, (_, i) => Math.abs(angd(Math.atan2(r.tx[i], r.tz[i]), Math.atan2(r.tx[w(i + 1)], r.tz[w(i + 1)])))), busy = [...r.d.P.ramps.map(q => q[0] % n), 0], clear = (a, b) => !busy.some(q => w(q - a) < b - a);
    const find = (a, b, cost, turny) => { let best = 1e9, at = n >> 2; for (let i = 0; i < n; i += 3) { if (!clear(i - idx(a), i + idx(b))) continue; let t = 0, up = 0; for (let q = -idx(a); q < idx(b); q += 2) { t += ang[w(i + q)] + ang[w(i + q + 1)]; up += Math.abs(r.y[w(i + q + 2)] - r.y[w(i + q)]); } const c = (turny ? -t * 10 : t * 10) + up * cost; if (c < best) { best = c; at = i; } } return at; };
    const T = { d, r, kind, name: KINDS[kind][0], len: 0 }, end = i => ({ i, x: r.x[i], y: r.y[i], z: r.z[i], ux: r.tx[i], uz: r.tz[i] });
    if (kind === 'gate') { T.A = end(find(60, 20, .4)); T.th = [.8, 1, 1.25].map(q => R * q); }
    if (kind === 'leap') {
      T.A = end(find(60, 100, 1.2)); const fly = v => { const u = Math.min(30, v * .34); return v * (u + Math.sqrt(u * u + 218)) / 32; }; T.th = [.8, 1, 1.25].map(q => fly(R * q));
      const a = T.A, W = 2.9, H = 3.4, len = 10; RAMPS.push({ x: a.x, z: a.z, ux: a.ux, uz: a.uz, len, w: W, H, glide: 0, y: a.y }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-W, .06, 0, W, .06, 0, -W, H, len, W, H, len, -W, 0, len, W, 0, len], 3)); g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]); g.computeVertexNormals(); const m = new THREE.Mesh(g, X.lam({ color: '#a060c0' })); m.position.set(a.x, a.y, a.z); m.rotation.y = Math.atan2(a.ux, a.uz); m.castShadow = true; d.G.add(m);
    }
    if (kind === 'sweep') { const L = Math.min(150, r.s[n] * .3), i = find(0, L, .1, true); T.A = end(i); T.B = end(w(i + idx(L))); T.len = L; T.th = [.25, .45, .65].map(q => L * q); }
    if (kind === 'dash') { const L = Math.min(620, r.s[n] * .55), i = Math.round(n * .22); T.A = end(i); T.B = end(w(i + idx(L))); T.len = L; const pace = R < 60 ? R : 60 + (R - 60) * .42; T.th = [.72, .92, 1.12].map(q => L / (pace * q) + .6); }
    arch(r, T.A.i, d, kind); if (T.B) arch(r, T.B.i, d, kind, 1); TRIALS.push(T); d.trial = T;
  }
  function crossed(P, k, hw) { // +1 or -1 on the frame a cart goes through, by direction
    const q = k.p2 ? 'q2' : 'q1', f = near(k.x, P.x, X.WB.W) * P.ux + near(k.z, P.z, X.WB.H) * P.uz, l = Math.abs(near(k.x, P.x, X.WB.W) * P.uz - near(k.z, P.z, X.WB.H) * P.ux), was = P[q]; P[q] = f;
    return was !== undefined && l < hw + 2.5 && Math.abs(f - was) < 30 && Math.abs(k.y - P.y) < 9 && was * f <= 0 && was !== f ? (f > was ? 1 : -1) : 0;
  }
  function judged(T, v, k) {
    const low = T.kind === 'dash', n = T.th.filter(q => low ? v <= q : v >= q).length, old = got(T), first = !old.b, better = first || (low ? v < old.b : v > old.b), s = S(), before = starN(), txt = KINDS[T.kind][3](v);
    s.trials = s.trials || {}; s.trials[T.d.id] = { s: Math.max(n, old.s), b: better && n ? v : old.b }; keepSave();
    if (n > old.s) { const c = pay((n - old.s) * (20 + T.d.tier * 18)); Sound.fx('win'); fx.burst(k, ['#ffd24a', '#fff', '#ff8a3a'], 46, 18, 1.6); fx.ring(k, '#ffd24a', 14, .6); rumble(k.dev || 'any', .8); banner('win', stars3(n), `${T.name}: ${txt}`, c); const N = starN(), i = MILES.findIndex(m => before < m && N >= m); if (i >= 0) later(3800, () => award('t' + i, `A Royal Bearing, for ${MILES[i]} trial stars`)); }
    else { Sound.fx(better && n ? 'ok' : 'back'); tip(`${T.name}: ${txt}.${n ? better ? ' A new best!' : '' : ' Not enough for a star yet.'}`); }
  }
  function stepTrial(dt, k) {
    const T = X.nearD && X.nearD.trial; if (!T || X.EV && X.EV.ph === 'count') { k.run = null; return; } const hw = T.r.hw; if (k.run && k.run.T !== T) k.run = null; const R = k.run, a = crossed(T.A, k, hw), b = T.B ? crossed(T.B, k, hw) : 0;
    if (T.kind === 'gate') { if (a) judged(T, Math.abs(k.v), k); return; }
    if (T.kind === 'leap') {
      if (a > 0 && k.ground && !(k.fly > 0)) k.run = { T, t: 0 }; if (!R) return; R.t += dt; if (k.gliding || k.fly > 0 || R.t > 9) { k.run = null; return; }
      if (R.x === undefined) { if (!k.ground) { R.x = k.x; R.z = k.z; } else if (R.t > 1.6) k.run = null; } else if (k.ground) { k.run = null; const v = dist(k, { x: R.x, z: R.z }); if (v > 6) judged(T, v, k); } return;
    }
    if (R) { R.t += dt; if (k.drift && k.ground) R.v += Math.abs(k.v) * dt; const done = R.to === T.B ? b : a; if (done) { k.run = null; return judged(T, T.kind === 'dash' ? R.t : R.v, k); } if (R.t > (T.kind === 'dash' ? T.th[0] * 2 : 60) || dist(k, T.r.d.C) > T.r.d.R + 40) { k.run = null; return tip(`${T.name}: you have wandered off. Try again from either flag.`); } }
    const on = to => { k.run = { T, t: 0, v: 0, to }; Sound.fx('go', .6); tip(T.kind === 'dash' ? 'Go! Ride for the far flag.' : 'Drift for as long as you can!'); }; if (a > 0) on(T.B); else if (b < 0) on(T.A);
  }
  function trialLine() {
    const k = X.car, T = X.nearD && X.nearD.trial; if (!T) return ''; const R = k.run, g = got(T);
    if (R && T.kind === 'dash') { const n = T.th.filter(q => R.t <= q).length; return `${T.name} <b class="${n ? '' : 'hot'}">${R.t.toFixed(1)}s</b> ${stars3(n)}<small>${Math.round(dist(k, R.to))} paces to the flag</small>`; }
    if (R && T.kind === 'sweep') { const n = T.th.filter(q => R.v >= q).length; return `${T.name}: ${Math.round(R.v)} paces ${stars3(n)}<div class="bar"><i style="width:${Math.min(100, R.v / T.th[2] * 100 | 0)}%"></i></div>`; }
    const P = [T.A, T.B].filter(Boolean).find(p => dist(k, p) < 85 && near(p.x, k.x, X.WB.W) * Math.sin(k.h) + near(p.z, k.z, X.WB.H) * Math.cos(k.h) > 0); if (!P) return '';
    return `${T.name} ${stars3(g.s)}<small>${KINDS[T.kind][2](T)}${g.b ? `. Your best: ${KINDS[T.kind][3](g.b)}` : ''}</small>`;
  }

  // ---------- the Hue and Cry
  const RANKS = ['', 'Nuisance', 'Rogue', 'Outlaw', 'Terror of the Shires', 'Enemy of the Crown'];
  const WATCH = { con: ['Constable Alder', /^Knight$/, 4, .72, 1], rider: ['A rider of the Watch', /^Knight$/, 8, .86, 2], knight: ["A King's Knight", /^Knight$/, 3, .95, 2], wagon: ['The royal war wagon', /^Knight$/, 7, .82, 4] };
  const ROSTER = [[], ['con'], ['rider', 'rider'], ['rider', 'rider', 'rider'], ['rider', 'knight', 'knight'], ['knight', 'knight', 'wagon']];
  let heat = 0, W = null, crime = ''; const BLOCKS = [], CRY = ['Hoy! You with the wheels!', 'Halt, in the name of the King!', 'Mind the flowerbeds! After them!', 'You are only making the form longer!'];
  const hueOn = () => !!W, hueLv = () => Math.min(5, Math.floor(heat)), hueNear = () => !!W && W.units.some(u => u.on && gapTo(X.car, u) < 60);
  function trouble(v, why, k) { // a crime. Nothing counts while something else is going on
    if (X.EV || X.Q || X.gar || X.CINE) return; const was = hueLv(); heat = Math.min(5.99, heat + v * (S().guild === 'out' ? .6 : 1) * X.quiet()); crime = why; const L = hueLv(); if (L <= was || L < 1) return;
    if (!W) { W = { units: [], k: k || X.car, t: 0, far: 0, grab: 0, loot: 0, wait: 0, block: 6, fresh: 0, zap: 2, top: 0 }; const first = !S().hue; muster(L); if (first) { S().hue = 1; keepSave(); const u = W.units[0]; if (u) return cine([{ d: 2.8, f: shot(u, 6, 3, 2.1, 5, 1.8, 2, u, 1.8), who: 'Constable Alder', say: `That is quite enough. ${why}! I am raising the hue and cry!`, on: () => Sound.fx('horn2'), upd: dt => { u.v = 0; draw(u, dt); } }], () => { hueCall(L); tip('Lose the Watch, or hide until they give up. A wheelwright can cover you in mud, if nobody sees.'); }); } }
    else muster(L); hueCall(L);
  }
  function hueCall(L) { W && (W.top = Math.max(W.top, L)); big(L > 1 ? RANKS[L] + '!' : 'Hue and cry!'); Sound.fx(L > 3 ? 'horn6' : 'horn5'); tip(L === 3 ? 'They are setting barricades. Find the gap!' : L === 5 ? 'The war wagon is out. Keep off the red rings!' : `“${pickR(Math.random, CRY)}”`); }
  function post(u, ahead) { // put one of the Watch on the road, behind you or ahead of you
    const k = W.k, A = roadAhead(k, 0), m = ahead ? 150 : -(46 + W.units.length * 9); if (A) { const r = A.r, seg = r.s[r.closed ? r.n : r.n - 1] / r.n, p = roadPt(r, Math.floor(A.at(Math.round(m / seg))), (Math.random() - .5) * 5); u.x = p.x; u.z = p.z; u.y = p.y; } else { [u.x, , u.z] = side(k, m, 0, 0); u.y = groundAt(u, u.x, u.z, k.y + 6); }
    u.h = ahead ? k.h + Math.PI : k.h; u.v = ahead ? 12 : Math.max(18, k.v * .8); u.cr = null;
  }
  function recruit(ty, i) {
    const [name, re, ki, f, hp] = WATCH[ty], u = evCart(who(re), ki, 'watch' + ty + i); Object.assign(u, { free: true, watch: ty, name, f, hp, stun: 0 }); if (!u.lamp) { u.lamp = new THREE.Mesh(merge([part(cyl(.07, .07, 3, 6), WOOD2, 0, 2.6, -1.3), part(box(.06, 1, 1.5), '#2f5fa8', 0, 3.6, -2), part(sph(.24, 8), '#ffd24a', 0, 4.2, -1.3)]), MAT.vc); u.m.g.add(u.lamp); } u.m.g.scale.setScalar(ty === 'wagon' ? 1.7 : 1); post(u); W.units.push(u);
  }
  function muster(L) { // bring the Watch up to strength for this level
    const want = ROSTER[L].slice(); for (const u of W.units.slice()) { const i = want.indexOf(u.watch); if (i >= 0) want.splice(i, 1); else if (gapTo(W.k, u) > 60 || u.watch === 'con') { hide(u); W.units.splice(W.units.indexOf(u), 1); } }
    want.forEach(ty => { let i = 0; while (W.units.some(u => u.watch === ty && u.slot === i)) i++; recruit(ty, i); W.units[W.units.length - 1].slot = i; }); W.fresh = Math.max(W.fresh, L - 1);
  }
  function rammed(k, t, c) { // you hit one of them
    if (!W || c < 10 || k.v < 14) return; /* it only counts when you do the ramming */ t.stun = .9; t.v *= .3; trouble(.22, 'Assaulting the Watch', k); if (--t.hp > 0) return; deed(k, 'watch', 90, 'Unseated'); wreck(t); W.units = W.units.filter(u => u !== t); W.wait = 8; Sound.fx('boom', .6);
  }
  const wrecked = (k, t) => { if (W && t.watch) { t.hp = 1; rammed(k, t, 20); return true; } return false; };
  function barricade(k, far) { // spiked beams across the road, with one gap
    const A = roadAhead(k, far + 40); if (!A) return null; const r = A.r, seg = r.s[r.closed ? r.n : r.n - 1] / r.n, i = Math.floor(A.at(Math.round(far / seg))), n = Math.floor((r.hw * 2 - 1) / 2.6), gap = Math.random() * (n - 1) | 0, P = [], B = { x: r.x[i], y: r.y[i], z: r.z[i], P, t: 26 };
    const g = new THREE.Group(); g.position.set(r.x[i], r.y[i], r.z[i]); g.rotation.y = Math.atan2(r.tx[i], r.tz[i]); const M = []; for (let q = 0; q < n; q++) { if (q === gap || q === gap + 1) continue; const l = -r.hw + 1.8 + q * 2.6, sx = l; M.push(part(box(2.4, .3, .3), WOOD2, sx, 1.1, 0), ...[-.8, 0, .8].flatMap(e => [part(cone(.13, 2.6, 5), '#c9b48a', sx + e, 1.1, 0, .85), part(cone(.13, 2.6, 5), '#c9b48a', sx + e, 1.1, 0, -.85)])); const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); P.push({ x: B.x + c * l, z: B.z - s * l }); }
    const lg = -r.hw + 1.8 + (gap + .5) * 2.6; for (const q of [-2.7, 2.7]) M.push(part(cyl(.1, .1, 4, 6), WOOD, lg + q, 2, 0), part(box(.9, .7, .06), '#5fd86a', lg + q, 3.6, 0)); // green flags mark the gap
    const m = new THREE.Mesh(merge(M), MAT.vc); m.castShadow = true; g.add(m); X.G.add(g); B.g = g; BLOCKS.push(B); return B;
  }
  const scrap = B => { X.G.remove(B.g); B.g.traverse(o => o.geometry && o.geometry.dispose()); BLOCKS.splice(BLOCKS.indexOf(B), 1); };
  function stepBlocks(dt) {
    for (const B of BLOCKS.slice()) {
      B.t -= dt; if (B.t <= 0) { scrap(B); continue; }
      for (const k of carts()) { if (k.ghost > 0 || Math.abs(k.y - B.y) > 3 || dist(k, B) > 16) continue; if (!B.P.some(p => dist(k, p) < 1.5 + k.scale)) continue; const thru = lv('ram') && k.v > 24 || k.star > 0 || k.giant > 0;
        fx.burst({ x: k.x, y: k.y + 1, z: k.z }, ['#8a5a30', '#c9b48a', '#fff'], 40, 17, 1.6); Sound.fx('slam', .8); shake = Math.max(shake, .8); rumble(k.dev || 'any', .9); if (thru) deed(k, 'block', 80, 'Straight through'); else { k.v *= .3; k.stall = Math.max(k.stall || 0, .5); k.crash = 1; k.drift = 0; } scrap(B); break; }
    }
  }
  function stepHue(dt) {
    if (!W) { heat = Math.max(0, heat - dt * .03); return; } const k = W.k = X.car2 && W.k === X.car2 ? X.car2 : X.car, L = hueLv(); W.t += dt; heat = Math.min(5.99, heat + dt * .009); if (hueLv() > L) { muster(hueLv()); hueCall(hueLv()); }
    let close0 = 1e9; for (const u of W.units) {
      if (!u.on) continue; const d = gapTo(k, u); close0 = Math.min(close0, d); if (u.stun > 0) { u.stun -= dt; continue; }
      chaseStep(dt, { t: u }, k, u.watch === 'wagon' ? 14 : 0, Math.max(27, k.top * u.f)); for (const o of W.units) if (o !== u && o.on) { const dx = u.x - o.x, dz = u.z - o.z, q = Math.hypot(dx, dz) || 1; if (q < 4.4) { u.x += dx / q * (4.4 - q) * .5; u.z += dz / q * (4.4 - q) * .5; } }
      if (d > 135 && L >= 3 && W.fresh > 0 && W.far > 2) { W.fresh--; post(u, true); W.far = 0; tip('More of them, up ahead!'); Sound.fx('horn1'); }
      if (u.watch === 'wagon') { W.zap -= dt; if (W.zap <= 0 && d < 95) { W.zap = 1.9; const p = side(k, k.v * .95 + 4, (Math.random() - .5) * 9, 0); lob(W, p, 1, '#ff4a2a'); Sound.fx('throw', .5); } }
    }
    lobs(W, dt, k, () => ouch(k, .7)); W.wait -= dt; if (W.wait <= 0) { W.wait = 7; if (W.far < 1.5 && W.units.length < ROSTER[hueLv()].length) muster(hueLv()); }
    if (L >= 3) { W.block -= dt; if (W.block <= 0) { W.block = 11 - L; if (k.v > 18 && W.far < 3) barricade(k, Math.max(110, k.v * 2.4)); } }
    W.loot += dt * L * (.5 + total() * .03) * (W.t < 240 ? 1 : 0);
    const held = close0 < 6.5 && !safeNow(k); W.grab = clamp(W.grab + dt * (held ? Math.abs(k.v) < 12 ? .75 : .13 : -.5), 0, 1); if (W.grab >= 1) return arrest(k);
    W.need = 4 + L * 2; if (close0 > 85) W.far += dt; else W.far = Math.max(0, W.far - dt * 1.5); if (W.far < W.need) return;
    const st = W.stash | 0, v = pay(W.loot + 15 * W.top) + st, s = S(); save.purse += st; const best = Math.round(W.t) > (s.hueT | 0); if (best) s.hueT = Math.round(W.t); keepSave(); const t = Math.round(W.t); hueClear(); Sound.fx('win'); fx.ring(k, '#ffd24a', 16, .7); banner('win', 'You lost them!', `${t} seconds on the run.${best && t > 30 ? ' Your longest yet!' : ''} The taverns pay to hear about it.`, v);
  }
  function arrest(k) {
    const L = W.top || 1, u = W.units.filter(q => q.on).sort((a, b) => gapTo(k, a) - gapTo(k, b))[0], far = inCity(k) ? 6 : tierHere(), share = clamp(.3 + .035 * far + .0375 * (L - 1) + (W.stash ? .15 : 0), .3, .8) * (S().guild === 'out' ? .5 : 1), f = Math.floor(save.purse * share), why = crime || 'Being a public nuisance'; save.purse -= f; keepSave(); k.v = 0; k.boost = 0; k.crash = 1; const nm = u ? u.name : 'The Watch', done = () => { hueClear(); Sound.fx('lose'); X.jail(k, { f, share, why }); };
    if (!u) return done(); const p = side(k, 1, 4, 0); u.x = p[0]; u.z = p[2]; u.y = k.y; u.h = k.h; u.v = 0; cine([{ d: 2.8, f: shot(k, 7, 5, 2.6, 6, 3.4, 2.2, k, 1.4), who: nm, say: pickR(Math.random, ['Sign here. And here. And press hard, there are three copies.', 'You have the right to remain in the stocks.', 'To the gaol with you, and mind the step.']), on: () => Sound.fx('horn1'), upd: dt => draw(u, dt) }], done);
  }
  function outlaw(l, stash, k) { hueClear(); heat = l + .05; crime = 'Breaking out of gaol'; W = { units: [], k, t: 0, far: 0, grab: 0, loot: 0, wait: 0, block: 8, fresh: 0, zap: 2, top: l, stash }; muster(l); hueCall(l); }
  let sancT = 0; function sanctuary(T, k) { // they may not follow you into a temple, but the same trick does not work twice in a row
    if (!W || W.k !== k) return; if (clock < sancT) { if (!W.told) { W.told = 1; tip('The priests shake their heads. No sanctuary twice in five minutes.'); } return; } sancT = clock + 300; const st = W.stash | 0; save.purse += st; keepSave(); hueClear(); Sound.fx('crown'); fx.dome(k, '#ffe27a', 24, 1); banner('win', 'Sanctuary!', `The Watch may not enter ${T.name.replace(/^The /, 'the ')}.`, st); }
  function hueClear() { heat = 0; if (W) for (const u of W.units) hide(u); W = null; for (const B of BLOCKS.slice()) scrap(B); }
  function mudded() { if (!W) return ''; hueClear(); return 'Mud, straw, and a false beard on the front. They will never know her.'; }

  // ---------- the Great Houses
  const HOUSE = { // name, the head of it, their rider, their cart, what they say
    shire: ['House Barleycorn', 'Old Mother Barleycorn', /^Barley$/, 0, 'These lanes were my grandmother\'s. She took the corners on one wheel.'], carnival: ['House Motley', 'Lord Motley', /^Twins$/, 7, 'Roll up, roll up, and be left behind.'], frost: ['House Winterborne', 'Jarl Winterborne', /^Barbarian$/, 2, 'You are shivering. It is the cold, or it is me.'], crown: ['House Goldmantle', 'Duchess Goldmantle', /^Rosalind$/, 3, 'I do hope you have wiped your wheels.'],
    sunken: ['House Brineholt', 'Admiral Brineholt', /^Snaggle$/, 5, 'I have raced the tide, and the tide sent flowers.'], shadow: ['House Nightshade', 'The Widow Nightshade', /^Rogue_Hooded$/, 10, 'Do not fret. It is dark for me too.'], ember: ['House Cinderfell', 'Warlord Cinderfell', /^Barbarian$/, 11, 'If your wheels are not on fire, you are not trying.'], forge: ['House Ironwright', 'Forgemaster Ironwright', /^Knight$/, 6, 'Every bolt in this was mine before it was hers.'],
    legend: ['House Oldenwood', 'Sir Oldenwood the Unburied', /^Skeleton_Warrior$/, 6, 'I have not lost since I died.'], astral: ['House Farstar', 'The Astronomer Farstar', /^Mage$/, 9, 'I have already seen the end of this race.'], arcane: ['House Hexley', 'Archmage Hexley', /^Skeleton_Mage$/, 9, 'Page one. "They should have stayed at home."'],
  }, EPI = ['the Quick', 'Long-Rein', 'of the Ditch', 'Half-Wheel', 'the Unsteady', 'Sparrow', 'the Loud', 'No-Brakes', 'the Polite', 'Mudfoot', 'the Elder', 'Two-Hats'], MEMBERS = [], FLAGS = {};
  const beat = land => { const s = S(), h = s.houses || (s.houses = {}); return h[land] || (h[land] = []); }, mine = land => !!(S().houses || {})[land] && S().houses[land].includes(3), landsWon = () => Object.keys(lands).filter(mine).length;
  function mkHouse(land, ds) {
    const H = HOUSE[land], R = rng(TIER[land] * 77 + 5), pool = riderPool(); ds.forEach((d, m) => {
      const r = d.road, n = r.n; let i = 0, b = 1e9; for (let q = Math.floor(n * .3); q < n * .95; q += 4) { const t = d.trial, seg = r.s[n] / n, c = Math.abs(angd(Math.atan2(r.tx[q], r.tz[q]), Math.atan2(r.tx[(q + 12) % n], r.tz[(q + 12) % n]))) * 20 + Math.abs(r.y[(q + 8) % n] - r.y[q]) * 3 + (t && (Math.abs(q - t.A.i) * seg < 60 || t.B && Math.abs(q - t.B.i) * seg < 40) ? 90 : 0) + (d.P.ramps.some(p => Math.abs(p[0] % n - q) * seg < 50) ? 90 : 0) + R() * 3; if (c < b) { b = c; i = q; } }
      const boss = m === 3; member({ land, m, d, r, i, off: r.hw - 1.9, color: d.cup.color, ri: boss ? who(H[2]) : pool[(TIER[land] * 5 + m * 3) % pool.length], ki: boss ? H[3] : [0, 8, 4][m], name: boss ? H[1] : `${pickR(R, NAMES)} ${pickR(R, EPI)}`, house: H[0], f: [.76, .82, .88, .95][m] });
    });
  }
  function member(o) { const p = roadPt(o.r, o.i, o.off), n = Object.assign(o, { id: `house:${o.land}:${o.m}`, kind: 'house', ...p }); n.mark = marker(n.m > 2 ? '♛' : '⚑', n.color); n.mark.position.set(p.x, p.y + 6.6, p.z); X.G.add(n.mark); NPCS.push(n); MEMBERS.push(n); }
  function parked(n) { // their cart, standing at the side of the road
    const t = evCart(n.ri, n.ki, n.id); if (!t.pen) { t.pen = new THREE.Mesh(merge([part(cyl(.06, .06, 3.4, 6), WOOD2, .5, 2.7, -1.4), part(box(.06, 1.1, 1.9), n.color, .5, 3.7, -2.4), part(box(.08, .2, 1.9), '#ffd24a', .5, 3.7, -2.4)]), MAT.vc); t.m.g.add(t.pen); }
    Object.assign(t, { r: n.r, s: n.i, dir: 1, off: n.off, stay: !n.r.closed, name: n.name, want: 0 }); onRoad(t, X.car, true); return t;
  }
  const show = n => { n.t = parked(n); draw(n.t, 0); }; // for the opening tour, wherever you are
  function stepHouses(dt) {
    let b = null, bd = 240; for (const n of MEMBERS) { const q = dist(X.car, n); if (q < bd) { bd = q; b = n; } }
    for (const n of MEMBERS) { if (n === b || !n.t) continue; if (!(X.EV && X.EV.t === n.t)) hide(n.t); n.t = null; } if (!b || X.EV && X.EV.house) return; if (!b.t || !b.t.on) b.t = parked(b); draw(b.t, dt);
  }
  function houseTalk(n) {
    const L = beat(n.land), won = L.includes(n.m), city = n.land === 'city', tier = city ? 10 : n.d.tier, ready = city ? landsWon() >= 11 : n.m < 3 || [0, 1, 2].every(q => L.includes(q)), prize = five((n.m > 3 ? 1500 : n.m === 3 ? 160 + tier * 90 : 45 + tier * 28) * (won ? .3 : 1)), lvl = REC[tier] + (n.m === 3 ? 3 : n.m > 3 ? 8 : 0), go = () => { close(); if (X.Q) X.endQuest(); evEnd(); if (!evStart('house', n)) tip('Not just now. Ask again in a moment.'); };
    if (!ready) return say(n.name, city ? `“The King only lets me race those who hold every land. There are eleven Great Houses. You have beaten ${landsWon()}.”` : `“You want ${n.house}? Then get past my three riders first. You have beaten ${L.filter(q => q < 3).length}.” Look for their pennants on the roads of ${n.d.cup.region}.`);
    say(n.name, `${won ? '“Back to gloat? Then we go again.”' : city ? '“So. Eleven banners. The realm has never had a champion who was not me.”' : n.m === 3 ? `“${HOUSE[n.land][4]}”` : `“I ride for ${n.house}. This is our land, and those are our coins you are picking up.”`} First to the pink light. ${prize} coins.${n.m === 3 && !won ? ` Win, and all of ${n.d.cup.region} flies your colours and pays you a tenth more.` : ''} Recommended rider level ${lvl}. You are level ${level()}.`, [[n.m > 2 ? 'I challenge you' : 'Race me', go], ['Not yet', close]]);
    n.prize = prize;
  }
  EVX.house = { w: 0, at(k, n) { const t = n.t && n.t.on ? n.t : parked(n), boss = n.m > 2, first = boss && !beat(n.land).includes(n.m); n.t = t; t.v = 0; const E = { t, as: 'race', house: n, ph: 'come', left: 60, long: 1, abs: refTop(n.land === 'city' ? 10 : n.d.tier) * n.f, zap: 5, go() { evRace(0, n.prize); } };
    if (first) E.scene = [{ d: 2.8, f: shot(t, 7, 4, 1.4, 4.6, 2.6, 1.7, t, 1.8), who: n.name, say: n.land === 'city' ? 'One road. One ring of Kingsgate. One champion.' : HOUSE[n.land][4], on: () => Sound.fx('horn6'), upd: dt => draw(t, dt) }, { d: 2, f: shot(k, 5.5, -3.4, 1.4, 4.4, -2.4, 1.5, k, 1.5), who: n.house, say: 'The whole land has come to watch.', on: () => Sound.fx('drum') }]; return E; } };
  function foul(dt, E, k, d) { // the head of a house does not play fair
    if (E.house.m < 3) return; const f = near(k.x, E.t.x, X.WB.W) * Math.sin(E.t.h) + near(k.z, E.t.z, X.WB.H) * Math.cos(E.t.h); E.zap -= dt; if (E.zap <= 0 && d < 80) { E.zap = E.house.m > 3 ? 2.6 : 3.8; lob(E, side(k, k.v * .95 + 4, (Math.random() - .5) * 8, 0), 1, E.house.color); Sound.fx('throw', .5); if (f < 0 && !E.said) { E.said = 1; tip(`${E.house.name} is throwing things! Keep off the rings.`); } } lobs(E, dt, k, () => ouch(k, .6));
  }
  function houseOver(win, n) {
    const L = beat(n.land); if (!win) return later(3300, () => tip(`${n.name} is still here. Upgrade your cart and try again.`)); if (L.includes(n.m)) return; L.push(n.m); keepSave(); const c = n.land !== 'city' && !owned()[n.land] ? HID.find(p => p.land === n.land) : null;
    if (n.land === 'city') { S().champ = 1; keepSave(); return later(3700, () => { big('Champion of the Realm!'); Sound.fx('crown'); award('champ', "The Champion's Flywheel"); }); }
    if (n.m < 3) return later(3700, () => { const q = 3 - L.filter(v => v < 3).length; choose(n.name, `“${pickR(Math.random, ['Beaten by a cart with a squeak. I will never hear the end of it.', 'Fair and square. Tell nobody.', 'All right. You are quick.'])}” ${q ? `${q} more of ${n.house} to beat.` : `That was the last of us. ${HOUSE[n.land][1]} will see you now, at ${lands[n.land][3].T.name}.`}${c ? ` “Here is something for your trouble: there is a spare part lying near ${c.d.T.name}, off the road. Look for a gold glow.”` : ''}`, [['Well raced', () => {}]]); });
    flags(n.land); later(3700, () => { big('The land is yours!'); award('b:' + n.land, `The master gear of ${n.house}`); if (landsWon() >= 11) later(4000, () => tip("Every house has fallen. The King's Champion is waiting in Kingsgate.")); });
  }
  function flags(only) { // who holds each land, for all to see at the gates
    for (const land in lands) { if (only && land !== only) continue; const c = mine(land) ? RACERS[save.racer].color : lands[land][0].cup.color; for (const d of lands[land]) { if (FLAGS[d.id]) { d.G.remove(FLAGS[d.id]); FLAGS[d.id].geometry.dispose(); } const r = d.road, P = []; for (const q of [-1, 1]) { P.push(part(cyl(.14, .18, 13, 7), WOOD2, q * (r.hw + 1.2), 5.4, 0), part(box(.1, 2.6, 4), c, q * (r.hw + 1.2), 10.3, -2.1), part(box(.13, .4, 4), mine(land) ? '#ffd24a' : '#2b1a10', q * (r.hw + 1.2), 10.3, -2.1), part(sph(.3, 8), GOLD, q * (r.hw + 1.2), 12, 0)); } const m = new THREE.Mesh(merge(P), MAT.vc), i = Math.min(r.n - 1, 8); m.position.set(r.x[i], r.y[i], r.z[i]); m.rotation.y = Math.atan2(r.tx[i], r.tz[i]); m.castShadow = true; d.G.add(m); FLAGS[d.id] = m; } }
  }

  // ---------- guild work
  const TITLES = ['Apprentice', 'Journeyman', 'Craftsman', 'Master', 'Grandmaster'], RANKAT = [2, 5, 10, 18], jobs = () => S().jobs || (S().jobs = {}), rank = id => RANKAT.filter(n => (jobs()[id] | 0) >= n).length;
  const JOBS = { coach: ['Coachman', 'Pick up travellers and set them down. They pay for a smooth ride'], leech: ['Physician', 'Reach the sick before time runs out. Every cure buys a little more'], haul: ['Beast hauler', 'Fetch a beast that does not want to come, and keep it aboard'], post: ['Royal post', 'Throw the letters as you ride past. No need to stop'] };
  const wage = id => five((45 + total() * 8) * (1 + .25 * rank(id)));
  function job(id, x) {
    EVX['job_' + id] = { ...x, w: 0, at(k) { const E = { foot: [], load: [], fn: {}, left: 60, long: 1, job: id }; if (!x.at(k, E)) { sweep(E); return 0; } const go = E.go; E.go = () => { big(JOBS[id][0]); if (go) go(); }; return E; }, go(dt, E, k, d) { if (x.go(dt, E, k, d) === true) return; if (X.EV === E && E.left <= 0) evEnd('Too slow. The guild has had words.'); }, end: sweep };
  }
  function paid(E, msg, mul = 1) { const id = E.job, was = rank(id); E.prize = Math.max(5, five(wage(id) * mul)); jobs()[id] = (jobs()[id] | 0) + 1; evWin(msg); const r = rank(id); if (r > was) later(3800, () => { banner('win', TITLES[r], `You are now a ${TITLES[r].toLowerCase()} of the ${JOBS[id][0].toLowerCase()}s. The guild pays you more.`, 0); Sound.fx('crown', .7); if (r === 4) later(3400, () => award('j:' + id, `The ${JOBS[id][0].toLowerCase()}s' guild wheel`)); }); return true; }
  const secs = E => `<b class="${E.left < 11 ? 'hot' : ''}">${Math.ceil(Math.max(0, E.left))}s</b>`, FARES = ['noble', 'wife', 'monk', 'bard', 'smith', 'farmer'];
  job('coach', {
    at(k, E) { const n = 2 + (rank('coach') >> 1), P = spots(k, n * 2, 90, 620, 60); if (!P) return 0; Object.assign(E, { P, n, i: 0, cf: 1, target: P[0], left: timeFor(dist(k, P[0])) + 12 }); E.q = fig(E, pickR(Math.random, FARES), { c: 'wave' }); stand(E.q, P[0], 0); E.go = () => tip('Pull up beside your first fare. Mind the bumps after that.'); return E; },
    go(dt, E, k) { const on = E.i % 2, p = E.P[E.i]; if (on) { seat(E.q, k); if (knock(E, k)) { E.cf = Math.max(.4, E.cf - .15); tip(pickR(Math.random, ['“My hat!”', '“Was that a person?”', '“I felt that in my teeth.”'])); } } else { E.pv = undefined; spark(p, '#ffd24a'); } if (!reach(k, p, on ? 12 : 10) || Math.abs(k.v) > 26) return; Sound.fx(on ? 'coin' : 'ok'); E.i++;
      if (E.i >= E.P.length) return paid(E, E.cf > .95 ? 'A perfect ride!' : 'Everyone delivered', .5 + E.cf * .9); if (on) { E.q.hide = true; E.q = fig(E, FARES[E.i % FARES.length], { c: 'wave' }); stand(E.q, E.P[E.i], 0); coin(5 + total() / 4); } E.target = E.P[E.i]; E.left = timeFor(dist(k, E.target)) + 9; tip(on ? 'Next fare, under the light.' : 'All aboard! Smoothly, now.'); },
    line: E => `${E.i % 2 ? 'Set down' : 'Pick up'} fare ${(E.i >> 1) + 1} of ${E.n} ${secs(E)}<small>Comfort: ${Math.round(E.cf * 100)}</small>`,
  });
  job('leech', {
    at(k, E) { const n = 3 + (rank('leech') >> 1), L = spots(k, n, 110, 560, 90); if (!L) return 0; E.all = n; E.L = L; for (const p of L) { p.q = fig(E, pickR(Math.random, FARES), { c: 'fear' }); stand(p.q, p, 0); } E.target = nearest(k, L); E.left = timeFor(dist(k, E.target)) + 14; E.go = () => tip('The nearest patient is under the light. Hurry!'); return E; },
    go(dt, E, k) { const p = E.target = nearest(k, E.L); spark(p, '#8fe86a'); if (!reach(k, p, 10)) return; E.L = E.L.filter(q => q !== p); pose(p.q, 'dance'); fx.burst(p, ['#8fe86a', '#fff'], 30, 12, 1.3); Sound.fx('rune'); if (!E.L.length) return paid(E, 'Everyone lives!', 1.2); E.left += timeFor(dist(k, nearest(k, E.L))) * .72; tip('Leeches applied. Next!'); },
    line: E => `Cure the sick: ${E.all - E.L.length} of ${E.all} ${secs(E)}`,
  });
  job('haul', {
    at(k, E) { const P = spots(k, 1, 110, 480), B = [['troll', 'an ice troll', 4.6], ['pig', 'a prize boar', 2.6], ['goblin', 'a goblin with opinions', 2.8], ['cow', 'a furious cow', 3]][Math.random() * Math.min(4, 2 + rank('haul')) | 0]; if (!P) return 0; const q = fig(E, B[0], { c: 'Idle', s: B[2] }); if (!q) return 0; let to = null; for (let n = 0; n < 40 && !to; n++) { const s = spots(k, 1, 300, 950); if (s && dist(s[0], P[0]) > 260) to = s[0]; } if (!to) return 0; stand(q, P[0], 0); Object.assign(E, { q, b: B, P: P[0], to, target: P[0], kn: 0, buck: 4, left: timeFor(dist(k, P[0])) + 14, go: () => tip(`Fetch ${B[1]}. It will not enjoy the ride, and neither will you.`) }); return E; },
    go(dt, E, k) { if (!E.on) { if (reach(k, E.P, 10) && Math.abs(k.v) < 26) { E.on = 1; E.target = E.to; E.left = timeFor(dist(k, E.to)) * 1.15 + 14; Sound.fx('monster', .6); tip('Tied on. It bucks! Steer against it. Four hard knocks and it is away.'); } return; }
      const p = side(k, -2.3, 0, 1.2); E.q.x = p[0]; E.q.y = p[1] + Math.abs(Math.sin(clock * 6)) * .3; E.q.z = p[2]; E.q.ry = k.h + Math.sin(clock * 3) * .6; if (k.v > k.top * .85) k.v = Math.max(k.top * .85, k.v - 40 * dt); E.buck -= dt; if (E.buck <= 0 && k.v > 14) { E.buck = 3 + Math.random() * 2.5; E.yaw = (chance(.5) ? 1 : -1) * .75; E.yt = .55; shake = Math.max(shake, .35); Sound.fx('hop'); } if (E.yt > 0) { E.yt -= dt; k.h += E.yaw * dt; }
      if (knock(E, k)) { E.kn++; Sound.fx('monster', .5); if (E.kn >= 4) { evEnd(`${E.b[1][0].toUpperCase()}${E.b[1].slice(1)} is last seen crossing three fields.`); return true; } tip(`It is slipping loose! ${4 - E.kn} more knocks and it is gone.`); } if (reach(k, E.to, 12)) return paid(E, E.kn ? 'Delivered, mostly calm' : 'Not a hair out of place!', 1.5 - E.kn * .15); },
    line: E => E.on ? `Deliver ${E.b[1]} ${secs(E)}<small>Knocks: ${E.kn} of 4</small>` : `Fetch ${E.b[1]} ${secs(E)}`,
  });
  job('post', {
    at(k, E) { const n = 5 + rank('post'), L = spots(k, n, 60, 560, 60); if (!L) return 0; E.all = n; E.L = L; for (const p of L) { p.q = fig(E, pickR(Math.random, FARES), { c: 'wave' }); stand(p.q, p, 0); } E.target = nearest(k, L); E.left = timeFor(dist(k, E.target)) + 12; E.go = () => tip('Ride past each one. You throw, they catch, mostly.'); return E; },
    go(dt, E, k) { const p = E.target = nearest(k, E.L); spark(p, '#fff6dc'); if (!reach(k, p, 11)) return; const fast = k.v > k.top * .7; E.L = E.L.filter(q => q !== p); E.fast = (E.fast | 0) + (fast ? 1 : 0); fx.bolt({ x: k.x, y: k.y + 2, z: k.z }, { x: p.x, y: p.y + 2, z: p.z }, '#fff6dc', .25, .4, .2); fx.burst(p, ['#fff6dc', '#d8324a'], 18, 9, 1); Sound.fx('throw'); if (!E.L.length) return paid(E, E.fast === E.all ? 'Every letter at a gallop!' : 'All delivered', .8 + E.fast / E.all * .6); E.left += timeFor(dist(k, nearest(k, E.L))) * .6; tip(fast ? 'At a gallop! The guild likes that.' : 'Caught it.'); },
    line: E => `Letters: ${E.all - E.L.length} of ${E.all} ${secs(E)}`,
  });
  function stewards() {
    for (const sh of SHOPS) { const s = sh.stop, rx = -Math.cos(s.h), rz = Math.sin(s.h); let p = null; for (const f of [0, 10, -10, 18, -18, 26, -26]) { const x = s.x + Math.sin(s.h) * f - rx * 11.5, z = s.z + Math.cos(s.h) * f - rz * 11.5; if (!p && openAt(x, z) && roadDist(x, z)[0] > 8.6) p = { x, z }; } p = p || { x: s.x - rx * 11.5, z: s.z - rz * 11.5 }; const my = meshY(p.x, p.z), lq = liquidAt(p.x, p.z), y = my > s.y - 1.2 && !(lq && my < lq.lvl) ? my : s.y; plat(p.x, y, p.z, 7, X.G);
      const C = crowd('porter'), o = C && C.B ? C.add({ s: 2.9, x: p.x, y, z: p.z, ry: Math.atan2(s.x - p.x, s.z - p.z), c: 'wave' }) : null; if (o) { o.c = C.has('wave') ? 'wave' : 'Idle'; o.C = C; } const n = { id: 'steward:' + sh.id, kind: 'steward', x: p.x, y, z: p.z, o, name: 'The guild steward', d: X.D[0], mark: marker('⚒', '#ff9a3a') }; n.mark.position.set(p.x, y + 6.4, p.z); X.G.add(n.mark); NPCS.push(n); }
  }
  function stewardTalk(n) { say(n.name, 'Honest work for anyone with wheels. The more you do of one trade, the better it pays.', [...Object.keys(JOBS).map(id => { const r = rank(id), c = jobs()[id] | 0; return [`${JOBS[id][0]}, about ${wage(id)} coins`, () => { close(); if (X.Q) X.endQuest(); evEnd(); if (!evStart('job_' + id)) tip('Nothing going just now. Ask again in a moment.'); }, `${TITLES[r]}${r < 4 ? `, ${RANKAT[r] - c} more to the next rank` : ''}. ${JOBS[id][1]}`]; }), ['Not today', close]]); }

  // ---------- misfortunes: things to get away from
  EVX.boulder = { w: 3, at(k) { if (!roadAhead(k, 480) || inCity(k)) return 0; const m = new THREE.Mesh(merge([part(new THREE.IcosahedronGeometry(5.4, 1), '#8d8678'), ...Array.from({ length: 9 }, (_, i) => part(new THREE.IcosahedronGeometry(1.9, 0), i % 2 ? '#7a7466' : '#6d8a4a', Math.sin(i * 2.4) * 4.6, Math.cos(i * 1.7) * 4.6, Math.sin(i * 1.1 + 1) * 4))]), MAT.vc); m.castShadow = true; X.G.add(m); m.visible = false; const p0 = side(k, -44, 0, 0); return { m, gap: 40, left: 17, thud: 0, scene: [{ d: 2.2, f: shot(k, 9, 4, 1.6, 11, 2.5, 1.4, { x: p0[0], y: k.y, z: p0[2] }, 4), who: 'A shepherd', say: 'It was only a little push!', on: () => { Sound.fx('slam'); shake = .8; }, upd: (dt, u) => { const p = side(k, -lerp(70, 34, u), 0, 0); m.visible = true; m.position.set(p[0], meshY(p[0], p[2]) + 5 + Math.abs(Math.sin(u * 7)) * 3, p[2]); m.rotation.x += dt * 6; } }], go() { m.visible = true; k.v = Math.max(k.v, k.top * .6); big('Boulder!'); tip('Do not stop, and do not crash.'); } }; },
    go(dt, E, k) { E.gap = Math.min(52, E.gap + Math.max(-14, k.v - Math.min(k.top, 120) * .56) * dt); const p = side(k, -E.gap - 5, 0, 0); E.m.position.set(p[0], meshY(p[0], p[2]) + 5, p[2]); E.m.rotation.order = 'YXZ'; E.m.rotation.y = k.h; E.m.rotation.x += dt * 7; E.thud -= dt; if (E.thud <= 0) { E.thud = .55; Sound.fx('slam', clamp(1 - E.gap / 55, .12, .8)); shake = Math.max(shake, clamp(.5 - E.gap / 90, .05, .4)); } if (E.gap < 1) { const v = pinch(.05, 1200); k.stall = 1.5; k.v *= .15; fx.burst(k, ['#8d8678', '#c8b48a', '#fff'], 60, 16, 2.2); shake = 1; return evEnd(`Flat as a griddle cake.${v ? ` ${v} coins roll away without you.` : ''}`); } if (E.left <= 0) evWin('It rolls into a pond!', 2.5); },
    line: E => `Outrun the boulder: <b class="${E.gap < 18 ? 'hot' : ''}">${Math.ceil(Math.max(0, E.left))}s</b><small>${Math.round(E.gap)} paces behind you</small>`, end: E => { X.G.remove(E.m); E.m.geometry.dispose(); } };
  EVX.bees = { w: 3, at(k) { if (k.boat || !k.ground) return 0; const p = side(k, -24, 6, 2); return { x: p[0], y: p[1], z: p[2], v: 20, left: 24, st: 0, lost: 0, cd: 0, go() { big('Bees!'); tip('That was a hive you clipped. Outrun them, or dive into water!'); Sound.fx('buzz'); } }; },
    go(dt, E, k) { const dx = near(k.x, E.x, X.WB.W), dz = near(k.z, E.z, X.WB.H), d = Math.hypot(dx, dz) || 1; E.v = lerp(E.v, Math.max(20, Math.min(k.top * .86, k.v + 9)), 1 - Math.exp(-1.5 * dt)); const m = Math.min(d, E.v * dt); E.x += dx / d * m; E.z += dz / d * m; E.y = lerp(E.y, k.y + 2, Math.min(1, 4 * dt)); for (let i = 0; i < 4; i++) dust.add(E.x + (Math.random() - .5) * 6, E.y + (Math.random() - .5) * 4, E.z + (Math.random() - .5) * 6, chance(.5) ? '#ffd24a' : '#2b1a10', .22, .3, (Math.random() - .5) * 9, (Math.random() - .5) * 6, (Math.random() - .5) * 9); E.bz = (E.bz || 0) - dt; if (E.bz <= 0) { E.bz = .5; Sound.fx('buzz', clamp(1 - d / 60, .1, .7)); } E.cd -= dt;
      if (k.boat === 'water' || k.boat === 'swamp') return evWin('Splash! They cannot swim.', 2.5); if (d < 5 && E.cd <= 0 && !safeNow(k)) { E.cd = 1; E.st++; const v = pinch(.012, 250); E.lost += v; k.v *= .75; k.h += (Math.random() - .5) * .5; shake = Math.max(shake, .35); Sound.fx('hit', .5); k.crash = 1; pop('Ow!'); if (E.st >= 6) return evEnd(`Stung all over.${E.lost ? ` You threw ${E.lost} coins at them. It did not help.` : ''}`); } if (d > 75 || E.left <= 0) evWin(E.st ? 'They give up' : 'Not one sting!', E.st ? 1.2 : 2.5); },
    line: E => `Outrun the bees <b>${Math.ceil(Math.max(0, E.left))}s</b><small>Stings: ${E.st} of 6</small>` };
  EVX.twister = { w: 3, at(k) { if (level() < 3 || inCity(k) || !roadAhead(k, 300)) return 0; const g = new THREE.Group(); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1.6 + i * i * .16 + i * .5, .7 + i * .16, 6, 18).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: i % 2 ? '#a89c88' : '#c9bda4', transparent: true, opacity: .55 })); m.position.y = i * 3.2; g.add(m); } X.G.add(g); const p = side(k, 120, 26, 0); return { g, x: p[0], z: p[2], hits: 0, left: 26, cd: 0, go() { big('Whirlwind!'); tip('It pulls. Fight the wheel and stay out of the middle!'); Sound.fx('gust'); } }; },
    go(dt, E, k) { const q = side(k, clamp(k.v * .9, 14, 60) + Math.sin(clock * .6) * 18, Math.sin(clock * .83) * 26, 0), e = 1 - Math.exp(-.75 * dt); E.x += near(q[0], E.x, X.WB.W) * e; E.z += near(q[2], E.z, X.WB.H) * e; const y = Math.max(meshY(E.x, E.z), k.y - 6); E.g.position.set(E.x, y, E.z); E.g.children.forEach((m, i) => { m.rotation.y += dt * (9 - i * .5); m.position.x = Math.sin(clock * 2.2 + i * .5) * i * .35; m.position.z = Math.cos(clock * 1.9 + i * .5) * i * .35; }); if (chance(.8)) { const a = Math.random() * 6.283; dust.add(E.x + Math.cos(a) * 7, y + Math.random() * 12, E.z + Math.sin(a) * 7, chance(.5) ? '#8a5a30' : '#c9bda4', .5, .7, -Math.sin(a) * 16, 6, Math.cos(a) * 16); }
      const dx = near(E.x, k.x, X.WB.W), dz = near(E.z, k.z, X.WB.H), d = Math.hypot(dx, dz) || 1; E.cd -= dt; E.wd = (E.wd || 0) - dt; if (E.wd <= 0) { E.wd = 1.3; Sound.fx('gust', clamp(1 - d / 90, .1, .7)); } if (d < 42 && !safeNow(k)) { k.h += clamp(angd(k.h, Math.atan2(dx, dz)), -1, 1) * dt * .9 * (1 - d / 42); shake = Math.max(shake, .25 * (1 - d / 42)); }
      if (d < 7 && E.cd <= 0 && k.ground && !safeNow(k)) { E.cd = 4; E.hits++; const v = pinch(.03, 700); k.ground = false; k.vy = 24; k.h += 2 + Math.random() * 2; k.v *= .5; k.crash = 1; k.drift = 0; fx.burst(k, ['#ffd24a', '#c9bda4'], 50, 18, 1.6); Sound.fx('whoosh'); tip(v ? `Up you go! ${v} coins go somewhere else.` : 'Up you go!'); } if (E.left <= 0) evWin(E.hits ? 'It blows itself out' : 'Not a hair out of place!', E.hits ? .8 : 3); },
    line: E => `Survive the whirlwind <b>${Math.ceil(Math.max(0, E.left))}s</b><small>Thrown: ${E.hits} ${E.hits === 1 ? 'time' : 'times'}</small>`, end: E => { X.G.remove(E.g); E.g.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); } };
  EVX.skyfall = { w: 3, at(k) { if (level() < 4 || !roadAhead(k, 420)) return 0; return { left: 22, zap: 1, hurt: 0, go() { big('The sky is falling!'); tip('Stones from the heavens. Keep off the red rings!'); Sound.fx('thunder'); shake = .7; } }; },
    go(dt, E, k) { E.zap -= dt; if (E.zap <= 0 && E.left > 1.4) { E.zap = lerp(.42, .8, clamp(E.left / 22, 0, 1)); const p = side(k, k.v * 1.05 + 5, (Math.random() - .5) * 17, 0); lob(E, p, 1.05, '#ff5a2a'); const c = E.lob[E.lob.length - 1]; later(720, () => { if (X.EV === E) { fx.bolt({ x: c.x + 14, y: c.y + 60, z: c.z + 8 }, c, '#ffb03a', .34, 2.2, .2); shake = Math.max(shake, .2); } }); } lobs(E, dt, k, () => { if (ouch(k, .7)) { E.hurt++; const v = pinch(.012, 250); k.crash = 1; if (v) tip(`${v} coins knocked loose!`); } }); if (E.left <= 0) evWin(E.hurt ? 'The sky settles down' : 'Untouched!', E.hurt > 3 ? .5 : E.hurt ? 1.2 : 3); }, line: E => `Dodge the falling stones <b>${Math.ceil(Math.max(0, E.left))}s</b><small>Hit ${E.hurt} ${E.hurt === 1 ? 'time' : 'times'}</small>` };
  EVX.ambush = { w: 3, at(k) { if (S().guild === 'in' || level() < 3 || inCity(k)) return 0; const A = roadAhead(k, 420); if (!A) return 0; const more = [0, 1].map(i => { const t = evCart(who(i ? /^Rogue$/ : /^Rogue_Hooded$/), i ? 9 : 10, 'ambush' + i), p = side(k, -34 - i * 9, i ? 4 : -4, 0); return Object.assign(t, { free: true, name: 'A bandit', x: p[0], z: p[2], h: k.h, v: 0, y: groundAt(t, p[0], p[2], k.y + 5) }); }), toll = Math.min(save.purse, Math.min(900, five(save.purse * .06))), E = { more, toll, left: 34, kn: 0, ph: 'ask' };
      E.scene = [{ d: 2.6, f: shot(k, 6, 4, 1.7, 8, 3, 1.5, more[0], 2), who: 'A bandit', say: 'Toll road! Since just now.', on: () => Sound.fx('horn5'), upd: dt => more.forEach(t => draw(t, dt)) }];
      E.go = () => choose('A bandit', toll ? `“${toll} coins, and you ride on with all your wheels.”` : '“No money? Then we shall have the cart.”', [...(toll ? [[`Pay ${toll} coins`, () => { if (X.EV !== E) return; save.purse -= toll; keepSave(); Sound.fx('coin'); evEnd('“A pleasure. Mind how you go.”', 1); tip('“A pleasure. Mind how you go.”'); }, 'Dull, but safe']] : []), ['Run for it', () => { if (X.EV !== E) return; E.ph = 'run'; k.v = Math.max(k.v, k.top * .65); barricade(k, Math.max(120, k.v * 2.6)); E.bl = 9; big('Ride!'); tip('They have blocked the road. Aim for the green flags!'); Sound.fx('go'); }, 'Three knocks and they take three times as much']]); return E; },
    go(dt, E, k) { if (E.ph !== 'run') return; let m = 1e9; for (const [i, t] of E.more.entries()) { const d = dist(k, t); m = Math.min(m, d); if (d < 260) chaseStep(dt, { t }, k, 0, k.top * (i ? .84 : .9)); if (d < 4.3 && !(t.rest > clock) && !safeNow(k)) { t.rest = clock + 2.5; E.kn++; ouch(k, .4); k.crash = 1; if (E.kn >= 3) { const v = pinch(.18, 2500); return evEnd(v ? `They turn you upside down and take ${v} coins.` : 'They find nothing, and take it personally.'); } tip(`${3 - E.kn} more knocks and they have you.`); } } E.bl -= dt; if (E.bl <= 0) { E.bl = 11; barricade(k, Math.max(120, k.v * 2.6)); } if (m > 120 || E.left <= 0) evWin('You broke the ambush!', 2.5); },
    line: E => E.ph === 'run' ? `Escape the ambush <b class="hot">${Math.ceil(Math.max(0, E.left))}s</b><small>Knocks: ${E.kn} of 3</small>` : '' };
  EVX.troll = { w: 2, at(k) { if (level() < 6 || inCity(k) || !roadAhead(k, 460)) return 0; const L = prop('troll', 1, { s: 11, c: 'Walk' }); if (!L) return 0; const o = L[0], p = side(k, -46, 0, 0); Object.assign(o, { x: p[0], z: p[2], y: meshY(p[0], p[2]), ry: k.h, sp: 2.4, tint: '#8fb08a' }); return { o, left: 24, v: 18, step: .5, scene: [{ d: 2.6, f: shot(k, 7, 4, 1.4, 9, 3, 1.3, o, 7), who: 'A troll', say: 'WHO GO CLIP CLOP ON MY BRIDGE?', on: () => { Sound.fx('roar'); shake = .9; }, upd: dt => { const q = side(o, dt * 8, 0, 0); o.x = q[0]; o.z = q[2]; o.y = groundAt({}, o.x, o.z, o.y + 6); } }], go() { k.v = Math.max(k.v, k.top * .55); big('Troll!'); tip('Outrun it. When it leaps, get off the ring!'); } }; },
    go(dt, E, k) { const o = E.o, dx = near(k.x, o.x, X.WB.W), dz = near(k.z, o.z, X.WB.H), d = Math.hypot(dx, dz) || 1; o.ry += angd(o.ry, Math.atan2(dx, dz)) * Math.min(1, 5 * dt); E.v = lerp(E.v, Math.max(22, Math.min(k.top * .88, k.v + 6)), Math.min(1, 2 * dt)); const m = Math.min(Math.max(0, d - 4), E.v * dt); o.x += dx / d * m; o.z += dz / d * m; o.y = lerp(o.y, groundAt({}, o.x, o.z, o.y + 4), Math.min(1, 9 * dt)); E.step -= dt; if (E.step <= 0) { E.step = .5; Sound.fx('slam', clamp(1 - d / 90, .05, .6)); shake = Math.max(shake, clamp(.35 - d / 160, 0, .3)); E.n = (E.n || 0) + 1; if (E.n % 6 === 0 && d < 75) { lob(E, side(k, k.v * .95 + 2, 0, 0), 1, '#8fb08a'); E.lob[E.lob.length - 1].c = '#8d8678'; Sound.fx('throw'); } } lobs(E, dt, k, () => { ouch(k, .7); k.crash = 1; }); if (d < 6 && !safeNow(k)) { const v = pinch(.07, 1500); k.stall = 1.2; k.v *= .2; k.crash = 1; fx.burst(k, ['#8fb08a', '#ffd24a'], 50, 16, 2); Sound.fx('roar'); return evEnd(v ? `It shakes ${v} coins out of you and goes home happy.` : 'It sniffs you, and goes home sad.'); } if (d > 130 || E.left <= 0) evWin('It has run out of puff!', 2.8); },
    line: E => `Outrun the troll <b class="hot">${Math.ceil(Math.max(0, E.left))}s</b><small>${Math.round(dist(X.car, E.o))} paces behind you</small>`, end: E => { E.o.hide = true; } };

  // ---------- all together
  function build() {
    for (const d of X.D) (lands[d.cup.id] = lands[d.cup.id] || []).push(d); for (const d of X.D) mkTrial(d); for (const l in lands) { mkHouse(l, lands[l]); hidePart(l, lands[l]); }
    { const r = CITY.road, i = Math.round(r.n * .06); member({ land: 'city', m: 4, d: CITY, r, i, off: r.hw - 1.9, color: '#c08a1e', ri: who(/^King$/), ki: 3, name: "The King's Champion", house: 'The Crown', f: 1.02 }); } stewards(); flags();
  }
  function step(dt) {
    if (X.dlg || X.mapOn || X.gar) return; stepBlocks(dt); for (const k of carts()) { stepBallad(dt, k); stepTrial(dt, k); stepParts(dt, k); } stepHouses(dt); if (!X.CINE) stepHue(dt); if (balEnd && (balEnd.t -= dt) <= 0) balEnd = null;
  }
  const HTML = {}; const put = (id, v) => { if (HTML[id] !== v) { HTML[id] = v; $(id).innerHTML = v; } };
  function hud() {
    const B = X.car.bal, L = hueLv(); put('rbal', B && B.p >= 15 ? `<b>×${B.m.toFixed(1)}</b><span>${B.p}</span><em>${B.sayT > 0 ? esc(B.say) : 'Ballad'}</em><i style="width:${Math.round(clamp(B.t / 4.5, 0, 1) * 20) * 5}%"></i>` : balEnd ? `<em class="${balEnd.bad ? 'bad' : 'good'}">${esc(balEnd.txt)}</em>` : '');
    put('rhue', W || heat > .55 ? `<div class="${W ? 'on' : ''}"><b>${W ? RANKS[Math.max(1, L)] : 'The Watch is grumbling'}</b><span>${[1, 2, 3, 4, 5].map(q => `<i class="${q <= L ? 'f' : ''}">⚔︎</i>`).join('')}</span>${W ? `<small class="${W.grab > .15 ? 'hot' : ''}">${W.grab > .15 ? `They have hold of you! ${Math.round(W.grab * 100)}%` : W.far > .3 ? `Losing them: ${Math.min(100, W.far / W.need * 100 | 0)}%` : 'Get out of their sight'}</small><u><i style="width:${Math.round((W.grab > .15 ? W.grab : Math.min(1, W.far / (W.need || 6))) * 20) * 5}%" class="${W.grab > .15 ? 'bad' : ''}"></i></u>` : ''}</div>` : '');
  }
  const line = () => W ? '' : trialLine();
  function dots(dot) { for (const n of MEMBERS) if (!beatOf(n)) dot(n.x, n.z, n.color, n.m > 2 ? 9 : 7, false, n.m > 2 ? '♛' : '⚑'); for (const T of TRIALS) dot(T.A.x, T.A.z, got(T).s > 2 ? '#d8c9a0' : '#ffffff', 6, false, '★'); if (W) for (const u of W.units) if (u.on) dot(u.x, u.z, '#3f7fe0', 7, true); }
  const beatOf = n => ((S().houses || {})[n.land] || []).includes(n.m);
  function map(g, P, disc) { // trials, houses and rumoured parts on the big map
    g.textAlign = 'center'; for (const T of TRIALS) { const [x, y] = P(T.A.x, T.A.z), n = got(T).s; g.font = '700 11px Georgia,serif'; g.lineWidth = 3; g.strokeStyle = '#1a100b'; g.strokeText(stars3(n), x, y + 4); g.fillStyle = n ? '#ffd24a' : '#e8dcc0'; g.fillText(stars3(n), x, y + 4); }
    for (const n of MEMBERS) { if (beatOf(n)) continue; const [x, y] = P(n.x, n.z); disc(x, y, n.m > 2 ? 7 : 5, n.color, '#fff6dc', 2); if (n.m > 2) { g.fillStyle = '#fff6dc'; g.font = '700 10px Georgia,serif'; g.fillText('♛', x, y + 3.5); } }
    for (const p of HID) if (!owned()[p.land] && beat(p.land).length) { const [x, y] = P(p.x + 40, p.z - 30); g.setLineDash([5, 5]); g.strokeStyle = '#b8860b'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 22, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  const mapText = () => `<br><b>${starN()}</b> of ${TRIALS.length * 3} trial stars<br><b>${landsWon()}</b> of 11 Great Houses beaten<br><b>${partN()}</b> of ${PARTS_ALL} spare parts, +${partN() * 2}% speed`;
  function news() { // once, for riders who knew the realm before
    say('News from the realm', 'Much has changed on the roads. Speed must now be earned: axles are dearer, and the first ones do little, but the last ones are ferocious.', [['What else is new?', () => say('News from the realm', "The King has set a Trial on every road, with three stars to win. Eleven Great Houses hold the lands: beat their riders, then the head of the house. Spare parts lie hidden, and the guild stewards by every wheelwright have steady work.", [['And the bad news?', () => say('News from the realm', 'The Watch has lost its patience. Dent enough carts and they raise the hue and cry. Ride with style, though, and the bards will pay for the ballad.', [['Ride on', close]])]])], ['Ride on', close]]);
  }
  function wipe() { hueClear(); balEnd = null; for (const k of carts()) { k.bal = null; k.run = null; } flags(); }
  const talk = n => n.kind === 'house' ? houseTalk(n) : stewardTalk(n);
  return { build, step, hud, line, dots, map, mapText, news, wipe, talk, trouble, rammed, wrecked, hueOn, hueNear, hueLv, hueClear, show, outlaw, sanctuary, mudded, foul, houseOver, partN, partMul, PARTS_ALL, award, deed, units: () => W ? W.units.filter(u => u.on) : [], tithe: () => X.nearD && mine(X.nearD.cup.id) ? 1.1 : 1, _: { TRIALS, MEMBERS, HID, BLOCKS, judged, barricade, starN, landsWon, beat, jobs, rank, get W() { return W; }, get heat() { return heat; }, set heat(v) { heat = v; } } };
};
