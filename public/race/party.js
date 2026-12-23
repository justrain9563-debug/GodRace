// Party: free roam with friends online. Everyone keeps their own screen, cart, coins and story; the room (net.js) only carries where each cart is.
//   Seen by friends     carts with every part they have fitted, name tags, dots on both maps, horns, what they are busy with.
//   Shared              the time of day, calling out, taking a freight caravan to a friend, and calling everyone to a proper race at any gate.
//   Not shared          traffic, errands, events and arenas. Each player has their own.
// The room stays open while people come and go. If the connection drops, it is opened or joined again with the same code.
const copyText = async (t, done) => { try { await navigator.clipboard.writeText(t); return done(); } catch { } // plain http on the home network has no clipboard
  const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } a.remove(); if (ok) done(); else prompt('Copy this link', t); };
const Invite = { // the link to send. "localhost" means nothing on another computer, so ask the server for this one's address
  base: null, home: /^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname),
  async find() { if (this.base) return; let o = location.origin; if (/^(localhost|127\.|\[::1\])/.test(location.hostname)) try { const w = await (await fetch('/api/where', { cache: 'no-store' })).json(); if (w.lan) o = `http://${w.lan}${location.port ? ':' + location.port : ''}`; } catch { } this.base = o; },
  link: () => /^http/.test(location.protocol) ? (Invite.base || location.origin) + location.pathname + '?join=' + Net.code : '',
  note: () => Invite.home ? 'This link works for anyone on your Wi-Fi. For friends in other homes, open the game from its web address and send the link from there.' : 'Send it to anyone. It opens the game and brings them straight in.',
};

const Party = X => {
  const { S, tip, big, say, close, dist, lam, D } = X, F = new Map(), COL = ['#ffb84a', '#62b8ff', '#8fe07a', '#ff8ab8', '#c79bff', '#5fe0d0', '#ff9068', '#f2ee7a', '#d8d8e8'], ST = ['', 'at the wheelwright', 'in a tale', 'in a race', 'resting', 'on a freight caravan'], BOAT = ['', 'water', 'swamp', 'lava', 'cloud'], now = () => performance.now() / 1000;
  let acc = 0, slow = 0, sig = '', ask = null, wait = null, asked = 0, again = 0, dayAt = 0, box = null, feedT = 0;
  const live = () => Net.up && Net.world, friends = () => Net.players.filter(p => p.id !== Net.id && p.at === 'realm'), nameOf = id => (Net.players.find(p => p.id === id) || { name: 'A friend' }).name, colOf = id => COL[Math.max(0, Net.players.findIndex(p => p.id === id)) % COL.length];

  // ---------- what others need to draw this cart
  const dressed = () => { const lv = {}; for (const u of X.UPS) { const n = X.lv(u[0]); if (n) lv[u[0]] = n; } return { r: save.racer, k: X.kartNow(), l: X.lookNow(), p: X.DD.partN(), lv }; };
  const status = () => !Roam.on ? 3 : X.FT.riding && !paused ? 5 : X.gar ? 1 : X.CINE || X.dlg || X.away ? 2 : paused ? 4 : 0;
  function state() { const k = X.car, r = v => Math.round(v * 100) / 100; return [r(k.x), r(k.y), r(k.z), r(k.h), r(k.th), r(X.FT.on ? X.FT.v : k.v), r(k.steer || 0), k.drift | 0, k.tier | 0, (k.ground ? 1 : 0) | (k.gliding ? 2 : 0) | (k.boost > 0 ? 4 : 0) | (k.star > 0 ? 8 : 0) | (k.giant > 0 ? 16 : 0) | (k.ghost > 0 ? 32 : 0) | (k.fly > 0 ? 64 : 0) | Math.max(0, BOAT.indexOf(k.boat || '')) << 8, status()]; }
  function tick(dt) { // from the main loop, also while this player is off in a race or has the game paused
    if (!Net.up || !X.car || !(Net.world || Roam.fromRace)) return; acc += dt; slow += dt; if (acc >= (status() % 5 ? .5 : .1)) { acc = 0; Net.send(Net.host ? { t: 'w', id: 'host', s: state() } : { t: 'w', s: state() }); }
    if (slow > 1) { slow = 0; if (Net.world) { const q = JSON.stringify(dressed()); if (q !== sig) { sig = q; Lobby.tell(); } } if (Net.host && Roam.on && now() - dayAt > 6) { dayAt = now(); Net.send({ t: 'day', v: X.hour() }); } }
  }
  function moved(id, s) { if (!Array.isArray(s) || s.length !== 11 || !s.every(Number.isFinite)) return; const f = F.get(id) || F.set(id, { id }).get(id); f.s = s; f.at = now(); }

  // ---------- drawing them
  function tag(name, col) { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const g = c.getContext('2d'); g.font = '700 52px Almendra,Georgia,serif'; const w = Math.min(490, g.measureText(name).width + 54); g.fillStyle = '#1a100bcc'; g.beginPath(); g.rect(256 - w / 2, 12, w, 72); g.fill(); g.strokeStyle = col; g.lineWidth = 5; g.stroke(); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 50, 470); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, depthTest: false, fog: false })); s.renderOrder = 9; return s; }
  function strip(f) { if (f.rig) { X.G.remove(f.rig); f.rig = null; } if (f.tag) { X.G.remove(f.tag); f.tag.material.map.dispose(); f.tag.material.dispose(); f.tag = null; } if (f.k) { const g = f.k.m.g; X.G.remove(g); g.traverse(o => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); f.k.junk.forEach(q => q.dispose()); f.k = null; } }
  function clear() { for (const f of F.values()) strip(f); F.clear(); ask = wait = null; sig = ''; }
  function frame(dt) {
    if (!live()) { if (F.size) clear(); hud(); return; } let built = 0; const on = friends();
    for (const [id, f] of F) if (!on.some(p => p.id === id)) { strip(f); F.delete(id); }
    for (const p of on) { const f = F.get(p.id); if (!f || !f.s || !p.d) continue; const q = JSON.stringify(p.d) + p.name + colOf(p.id); f.name = p.name; f.col = colOf(p.id);
      if (f.sig !== q || !f.k) { if (built++) continue; f.sig = q; strip(f); f.k = X.buildCar(true, p.d); Object.assign(f.k, { net: true, me: false, st: {}, dfx: null, x: f.s[0], y: f.s[1], z: f.s[2], h: f.s[3] }); f.tag = tag(p.name, f.col); X.G.add(f.tag); }
      const k = f.k, s = f.s, C = X.car, age = Math.min(.5, now() - f.at), haul = s[10] === 5, rest = s[10] !== 0 && !haul, WB = X.WB, gx = s[0] + (rest ? 0 : Math.sin(s[4]) * s[5] * age), gz = s[2] + (rest ? 0 : Math.cos(s[4]) * s[5] * age), x = C.x + X.near(gx, C.x, WB.W), z = C.z + X.near(gz, C.z, WB.H), e = Math.hypot(x - k.x, z - k.z) > 45 ? 1 : 1 - Math.exp(-12 * dt), y0 = k.y; // the realm wraps round, so draw the copy nearest to this player
      k.x += (x - k.x) * e; k.y += (s[1] - k.y) * e; k.z += (z - k.z) * e; k.h += angd(k.h, s[3]) * e; k.th = s[4]; k.v = rest || haul ? 0 : s[5]; k.gvy = dt > 0 ? clamp((k.y - y0) / dt, -40, 40) : 0; k.steer = clamp(s[6], -1, 1); k.drift = Math.sign(s[7]); k.tier = clamp(s[8] | 0, 0, 6); const b = s[9] | 0; k.ground = !!(b & 1); k.gliding = !!(b & 2); k.boost = b & 4 ? .5 : 0; k.star = b & 8 ? 1 : 0; k.giant = b & 16 ? 1 : 0; k.ghost = b & 32 ? 1 : 0; k.fly = b & 64 ? 1 : 0; k.boat = BOAT[b >> 8 & 7] || null;
      f.d = Math.hypot(k.x - C.x, k.z - C.z); f.away = now() - f.at > 5; const show = s[10] !== 3 && f.d < 520; if (show) X.cartVis(k, dt); k.m.g.visible = show && k.m.g.visible; if (haul && !f.rig) { f.rig = X.FT.rigMesh(); f.rig.rotation.order = 'YXZ'; X.G.add(f.rig); } if (f.rig) { f.rig.visible = haul && show; f.rig.position.set(k.x - Math.sin(k.h) * 2.6, k.y - X.FT.DECK, k.z - Math.cos(k.h) * 2.6); f.rig.rotation.y = k.h; } f.tag.visible = show && f.d > 5; const w = Math.max(1, f.d / 34); f.tag.position.set(k.x, k.y + 4.6 * k.scale + w * .5, k.z); f.tag.scale.set(5.4 * w, 1.01 * w, 1); }
    hud();
  }
  function step(dt) { // carts nudge each other apart rather than sit inside one another
    if (!live()) return; const C = X.car; for (const f of F.values()) { const k = f.k; if (!k || f.s[10] || f.away || k.ghost || C.ghost > 0 || Math.abs(k.y - C.y) > 3) continue; const dx = C.x - k.x, dz = C.z - k.z, d = Math.hypot(dx, dz), need = 1.5 * (k.scale + C.scale); if (d < need && d > .01) { const p = (need - d) * Math.min(1, 9 * dt) * .6; C.x += dx / d * p; C.z += dz / d * p; } }
    if (wait && free()) { const m = wait; wait = null; if (now() - m.at < 11) offer(m); }
  }
  let hudT = 0; function hud() {
    if (!box) { const r = $('roam'); if (!r) return; box = document.createElement('div'); box.id = 'rfr'; box.innerHTML = '<div id="rfeed"></div><div id="rfl"></div>'; r.append(box); } if (now() < hudT) return; hudT = now() + .4; if (feedT && now() > feedT) { feedT = 0; $('rfeed').innerHTML = ''; }
    const t = !live() ? '' : friends().map(p => { const f = F.get(p.id); return `<div style="--c:${colOf(p.id)}"><b>${esc(p.name)}</b> ${!f || !f.k ? '' : f.away ? 'away' : f.s[10] ? ST[clamp(f.s[10] | 0, 0, 5)] : f.d > 60 ? Math.round(f.d / 10) * 10 + ' paces' : 'beside you'}</div>`; }).join('') + `<small>${friends().length ? `${btn('call')} to call out` : `Room ${esc(Net.code)}. Nobody else is riding yet`}</small>`; if (box.last !== t) $('rfl').innerHTML = box.last = t;
  }
  function feed(s) { hud(); const b = $('rfeed'); if (!b) return; const d = document.createElement('div'); d.textContent = s; b.append(d); while (b.children.length > 4) b.firstChild.remove(); feedT = now() + 9; }
  const dots = dot => { if (live()) for (const f of F.values()) if (f.k && f.s[10] !== 3) dot(f.k.x, f.k.z, f.col, f.hail > now() ? 12 : 9, true, f.name[0].toUpperCase()); };
  const map = (g, P, disc) => { if (live()) for (const f of F.values()) if (f.k && f.s[10] !== 3) { const [x, y] = P(f.s[0], f.s[2]); disc(x, y, 9, f.col, '#1a100b', 2.5); g.font = '700 15px Almendra,Georgia,serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#f3e6c2'; g.strokeText(f.name, x, y - 14); g.fillStyle = '#1a100b'; g.fillText(f.name, x, y - 14); } };

  // ---------- calling out
  const CALLS = ['Follow me!', 'Wait for me!', 'Race me!', 'Well ridden!', 'Help!'];
  const tell = m => { if (Net.host) Net.send(m); else Net.send(m); };
  function heard(id, m) { const f = F.get(id), n = nameOf(id); if (m.t === 'honk1') { if (f && f.d < 160) Sound.fx('horn' + clamp(m.n | 0, 1, 9)); return; } const s = CALLS[m.n | 0]; if (!s) return; if (f) { f.hail = now() + 15; if (f.k && f.d < 520) fx.ring(f.k, f.col, 12, .8); } feed(`${n}: ${s}`); if (Roam.on) Sound.fx('ok'); }
  function shout(i) { close(); tell({ t: 'shout', id: Net.id, n: i }); feed(`You: ${CALLS[i]}`); fx.ring(X.car, '#ffd24a', 12, .8); }
  const honk = n => { if (live()) tell({ t: 'honk1', id: Net.id, n }); };
  function menu() { if (!live()) return; const L = friends().filter(p => F.get(p.id) && F.get(p.id).k);
    say('Your friends', L.length ? 'Shout across the realm, or ask where somebody is.' : `Nobody else is riding yet. Your room code is ${Net.code}.`, [...(L.length ? [['Where is everybody?', () => say('Where is everybody?', L.map(p => { const f = F.get(p.id), s = X.FT.closest(f.k); return `${p.name} is near ${s ? s.name : 'the road'}.`; }).join(' ') + ' Any freight caravan, marked ▣ on the map, will take you to them.', [['Back', menu]])], ['Call out', () => say('Call out', 'Everyone in the room hears it.', [...CALLS.map((c, i) => [c, () => shout(i)]), ['Back', menu]])]] : []), ...(onPad() ? [] : [['Write something', write]]), ['Never mind', close]]); }
  const mates = () => live() ? [...F.values()].filter(f => f.k && f.s[10] !== 3).map(f => ({ name: f.name, x: f.k.x, z: f.k.z })) : [];
  function write() { close(); const i = document.createElement('input'); i.type = 'text'; i.id = 'rsay'; i.maxLength = 120; i.placeholder = 'Say something, then press Enter'; $('roam').append(i); dropKeys(); i.focus(); const end = () => { i.onblur = null; i.remove(); dropKeys(); }; i.onblur = end; i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); return end(); } if (e.key !== 'Enter') return; e.preventDefault(); const s = i.value.trim(); end(); if (!s) return; if (Net.host) Net.say(Net.players[0].name + ': ' + s); else Net.send({ t: 'chat', s }); }; }

  // ---------- a proper race, called at any gate. The host's game runs the rivals, so the host has to ride too
  const free = () => Roam.on && !X.dlg && !X.gar && !X.EV && !X.CINE && !X.mapOn && !X.away && !paused && !Gazette.on;
  const gate = d => live() && friends().length ? [['Call your friends to race here', () => { close(); if (Net.host) called('host', d.ti); else Net.send({ t: 'call', ti: d.ti }); }]] : [];
  const note = (s, id) => { if (id === undefined || id !== 'host') Net.send({ t: 'note', s, to: id }); if (id === undefined || id === 'host') heed(s); }, heed = s => { feed(s); if (Roam.on) tip(s); };
  function called(by, ti) { // host only
    if (!X.D.some(d => d.ti === ti)) return; if (ask || Net.racing) return note('A race is already being called. Try again in a moment.', by); const L = Net.players.filter(p => p.at === 'realm').map(p => p.id); if (L.length < 2) return note('Nobody else is riding in the realm.', by); const A = ask = { n: ++asked, ti, by, L, yes: new Set([by]), no: new Set() }, m = { t: 'ask', n: A.n, ti, by, name: nameOf(by) }; Net.send(m); heardAsk(m); setTimeout(() => { if (ask === A) settle(); }, 15000); answered('', 0);
  }
  function heardAsk(m) { const d = X.D.find(q => q.ti === m.ti); if (!d || !live()) return; if (m.by === Net.id) return tip('Your friends have been asked. The race starts when they answer.'); if (!Roam.on) return reply(m.n, false); const q = { n: m.n, d, name: String(m.name).slice(0, 14), at: now() }; if (free()) offer(q); else { wait = q; feed(`${q.name} calls a race at ${d.T.name}`); } }
  function offer(q) { Sound.fx('horn1'); say(`${q.name} calls a race`, `At ${q.d.T.name}, three laps, against you and whoever else turns up. You ride your own cart, and you come straight back here afterwards.`, [['Ride with them', () => { close(); reply(q.n, true); tip('Waiting for the others.'); }], ['Not now', () => { close(); reply(q.n, false); }]]); const mine = X.dlg; setTimeout(() => { if (mine && X.dlg === mine) { close(); tip('The race went ahead without you.'); } }, 15000 - (now() - q.at) * 1000); }
  const reply = (n, y) => { if (Net.host) answered('host', y, n); else Net.send({ t: 'ans', n, y: !!y }); };
  function answered(id, y, n) { const A = ask; if (!A || (n !== undefined && n !== A.n)) return; if (id) { A.no.delete(id); A.yes.delete(id); (y ? A.yes : A.no).add(id); } if (A.L.every(q => A.yes.has(q) || A.no.has(q) || !Net.players.some(p => p.id === q))) settle(); }
  function settle() { const A = ask; ask = null; if (!A) return; const P = Net.players.filter(p => A.yes.has(p.id) && p.at === 'realm' && p.d).slice(0, 8), d = X.D.find(q => q.ti === A.ti); if (!A.yes.has('host') || !Roam.on) return note(`${Net.players[0].name} opened the room and has to ride for a race to start. It is off for now.`); if (P.length < 2) return note('Nobody else could come. The race is off.');
    const rp = (1 + (X.topAt(X.REC[d.tier]) - 1) * .8) * (1 + .05 * Math.min(2, X.winsOf(d))), L = riderPool().filter(i => !P.some(p => p.d.r === i)).sort(() => Math.random() - .5).slice(0, 8 - P.length).map(i => ({ racer: i, kart: Math.random() * OPENK | 0, human: false, owner: 'host', rp: rp * (1 + (Math.random() - .5) * .05) }));
    const o = { track: d.ti, cls: 1, classic: true, cup: -1, leg: 0, siege: false, god: '', roam: 1, who: P.map(p => p.id), grid: [...L, ...P.map(p => ({ racer: p.d.r, kart: p.d.k, look: p.d.l, name: p.name, human: true, owner: p.id, rp }))].map((e, i) => ({ ...e, id: i })) }; Net.send({ t: 'start', o }); Lobby.begin(o); }
  function leaveFor(ti) { const d = X.D.find(q => q.ti === ti); if (!Roam.on || !d) return false; if (X.FT.on) X.FT.land(); close(); wait = null; if ($('rsay')) $('rsay').blur(); if (X.Q) X.endQuest(); S().at = [X.car.x, X.car.z, X.car.h]; keepSave(); X.hold(); Roam.fromRace = true; Roam.note = ''; mode = 'race'; X.expect(d); return true; }
  const mine = ti => X.racer(X.D.find(q => q.ti === ti));
  function wayBack() { if (!Net.racing) return; if (race && race.state !== 'end' && !race.ended) Net.send({ t: Net.host ? 'off' : 'gone' }); Net.racing = false; }
  function off(s) { if (!Net.racing || !Roam.fromRace || (race && (race.state === 'end' || race.ended))) return; Net.racing = false; Roam.back(); heed(s); }

  // ---------- coming and going
  function arrive() { if (!Net.up) return; if (X.car2) X.dropP2(); Net.world = true; Net.racing = false; sig = ''; Lobby.tell(); hud(); }
  function lost(code, host) { // the line dropped. Ride on, and try the same code again for a while
    clear(); if (Net.racing || (Roam.fromRace && race && race.o.who)) { Net.racing = false; Roam.back(); } const my = ++again; heed('The connection dropped. Trying to reach your friends again.'); let n = 0;
    const go = () => { if (my !== again || Net.up || !(Roam.on || Roam.fromRace)) return; const done = e => { if (my !== again) return; if (!e) { if (host) Lobby.cfg(); Net.world = true; sig = ''; Lobby.tell(); return heed('Together again.'); } if (++n < 15) setTimeout(go, 3000); else heed('Your friends could not be reached. You ride on alone, and everything you earned is safe.'); }; if (host) Net.create(Net.clean(Lobby.me()), done, code); else Net.join(code, Lobby.me(), done); }; setTimeout(go, 1500);
  }
  function bye() { again++; const n = Net.players[0] ? Net.players[0].name : 'The host'; const inRace = Net.racing && Roam.fromRace; Net.close(); clear(); if (inRace) Roam.back(); heed(`${n} has closed the room. You ride on alone, and everything you earned is safe.`); }
  function msg(id, m) { // from anyone in the room, already passed on by the host
    switch (m.t) { case 'w': return moved(id, m.s); case 'shout': case 'honk1': if (live()) heard(id, m); return; case 'day': if (live() && Roam.on && !X.CINE && !X.EV && Number.isFinite(m.v)) { const v = clamp(m.v, 0, .999), q = Math.abs(X.hour() - v); if (Math.min(q, 1 - q) > .008) X.hour(v); } return; }
  }

  // ---------- the friends page, from the pause menu: open the room or join one without leaving the realm
  const Page = { busy: '', err: '', code: '',
    open() { this.err = ''; this.draw(); show('party', $('yjoin') ? $('ymk') : $('ycp') || $('yback')); Invite.find().then(() => this.draw()); },
    draw() { const E = $('partyb'); if (!E) return; const f = document.activeElement && document.activeElement.id, typed = $('ycode') ? $('ycode').value : this.code, link = Invite.link();
      E.innerHTML = Net.up ? h`<h2>Riding together</h2><div class="code">${Net.code}</div>${link ? '<button class="plank go" id="ycp">Copy an invite link</button>' : ''}<p>${Invite.note()}</p><ul>${Net.players.map((p, i) => `<li style="--c:${COL[i % COL.length]}"><b>${esc(p.name)}</b> ${p.id === Net.id ? 'you' : p.at === 'realm' ? 'riding' : 'at the inn'}</li>`).join('')}</ul><button class="plank" id="yleave">Ride alone again</button><button class="plank" id="yback">Back</button>`
        : h`<h2>Play with friends</h2><p>Each of you plays on your own screen, with your own cart and coins.</p><button class="plank go" id="ymk" ${this.busy ? 'disabled' : ''}>${this.busy === 'mk' ? 'Opening the gates' : 'Open my realm to friends'}</button><p>Or type a friend’s code</p><input type="text" id="ycode" maxlength="5" data-enter="yjoin" placeholder="CODE" value="${esc(typed)}" aria-label="Room code" autocomplete="off"><button class="plank" id="yjoin" ${this.busy ? 'disabled' : ''}>${this.busy === 'jn' ? 'Riding over' : 'Join them'}</button>${this.err ? `<p class="err">${esc(this.err)}</p>` : ''}<button class="plank" id="yback">Back</button>`;
      const on = (id, g) => { if ($(id)) $(id).onclick = () => { Sound.fx('ok'); g(); }; }, done = host => e => { this.busy = ''; this.err = e || ''; if (!e) { if (host) Lobby.cfg(); arrive(); Sound.fx('got'); } this.draw(); if (scr === 'party') show('party', $('ycp') || $('ymk')); };
      on('ycp', () => copyText(link, () => { $('ycp').textContent = 'Copied. Now send it'; })); on('yback', () => show('pause', $('pgo'))); on('yleave', () => { again++; Net.leave(); clear(); this.draw(); show('party', $('ymk')); }); on('ymk', () => { again++; this.busy = 'mk'; this.draw(); Net.create(Net.clean(Lobby.me()), done(true)); }); on('yjoin', () => { again++; this.code = $('ycode').value; this.busy = 'jn'; this.draw(); Net.join(this.code, Lobby.me(), done(false)); }); if (f && $(f) && scr === 'party') $(f).focus(); },
  };
  return { tick, frame, step, dots, map, feed, menu, gate, honk, dressed, called, heardAsk, answered, heed, leaveFor, mates, mine, wayBack, off, arrive, lost, bye, msg, stop: () => { again++; clear(); }, page: Page, live, _: { F, shout, free, get ask() { return ask; } } };
};
