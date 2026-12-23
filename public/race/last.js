// Last: the end of free roam. Take a golden part and the Hand of God comes for it.
//   The fight  World's End, alone against the Hand. Three relics load the ballista; five bolts bring it down. It has five hearts to take from you, and gets angrier with every bolt.
//   Rebirth    beating it, in this life, is the only way to be reborn.
// The first half is the fight, called from game.js, events.js and hand.js. The second half, Last(X), is what happens in free roam.
const FINAL_HP = 5, FINAL_ZP = 1.25; // bolts it takes, and the fastest its throws may land however quick the cart is
const FINAL_SAY = ['', 'That stung. NOBODY stings me.', 'I made that road you are riding on!', 'Enough. I will throw the mountain.', 'You are only a rider. ONLY A RIDER!'];
function finalStart(R) { const most = 5 + Math.min(3, (save.roam && save.roam.tries) | 0); /* an extra heart for every time it has beaten you, up to three */ R.final = { hp: FINAL_HP, most, hearts: most, ph: 0, vol: 9, over: 0, won: false, tp: null, dodge: 0 }; R.hand.tier = 3; R.hand.coins = 40; R.hand.aiT = 5; finalPhase(R); }
function finalPhase(R) { const f = R.final, p = f.ph; f.tp = { gap: [3 - p * .35, 2 - p * .25], err: .9 - p * .12, you: 1, pay: 6 }; f.dodge = p * .07; R.hand.tier = Math.min(6, 3 + p); }
function finalHurt(k) { const R = race, f = R.final; if (f.over || R.state !== 'race') return; f.hearts--; hud.replay('fl'); Sound.fx('slam', .8); if (f.hearts <= 0) { f.over = .01; hud.big('It has you'); } else hud.toast(f.hearts === 1 ? 'One heart left!' : `${f.hearts} hearts left`, k); }
function finalBolt(ok) { // after every shot from the ballista
  const R = race, f = R.final, h = R.hand; R.relBack = R.t + (ok ? 5 : 3); if (!ok || f.over) return; f.hp--; f.ph++; h.stun = 3.2; shake = Math.max(shake, 1); Sound.fx('boom', .8); if (f.hp <= 0) { f.over = .01; f.won = true; h.stun = 99; hud.big('The Hand falls!'); R.zones.forEach(z => { if (z.by === 'M') z.dead = true; }); return; }
  finalPhase(R); f.vol = 5; hud.big(`${f.hp} more!`); hud.feed(`The Hand of God: “${FINAL_SAY[f.ph]}”`); if (f.hearts < f.most) { f.hearts++; hud.toast('The crowd roars! A heart back', R.human); }
}
function finalStep(dt) { // every step of the fight. Ends it when it is over
  const R = race, f = R.final, k = R.human, h = R.hand; if (f.shot) { const ok = f.shot === 1; f.shot = 0; finalBolt(ok); } if (f.over) { f.over += dt; if (f.won && Math.random() < .5) dust.burst(h.x + (Math.random() - .5) * 14, h.y, h.z + (Math.random() - .5) * 14, ['#ffe27a', '#fff', '#ffb03a'], 14, 16, 1.4); if (f.over > 1.6) emit({ t: 'end', res: results() }); return; }
  h.coins = Math.max(h.coins, 45); if (h.stun > 0) return; if ((f.vol -= dt) <= 0) { // a volley across the road, always with one gap
    f.vol = 12 - f.ph * 1.1; const n = 2 + Math.min(2, f.ph), gapAt = Math.random() * (n + 1) | 0; hud.toast('Volley! Find the gap', k); for (let j = 0; j <= n; j++) if (j !== gapAt) { const i = Math.round(k.idx + k.v * (k.pace || 1) * (1.6 / Math.min(k.pace || 1, FINAL_ZP)) / STEP + R.P.N) % R.P.N, v = R.W.at(i, (j / n * 2 - 1) * R.P.hw * .82); castZone({ x: v.x, z: v.z, i, by: 'M', lv: 1, k: 'rock' }); }
  }
}
const finalHud = f => `<p><span>You ${'♥'.repeat(Math.max(0, f.hearts))}</span><span>The Hand of God ${'◆'.repeat(f.hp)}${'◇'.repeat(FINAL_HP - f.hp)}</span></p><i><b style="width:${100 - f.hp / FINAL_HP * 100}%"></b></i>`;
function finalEnded(R) { // instead of the usual results
  Sound.engine(null); if (R.final.won) { Roam.back(); return Roam.handWon(); } Sound.fx('lose'); const s = save.roam; s.tries = (s.tries | 0) + 1; keepSave(); $('rt').textContent = any(['The Hand closes', 'Not today', 'Plucked from the road']); const b = FINAL_HP - R.final.hp; $('rb').innerHTML = h`<p class="sum">${b ? `You hit it ${b === 1 ? 'once' : b + ' times'}. It takes ${FINAL_HP}, and it felt that.` : 'You never hit it. Gather three relics, then press {fire} to loose the ballista.'}</p><p class="sum">A volley always leaves one gap. Watch the shadows on the road, not the Hand.${s.tries <= 3 ? ' Gran Maud has sewn you one more heart for next time.' : ''}</p>`.replace('{fire}', btn('fire')); buttons([['Fight again', () => { Roam.fight(); }]]);
}

const Last = X => {
  const { S, SG, FR, choose, banner, tip, big, dist, marker } = X, V3 = THREE.Vector3, T = () => SG._.TEMPLES.city; let H = null, wait = 0, askT = 0;
  function mesh() { if (H) return H; H = buildHand(); H.g.scale.setScalar(2.4); H.g.visible = false; X.G.add(H.g); H.cur = POSES.open.slice(); return H; }
  function pose(p, dt) { POSES[p].forEach((v, i) => { H.cur[i] = lerp(H.cur[i], v, 1 - Math.exp(-6 * dt)); const c = H.cur[i] + Math.sin(clock * 2 + i) * .04, j = H.F[i]; if (i < 4) { j[0].rotation.x = c * .8; j[1].rotation.x = c; j[2].rotation.x = c * .8; } else { j[0].rotation.x = c * .5; j[1].rotation.set(0, -c, 0); } }); }
  const place = (x, y, z, r = 0) => { H.g.position.set(x, y + Math.sin(clock * 1.3) * 1.5, z); H.g.rotation.y = r; }, front = () => { const t = T(), s = t.s || 1, k = X.car, d = 34 * s; Object.assign(k, { x: t.x + Math.sin(t.ry) * d, z: t.z + Math.cos(t.ry) * d, h: t.ry, th: t.ry, v: 0, vy: 0, ground: true }); k.y = X.groundAt(k, k.x, k.z, t.y + 12) + .1; X.face(k); return { x: k.x + Math.sin(t.ry) * 26, y: k.y, z: k.z + Math.cos(t.ry) * 26, ry: t.ry }; };
  const from = (o, a, d, u, l = 0) => [o.x + Math.sin(a) * d + Math.cos(a) * l, o.y + u, o.z + Math.cos(a) * d - Math.sin(a) * l];
  function called() { // it comes for the gold
    mesh(); const k = X.car, P = front(), a = P.ry, t = T(); let pre = 0; const sky = (y0, y1, p) => (dt, u) => { H.g.visible = true; place(P.x, P.y + lerp(y0, y1, smooth(0, 1, u)), P.z, a + Math.PI * .86); pose(p, dt); if (Math.random() < .4) dust.add(P.x + (Math.random() - .5) * 60, P.y + 40, P.z + (Math.random() - .5) * 60, '#ffe27a', .5, 1.6, 0, -14, 0, 0); };
    SG.tale([
      SG.sc('Kingsgate', 'The bells stop. All of them, at once.', u => { const c = from(k, a + 2.6, lerp(15, 11, u), lerp(7, 4, u)); return [...c, k.x, k.y + 2, k.z]; }, { on: () => { Sound.fx('gust'); shake = .3; } }),
      SG.sc('The Hand of God', 'I HAVE BEEN LOOKING FOR THAT.', u => [...from(k, a, -lerp(6, 8.5, u), 2.6, 3), P.x, P.y + lerp(66, 40, u), P.z], { on: () => { Sound.fx('roar'); shake = 1; }, upd: sky(120, 42, 'open') }),
      SG.sc('The Hand of God', 'Who do you think made the first cart? Who do you think BURIED it?', u => [...from(P, a + 1.95 - u * .15, 50, 22), P.x, P.y + 32, P.z], { on: () => Sound.fx('boom', .6), upd: sky(42, 34, 'point') }),
      SG.sc('Gran Maud', 'You leave that child alone! They won it fair, and you never even came down to watch!', u => { const c = from(k, a + .5, lerp(8, 6.4, u), 2.4, 2.6); return [...c, k.x, k.y + 1.8, k.z]; }, { on: () => Sound.fx('cheer', .6), upd: sky(34, 34, 'point') }),
      SG.sc('The Hand of God', 'THEN COME TO WORLD\'S END, LITTLE RIDER. AND BRING MY GOLD.', u => [...from(k, a, -lerp(9, 6, u), 2.2, 2), P.x, P.y + lerp(30, 9, u), P.z], { on: () => { Sound.fx('roar'); shake = .8; }, upd: (dt, u) => { sky(34, 5, 'fist')(dt, u); if (u > .8) shake = 1; } }),
    ], () => { H.g.visible = false; S().hand = 1; keepSave(); Roam.fight(); });
  }
  function won() { // the end, and the choice
    const f = S().fair; S().hand = 2; S().tries = 0; if (f) f.god = (f.god | 0) + 1; keepSave(); mesh(); const k = X.car, P = front(), a = P.ry, t = T(), glow = () => { for (let i = 0; i < 2; i++) fx.glow.add(P.x + (Math.random() - .5) * 30, P.y + 8 + Math.random() * 30, P.z + (Math.random() - .5) * 30, '#ffe27a', 2.4, 1, { vy: 6 }); };
    SG.tale([
      SG.sc('Kingsgate', 'It comes down slowly, like something very tired.', u => [...from(P, a + 1.95 - u * .15, 48, 24), P.x, P.y + lerp(34, 14, u), P.z], { on: () => { Sound.fx('gust'); big(''); }, upd: (dt, u) => { H.g.visible = true; place(P.x, P.y + lerp(60, 13, smooth(0, 1, u)), P.z, a + Math.PI * .86); pose('open', dt); } }),
      SG.sc('The Hand of God', 'Five bolts. Do you know how long it is since anybody hit me five times?', u => [...from(k, a, -lerp(11, 9, u), 3.4, 4), P.x, P.y + 14, P.z], { upd: dt => { place(P.x, P.y + 13, P.z, a + Math.PI * .86); pose('open', dt); } }),
      SG.sc('The Hand of God', 'I made the roads, and then I got bored, and threw things at them. You rode them. All of them. That is better.', u => [...from(P, a - 2 + u * .2, 44, 16), P.x, P.y + 14, P.z], { upd: dt => { place(P.x, P.y + 13, P.z, a + Math.PI * .86); pose('flat', dt); } }),
      SG.sc('Mother Sunniva', 'It is offering you its hand, child. Take it, and you wake up in the village with an old cart, faster for good, and your gold still on it.', SG.round(t, 74, 26, t.ry - .5, t.ry + .3, 14), { o: t, on: () => Sound.fx('rune'), upd: dt => { place(P.x, P.y + 13, P.z, a + Math.PI * .86); pose('flat', dt); glow(); } }),
      SG.sc('The Hand of God', 'AGAIN?', u => [...from(k, a, -lerp(8, 12, u), 3, 3), P.x, P.y + 12, P.z], { on: () => { Sound.fx('horn6'); fx.dome(P, '#ffe27a', 60, 2); }, upd: dt => { place(P.x, P.y + 13, P.z, a + Math.PI * .86); pose('flat', dt); glow(); } }),
    ], () => { banner('win', 'You beat the Hand of God', 'The road is yours, in this life and the next.', 0); setTimeout(() => { if (Roam.on) offer(); }, 3700); });
  }
  function offer() { if (X.dlg || X.CINE || X.EV) return; choose('The Hand of God', 'The hand is open. Take it, and begin again from the village, faster for good. Or ride on as you are. It will wait, and you can choose Rebirth from the pause menu whenever you like.', [['Take its hand', () => { gone(); Roam.rebirth(); }, 'Be reborn'], ['Ride on', () => { gone(); tip('Rebirth is in the pause menu when you want it.'); }]]); }
  const gone = () => { if (H && H.g.visible) { fx.burst({ x: H.g.position.x, y: H.g.position.y, z: H.g.position.z }, ['#ffe27a', '#fff'], 60, 26, 2); H.g.visible = false; } };
  function step(dt, quiet) {
    const s = S(), g = s.saga || {}; if (!g.done || g.pick || s.hand === 2) return; const k = X.car; if (!s.hand) { wait = quiet ? wait + dt : 0; if (wait > 6.5) { wait = 0; called(); } return; }
    askT -= dt; const t = T(); if (quiet && askT <= 0 && dist(k, t) < 15 * (t.s || 1) && Math.abs(k.y - t.y) < 9) { askT = 14; k.v = 0; choose('The Hand of God', '“BACK FOR MORE?” The clouds over the temple are the wrong shape. They have fingers.', [['Ride to World\'s End', () => Roam.fight(), `Five bolts from the ballista. Rider level ${1 + X.total()}`], ['Not yet', () => {}]]); }
  }
  return { step, called, won, offer, wipe: () => { wait = 0; if (H) H.g.visible = false; }, _: { mesh } };
};
