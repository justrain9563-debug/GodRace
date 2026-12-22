// Saga: the story that runs through the whole of free roam, and the great buildings it needs.
//   The Sunwheel  Gran Maud sends you out from the first village. Eleven people in eleven lands each send you on to the next.
//                 Win every road in a land, do what its keeper asks, and its temple gives up one spoke of the broken Sunwheel.
//   The temples   one in every land and the Great Temple in Kingsgate, all big enough to drive through. Blessings, and shelter from the Watch.
//   The gaol      where the Watch takes you when they catch you, with 30 to 80% of your purse.
// roam.js makes one of these and hands over what it needs, the same way it does for deeds.js.
const Saga = X => {
  const { S, total, richer, refit, tip, big, banner, say, choose, close, cine, evStart, evEnd, evCart, onRoad, draw, dist, side, shot, meshY, liquidAt, openAt, roadDist, inCity, marker, crowd, five, who, topAt, FLATS, reflat, addCol, NPCS, SHOPS, SIGHTS, CITY, REC, TIER } = X;
  const LANDS = ['shire', 'carnival', 'frost', 'crown', 'sunken', 'shadow', 'ember', 'forge', 'legend', 'astral', 'arcane'];
  const mapsOf = land => X.D.filter(d => d.cup.id === land), region = land => land === 'city' ? 'Kingsgate' : mapsOf(land)[0].cup.region.replace(/^The /, 'the ');
  const later = (ms, f) => setTimeout(() => { if (Roam.on && X.built) f(); }, ms);

  // ---------- the story, one chapter to a land
  const CH = [
    { land: 'shire', temple: 'The Temple of First Light', who: 'Gran Maud', ty: 'wife', task: null,
      meet: ['There you are, child. Hear that? No, nor do I. The mill has stopped. Morwen the Reader climbed up and broke the Sunwheel into eleven spokes, so that every story ends on her page.', 'No Sunwheel, no dawn by midwinter, and no village by spring. I built half the carts in this land, but my knees are done. It will have to be you.', 'The temples keep the spokes, and by the old law they give one only to a rider who has won every road in their land. So win them. All of them.'],
      got: 'The first spoke. Look at it shine! Your grandad would have cried, and blamed the smoke.', next: 'My sister Petronilla is at the fair. She ran off with a clown in the year of the big turnip. Tell her I am still cross.' },
    { land: 'carnival', temple: 'The Temple of the Turning Wheel', who: 'Petronilla of the Fair', ty: 'fan', task: 'stars3',
      meet: ['Maud sent you? Is she still cross? Good, that means she is well.', 'The lights went out on the big wheel the night the Sunwheel broke. Win our four roads, and give the crowd a show at the King\'s Trials while you are at it.'],
      got: 'Two spokes! I would tell your gran I am proud of you, but she would want it in writing.', next: 'Our strongman, Bjorn, went north to find some quiet. He has seen things up there. Take him these earmuffs.' },
    { land: 'frost', temple: 'The Temple of the Long Night', who: 'Bjorn the Quiet', ty: 'miner', task: 'part',
      meet: ['Shh.', 'The sun is late here. Every day, later. Win the four roads. And there is an old flywheel, frozen in the hills. Find it. Your cart will want it.'],
      got: 'Good. That is the most I have said since autumn.', next: 'My daughter is a lady at court. Isolde. She will pretend she does not know me. Tell her the bear is fine.' },
    { land: 'crown', temple: 'The Temple of the Golden Hub', who: 'Lady Isolde', ty: 'noble', task: 'house',
      meet: ['The bear is fine? I mean, what bear? I have no idea who you mean.', 'The temple here will not open for a nobody. Win the four roads, then beat the Duchess herself. She is the head of the Great House, and she cheats.'],
      got: 'You did it in front of everyone. The Duchess has gone to lie down. How wonderful.', next: 'I was engaged to a sea captain once. Twice, actually. Odo still sails the sunken roads. Be kind, he cries easily.' },
    { land: 'sunken', temple: 'The Temple of the Drowned Bell', who: 'Captain Odo', ty: 'porter', task: 'sights',
      meet: ['She remembers me? No, no. Salt in my eye.', 'The tide has not turned since the Sunwheel fell. Win our four roads and see every great sight of the drowned kingdom. Somebody should, before it is gone.'],
      got: 'Hear that? The bell! It has not rung in a hundred years. Excuse me, more salt.', next: 'My first mate, Nesta, drowned in the spring. She lives in the dark country now. She still writes. Lovely hand.' },
    { land: 'shadow', temple: 'The Temple of the Last Candle', who: 'Nesta the Late', ty: 'skel', task: 'jobs',
      meet: ['Odo sent you? Is he eating properly?', 'The dead like the dark, but we like it to end. Win our four roads. And do some honest guild work, three jobs, any trade. The priests here do not trust idle hands. Or loose ones.'],
      got: 'Oh, it is warm. I had forgotten warm.', next: 'My bones were set right by a smith in the fire lands. Cuthbert. You will know him by the smoke. He is usually the smoke.' },
    { land: 'ember', temple: 'The Temple of the Undying Coal', who: 'Cuthbert the Scorched', ty: 'smith', task: 'stars6',
      meet: ['Stand back a bit. Bit more. There.', 'Even the dragons are cold this year. Win our four roads, and six stars at the trials here, so the fire knows your name.'],
      got: 'Ha! Hot enough to weld a kingdom. That is half of it and more.', next: 'My apprentice Gisela ran off to the great forges to make something better than swords. Wheels, she said. She was right, too.' },
    { land: 'forge', temple: 'The Temple of the First Wheel', who: 'Gisela Wheelmaker', ty: 'smith', task: 'house',
      meet: ['Cuthbert said I was right? Say it again. Slower.', 'The Sunwheel was cast in this valley. Win the four roads and beat the Forgemaster. He has the old drawings, and he will only give them to a better rider.'],
      got: 'I can mend it. When you have all eleven, I can mend it!', next: 'I once made a shoe for a giant. Ulric keeps the peace between them and us. If the giants wake in the dark, we shall all know about it.' },
    { land: 'legend', temple: 'The Temple of the Giant\'s Hand', who: 'Ulric Giant-Friend', ty: 'farmer', task: 'errands',
      meet: ['Quietly now. The big one is asleep, and that hill is his foot.', 'Giants judge you by how you treat the small. Win the four roads and help three of our folk with their errands. They will be watching. They see further than you think.'],
      got: 'He smiled! That is either very good or lunch. No, it is good.', next: 'His mother counts the stars, and she says some are missing. A friar named Ivo watches them from the edge of the world. Do not lean over it.' },
    { land: 'astral', temple: 'The Temple of the Edge', who: 'Ivo the Stargazer', ty: 'monk', task: 'sights',
      meet: ['One hundred and four missing since harvest. She is not only ending the day, you see. She is ending the page.', 'Win our four roads, and see every sight up here. I need somebody to write down what was, in case it stops being.'],
      got: 'Ten spokes. The stars have stopped going out. They are waiting to see what you do.', next: 'The last is in Morwen\'s own library. She has a student, Wymarc, who leaves the back door open. He is brave, for somebody who faints so much.' },
    { land: 'arcane', temple: 'The Temple of the Blank Page', who: 'Wymarc the Nervous', ty: 'wizard', task: 'house',
      meet: ['You are real! She wrote that you would come. She wrote how it ends, too. Please do not ask me.', 'Win the four roads, and beat the Archmage. Then the temple must open, whatever is written.'],
      got: 'That is not in the book. That is NOT in the book! You have gone off the page!', next: 'Now take all eleven to the Great Temple in Kingsgate, where the golden wheel used to hang. Under it is a vault no one has opened in a thousand years. She will be there. Your gran is on her way too, and she is furious.' },
  ];
  // what the scenes say in each chapter: the trouble in the land, Morwen when you are half way through it, and what the spoke puts right
  const TOLD = [
    ['The Green Shires. The cocks have stopped crowing, the mill has stopped turning, and every morning comes a little later than the last.', 'So you are the one Maud sent. A farm cart! I have read how this ends, little rider, and you are not on the last page.', 'The mill turns. A cock crows, very surprised. For the first time in weeks, morning comes to the Green Shires on time.'],
    ['The carnival never closes. But the big wheel has stopped, the lanterns are out, and nobody can remember the end of a joke.', 'You think this is a game with prizes? I broke the wheel because I was tired of stories that go on and on. I like a proper ending.', 'One by one the lanterns light. The big wheel groans, and turns, and somebody finally remembers the end of the joke.'],
    ['The far north. The night is meant to end here in spring. This year, spring came, and the night stayed.', 'It is peaceful in the dark, is it not? No more chapters. No more partings. You should thank me.', 'A thin gold line on the ice. The people come out of their houses to look at it, and nobody says anything at all.'],
    ['The crown lands. The King has ordered the sun to rise. It has not obeyed, and he is taking it personally.', 'Kings, duchesses, tournaments. They are only names in a list. I have crossed out longer lists than this.', 'Light on every window of the castle. The King announces that it was his idea.'],
    ['The sunken kingdom. No sun, no tides. The water stands still, and the drowned bell has not a wave to ring it.', 'You keep winning. That is not what it says. I have turned back three times to check.', 'The tide turns with a sigh. Far below, the bell begins to ring, and a hundred lost ships point themselves towards home.'],
    ['The dark country. Even the dead leave a candle in the window. Now the candles are going out, one house at a time.', 'Do you know why I read? Because in a book, nobody is gone. You turn back, and there they are. Let me have that. Stop racing.', 'Every candle in the country lights at once. Those who were afraid of the dark remember that they never had to be.'],
    ['The fire lands. The dragons lie curled round the last warm stones, and the rivers of lava are growing a skin.', 'Six spokes. Half my work undone by somebody with mud on their hat. I shall have to write faster.', 'The mountains breathe in, and roar. A dragon stretches, looks at you, and very nearly smiles.'],
    ['The great forges, where the Sunwheel was made. The hammers are still. Nobody will light a fire they may not see the end of.', 'They made it here, did you know? I came as a child, to watch. It was the most beautiful thing I ever saw. That is why it had to be the last thing.', 'One hammer. Then ten. Then all of them. Gisela has the old drawings on the table, and she is laughing.'],
    ['The land of giants. They sleep until the sun wakes them. If they wake in the dark, they will not look where they step.', 'Turn back. I am not threatening you, I am asking. I do not know what is on the next page, and I have never not known.', 'The hill opens one eye. It looks at the sunrise, then at you, and it goes gently back to sleep.'],
    ['The edge of the world. From here you can see the stars, and the gaps between them where stars used to be.', 'When the last one goes, the book closes, and nothing sad can ever happen again. Is that so terrible?', 'The stars stop falling. One that was lost comes back, very small and a little out of breath.'],
    ['The library at the end of everything. Every book that was ever written, and one still being written, in a very small, very neat hand.', 'I wrote that you would give up here. Look. In ink. Why are you still coming?', 'The last spoke. On a desk in the dark, a pen stops in the middle of a word.'],
  ];
  const FINAL = { land: 'city', temple: 'The Great Temple of the Sunwheel', who: 'Mother Sunniva' };
  const BLESS = { shire: ['the Open Road', 'top', 1.12, '12% more top speed'], carnival: ['Good Fortune', 'coin', 1.5, 'half as many coins again'], frost: ['Sure Feet', 'han', 1.3, '30% better steering'], crown: ['the Full Purse', 'coin', 1.6, '60% more coins'], sunken: ['the Tides', 'acc', 1.35, '35% more pull'], shadow: ['Quiet Wheels', 'hue', .35, 'the Watch hardly notices you'], ember: ['the Coal', 'bst', 1.35, '35% stronger boosts'], forge: ['the Anvil', 'acc', 1.5, '50% more pull'], legend: ['Giants', 'bst', 1.5, '50% stronger boosts'], astral: ['the Comet', 'top', 1.18, '18% more top speed'], arcane: ['the Unwritten', 'top', 1.2, '20% more top speed'], city: ['the Sunwheel', 'top', 1.15, '15% more top speed'] };
  const sg = () => { const s = S(); return s.saga || (s.saga = { c: 0, met: 0, done: 0 }); };
  const spokes = () => { const g = S().saga; return g ? Math.min(11, g.c | 0) : 0; }, whole = () => !!(S().saga && S().saga.done);

  // what a chapter still wants: [text, have, need]
  const starsIn = land => mapsOf(land).reduce((a, d) => a + (((S().trials || {})[d.id] || {}).s | 0), 0);
  const TASK = {
    stars3: l => ["Stars at the King's Trials here", starsIn(l), 3], stars6: l => ["Stars at the King's Trials here", starsIn(l), 6],
    part: l => ['Find the spare part hidden in this land', (S().parts || {})[l] ? 1 : 0, 1], house: l => ['Beat the head of the Great House', ((S().houses || {})[l] || []).includes(3) ? 1 : 0, 1],
    sights: l => { const L = SIGHTS.filter(q => q.d && q.d.cup && q.d.cup.id === l); return ['See the great sights', L.filter(q => S().sights[q.name]).length, L.length]; },
    jobs: () => ['Guild jobs, from any steward', Object.values(S().jobs || {}).reduce((a, n) => a + n, 0), 3], errands: l => ['Errands for the folk here', Object.keys(S().q).filter(id => mapsOf(l).some(d => id.startsWith(d.id + ':'))).length, 3],
  };
  const wants = c => { const C = CH[c]; if (!C) return []; const m = mapsOf(C.land), L = [['Win every road, at its gate', m.filter(d => (S().won || {})[d.id]).length, m.length]]; if (C.task) L.push(TASK[C.task](C.land)); return L.map(([t, h, n]) => [t, Math.min(h, n), n]); };
  const ready = c => wants(c).every(([, h, n]) => h >= n);

  // ---------- the temples
  const TEMPLES = {}; let glowM = null;
  function templeParts(c, s) { // both ends stand open, so a cart can ride straight through. Local +z is the front
    const ST = '#d9cdb4', SD = '#b9ab8e', RF = '#4a5470', P = [], GL = [], b = (w, hh, d, col, x, y, z, a = 0, e = 0, f = 0) => P.push(part(box(w * s, hh * s, d * s), col, x * s, y * s, z * s, a, e, f));
    b(25, .3, 47, '#a89c84', 0, -.09, 0); b(6, .3, 47, c, 0, -.06, 0); for (const q of [-1, 1]) { b(1, 15, 46, ST, q * 11.5, 7.5, 0); b(1.6, .8, 47, SD, q * 11.6, 15.2, 0); b(15.2, .7, 48, RF, q * 6.35, 19.3, 0, 0, 0, -q * .57);
      for (let i = 0; i < 7; i++) { const z = -19.5 + i * 6.5; P.push(part(cyl(.62 * s, .72 * s, 14.4 * s, 10), '#efe6d2', q * 8.4 * s, 7.2 * s, z * s), part(box(1.9 * s, .7 * s, 1.9 * s), GOLD, q * 8.4 * s, 14.3 * s, z * s), part(box(1.9 * s, .5 * s, 1.9 * s), SD, q * 8.4 * s, .25 * s, z * s)); b(2.2, 11, 1.4, SD, q * 12.8, 5.5, z); b(1.4, 3, 1.4, SD, q * 12.4, 12.4, z, 0, 0, q * .5); if (i < 6) GL.push(part(box(1.24 * s, 7.4 * s, 2.5 * s), ['#ffb03a', '#4fa8ff', '#ff5a6a', '#5fd88a'][(i + (q > 0 ? 2 : 0)) % 4], q * 11.5 * s, 7.6 * s, (z + 3.25) * s), part(cyl(1.25 * s, 1.25 * s, 1.24 * s, 14), '#ffe9a8', q * 11.5 * s, 11.6 * s, (z + 3.25) * s, 0, 0, Math.PI / 2)); }
      // the towers either side of the door
      b(6.4, 27, 6.4, ST, q * 14.6, 13.5, 19.5); b(7.2, 1, 7.2, SD, q * 14.6, 27.2, 19.5); b(7, .7, 7, SD, q * 14.6, 17, 19.5); P.push(part(cone(5.3 * s, 14 * s, 4), RF, q * 14.6 * s, 34.6 * s, 19.5 * s, 0, Math.PI / 4), part(sph(.8 * s, 10), GOLD, q * 14.6 * s, 42 * s, 19.5 * s)); GL.push(part(box(1.8 * s, 5 * s, 6.6 * s), '#ffd27a', q * 14.6 * s, 22 * s, 19.5 * s), part(box(6.6 * s, 5 * s, 1.8 * s), '#ffd27a', q * 14.6 * s, 22 * s, 19.5 * s)); }
    for (const e of [-1, 1]) { for (const q of [-1, 1]) b(4.6, 15, 1.6, ST, q * 9.7, 7.5, e * 23); b(15, 3.6, 1.6, ST, 0, 13.2, e * 23); b(15.4, .7, 2, GOLD, 0, 11.3, e * 23); for (let i = 0; i < 6; i++) b(24.5 - i * 4.1, 1.42, 1.6, i % 2 ? SD : ST, 0, 15.7 + i * 1.42, e * 23); // a stepped gable
      GL.push(part(cyl(2.5 * s, 2.5 * s, .5 * s, 22), '#ffe28a', 0, 17.8 * s, e * 23.75 * s, Math.PI / 2)); P.push(part(tor(2.9 * s, .34 * s), GOLD, 0, 17.8 * s, e * 24 * s)); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; P.push(part(box(.22 * s, 2.7 * s, .3 * s), GOLD, Math.sin(a) * 1.4 * s, (17.8 + Math.cos(a) * 1.4) * s, e * 24.05 * s, 0, 0, -a)); } }
    P.push(part(cyl(5 * s, 5.6 * s, 7 * s, 14), ST, 0, 26 * s, 0), part(new THREE.SphereGeometry(5.5 * s, 20, 10, 0, 6.283, 0, 1.571), GOLD, 0, 29.4 * s, 0), part(cone(.7 * s, 7 * s, 8), GOLD, 0, 38 * s, 0), part(tor(1.7 * s, .22 * s), GOLD, 0, 43 * s, 0)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; GL.push(part(box(1.5 * s, 3.8 * s, .6 * s), '#ffd27a', Math.sin(a) * 5.35 * s, 26 * s, Math.cos(a) * 5.35 * s, 0, a)); }
    for (const z of [-12, 0, 12]) { P.push(part(tor(2.6 * s, .16 * s), GOLD, 0, 11.6 * s, z * s, Math.PI / 2), part(cyl(.05 * s, .05 * s, 7 * s, 5), IRON, 0, 15 * s, z * s)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; GL.push(part(sph(.28 * s, 6), '#ffe6a0', Math.sin(a) * 2.6 * s, 12 * s, (z + Math.cos(a) * 2.6 / 1) * s)); } }
    P.push(part(tor(4.2 * s, .16 * s), GOLD, 0, .12, 0, Math.PI / 2)); return [P, GL];
  }
  function temple(land, x, y, z, ry, s, parent) {
    const C = land === 'city' ? FINAL : CH[LANDS.indexOf(land)], col = land === 'city' ? '#a3202f' : mapsOf(land)[0].cup.color, [P, GL] = templeParts(col, s), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; glowM = glowM || new THREE.MeshBasicMaterial({ vertexColors: true });
    const m = new THREE.Mesh(merge(P), MAT.vc); m.castShadow = m.receiveShadow = true; g.add(m, new THREE.Mesh(merge(GL), glowM)); parent.add(g);
    const cs = Math.cos(ry), sn = Math.sin(ry), at = (lx, lz) => [x + (lx * cs + lz * sn) * s, z + (lz * cs - lx * sn) * s];
    for (const q of [-1, 1]) { for (let l = -22; l <= 22; l += 2.75) { const [u, v] = at(q * 11.9, l); addCol(u, y, v, 1.7 * s, 15 * s); } for (let i = 0; i < 7; i++) { const [u, v] = at(q * 8.4, -19.5 + i * 6.5); addCol(u, y, v, .75 * s, 14 * s); } const [u, v] = at(q * 14.6, 19.5); addCol(u, y, v, 4.3 * s, 27 * s); }
    const tx = canvasTex(1024, 128, (q, W, H) => { q.fillStyle = '#2b1a10'; q.fillRect(0, 0, W, H); q.strokeStyle = '#ffd767'; q.lineWidth = 8; q.strokeRect(6, 6, W - 12, H - 12); q.fillStyle = '#ffd767'; q.font = '700 62px UnifrakturCook,Georgia,serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(C.temple, W / 2, H / 2 + 4, W - 60); }), mt = X.lam({ map: tx }); for (const e of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(14.6 * s, 1.83 * s), mt); p.position.set(0, 13.2 * s, (e ? -23.86 : 23.86) * s); p.rotation.y = e; g.add(p); }
    // the spoke, turning in the light until you have earned it
    const sp = new THREE.Mesh(merge([part(box(.35, 3.6, .35), '#ffe27a'), part(new THREE.OctahedronGeometry(.75), '#fff6c8', 0, 2.1, 0), part(tor(.5, .12), GOLD, 0, -1.6, 0)]), glowM); sp.position.set(x, y + 5.4, z); X.G.add(sp);
    const T = TEMPLES[land] = { land, C, x, y, z, ry, s, at, sp, g, r: 21 * s, name: C.temple }, person = (ty, lx, lz, name, kind, mk, c) => { const [u, v] = at(lx, lz), Q = crowd(ty), o = Q && Q.B ? Q.add({ s: 2.9, x: u, y: y + .06, z: v, ry: Math.atan2((kind === 'temple' ? x : at(0, lz + 8)[0]) - u, (kind === 'temple' ? z : at(0, lz + 8)[1]) - v), t: Math.random() * 5, c: 'talk' }) : null; if (o) { o.c = Q.has(kind === 'temple' ? 'pray' : 'wave') ? (kind === 'temple' ? 'pray' : 'wave') : 'Idle'; o.C = Q; } const n = { id: kind + ':' + land, kind, land, x: u, y, z: v, o, name, d: X.D[0], mark: marker(mk, c) }; n.mark.position.set(u, y + 6.6, v); X.G.add(n.mark); NPCS.push(n); return n; };
    T.priest = person('monk', 5.6, 0, land === 'city' ? FINAL.who : 'The priest of the temple', 'temple', '☀', '#ffe27a'); if (land !== 'city') T.keeper = person(C.ty, 6, 27.5, C.who, 'saga', '❖', '#ffb03a'); return T;
  }
  function site(land) { // somewhere flat and empty beside a road, with room for the whole building
    const R = rng(TIER[land] * 313 + 7), ds = land === 'shire' ? [X.D[0]] : mapsOf(land), D0 = 41; let b = null;
    for (const d of ds) { const r = d.road, n = r.n; for (let i = 6; i < n - 6; i += 5) for (const q of [-1, 1]) {
      if (r.fl && r.fl[i]) continue; const off = r.hw + D0, x = r.x[i] + r.rx[i] * q * off, z = r.z[i] + r.rz[i] * q * off, ry = Math.atan2(r.x[i] - x, r.z[i] - z), my = meshY(x, z), lq = liquidAt(x, z); if (Math.hypot(x - d.C.x, z - d.C.z) > d.R * 1.15 || roadDist(x, z)[0] < r.hw + D0 - 7) continue;
      if (NPCS.some(p => Math.hypot(p.x - x, p.z - z) < 40) || SHOPS.some(p => Math.hypot(p.dx - x, p.dz - z) < 60) || SIGHTS.some(p => Math.hypot(p.x - x, p.z - z) < 48) || X.RPLACED.some(p => Math.hypot(p[0] - x, p[1] - z) < 36 + p[2])) continue;
      const cs = Math.cos(ry), sn = Math.sin(ry); let bad = 0, near = 0; for (const lx of [-15, -7, 0, 7, 15]) for (const lz of [-29, -20, -10, 0, 10, 20, 28]) { const u = x + lx * cs + lz * sn, v = z + lz * cs - lx * sn; if (!openAt(u, v)) bad++; const [dd, j] = roadDist(u, v); if (lz < 24 && dd < 11) near++; } if (near) continue;
      const score = bad * 9 + Math.abs(my - r.y[i]) * (lq ? .1 : 1) + (land === 'shire' ? Math.min(i, n - i) * .05 : 0) + (lq ? 14 : 0) + R() * 2; if (!b || score < b.score) b = { score, bad, d, i, x, z, ry, y: Math.max(clamp(my, r.y[i] - 2.2, r.y[i] + 1.2), lq ? Math.max(lq.lvl + 1.4, r.y[i] - 1) : -1e9) };
    } }
    return b;
  }
  function build() {
    for (const land of LANDS) { const p = site(land); if (!p) { console.warn('no room for a temple in', land); continue; } FLATS.push({ x: p.x, z: p.z, r: 33, y: p.y }); reflat(p.x, p.z, 64); temple(land, p.x, p.y, p.z, p.ry, 1, p.d.G).bad = p.bad; }
    beamQ = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 500, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: .3, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beamQ.visible = false; X.G.add(beamQ);
  }
  let beamQ = null;
  // called while the city is being built, since both of these stand inside its walls
  const cathedral = (x, z, ry) => temple('city', x, CITY.g0, z, ry, 1, X.G);

  // ---------- blessings
  let bless = null; const LAST = () => Object.keys(S().temples || {}).length >= 12 ? 600 : 300;
  function mul(k) { let m = bless && bless.k === k ? bless.v : 1; if (k === 'top') m *= 1 + .02 * spokes(); return m; }
  const badge = () => bless ? `<span class="ok">☀ ${BLESS[bless.land][3].replace(/^./, c => c.toUpperCase())} ${Math.floor(bless.t / 60)}:${String(Math.floor(bless.t % 60)).padStart(2, '0')}</span>` : '';
  function giveBless(land) { const [n, k, v, what] = BLESS[land], c = X.car; bless = { land, n, k, v, t: LAST() }; Sound.fx('crown', .7); fx.dome(c, '#ffe27a', 14, .9); fx.burst(c, ['#ffe27a', '#fff'], 46, 14, 1.6); big(`Blessing of ${n}`); tip(`${what[0].toUpperCase()}${what.slice(1)}, for ${LAST() / 60} minutes.`); }
  function visit(land) { const s = S(), V = s.temples || (s.temples = {}); if (V[land]) return false; V[land] = 1; keepSave(); const n = Object.keys(V).length; giveBless(land); if (n >= 12) later(3000, () => banner('win', 'Pilgrim of the realm', 'Every temple visited. Blessings now last ten minutes.', 0)); return true; }
  function priestTalk(n) {
    const T = TEMPLES[n.land], [bn, , , what] = BLESS[n.land], p = five(40 + total() * 14), g = sg(), here = g.c < 11 ? CH[g.c].land === n.land : n.land === 'city';
    if (n.land === 'city' && g.c >= 11 && !g.done) return finale();
    say(n.name, `Welcome to ${T.name.replace(/^The /, 'the ')}. ${n.land === 'city' ? g.done ? 'The Sunwheel turns, and so do you.' : `The Sunwheel hung here once. You carry ${spokes()} of its eleven spokes.` : g.c > LANDS.indexOf(n.land) || g.done ? 'Our spoke rides with you now. Take care of it.' : here && g.met ? 'Our spoke is for whoever has earned it. Ask the keeper at the door what is left.' : 'We keep a spoke of the Sunwheel here, for whoever earns it.'} Leave an offering, and we shall bless your wheels. The Watch may not follow you inside.`,
      [[`Offer ${p} coins`, () => { close(); if (save.purse < p) { Sound.fx('back'); return tip(`${p - save.purse} more coins for that.`); } save.purse -= p; keepSave(); giveBless(n.land); }, `Blessing of ${bn}: ${what}, for ${LAST() / 60} minutes`], ['Go in peace', close]]);
  }

  // ---------- the quest itself
  const pages = (who1, L, end) => { let i = 0; const next = () => { const t = L[i++]; choose(who1, `“${t}”`, [[i < L.length ? 'Go on' : end[0], () => { if (i < L.length) later(0, next); else end[1](); }]]); }; next(); };
  function keeperTalk(n) {
    const g = sg(), c = LANDS.indexOf(n.land), C = CH[c]; if (g.done) return say(n.name, '“The sun came up this morning. I watched the whole thing. Thank you.”'); if (c < g.c) return say(n.name, `“${C.next}”`);
    if (c > g.c) return say(n.name, `“You are looking for the Sunwheel? Then somebody will send you to me when it is time. Start with ${CH[g.c].who}, in ${region(CH[g.c].land)}.”`);
    if (!g.met) return meetScene(n, c);
    const L = wants(c); say(n.name, ready(c) ? '“You have done it all! Ride into the temple. It is waiting for you.”' : `“Not yet, but you are getting there.” ${L.map(([t, h, m]) => `${t}: ${h} of ${m}`).join('. ')}.`);
  }
  let busy = false;
  // ---------- the story scenes. Each is a list of shots; with two riders they become a talk, because one screen cannot show both
  const sc = (who, say, f, x = {}) => ({ d: 2 + say.split(' ').length * .27, f, who, say, ...x }), round = (o, r, up, a0, a1, look = 6) => u => { const a = lerp(a0, a1, u), x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; return [x, Math.max(o.y + up, meshY(x, z) + 4), z, o.x, o.y + look, o.z]; };
  let owed = null, owedT = 0; // what a talk still has to do if somebody closes it half way: closing is the same as skipping
  const tale = (L, end) => { const done = () => { if (owed !== done) return; owed = null; end(); }; owed = done; owedT = 0; if (!X.car2) return cine(L, done); let i = 0; const next = () => { if (owed !== done) return; const s = L[i++]; if (!s) return done(); if (s.on) s.on(); if (!s.say) return next(); choose(s.who, s.say, [['Go on', () => later(0, next)]]); }; next(); };
  const landmark = land => { const L = mapsOf(land), d = L[0], g = SIGHTS.find(q => q.d === d); return g ? { x: g.x, y: g.y, z: g.z } : { x: d.C.x, y: d.g0 || 0, z: d.C.z }; }, face = K => ({ x: K.x, y: K.y, z: K.z, h: K.o ? K.o.ry : 0 });
  function meetScene(n, c) { // you ride up, and somebody tells you what has gone wrong here
    const C = CH[c], T = TEMPLES[C.land], K = face(n), again = X.golden() && !c, lines = again ? ['Child! You are back, and so is she. Morwen found another copy of the book, and the Sunwheel is in eleven pieces again.', 'You know the way by now. Every road, every temple, and there is still gold in that vault.'] : C.meet, O = landmark(C.land), g = unwon(c), gd = g && mapsOf(C.land).find(d => d.gate === g), L = [];
    L.push(sc(`Chapter ${c + 1}. ${region(C.land).replace(/^t/, 'T')}`, TOLD[c][0], round(O, 90, 38, .4, 1.1, 10), { o: O, on: () => { Sound.fx('horn4'); X.hour(.72); } }));
    lines.forEach((t, i) => L.push(sc(n.name, t, [shot(K, 5.4, 2.6, 2.6, 4.4, 1.4, 2.5, K, 2.2), shot(K, 9, -7, 4.5, 7, -5, 3.2, K, 2.4), shot(K, 4.6, -1.8, 2.3, 5.6, -2.8, 2.8, K, 2.2)][i % 3], { o: K })));
    if (g) L.push(sc('What to do', `Win the four roads of this land, each at its own gate. ${gd ? `The nearest is ${gd.T.name}. ` : ''}${C.task ? `Then: ${TASK[C.task](C.land)[0].toLowerCase()}. ` : ''}When it is all done, ride into the temple.`, round(g, 44, 16, g.h + 2.7, g.h + 3.5, 7), { o: g, on: () => Sound.fx('ok') }));
    const hr = X.hour(.72); L[1].on = () => X.hour(hr); busy = true; tale(L, () => { X.hour(hr); busy = false; const q = sg(); q.met = 1; q.half = q.told = 0; keepSave(); Sound.fx('crown', .7); banner('win', c ? `Chapter ${c + 1}` : 'Your quest begins', 'The box on the left shows what is left to do.', 0); });
  }
  function halfScene(c) { // Morwen drops in when you have won half the roads
    const k = X.car, t = evCart(who(/^Skeleton_Mage$/), 6, 'saga'), q = side(k, 15, 0, 0); busy = true; k.v = 0; k.boost = 0; Object.assign(t, { free: true, x: q[0], y: Math.max(k.y, meshY(q[0], q[2])), z: q[2], h: k.h + Math.PI, v: 0, name: 'Morwen the Reader' }); t.m.g.visible = false;
    tale([{ d: 1.5, f: shot(k, -7, 2.5, 4, -6, 2, 3.4, t, 2), who: '', say: '', on: () => { Sound.fx('thunder'); shake = .6; fx.burst(t, ['#a05aff', '#d9a0ff', '#fff'], 60, 16, 1.8); fx.ring(t, '#a05aff', 14, .8); t.m.g.visible = true; }, upd: dt => draw(t, dt) }, sc('Morwen the Reader', TOLD[c][1], shot(t, 6.4, 3, 2.4, 4.8, 1.6, 2, t, 2), { upd: dt => draw(t, dt) })], () => { X.hide(t); fx.burst(t, ['#a05aff', '#fff'], 50, 14, 1.6); Sound.fx('void'); busy = false; sg().half = 1; keepSave(); tip('She is gone. The road is still there.'); });
  }
  function readyScene(c) { // everything the temple asked for is done
    const C = CH[c], T = TEMPLES[C.land]; busy = true; tale([sc(T.name, `Far away, a light comes on. Everything the old law asks for in ${region(C.land)} is done, and the temple knows it.`, round(T, 80, 30, T.ry - .7, T.ry - .1, 14), { o: T, on: () => Sound.fx('rune'), upd: () => { fx.glow.add(T.x + (Math.random() - .5) * 16, T.y + 6 + Math.random() * 34, T.z + (Math.random() - .5) * 16, '#ffe27a', 3, 1.2, { vy: 6 }); } }), sc(C.who, 'You did it! Come back to the temple, and ride right in. The spoke is waiting for you.', shot(face(T.keeper || T), 5.4, 2.4, 2.6, 4.6, 1.4, 2.4, T.keeper || T, 2.2), { o: T })], () => { busy = false; sg().told = 1; keepSave(); tip('Ride into the temple. {map} shows the way.'); });
  }
  function ceremony(c) { // the temple gives up its spoke, the land wakes up, and you are sent on
    const C = CH[c], T = TEMPLES[C.land], g = sg(), k = X.car, u0 = T.sp.position.y, [ax, az] = T.at(5, 17), K = face(T.keeper || T), O = landmark(C.land), N = c < 10 ? TEMPLES[CH[c + 1].land] : TEMPLES.city; busy = true; k.v = 0; k.boost = 0;
    const end = () => { busy = false; g.c = c + 1; g.met = g.half = g.told = 0; const v = richer(300 + c * 350); save.purse += v; keepSave(); refit(); T.sp.visible = false; Sound.fx('crown'); fx.dome(k, '#ffe27a', 22, 1.1); banner('win', `Spoke ${c + 1} of 11`, `It turns on the back of your cart. 2% more speed. Next: ${c < 10 ? `${CH[c + 1].who}, in ${region(CH[c + 1].land)}` : 'the Great Temple in Kingsgate'}.`, v); };
    tale([sc(T.name, 'Every road in the land has been won. The old law is kept.', u => [ax, T.y + lerp(3, 6, u), az, T.x, T.y + lerp(9, 5, u), T.z], { on: () => Sound.fx('rune'), upd: (dt, u) => { T.sp.position.y = u0 + u * 4; fx.glow.add(T.x + (Math.random() - .5) * 5, T.y + Math.random() * 12, T.z + (Math.random() - .5) * 5, '#ffe27a', 2, 1, { vy: 4 }); } }),
      { d: 2.4, f: shot(k, 7, 4, 2, 5, 2.6, 2.6, k, 2.4), who: '', say: '', on: () => Sound.fx('crown', .7), upd: (dt, u) => { T.sp.position.set(lerp(T.x, k.x, u), lerp(u0 + 4, k.y + 2, u * u), lerp(T.z, k.z, u)); fx.glow.add(T.sp.position.x, T.sp.position.y, T.sp.position.z, '#fff6c8', 2.4, .6); } },
      sc(region(C.land).replace(/^t/, 'T'), TOLD[c][2], round(O, 100, 34, 2.2, 1.4, 12), { o: O, on: () => { X.dawn(); Sound.fx('win', .7); fx.dome(O, '#ffe27a', 60, 2); } }), sc(C.who, C.got, shot(K, 5.4, 2.6, 2.6, 4.4, 1.4, 2.5, K, 2.2), { o: K }), sc(C.who, C.next, shot(K, 4.6, -1.8, 2.3, 5.6, -2.8, 2.8, K, 2.2), { o: K }),
      sc(`Next: ${c < 10 ? region(CH[c + 1].land) : 'Kingsgate'}`, c < 10 ? `${CH[c + 1].who} is waiting outside ${N.name.replace(/^The /, 'the ')}.` : 'The Great Temple, where the golden wheel used to hang, and the vault beneath it.', round(N, 84, 30, N.ry - .5, N.ry + .3, 14), { o: N })], end);
  }

  // ---------- the end of it: Morwen, one road, and the Sunwheel
  function finale() {
    const T = TEMPLES.city, k = X.car, [ax, az] = T.at(7, 20), t = evCart(who(/^Skeleton_Mage$/), 6, 'saga'), p = T.at(0, -15); busy = true; close(); k.v = 0; Object.assign(t, { free: true, x: p[0], z: p[1], y: T.y, h: T.ry, v: 0, name: 'Morwen the Reader' });
    cine([{ d: 5, f: u => [ax, T.y + lerp(3, 8, u), az, T.x, T.y + 5, T.z], who: 'Mother Sunniva', say: 'Eleven spokes. I never thought I would live to see it. Bring them to the light, child.', on: () => Sound.fx('rune'), upd: dt => draw(t, dt) },
      { d: 4.6, f: shot(t, 8, 4, 2, 5.5, 2, 2, t, 2), who: 'Morwen the Reader', say: 'Stop there. I have read this book to the last page. You lose.', on: () => { Sound.fx('thunder'); shake = .7; }, upd: dt => draw(t, dt) },
      { d: 6.5, f: shot(t, 5, -3, 2.4, 4.4, -1.6, 2, t, 2), who: 'Morwen the Reader', say: 'But it does not say how. So let us find out. Three times round the city and home. If I win, I close the book. If you win, there is no book.', upd: dt => draw(t, dt) },
      { d: 4, f: shot(k, 6, 3, 1.6, 4.6, 2, 1.7, k, 1.7), who: 'Gran Maud', say: 'Then somebody had better write another page. GO ON, CHILD!', on: () => Sound.fx('horn6') }], () => { busy = false; X.hide(t); if (!evStart('morwen')) tip('Not just now. Speak to Mother Sunniva again.'); });
  }
  X.EVX.morwen = { w: 0, at(k) { const r = CITY.roads[0], [i] = X.nearI(r, k), t = evCart(who(/^Skeleton_Mage$/), 6, 'saga'); Object.assign(t, { free: false, r, s: i, dir: 1, off: 3.4, stay: false, name: 'Morwen the Reader', want: 0 }); onRoad(t, k, true); return { t, as: 'race', ph: 'come', left: 60, long: 1, abs: clamp(k.top * .9, X.BASE * topAt(REC[10]) * .8, X.BASE * topAt(REC[10]) * 1.6), zap: 4, house: { m: 4, saga: 1, land: 'city', name: 'Morwen the Reader', color: '#a05aff' }, go() { X.evRace(0, 5000); } }; } };
  function over(win) {
    if (!win) return later(3300, () => choose('Morwen the Reader', '“As it is written.” She turns the page. The spokes are still yours, and the Great Temple is still open.', [['I will be back', () => {}]])); later(3600, crowned);
  }
  function crowned() {
    const g = sg(), k = X.car, P = CITY.palace, v = 50000; g.done = 1; g.pick = 1; k.v = 0; keepSave(); refit(); busy = true;
    cine([sc('Morwen the Reader', 'It is not in the book. I do not know what happens next. How... how wonderful.', shot(k, 7, 4, 1.6, 5, 3, 2.2, k, 1.8), { on: () => Sound.fx('rune') }), sc('Morwen the Reader', 'I was so afraid of the ending that I tried to have it early. Hang it back up, rider. I should like to see tomorrow.', shot(k, 6, -4, 2.4, 4.6, -2.6, 1.8, k, 1.8)),
      sc('The Great Temple', 'Eleven spokes, one from every land, and every road that led to them. The wheel is whole again.', round(TEMPLES.city, 74, 26, TEMPLES.city.ry - .5, TEMPLES.city.ry + .3, 14), { o: TEMPLES.city, on: () => { Sound.fx('crown'); fx.dome(TEMPLES.city, '#ffe27a', 40, 1.6); } }),
      { d: 4.6, f: u => { const a = u * 1.2 + .6; return [P.x + Math.cos(a) * 130, P.y + lerp(20, 70, u), P.z + Math.sin(a) * 130, P.x, P.y + 30, P.z]; }, who: 'The whole realm', say: 'The sun! The sun is coming up!', on: () => { X.dawn(); Sound.fx('win'); fx.dome({ x: P.x, y: P.y, z: P.z }, '#ffe27a', 150, 2.4); }, upd: () => { if (Math.random() < .3) { const a = Math.random() * 6.283, o = { x: P.x + Math.cos(a) * 60, y: P.y + 45 + Math.random() * 30, z: P.z + Math.sin(a) * 60 }; fx.burst(o, ['#ffd24a', '#ff5fa0', '#62e0ff', '#fff'], 40, 26, 2.4); } } },
      { d: 7, f: shot(k, -9, 5, 3, -6.5, -4, 2.4, k, 2), who: 'Gran Maud', say: 'It is back where it belongs, and look, the floor is opening! Go down, child. You have earned it. I am so proud I could spit.', on: () => Sound.fx('crown') }], () => { busy = false; save.purse += v; keepSave(); Sound.fx('win'); banner('win', 'The Sunwheel turns!', 'The golden wheel is home, and the vault under the temple is open.', v); });
  }
  // the wheel on the back of the cart: a spoke for every temple, and fire when it is whole
  function fit(add, own, bike) {
    const n = spokes(), w = false; if (!n || whole()) return; // once it is mended it hangs in the temple again
    const r = w ? 1.15 : .62, y = w ? 2.05 : 1.75, z = bike ? -1.35 : -1.75, P = [part(tor(r, w ? .1 : .055), GOLD), part(cyl(.14, .14, .2, 10), '#fff6c8', 0, 0, 0, Math.PI / 2)]; for (let i = 0; i < n; i++) { const a = i / 11 * 6.283; P.push(part(box(w ? .09 : .06, r, .07), '#ffe27a', Math.sin(a) * r / 2, Math.cos(a) * r / 2, 0, 0, 0, -a)); if (w) P.push(part(cone(.17, .62, 4), i % 2 ? '#ff8a2a' : '#ffd24a', Math.sin(a) * (r + .34), Math.cos(a) * (r + .34), 0, 0, 0, -a)); }
    const m = add(P, 0, y, z); add([part(box(.09, y - .6, .09), WOOD2, 0, 0, 0)], 0, y / 2 + .1, z - .06); if (w) m.material = glowM; own('saga', m); return m;
  }

  // ---------- the gaol
  let GAOL = null, cell = null;
  function gaol(x, z, ry) { // stands in Kingsgate with its one good cell facing the street
    const y = CITY.g0, g = new THREE.Group(), P = [], ST = '#6f6a66', SD = '#55504e', b = (w, hh, d, c, a, e, f, rx = 0, r1 = 0, rz = 0) => P.push(part(box(w, hh, d), c, a, e, f, rx, r1, rz)); g.position.set(x, y, z); g.rotation.y = ry;
    b(26, 17, 15, ST, 0, 8.5, -6); b(27, 1, 16, SD, 0, 17.3, -6); for (let i = 0; i < 9; i++) for (const q of [-13.6, 1.6]) b(1.7, 1.7, 1, ST, -12 + i * 3, 18.5, q); for (const q of [-1, 1]) { P.push(part(cyl(3.4, 3.9, 23, 12), ST, q * 13, 11.5, 1), part(cone(4.5, 8, 12), '#3a3436', q * 13, 27, 1)); b(1.1, 8.4, 9, SD, q * 5.2, 4.2, 5.6); }
    b(11.5, 1, 9, SD, 0, 8.7, 5.6); b(9.4, .12, 9, '#4a4038', 0, .07, 5.6); b(9.4, 8.2, .3, '#1a1614', 0, 4.1, 1.7); for (const [u, v] of [[-8.6, 11.5], [-3, 12.6], [3, 12.6], [8.6, 11.5], [-8.6, 5], [8.6, 5]]) { b(2.3, 2.6, .2, '#120e0c', u, v, 1.56); for (const q of [-.7, 0, .7]) b(.16, 2.6, .2, IRON, u + q, v, 1.72); }
    P.push(part(cyl(.6, .6, .4, 10), '#c9a86a', -3.4, .35, 3), part(box(2.6, .5, 1.3), '#c9a86a', 3, .3, 3.2)); // a stool and some straw
    b(.4, 3.4, .4, WOOD2, 9, 1.7, 9); b(.4, 3.4, .4, WOOD2, 12.4, 1.7, 9); b(4, 1.1, .35, WOOD, 10.7, 2.7, 9); for (const q of [-.9, 0, .9]) P.push(part(cyl(.22, .22, .4, 10), '#1a1210', 10.7 + q, 2.7, 9.02, Math.PI / 2)); // the stocks
    b(.5, 9, .5, WOOD2, -10.5, 4.5, 9); b(4, .4, .4, WOOD2, -9, 8.8, 9); P.push(part(cyl(.05, .05, 1.6, 5), IRON, -7.6, 8, 9), part(tor(.95, .08), IRON, -7.6, 7.1, 9, Math.PI / 2), part(tor(.95, .08), IRON, -7.6, 4.6, 9, Math.PI / 2), part(sph(.3, 8), '#efe6cf', -7.6, 5.2, 9)); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; P.push(part(cyl(.05, .05, 2.5, 5), IRON, -7.6 + Math.cos(a) * .95, 5.85, 9 + Math.sin(a) * .95)); } // and the hanging cage
    const m = new THREE.Mesh(merge(P), MAT.vc); m.castShadow = m.receiveShadow = true; const bars = new THREE.Mesh(merge([...Array.from({ length: 9 }, (_, i) => part(cyl(.13, .13, 8, 7), '#3a3a42', -4.2 + i * 1.05, 4, 0)), ...[1, 4, 7].map(q => part(box(9.2, .28, .2), '#3a3a42', 0, q, 0))]), MAT.vc); bars.position.set(0, 7.6, 10); g.add(m, bars);
    const tx = canvasTex(1024, 160, (q, W, H) => { q.fillStyle = '#1a1210'; q.fillRect(0, 0, W, H); q.strokeStyle = '#a89c84'; q.lineWidth = 8; q.strokeRect(6, 6, W - 12, H - 12); q.fillStyle = '#e8dcc0'; q.font = "700 92px UnifrakturCook,Georgia,serif"; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText("The King's Gaol", W / 2, H / 2 + 4); }), sn = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.72), X.lam({ map: tx })); sn.position.set(0, 10.3, 10.15); g.add(sn); X.G.add(g);
    const cs = Math.cos(ry), si = Math.sin(ry), at = (lx, lz) => [x + lx * cs + lz * si, z + lz * cs - lx * si]; for (const [u, v, r] of [[-8, -6, 7.4], [0, -6, 7.4], [8, -6, 7.4], [-13, 1, 3.9], [13, 1, 3.9], [-5.4, 4, 1], [5.4, 4, 1], [-5.4, 6.5, 1], [5.4, 6.5, 1], [-5.4, 9, 1], [5.4, 9, 1], [10.7, 9, 1.6], [-10.5, 9, .7]]) { const [a, e] = at(u, v); addCol(a, y, e, r, 17); }
    const F = (ty, lx, lz, c, q) => { const C = crowd(ty), [a, e] = at(lx, lz); if (!C || !C.B) return; const o = C.add({ s: 2.8, x: a, y: y + .05, z: e, ry: ry + q, c: 'Idle', t: 1 }); o.c = C.has(c) ? c : 'Idle'; o.C = C; }; F('drinker', 10.7, 7.9, 'talk', 0); F('guard', -6.8, 11.4, 'guard', 0); F('guard', 6.8, 11.4, 'guard', 0); GAOL = { x, y, z, ry, at, bars };
  }
  function jail(k, o) { // o: coins taken, the share they were, what for
    const J = GAOL, [cx, cz] = J.at(0, 6), [ax, az] = J.at(3.5, 22), [bx, bz] = J.at(-2.4, 17); Object.assign(k, { x: cx, z: cz, y: J.y + .1, h: J.ry, th: J.ry, v: 0, vy: 0, ground: true, drift: 0, boost: 0, fly: 0, crash: 1 }); cell = { k, o, t: 0, slam: 0 };
    const upd = (dt, u) => { J.bars.position.y = lerp(7.6, 0, Math.min(1, u * 2.6)); if (u > .38 && !cell.slam) { cell.slam = 1; Sound.fx('slam'); shake = .6; } }; J.bars.position.y = 7.6;
    cine([{ d: 2.8, f: u => [ax, J.y + lerp(7, 3.4, u), az, cx, J.y + 2, cz], who: "The King's Gaol", say: 'In you go. Wipe your wheels.', on: () => Sound.fx('horn1'), upd }], () => { J.bars.position.y = 0; const c = cell; if (!c) return; choose('The gaoler', o.f ? `“${o.why}. That is ${o.f} coins, ${Math.round(o.share * 100)} of every hundred you had. You were a long way into trouble. Now, will you sit quietly?” One of the bars looks loose.` : `“${o.why}, and not a coin on you. Sit there and think about it.” One of the bars looks loose.`, [['Serve your time', () => free(false), 'Out in the morning, with a clean name'], ['Kick out the loose bar', () => free(true), o.f ? `Escape with half your money, ${Math.floor(o.f / 2)} coins, if you can lose the whole Watch` : 'A gaolbreak. The whole Watch will be after you']]); });
  }
  function free(broke) {
    const c = cell; if (!c) return; cell = null; const J = GAOL, k = c.k, r = CITY.roads[1], [i] = X.nearI(r, { x: J.at(0, 22)[0], y: J.y, z: J.at(0, 22)[1] }), h = Math.atan2(r.tx[i], r.tz[i]); J.bars.position.y = 7.6; Object.assign(k, { x: r.x[i], y: r.y[i] + .2, z: r.z[i], h, th: h, v: 0, vy: 0, ground: true }); X.face(k);
    if (!broke) { Sound.fx('lose'); return banner('lose', 'Released', c.o.f ? `The Watch kept ${c.o.f} coins. Mind the flowerbeds.` : 'The Watch found nothing to keep.', 0); }
    fx.burst({ x: J.at(0, 11)[0], y: J.y + 3, z: J.at(0, 11)[1] }, ['#8d8678', '#3a3a42', '#fff'], 60, 20, 2); Sound.fx('boom'); shake = 1; k.v = 26; k.boost = 1.6; X.outlaw(3, Math.floor(c.o.f / 2), k); big('Gaolbreak!');
  }

  // ---------- every step
  let askT = 0;
  function step(dt) {
    const k = X.car, g = sg(); if (bless && (bless.t -= dt) <= 0) { bless = null; tip('Your blessing fades.'); Sound.fx('back', .5); } if (cell && !X.dlg && !X.CINE) free(false); // the talk was closed some other way
    askT -= dt; const L = X.car2 ? [k, X.car2] : [k]; for (const l in TEMPLES) { const T = TEMPLES[l], d = dist(k, T); T.sp.visible = l === 'city' ? g.c >= 11 && !g.done : LANDS.indexOf(l) >= g.c && !g.done; if (d > 240) continue; T.sp.rotation.y += dt * 1.6; if (!busy && T.sp.visible) T.sp.position.set(T.x, T.y + 5.4 + Math.sin(clock * 2) * .4, T.z); if (d < 160 && Math.random() < .3) fx.glow.add(T.x + (Math.random() - .5) * 8, T.y + Math.random() * 10, T.z + (Math.random() - .5) * 8, '#ffe27a', 1.5, 1.2, { vy: 2 });
      for (const q of L) if (dist(q, T) < 15 * T.s && Math.abs(q.y - T.y) < 9) X.sanctuary(T, q); if (d > 13 || busy || X.EV || X.Q || X.dlg || X.CINE || X.gar || Math.abs(k.y - T.y) > 7) continue; visit(l); if (askT > 0) continue; if (l !== 'city' && g.met && CH[g.c] && CH[g.c].land === l && ready(g.c)) { askT = 5; ceremony(g.c); } else if (l === 'city' && g.c >= 11 && !g.done) { askT = 8; finale(); } }
    const t = target(); if (beamQ) { beamQ.visible = !!t && !X.EV && !X.Q && dist(k, t) > 40; if (t) { beamQ.position.set(t.x, (t.y || 0) + 250, t.z); beamQ.material.opacity = .22 + .08 * Math.sin(clock * 3); } } for (const l in TEMPLES) { const n = TEMPLES[l].keeper; if (n) n.hotq = !g.done && !g.met && CH[g.c] && CH[g.c].land === l; }
    if (g.met && CH[g.c] && !g.done && !busy && !X.EV && !X.Q && !X.dlg && !X.CINE && !X.gar && !X.mapOn && !X.chased() && k.ground) { storyT += dt; if (storyT > 2.5) { storyT = 0; const rd = ready(g.c), w = wants(g.c)[0][1]; if (rd && !g.told && dist(k, TEMPLES[CH[g.c].land]) > 30) readyScene(g.c); else if (!rd && w >= 2 && !g.half) halfScene(g.c); } } else storyT = 0;
    if (owed && !X.dlg && !X.CINE) { if ((owedT += dt) > 1) owed(); } else owedT = 0;
    if (g.pick && !busy) { pickT += dt; if (pickT > 3.6 && !X.EV && !X.Q && !X.dlg && !X.CINE && !X.gar) { pickT = 0; vault(); } } else pickT = 0; // waits for the banner, and still opens if you left before choosing
  }
  let pickT = 0, storyT = 0; function vault() { const g = sg(), T = TEMPLES.city, k = X.car; if (X.golden() >= 5) { g.pick = 0; keepSave(); return choose('The Golden Vault', 'Five empty stands. You are riding everything that was ever in here.', [['Ride on', () => {}]]); } X.vault(() => { g.pick = 0; keepSave(); const [x, z] = T.at(0, 8); Object.assign(k, { x, z, y: T.y + .1, h: T.ry, th: T.ry, v: 0, vy: 0, ground: true }); X.face(k); Sound.fx('win'); banner('win', X.golden() >= 5 ? 'A cart of solid gold' : 'Bringer of the Dawn', X.golden() >= 5 ? 'All five golden parts. There is not another like it.' : `${X.golden()} of 5 golden parts, and they stay through every rebirth.`, 0); later(4200, afterword); }); }
  function afterword() { // what comes after the end
    if (X.EV || X.dlg || X.CINE || X.gar) return; const k = X.car, n = X.golden(), T = TEMPLES.city, P = CITY.palace, o = { x: P.x, y: P.y, z: P.z }; busy = true; tale([sc('Gran Maud', n < 5 ? 'That gold is yours for ever, child. Nothing takes it off that cart, not even starting your whole life over.' : 'Every bit of it, solid gold. Your grandad would have wanted to melt it down, the old fool.', shot(k, 7, 4, 2.4, 5.4, 2.6, 2, k, 1.8)), n < 5 ? sc('Mother Sunniva', `There ${n === 4 ? 'is one more part' : `are ${5 - n} more parts`} in the vault. Be reborn, from the pause menu, and you begin again in the village: a new cart, faster for good, with your gold still on it.`, round(T, 74, 26, T.ry - .5, T.ry + .3, 14), { o: T }) : sc('Mother Sunniva', 'The vault is empty and the wheel is turning. The roads are yours. Go wherever you like.', round(T, 74, 26, T.ry - .5, T.ry + .3, 14), { o: T }), ...(n < 5 ? [sc('Morwen the Reader', 'I found another copy of the book, by the way. I am only looking at it. Probably.', round(o, 120, 50, .6, 1.2, 26), { o })] : [])], () => { busy = false; Sound.fx('ok'); }); }
  function reborn() { // the first morning of another life
    if (!X.golden() || sg().c || sg().met) return; const T = TEMPLES.shire, k = X.car; busy = true; tale([sc('Another morning', 'You wake in the village with an old cart and a memory of sunlight. But something on that cart is still gold.', shot(k, 7, 5, 3, 5, 3, 2, k, 1.6), { on: () => Sound.fx('rune') }), sc('Another morning', 'And the mill has stopped again. Gran Maud is already waiting by the temple.', round(T, 74, 26, T.ry - .5, T.ry + .3, 14), { o: T })], () => { busy = false; }); }
  const unwon = c => mapsOf(CH[c].land).filter(d => !(S().won || {})[d.id]).map(d => d.gate).sort((a, b) => dist(X.car, a) - dist(X.car, b))[0];
  function target() { const g = sg(); if (g.done) return null; if (g.c >= 11) return TEMPLES.city; const T = TEMPLES[CH[g.c].land]; if (!T) return null; if (!g.met) return T.keeper || T; return ready(g.c) ? T : unwon(g.c) || null; }
  function track() { // for the little box on the left: where you are in the story, and only the next step
    const g = sg(), n = `${Math.min(12, (g.done ? 12 : g.c + 1))} of 12`; if (g.done) return X.golden() < 5 && !g.pick ? { id: 'done', n: 'Done', html: `Be reborn, from the pause menu, and earn golden part ${X.golden() + 1} of 5` } : null; const at = target(); if (g.c >= 11) return { id: 'end', n, at, html: 'Take the eleven spokes to the Great Temple in Kingsgate' }; const C = CH[g.c], id = g.c + '-' + g.met; if (!g.met) return { id, n, at, html: `Find ${esc(C.who)} in ${region(C.land)}` };
    if (ready(g.c)) return { id: id + 'r', n, at, html: `Ride into ${C.temple.replace(/^The /, 'the ')}` }; return { id, n, at, html: wants(g.c).map(([a, h, m]) => `<div class="${h >= m ? 'ok' : ''}">${h >= m ? '✓' : '•'} ${a} <b>${h}/${m}</b></div>`).join('') };
  }
  function line() {
    const g = sg(); if (g.done || X.EV) return ''; const t = target(), d = t ? `${Math.round(dist(X.car, t) / 10) * 10} paces` : '', H = '<b class="sg">❖ The Sunwheel</b> '; if (g.c >= 11) return `${H}Take the eleven spokes to the Great Temple in Kingsgate<small>${d}</small>`; const C = CH[g.c]; if (!g.met) return `${H}Find ${esc(C.who)} in ${region(C.land)}<small>${d}</small>`;
    return ready(g.c) ? `${H}Ride into ${C.temple.replace(/^The /, 'the ')}<small>${d}</small>` : `${H}${wants(g.c).filter(w => w[1] < w[2]).map(([a, h, n]) => `<br>${a}: ${h} of ${n}`).join('')}`;
  }
  function dots(dot) { for (const l in TEMPLES) dot(TEMPLES[l].x, TEMPLES[l].z, '#fff0b0', 8, false, '☀'); if (GAOL) dot(GAOL.x, GAOL.z, '#8d8678', 8, false, '▦'); const t = target(); if (t) dot(t.x, t.z, '#ffb03a', 9, true, '❖'); }
  function map(g, P, disc) {
    for (const l in TEMPLES) { const T = TEMPLES[l], [x, y] = P(T.x, T.z), v = (S().temples || {})[l]; disc(x, y, 8, v ? '#ffe27a' : '#cdbb8e', '#4a3010', 2); g.fillStyle = '#4a3010'; g.font = '700 12px Georgia,serif'; g.textAlign = 'center'; g.fillText('☀', x, y + 4); } if (GAOL) { const [x, y] = P(GAOL.x, GAOL.z); disc(x, y, 6, '#6f6a66', '#fff6dc', 2); }
    const t = target(); if (t) { const [x, y] = P(t.x, t.z), q = .5 + .5 * Math.sin(clock * 5); g.strokeStyle = '#ff8a1a'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 15 + q * 7, 0, 7); g.stroke(); }
  }
  const mapText = () => { const g = sg(); return `<br><b>${Object.keys(S().temples || {}).length}</b> of 12 temples visited<br>${g.done ? '<b>The Sunwheel turns again</b>' : `<b>${spokes()}</b> of 11 spokes of the Sunwheel`}<br><b>${X.golden()}</b> of 5 golden parts`; };
  function wipe() { bless = null; cell = null; busy = false; owed = null; if (GAOL) GAOL.bars.position.y = 7.6; }
  function cam() { if (!cell || X.CINE) return null; const J = GAOL, a = clock * .25, [x, z] = J.at(Math.sin(a) * 4, 19), [u, v] = J.at(0, 6); return [x, J.y + 4, z, u, J.y + 2, v]; }
  const talk = n => n.kind === 'temple' ? priestTalk(n) : keeperTalk(n);
  const inside = () => cell ? 'gaol' : Object.values(TEMPLES).some(T => dist(X.car, T) < 17 * T.s && Math.abs(X.car.y - T.y) < 9) ? 'temple' : '';
  return { tale, sc, round, busy: () => busy, inside, build, cathedral, gaol, step, line, track, dots, map, mapText, talk, mul, badge, fit, jail, over, wipe, cam, spokes, whole, reborn, intro: () => TEMPLES.shire, _: { CH, TEMPLES, wants, ready, sg, target, ceremony, finale, crowned, vault, afterword, meetScene, halfScene, readyScene, TOLD, free, get cell() { return cell; }, get GAOL() { return GAOL; }, get bless() { return bless; } } };
};
