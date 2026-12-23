// Online play. One player hosts and the others send them everything through the relay in server.js.
// If the page came from somewhere without a relay (a plain static host, or a file), players connect straight to each other
// instead (WebRTC, introduced by the free PeerJS service). That only works when their routers allow it.
// The host runs the AI riders and the rules. Each player runs their own cart.
const Net = {
  // up: in a room. world: riding in free roam (party.js), where the rest of the game carries on as if alone. racing: in a race with the room.
  up: false, world: false, racing: false, get on() { return this.up && !this.world; }, host: false, id: null, code: '', peer: null, conns: new Map(), players: [], cfg: null, seq: 0,
  send(m, except) { if (!this.up) return; if (this.ws) { const u = m.t === 'k' || m.t === 'hand' || m.t === 'w' ? 'u' : 'r'; if (this.ws.readyState !== 1 || (u === 'u' && this.ws.bufferedAmount > 32768)) return; return this.ws.send(u + (this.host ? '*' + (except || '') + '|' : '') + JSON.stringify(m)); } if (this.host) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(m); } else if (this.link && this.link.open) this.link.send(m); },
  code5() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(5)); return [...b].map(x => A[x % A.length]).join(''); },
  peerId: c => 'godrace-realm-' + c.toLowerCase(),
  async relay() { // is there one where this page came from?
    if (this.has === undefined) { if (!/^http/.test(location.protocol)) return this.has = false; try { const r = await fetch('relay', { cache: 'no-store' }); this.has = r.ok && (await r.text()) === 'relay'; } catch { return false; } } return this.has;
  },
  dial(as) { const u = new URL('relay', location.href); u.protocol = u.protocol.replace('http', 'ws'); u.search = '?as=' + as + '&code=' + this.code; return new WebSocket(u); },
  async create(me, cb, code) {
    const R = await this.relay(); if (!R) return this.createDirect(me, cb); this.close(); this.host = true; this.code = code || this.code5(); const w = this.ws = this.dial('host'), mine = () => this.ws === w;
    w.onmessage = e => { if (!mine()) return; const d = String(e.data); if (d === '!ok') { this.up = true; this.id = 'host'; this.players = [{ ...me, id: 'host', host: true }]; return cb(null); } if (d[0] === '!') { this.close(); return cb(d === '!taken' ? 'That code is taken, try again.' : 'The inn is full tonight. Try again in a minute.'); }
      if (d[0] === '+') { const id = d.slice(1); this.conns.set(id, { open: true }); return w.send('r' + id + '|' + JSON.stringify({ t: 'you', id })); } if (d[0] === '-') return this.drop(d.slice(1)); const i = d.indexOf('|'); let m; try { m = JSON.parse(d.slice(i + 1)); } catch { return; } if (this.conns.has(d.slice(0, i))) this.fromClient(d.slice(0, i), m); };
    w.onclose = () => { if (!mine()) return; const was = this.up, far = this.afar(), c = this.code; this.close(); if (was && far) Roam.party.lost(c, true); else if (was) Lobby.lost('The connection to the server dropped, so the lobby is closed.'); else cb('Could not reach the game server. Try again in a minute.'); };
  },
  createDirect(me, cb) {
    this.close(); this.host = true; this.code = this.code5(); const p = this.peer = new Peer(this.peerId(this.code)); p.on('open', () => { this.up = true; this.id = 'host'; this.players = [{ ...me, id: 'host', host: true }]; cb(null); });
    p.on('error', e => { if (!this.up) { this.close(); cb(e.type === 'unavailable-id' ? 'That code is taken, try again.' : 'Could not reach the matchmaking service. Check your connection.'); } }); p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { p.reconnect(); } catch { } }, 1500); });
    p.on('connection', c => { c.on('open', () => { if (this.conns.size >= 8) { c.send({ t: 'no', why: 'That lobby is full.' }); return setTimeout(() => c.close(), 400); } const id = 'p' + (++this.seq); this.conns.set(id, c); c.pid = id; c.send({ t: 'you', id }); }); c.on('data', m => this.fromClient(c.pid, m)); c.on('close', () => this.drop(c.pid)); c.on('error', () => this.drop(c.pid)); });
  },
  async join(code, me, cb) {
    this.close(); code = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); if (code.length < 5) return cb('Codes are five letters or numbers.'); const R = await this.relay(); this.code = code; if (!R) return this.joinDirect(me, cb);
    const w = this.ws = this.dial('guest'), mine = () => this.ws === w;
    w.onmessage = e => { if (!mine()) return; const d = String(e.data); if (d === '!ok') return; if (d[0] === '!') { this.close(); return cb(d === '!none' ? 'No lobby has that code. Check it with your friend, and that their lobby is still open.' : d === '!full' ? 'That lobby is full.' : 'That code did not work.'); } let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return; if (m.t === 'you' && !this.up) { this.up = true; this.id = String(m.id); this.send({ t: 'hi', me }); return cb(null); } if (this.up) this.fromHost(m); };
    w.onclose = e => { if (!mine()) return; const was = this.up, far = this.afar(), c = this.code; this.close(); if (was && far) Roam.party.lost(c, false); else if (was) Lobby.lost(e.code === 4001 ? 'The host has left, so the lobby is closed.' : 'The connection dropped. You can join again with the same code.'); else cb('Could not reach the game server. Try again in a minute.'); };
  },
  joinDirect(me, cb) {
    const p = this.peer = new Peer(); let ok = false; const fail = m => { if (!ok && this.peer === p) { ok = true; this.close(); cb(m); } }; setTimeout(() => fail('Could not get through to that lobby. This copy of the game has no game server, so players on different networks often cannot connect.'), 15000);
    p.on('error', e => fail(e.type === 'peer-unavailable' ? 'No lobby has that code.' : 'Could not connect. A strict firewall can block this.')); p.on('open', () => { const c = this.link = p.connect(this.peerId(this.code), { reliable: true, serialization: 'json' }); c.on('data', m => { if (!m || typeof m !== 'object') return; if (m.t === 'no') return fail(String(m.why).slice(0, 80)); if (m.t === 'you') { if (ok) return; ok = true; this.up = true; this.id = String(m.id); c.send({ t: 'hi', me }); return cb(null); } this.fromHost(m); }); c.on('close', () => { if (this.up) { const far = this.afar(), c = this.code; this.close(); if (far) Roam.party.lost(c, false); else Lobby.lost('The host has left, so the lobby is closed.'); } }); });
  },
  afar() { return this.world || Roam.fromRace; },
  leave() { if (this.up && this.host) this.send({ t: 'bye' }); this.close(); }, // on purpose, so nobody waits for this room to come back
  close() { const p = this.peer, w = this.ws; this.ws = null; if (w) try { w.close(); } catch { } this.up = this.world = this.racing = false; this.host = false; this.conns = new Map(); this.link = null; this.players = []; this.peer = null; this.id = null; if (p) try { p.destroy(); } catch { } },
  clean: p => ({ name: String(p.name || 'Rider').replace(/[^\p{L}\p{N} '\-.]/gu, '').trim().slice(0, 14) || 'Rider', racer: clamp(p.racer | 0, 0, RACERS.length - 1), kart: clamp(p.kart | 0, 0, KARTS.length - 1), role: p.role === 'hand' ? 'hand' : 'ride', look: cleanLook(p.look), at: p.at === 'realm' ? 'realm' : 'inn', d: Net.cleanDress(p.d) }),
  cleanDress(d) { if (!d || typeof d !== 'object') return null; const lv = {}; if (d.lv && typeof d.lv === 'object') for (const k of Object.keys(d.lv).slice(0, 40)) if (/^[a-z]{2,8}$/.test(k)) lv[k] = clamp(d.lv[k] | 0, 0, 15); return { r: clamp(d.r | 0, 0, RACERS.length - 1), k: clamp(d.k | 0, 0, KARTS.length - 1), l: cleanLook(d.l), p: clamp(d.p | 0, 0, 20), lv }; }, // the cart they ride in free roam, part by part
  drop(id) { if (!this.conns.delete(id)) return; const p = this.players.find(q => q.id === id); this.players = this.players.filter(q => q.id !== id); if (p) { this.say(p.name + ' has left'); this.left(id); this.send({ t: 'left', id }); } this.sync(); },
  left(id) { const R = race; if (!this.racing || !R || R.mode === 'attract') return; R.karts.forEach(k => { if (k.owner === id) { if (R.host) { k.own = true; k.gone = undefined; k.human = false; k.net = null; } } }); if (R.hand && R.handOwner === id) R.hand.ai = R.host; },
  say(s) { this.send({ t: 'chat', s }); Lobby.chat(s); },
  sync() { if (!this.host) return; let hand = false; for (const p of this.players) { if (p.role === 'hand') { if (hand) p.role = 'ride'; hand = true; } } this.send({ t: 'lobby', players: this.players, cfg: this.cfg }); Lobby.draw(); },
  fromClient(id, m) { // host side
    if (!m || typeof m !== 'object') return; const p = this.players.find(q => q.id === id), R = race;
    if (m.t === 'hi') { if (p || !m.me) return; this.players.push({ ...this.clean(m.me), id }); this.say(this.clean(m.me).name + ' has joined'); return this.sync(); } if (!p) return;
    switch (m.t) { // free roam
      case 'w': case 'shout': case 'honk1': m = { t: m.t, id, s: m.s, n: m.n | 0 }; Roam.party.msg(id, m); return this.send(m, id);
      case 'call': return Roam.party.called(id, m.ti | 0); case 'ans': return Roam.party.answered(id, !!m.y, m.n | 0);
      case 'gone': if (this.racing) { this.left(id); this.send({ t: 'left', id }, id); if (this.who) this.who.delete(id); this.checkReady(); } return;
    }
    switch (m.t) {
      case 'me': Object.assign(p, this.clean({ ...p, ...m.me })); if (p.role === 'hand' && this.players.some(q => q !== p && q.role === 'hand')) p.role = 'ride'; return this.sync();
      case 'chat': { const s = p.name + ': ' + String(m.s).slice(0, 120); this.send({ t: 'chat', s }); return Lobby.chat(s); }
    }
    if (!this.racing) return; // this player's own race is none of the room's business
    switch (m.t) {
      case 'ready': this.ready && this.ready.add(id); return this.checkReady();
      case 'k': unpackKarts(m.s, id); return this.send(m, id);
      case 'hand': if (!R || R.handOwner !== id) return; this.handIn(m); return this.send(m, id);
      case 'zone': if (m.z && m.z.by === 'M' && (!R || R.handOwner !== id)) return; onEvent(m); return this.send(m, id);
      case 'monster': case 'hanim': case 'tier': case 'stun': case 'tw': case 'tu': case 'ts': case 'sgo': if (!R || R.handOwner !== id) return; onEvent(m); return this.send(m, id);
      case 'use': case 'zx': case 'hit': case 'bounce': case 'fin': case 'out': case 'relic': case 'fire': case 'honk': case 'smash': if (R) { if (/use|fin|out|relic|fire|honk|smash/.test(m.t)) { const k = R.karts.find(q => q.id === m.id); if (!k || k.owner !== id) return; } delete m.next; onEvent(m); this.send(m, id); } return;
    }
  },
  fromHost(m) { // client side
    switch (m.t) {
      case 'lobby': this.players = (Array.isArray(m.players) ? m.players : []).slice(0, 9).map(p => ({ ...this.clean(p), id: String(p.id), host: !!p.host })); this.cfg = m.cfg; return Lobby.draw();
      case 'chat': return Lobby.chat(String(m.s).slice(0, 150)); case 'start': return Lobby.begin(m.o);
      case 'w': case 'shout': case 'honk1': case 'day': return Roam.party.msg(String(m.id), m); case 'ask': return Roam.party.heardAsk(m); case 'note': if (!m.to || m.to === this.id) Roam.party.heed(String(m.s).slice(0, 160)); return;
      case 'off': return Roam.party.off('The race was called off.'); case 'bye': if (this.afar()) return Roam.party.bye(); this.close(); return Lobby.lost('The host has left, so the lobby is closed.');
    }
    if (!this.racing) return;
    switch (m.t) {
      case 'go': if (race) { race.state = 'intro'; race.st = 0; race.ht = 0; hud.wait(false); } return;
      case 'k': return unpackKarts(m.s); case 'hand': return this.handIn(m); case 'left': return this.left(m.id); case 'table': return Lobby.table(m); case 'lobbyview': return Lobby.back();
      case 'use': case 'zone': case 'zx': case 'hit': case 'bounce': case 'fin': case 'out': case 'crown': case 'end': case 'monster': case 'hanim': case 'tier': case 'relic': case 'armed': case 'fire': case 'stun': case 'tw': case 'tu': case 'ts': case 'sgo': case 'sg': case 'honk': case 'smash': case 'bomb': return onEvent(m);
    }
  },
  handIn(m) { const h = race && race.hand; if (!h || h.local || ![m.x, m.y, m.z].every(Number.isFinite)) return; h.remote = { x: m.x, y: m.y, z: m.z, p: m.p }; h.score = m.s | 0; h.hits = m.n | 0; h.best = m.b | 0; h.casts = m.c | 0; h.tier = clamp(m.r | 0, 1, 6); if ((m.o || null) !== h.heldKey && (!m.o || SPELLS[m.o])) h.hold(m.o || null); },
  checkReady() { if (this.ready && race && race.state === 'wait' && [...this.conns.keys()].every(id => this.ready.has(id) || this.who && !this.who.has(id))) { this.ready = null; this.send({ t: 'go' }); race.state = 'intro'; race.st = 0; race.ht = 0; hud.wait(false); } },
  tick(dt) { if (!this.on || !race || race.mode === 'attract' || race.state === 'wait') return; this.acc = (this.acc || 0) + dt; if (this.acc < .05) return; this.acc = 0; const s = packKarts(); if (s.length) this.send({ t: 'k', s }); const h = race.hand; if (h && (h.local || h.ai)) this.send({ t: 'hand', x: r2(h.x), y: r2(h.y), z: r2(h.z), p: h.pose, o: h.heldKey || null, s: h.score, n: h.hits, b: h.best, c: h.casts, r: h.tier }); },
};
