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
  { id: 'Skeleton_Rogue', name: 'Rattle', title: 'Locksmith, retired twice', color: '#d19a26', spd: 3, acc: 4, han: 3, wgt: 2, bio: 'Light on the reins. Light on everything, really.', cry: 'No guts, all glory!' },
  { id: 'Skeleton_Minion', name: 'Tib', title: 'Assistant to Nobody', color: '#d57a9c', spd: 2, acc: 5, han: 5, wgt: 1, bio: 'Entered by mistake and is far too pleased to leave.', cry: 'Is this the queue?' },
  { id: 'Rogue_Hooded', name: 'Nightjar', title: 'Poacher of the Gloamwood', color: '#47606e', spd: 4, acc: 4, han: 2, wgt: 2, bio: 'Nobody has seen this face and finished ahead of it.', cry: 'Shh.' },
  { id: 'King', name: 'King Osric', title: 'The Impatient', color: '#b98a1e', spd: 5, acc: 2, han: 2, wgt: 4, bio: 'Declared himself the winner in spring. Is here to collect.', cry: 'Make way, that is an order!', mix: { body: 'Knight', head: 'Knight', hat: 'crown', tint: '#ffd98a', noHat: 1 } },
  { id: 'Rosalind', name: 'Dame Rosalind', title: 'Champion of the Lists', color: '#b23a6a', spd: 4, acc: 3, han: 4, wgt: 3, bio: 'Unhorsed forty men in a day, then helped them look for their teeth.', cry: 'Lances up!', mix: { body: 'Knight', head: 'Mage', tint: '#f2b8cf', noHat: 1 } },
  { id: 'Jack', name: 'Old Jack', title: 'Keeper of the Patch', color: '#d9661f', spd: 3, acc: 3, han: 5, wgt: 2, bio: 'Freshly carved every autumn. The expression is always the same.', cry: 'Trick!', mix: { body: 'Skeleton_Rogue', model: 'pumpkin_orange_jackolantern', noHat: 1 } },
  { id: 'Snaggle', name: 'Snaggle', title: 'Goblin of Independent Means', color: '#6f9a2c', spd: 3, acc: 5, han: 3, wgt: 1, bio: 'Built the cart from parts of your cart.', cry: 'Finders keepers!', mix: { body: 'Rogue', head: 'Barbarian', hat: 'ears', skin: '#8fce52', tint: '#d8c89a', noHat: 1 } },
  { id: 'Barley', name: 'Brother Barley', title: 'Cellarer of Saint Odo\'s', color: '#7a5230', spd: 4, acc: 1, han: 3, wgt: 5, bio: 'Took a vow of silence. It was going well until the second corner.', cry: 'Bless this mess!', mix: { body: 'Mage', head: 'Barbarian', tint: '#c9a27a', noHat: 1 } },
];
const KARTS = [
  { name: 'Oak Wagon', blurb: 'Steady all round', spd: 0, acc: 0, han: 0, wgt: 0, seat: .52 },
  { name: 'Barrel Runner', blurb: 'Fast, slow to start', spd: 1, acc: -1, han: 0, wgt: 0, seat: .78 },
  { name: 'Siege Ram', blurb: 'Heavy and hard to shove', spd: 1, acc: 0, han: -1, wgt: 1, seat: .72 },
  { name: 'Royal Chariot', blurb: 'Sharp steering', spd: -1, acc: 0, han: 1, wgt: 0, seat: .52 },
  { name: 'Hay Hauler', blurb: 'Barely notices the grass', spd: -1, acc: 1, han: 0, wgt: 0, seat: .8, rough: 1 },
  { name: 'Cauldron Cart', blurb: 'Iron, round, unstoppable', spd: 1, acc: -2, han: 0, wgt: 2, seat: .62 },
  { name: 'Coffin Coach', blurb: 'One careful owner', spd: 2, acc: -1, han: -1, wgt: 0, seat: .7 },
  { name: 'Feast Table', blurb: 'Quick off the mark, still laid', spd: -1, acc: 2, han: -1, wgt: 1, seat: 1 },
  { name: 'Hobby Horse', blurb: 'Bike. Nimble, tight drifts', spd: 0, acc: 1, han: 1, wgt: -2, seat: .85, bike: 1 },
  { name: 'Wheelwright', blurb: 'Bike. Tall wheel, top speed', spd: 2, acc: -1, han: 0, wgt: -1, seat: 1.45, bike: 1 },
  { name: 'Boar Chopper', blurb: 'Bike. Tusks first', spd: 1, acc: 0, han: 0, wgt: 0, seat: .8, bike: 1 },
  { name: 'Broom Cycle', blurb: 'Bike. Sweeps the corners', spd: -1, acc: 1, han: 2, wgt: -2, seat: .95, bike: 1 },
];
const I_ = (name, desc, o) => ({ name, desc, ...o });
// odds: how often it appears for the leader, the middle and the back of the pack.
const ITEMS = {
  slime: I_('Slime Puddle', 'Drop it behind. Whoever rides in spins out', { odds: [26, 5, 0] }), caltrops: I_('Caltrops', 'Four iron spikes across the road behind you', { odds: [18, 5, 0] }), trap: I_('Bear Trap', 'Holds a cart fast for two seconds', { odds: [14, 5, 0] }), tar: I_('Tar Barrel', 'Leaves a wide, sticky pool', { odds: [14, 6, 0] }), decoy: I_('Cursed Chest', 'Looks like treasure. Is not', { odds: [14, 3, 0] }), wall: I_('Instant Wall', 'Raises a stone wall behind you', { odds: [12, 4, 0] }),
  ward: I_("Knight's Ward", 'Blocks one attack', { odds: [20, 6, 0] }), mirror: I_('Mirror Shield', 'Sends attacks back for eight seconds', { odds: [12, 5, 0] }), phoenix: I_('Phoenix Feather', 'Turns your next crash into a boost', { odds: [10, 6, 2] }), gold: I_('Gold Pouch', 'Three coins and a nudge', { odds: [16, 2, 0] }), magnet: I_('Lodestone', 'Pulls in every coin nearby', { odds: [12, 6, 0] }),
  shield: I_('Bouncing Shield', 'Flies straight and bounces off walls', { odds: [16, 12, 0] }), shield3: I_('Three Shields', 'Three throws', { n: 3, use: 'shield', odds: [2, 8, 0] }), arrow: I_('Seeking Arrow', 'Hunts the rider in front', { odds: [0, 16, 2] }), volley: I_('Crossbow Volley', 'A fan of five bolts', { odds: [2, 10, 2] }), bomb: I_('Black Powder', 'Thrown ahead. Large bang', { odds: [0, 10, 1] }), fire: I_('Dragon Breath', 'A roar of flame in front of you', { odds: [0, 9, 4] }), frost: I_('Frost Orb', 'Freezes riders into sliding blocks', { odds: [2, 9, 2] }),
  gale: I_('Gale Horn', 'Blows everyone near you off line', { odds: [8, 8, 1] }), hook: I_('Grapple Hook', 'Hauls you up to the next rider', { odds: [0, 10, 6] }), swap: I_('Swap Scroll', 'Trade places with the rider in front', { odds: [0, 6, 6] }), thief: I_("Thief's Glove", 'Steals the item of a rider ahead', { odds: [4, 8, 3] }), wand: I_('Storm Wand', 'Lightning on the rider in front', { odds: [0, 8, 4] }), chicken: I_('Chicken Curse', 'The rider ahead becomes poultry', { odds: [0, 8, 5] }), raven: I_('Raven Flock', 'Pecks the three leaders slower', { odds: [0, 6, 5] }),
  potion: I_('Swift Potion', 'A burst of speed', { odds: [0, 16, 5] }), potion3: I_('Three Potions', 'Three bursts', { n: 3, use: 'potion', odds: [0, 10, 18] }), boots: I_('Leaping Boots', 'One enormous jump with a glider', { n: 2, odds: [2, 8, 5] }), giant: I_('Giant Draught', 'Grow huge and squash the rest', { odds: [0, 6, 8] }), lance: I_('Jousting Lance', 'Hits whoever you ride into', { odds: [2, 9, 4] }), flail: I_('Whirling Flail', 'A spiked ball circles your cart', { odds: [6, 8, 3] }), ghostly: I_('Ghost Shroud', 'Nothing can touch you, walls included', { odds: [2, 5, 5] }), drum: I_('War Drum', 'You speed up, everyone near you slows', { odds: [2, 7, 4] }), dice: I_("Fool's Dice", 'Two random power-ups at once', { odds: [3, 6, 5] }),
  hex: I_('Blinding Hex', 'Blinds everyone ahead', { odds: [0, 7, 3] }), quake: I_('Earthshaker', 'Topples everyone ahead who is on the ground', { odds: [0, 4, 7] }), hourglass: I_('Hourglass', 'Slows every rival for four seconds', { odds: [0, 3, 8] }), crown: I_("King's Blessing", 'Unstoppable and faster for a while', { odds: [0, 4, 18] }), storm: I_('Wizard Storm', 'Shrinks every rival', { odds: [0, 1, 11] }), stone: I_('Trebuchet Stone', 'Crashes down on first place', { odds: [0, 3, 6] }), ram: I_('Battering Ram', 'Charges through the pack for you', { odds: [0, 1, 18] }),
};
for (const k in ITEMS) { const [a, b, c] = ITEMS[k].odds; ITEMS[k].w = [a, (a + b) / 2, b, b, b, (b + c) / 2, c, c]; }

const WOOD = '#9a6638', WOOD2 = '#7a4c27', DARK = '#4b2f1b', IRON = '#6d7480', GOLD = '#f0b73a';
function wheelGeo(r) {
  if (GEO['wh' + r]) return GEO['wh' + r];
  const P = [part(tor(r, r * .17), DARK, 0, 0, 0, 0, Math.PI / 2), part(tor(r * 1.08, r * .07), IRON, 0, 0, 0, 0, Math.PI / 2), part(cyl(r * .24, r * .24, r * .6, 10), IRON, 0, 0, 0, 0, 0, Math.PI / 2)];
  for (let i = 0; i < 4; i++) P.push(part(box(r * .16, r * 1.9, r * .16), WOOD, 0, 0, 0, i * Math.PI / 4));
  return GEO['wh' + r] = merge(P);
}
function bodyGeo(type, c) {
  const key = 'body' + type + c; if (GEO[key]) return GEO[key];
  const P = [], c2 = new THREE.Color(c).multiplyScalar(.7).getStyle();
  P.push(part(cyl(.07, .07, 2.5), IRON, 0, .5, 1.15, 0, 0, Math.PI / 2), part(cyl(.07, .07, 2.5), IRON, 0, .55, -1.05, 0, 0, Math.PI / 2));
  if (type === 0) {
    for (let i = -2; i <= 2; i++) P.push(part(box(.34, .16, 3.3), i % 2 ? WOOD : WOOD2, i * .35, .62, 0));
    for (const s of [-1, 1]) { P.push(part(box(.12, .5, 2.9), c, s * .92, .95, -.1), part(box(.16, .1, 3), GOLD, s * .92, 1.22, -.1)); for (const z of [-1.3, 0, 1.1]) P.push(part(box(.18, .7, .14), WOOD2, s * .96, .9, z)); }
    P.push(part(box(1.9, .55, .12), c, 0, .95, 1.55), part(box(1.9, .9, .12), c2, 0, 1.1, -1.55), part(box(1.5, .14, .9), WOOD2, 0, .98, -.6));
  } else if (type === 1) {
    P.push(part(new THREE.CylinderGeometry(.78, .6, 1.2, 14), WOOD, 0, .85, 1.1, Math.PI / 2), part(new THREE.CylinderGeometry(.78, .78, 1.3, 14, 1, false), WOOD, 0, .85, -.1, Math.PI / 2, 0, 0, 1, 1, .8), part(new THREE.CylinderGeometry(.6, .78, .9, 14), WOOD, 0, .85, -1.15, Math.PI / 2));
    for (const z of [.55, -.72]) P.push(part(tor(.79, .06), IRON, 0, .85, z)); P.push(part(tor(.64, .06), c, 0, .85, 1.6), part(cone(.55, .5, 14), c, 0, .85, 1.92, Math.PI / 2), part(tor(.64, .07), c, 0, .85, -1.5));
    P.push(part(box(1.1, .8, .14), c2, 0, 1.7, -1.2, -.2));
  } else if (type === 2) {
    P.push(part(box(1.8, .35, 3), WOOD2, 0, .68, -.15), part(cyl(.34, .34, 3, 12), WOOD, 0, .95, 1.1, Math.PI / 2), part(cyl(.42, .36, .6, 8), IRON, 0, .95, 2.5, Math.PI / 2), part(cone(.42, .55, 8), IRON, 0, .95, 3.05, Math.PI / 2));
    for (const s of [-1, 1]) { P.push(part(box(.2, .7, 2.6), WOOD, s * .95, 1, -.2)); for (const z of [-1.1, -.3, .5]) P.push(part(cone(.15, .4, 6), IRON, s * 1.15, 1.05, z, 0, 0, -s * Math.PI / 2)); P.push(part(box(.24, .16, 2.7), c, s * .95, 1.38, -.2)); }
    P.push(part(box(1.9, 1, .16), c, 0, 1.2, -1.6));
  } else if (type === 3) {
    P.push(part(box(1.5, .14, 2.6), WOOD2, 0, .62, -.1), part(new THREE.CylinderGeometry(1, .82, 1, 18, 1, true, -Math.PI * .52, Math.PI * 1.04), c, 0, 1.1, .45, 0, 0, 0, .98, 1, 1.2), part(tor(1, .07, Math.PI * 1.04), GOLD, 0, 1.6, .45, Math.PI / 2, 0, -.06, .98, 1.2, 1));
    P.push(part(sph(.26), GOLD, 0, 1.2, 1.72), part(box(1.75, 1, .14), c, 0, 1.1, -1.35), part(box(1.85, .12, .2), GOLD, 0, 1.62, -1.35)); for (const s of [-1, 1]) P.push(part(box(.1, .75, 1.8), c2, s * .9, 1, -.45), part(sph(.15, 8), GOLD, s * .9, 1.75, -1.35));
  }
  if (type === 4) { P.push(part(box(1.7, .16, 3.4), WOOD2, 0, .66, 0), part(cyl(.75, .75, 1.6, 14), '#d9b24a', 0, 1.25, 1, 0, 0, Math.PI / 2), part(tor(.76, .05), WOOD2, .4, 1.25, 1, 0, Math.PI / 2), part(tor(.76, .05), WOOD2, -.4, 1.25, 1, 0, Math.PI / 2), part(box(1.6, .5, .8), '#e3c15c', 0, 1, -1.3), part(box(1.65, .12, .12), c, 0, 1.3, -1.72)); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.push(part(box(.1, .14, 3.3), i === 1 ? c : WOOD, s * .9, .85 + i * .25, 0)); }
  if (type === 5) { P.push(part(new THREE.SphereGeometry(1.15, 18, 10, 0, 6.283, Math.PI * .42, Math.PI * .58), '#3b3f48', 0, 1.35, 0, 0, 0, 0, 1, .95, 1.25), part(tor(1.13, .12), '#565c68', 0, 1.62, 0, Math.PI / 2, 0, 0, 1, 1.25, 1), part(box(1.3, .14, 2.6), WOOD2, 0, .55, 0)); for (const s of [-1, 1]) P.push(part(tor(.28, .07), '#565c68', s * 1.25, 1.4, 0, 0, Math.PI / 2)); for (const [x, z, r] of [[.3, 1.1, .16], [-.35, 1.2, .12], [0, 1.28, .1]]) P.push(part(sph(r, 8), c, x, 1.75, z)); }
  if (type === 6) { P.push(part(box(1.5, .14, 3), WOOD2, 0, .6, 0), part(box(1.5, .7, 1.7), '#3d2a3a', 0, 1, .85), part(box(1.62, .14, 1.8), c, 0, 1.4, .85), part(box(.16, .1, 1.2), GOLD, 0, 1.49, .85), part(box(.7, .1, .16), GOLD, 0, 1.49, 1.15), part(box(1.6, 1.2, .14), '#3d2a3a', 0, 1.3, -1.4)); for (const s of [-1, 1]) P.push(part(box(.12, .55, 2.9), '#3d2a3a', s * .8, .95, 0), part(box(.16, .09, 3), GOLD, s * .8, 1.25, 0), part(cyl(.07, .07, 1.1, 8), '#efe6cf', s * .75, 2.3, -1.4), part(cone(.09, .25, 6), '#ffae34', s * .75, 2.98, -1.4)); }
  if (type === 7) { P.push(part(box(1.9, .16, 3.4), WOOD, 0, 1.02, 0), part(box(1.5, .03, 3.46), c, 0, 1.12, 0)); for (const s of [-1, 1]) for (const z of [-1.3, 1.3]) P.push(part(box(.18, .7, .18), WOOD2, s * .8, .68, z)); P.push(part(cyl(.42, .34, .08, 14), '#dfe3ea', .1, 1.18, 1), part(sph(.3, 10), '#b5622e', .1, 1.38, 1, 0, 0, 0, 1.3, .8, 1), part(cyl(.14, .12, .4, 8), IRON, -.65, 1.34, .7), part(cone(.3, .3, 3), '#f2c53d', .68, 1.28, .5, Math.PI / 2), part(box(1.2, .9, .12), WOOD2, 0, 1.55, -1.5)); }
  if (type >= 8) { P.length = 0; const R = type === 9 ? 1 : .62, rz = type === 9 ? -1.25 : -1.25; // two wheels in line
    for (const s of [-1, 1]) P.push(part(box(.08, .1, 1.5), WOOD2, s * .2, type === 9 ? .95 : .75, .75, type === 9 ? -.2 : -.1)); P.push(part(cyl(.05, .05, 1.1), IRON, 0, type === 9 ? 1.95 : 1.5, 1.15, 0, 0, Math.PI / 2));
    if (type === 8) P.push(part(box(.34, .34, 2.1), WOOD, 0, .95, -.1), part(box(.4, .9, .4), c, 0, 1.45, .95, .5), part(box(.36, .4, .85), c, 0, 1.95, 1.4, .25), part(cone(.1, .3, 5), DARK, .12, 2.3, 1.15), part(cone(.1, .3, 5), DARK, -.12, 2.3, 1.15), part(box(.1, .9, .3), '#efe1c0', 0, 1.65, .7, .5), part(sph(.06, 6), '#111', .19, 2, 1.5), part(sph(.06, 6), '#111', -.19, 2, 1.5), part(cone(.2, .9, 6), '#efe1c0', 0, .95, -1.5, -1.9));
    if (type === 9) P.push(part(box(.16, .16, 2.4), IRON, 0, 1.25, -.25, .42), part(box(.5, .14, .7), c, 0, 1.48, -.35), part(box(.1, 1, .1), IRON, 0, 1.5, 1.1), part(sph(.16, 8), GOLD, 0, 2.05, 1.3));
    if (type === 10) P.push(part(sph(.62, 14), '#6b4630', 0, 1.05, .35, 0, 0, 0, .75, .8, 1.5), part(sph(.42, 12), '#7d543a', 0, 1.2, 1.35, 0, 0, 0, .9, .9, 1.1), part(cyl(.2, .22, .3, 10), '#c98f7a', 0, 1.1, 1.85, Math.PI / 2), part(box(.5, .16, .9), c, 0, 1.45, -.4), part(box(.1, .4, 1.4), '#2b1a12', 0, 1.62, .4)); if (type === 10) for (const s of [-1, 1]) P.push(part(cone(.08, .5, 6), '#fff2d8', s * .26, 1.2, 1.8, .3, 0, -s * .5), part(cone(.12, .3, 5), '#6b4630', s * .28, 1.62, 1.2), part(cyl(.07, .1, 1.2, 8), IRON, s * .35, .75, -1.3, 1.35));
    if (type === 11) P.push(part(cyl(.09, .09, 3.2, 8), WOOD, 0, 1.1, .1, Math.PI / 2), part(cone(.42, 1.2, 10), '#d9b24a', 0, 1.1, -1.9, Math.PI / 2), part(cyl(.2, .2, .2, 10), c, 0, 1.1, -1.35, Math.PI / 2), part(box(.4, .12, .8), c, 0, 1.22, -.3), part(sph(.2, 8), '#ffcf5a', 0, 1.35, 1.75), part(box(.06, .5, .06), IRON, 0, 1.3, 1.5)); }
  return GEO[key] = merge(P);
}
const WHEELS = ki => KARTS[ki].bike ? (ki === 9 ? [[0, 1.15, 1.05], [0, -1.25, .42]] : [[0, 1.25, .62], [0, -1.25, .62]]) : [[-1.15, 1.15, .5], [1.15, 1.15, .5], [-1.15, -1.05, .58], [1.15, -1.05, .58]];
function makeKart(ri, ki) {
  const r = RACERS[ri], g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); g.rotation.order = 'YXZ';
  const body = new THREE.Mesh(bodyGeo(ki, r.color), MAT.vc); body.castShadow = true; inner.add(body);
  const wheels = [];
  for (const [x, z, R] of WHEELS(ki)) { const w = new THREE.Group(), m = new THREE.Mesh(wheelGeo(R), MAT.vc); m.castShadow = true; w.position.set(x, R, z); w.add(m); w.front = z > 0; w.r = R; w.m = m; inner.add(w); wheels.push(w); }
  // pennant so each rider is easy to spot
  const pole = new THREE.Mesh(GEO.pole || (GEO.pole = merge([part(cyl(.035, .035, 2.6, 6), DARK, 0, 1.3, 0)])), MAT.vc); const px = KARTS[ki].bike ? -.3 : -.85; pole.position.set(px, .8, -1.45); inner.add(pole);
  const fk = 'flag' + r.color, flag = new THREE.Mesh(GEO[fk] || (GEO[fk] = merge([part(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, .5, 0, 0, -.2, 0, 0, .15, -1.15]), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 1, 0, 0, 1, 0, 0]), 3)), r.color)])), MAT.vc); flag.position.set(px, 2.9, -1.47); inner.add(flag);
  const drv = driver(ri); drv.obj.position.set(0, KARTS[ki].seat, KARTS[ki].bike ? -.45 : -.55); inner.add(drv.obj);
  return { g, inner, wheels, flag, mixer: drv.mixer, play: drv.play, drv: drv.obj };
}
function gliderGeo(c) { // striped cloth wing above the rider, ropes down to the cart
  const key = 'wing' + c; if (GEO[key]) return GEO[key]; const P = [], pos = [], n = 10, W = 3.6;
  const at = (i, e) => { const u = i / n * 2 - 1; return [u * W, 5.2 - u * u * 1.35 + (e ? -.28 : 0), e ? -1.35 + Math.abs(u) * .5 : 1.25 - Math.abs(u) * .9]; };
  for (let i = 0; i < n; i++) { const g = new THREE.BufferGeometry(), a = at(i, 0), b = at(i + 1, 0), d = at(i, 1), e = at(i + 1, 1); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...a, ...b, ...d, ...b, ...e, ...d]), 3)); g.computeVertexNormals(); P.push(part(g, i % 2 ? '#f4e6c4' : c)); }
  for (const s of [-1, 1]) for (const [i, z] of [[1, .6], [4, .9]]) { const a = new V3(s * at(i, 0)[0] * -1, at(i, 0)[1], at(i, 0)[2]), b = new V3(s * .8, 1.3, z * .4), m = a.clone().add(b).multiplyScalar(.5), L = a.distanceTo(b), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), a.clone().sub(b).normalize()), g = cyl(.03, .03, L, 5); g.applyQuaternion(q); P.push(part(g, DARK, m.x, m.y, m.z)); }
  return GEO[key] = merge(P);
}
function driver(ri) {
  const C = CHAR[RACERS[ri].id], obj = THREE.SkeletonUtils.clone(C.scene), mixer = new THREE.AnimationMixer(obj); let cur;
  const play = n => { const a = mixer.clipAction(C.clips[n]); if (a === cur) return; a.reset().play(); if (cur) cur.crossFadeTo(a, .2); cur = a; };
  play('Sit_Chair_Idle'); mixer.update(Math.random()); return { obj, mixer, play };
}

function itemMesh(k) { // world and icon version of each item
  const g = new THREE.Group(), add = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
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
    case 'golem': P(k, () => [part(new THREE.IcosahedronGeometry(.95, 0), '#4a343a', 0, .95, 0), part(cone(.22, .9, 5), '#33242a', .55, 1.9, 0, 0, 0, -.5), part(cone(.22, .9, 5), '#33242a', -.55, 1.9, 0, 0, 0, .5), part(box(.36, .16, .2), '#ffc53a', .36, 1.15, .8, 0, .3, .3), part(box(.36, .16, .2), '#ffc53a', -.36, 1.15, .8, 0, -.3, -.3), part(box(.8, .2, .2), '#ff6a14', 0, .62, .8), part(new THREE.IcosahedronGeometry(.45, 0), '#33242a', 1.05, .4, .2), part(new THREE.IcosahedronGeometry(.45, 0), '#33242a', -1.05, .4, .2)]); break;
    case 'hourglass': P(k, () => [part(cone(.55, .8, 12), '#f0d48a', 0, .55, 0), part(cone(.55, .8, 12), '#d8f0f5', 0, 1.35, 0, Math.PI), part(cyl(.7, .7, .14, 14), WOOD, 0, .1, 0), part(cyl(.7, .7, .14, 14), WOOD, 0, 1.8, 0), ...[0, 2.09, 4.19].map(a => part(cyl(.06, .06, 1.7, 6), GOLD, Math.sin(a) * .6, .95, Math.cos(a) * .6))]); break;
  }
}

function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

// New riders are made from parts: the packs share one skeleton, so heads can be swapped.
function mixRider(x) {
  const B = CHAR[x.body], scene = THREE.SkeletonUtils.clone(B.scene); let bone; const kill = [], mats = new Map(), tint = (m, c) => { const k = m.uuid + c; if (!mats.has(k)) { const q = m.clone(); q.color = new THREE.Color(c); mats.set(k, keep(q)); } return mats.get(k); };
  scene.traverse(o => { if (o.isBone && o.name === 'head') bone = o; if (!o.isMesh) return; if (/_(Helmet|Hat|Hood)/.test(o.name) || /_(Head|Jaw|Eyes)/.test(o.name) && (x.head || x.model)) return kill.push(o); if (x.tint) o.material = tint(o.material, x.skin && /Arm/.test(o.name) ? x.skin : x.tint); });
  kill.forEach(o => o.parent.remove(o)); scene.updateMatrixWorld(true);
  const put = (m, y, s) => { m.position.set(0, y, 0); m.scale.setScalar(s); m.castShadow = true; m.frustumCulled = false; bone.add(m); return m; };
  if (x.head) { const H = CHAR[x.head].scene; let src; H.traverse(o => { if (o.isSkinnedMesh && /_Head/.test(o.name)) src = o; }); const i = src.skeleton.bones.findIndex(b => b.name === 'head'), g = src.geometry.clone(); g.applyMatrix4(src.bindMatrix); g.applyMatrix4(src.skeleton.boneInverses[i]); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); const m = new THREE.Mesh(keep(g), keep(new THREE.MeshLambertMaterial({ map: src.material.map, color: x.skin || '#ffffff', side: THREE.DoubleSide }))); put(m, 0, 1); }
  if (x.model) put(model(x.model, .92), -.06, .92);
  if (x.hat === 'crown') put(itemMesh('crown'), .78, .52);
  if (x.hat === 'ears') put(new THREE.Mesh(merge([part(cone(.16, .75, 5), x.skin, .72, .45, 0, 0, 0, -1.25), part(cone(.16, .75, 5), x.skin, -.72, .45, 0, 0, 0, 1.25), part(cone(.13, .4, 6), x.skin, 0, .38, .62, 1.5)]), MAT.vc), 0, 1);
  return { scene, clips: B.clips };
}

async function loadAssets(onStep) {
  const loadTex = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.needsUpdate = true; ok(t); }; im.onerror = no; im.src = src; });
  for (const k in ASSETS.tex) { const t = TEX[k] = await loadTex(ASSETS.tex[k]); t.flipY = false; }
  for (const k of ['h', 'd', 'q', 'f', 'Knight', 'Barbarian', 'Mage', 'Rogue']) MAT[k] = keep(new THREE.MeshLambertMaterial({ map: TEX[k], side: THREE.DoubleSide }));
  MAT.vc = keep(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  MAT.glow = keep(new THREE.MeshBasicMaterial({ color: '#ffef5a', skinning: true }));
  let n = 0; const L = new THREE.GLTFLoader();
  const base = RACERS.filter(r => !r.mix), ALL = [...base, ...RACERS.filter(r => r.mix)];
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
  KARTS.forEach((q, i) => { const g = new THREE.Group(); g.add(new THREE.Mesh(bodyGeo(i, '#b3283f'), MAT.vc)); for (const [x, z, R] of WHEELS(i)) { const m = new THREE.Mesh(wheelGeo(R), MAT.vc); m.position.set(x, R, z); g.add(m); } c.position.set(5.5, 4, 6.5); c.lookAt(0, .9, .2); q.img = shot(g); });
  for (const k in ITEMS) { const b = ITEMS[k].use || k, n = ITEMS[k].n || 1, g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = itemMesh(b); if (b === 'shield') m.children[0].rotation.x = -.3, m.children[0].position.y = .9; if (b === 'arrow') m.children[0].rotation.set(0, 0, -.8); if (n > 1) m.position.set([-.95, .95, 0][i], [-.35, -.35, .75][i], i * .2), m.scale.setScalar(.8); g.add(m); } c.position.set(1.2, 2.5, 5.6); c.lookAt(0, b === 'slime' ? .2 : .8, 0); ICON[k] = shot(g); }
  { const g = model('chest_gold', 1.6); c.position.set(2, 3, 5.6); c.lookAt(0, .9, 0); ICON.chest = shot(g); const q = model('coin', 5); q.rotation.x = 1.2; q.position.y = .9; ICON.coin = shot(q); }
  for (const id of [...new Set(CUPS.map(c => c.land)), 'tree_single_A', 'mountain_B', 'trees_A_medium', 'tower_A_red', 'home_A_red', 'tent', 'crypt', 'ribcage', 'cloud_big', 'watermill_blue', 'castle_yellow', 'tree_pine_orange_large', 'church_red', 'tree_dead_large']) { const m = model(id, 1), g = geo(id); g.computeBoundingBox(); const b = g.boundingBox, w = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), G = new THREE.Group(); m.scale.setScalar(2 / w); m.rotation.y = .6; m.position.y = -b.min.y * 2 / w; G.add(m); c.position.set(0, 2.6, 5); c.lookAt(0, .85, 0); ICON['m_' + id] = shot(G); }
  for (const k in TOWERS) { const g = new THREE.Group(), t = towerMesh(k, true), b = TOWERS[k].road; t.scale.setScalar(b ? .34 : .24); t.position.y = b ? .2 : -.4; g.add(t); c.position.set(1.4, 2.7, 5.6); c.lookAt(0, .9, 0); ICON['t_' + k] = shot(g); }
  for (const k in SPELLS) { const g = itemMesh(SPELLS[k].icon); c.position.set(1.2, 2.5, 5.6); c.lookAt(0, .8, 0); ICON['s_' + k] = shot(g); }
  r.dispose(); r.forceContextLoss();
}
