// The Outfitter: hats, paint, wheels, flags, horns and trails, bought with coins that carry over from every race.
// A look is six small numbers, one per shelf, so it is cheap to send to other players: [hat, paint, wheels, flag, horn, trail]. 0 is always "none".
const SHELVES = [
  { id: 'hat', name: 'Hats' }, { id: 'paint', name: 'Paint' }, { id: 'wheel', name: 'Wheels' }, { id: 'flag', name: 'Flags' }, { id: 'horn', name: 'Horns' }, { id: 'trail', name: 'Trails' },
];
const WARES = {
  hat: [['Your own', 0], ['Party Cone', 30], ['Horned Helm', 60], ["Wizard's Hat", 70], ['Jester Cap', 70], ['Top Hat', 90], ['Flower Wreath', 50], ['Bucket', 20], ['Wedge of Cheese', 60], ['Antlers', 80], ['Nesting Hen', 120], ['Halo', 160], ['Golden Crown', 300]],
  paint: [['Your own', 0], ['Madder Red', 30, '#c0281f'], ['Woad Blue', 30, '#2a5fb8'], ['Forest Green', 30, '#2f7a38'], ['Rose', 40, '#e8709c'], ['Violet', 40, '#7a3fc0'], ['Tangerine', 40, '#f07a1c'], ['Soot', 50, '#26222a'], ['Ivory', 50, '#f4ecd8'], ['Sea Glass', 60, '#4fd0b8'], ['Gold Leaf', 200, '#f2b632'], ['Copper', 90, '#b8643a'], ['Midnight', 70, '#1f2a5a'], ['Silver Leaf', 160, '#c8d2de'], ['Moss', 50, '#7a8a3a'], ['Plum', 60, '#6a2450'], ['Sky', 50, '#7cc4f0']],
  wheel: [['Oak', 0], ['Gilded', 90], ['Cheese', 70], ['Daisy', 60], ['Shield', 70], ['Bone', 80], ['Sunburst', 110]],
  flag: [['Pennant', 0], ['Skull', 50], ['Chequers', 40], ['Heart', 40], ['Dragon Tail', 80], ['Rainbow', 90], ['Royal Arms', 120]],
  horn: [['None', 0], ['Goat', 30], ['Hunting Horn', 50], ['Duck', 40], ['Church Bell', 60], ['Cow', 40], ['Fanfare', 100]],
  trail: [['None', 0], ['Petals', 60], ['Stars', 80], ['Bubbles', 60], ['Ghost Fire', 100], ['Gold Dust', 120], ['Rainbow', 180]],
};
const cleanLook = L => SHELVES.map((s, i) => { const v = Array.isArray(L) ? L[i] | 0 : 0; return v > 0 && v < WARES[s.id].length ? v : 0; });

const HATS = [null,
  () => [part(cone(.3, .85, 16), '#e0527e', 0, 1.14, 0), ...[.2, .45].map((y, i) => part(tor(.24 - i * .09, .035), '#ffe14d', 0, .86 + y, 0, Math.PI / 2)), part(sph(.11, 10), '#ffffff', 0, 1.6, 0)],
  () => [part(new THREE.SphereGeometry(.5, 18, 9, 0, 6.283, 0, 1.6), '#8d95a3', 0, .6, 0), part(tor(.5, .06), GOLD, 0, .6, 0, Math.PI / 2), part(box(.1, .5, .9), '#6d7480', 0, .82, 0), ...[1, -1].flatMap(q => [rod([q * .42, .78, 0], [q * .78, .94, 0], .14, '#fff2d8', .11), rod([q * .78, .94, 0], [q * .92, 1.36, 0], .11, '#fff2d8', .02)])],
  () => [part(cyl(.72, .72, .06, 22), '#3a3f9c', 0, .78, 0), part(cone(.42, 1.1, 18), '#3a3f9c', 0, 1.32, -.03, -.08), part(tor(.42, .06), GOLD, 0, .84, 0, Math.PI / 2), ...[[.22, 1.05, .28], [-.2, 1.2, .24], [.03, 1.42, .17]].map(p => part(new THREE.OctahedronGeometry(.085), '#ffe14d', ...p))],
  () => [part(tor(.44, .12), '#f4e6c4', 0, .68, 0, Math.PI / 2), ...[[.42, '#c0281f', 1.1], [-.42, '#2a5fb8', -1.1]].flatMap(([x, c, r]) => [rod([x * .3, .8, 0], [x * 1.4, 1.18, 0], .28, c, .15), rod([x * 1.4, 1.18, 0], [x * 2.1, .86, 0], .15, c, .04), part(sph(.1, 8), '#ffe14d', x * 2.15, .78, 0)]), rod([0, .8, 0], [0, 1.4, -.2], .28, '#f0b73a', .1), part(sph(.1, 8), '#ffffff', 0, 1.46, -.22)],
  () => [part(cyl(.66, .66, .06, 24), '#231c26', 0, .78, 0), part(cyl(.44, .4, .72, 22), '#231c26', 0, 1.14, 0), part(cyl(.425, .415, .15, 22), '#c0281f', 0, .9, 0)],
  () => Array.from({ length: 11 }, (_, i) => { const a = i * .571, x = Math.sin(a) * .47, z = Math.cos(a) * .47; return [part(sph(.15, 8), ['#ff7ab0', '#ffe14d', '#ffffff', '#b48cff'][i % 4], x, .74, z), part(sph(.06, 6), '#f0a020', x * 1.2, .78, z * 1.2), part(sph(.12, 6), '#4f9a3c', Math.sin(a + .28) * .46, .7, Math.cos(a + .28) * .46, 0, 0, 0, 1, .5, 1)]; }).flat(),
  () => [part(new THREE.CylinderGeometry(.42, .55, .68, 18), '#9aa1ad', 0, .9, 0), part(tor(.55, .05), '#6d7480', 0, .57, 0, Math.PI / 2), part(tor(.49, .035), '#6d7480', 0, .86, 0, Math.PI / 2), part(tor(.4, .03, Math.PI), '#4b2f1b', 0, .6, .4, .9, 0, Math.PI)],
  () => [part(new THREE.CylinderGeometry(.75, .75, .42, 3), '#f7c83a', 0, .98, 0), part(new THREE.CylinderGeometry(.76, .76, .06, 3), '#e08a1e', 0, 1.2, 0), ...[[.3, .98, .38], [-.2, 1.05, .4], [.05, .9, .42]].map(([x, y, z]) => part(sph(.1, 8), '#d89a1c', x, y, z, 0, 0, 0, 1, 1, .5))],
  () => [1, -1].flatMap(q => [rod([q * .2, .72, 0], [q * .42, 1.3, -.05], .07, '#8a5f3a', .055), rod([q * .42, 1.3, -.05], [q * .85, 1.72, .08], .055, '#8a5f3a', .025), rod([q * .42, 1.3, -.05], [q * .26, 1.72, .1], .05, '#8a5f3a', .02), rod([q * .62, 1.5, 0], [q * .95, 1.45, .2], .04, '#8a5f3a', .02), part(cone(.13, .36, 8), '#b98a5a', q * .5, .62, 0, 0, 0, -q * 1.3)]),
  () => [part(cyl(.48, .34, .2, 14), '#c9a04a', 0, .86, 0), part(sph(.36, 14), '#fffaf0', 0, 1.14, 0, 0, 0, 0, 1, .85, 1.2), part(sph(.2, 12), '#fffaf0', 0, 1.5, .3), part(cone(.07, .2, 6), '#f2a02a', 0, 1.48, .55, Math.PI / 2), part(box(.05, .18, .24), '#d8324a', 0, 1.72, .28), part(cone(.2, .42, 6), '#efe2c8', 0, 1.3, -.42, -.9), ...[1, -1].map(q => part(sph(.035, 6), '#1a1210', q * .12, 1.55, .45))],
  () => [part(new THREE.TorusGeometry(.46, .06, 10, 30), '#ffe98a', 0, 1.36, 0, Math.PI / 2 - .12)],
  () => [part(new THREE.CylinderGeometry(.5, .45, .3, 20, 1, true), GOLD, 0, .84, 0), part(tor(.455, .06), '#d08f1c', 0, .7, 0, Math.PI / 2), ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i * .8976, x = Math.sin(a) * .49, z = Math.cos(a) * .49; return [part(cone(.14, .38, 4), GOLD, x, 1.1, z, 0, a), part(sph(.07, 8), i % 2 ? '#d8324a' : '#3f8fe0', x, 1.33, z)]; })],
];
const hatMesh = n => { const m = new THREE.Mesh(GEO['hat' + n] || (GEO['hat' + n] = merge(HATS[n]())), n === 11 ? MAT.halo2 || (MAT.halo2 = keep(new THREE.MeshBasicMaterial({ color: '#ffe98a' }))) : MAT.vc); m.castShadow = true; m.frustumCulled = false; return m; };
// swaps whatever a rider has on their head. o: a cloned rider
function wearHat(o, n, ri) {
  if (!n) return; const bones = []; o.traverse(q => { if (q.isBone && q.name === 'head') bones.push(q); if (/_(Helmet|Hat|Hood)/.test(q.name) || q.name === 'ownHat') q.visible = false; });
  const id = RACERS[ri].id, up = { Jack: .12, Thumb: .18, Squidge: .22, Biscuit: .1, Wisp: .1, Cinder: .08 }[id] || 0, tw = []; o.traverse(q => { if (q.name === 'twinA' || q.name === 'twinB') tw.push(q); }); for (const b of tw.length ? tw : bones) { const m = hatMesh(n); m.position.y = up; b.add(m); }
}

// other sorts of wheel. Same size as the oak ones
function fancyWheel(r, n) {
  const key = 'fw' + n + '-' + r; if (GEO[key]) return GEO[key]; const X = Math.PI / 2, rim = (c, t = .15) => part(tor(r, r * t), c, 0, 0, 0, 0, X), hub = (c, s = .24) => part(cyl(r * s, r * s, r * .6, 12), c, 0, 0, 0, 0, 0, X), spoke = (c, k, w = .16) => Array.from({ length: k }, (_, i) => part(box(r * w, r * 1.9, r * w), c, 0, 0, 0, i * Math.PI / k)), disc = (c, s = .95, t = .3) => part(cyl(r * s, r * s, r * t, 26), c, 0, 0, 0, 0, 0, X);
  const around = (k, s, f) => Array.from({ length: k }, (_, i) => { const a = i * 6.2832 / k; return f(Math.sin(a) * r * s, Math.cos(a) * r * s, a, i); });
  return GEO[key] = merge([null,
    () => [rim(GOLD, .17), part(tor(r * 1.07, r * .06), '#fff2c0', 0, 0, 0, 0, X), ...spoke('#f7d070', 5), hub('#d8324a')],
    () => [disc('#f7c83a', 1.08, .36), part(cyl(r * 1.1, r * 1.1, r * .24, 26), '#e08a1e', 0, 0, 0, 0, 0, X), ...[[.5, .2], [-.4, .5], [-.2, -.55], [.45, -.4], [.05, .05]].flatMap(([y, z]) => [1, -1].map(q => part(sph(r * .16, 8), '#c9861a', q * r * .17, y * r, z * r, 0, 0, 0, .3, 1, 1)))],
    () => [rim('#4f9a3c', .1), ...around(8, .55, (y, z, a) => part(sph(r * .3, 10), '#ffffff', 0, y, z, -a + X, 0, 0, .5, .7, 1.5)), hub('#ffce2a', .32)],
    () => [disc('#2a5fb8', .98, .24), rim('#c2c8d2', .13), ...[0, 1].map(i => part(box(r * .3, r * 1.9, r * .34), '#f4ecd8', 0, 0, 0, i * X)), hub('#c2c8d2', .26), ...around(8, .98, (y, z) => part(sph(r * .09, 6), '#f4ecd8', r * .14, y, z))],
    () => [rim('#efe6cf', .13), ...Array.from({ length: 3 }, (_, i) => part(box(r * .13, r * 1.8, r * .13), '#efe6cf', 0, 0, 0, i * Math.PI / 3)), ...around(6, .9, (y, z) => part(sph(r * .17, 8), '#fffaf0', 0, y, z)), part(sph(r * .34, 12), '#fffaf0', 0, 0, 0, 0, 0, 0, 1.1, 1, 1), ...[1, -1].flatMap(q => [.13, -.13].map(z => part(sph(r * .09, 8), '#1a1210', q * r * .34, r * .06, z * r)))],
    () => [rim('#f07a1c', .12), ...around(10, .62, (y, z, a, i) => part(cone(r * .17, r * .72, 4), i % 2 ? '#ffe14d' : '#ff8a2a', 0, y, z, X - a, 0, 0)), disc('#ffce2a', .42, .42)],
  ][n]());
}
// flags hang from the pole: 0 at the pole, running back along -z
const flat = (pts, c, x = 0) => { const p = []; for (let i = 1; i < pts.length - 1; i++) for (const q of [pts[0], pts[i], pts[i + 1]]) p.push(x, q[1], -q[0]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.map((_, i) => i % 3 ? 0 : 1)), 3)); return part(g, c); };
const both = (pts, c) => [flat(pts, c, .012), flat(pts, c, -.012)], quad = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], round = (x, y, r, n = 14, sy = 1) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283) * r, y + Math.sin(i / n * 6.283) * r * sy]);
const FLAGS = [null,
  c => [flat(quad(0, .5, 1.25, -.4), '#1b1718'), ...both(round(.62, .12, .27), '#f4ecd8'), ...both(quad(.5, -.08, .74, -.25), '#f4ecd8'), ...[.52, .72].flatMap(x => [flat(round(x, .12, .075, 10), '#1b1718', .02), flat(round(x, .12, .075, 10), '#1b1718', -.02)])],
  c => Array.from({ length: 20 }, (_, i) => { const x = i % 5, y = i / 5 | 0; return flat(quad(x * .26, .5 - y * .23, x * .26 + .26, .27 - y * .23), (x + y) % 2 ? '#1b1718' : '#f8f4ea'); }),
  c => [flat(quad(0, .5, 1.2, -.4), '#fff0f2'), ...both(round(.47, .15, .18), '#e0284a'), ...both(round(.75, .15, .18), '#e0284a'), ...both([[.31, .08], [.91, .08], [.61, -.28]], '#e0284a')],
  c => [flat([[0, .5], [1.1, .3], [2.1, .12], [1.1, -.12], [0, -.4]], '#2f8a3c'), flat([[0, .18], [1.1, .13], [2.05, .12], [1.1, .02], [0, -.1]], '#ffe14d', .012), flat([[0, .18], [1.1, .13], [2.05, .12], [1.1, .02], [0, -.1]], '#ffe14d', -.012), ...[.2, .6, 1, 1.4].map((x, i) => flat([[x, .48 - i * .07], [x + .3, .42 - i * .07], [x + .22, .64 - i * .07]], '#e0542a'))],
  c => ['#e0284a', '#f07a1c', '#ffe14d', '#3fae4a', '#2a7fd8', '#7a3fc0'].map((q, i) => flat([[0, .5 - i * .15], [1.5 - i * .02, .5 - i * .15], [1.35 - i * .02, .35 - i * .15], [0, .35 - i * .15]], q)),
  c => [flat(quad(0, .5, 1.3, -.45), '#9c1f30'), flat(quad(0, .5, .65, .02), '#2a4f9c', .01), flat(quad(0, .5, .65, .02), '#2a4f9c', -.01), flat(quad(.65, .02, 1.3, -.45), '#2a4f9c', .01), flat(quad(.65, .02, 1.3, -.45), '#2a4f9c', -.01), ...both([[.4, -.12], [.4, .18], [.52, .06], [.65, .24], [.78, .06], [.9, .18], [.9, -.12]], '#ffce3a')],
];
const flagMesh = (n, c) => { const k = 'flg' + n + (n ? '' : c); return new THREE.Mesh(GEO[k] || (GEO[k] = merge(FLAGS[n](c))), MAT.vc); };

const TRAILC = [null, ['#ff9ac8', '#ffd0e4', '#ffffff'], ['#ffe14d', '#fff6c8', '#ffb03a'], ['#bfeeff', '#ffffff', '#a8d8ff'], ['#5affc0', '#8affe0', '#2ad0a0'], ['#ffce3a', '#fff0a8', '#e89a1c'], ['#ff4a4a', '#ff9a2a', '#ffe14d', '#4ae06a', '#4aa8ff', '#b46aff']];
function trailFx(k, dt) { // left behind a cart whenever it is moving at a fair lick
  const n = k.look && k.look[5]; if (!n || k.v < 14 || Math.random() > dt * (k.boost > 0 ? 46 : 22)) return; const C = TRAILC[n], s = Math.sin(k.h), c = Math.cos(k.h), w = rnd1() * 1.8, x = k.x - s * 2 + c * w, z = k.z - c * 2 - s * w;
  if (n === 1) return dust.add(x, k.y + .8 + Math.random(), z, pickOf(C), .24, 1.3, rnd1() * 5, 2, rnd1() * 5, 3); if (n === 6) { const i = clock * 10 % 6 | 0, q = (i - 2.5) * .34; return fx.glow.add(k.x - s * 2 + c * q, k.y + .9, k.z - c * 2 - s * q, C[i], 1.5, .95); }
  fx.glow.add(x, k.y + .5 + Math.random() * 1.2, z, pickOf(C), [0, 0, 1.7, 1.1, 2.3, 1.3][n], [0, 0, .8, 1.2, .9, 1][n], { k: n === 3 ? 2 : n === 4 ? 0 : 1, vy: n === 4 ? 4 : n === 3 ? 2.5 : 1, g: n === 5 ? 5 : 0 });
}

// ---------- coins carried home
const PAY = [30, 24, 20, 16, 12, 10, 8, 6];
const Purse = {
  own: (s, n) => !n || (save.own[s] || []).includes(n),
  look: p2 => cleanLook(p2 ? save.wear2 : save.wear).map((n, i) => Purse.own(SHELVES[i].id, n) ? n : 0),
  add(n) { save.purse += n; keepSave(); return n; },
  earn(R, res) { let v = 0; for (const k of R.karts) if (k.me && R.mode === 'race') { const i = res.findIndex(r => r.id === k.id); v += (k.coins | 0) + (i >= 0 ? PAY[i] || 5 : 0); } if (R.hand && R.hand.local) v += Math.min(40, (R.hand.score | 0) / 4 | 0); return v ? this.add(v) : 0; },
};
