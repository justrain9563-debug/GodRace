// Gazette: The Raceway Crier, spinning in to fill the screen after every race and whenever something big happens in the realm.
//   Gazette.race(R, res)  after a race: who won, and what the paper makes of you
//   Gazette.watch(X, dt)  in free roam: looks for big news (a land won, a House beaten, a golden part) once you have a quiet moment
// Win six different roads, in free roam or a single race, and the paper asks if you are the next Godracer. That opens the Grand Tourney.
const FAME_NEED = 6, fameSet = () => new Set([...Object.keys((save.roam || {}).won || {}), ...(save.wonRoads || [])]), tourneyOpen = () => !!save.tourney || Object.keys(save.cups || {}).length > 0;
const Gazette = {
  on: false, t0: 0, i: 0, L: null, el: null, q: [], still: 0,
  you: () => save.name || RACERS[save.racer].name,
  photo(who) { // the rider in the story, caught from in front and cut into wood. Null if there is nothing to see
    try {
      const k = Roam.on ? Roam._().car : race && (race.karts.find(q => q.racer === who && !q.out) || race.human), cam = new THREE.PerspectiveCamera(46, 460 / 270, .3, 1500); if (!k || !k.m) return null; const g0 = k.m.g.position, a = k.h - (k.vis || 0) + .55, seen = k.m.g.visible; cam.position.set(g0.x + Math.sin(a) * 8.5, g0.y + 2.7, g0.z + Math.cos(a) * 8.5); cam.lookAt(g0.x, g0.y + 1.9, g0.z); cam.updateMatrixWorld(); k.m.g.visible = true;
      const c = document.createElement('canvas'), W = c.width = 460, H = c.height = 270, g = c.getContext('2d', { willReadFrequently: true }), v = renderer.domElement, sc = renderer.getScissorTest(); renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); renderer.render(scene, cam); k.m.g.visible = seen; renderer.setScissorTest(sc); const sw = Math.min(v.width, v.height * W / H), sh = sw * H / W; g.drawImage(v, (v.width - sw) / 2, (v.height - sh) / 2, sw, sh, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H), p = d.data, L = new Float32Array(W * H); let lo = 1, hi = 0; for (let i = 0; i < W * H; i++) { const l = L[i] = (p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11) / 255; lo = Math.min(lo, l); hi = Math.max(hi, l); } if (hi - lo < .12) return null;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = (L[i] - lo) / (hi - lo), u = ((x * .5 + y + Math.sin(x * .05) * 4) % 5 + 5) % 5 / 5, w = ((x * -.8 + y) % 5 + 5) % 5 / 5; let on = u < (1 - l) * .86 || l < .4 && w < .5 - l; if (x < W - 1 && y < H - 1 && Math.abs(L[i] - L[i + 1]) + Math.abs(L[i] - L[i + W]) > .13) on = true; p[i * 4] = on ? 46 : 240; p[i * 4 + 1] = on ? 29 : 227; p[i * 4 + 2] = on ? 18 : 192; } g.putImageData(d, 0, 0); return c.toDataURL('image/png');
    } catch (e) { console.warn('no picture for the paper', e); return null; }
  },
  show(o) { // o: { head, text, cap, who, pic, flash, btns: [[words, f]] }
    if (this.on) { this.q.push(o); return; } if (!this.el) { const e = this.el = document.createElement('div'); e.id = 'gaz'; document.body.append(e); }
    this.on = true; this.t0 = performance.now(); this.i = 0; this.L = o.btns || [['Read on', () => {}]]; save.issue = (save.issue | 0) + 1; keepSave(); const who = o.who === undefined ? save.racer : o.who, pic = o.pic === undefined ? this.photo(who) : o.pic, N = NOTICE.slice().sort(() => Math.random() - .5), need = FAME_NEED - fameSet().size, open = tourneyOpen();
    this.el.innerHTML = h`<div class="dim"></div><article class="${o.flash ? 'extra' : ''}"><div class="mast">The Raceway Crier</div><div class="date"><span>Number ${save.issue}</span><span>${o.flash ? 'Special edition' : 'Printed at the sign of the Axle'}</span><span>One turnip</span></div><h2>${esc(o.head)}</h2><div class="cols"><figure><img class="${pic ? '' : 'face'}" alt="" src="${pic || WOODCUT[who]}"><figcaption>${esc(o.cap || `${RACERS[who].name}, ${RACERS[who].title}`)}</figcaption></figure><div><p class="lead">${keyed(esc(o.text))}</p><h4>${N[0][0]}</h4><p>${keyed(N[0][1])}</p><h4>${open ? N[1][0] : 'Godracer watch'}</h4><p>${open ? keyed(N[1][1]) : `The Grand Tourney is looking for a name. ${need === 1 ? 'One more road' : `${need} more roads`} won, and it might be yours.`}</p></div></div><div class="row">${this.L.map((b, i) => `<button class="plank ${i ? '' : 'go'}" data-i="${i}">${esc(b[0])}</button>`).join('')}</div></article>`;
    this.el.style.display = 'block'; this.el.querySelectorAll('button').forEach(b => { b.onclick = e => { e.stopPropagation(); this.pick(+b.dataset.i); }; }); if (this.L.length === 1) this.el.onclick = () => this.pick(0); else this.el.onclick = null; this.mark(); Sound.fx('whoosh'); clearTimeout(this.snd); this.snd = setTimeout(() => { if (this.on) { Sound.fx('slam', .5); if (o.flash) Sound.fx('horn6', .8); } }, 1000);
  },
  ready() { return performance.now() - this.t0 > 1150; },
  mark() { this.el.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', this.L.length > 1 && i === this.i)); },
  pick(i) { if (!this.on || !this.ready()) return; const f = this.L[i][1]; this.on = false; this.el.style.display = 'none'; this.el.innerHTML = ''; for (const k in pressed) delete pressed[k]; clearPads(); Sound.fx('ok'); f(); if (!this.on && this.q.length) this.show(this.q.shift()); },
  move(d) { this.i = (this.i + d + this.L.length) % this.L.length; this.mark(); Sound.fx('move'); },
  px: 0, pad() { // from the main loop, before anything else sees the controllers
    if (!this.on) return; const P = padOf('any'), x = P.b[14] || P.x < -.6 ? -1 : P.b[15] || P.x > .6 ? 1 : 0; if (x && x !== this.px) this.move(x); this.px = x; if (P.p[0] || P.p[2] || P.p[9]) this.pick(this.i); else if (P.p[1]) this.pick(this.L.length - 1); clearPads();
  },

  // ---------- after a race
  race(R, res) {
    if (!R || Net.on || R.mode === 'attract' || R.mode === 'trial' || R.o.final || !res) return; const T = R.T.name, me = R.human && res.find(r => r.id === R.human.id), at = res.findIndex(r => me && r.id === me.id) + 1, win = res[0], two = res[1], y = this.you(); let o;
    const mine = R.split ? res.find(r => r.human) : me, first = mine && !mine.out && (R.split ? win && win.human : at === 1) && !R.sg && !R.duel; if (first && !fameSet().has(R.T.id)) { (save.wonRoads = save.wonRoads || []).push(R.T.id); keepSave(); } if (first && this.god(true)) return;
    if (R.sg) o = { head: R.sgres && R.sgres.win ? 'The gate stands!' : 'The gate falls!', text: R.sgres && R.sgres.win ? `The builders at ${T} held the road all day. Riders are asking who put a flame tower there, and whether it was legal.` : `Riders poured through ${T} by supper. The gatekeeper has handed in his keys, what is left of them.` };
    else if (R.hand && R.hand.local && !R.split) o = { head: hand1(R) > 110 ? 'Wrath from above!' : 'Large hand, small bother', text: `A very large hand spent the afternoon over ${T}. It threw ${R.hres ? R.hres.casts | 0 : 'some'} things and hit ${R.hres ? R.hres.hits | 0 : 'a few'} riders. The Bishop has asked it to stop. It did not.`, who: win ? win.racer : 0 };
    else if (R.split) { const H = res.filter(r => r.human), a = H[0], b = H[1]; o = { head: b ? `${a.name} beats ${b.name}!` : `${(a || win).name} rides alone`, text: b ? `It was settled at ${T}, on one couch, with some shouting. ${a.name} came home ${ord(a.place)}. ${b.name} says the sun was in their eyes. It was behind them.` : `Nobody else at ${T} would admit to being there.`, who: a ? a.racer : 0 }; }
    else if (!me) o = { head: `${win.name} takes ${T}`, text: 'Nobody else saw it. The Crier did.', who: win.racer };
    else if (me.out) o = { head: any([`${y} out of the race!`, 'Cart found, rider embarrassed']), text: any([`It ended early for ${y} at ${T}. ${win.name} won, and waved.`, `Witnesses at ${T} describe a bang, a pause and some language. ${win.name} rode on to win.`]) };
    else if (at === 1) o = { head: any([`${y} wins at ${T}!`, `${T} falls to ${y}!`, 'First, and it was not close', `Bells rung for ${y}`]), text: any([`${two ? two.name + ' was second, and has asked for a recount. There were eight carts. It did not take long.' : 'There was no second place worth printing.'}`, `The crowd at ${T} had never seen anything like it. Some had never seen a race. ${two ? `${two.name} finished second and went straight home.` : ''}`, `${two ? `${two.name} led for most of it, and will be telling people so for years.` : 'It was a fine day for it.'} The bakers are selling a bun in the winner's shape.`]) };
    else if (at <= 3) o = { head: any([`${win.name} wins. ${y} is not happy`, `So close for ${y}!`, `${y} ${ord(at)} at ${T}`]), text: any([`${ord(at)[0].toUpperCase() + ord(at).slice(1)} place, and a look on the last bend that ${win.name} will remember.`, `One more straight and it would be a different front page. ${win.name} has bought it a frame.`]) };
    else o = { head: any([`${win.name} rules ${T}`, `Who was that in ${ord(at)}?`, `${win.name} wins, others arrive`]), text: any([`${y} came ${ord(at)}. The Crier sent somebody to ask what happened, and they were told to mind the paint.`, `${y} came ${ord(at)}, and says the cart needs work. The cart had no comment.`]), who: win.racer, cap: `${win.name}, the winner` };
    this.show(o);
  },
  god(race1) { // the story that opens the Grand Tourney. True if it ran
    if (save.tourney || fameSet().size < FAME_NEED) return false; save.tourney = 1; keepSave(); const y = this.you();
    this.show({ flash: 1, head: 'The next Godracer?', text: `${fameSet().size} roads won, and nobody can stop ${y}. There has not been a Godracer in a hundred years: one rider to hold every cup in the realm. This paper says we may be looking at the next one. The King agrees, or at least he nodded. The Grand Tourney is open!`, who: save.racer, pic: race1 ? undefined : null, cap: `Could this be the one? ${y}, yesterday`, btns: [['Enter the Grand Tourney', () => { Duo.on = false; Roam.leave(); Roam.fromRace = false; cup = null; attract(); Menu.path = ['root', 'race']; Menu.at = 'race1'; mode = 'cup'; rider(); show('rider', $('face' + save.racer)); }], [Roam.on || Roam.fromRace ? 'Stay on the road' : 'Not yet', () => {}]] }); return true;
  },
  cup(c, pl, held) { // off the podium
    if (Net.on || Duo.on) return; const y = this.you(); if (pl === 1 && held >= CUPS.length && !save.godracer) { save.godracer = 1; keepSave(); return this.show({ flash: 1, who: save.racer, pic: null, head: 'All hail the Godracer!', text: `Every cup in the realm, and one name on all of them. ${y} is the first Godracer in a hundred years. The King has offered his crown. It is the smaller one, but he meant it.` }); }
    this.show(pl === 1 ? { flash: 1, who: save.racer, pic: null, head: `${y} lifts the ${c.name}!`, text: `Four roads, one winner. ${held} of ${CUPS.length} cups now have the same name on them. A Godracer holds every one.` } : { who: save.racer, pic: null, head: `The ${c.name} goes elsewhere`, text: `${pl <= 3 ? `${y} stood on the podium, but not on the high bit.` : `${y} was seen looking at the podium from a distance.`} There is always next week.` });
  },

  // ---------- what else is news. Each: [a name that is only ever printed once, the story]
  list(X) {
    const s = X.S(), y = this.you(), f = s.fair || {}, w = s.won || {}, L = [], add = (id, head, text, flash) => L.push([id, { head, text, flash }]), lands = [...new Set(X.D.map(d => d.cup))]; if (s.nine) add('nine', 'Number Nine is home!', `The freight wagon that vanished twenty years ago rolled into its stop last night, with ${y} right behind it. The hauliers have offered the truck to whoever kept up. The cheese on board has been declared a new kind of cheese.`, 1);
    for (const c of lands) if (X.D.filter(d => d.cup.id === c.id).every(d => w[d.id])) add('land:' + c.id, `${c.region.replace(/^The /, '')} belongs to ${y}!`, `Every road in ${c.region.replace(/^The /, 'the ')}, won. Local riders have formed a queue to say they were not really trying.`, 1);
    for (const l in s.houses || {}) if (s.houses[l].includes(3)) { const c = lands.find(q => q.id === l); add('house:' + l, 'Great House humbled!', `The head of the Great House of ${c ? c.region.replace(/^The /, 'the ') : l} has been beaten on their own road, in front of their own mother. ${y} was polite about it.`, 1); }
    const n = (s.cup || {}).wins | 0; if (n) add('cup:' + n, 'Champion at the palace!', `${y} has won the King's Tournament${n > 1 ? `, for the ${ord(n)} time` : ''}. Somebody had been sitting on the laurel. It was the King.`, 1);
    for (const g of s.gold || []) add('gold:' + g, 'Gold on the roads!', `A cart with a piece of the first cart ever made has been seen in Kingsgate. It is ${y}'s. The sun came up early to look.`, 1);
    if (s.hand === 2) add('hand', 'The Hand of God is beaten!', `It came down out of the sky, and ${y} sent it back up. Priests are meeting to discuss what happens now. Riders are meeting to discuss buying ${y} a drink.`, 1);
    if (f.hall >= 4) add('hall', 'Old cup, new home', `Thirty years after it was stolen, Old Tobias has his cup back. He has given ${y} the whole hall to say thank you. He cried. He says he did not.`);
    if (f.van >= 4) add('van', 'Not one wagon lost!', `Marta's caravan rolled in whole, past bandits, a storm and a troll. The troll has written to us to complain about ${y}.`);
    if (f.herd >= 10) add('herd', 'Cows home for supper', `A stampede was turned round by one cart. ${y} is wanted by nobody, for once, except the cows.`);
    if (f.found) add('found', 'Treasure dug up!', `${y} followed a torn drawing to the exact spot, and dug. Half the realm is now out with spades. Please fill in your holes.`);
    for (const g in f.ring || {}) { const [l, k] = g.split(':'), nm = { shire: 'the Turnip Ring', carnival: 'the Sawdust Ring', crown: "the King's Yard" }[l]; add('ring:' + l, `New name at ${nm}`, `${y} went into ${nm} against the locals and came out first. The locals want it known that they had a cold.`); }
    for (const p of (s.pets || {}).own || []) add('pet:' + p, 'Rider seen with small friend', `Something small has been spotted sitting on ${y}'s cart. It looks very pleased with itself. So does the rider.`);
    const g = s.saga || {}; if (g.c >= 6) add('half', 'Is it getting lighter?', `Six spokes of the old Sunwheel have been found, and the days are a little longer. ${y} was seen at every temple.`); if (g.done) add('dawn', 'The sun comes back!', `The Sunwheel turns again. Morning arrived in Kingsgate at the proper time, and several people were late for work. ${y} did it.`, 1);
    return L;
  },
  watch(X, dt, quiet) {
    const s = X.S(); if (!s.printed) { s.printed = this.list(X).map(q => q[0]); keepSave(); } this.still = quiet && !$('rwin').innerHTML ? this.still + dt : 0; if (this.on || this.still < 5) return; this.still = 2; if (this.god()) return; const L = this.list(X).filter(q => !s.printed.includes(q[0])); if (!L.length) return;
    const it = L.find(q => q[1].flash) || L[0]; s.printed.push(it[0]); keepSave(); X.car.v = 0; X.car.boost = 0; this.show(it[1]); this.still = -8;
  },
};
const hand1 = R => R.hres ? R.hres.score | 0 : 0;
addEventListener('keydown', e => { // while the paper is up, nothing behind it hears the keyboard
  if (!Gazette.on || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const c = e.code; if (c === 'ArrowLeft' || c === 'KeyA') Gazette.move(-1); else if (c === 'ArrowRight' || c === 'KeyD' || c === 'Tab') Gazette.move(1); else if (/^(Enter|Space|KeyE|NumpadEnter)$/.test(c)) Gazette.pick(Gazette.i); else if (c === 'Escape' || c === 'KeyQ') Gazette.pick(Gazette.L.length - 1);
}, true);
