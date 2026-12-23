// Turns the packed KayKit models into three.js objects and builds the karts.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V3 = THREE.Vector3;
if (!THREE.BufferGeometry.prototype.applyQuaternion) THREE.BufferGeometry.prototype.applyQuaternion = function (q) { return this.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); };

const bytes = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const TEX = {}, MAT = {}, GEO = {}, CHAR = {}, ICON = {};
const keep = o => (o.userData = { keep: true }, o); // shared between races, never disposed

function geo(id) {
  if (GEO[id]) return GEO[id];
  const m = ASSETS.models[id]; if (!m) throw Error('No model ' + id);
  const p = Float32Array.from(new Int16Array(bytes(m.p).buffer), v => v / 32767 * m.m), n = Float32Array.from(new Int8Array(bytes(m.n).buffer), v => v / 127), u = Float32Array.from(new Uint16Array(bytes(m.u).buffer), v => v / 65535);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i).buffer), 1)); g.computeBoundingSphere();
  return GEO[id] = keep(g);
}
const matOf = id => MAT[ASSETS.models[id].t === 'h' ? 'h' : ASSETS.models[id].t === 'a' ? (/round/.test(id) ? 'Barbarian' : /staff|book/.test(id) ? 'Mage' : /arrow|smoke/.test(id) ? 'Rogue' : /axe/.test(id) ? 'Barbarian' : 'Knight') : ASSETS.models[id].t];
function model(id, s = 1) { const m = new THREE.Mesh(geo(id), matOf(id)); m.scale.setScalar(s); m.castShadow = true; return m; }

// Coloured primitive parts merged into one mesh.
function part(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz)));
  const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function merge(parts) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const L = parts.reduce((s, p) => s + p.attributes[k].array.length, 0), a = new Float32Array(L); let o = 0; for (const p of parts) { a.set(p.attributes[k].array, o); o += p.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  return keep(g);
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, n = 14) => new THREE.SphereGeometry(r, n, n * .7 | 0), tor = (r, t, a = 6.2832) => new THREE.TorusGeometry(r, t, 6, 20, a), cone = (r, h, n = 12) => new THREE.ConeGeometry(r, h, n);

const RACERS = [
  { id: 'Knight', name: 'Sir Alder', title: 'Knight of the Ninth Ditch', color: '#3f6fb5', spd: 3, acc: 3, han: 3, wgt: 3, bio: 'Has fallen in nine ditches and been knighted for the last one.', cry: 'Mind the verge!' },
  { id: 'Barbarian', name: 'Brunna', title: 'Breaker of Axles', color: '#c8542d', spd: 5, acc: 1, han: 2, wgt: 5, bio: 'Wears the bear. The bear did not get a say in it.', cry: 'Through, not around!' },
  { id: 'Mage', name: 'Maelis', title: 'Court Conjuror, dismissed', color: '#8246b0', spd: 3, acc: 4, han: 4, wgt: 1, bio: 'Turned the royal stables into actual stables. Nobody could tell.', cry: 'That was on purpose.' },
  { id: 'Rogue', name: 'Wick', title: 'Candle Thief', color: '#3e8f57', spd: 2, acc: 5, han: 4, wgt: 2, bio: 'Quick out of the gate, quicker out of the window.', cry: 'You will want to check your pockets.' },
  { id: 'Skeleton_Warrior', name: 'Grimbold', title: 'Late of the King\'s Guard', color: '#8c2f39', spd: 4, acc: 2, han: 2, wgt: 5, bio: 'Died at his post. Returned to it. Asked for back pay.', cry: 'I have done this before.' },
  { id: 'Skeleton_Mage', name: 'Morwen', title: 'Reader of Dark Margins', color: '#2d8f9e', spd: 4, acc: 3, han: 4, wgt: 2, bio: 'Reads ahead. Already knows who wins, and is being polite about it.', cry: 'Page forty. You crash.' },
  { id: 'Twins', name: 'Rattle and Roll', title: 'Two heads, one licence', color: '#d19a26', spd: 3, acc: 4, han: 3, wgt: 2, bio: 'One steers left, one steers right. They meet in the middle, usually at speed.', cry: 'After you! No, after you!', mix: { body: 'Skeleton_Minion', twin: 1 } },
  { id: 'Biscuit', name: 'Biscuit', title: 'Good Dog of the Realm', color: '#d57a9c', spd: 2, acc: 5, han: 5, wgt: 1, bio: 'Chased a cart once and caught it. Has been driving ever since.', cry: 'Woof!', mix: { body: 'Barbarian', dog: 1, skin: '#e8b06a', tint: '#ffe9c8' } },
  { id: 'Rogue_Hooded', name: 'Nightjar', title: 'Poacher of the Gloamwood', color: '#47606e', spd: 4, acc: 4, han: 2, wgt: 2, bio: 'Nobody has seen this face and finished ahead of it.', cry: 'Shh.' },
  { id: 'King', name: 'King Osric', title: 'The Impatient', color: '#b98a1e', spd: 5, acc: 2, han: 2, wgt: 4, bio: 'Declared himself the winner in spring. Is here to collect.', cry: 'Make way, that is an order!', mix: { body: 'Knight', head: 'Knight', hat: 'crown', tint: '#ffd98a', noHat: 1 } },
  { id: 'Rosalind', name: 'Dame Rosalind', title: 'Champion of the Lists', color: '#b23a6a', spd: 4, acc: 3, han: 4, wgt: 3, bio: 'Unhorsed forty men in a day, then helped them look for their teeth.', cry: 'Lances up!', mix: { body: 'Knight', head: 'Mage', tint: '#f2b8cf', noHat: 1 } },
  { id: 'Jack', name: 'Old Jack', title: 'Keeper of the Patch', color: '#d9661f', spd: 3, acc: 3, han: 5, wgt: 2, bio: 'Freshly carved every autumn. The expression is always the same.', cry: 'Trick!', mix: { body: 'Skeleton_Rogue', model: 'pumpkin_orange_jackolantern', noHat: 1 } },
  { id: 'Snaggle', name: 'Snaggle', title: 'Goblin of Independent Means', color: '#6f9a2c', spd: 3, acc: 5, han: 3, wgt: 1, bio: 'Built the cart from parts of your cart.', cry: 'Finders keepers!', mix: { body: 'Rogue', head: 'Barbarian', hat: 'ears', skin: '#8fce52', tint: '#d8c89a', noHat: 1 } },
  { id: 'Barley', name: 'Brother Barley', title: 'Cellarer of Saint Odo\'s', color: '#7a5230', spd: 4, acc: 1, han: 3, wgt: 5, bio: 'Took a vow of silence. It was going well until the second corner.', cry: 'Bless this mess!', mix: { body: 'Mage', head: 'Barbarian', tint: '#c9a27a', noHat: 1 } },
];
const KARTS = [
  { name: 'Oak Wagon', blurb: 'Steady all round', spd: 0, acc: 0, han: 0, wgt: 0 },
  { name: 'Barrel Runner', blurb: 'Fast, slow to start', spd: 1, acc: -1, han: 0, wgt: 0 },
  { name: 'Siege Ram', blurb: 'Heavy and hard to shove', spd: 1, acc: 0, han: -1, wgt: 1 },
  { name: 'Royal Chariot', blurb: 'Sharp steering', spd: -1, acc: 0, han: 1, wgt: 0 },
  { name: 'Hay Hauler', blurb: 'Barely notices the grass', spd: -1, acc: 1, han: 0, wgt: 0, rough: 1 },
  { name: 'Cauldron Cart', blurb: 'Iron, round, unstoppable', spd: 1, acc: -2, han: 0, wgt: 2 },
  { name: 'Coffin Coach', blurb: 'One careful owner', spd: 2, acc: -1, han: -1, wgt: 0 },
  { name: 'Feast Table', blurb: 'Quick off the mark, still laid', spd: -1, acc: 2, han: -1, wgt: 1 },
  { name: 'Hobby Horse', blurb: 'Bike. Nimble, tight drifts', spd: 0, acc: 1, han: 1, wgt: -2, bike: 1 },
  { name: 'Wheelwright', blurb: 'Bike. Tall wheel, top speed', spd: 2, acc: -1, han: 0, wgt: -1, bike: 1 },
  { name: 'Boar Chopper', blurb: 'Bike. Tusks first', spd: 1, acc: 0, han: 0, wgt: 0, bike: 1 },
  { name: 'Broom Cycle', blurb: 'Bike. Sweeps the corners', spd: -1, acc: 1, han: 2, wgt: -2, bike: 1 },
  // the truck, won in a secret mission and ridden after a rebirth (freight.js). Nobody else has one
  { name: 'Old Hauler', blurb: 'Truck. Six wheels and a long memory', spd: 1, acc: -1, han: -1, wgt: 2, truck: 1 },
  { name: 'Timber Truck', blurb: 'Truck. Mind the logs', spd: 1, acc: 0, han: -1, wgt: 2, truck: 1 },
  { name: 'Iron Mule', blurb: 'Truck. Does not move over', spd: 1, acc: 0, han: -1, wgt: 3, truck: 1 },
  { name: 'King of the Road', blurb: 'Truck. Number Nine, as she was meant to be', spd: 2, acc: 0, han: -1, wgt: 3, truck: 1 },
], OPENK = 12; // how many of them just anybody may ride
const I_ = (name, desc, o) => ({ name, desc, ...o });
// odds: how often it appears for the leader, the middle and the back of the pack.
const ITEMS = {
  slime: I_('Slime Puddle', 'Drop it behind. Whoever rides in spins out', { odds: [26, 5, 0] }), caltrops: I_('Caltrops', 'Four iron spikes across the road behind you', { odds: [18, 5, 0] }), trap: I_('Bear Trap', 'Holds a cart fast for two seconds', { odds: [14, 5, 0] }), tar: I_('Tar Barrel', 'Leaves a wide, sticky pool', { odds: [14, 6, 0] }), decoy: I_('Cursed Chest', 'Looks like treasure. Is not', { odds: [14, 3, 0] }), wall: I_('Instant Wall', 'Raises a stone wall behind you', { odds: [12, 4, 0] }),
  ward: I_("Knight's Ward", 'Blocks one attack', { odds: [20, 6, 0] }), mirror: I_('Mirror Shield', 'Sends attacks back for eight seconds', { odds: [12, 5, 0] }), phoenix: I_('Phoenix Feather', 'Turns your next crash into a boost', { odds: [10, 6, 2] }), gold: I_('Gold Pouch', 'Three coins at once', { odds: [16, 2, 0] }), magnet: I_('Lodestone', 'Pulls in every coin nearby', { odds: [12, 6, 0] }),
  shield: I_('Bouncing Shield', 'Flies straight and bounces off walls', { odds: [16, 12, 0] }), shield3: I_('Three Shields', 'Three throws', { n: 3, use: 'shield', odds: [2, 8, 0] }), arrow: I_('Seeking Arrow', 'Hunts the rider in front', { odds: [0, 16, 2] }), volley: I_('Crossbow Volley', 'A fan of five bolts', { odds: [2, 10, 2] }), bomb: I_('Black Powder', 'Thrown ahead. Large bang', { odds: [0, 10, 1] }), fire: I_('Dragon Breath', 'A roar of flame in front of you', { odds: [0, 9, 4] }), frost: I_('Frost Orb', 'Freezes riders into sliding blocks', { odds: [2, 9, 2] }),
  gale: I_('Gale Horn', 'Blows everyone near you off line', { odds: [8, 8, 1] }), hook: I_('Grapple Hook', 'Hauls you up to the next rider', { odds: [0, 10, 6] }), swap: I_('Swap Scroll', 'Trade places with the rider in front', { odds: [0, 6, 6] }), wand: I_('Storm Wand', 'Lightning on the rider in front', { odds: [0, 8, 4] }), bubble: I_('Bubble Flask', 'The rider ahead floats off in a bubble', { odds: [0, 8, 5] }), mole: I_('Mole Friend', 'Digs you under everything for a few seconds', { odds: [3, 7, 5] }),
  potion: I_('Swift Potion', 'A burst of speed', { odds: [0, 8, 3] }), potion3: I_('Three Potions', 'Three bursts', { n: 3, use: 'potion', odds: [0, 4, 8] }), boots: I_('Leaping Boots', 'One enormous jump with a glider', { n: 2, odds: [2, 8, 5] }), giant: I_('Giant Draught', 'Grow huge and squash the rest', { odds: [0, 6, 8] }), lance: I_('Jousting Lance', 'Hits whoever you ride into', { odds: [2, 9, 4] }), flail: I_('Whirling Flail', 'A spiked ball circles your cart', { odds: [6, 8, 3] }), ghostly: I_('Ghost Shroud', 'Nothing can touch you, walls included', { odds: [2, 5, 5] }), drum: I_('War Drum', 'You speed up, everyone near you slows', { odds: [2, 7, 4] }), dice: I_("Fool's Dice", 'Two random power-ups at once', { odds: [3, 6, 5] }),
  tornado: I_('Twister Jar', 'A whirlwind weaves up the road ahead and flings carts', { odds: [2,11,6] }),
  vines: I_('Thorn Seeds', 'A thicket springs up behind you, with one gap in it', { odds: [14,6,0] }),
  meteors: I_('Falling Stars', 'Nine burning rocks land around the riders ahead', { odds: [0,7,7] }),
  kraken: I_('Kraken Horn', 'Tentacles burst through the road at the riders ahead', { odds: [0,8,8] }),
  bees: I_('Angry Hive', 'A swarm hunts every rider ahead, one after another', { odds: [2,10,5] }),
  voidorb: I_('Void Orb', 'Opens a hole in the road that drags carts in', { odds: [3,9,5] }),
  tide: I_('Bottled Tide', 'A wall of water sweeps up the road and washes riders back', { odds: [0,8,7] }),
  hex: I_('Blinding Hex', 'Blinds everyone ahead', { odds: [0, 7, 3] }), quake: I_('Earthshaker', 'Topples everyone ahead who is on the ground', { odds: [0, 4, 7] }), hourglass: I_('Hourglass', 'Slows every rival for four seconds', { odds: [0, 3, 8] }), crown: I_("King's Blessing", 'Unstoppable and faster for a while', { odds: [0, 4, 13] }), storm: I_('Wizard Storm', 'Shrinks every rival', { odds: [0, 1, 11] }), stone: I_('Trebuchet Stone', 'Crashes down on first place', { odds: [0, 3, 6] }), ram: I_('Battering Ram', 'Charges through the pack for you', { odds: [0, 1, 13] }),
};
for (const k in ITEMS) { const [a, b, c] = ITEMS[k].odds; ITEMS[k].w = [a, (a + b) / 2, b, b, b, (b + c) / 2, c, c]; }

const WOOD = '#9a6638', WOOD2 = '#7a4c27', DARK = '#4b2f1b', IRON = '#6d7480', GOLD = '#f0b73a';
function wheelGeo(r) {
  if (GEO['wh' + r]) return GEO['wh' + r];
  const P = [part(tor(r, r * .17), DARK, 0, 0, 0, 0, Math.PI / 2), part(tor(r * 1.08, r * .07), IRON, 0, 0, 0, 0, Math.PI / 2), part(cyl(r * .24, r * .24, r * .6, 10), IRON, 0, 0, 0, 0, 0, Math.PI / 2)];
  for (let i = 0; i < 4; i++) P.push(part(box(r * .16, r * 1.9, r * .16), WOOD, 0, 0, 0, i * Math.PI / 4));
  return GEO['wh' + r] = merge(P);
}
// Where each rider sits and what they hold, in cart space. S: top of the seat [y, z]. H, a: the point and axis the steering turns about.
// grip: where the left hand goes, foot: where the left ankle goes (the right side mirrors them). crank: centre of the pedals.
const seatRig = (y, z, o) => ({ S: [y, z], H: [0, y + .5, z + .52], a: [0, .5, -.866], grip: [.3, y + .5, z + .52], foot: [.23, y - .2, z + .3], ...o });
const RIG = [seatRig(1.05, -.6), seatRig(1, -.7), seatRig(1.2, -.75), seatRig(1.04, -.65), seatRig(1.1, -.95), seatRig(1.4, -.45), seatRig(1.02, -.75), seatRig(1.46, -.95),
  seatRig(1.3, -.3, { H: [0, 1.45, .75], a: [0, .857, -.516], grip: [.38, 1.82, .17], foot: [.35, 1.05, -.16] }),
  seatRig(1.35, -.75, { H: [0, 2.42, .74], a: [0, .982, -.186], grip: [.38, 1.87, -.24], crank: [1.05, -.55] }),
  seatRig(1.42, -.35, { H: [0, 1.6, .72], a: [0, .802, -.597], grip: [.42, 1.98, .13], foot: [.4, 1.22, -.13] }),
  seatRig(1.6, -.35, { H: [0, 1.5, .72], a: [0, .857, -.516], grip: [.38, 2.1, .13], crank: [1.3, -.15] }), ...[0, 1, 2, 3].map(() => seatRig(1.3, -.15))];
const rod = (p, q, r, c, r2 = r, n = 8) => { const a = new V3(...p), d = new V3(...q).sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); a.addScaledVector(d, .5); return part(g, c, a.x, a.y, a.z); };
const bench = ({ S: [y, z] }, floor, c, w = 1.2) => [part(box(w, .12, .66), WOOD2, 0, y - .12, z), part(box(w * .9, .09, .58), c, 0, y - .035, z), ...[-1, 1].map(q => part(box(.12, y - floor, .5), WOOD, q * w * .42, (y + floor) / 2 - .08, z))];
const saddle = ([y, z], c) => [part(sph(.3, 14), c, 0, y - .06, z - .06, 0, 0, 0, .95, .3, 1.1), part(sph(.16, 10), c, 0, y - .05, z + .22, 0, 0, 0, .8, .4, 1.5), part(tor(.27, .03), GOLD, 0, y - .09, z - .06, Math.PI / 2, 0, 0, 1, 1.12, 1)];
function bikeParts(type, c, P) { // two wheels, with a frame that really joins them
  P.length = 0; const S = RIG[type].S, lr = f => [f(1), f(-1)], rz = type === 9 ? -1.3 : type === 10 ? -1.2 : -1.25, ry = type === 9 ? .42 : .62, ax = type === 9 ? .16 : .21;
  P.push(rod([-ax - .05, ry, rz], [ax + .05, ry, rz], .06, IRON));
  if (type === 8) P.push(part(cyl(.25, .23, 1.3, 14), WOOD, 0, 1, -.25, Math.PI / 2), part(sph(.25, 14), WOOD, 0, 1, .4), part(sph(.23, 14), WOOD, 0, 1, -.9), part(tor(.255, .035), c, 0, 1, .12), part(tor(.25, .035), c, 0, 1, -.65), rod([0, 1.08, .3], [0, 1.45, .72], .14, WOOD, .1), ...lr(q => rod([q * ax, ry, rz], [q * .17, 1, -.62], .06, WOOD2)), ...lr(q => rod([q * .2, .9, -.16], [q * .5, .9, -.16], .05, IRON)), rod([0, 1.1, -1], [0, .85, -1.75], .12, '#efe1c0', .02), rod([0, 1.12, -1], [0, 1.2, -1.5], .1, '#efe1c0', .05), ...saddle(S, c));
  if (type === 9) { const C = [[0, 2.42, .74], [0, 2.36, .3], [0, 2.02, -.08], [0, 1.5, -.26], [0, 1.06, -.46], [0, .82, -.9], [0, .62, -1.1]]; C.slice(1).forEach((p, i) => P.push(rod(C[i], p, .07, c), part(sph(.072, 8), c, ...p))); P.push(...lr(q => rod([q * ax, ry, rz], [0, .64, -1.06], .05, c)), rod([0, .95, -.7], [0, 1.27, -.78], .06, IRON), ...[0, 1, 2].map(i => part(tor(.11, .02), IRON, 0, 1.08 + i * .06, -.74, Math.PI / 2)), part(cyl(.09, .09, .34, 12), IRON, 0, 1.05, -.55, 0, 0, Math.PI / 2), ...lr(q => rod([q * .1, 1.05 + q * .05, -.55], [q * .1, .42 + q * .05, -1.3], .018, IRON)), ...saddle(S, c), part(box(.55, .4, .4), WOOD, 0, 1.02, -1.4), part(box(.6, .06, .45), WOOD2, 0, 1.24, -1.4), rod([0, .6, -1.15], [0, .85, -1.4], .05, IRON)); }
  if (type === 10) P.push(part(sph(1, 18), '#6b4630', 0, 1.02, -.12, 0, 0, 0, .33, .38, .86), rod([0, 1.12, .4], [0, 1.6, .7], .24, '#7d543a', .15), ...lr(q => rod([q * ax, ry, rz], [q * .22, .95, -.5], .07, IRON)), ...lr(q => rod([q * .22, .8, .3], [q * .2, .95, -.5], .05, IRON)), ...lr(q => rod([q * .24, 1.04, -.12], [q * .56, 1.04, -.12], .05, IRON)), ...lr(q => rod([q * .34, .72, .25], [q * .38, .72, -1.1], .085, '#9aa1ad')), ...lr(q => rod([q * .38, .72, -1.1], [q * .42, .92, -1.75], .085, GOLD, .13)), ...lr(q => rod([q * .22, .95, -.72], [q * .22, 1.95, -.92], .04, IRON)), part(box(.5, .55, .1), c, 0, 1.75, -.87, -.2), ...saddle(S, c), ...[-.2, .05, .3, .55].map((z, i) => part(cone(.07, .26, 5), '#2b1a12', 0, 1.42 + i * .07, z + .25, -.4)));
  if (type === 11) P.push(rod([0, 1.44, -1.75], [0, 1.52, .9], .085, WOOD), part(new THREE.CylinderGeometry(.13, .46, 1.05, 14), '#d9b24a', 0, 1.42, -2.2, Math.PI / 2), part(new THREE.CylinderGeometry(.17, .22, .16, 14), c, 0, 1.43, -1.82, Math.PI / 2), part(new THREE.CylinderGeometry(.27, .3, .09, 14), c, 0, 1.42, -2.1, Math.PI / 2), rod([0, 1.48, .68], [0, .92, -.05], .06, c), rod([0, .92, -.05], [0, 1.5, -.5], .06, c), ...lr(q => rod([q * ax, ry, rz], [0, .92, -.05], .05, WOOD2)), ...lr(q => rod([q * ax, ry, rz], [0, 1.47, -.78], .05, WOOD2)), rod([0, .92, -.05], [0, 1.3, -.15], .06, IRON), part(cyl(.09, .09, .34, 12), IRON, 0, 1.3, -.15, 0, 0, Math.PI / 2), ...saddle(S, c));
}
function steerGeo(type, c) { // the part that turns in the rider's hands. On a bike it carries the fork too
  const key = 'steer' + type + c; if (GEO[key]) return GEO[key]; const { H, a, grip: [gx, gy, gz] } = RIG[type], P = [], lr = f => [f(1), f(-1)];
  if (!KARTS[type].bike) { const q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...a)), on = g => { g.applyQuaternion(q); return g.translate(...H); }, rim = [WOOD2, WOOD2, IRON, GOLD, WOOD2, '#565c68', 0, 0][type] || IRON;
    if (type === 6) P.push(rod([-gx - .06, H[1], H[2]], [gx + .06, H[1], H[2]], .045, '#efe6cf'), ...[-1, 1].flatMap(s => [part(sph(.075, 8), '#efe6cf', s * (gx + .1), H[1] + .05, H[2]), part(sph(.075, 8), '#efe6cf', s * (gx + .1), H[1] - .05, H[2])]), part(sph(.12, 10), '#efe6cf', 0, H[1], H[2]));
    else if (type === 7) P.push(part(on(new THREE.CylinderGeometry(.33, .22, .07, 20).rotateX(Math.PI / 2)), '#dfe3ea'), part(on(tor(.31, .03)), GOLD), part(on(tor(.2, .012)), '#aab2be'));
    else P.push(part(on(tor(gx, .045)), rim), ...[0, 1, 2].map(i => part(on(box(.05, gx * 2, .04).rotateZ(i * Math.PI / 3)), WOOD)), part(on(sph(.085, 10)), c), ...(type === 4 || type === 0 ? [0, 1, 2, 3, 4, 5].map(i => part(on(cyl(.025, .025, .12, 6).translate(0, gx + .09, 0).rotateZ(i * Math.PI / 3)), WOOD2)) : [])); }
  else { const [fy, fz, fx] = [[.62, 1.25, .21], [1.05, 1, .37], [.62, 1.45, .21], [.62, 1.25, .21]][type - 8], mid = [[.3, 1.86, .55], [.42, 2.3, .22], [.36, 2.08, .5], [.3, 2.06, .52]][type - 8];
    P.push(...lr(q => rod([q * fx, fy, fz], [q * .11, H[1], H[2]], .055, type === 10 ? '#9aa1ad' : type === 9 ? c : WOOD2)), rod([-fx - .04, fy, fz], [fx + .04, fy, fz], .06, IRON), rod([-.15, H[1], H[2]], [.15, H[1], H[2]], .075, IRON), ...lr(q => rod([q * .08, H[1], H[2]], [q * mid[0], mid[1], mid[2]], .04, IRON)), ...lr(q => part(sph(.042, 8), IRON, q * mid[0], mid[1], mid[2])), ...lr(q => rod([q * mid[0], mid[1], mid[2]], [q * gx, gy, gz], .04, IRON)), ...lr(q => rod([q * lerp(mid[0], gx, .6), lerp(mid[1], gy, .6), lerp(mid[2], gz, .6)], [q * gx, gy - .01, gz - .08], .058, DARK)));
    if (type === 8) P.push(rod([0, 1.42, .74], [0, 2.1, 1.02], .17, c, .14), part(box(.28, .34, .46), c, 0, 2.16, 1.14, .2), part(box(.24, .26, .4), c, 0, 2.06, 1.46, .32), part(box(.26, .12, .12), '#efe1c0', 0, 1.97, 1.64, .32), ...lr(q => part(cone(.07, .26, 5), c, q * .1, 2.44, 1.02)), ...lr(q => part(sph(.05, 8), '#1a1210', q * .145, 2.22, 1.24)), ...[0, 1, 2, 3, 4].map(i => part(box(.09, .24, .18), '#efe1c0', 0, 2.36 - i * .17, .92 - i * .075, .4)), part(tor(.17, .022), GOLD, 0, 2.06, 1.46, .32));
    if (type === 9) P.push(part(sph(.13, 10), GOLD, 0, 2.5, .86), part(cone(.12, .2, 10), GOLD, .3, 2.42, .5, -1.2));
    if (type === 10) P.push(part(sph(.37, 16), '#7d543a', 0, 1.68, 1.08, 0, 0, 0, .95, .92, 1.05), part(cyl(.17, .21, .3, 12), '#c98f7a', 0, 1.6, 1.5, Math.PI / 2), ...lr(q => part(sph(.035, 6), '#4a2a22', q * .07, 1.62, 1.66)), ...lr(q => part(sph(.05, 8), '#ffd24a', q * .2, 1.82, 1.36)), ...lr(q => part(cone(.065, .42, 6), '#fff2d8', q * .25, 1.68, 1.5, .35, 0, -q * .35)), ...lr(q => part(cone(.11, .28, 5), '#6b4630', q * .25, 2.05, 1, 0, 0, -q * .4)));
    if (type === 11) P.push(rod([0, 1.55, .78], [0, 1.62, 1.12], .03, IRON), part(cyl(.13, .13, .22, 8), '#ffcf5a', 0, 1.44, 1.14), part(cone(.17, .14, 8), IRON, 0, 1.6, 1.14), part(cyl(.15, .15, .04, 8), IRON, 0, 1.32, 1.14)); }
  return GEO[key] = merge(P);
}
const crankGeo = () => GEO.crank || (GEO.crank = merge([1, -1].flatMap(q => [part(box(.05, .2, .06), IRON, q * .18, q * .05, 0), rod([q * .17, q * .1, 0], [q * .4, q * .1, 0], .03, IRON), part(box(.17, .05, .17), WOOD2, q * .31, q * .1, 0)]).concat(part(cyl(.13, .13, .03, 14), GOLD, .12, 0, 0, 0, 0, Math.PI / 2))));
function truckParts(s, c, c2, P) { // a cab at the front, a long bed behind, and a little more of everything each time she grows
  const TRIM = [WOOD2, IRON, IRON, GOLD][s], SIDE = [WOOD, WOOD, '#565c68', c][s], z0 = -2.75, z1 = -.72;
  P.push(part(cyl(.07, .07, 2.5), IRON, 0, .55, -2.25, 0, 0, Math.PI / 2), part(box(1.3, .2, 4.9), IRON, 0, .62, -.25), part(box(1.75, .16, 1.5), WOOD2, 0, .74, .05), part(box(1.5, .72, 1.45), c, 0, 1.1, 1.52), part(box(1.6, .1, 1.5), TRIM, 0, 1.5, 1.52), part(box(1.3, .56, .1), '#2a2420', 0, 1.08, 2.27), ...[-.48, -.24, 0, .24, .48].map(x => part(box(.08, .56, .1), s > 1 ? GOLD : IRON, x, 1.08, 2.34)), part(box(2, .2, .22), IRON, 0, .62, 2.36), ...bench(RIG[12], .8, c2, 1.3), part(box(1.8, 1, .14), c, 0, 1.4, -.6));
  for (const q of [-1, 1]) { P.push(part(box(.12, .56, 1.35), c, q * .88, 1.05, .1), part(box(.16, .1, 1.4), TRIM, q * .88, 1.36, .1), part(sph(.17, 10), '#ffe27a', q * .82, 1.2, 2.3), part(tor(.18, .04), GOLD, q * .82, 1.2, 2.33), part(cyl(.1, .13, 1.5 + s * .2, 10), IRON, q * .98, 1.75 + s * .1, -.74), part(tor(.11, .04), GOLD, q * .98, 2.45 + s * .2, -.74, Math.PI / 2)); // lamps and chimneys
    P.push(part(box(.1, s === 2 ? .55 : .14, z1 - z0), SIDE, q * .98, s === 2 ? 1.2 : 1.42, (z0 + z1) / 2), part(box(.12, .12, z1 - z0), s === 3 ? GOLD : SIDE, q * .98, 1.12, (z0 + z1) / 2)); for (let i = 0; i < 4; i++) P.push(part(box(.14, .56, .14), TRIM, q * .98, 1.2, z0 + .1 + i * .6)); }
  P.push(part(box(2, .14, z1 - z0), WOOD, 0, .9, (z0 + z1) / 2), part(box(2.05, .55, .1), SIDE, 0, 1.2, z0), part(box(2.1, .1, .16), TRIM, 0, 1.48, z0));
  if (s === 1) for (const [x, y] of [[-.5, 1.18], [.05, 1.18], [.55, 1.18], [-.22, 1.5], [.3, 1.5]]) P.push(part(cyl(.24, .24, 1.75, 10), '#8a5a30', x, y, -1.75, Math.PI / 2), part(cyl(.2, .2, 1.8, 10), '#e0b878', x, y, -1.75, Math.PI / 2));
  if (s === 2) { P.push(part(box(1.5, .1, 1.2), IRON, 0, 1.56, 1.5)); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) P.push(part(sph(.05, 6), '#d8d8e0', q * 1.05, 1.36, z0 + .2 + i * .33), part(sph(.05, 6), '#d8d8e0', q * .62, 1.62, 1 + i * .2)); P.push(...[-1, 1].map(q => rod([q * .75, .6, 2.45], [q * .5, 1.35, 2.5], .06, '#d8d8e0')), rod([-.6, 1.3, 2.5], [.6, 1.3, 2.5], .06, '#d8d8e0')); }
  if (s === 3) P.push(part(cyl(.2, .24, .16, 10), GOLD, 0, 1.62, 2), ...[0, 1, 2, 3, 4].map(i => part(cone(.05, .2, 5), GOLD, Math.sin(i * 1.257) * .18, 1.8, 2 + Math.cos(i * 1.257) * .18)), part(new THREE.CylinderGeometry(.97, .97, 1.5, 18, 1, true, -Math.PI / 2, Math.PI).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), '#f4e6c4', 0, 1.45, -1.8), ...[-2.5, -1.8, -1.1].map(z => part(tor(.98, .05, Math.PI), c, 0, 1.45, z)));
}
function bodyGeo(type, c) {
  const key = 'body' + type + c; if (GEO[key]) return GEO[key];
  const P = [], c2 = new THREE.Color(c).multiplyScalar(.7).getStyle();
  P.push(part(cyl(.07, .07, 2.5), IRON, 0, .5, 1.15, 0, 0, Math.PI / 2), part(cyl(.07, .07, 2.5), IRON, 0, .55, -1.05, 0, 0, Math.PI / 2));
  if (type === 0) {
    for (let i = -2; i <= 2; i++) P.push(part(box(.34, .16, 3.3), i % 2 ? WOOD : WOOD2, i * .35, .62, 0));
    for (const s of [-1, 1]) { P.push(part(box(.12, .5, 2.9), c, s * .92, .95, -.1), part(box(.16, .1, 3), GOLD, s * .92, 1.22, -.1)); for (const z of [-1.3, 0, 1.1]) P.push(part(box(.18, .7, .14), WOOD2, s * .96, .9, z)); }
    P.push(part(box(1.9, .55, .12), c, 0, .95, 1.55), part(box(1.9, .9, .12), c2, 0, 1.1, -1.55), ...bench(RIG[0], .7, c2));
  } else if (type === 1) {
    P.push(part(new THREE.CylinderGeometry(.6, .8, 1.5, 18), WOOD, 0, .95, 1, Math.PI / 2), part(new THREE.CylinderGeometry(.8, .72, 1.9, 18, 1, true, -Math.PI / 2, Math.PI), WOOD, 0, .95, -.7, Math.PI / 2), part(new THREE.CylinderGeometry(.72, .72, .08, 18, 1, false, -Math.PI / 2, Math.PI), WOOD2, 0, .95, -1.63, Math.PI / 2), ...[-1, 1].map(q => part(box(.12, .1, 1.9), c, q * .78, .96, -.7)), ...bench(RIG[1], .5, c2, .95));
    for (const [z, r] of [[.35, .79], [1.1, .7]]) P.push(part(tor(r, .06), IRON, 0, .95, z)); P.push(part(tor(.62, .06), c, 0, .95, 1.7), part(cone(.56, .5, 16), c, 0, .95, 2, Math.PI / 2));
    P.push(part(box(1.1, .95, .14), c, 0, 1.4, -1.2, -.15), part(box(1.2, .1, .2), GOLD, 0, 1.88, -1.27, -.15));
  } else if (type === 2) {
    P.push(part(box(1.8, .35, 3), WOOD2, 0, .68, -.15), part(cyl(.34, .34, 2.6, 12), WOOD, 0, .95, 1.3, Math.PI / 2), ...bench(RIG[2], .85, c2), part(cyl(.42, .36, .6, 8), IRON, 0, .95, 2.5, Math.PI / 2), part(cone(.42, .55, 8), IRON, 0, .95, 3.05, Math.PI / 2));
    for (const s of [-1, 1]) { P.push(part(box(.2, .7, 2.6), WOOD, s * .95, 1, -.2)); for (const z of [-1.1, -.3, .5]) P.push(part(cone(.15, .4, 6), IRON, s * 1.15, 1.05, z, 0, 0, -s * Math.PI / 2)); P.push(part(box(.24, .16, 2.7), c, s * .95, 1.38, -.2)); }
    P.push(part(box(1.9, 1, .16), c, 0, 1.2, -1.6));
  } else if (type === 3) {
    P.push(part(box(1.5, .14, 2.6), WOOD2, 0, .62, -.1), part(new THREE.CylinderGeometry(1, .82, 1, 18, 1, true, -Math.PI * .52, Math.PI * 1.04), c, 0, 1.1, .45, 0, 0, 0, .98, 1, 1.2), part(tor(1, .07, Math.PI * 1.04), GOLD, 0, 1.6, .45, Math.PI / 2, 0, -.06, .98, 1.2, 1));
    P.push(part(sph(.26), GOLD, 0, 1.2, 1.72), ...bench(RIG[3], .69, c2), part(box(1.75, 1, .14), c, 0, 1.1, -1.35), part(box(1.85, .12, .2), GOLD, 0, 1.62, -1.35)); for (const s of [-1, 1]) P.push(part(box(.1, .75, 1.8), c2, s * .9, 1, -.45), part(sph(.15, 8), GOLD, s * .9, 1.75, -1.35));
  }
  if (type === 4) { P.push(part(box(1.7, .16, 3.4), WOOD2, 0, .66, 0), part(cyl(.75, .75, 1.6, 14), '#d9b24a', 0, 1.25, 1, 0, 0, Math.PI / 2), part(tor(.76, .05), WOOD2, .4, 1.25, 1, 0, Math.PI / 2), part(tor(.76, .05), WOOD2, -.4, 1.25, 1, 0, Math.PI / 2), part(box(1.5, .38, .95), '#e3c15c', 0, .9, -1), part(box(1.5, .95, .36), '#d9b24a', 0, 1.2, -1.6), ...[-.45, .45].flatMap(x => [part(box(.07, .4, .97), WOOD2, x, .9, -1), part(box(.07, .97, .38), WOOD2, x, 1.2, -1.6)])); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.push(part(box(.1, .14, 3.3), i === 1 ? c : WOOD, s * .9, .85 + i * .25, 0)); }
  if (type === 5) { P.push(part(new THREE.SphereGeometry(1.15, 18, 10, 0, 6.283, Math.PI * .42, Math.PI * .58), '#3b3f48', 0, 1.35, 0, 0, 0, 0, 1, .95, 1.25), part(tor(1.13, .12), '#565c68', 0, 1.62, 0, Math.PI / 2, 0, 0, 1, 1.25, 1), part(box(1.3, .14, 2.6), WOOD2, 0, .55, 0), part(cyl(1.08, 1.08, .06, 22), '#b5732e', 0, 1.12, 0, 0, 0, 0, 1, 1, 1.22), part(box(1.9, .12, .6), WOOD2, 0, RIG[5].S[0] - .08, RIG[5].S[1]), part(box(1, .08, .5), c, 0, RIG[5].S[0] - .02, RIG[5].S[1]), part(box(1, .7, .1), WOOD, 0, 1.68, -1.02, -.12), part(box(1.1, .1, .16), c, 0, 2.05, -1.07, -.12)); for (const s of [-1, 1]) P.push(part(tor(.28, .07), '#565c68', s * 1.25, 1.4, 0, 0, Math.PI / 2)); for (const [x, z, r] of [[.35, .75, .2], [-.4, .9, .16], [0, 1.02, .13], [.6, .25, .14]]) P.push(part(sph(r, 8), z > .8 ? '#e0622e' : '#7fae3a', x, 1.17, z)); }
  if (type === 6) { P.push(part(box(1.5, .14, 3), WOOD2, 0, .6, 0), part(box(1.5, .7, 1.7), '#3d2a3a', 0, 1, .85), part(box(1.62, .14, 1.8), c, 0, 1.4, .85), part(box(.16, .1, 1.2), GOLD, 0, 1.49, .85), part(box(.7, .1, .16), GOLD, 0, 1.49, 1.15), part(box(1.6, 1.2, .14), '#3d2a3a', 0, 1.3, -1.4), ...bench(RIG[6], .67, c2)); for (const s of [-1, 1]) P.push(part(box(.12, .55, 2.9), '#3d2a3a', s * .8, .95, 0), part(box(.16, .09, 3), GOLD, s * .8, 1.25, 0), part(cyl(.07, .07, 1.1, 8), '#efe6cf', s * .75, 2.3, -1.4), part(cone(.09, .25, 6), '#ffae34', s * .75, 2.98, -1.4)); }
  if (type === 7) { P.push(part(box(1.9, .16, 3.4), WOOD, 0, 1.02, 0), part(box(1.5, .03, 3.46), c, 0, 1.12, 0)); for (const s of [-1, 1]) for (const z of [-1.3, 1.3]) P.push(part(box(.18, .7, .18), WOOD2, s * .8, .68, z)); P.push(part(cyl(.42, .34, .08, 14), '#dfe3ea', .1, 1.18, 1), part(sph(.3, 10), '#b5622e', .1, 1.38, 1, 0, 0, 0, 1.3, .8, 1), part(cyl(.14, .12, .4, 8), IRON, -.65, 1.34, .7), part(cone(.3, .3, 3), '#f2c53d', .68, 1.28, .5, Math.PI / 2), part(box(1, .1, .72), WOOD, 0, RIG[7].S[0] - .1, -.95), part(box(.9, .08, .62), c, 0, RIG[7].S[0] - .03, -.95), part(box(1, .95, .1), WOOD2, 0, 1.9, -1.36, -.1), part(box(1.1, .12, .16), GOLD, 0, 2.4, -1.41, -.1), ...[[-.42, -.65], [.42, -.65], [-.42, -1.27], [.42, -1.27]].map(([x, z]) => part(box(.1, .34, .1), WOOD2, x, 1.24, z))); }
  if (KARTS[type].truck) truckParts(type - 12, c, c2, P); if (KARTS[type].bike) bikeParts(type, c, P);
  else { const { H, a } = RIG[type]; P.push(rod(H, [0, H[1] - a[1] * .85, H[2] - a[2] * .85], .05, IRON)); } // steering column
  return GEO[key] = merge(P);
}
const WHEELS = ki => KARTS[ki].truck ? [[-1.2, 1.5, .58], [1.2, 1.5, .58], [-1.18, -1.05, .56], [1.18, -1.05, .56], [-1.18, -2.25, .56], [1.18, -2.25, .56]] : KARTS[ki].bike ? (ki === 9 ? [[0, 1, 1.05], [0, -1.3, .42]] : ki === 10 ? [[0, 1.45, .62], [0, -1.2, .62]] : [[0, 1.25, .62], [0, -1.25, .62]]) : [[-1.15, 1.15, .5], [1.15, 1.15, .5], [-1.15, -1.05, .58], [1.15, -1.05, .58]];
// Where a part can be fixed to a body: rays are shot at the real shape, so an upgrade sits on the wood of every cart and not in the air beside it.
const MOUNTS = {}; function mountOf(ki) {
  if (MOUNTS[ki]) return MOUNTS[ki]; const [sy, sz] = RIG[ki].S, W = WHEELS(ki), rw = W[W.length - 1], fw = W[0], base = { bike: !!KARTS[ki].bike, truck: !!KARTS[ki].truck, sy, sz, rear: [rw[1], rw[2]], fore: [fw[1], fw[2]], wing: [sy + .62, sz - .52] };
  if (base.bike) return MOUNTS[ki] = { ...base, back: () => -1.5, end: -1.5, front: () => fw[1] + fw[2] + .1, side: () => .3, flank: () => [.3, 1], top: () => 1.1 };
  const m = new THREE.Mesh(bodyGeo(ki, '#888888'), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), hit = (x, y, z, dx, dy, dz) => { rc.set(new V3(x, y, z), new V3(dx, dy, dz)); const h = rc.intersectObject(m)[0]; return h ? h.point : null; }, many = (L, f, g) => { const q = L.map(f).filter(Boolean).map(g); return q; };
  const back = y => { const q = many([0, .35, -.35], x => hit(x, y, -7, 0, 0, 1), p => p.z).filter(z => z < -.4); return q.length ? Math.min(...q) : null; }, end = Math.min(-1.2, ...[.65, .8, .95, 1.1].map(back).filter(z => z !== null)), front = y => { const q = many([0, .3, -.3], x => hit(x, y, 7, 0, 0, -1), p => p.z).filter(z => z > .3); return q.length ? Math.max(...q) : 1.4; }, side = (y, z) => { const p = hit(5, y, z, -1, 0, 0); return p && p.x > .4 ? p.x : null; };
  return MOUNTS[ki] = { ...base, end, back: y => { const z = back(y); return z === null ? end : z; }, front, side: (y, z) => side(y, z) || .8, flank: z => { for (const y of [1.2, 1.08, .96, .84, .72, .62]) { const x = side(y, z); if (x) return [x, y]; } return [.75, .7]; }, top: (x, z) => { const p = hit(x, 5, z, 0, -1, 0); return p ? p.y : 1; } };
}
function cartShell(ki, c, ws = 0) { // body, steering, pedals and wheels, with nobody aboard
  const inner = new THREE.Group(), mesh = (g, p) => { const m = new THREE.Mesh(g, MAT.vc); m.castShadow = true; p.add(m); return m; }, st = new THREE.Group(), wheels = [], bike = KARTS[ki].bike, q = RIG[ki]; let crank = null;
  mesh(bodyGeo(ki, c), inner); st.matrixAutoUpdate = false; mesh(steerGeo(ki, c), st); inner.add(st); if (q.crank) { crank = mesh(crankGeo(), inner); crank.position.set(0, ...q.crank); }
  for (const [x, z, R] of WHEELS(ki)) { const w = new THREE.Group(); w.m = mesh(ws ? fancyWheel(R, ws) : wheelGeo(R), w); w.position.set(x, R, z); w.front = z > 0 && !bike; w.r = R; (bike && z > 0 ? st : inner).add(w); wheels.push(w); }
  return { inner, st, crank, wheels };
}
function makeKart(ri, ki, look) {
  look = cleanLook(look); const r = RACERS[ri], paint = look[1] ? WARES.paint[look[1]][2] : r.color, g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); g.rotation.order = 'YXZ';
  const shell = cartShell(ki, paint, look[2]), wheels = shell.wheels; while (shell.inner.children.length) inner.add(shell.inner.children[0]);
  // pennant so each rider is easy to spot
  const pole = new THREE.Mesh(GEO.pole || (GEO.pole = merge([part(cyl(.035, .035, 2.6, 6), DARK, 0, 1.3, 0)])), MAT.vc); const px = KARTS[ki].bike ? .27 : .85, pz = ki === 9 ? -1.3 : ki === 10 ? -1.2 : KARTS[ki].bike ? -1.25 : -1.45, py = ki === 9 ? .42 : KARTS[ki].bike ? .62 : .8; pole.position.set(px, py, pz); inner.add(pole);
  const fk = 'flag' + r.color, flag = look[3] ? flagMesh(look[3], paint) : new THREE.Mesh(GEO[fk] || (GEO[fk] = merge([part(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, .5, 0, 0, -.2, 0, 0, .15, -1.15]), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0]), 3)), r.color)])), MAT.vc); flag.position.set(px, py + 2.1, pz - .02); inner.add(flag);
  const drv = seatRider(driver(ri, look[0]), RIG[ki], inner, shell, KARTS[ki].bike);
  return { g, inner, wheels, flag, play: drv.play, pose: drv.pose, drv: drv.obj, paint };
}
// ---------- riders in the saddle
// The sitting clip is only the start. Each frame the body leans, the hands go to the bars and the feet to the pegs,
// and hits, throws, tricks and flights take over for a moment.
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _e = new THREE.Euler(), UP = new V3(0, 1, 0);
function seatRider(D, rig, inner, shell, bike) {
  const o = D.obj, SC = 1.15, [sy, sz] = rig.S, B = {}, T = new V3(), a = new V3(), b = new V3(), c = new V3(), n = new V3(), b2 = new V3(), axis = new V3(...rig.a); inner.add(o); o.scale.setScalar(SC); o.position.set(0, sy - .43 * SC, sz + .4 * SC); o.traverse(q => { if (!B[q.name]) B[q.name] = q; if (/_Cape$/.test(q.name) && !q.isSkinnedMesh) B.cape = q; });
  const used = ['hips', 'spine', 'head', ...['l', 'r'].flatMap(s => ['upperarm' + s, 'lowerarm' + s, 'upperleg' + s, 'lowerleg' + s, 'foot' + s])].map(k => B[k]), raw = used.map(q => ({ q: q.quaternion.clone(), p: q.position.clone() })), capeQ = B.cape && B.cape.quaternion.clone();
  const pos = (q, out) => { _m1.compose(q.position, q.quaternion, q.scale); for (let p = q.parent; p && p !== inner; p = p.parent) _m1.premultiply(_m2.compose(p.position, p.quaternion, p.scale)); return out.setFromMatrixPosition(_m1); };
  const rot = (q, out) => { out.copy(q.quaternion); for (let p = q.parent; p && p !== inner; p = p.parent) out.premultiply(p.quaternion); return out; };
  const turn = (q, by) => { rot(q.parent, _q2); q.quaternion.premultiply(_q3.copy(_q2).invert().multiply(by).multiply(_q2)); }, euler = (q, x, y, z) => turn(q, _q1.setFromEuler(_e.set(x, y, z)));
  const reach = (U, L, E, t, px, py, pz) => { // two bones and a target
    pos(U, a); pos(L, b); pos(E, c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c); n.copy(t).sub(a); const d = clamp(n.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .995); n.normalize(); T.copy(a).addScaledVector(n, d); const k = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); b2.set(px, py, pz); b2.addScaledVector(n, -b2.dot(n)).normalize().multiplyScalar(Math.sqrt(1 - k * k) * l1).addScaledVector(n, k * l1).add(a);
    turn(U, _q1.setFromUnitVectors(b.sub(a).normalize(), n.copy(b2).sub(a).normalize())); pos(L, b); pos(E, c); turn(L, _q1.setFromUnitVectors(c.sub(b).normalize(), n.copy(T).sub(b).normalize())); };
  const hand = { l: new V3(rig.grip[0], rig.grip[1], rig.grip[2]), r: new V3(-rig.grip[0], rig.grip[1], rig.grip[2]) }, foot = { l: new V3(), r: new V3() }, want = new V3(), fq = new THREE.Quaternion();
  let cheer = false, first = true, t = Math.random() * 9, sa = 0, lean = 0, nod = 0, sp = 0, sv = 0, py = null, pv = 0, thr = 0, had = null, cr = 0, gl = 0, gt = 2 + Math.random() * 6, gs = 1, lift = 0, yaw = 0, hk = null, hm = null;
  const play = k => { cheer = k === 'Cheer'; };
  const pose = (k, dt) => {
    if (k.freeze > 0) return; t += dt; used.forEach((q, i) => { q.quaternion.copy(raw[i].q); q.position.copy(raw[i].p); }); D.mixer.update(dt); used.forEach((q, i) => { raw[i].q.copy(q.quaternion); raw[i].p.copy(q.position); });
    const E = r => first ? 1 : 1 - Math.exp(-r * dt), st = k.steer || 0, dir = k.dir || 0, v = k.v || 0, fast = clamp(v / 45, 0, 1.4), hurt = k.spin > 0 || k.held > 0 || k.fall > 0, fly = k.shot && !(k.shot.load > 0), tp = k.tpose && k.tpose[1] > .06 && k.tpose[1] < .88 && !hurt ? k.tpose[0] : -1, up = cheer || (k.trick > 0 && !k.tpose) || fly;
    const hn = k.rig && !k.out ? heldOf(k) : null; if (hn !== hk) { if (hm) inner.remove(hm); hk = hn; hm = hn ? heldMesh(hn) : null; if (hm) { hm.g = 0; inner.add(hm); } }
    const key = k.item ? k.item + (k.uses || 0) : hn; if (had && key !== had && (!k.item || had.startsWith(k.item))) thr = .5; had = key; thr = Math.max(0, thr - dt);
    // steering
    const cnt = dir ? -st * .2 + dir * .5 : -st * .4; sa = lerp(sa, bike ? clamp(cnt * .7, -.3, .3) : clamp(cnt * 1.6, -.8, .8), E(13)); shell.st.matrix.makeRotationAxis(axis, sa); shell.st.matrix.setPosition(0, 0, 0); want.set(...rig.H); T.copy(want).applyMatrix4(shell.st.matrix); shell.st.matrix.setPosition(want.sub(T)); shell.st.matrixWorldNeedsUpdate = true;
    if (shell.crank) { cr += Math.min(v * .3, 11) * dt; shell.crank.rotation.x = cr; }
    // the body sways on a spring when the road kicks
    if (dt > 0) { const y = k.y || 0, vy = py === null ? 0 : clamp((y - py) / dt, -30, 30); sv += (-160 * sp - 13 * sv - clamp(vy - pv, -9, 9) * 5) * Math.min(dt, .033); sp = clamp(sp + sv * Math.min(dt, .033), -.35, .35); py = y; pv = vy; }
    lift = lerp(lift, up && !cheer ? .1 : k.ground === false ? .07 : 0, E(8)); B.hips.position.y += lift + Math.max(0, -sp) * .12 + (cheer ? Math.abs(Math.sin(t * 7)) * .07 : 0);
    lean = lerp(lean, st * (bike ? .14 : .2) + dir * (bike ? .12 : .24), E(9)); nod = lerp(nod, (bike ? .2 : .1) + (k.boost > 0 ? -.2 : 0) + (k.ground === false ? -.1 : 0) + fast * .07 + (k.done && !cheer ? .25 : 0) - (up ? .15 : 0) + (tp === 0 ? .55 : tp === 3 ? -.25 : 0), E(tp >= 0 ? 16 : 7));
    euler(B.spine, nod + sp * .9 + (bike && v > 5 ? Math.sin(cr * 2) * .015 : 0), -st * .12 - dir * .12 + (hurt ? Math.sin(t * 15) * .3 : 0), lean + (hurt ? Math.sin(t * 13) * .25 : 0) + (shell.crank ? Math.sin(cr) * .04 : 0));
    gt -= dt; if (gt < 0) { if (gl) { gl = 0; gt = 4 + Math.random() * 7; } else if (v > 15 && Math.abs(st) < .3 && !dir) { gl = 1; gs = -gs; gt = .7; } else gt = 1; } // a look over the shoulder
    yaw = lerp(yaw, hurt ? Math.sin(t * 19) * .5 : gl ? gs * 1.05 : -st * .38 - dir * .2, E(10)); euler(B.head, -nod * .8 - sp * .5 + (k.done && !cheer ? .3 : 0) - (fly ? .15 : 0), yaw, -lean * .7);
    // hands
    for (const s of ['l', 'r']) { const q = s === 'l' ? 1 : -1;
      if (tp === 0) want.set(q * .42, sy + .62, sz + .62); // tucked tight
      else if ((tp === 1 || tp === 2) && q === (tp === 1 ? 1 : -1)) want.set(q * 1.35, sy + 1.75, sz - .15); // one arm flung out
      else if (tp === 3) want.set(q * 1.4, sy + 1.15, sz + .15); // no hands
      else if (hurt) want.set(q * .78, sy + 1.05 + Math.sin(t * 17 + q) * .38, sz + Math.cos(t * 15 + q * 2) * .4); else if (thr > 0 && s === 'r') { if (thr > .28) want.set(-.62, sy + 1.35, sz - .35); else want.set(-.38, sy + 1.05, sz + .72); } else if (hm && s === 'r') want.set(-1.15, sy + 1.45 + Math.sin(t * 3) * .04, sz + .1); else if (up) want.set(q * (.88 + Math.sin(t * 9 + q) * .06), sy + 1.34 + Math.sin(t * (cheer ? 12 : 7) + (cheer ? 0 : q)) * .12, sz + .1); else want.set(q * rig.grip[0], rig.grip[1], rig.grip[2]).applyMatrix4(shell.st.matrix);
      hand[s].lerp(want, E(thr > 0 || hurt || tp >= 0 ? 20 : up ? 12 : 26)); reach(B['upperarm' + s], B['lowerarm' + s], B['handslot' + s], hand[s], q, -.75, -.35);
      if (hm && s === 'r') { pos(B.handslotr, a); hm.g = Math.min(1, hm.g + dt * 5); hm.visible = !(k.chicken > 0); hm.position.copy(a); hm.position.x -= .22; hm.position.y += .08; hm.rotation.y = Math.sin(t * 1.6) * .5 + (hk === 'lance' ? 0 : Math.PI); hm.scale.setScalar((hm.g < 1 ? 1 + Math.sin(hm.g * 3.14) * .5 : 1) * Math.max(.01, hm.g)); }
      // feet: on the pedals, on the floor, or stuck out on the inside of a drift
      if (shell.crank) want.set(q * .31, rig.crank[0] + .13 + q * Math.cos(cr) * .1, rig.crank[1] + q * Math.sin(cr) * .1 - .04); else want.set(q * rig.foot[0], rig.foot[1], rig.foot[2]); if (bike && dir && q === -dir) want.set(q * .55, sy - .12, sz + .25); if (hurt) want.y += Math.max(0, Math.sin(t * 16 + q * 2)) * .2;
      foot[s].lerp(want, shell.crank && !dir && !hurt ? 1 : E(14)); rot(B['foot' + s], fq); reach(B['upperleg' + s], B['lowerleg' + s], B['foot' + s], foot[s], q * .7, 1, .4); rot(B['foot' + s].parent, _q2); B['foot' + s].quaternion.copy(_q2.invert().multiply(fq)); }
    // cloth, ears, tails and second heads
    if (B.cape) B.cape.quaternion.copy(capeQ).multiply(_q1.setFromEuler(_e.set(.45 + Math.min(1, fast) * .75 + Math.sin(t * (6 + fast * 10)) * .07 - sp * .6, 0, Math.sin(t * 5) * .06 - lean * .5)));
    if (B.earL) { const w = Math.min(1, fast); for (const [e, q] of [[B.earL, 1], [B.earR, -1]]) e.rotation.set(w * .9 + Math.sin(t * (4 + w * 16) + q) * (.06 + w * .16) - sp, 0, q * (.12 + w * .5 + (fly ? .7 : 0))); B.tail.rotation.set(-.5, 0, Math.sin(t * (k.boost > 0 || cheer ? 26 : 13)) * .6); B.tongue.rotation.set(-.3 - w * .5, 0, Math.sin(t * 9) * .25); B.tongue.scale.setScalar(.85 + w * .35); }
    if (B.twinA) { B.twinA.rotation.set(Math.sin(t * 2.1) * .07 - sp * .5, Math.sin(t * 1.3) * .3 - (hurt ? 1 : 0), -.2 + Math.sin(t * 3.1) * .06 - sp * .4); B.twinB.rotation.set(Math.sin(t * 1.7 + 2) * .07 - sp * .5, Math.sin(t * .9 + 1) * .3 + (hurt ? 1 : 0), .2 + Math.sin(t * 2.7) * .06 + sp * .4); }
    first = false;
  };
  pose({}, 0); return { obj: o, play, pose };
}
function gliderGeo(c) { // striped cloth wing above the rider, ropes down to the cart
  const key = 'wing' + c; if (GEO[key]) return GEO[key]; const P = [], pos = [], n = 10, W = 3.6;
  const at = (i, e) => { const u = i / n * 2 - 1; return [u * W, 5.2 - u * u * 1.35 + (e ? -.28 : 0), e ? -1.35 + Math.abs(u) * .5 : 1.25 - Math.abs(u) * .9]; };
  for (let i = 0; i < n; i++) { const g = new THREE.BufferGeometry(), a = at(i, 0), b = at(i + 1, 0), d = at(i, 1), e = at(i + 1, 1); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...d, ...b, ...e, ...d]), 3)); g.computeVertexNormals(); P.push(part(g, i % 2 ? '#f4e6c4' : c)); }
  for (const s of [-1, 1]) for (const [i, z] of [[1, .6], [4, .9]]) { const a = new V3(s * at(i, 0)[0] * -1, at(i, 0)[1], at(i, 0)[2]), b = new V3(s * .8, 1.3, z * .4), m = a.clone().add(b).multiplyScalar(.5), L = a.distanceTo(b), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), a.clone().sub(b).normalize()), g = cyl(.03, .03, L, 5); g.applyQuaternion(q); P.push(part(g, DARK, m.x, m.y, m.z)); }
  return GEO[key] = merge(P);
}
function driver(ri, hat = 0) {
  const C = CHAR[RACERS[ri].id], obj = THREE.SkeletonUtils.clone(C.scene), mixer = new THREE.AnimationMixer(obj); let cur; wearHat(obj, hat, ri);
  const play = n => { const a = mixer.clipAction(C.clips[n]); if (a === cur) return; a.reset().play(); if (cur) cur.crossFadeTo(a, .2); cur = a; };
  play('Sit_Chair_Idle'); mixer.update(Math.random()); return { obj, mixer, play };
}

function itemMesh(k) { // world and icon version of each item
  const g = new THREE.Group(), add = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  if (ITEMS[k] && ITEMS[k].only) { const h = headOf(ITEMS[k].only - 1); h.scale.setScalar(1.75); h.position.y = .1; g.add(h); return g; }
  switch (k) {
    case 'slime': add(new THREE.Mesh(GEO.slime || (GEO.slime = merge([part(sph(1, 16), '#5fc93a', 0, .05, 0, 0, 0, 0, 1.25, .3, 1.1), part(sph(.5), '#7be052', .75, .08, .6, 0, 0, 0, 1, .4, 1), part(sph(.45), '#52b531', -.9, .06, -.5, 0, 0, 0, 1, .4, 1), part(sph(.22, 8), '#d2ffb0', .3, .33, .25), part(sph(.14, 8), '#d2ffb0', -.35, .33, -.1)])), MAT.vc)); break;
    case 'shield': add(model('shield_round_color', 2), 0, .5, 0, -Math.PI / 2); break;
    case 'arrow': add(model('arrow', 3.2), 0, .9, 0, Math.PI / 2); break;
    case 'bomb': add(model('smokebomb', 4), 0, .7, 0); break;
    case 'potion': add(model('bottle_A_green', 2)); break;
    case 'ward': add(model('shield_badge_color', 1.7), 0, .9, 0); break;
    case 'gold': add(model('coin_stack_medium', 1.7)); break;
    case 'hex': add(model('spellbook_closed', 3), 0, .9, 0, .2, .5); break;
    case 'crown': add(new THREE.Mesh(GEO.crown || (GEO.crown = merge([part(new THREE.CylinderGeometry(.85, .75, .5, 20, 1, true), GOLD, 0, .4, 0), part(tor(.76, .09), '#d08f1c', 0, .16, 0, Math.PI / 2), part(cyl(.74, .74, .3, 20), '#b3283f', 0, .34, 0), ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i * .8976, x = Math.sin(a) * .83, z = Math.cos(a) * .83; return [part(cone(.24, .6, 4), GOLD, x, .85, z, 0, a), part(sph(.11, 8), i % 2 ? '#d8324a' : '#3f8fe0', x, 1.2, z)]; })])), MAT.vc)); break;
    case 'storm': add(model('staff', 1), 0, .6, 0, 0, 0, -.5); add(new THREE.Mesh(GEO.bolt || (GEO.bolt = merge([part(box(.22, .8, .16), '#ffe14d', -.2, 1.2, .5, 0, 0, -.5), part(box(.22, .8, .16), '#ffe14d', -.25, .55, .5, 0, 0, -.5), part(box(.5, .18, .16), '#ffe14d', -.2, .88, .5, 0, 0, .3)])), MAT.vc)); break;
    case 'stone': add(model('projectile_catapult', 8), 0, 1, 0); break;
    default: extraItem(k, add); break;
    case 'ram': add(new THREE.Mesh(GEO.ram || (GEO.ram = merge([part(cyl(.4, .4, 2.4), WOOD, 0, .6, 0, Math.PI / 2), part(cyl(.46, .46, .2), IRON, 0, .6, -.5, Math.PI / 2), part(cyl(.5, .44, .5, 8), IRON, 0, .6, 1.3, Math.PI / 2), part(cone(.5, .7, 8), '#8f97a5', 0, .6, 1.9, Math.PI / 2)])), MAT.vc)); break;
  }
  return g;
}

function extraItem(k, add) {
  const P = (key, parts) => add(new THREE.Mesh(GEO['it' + key] || (GEO['it' + key] = merge(parts())), MAT.vc)), spike = (c, x, z) => [[0, 1, 0], [.94, -.33, 0], [-.47, -.33, .8], [-.47, -.33, -.8]].map(d => { const g = cone(.12, .7, 5); g.translate(0, .35, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...d).normalize())); return part(g, c, x, .25, z); });
  switch (k) {
    case 'egg': P(k, () => [part(sph(.7, 14), '#e9f5b8', 0, .9, 0, 0, 0, 0, 1, 1.3, 1), ...[[.4, 1.2, .5], [-.45, .8, .45], [0, 1.5, .4], [.3, .5, .5]].map(p => part(sph(.13, 8), '#8fae3a', ...p))]); break;
    case 'bubble': P(k, () => [part(sph(.75, 20), '#a8e8ff', 0, 1, 0), part(sph(.24, 10), '#ffffff', -.35, 1.4, .5), part(sph(.28, 12), '#ffc0ea', .85, 1.6, .1), part(sph(.2, 10), '#c8ffd8', -.8, .45, .2)]); break;
    case 'mole': P(k, () => [part(sph(.62, 16), '#5a4038', 0, .75, 0, 0, 0, 0, 1, 1.1, 1), part(cone(.22, .5, 8), '#7a5a4c', 0, .75, .65, Math.PI / 2), part(sph(.13, 10), '#ff9ab0', 0, .75, .92), ...[1, -1].flatMap(q => [part(sph(.07, 8), '#120a08', q * .24, 1, .5), part(tor(.13, .035), GOLD, q * .24, 1, .54), part(box(.34, .14, .4), '#ffb8a8', q * .6, .35, .4, 0, q * .4)]), part(sph(.8, 12), '#7a5232', 0, 0, 0, 0, 0, 0, 1.3, .4, 1.2), part(sph(.5, 14), '#ffcf3f', 0, 1.15, -.05, 0, 0, 0, 1.1, .6, 1.1)]); break;
    case 'caltrops': P(k, () => [...spike('#8d95a3', 0, 0), ...spike('#6d7480', .9, .5), ...spike('#a4acb9', -.8, .4)]); break;
    case 'spike': P(k, () => spike('#8d95a3', 0, 0)); break;
    case 'trap': P(k, () => { const L = [part(tor(1, .12), IRON, 0, .14, 0, Math.PI / 2), part(cyl(.35, .35, .12), '#b3283f', 0, .16, 0)]; for (let i = 0; i < 12; i++) L.push(part(cone(.14, .5, 4), '#c2c8d2', Math.sin(i * .5236), .4, Math.cos(i * .5236))); return L; }); break;
    case 'tar': { const m = model('barrel_large', .8); add(m, 0, .25, 0, 0, 0, .25); P(k, () => [part(sph(1, 14), '#231a20', 0, .04, .2, 0, 0, 0, 1.3, .14, 1.1), part(sph(.4, 8), '#3a2c36', .8, .08, .6, 0, 0, 0, 1, .3, 1)]); break; }
    case 'decoy': add(model('chest', 1.5)); P(k, () => [part(sph(.14, 8), '#ff3b2f', .35, 1, 1), part(sph(.14, 8), '#ff3b2f', -.35, 1, 1)]); break;
    case 'wall': add(model('wall', .55)); break;
    case 'mirror': add(model('shield_spikes_color', 2), 0, .9, 0); P(k, () => [part(cyl(.5, .5, .1, 20), '#d8f4ff', 0, .9, .45, Math.PI / 2)]); break;
    case 'phoenix': P(k, () => [part(cone(.4, 2.2, 5), '#ff7a1f', 0, 1.1, 0, 0, 0, .35, 1, 1, .25), part(cone(.22, 1.5, 5), '#ffd84a', .05, 1, .08, 0, 0, .35, 1, 1, .3), part(cyl(.04, .04, .9, 5), '#fff2d0', .45, -.1, 0, 0, 0, .35)]); break;
    case 'magnet': P(k, () => [part(new THREE.TorusGeometry(.7, .24, 8, 16, Math.PI), '#b3283f', 0, 1, 0), part(box(.46, .7, .46), '#b3283f', -.7, .7, 0), part(box(.46, .7, .46), '#b3283f', .7, .7, 0), part(box(.48, .3, .48), '#dfe3ea', -.7, .25, 0), part(box(.48, .3, .48), '#dfe3ea', .7, .25, 0)]); break;
    case 'volley': add(model('crossbow_1handed', 1.7), 0, .8, 0, 0, .7, .5); break;
    case 'bolt': add(model('arrow', 2.4), 0, .9, 0, Math.PI / 2); break;
    case 'fire': P(k, () => [part(sph(.6), '#ff7a1f', 0, .7, 0), part(sph(.38), '#ffd84a', 0, .75, .35), part(cone(.5, 1.3, 8), '#e8401a', 0, 1.5, -.1), part(cone(.25, .9, 6), '#ff9a2a', .45, 1.25, 0, 0, 0, -.4), part(cone(.25, .9, 6), '#ff9a2a', -.45, 1.25, 0, 0, 0, .4)]); break;
    case 'frost': P(k, () => [part(new THREE.IcosahedronGeometry(.8, 0), '#8fdcff', 0, .9, 0), ...[0, 1, 2, 3, 4, 5].map(i => part(cone(.18, .7, 4), '#e2f8ff', Math.sin(i * 1.047) * .9, .9 + Math.cos(i * 1.047) * .9, 0, 0, 0, -i * 1.047))]); break;
    case 'gale': P(k, () => [part(cone(.6, 2, 12), '#e8d5a8', .2, 1, 0, 0, 0, 2), part(tor(.58, .09), GOLD, -.7, .6, 0, 0, 1.57, 0), part(tor(.25, .07), GOLD, .55, 1.15, 0, 0, 1.57, 0)]); break;
    case 'hook': P(k, () => [part(cyl(.08, .08, 1.4, 6), IRON, 0, 1, 0), part(new THREE.TorusGeometry(.5, .1, 6, 12, Math.PI), IRON, 0, .35, 0, Math.PI), part(new THREE.TorusGeometry(.5, .1, 6, 12, Math.PI), IRON, 0, .35, 0, Math.PI, 1.57), part(tor(.25, .08), '#c9a25a', 0, 1.8, 0), part(tor(.3, .08), '#c9a25a', .2, 2.1, 0, 0, 1)]); break;
    case 'swap': add(model('spellbook_open', 2.4), 0, .8, 0, .5); break;
    case 'thief': P(k, () => [part(box(.8, .8, .35), '#3f5a3a', 0, .9, 0), part(cyl(.42, .5, .4, 10), '#2f452b', 0, .35, 0), ...[-.3, -.1, .1, .3].map((x, i) => part(cyl(.11, .11, .7, 6), '#3f5a3a', x, 1.5 + (i % 3 ? .1 : 0), 0)), part(cyl(.11, .11, .6, 6), '#3f5a3a', .55, 1.05, 0, 0, 0, -.8), part(cyl(.2, .2, .08, 12), GOLD, 0, 1, .24, Math.PI / 2)]); break;
    case 'wand': add(model('wand', 2.2), 0, .4, 0, 0, 0, -.5); P(k, () => [part(box(.2, .7, .16), '#ffe14d', .5, 1.6, .3, 0, 0, -.5), part(box(.2, .7, .16), '#ffe14d', .45, 1.05, .3, 0, 0, -.5), part(box(.45, .16, .16), '#ffe14d', .48, 1.33, .3, 0, 0, .3)]); break;
    case 'chicken': P(k, () => [part(sph(.62, 12), '#fff6e6', 0, .85, 0, 0, 0, 0, .9, .9, 1.15), part(sph(.36, 10), '#fff6e6', 0, 1.6, .5), part(cone(.12, .3, 6), '#f2a02a', 0, 1.55, .95, Math.PI / 2), part(box(.08, .3, .4), '#d8324a', 0, 1.98, .48), part(sph(.12, 6), '#d8324a', 0, 1.35, .85), part(sph(.06, 6), '#111', .2, 1.68, .77), part(sph(.06, 6), '#111', -.2, 1.68, .77), part(cone(.35, .7, 5), '#f1e2c6', 0, 1.2, -.8, -1), part(cyl(.05, .05, .5, 5), '#f2a02a', .22, .2, 0), part(cyl(.05, .05, .5, 5), '#f2a02a', -.22, .2, 0)]); break;
    case 'raven': P(k, () => [part(sph(.42, 10), '#23202e', 0, 1, 0, 0, 0, 0, .8, .8, 1.5), part(sph(.28, 8), '#23202e', 0, 1.25, .62), part(cone(.1, .35, 5), '#6d7480', 0, 1.22, 1, Math.PI / 2), part(box(1.1, .06, .5), '#312c40', .75, 1.2, 0, 0, 0, .35), part(box(1.1, .06, .5), '#312c40', -.75, 1.2, 0, 0, 0, -.35), part(sph(.05, 6), '#ffcf3f', .16, 1.33, .84), part(sph(.05, 6), '#ffcf3f', -.16, 1.33, .84)]); break;
    case 'boots': P(k, () => { const L = []; for (const s of [-1, 1]) L.push(part(cyl(.28, .28, .9, 10), '#8f5a34', s * .42, .95, 0), part(box(.5, .34, .95), '#8f5a34', s * .42, .4, .2), part(tor(.29, .07), GOLD, s * .42, 1.35, 0, Math.PI / 2), part(cone(.14, .9, 4), '#ffffff', s * .85, 1.1, -.15, 0, 0, -s * 1.1), part(cone(.12, .7, 4), '#e8f0ff', s * .82, .88, -.15, 0, 0, -s * 1.3)); return L; }); break;
    case 'giant': add(model('jar_B_medium', 2.6)); P(k, () => [part(cone(.45, .7, 4), '#5fc93a', 0, 2.25, 0), part(box(.3, .5, .3), '#5fc93a', 0, 1.75, 0)]); break;
    case 'lance': P(k, () => [part(cone(.16, 4.4, 10), '#f4e6c4', 0, .9, 1.2, Math.PI / 2), part(cone(.5, .6, 14), '#b3283f', 0, .9, -.7, Math.PI / 2), part(cyl(.1, .1, 1, 8), WOOD, 0, .9, -1.3, Math.PI / 2), part(tor(.2, .05), '#b3283f', 0, .9, .4), part(tor(.14, .05), '#b3283f', 0, .9, 1.2)]); break;
    case 'flail': P(k, () => { const L = [part(sph(.55, 10), '#59606c', 0, .9, 0)]; for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [.7, .7, .3], [-.7, .7, .3], [.7, -.7, -.3], [-.7, -.7, .3]]) { const g = cone(.14, .4, 5); g.translate(0, .68, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...d).normalize())); L.push(part(g, '#aab2bf', 0, .9, 0)); } return L; }); break;
    case 'ghostly': P(k, () => [part(sph(.75, 14), '#e6ecff', 0, 1.4, 0), part(cyl(.75, 1, 1.2, 14), '#e6ecff', 0, .8, 0), part(sph(.15, 8), '#241c40', .26, 1.5, .64), part(sph(.15, 8), '#241c40', -.26, 1.5, .64)]); break;
    case 'drum': P(k, () => { const L = [part(cyl(.85, .85, 1, 18), '#b3283f', 0, .8, 0), part(cyl(.88, .88, .1, 18), '#f4e6c4', 0, 1.34, 0), part(tor(.87, .06), GOLD, 0, 1.28, 0, Math.PI / 2), part(tor(.87, .06), GOLD, 0, .32, 0, Math.PI / 2), part(cyl(.06, .06, 1.3, 6), WOOD, .3, 1.7, .2, .4, 0, 1), part(sph(.16, 8), WOOD2, -.25, 1.5, .1)]; return L; }); break;
    case 'dice': P(k, () => [part(box(1, 1, 1), '#f4e6c4', -.2, .6, 0, .2, .5, .1), part(box(.75, .75, .75), '#b3283f', .75, 1.4, .1, .5, .2, .7), ...[[-.42, .62, .56], [.1, .62, .32], [-.2, .9, .42]].map(p => part(sph(.09, 6), '#2a0d14', ...p))]); break;
    case 'quake': P(k, () => [part(box(1.3, .8, .8), '#6d7480', 0, 1.5, 0, 0, 0, .3), part(cyl(.1, .1, 1.7, 8), WOOD, .25, .6, 0, 0, 0, .3), part(box(.1, .82, .84), GOLD, -.35, 1.4, 0, 0, 0, .3)]); break;
    case 'tornado': P(k, () => [0, 1, 2, 3, 4].map(i => part(tor(.2 + i * .17, .13), i % 2 ? '#cfc4b0' : '#f2ece0', Math.sin(i * 1.4) * .12, .15 + i * .38, 0, Math.PI / 2))); break;
    case 'vines': P(k, () => [part(cone(.3, 2, 6), '#57b548', -.2, 1, 0, 0, 0, -.3), part(cone(.24, 1.5, 6), '#3f8f35', .5, .75, .1, 0, 0, .45), part(cone(.1, .5, 4), '#d9f0a0', -.55, .9, 0, 0, 0, 1.4), part(cone(.1, .5, 4), '#d9f0a0', .25, 1.2, 0, 0, 0, -1.4), part(sph(.36, 8), '#ff5ab0', .25, 1.95, 0), part(sph(.17, 6), '#ffe14d', .25, 2, .3)]); break;
    case 'meteors': P(k, () => [[0, .6, .55], [.75, 1.45, .36], [-.7, 1.6, .3]].flatMap(([x, y, r]) => [part(new THREE.IcosahedronGeometry(r, 0), '#5a3a3a', x, y, 0), part(cone(r * .85, r * 3, 8), '#ff7a1f', x + r * .7, y + r * 1.3, -.15, 0, 0, -.5), part(cone(r * .5, r * 2, 8), '#ffd84a', x + r * .5, y + r, .05, 0, 0, -.5)])); break;
    case 'kraken': { const m = model('tentacleB', 2.3); add(m, 0, 1, 0, 0, .4, -Math.PI / 2); P(k, () => [part(tor(.75, .14), '#8fe8ff', 0, .1, 0, Math.PI / 2)]); break; }
    case 'bees': P(k, () => [part(sph(.8, 12), '#d99a2a', 0, .95, 0, 0, 0, 0, 1, 1.15, 1), part(tor(.78, .09), '#b87a1a', 0, .7, 0, Math.PI / 2), part(tor(.7, .09), '#b87a1a', 0, 1.3, 0, Math.PI / 2), part(sph(.2, 8), '#2a1c10', 0, .75, .72), part(sph(.2, 8), '#ffc21f', 1, 1.6, .3, 0, 0, 0, 1.4, 1, 1), part(box(.3, .04, .4), '#eef8ff', 1, 1.82, .3), part(sph(.17, 8), '#ffc21f', -.95, .5, .5, 0, 0, 0, 1.4, 1, 1), part(box(.26, .04, .36), '#eef8ff', -.95, .68, .5)]); break;
    case 'voidorb': P(k, () => [part(sph(.62, 16), '#12051f', 0, 1, 0), part(tor(1, .09), '#b48cff', 0, 1, 0, 1.2, .2), part(tor(1.25, .05), '#6a8cff', 0, 1, 0, 1.3, -.3)]); break;
    case 'tide': add(model('bottle_A_green', 1.3), -.3, 0, -.2); P(k, () => [part(new THREE.TorusGeometry(.7, .26, 8, 16, Math.PI * 1.25), '#2f9fd0', .35, .8, .4, 0, 0, -.3), part(sph(.26, 8), '#f4fdff', -.28, 1.15, .4), part(sph(.2, 8), '#f4fdff', .02, 1.45, .4), part(cyl(1, 1.1, .2, 16), '#3fb0e0', .2, .1, .3)]); break;
    case 'golem': P(k, () => [part(new THREE.IcosahedronGeometry(.95, 0), '#4a343a', 0, .95, 0), part(cone(.22, .9, 5), '#33242a', .55, 1.9, 0, 0, 0, -.5), part(cone(.22, .9, 5), '#33242a', -.55, 1.9, 0, 0, 0, .5), part(box(.36, .16, .2), '#ffc53a', .36, 1.15, .8, 0, .3, .3), part(box(.36, .16, .2), '#ffc53a', -.36, 1.15, .8, 0, -.3, -.3), part(box(.8, .2, .2), '#ff6a14', 0, .62, .8), part(new THREE.IcosahedronGeometry(.45, 0), '#33242a', 1.05, .4, .2), part(new THREE.IcosahedronGeometry(.45, 0), '#33242a', -1.05, .4, .2)]); break;
    case 'hourglass': P(k, () => [part(cone(.55, .8, 12), '#f0d48a', 0, .55, 0), part(cone(.55, .8, 12), '#d8f0f5', 0, 1.35, 0, Math.PI), part(cyl(.7, .7, .14, 14), WOOD, 0, .1, 0), part(cyl(.7, .7, .14, 14), WOOD, 0, 1.8, 0), ...[0, 2.09, 4.19].map(a => part(cyl(.06, .06, 1.7, 6), GOLD, Math.sin(a) * .6, .95, Math.cos(a) * .6))]); break;
  }
}

// two pointed floats and two thin bars, for riding on water, swamp or lava
const HULLC = { water: ['#1f7ad0', '#ffffff'], swamp: ['#4f6a2a', '#d8c07a'], lava: ['#2b1a1f', '#ff7a1f'] };
function floatHull(w, kind) { const [c1, c2] = HULLC[kind], id = 'float' + kind + w; if (!GEO[id]) GEO[id] = keep(merge([...[-1, 1].flatMap(e => { const X = e * (1.05 * w + .2); return [part(cyl(.27, .27, 3, 12), c1, X, .12, -.25, Math.PI / 2), part(cone(.27, 1.1, 12), c1, X, .12, 1.8, Math.PI / 2), part(cone(.27, .5, 12), c2, X, .12, -2, -Math.PI / 2), part(box(.12, .07, 3), c2, X, .39, -.25), part(box(.06, .42, .5), c2, X, .5, -1.6)]; }), ...[-.95, .75].map(z => part(cyl(.07, .07, 2.1 * w + .4, 8), c2, 0, .34, z, 0, 0, Math.PI / 2))])); const m = new THREE.Mesh(GEO[id], MAT.vc); m.castShadow = true; return m; }
const floatFit = (m, ki, T) => { if (T.float) m.g.add(floatHull(KARTS[ki].bike ? .45 : 1, T.float)); return m; };
// the channel itself: a bright lane with arrows that flow the way you should go, and rough water either side
const CHANNEL = { water: ['#2f9cc8', '#1b6488', '#ffffff', '#ffffff'], swamp: ['#6d9a3c', '#3c5f26', '#e6f0a8', '#f4ffc0'], lava: ['#ff8a1e', '#5e1c12', '#ffd75a', '#fff6c8'] };
function channelTex(kind, f) { const [mid, out, foam, arrow] = CHANNEL[kind]; return canvasTex(256, 512, (g, w, h) => {
  const x = w / 2 * (1 - f), W = w * f, dots = (c, n, a, b, x0, x1) => { g.fillStyle = c; for (let i = 0; i < n; i++) { g.globalAlpha = .25 + Math.random() * .45; g.beginPath(); g.ellipse(x0 + Math.random() * (x1 - x0), Math.random() * h, a + Math.random() * b, (a + Math.random() * b) * .45, 0, 0, 7); g.fill(); } g.globalAlpha = 1; };
  g.fillStyle = out; g.fillRect(0, 0, w, h); if (f < 1) { dots(foam, 60, 2, 6, 0, x); dots(foam, 60, 2, 6, w - x, w); } g.fillStyle = mid; g.fillRect(x, 0, W, h); dots(foam, 34, 3, 9, x, x + W); dots(out, 22, 4, 12, x, x + W);
  g.fillStyle = foam; for (const q of [x + 2, x + W - 8]) for (let y = 0; y < h; y += 64) g.fillRect(q, y + 6, 6, 44);
  g.strokeStyle = arrow; g.lineWidth = 13; g.lineJoin = 'round'; g.lineCap = 'round'; g.globalAlpha = .6; for (const y of [90, 346]) { g.beginPath(); g.moveTo(w / 2 - W * .17, y + 52); g.lineTo(w / 2, y); g.lineTo(w / 2 + W * .17, y + 52); g.stroke(); } g.globalAlpha = 1; }, true); }
const buoyGeo = kind => GEO['buoy' + kind] || (GEO['buoy' + kind] = keep(kind === 'lava' ? merge([part(cyl(.5, .85, 2.6, 7), '#4a343a', 0, .3, 0), part(cyl(.56, .56, .3, 7), '#ffb03a', 0, 1.5, 0)]) : merge([part(sph(.62, 12), kind === 'swamp' ? '#c9a13a' : '#e2382c', 0, .3, 0), part(cyl(.63, .63, .18, 14), '#ffffff', 0, .32, 0), part(cyl(.09, .09, 1.1, 6), '#ffffff', 0, 1.2, 0), part(sph(.2, 8), '#ffd24a', 0, 1.8, 0)])));
function buoys(L, kind) { const m = new THREE.InstancedMesh(buoyGeo(kind), new THREE.MeshLambertMaterial({ vertexColors: true }), L.length), o = new THREE.Object3D(); L.forEach((p, i) => { o.position.set(p[0], p[1], p[2]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; return m; }
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

function dogHead(bone, scene, fur) {
  const white = '#fff6e6', brown = '#8a4f2a', mesh = (P, name, par, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(merge(P), MAT.vc); m.name = name; m.position.set(x, y, z); m.castShadow = true; m.frustumCulled = false; par.add(m); return m; };
  mesh([part(sph(.5, 22), fur, 0, .42, 0, 0, 0, 0, 1, .95, .95), part(sph(.27, 18), white, 0, .27, .46, 0, 0, 0, 1.05, .78, 1.15), part(sph(.2, 14), white, 0, .58, .39, 0, 0, 0, .55, 1.25, .5), part(sph(.22, 14), brown, .21, .5, .33, 0, 0, 0, .85, 1, .6),
    part(sph(.095, 12), '#1d1512', 0, .39, .75, 0, 0, 0, 1.25, .85, .8), part(sph(.075, 12), '#1d1512', .19, .5, .45), part(sph(.075, 12), '#1d1512', -.19, .5, .44), part(sph(.025, 8), '#ffffff', .21, .53, .515), part(sph(.025, 8), '#ffffff', -.17, .53, .505), part(box(.13, .035, .04), '#5a3018', .2, .64, .45, 0, 0, -.2), part(box(.13, .035, .04), '#5a3018', -.2, .64, .42, 0, 0, .2), part(box(.26, .03, .05), '#5a3018', 0, .19, .72),
    part(tor(.34, .06), '#c8342f', 0, .0, .02, Math.PI / 2), part(sph(.085, 10), GOLD, 0, -.07, .37)], 'dogHead', bone);
  for (const q of [1, -1]) mesh([part(sph(.2, 14), brown, q * .06, -.25, 0, 0, 0, q * .18, .42, 1.45, .85)], q > 0 ? 'earL' : 'earR', bone, q * .42, .72, 0);
  mesh([part(sph(.1, 12), '#f0788c', 0, -.12, .02, 0, 0, 0, .85, 1.35, .3)], 'tongue', bone, .05, .17, .68);
  let hips; scene.traverse(o => { if (o.isBone && o.name === 'hips') hips = o; }); mesh([part(sph(.1, 12), fur, 0, .17, -.02, 0, 0, 0, .85, 2.1, .85), part(sph(.085, 10), white, 0, .4, -.02, 0, 0, 0, .9, 1.4, .9)], 'tail', hips, 0, .1, -.3);
}
// New riders are made from parts: the packs share one skeleton, so heads can be swapped.
function mixRider(x) {
  const B = CHAR[x.body], scene = THREE.SkeletonUtils.clone(B.scene); let bone; const kill = [], mats = new Map(), tint = (m, c) => { const k = m.uuid + c; if (!mats.has(k)) { const q = m.clone(); q.color = new THREE.Color(c); mats.set(k, keep(q)); } return mats.get(k); };
  scene.traverse(o => { if (o.isBone && o.name === 'head') bone = o; if (!o.isMesh) return; if (/_(Helmet|Hat|Hood)/.test(o.name) || /_(Head|Jaw|Eyes)/.test(o.name) && (x.head || x.model || x.twin || x.dog || x.make)) return kill.push(o); if (x.tint) o.material = tint(o.material, x.skin && /Arm/.test(o.name) ? x.skin : x.tint); });
  kill.forEach(o => o.parent.remove(o)); scene.updateMatrixWorld(true);
  const put = (m, y, s) => { m.position.set(0, y, 0); m.scale.setScalar(s); m.castShadow = true; m.frustumCulled = false; bone.add(m); return m; };
  if (x.head) { const H = CHAR[x.head].scene; let src; H.traverse(o => { if (o.isSkinnedMesh && /_Head/.test(o.name)) src = o; }); const i = src.skeleton.bones.findIndex(b => b.name === 'head'), g = src.geometry.clone(); g.applyMatrix4(src.bindMatrix); g.applyMatrix4(src.skeleton.boneInverses[i]); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(keep(g), keep(new THREE.MeshLambertMaterial({ map: src.material.map, color: x.skin || '#ffffff', side: THREE.DoubleSide }))); put(m, 0, 1); }
  if (x.twin) for (const q of [1, -1]) { // two skulls on one neck, each free to look about
    const G = new THREE.Group(); G.name = q > 0 ? 'twinA' : 'twinB'; B.scene.traverse(o => { if (!o.isSkinnedMesh || !/_(Head|Jaw|Eyes)/.test(o.name)) return; const i = o.skeleton.bones.findIndex(b => b.name === 'head'), g = o.geometry.clone(); g.applyMatrix4(o.bindMatrix); g.applyMatrix4(o.skeleton.boneInverses[i]); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(keep(g), /_Eyes/.test(o.name) ? MAT.glow2 || (MAT.glow2 = keep(new THREE.MeshBasicMaterial({ color: '#ffef5a' }))) : keep(new THREE.MeshLambertMaterial({ map: TEX.s, side: THREE.DoubleSide }))); m.castShadow = true; m.frustumCulled = false; G.add(m); });
    const hat = new THREE.Mesh(merge(q > 0 ? [part(cyl(.42, .42, .05, 18), '#2b2233', 0, .8, -.02), part(cyl(.27, .25, .42, 16), '#2b2233', 0, 1.03, -.02), part(cyl(.265, .26, .09, 16), '#c8342f', 0, .88, -.02)] : [part(cone(.17, .34, 8), '#e0527e', .17, .84, .1, 0, 0, 1.4), part(cone(.17, .34, 8), '#e0527e', -.17, .84, .1, 0, 0, -1.4), part(sph(.09, 8), '#ffd24a', 0, .84, .1)]), MAT.vc); hat.castShadow = true; hat.name = 'ownHat'; G.add(hat);
    G.position.set(q * .4, .02, 0); G.rotation.z = -q * .2; G.scale.setScalar(.82); bone.add(G); }
  if (x.dog) dogHead(bone, scene, x.skin);
  if (x.make) put(new THREE.Mesh(merge(HEADS[x.make]()), MAT.vc), 0, 1.08);
  if (x.hat === 'chef') put(new THREE.Mesh(merge([part(cyl(.4, .38, .4, 18), '#ffffff', 0, .95, -.02), ...[0, 1, 2, 3, 4, 5].map(i => part(sph(.24, 12), '#fbf8f0', Math.sin(i * 1.047) * .28, 1.28, Math.cos(i * 1.047) * .28 - .02)), part(sph(.3, 12), '#ffffff', 0, 1.4, -.02), part(tor(.39, .04), '#d8324a', 0, .82, -.02, Math.PI / 2)]), MAT.vc), 0, 1).name = 'ownHat';
  if (x.model) put(model(x.model, .92), -.06, .92);
  if (x.hat === 'crown') put(itemMesh('crown'), .78, .52).name = 'ownHat';
  if (x.hat === 'ears') put(new THREE.Mesh(merge([part(cone(.16, .75, 5), x.skin, .72, .45, 0, 0, 0, -1.25), part(cone(.16, .75, 5), x.skin, -.72, .45, 0, 0, 0, 1.25), part(cone(.13, .4, 6), x.skin, 0, .38, .62, 1.5)]), MAT.vc), 0, 1);
  return { scene, clips: B.clips };
}

async function loadAssets(onStep) {
  const loadTex = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.needsUpdate = true; ok(t); }; im.onerror = no; im.src = src; });
  for (const k in ASSETS.tex) { const t = TEX[k] = await loadTex(ASSETS.tex[k]); t.flipY = false; }
  for (const k of ['h', 'd', 'q', 'f', 'x', 'Knight', 'Barbarian', 'Mage', 'Rogue']) MAT[k] = keep(new THREE.MeshLambertMaterial({ map: TEX[k], side: THREE.DoubleSide }));
  MAT.vc = keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  MAT.glow = keep(new THREE.MeshBasicMaterial({ color: '#ffef5a', skinning: true }));
  let n = 0; const L = new THREE.GLTFLoader();
  const base = Object.keys(ASSETS.chars).map(id => ({ id })), ALL = [...base, ...RACERS.filter(r => r.mix)];
  for (const r of ALL) {
    if (r.mix) { CHAR[r.id] = mixRider(r.mix); onStep(++n / ALL.length); continue; }
    const g = await new Promise((ok, no) => L.parse(bytes(ASSETS.chars[r.id]).buffer, '', ok, no));
    const tk = r.id.startsWith('Skeleton') ? 's' : r.id.split('_')[0], m = keep(new THREE.MeshLambertMaterial({ map: TEX[tk], skinning: true, side: THREE.DoubleSide })), m2 = keep(new THREE.MeshLambertMaterial({ map: TEX[tk], side: THREE.DoubleSide }));
    g.scene.traverse(o => { if (o.isMesh) { const gl = o.material.name === 'Glow'; o.material = gl ? (o.isSkinnedMesh ? MAT.glow : MAT.glow2 || (MAT.glow2 = keep(new THREE.MeshBasicMaterial({ color: '#ffef5a' })))) : o.isSkinnedMesh ? m : m2; keep(o.geometry); o.castShadow = true; o.frustumCulled = false; } });
    CHAR[r.id] = { scene: g.scene, clips: Object.fromEntries(g.animations.map(a => [a.name, a])) };
    onStep(++n / ALL.length); await new Promise(r => setTimeout(r));
  }
}
// Render portraits and item icons to images for the menus.
function makeIcons() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(192, 192);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .1, 100); s.add(new THREE.HemisphereLight('#ffffff', '#a98f80', .85)); const d = new THREE.DirectionalLight('#fff4dc', .55); d.position.set(2, 4, 5); s.add(d);
  const shot = o => { s.add(o); r.render(s, c); s.remove(o); return r.domElement.toDataURL(); };
  RACERS.forEach((q, i) => { const D = driver(i); D.play('Idle'); D.mixer.update(.5); c.position.set(.8, 1.95, 4.1); c.lookAt(0, 1.62, 0); q.img = shot(D.obj); });
  KARTS.forEach((q, i) => { const g = cartShell(i, '#b3283f').inner, b = q.bike; c.position.set(b ? 7.4 : 5.5, b ? 3.2 : 4, b ? 4.2 : 6.5); if (q.truck) c.position.multiplyScalar(1.25); c.lookAt(0, b ? 1.25 : .9, b ? -.1 : .2); q.img = shot(g); });
  for (const k in ITEMS) { const b = ITEMS[k].use || k, n = ITEMS[k].n || 1, g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = itemMesh(b); if (b === 'shield') m.children[0].rotation.x = -.3, m.children[0].position.y = .9; if (b === 'arrow') m.children[0].rotation.set(0, 0, -.8); if (n > 1) m.position.set([-.95, .95, 0][i], [-.35, -.35, .75][i], i * .2), m.scale.setScalar(.8); g.add(m); } c.position.set(1.2, 2.5, 5.6); c.lookAt(0, b === 'slime' ? .2 : .8, 0); ICON[k] = shot(g); }
  { const g = model('chest_gold', 1.6); c.position.set(2, 3, 5.6); c.lookAt(0, .9, 0); ICON.chest = shot(g); const q = model('coin', 5); q.rotation.x = 1.2; q.position.y = .9; ICON.coin = shot(q); }
  for (const id of [...new Set(CUPS.map(c => c.land)), 'tree_single_A', 'mountain_B', 'trees_A_medium', 'tower_A_red', 'home_A_red', 'tent', 'crypt', 'ribcage', 'cloud_big', 'watermill_blue', 'castle_yellow', 'tree_pine_orange_large', 'church_red', 'tree_dead_large']) { const m = model(id, 1), g = geo(id); g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), G = new THREE.Group(); m.scale.setScalar(2 / w); m.rotation.y = .6; m.position.y = -b.min.y * 2 / w; G.add(m); c.position.set(0, 2.6, 5); c.lookAt(0, .85, 0); ICON['m_' + id] = shot(G); }
  for (const k in TOWERS) { const g = new THREE.Group(), t = towerMesh(k, true), b = TOWERS[k].road; t.scale.setScalar(b ? .34 : .24); t.position.y = b ? .2 : -.4; g.add(t); c.position.set(1.4, 2.7, 5.6); c.lookAt(0, .9, 0); ICON['t_' + k] = shot(g); }
  for (const k in SPELLS) { const g = itemMesh(SPELLS[k].icon); c.position.set(1.2, 2.5, 5.6); c.lookAt(0, .8, 0); ICON['s_' + k] = shot(g); }
  r.dispose(); r.forceContextLoss();
}
