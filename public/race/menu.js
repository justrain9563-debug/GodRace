// The signpost: a few short menus instead of one long one. Also the Outfitter's shop.
const MENU = { // [words on the plank, where it goes, the line underneath]. '>' opens another menu, '<' goes back one
  root: ['', [['Race', '>race', 'Cups, single races and time trials'], ['Hand of God', '>hand', 'Be the giant hand in the sky, or stand up to it'], ['Free Roam', 'roam', 'Every road in the realm, joined up. Make your cart the best in the land'], ['Play Online', 'net', 'Free roam or race with friends, each on their own screen'], ['The Outfitter', 'shop', 'Spend your coins on hats, paint, horns and worse'], ['More', '>more', 'How to play, and settings'], ['Coop Couch', 'arcade', 'Back to the rest of the games']]],
  race: ['Race', [['One Player', '>race1', 'You against the realm'], ['Two Players', '>race2', 'Side by side on one screen'], ['Back', '<', '']]],
  race1: ['One player', [['Grand Tourney', 'cup', 'Eleven cups, four roads each. Win one and somebody new joins you'], ['Single Race', 'race', 'One road, seven rivals'], ['Time Trial', 'trial', 'You, the clock and your own ghost'], ['Back', '<', '']]],
  race2: ['Two players', [['Grand Tourney', 'cup2', 'A whole cup, all four roads'], ['Single Race', 'race2', 'One road, six more riders in the way'], ['Back', '<', '']]],
  hand: ['Hand of God', [['Be the Hand', 'god', 'Throw things at a race from above'], ['Defy the Hand', 'duel', 'Race on while it throws things at you'], ['Hold the Road', 'siege', 'Tower defence. Build, then stop them'], ['Two Players', '>hand2', 'One rides, one is the sky'], ['Back', '<', '']]],
  hand2: ['Hand of God, two players', [['Rider against Hand', 'handduo', 'One rides. The other throws'], ['Hold the Road', 'siegeduo', 'One builds. The other tries to get through'], ['Back', '<', '']]],
  more: ['More', [['The Almanack', 'how', 'Controls, power-ups and ways to win'], ['Settings', 'opts', 'Sound, shadows and steering help'], ['Back', '<', '']]],
};
// Launched from Couch Coop with ?players=N: the player count is already known, so Race and Hand of God open the right sub-menu.
const HUBN = +new URLSearchParams(location.search).get('players') || 0;
if (HUBN >= 2) { MENU.root[1][0][1] = '>race2'; MENU.root[1][1][1] = '>hand2'; MENU.root[1][0][2] = `${HUBN > 2 ? 'Two riders split the screen (this game holds 2)' : 'Side by side on one screen'}`; }
else if (HUBN === 1) MENU.root[1][0][1] = '>race1';
const Menu = {
  at: 'root', path: [], last: {},
  draw(fresh) {
    const [t, L] = MENU[this.at], n = $('nav'); n.innerHTML = (t ? h`<h2>${t}</h2>` : '') + L.map(([w, g], i) => h`<button data-go="${g}" class="${g === '<' ? 'bk' : 'c' + i % 4} ${this.shut(g) ? 'shut' : ''}">${w}</button>`).join(''); $('main').classList.toggle('sub', !!t);
    const B = [...n.querySelectorAll('button')]; B.forEach((b, i) => { b.style.setProperty('--wx', -i * 137 + 'px'); b.onclick = () => { this.last[this.at] = i; this.go(L[i][1]); }; b.onfocus = b.onpointerenter = () => { $('hint').textContent = this.say(L[i]); }; }); n.onpointerleave = () => { const i = B.indexOf(document.activeElement); $('hint').textContent = i >= 0 ? this.say(L[i]) : ''; };
    const f = B[fresh ? 0 : Math.min(this.last[this.at] || 0, B.length - 1)]; $('hint').textContent = this.say(L[B.indexOf(f)]); return f;
  },
  shut: g => (g === 'cup' || g === 'cup2') && !tourneyOpen(), // until the Crier has asked if you are the next Godracer
  say(p) { const n = FAME_NEED - fameSet().size; return this.shut(p[1]) ? `Not open yet. Win ${n === 1 ? 'one more road' : n + ' more roads'}, in Free Roam or a Single Race, and make the front page` : p[2]; },
  up() { if (!this.path.length) return false; this.at = this.path.pop(); this.draw().focus(); return true; },
  go(g) {
    if (g === '<') { Sound.fx('back'); return this.up(); } if (this.shut(g)) return Sound.fx('back'); Sound.fx('ok'); if (g[0] === '>') { this.path.push(this.at); this.at = g.slice(1); return this.draw(1).focus(); }
    if (g === 'arcade') { location.href = '/'; return; } if (g === 'how') return book('ride'); if (g === 'opts') return show('opts'); if (g === 'shop') return Shop.open(); Duo.on = false;
    const D = { cup2: ['race', 'cup'], race2: ['race', 'race'], handduo: ['hand', 'race'], siegeduo: ['siege', 'siege'] }[g]; if (D) return Duo.open(...D);
    mode = g; if (g === 'roam') save.kart = Roam.BASES.includes(save.kart) && (save.kart < OPENK || Roam.rideOpen('truck')) ? save.kart : Roam.BASES[Math.max(0, Object.keys(Roam.LINES).indexOf((save.roam && save.roam.line) || 'cart'))]; if (g === 'god' || g === 'siege') return atlas(); if (g === 'net') return Lobby.open(); rider(); show('rider', $('face' + save.racer));
  },
};

// ---------- the Outfitter
const Shop = {
  tab: 'hat', p2: false, r: null, try: null,
  key() { return this.p2 ? 'wear2' : 'wear'; },
  open() { this.draw(); show('shop', $('wtabs').querySelector('[aria-pressed=true]')); this.start(); },
  draw() {
    const si = SHELVES.findIndex(s => s.id === this.tab), L = WARES[this.tab], on = Purse.look(this.p2)[si]; $('coins').innerHTML = h`<img alt="" src="${ICON.coin}">${save.purse}`;
    $('wtabs').innerHTML = SHELVES.map(s => h`<button data-s="${s.id}" aria-pressed="${s.id === this.tab}">${s.name}</button>`).join(''); $('wtabs').querySelectorAll('button').forEach(b => b.onclick = () => { Sound.fx('ok'); this.tab = b.dataset.s; this.draw(); $('wtabs').querySelector(`[data-s="${this.tab}"]`).focus(); });
    $('wares').innerHTML = L.map(([n, c, col], i) => { const own = Purse.own(this.tab, i); return h`<button class="ware" data-n="${i}" aria-pressed="${i === on}"><img alt="" src="${this.icon(this.tab, i, col)}"><span><b>${n}</b>${i === on ? 'Wearing' : own ? 'Yours' : `<i class="${save.purse < c ? 'no' : ''}"><img alt="" src="${ICON.coin}">${c}</i>`}</span></button>`; }).join('');
    $('wares').querySelectorAll('.ware').forEach(b => { const i = +b.dataset.n; b.onfocus = b.onpointerenter = () => this.fit(si, i); b.onclick = () => this.pick(si, i); }); $('wares').onpointerleave = () => this.fit();
    $('wfor').innerHTML = [0, 1].map(i => h`<button data-p="${i}" aria-pressed="${+this.p2 === i}">Player ${i + 1}</button>`).join(''); $('wfor').querySelectorAll('button').forEach(b => b.onclick = () => { Sound.fx('ok'); this.p2 = b.dataset.p === '1'; this.draw(); this.fit(); $('wfor').querySelector(`[data-p="${+this.p2}"]`).focus(); }); this.fit();
  },
  pick(si, i) {
    const s = SHELVES[si].id, [n, c] = WARES[s][i]; if (!Purse.own(s, i)) { if (save.purse < c) { Sound.fx('back'); $('wsay').textContent = `${c - save.purse} more ${c - save.purse === 1 ? 'coin' : 'coins'} and the ${n} is yours.`; return; } save.purse -= c; (save.own[s] = save.own[s] || []).push(i); Sound.fx('crown', .7); $('wsay').textContent = `${n}. A fine choice.`; } else Sound.fx('ok');
    const w = Purse.look(this.p2); w[si] = i; save[this.key()] = w; keepSave(); if (s === 'horn' && i) Sound.fx('horn' + i, .7); const say = $('wsay').textContent; this.draw(); $('wsay').textContent = say; $('wares').querySelector(`[data-n="${i}"]`).focus();
  },
  fit(si, i) { const w = Purse.look(this.p2); if (si !== undefined) w[si] = i; const k = w.join() + (this.p2 ? save.racer2 + '/' + save.kart2 : save.racer + '/' + save.kart); if (k === this.k) return; this.k = k; this.look = w; this.dirty = true; },
  scene() { if (this.r) return; const r = this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); this.s = new THREE.Scene(); this.s.add(new THREE.HemisphereLight('#ffffff', '#a98f80', .85)); const d = new THREE.DirectionalLight('#fff4dc', .55); d.position.set(2, 4, 5); this.s.add(d); this.c = new THREE.PerspectiveCamera(30, 1, .1, 100); r.domElement.id = 'fitc'; },
  icon(s, i, col) {
    const key = 'w_' + s + i; if (ICON[key]) return ICON[key]; if (!i && s !== 'paint' && s !== 'wheel' && s !== 'flag') return ICON[key] = ICON['t_none'] || ICON.s_gift; this.scene(); const g = new THREE.Group(), c = this.c; let m;
    if (s === 'hat') { m = hatMesh(i); m.position.y = -1; m.scale.setScalar(1.1); } else if (s === 'wheel') { m = new THREE.Mesh(i ? fancyWheel(.62, i) : wheelGeo(.62), MAT.vc); m.rotation.y = -1.1; } else if (s === 'flag') { m = i ? flagMesh(i, '#b3283f') : new THREE.Mesh(merge(both([[0, .5], [1.15, .15], [0, -.2]], '#b3283f')), MAT.vc); m.rotation.y = Math.PI / 2; m.position.set(-.75, 0, 0); m.scale.setScalar(1.2); }
    else if (s === 'paint') m = new THREE.Mesh(merge([part(sph(.62, 20), col || '#a98f80'), part(sph(.14, 10), '#ffffff', -.2, .3, .46)]), MAT.vc); else if (s === 'horn') m = new THREE.Mesh(GEO.hornI || (GEO.hornI = merge([part(cone(.42, 1.3, 14), GOLD, 0, 0, 0, 0, 0, 2), part(tor(.4, .06), '#fff2c0', .56, -.27, 0, 0, 1.57, 0), part(sph(.14, 8), '#b3283f', -.55, .3, 0)])), MAT.vc); else m = new THREE.Mesh(merge(Array.from({ length: 9 }, (_, q) => part(q % 2 ? new THREE.OctahedronGeometry(.1 + q * .022) : sph(.09 + q * .02, 8), TRAILC[i][q % TRAILC[i].length], Math.sin(q * 1.7) * .35 + q * .06 - .25, q * .15 - .6, Math.cos(q * 2) * .2))), MAT.vc);
    g.add(m); this.s.add(g); if (this.kart) this.kart.g.visible = false; this.r.setSize(120, 120, false); c.aspect = 1; c.updateProjectionMatrix(); c.position.set(.6, .7, 3.6); c.lookAt(0, 0, 0); this.r.render(this.s, c); ICON[key] = this.r.domElement.toDataURL(); this.s.remove(g); if (this.kart) this.kart.g.visible = true; return ICON[key];
  },
  start() {
    this.scene(); $('fit').prepend(this.r.domElement); let last = performance.now(), a = -.7; const K = { v: 12, steer: 0, dir: 0, ground: true };
    const turn = t => { if (scr !== 'shop') { if (this.kart) this.s.remove(this.kart.g); this.kart = null; this.k = ''; return; } requestAnimationFrame(turn); const dt = Math.min(.05, (t - last) / 1000); last = t; if (this.dirty) { this.dirty = false; if (this.kart) this.s.remove(this.kart.g); this.kart = makeKart(this.p2 ? save.racer2 : save.racer, this.p2 ? save.kart2 : save.kart, this.look); this.kart.play('Cheer'); this.s.add(this.kart.g); }
      const el = this.r.domElement, w = el.clientWidth, H = el.clientHeight; if (w && (el.width !== w || el.height !== H)) this.r.setSize(w, H, false); if (!this.kart || !w) return; a += dt * .7; this.kart.g.rotation.y = a; K.v = 12 + Math.sin(t / 900) * 8; this.kart.wheels.forEach(q => { q.m.rotation.x += dt * 6; }); this.kart.flag.rotation.y = Math.sin(t / 160) * .25; this.kart.pose(K, dt); const c = this.c; c.aspect = w / H; c.updateProjectionMatrix(); const z = Math.max(9.4, 8.2 / c.aspect); c.position.set(0, 3.6, z); c.lookAt(0, 1.75, 0); this.r.render(this.s, c); };
    this.k = ''; this.fit(); requestAnimationFrame(turn);
  },
};
const lockedRider = i => !!RACERS[i].secret && !save.secret[RACERS[i].secret];
