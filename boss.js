// Boss races. The last road of every cup, ridden alone, brings out something enormous that wants the cup more than you do.
// It rides a giant cart, throws things on a timer, and keeps close whatever you do. Finish ahead of it and its little one
// (the cup's secret rider) comes to ride for you.
const BOSS_ID = 90;
const BOSSES = {
  shire: { name: 'Mother Hen', rider: 'Henrietta', kart: 1, tint: '#fff4dc', fwd: ['bomb', 'volley', 'gale'], back: ['slime', 'decoy', 'caltrops'], says: ['She has come about the egg.', 'BOK.', 'Somebody has been rude to her daughter.'] },
  frost: { name: 'The Old Kraken', rider: 'Squidge', kart: 3, tint: '#9a7ae8', fwd: ['frost', 'bubble', 'wand'], back: ['tar', 'slime', 'trap'], says: ['It has left the sea for one afternoon.', 'The ice cracks under it.', 'Eight arms. All of them throwing.'] },
  ember: { name: 'The Maw', rider: 'Cinder', kart: 2, tint: '#ff7a5a', fwd: ['fire', 'bomb', 'fire'], back: ['tar', 'wall', 'caltrops'], says: ['The mountain itself has come to race.', 'Mind the breath.', 'Cinder is watching. Do not lose to their mother.'] },
  shadow: { name: 'The Grey Lady', rider: 'Wisp', kart: 4, tint: '#c8f0ff', fwd: ['arrow', 'wand', 'bubble'], back: ['decoy', 'trap', 'slime'], says: ['She does not remember dying. She remembers this road.', 'Cold air on the back of your neck.', 'She passes through walls. You do not.'] },
  crown: { name: 'The Giant', rider: 'Crumb', kart: 0, tint: '#f2efe6', fwd: ['bomb', 'volley', 'gale'], back: ['wall', 'tar', 'caltrops'], says: ['Dinner was late. Somebody will pay.', 'The ground shakes as it gains.', 'It wants its cook back.'] },
  astral: { name: 'The Hand', rider: 'Thumb', kart: 5, tint: '#ffe9d0', fwd: ['wand', 'arrow', 'swap'], back: ['decoy', 'trap', 'wall'], says: ['The Hand has come down to race in person.', 'It points at you.', 'Four fingers want their thumb back.'] },
  legend: { name: 'The Tyrant Lizard', rider: 'Pip', kart: 2, tint: '#9adf5a', fwd: ['fire', 'bomb', 'volley'], back: ['tar', 'caltrops', 'wall'], says: ['It has eaten a whole cup of riders before.', 'Its stomach rumbles. Yours does too.', 'Pip would like their mother to lose, please.'] },
};
const bossOf = o => o && o.boss && BOSSES[o.boss];
// the boss joins the back of the grid as one more entry
function bossEntry(o) { const B = bossOf(o); if (!B) return null; const ri = RACERS.findIndex(r => r.id === B.rider); return ri < 0 ? null : { id: BOSS_ID, racer: ri, kart: B.kart % KARTS.length, name: B.name, boss: 1, own: true }; }
function pickBoss(k) { const B = BOSSES[race.boss], R = race, H = R.human, ahead = H && H.prog + H.along / STEP > k.prog + k.along / STEP; const L = (ahead ? B.fwd : B.back).filter(q => ITEMS[q]); k.bossBack = !ahead; return L[Math.random() * L.length | 0] || 'bomb'; }
function bossStart(R) {
  const k = R.karts.find(q => q.id === BOSS_ID); if (!k) return; R.bossK = k; const B = BOSSES[R.boss]; k.boss = 1; k.wgt = 3.2; k.top *= 1.02; k.skill = 1.04; k.bossT = 6; k.bossS = 1.75;
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.3, 32), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .15; k.m.g.add(ring); k.bossRing = ring;
  setTimeout(() => { if (race === R) { hud.toast(`${B.name} has come for the cup`); hud.feed(B.says[0]); } }, 600);
}
function stepBoss(dt) {
  const R = race, k = R.bossK; if (!k || R.state !== 'race' || k.done || !k.own) return; const H = R.human, B = BOSSES[R.boss];
  if (k.spin > .7) k.spin = .7; if (k.trapT > .6) k.trapT = .6; if (k.freeze > .8) k.freeze = .8; // big things shrug sooner
  if (k.bossRing) k.bossRing.material.opacity = .35 + Math.sin(clock * 6) * .2;
  if ((k.bossT -= dt) <= 0 && !k.item && k.spin <= 0) { k.bossT = 5 + Math.random() * 3; k.item = pickBoss(k); k.uses = 1; const back = k.bossBack; useItem(k, back); near3(k, 'roar', .8); if (Math.random() < .5) hud.feed(`${B.name}: ${B.says[1 + (Math.random() * 2 | 0)]}`); }
}
// after the race: did the player finish ahead of it?
function bossResult(R, res) { const B = bossOf(R.o); if (!B || !R.human) return null; const me = res.findIndex(r => r.id === R.human.id), b = res.findIndex(r => r.id === BOSS_ID); return { B, beat: me >= 0 && b >= 0 && me < b && !res[me].out }; }
