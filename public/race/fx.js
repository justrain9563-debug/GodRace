// Special effects: glowing particles, shockwaves, domes, lightning, chains and beams, and the look of every power-up.
// Nothing in here changes the race. It only draws.
const rnd1 = () => Math.random() - .5, pickOf = L => L[Math.random() * L.length | 0];
// places a point on a tipped road where it is drawn, and turns its speed to match
const _lm = { m: null };
function liftPoint(q) { // q: {x,y,z,vx,vy,vz}
  const W = race && race.W; if (!W || !W.tipped) return q; const i = W.near(q.x, q.y, q.z); if (i < 0 || (race.P.roll[i] > -.004 && race.P.roll[i] < .004)) return q;
  const P = race.P, M = _lm.m || (_lm.m = new THREE.Matrix4()); W.rig(i, (q.x - P.px[i]) * P.tx[i] + (q.z - P.pz[i]) * P.tz[i], M); const v = new V3(q.x, q.y, q.z).applyMatrix4(M); if (q.vx !== undefined) { const u = new V3(q.x + q.vx, q.y + q.vy, q.z + q.vz).applyMatrix4(M); q.vx = u.x - v.x; q.vy = u.y - v.y; q.vz = u.z - v.z; } q.x = v.x; q.y = v.y; q.z = v.z; return q;
}

class Glow { // one draw call of additive points. k: 0 soft light, 1 star, 2 bubble
  constructor() {
    const n = this.n = 1500, A = (k, c) => { const a = new THREE.BufferAttribute(new Float32Array(n * c), c); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, g = keep(new THREE.BufferGeometry()); this.pos = A('position', 3); this.col = A('color', 3); this.dat = A('dat', 3);
    this.p = Array.from({ length: n }, () => ({ l: 0 })); this.i = 0; this.c = new THREE.Color();
    this.mat = keep(new THREE.ShaderMaterial({ uniforms: { h: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec3 color;attribute vec3 dat;varying vec3 c;varying vec2 d;uniform float h;void main(){c=color;d=dat.yz;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;vec4 q=projectionMatrix*vec4(m.xy,m.z+1.2,1.);gl_Position.z=q.z/q.w*gl_Position.w;d.x*=smoothstep(2.,7.,-m.z);gl_PointSize=min(150.,dat.x*projectionMatrix[1][1]*h/max(.5,-m.z));}',
      fragmentShader: 'varying vec3 c;varying vec2 d;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),a;if(d.y<.5){a=max(0.,1.-r);a=a*a*1.5;}else if(d.y<1.5){a=max(0.,1.-r)*(.35+.65*max(0.,1.-7.*min(abs(p.x),abs(p.y))))*1.6;}else{a=smoothstep(1.,.92,r)*(smoothstep(.62,.95,r)*.9+.08)+max(0.,1.-length(p-vec2(-.35,-.4))*5.);}if(a<.01||d.x<=0.)discard;float e=min(1.,a*d.x);gl_FragColor=vec4((c+max(0.,a-.75)*.8)*e,e*.72);}' }));
    const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  }
  add(x, y, z, c, s = 1.5, l = .6, o) { const q = liftPoint({ x, y, z, vx: 0, vy: 0, vz: 0, g: 0, k: 0, dr: 0, gr: 0, ...o }), i = this.i; q.s = s; q.l = q.L = l; this.p[i] = q; this.c.set(c); this.col.setXYZ(i, this.c.r, this.c.g, this.c.b); this.col.needsUpdate = true; this.i = (i + 1) % this.n; }
  update(dt) { this.mat.uniforms.h.value = innerHeight * engine.ratio / 2; this.p.forEach((q, i) => { if (q.l <= 0) { if (!q.off) { q.off = 1; this.dat.setXYZ(i, 0, 0, 0); } return; } q.l -= dt; if (q.dr) { const e = Math.exp(-q.dr * dt); q.vx *= e; q.vy *= e; q.vz *= e; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const u = Math.max(0, q.l / q.L); this.pos.setXYZ(i, q.x, q.y, q.z); this.dat.setXYZ(i, q.s * (1 + q.gr * (1 - u)), Math.min(1, u * 1.8), q.k); }); this.pos.needsUpdate = this.dat.needsUpdate = true; }
  clear() { this.p.forEach(q => { q.l = 0; }); }
}

const fx = {
  list: [], glow: null,
  init() { this.glow = new Glow(); this.root = new THREE.Group(); scene.add(this.root); },
  clear() { for (const f of this.list) this.drop(f); this.list = []; this.glow && this.glow.clear(); },
  drop(f) { this.root.remove(f.o); f.o.traverse(q => { if (q.geometry && !(q.geometry.userData.keep)) q.geometry.dispose(); if (q.material && !q.material.userData.keep) q.material.dispose(); }); },
  step(dt) { this.glow.update(dt); this.list = this.list.filter(f => { f.t += dt; const u = f.t / f.l; if (u >= 1 || f.upd(u, dt) === false) { this.drop(f); return false; } return true; }); },
  // adds an object to the scene. at = where, in road space. upd(u) runs each frame with u from 0 to 1
  put(o, l, upd, at) { const g = new THREE.Group(); g.add(o); if (at) { if (at.th !== undefined) o.rotation.y += at.th; o.position.set(at.x, at.y, at.z); const W = race && race.W, i = W && W.tipped ? W.near(at.x, at.y, at.z) : -1; if (i >= 0) { g.matrixAutoUpdate = false; W.rig(i, 0, g.matrix); } } this.root.add(g); const f = { o: g, l, t: 0, upd }; this.list.push(f); upd(0, 0); return f; },
  mat(c, o = 1, side) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: side || THREE.DoubleSide, fog: false }); },
  burst(p, cs, n = 20, sp = 12, s = 1.4, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, b = Math.random() * 1.5 - .2, v = sp * (.35 + Math.random() * .65); this.glow.add(p.x, p.y + 1, p.z, pickOf(cs), s * (.5 + Math.random() * .8), (o.l || .7) * (.6 + Math.random() * .7), { vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v + (o.up || 2), vz: Math.sin(a) * Math.cos(b) * v, g: 14, dr: 1.6, k: 1, ...o }); } },
  ring(p, c, r = 10, l = .6, thick = .25, y = .35) { const m = new THREE.Mesh(new THREE.RingGeometry(1 - thick, 1, 48), this.mat(c, .9)); m.rotation.x = -Math.PI / 2; this.put(m, l, u => { const e = 1 - (1 - u) ** 3; m.scale.setScalar(.2 + r * e); m.material.opacity = .9 * (1 - u); }, { x: p.x, y: p.y + y, z: p.z }); },
  dome(p, c, r = 8, l = .6, hold) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), this.mat(c, .4)); const w = new THREE.Mesh(new THREE.IcosahedronGeometry(1.01, 2), new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: .5, depthWrite: false })); m.add(w); this.put(m, l, u => { m.scale.setScalar(.1 + r * (1 - (1 - Math.min(1, u * (hold || 1))) ** 3)); m.rotation.y = u * 2; m.material.opacity = .38 * (1 - u); w.material.opacity = .5 * (1 - u); }, p); },
  beam(p, c, r = 2, h = 60, l = .7) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18, 1, true), this.mat(c, .7)), q = new THREE.Mesh(new THREE.CylinderGeometry(r * .4, r * .4, h, 10, 1, true), this.mat('#ffffff', .9)); m.add(q); this.put(m, l, u => { const s = u < .15 ? u / .15 : 1 - (u - .15) / .85; m.scale.set(s, 1, s); m.material.opacity = .6 * s; }, { x: p.x, y: p.y + h / 2, z: p.z }); },
  // a jagged ribbon between two points
  bolt(a, b, c = '#bfe0ff', l = .35, w = .7, jag = 2.4) { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat(c, 1)), n = 12; const shape = () => { const P = [], A = new V3(a.x, a.y, a.z), B = new V3(b.x, b.y, b.z), pts = Array.from({ length: n + 1 }, (_, i) => A.clone().lerp(B, i / n).add(new V3(rnd1(), rnd1(), rnd1()).multiplyScalar(i && i < n ? jag : 0))); for (let i = 0; i < n; i++) for (const [x, y, z] of [[w, 0, 0], [0, w, 0], [0, 0, w]]) { const p = pts[i], q = pts[i + 1]; P.push(p.x - x, p.y - y, p.z - z, p.x + x, p.y + y, p.z + z, q.x + x, q.y + y, q.z + z, p.x - x, p.y - y, p.z - z, q.x + x, q.y + y, q.z + z, q.x - x, q.y - y, q.z - z); } m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); }; let last = -1; m.frustumCulled = false; this.put(m, l, u => { const k = Math.floor(u * 5); if (k !== last) { last = k; shape(); } m.material.opacity = 1 - u * u; }); },
  // a chain that keeps hold of two moving things
  chain(a, b, c, l, w = .16) { const n = 14, m = new THREE.InstancedMesh(GEO.fxlink || (GEO.fxlink = keep(new THREE.TorusGeometry(.5, .16, 5, 10))), new THREE.MeshLambertMaterial({ color: c, emissive: '#443322' }), n), o = new THREE.Object3D(); m.frustumCulled = false; this.put(m, l, u => { const A = a.wp, B = b.wp; if (!A || !B || a.out || b.out) return false; const g = Math.min(1, u * 6); for (let i = 0; i < n; i++) { const f = i / (n - 1) * g; o.position.set(lerp(A.x, B.x, f), lerp(A.y, B.y, f) + 1.4 - Math.sin(f * 3.14) * .8, lerp(A.z, B.z, f)); o.lookAt(B.x, B.y + 1.4, B.z); o.rotateY(1.57); o.rotateX(i % 2 * 1.57); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }); },
  // a model that rises, turns and fades above a place
  sign(p, k, s = 2, l = .9, c) { const m = itemMesh(k); if (c) m.traverse(q => { if (q.isMesh) q.material = this.mat(c, .8); }); this.put(m, l, u => { m.scale.setScalar(s * Math.sin(Math.min(1, u * 3) * 1.57) * (u > .75 ? (1 - u) * 4 : 1) + .001); m.position.y = p.y + 3.2 + u * 2.6; m.rotation.y = u * 7; }, { x: p.x, y: p.y + 3, z: p.z }); },
  spiral(p, c, r = 2.4, h = 6, l = .7, n = 26) { for (let i = 0; i < n; i++) { const a = i / n * 12.6, q = r * (1 - i / n * .5); this.glow.add(p.x + Math.cos(a) * q, p.y + i / n * h, p.z + Math.sin(a) * q, Array.isArray(c) ? c[i % c.length] : c, 1.3, l * (.5 + i / n * .7), { vx: -Math.sin(a) * 5, vy: 4, vz: Math.cos(a) * 5, k: i % 3 ? 0 : 1 }); } },
  // things that fly outwards and tumble: feathers, shards, petals, coins
  shards(p, cs, n = 16, geoKey = 'shard', sp = 11) { for (let i = 0; i < n; i++) dust.add(p.x, p.y + 1.4, p.z, pickOf(cs), .35 + Math.random() * .5, .8 + Math.random() * .6, rnd1() * sp * 2, 4 + Math.random() * sp * .7, rnd1() * sp * 2, 16); },
};

// ---------- what each power-up looks like when it is used. o: { next, ahead, others }
const USEFX = {
  slime(k) { fx.burst(k, ['#7be052', '#d2ffb0'], 16, 8, 1.2, { k: 2, g: 18 }); fx.ring(k, '#5fc93a', 5, .5); },
  caltrops(k) { fx.burst(k, ['#dfe6f0', '#9fb0c8'], 18, 11, .8); }, trap(k) { fx.burst(k, ['#ffb070', '#fff'], 12, 9, .9); fx.ring(k, '#c0392f', 4, .4); },
  tar(k) { fx.shards(k, ['#1c141a', '#3a2c36'], 22); }, decoy(k) { fx.spiral(k, ['#ffd24a', '#ff3b2f'], 2, 4); }, wall(k) { fx.shards(k, ['#8d8678', '#b7ab97', '#6f695f'], 26); fx.ring(k, '#e6d3a1', 9, .5); },
  potion(k) { fx.burst(k, ['#7dffb0', '#d6ffe6'], 16, 8, 1.1, { k: 2, g: -6 }); fx.spiral(k, '#6dff9a', 1.8, 4, .5, 18); },
  ward(k) { fx.dome(k, '#6fc3ff', 5, .7); fx.sign(k, 'ward', 1.8); fx.ring(k, '#8fd4ff', 7, .6); }, mirror(k) { fx.dome(k, '#e6f6ff', 5.5, .8); fx.burst(k, ['#ffffff', '#bfe9ff'], 26, 10, 1.6); },
  phoenix(k) { fx.spiral(k, ['#ff7a1f', '#ffd84a', '#ff3b1f'], 3, 9, 1, 40); fx.sign(k, 'phoenix', 2.6, 1.1); }, gold(k) { fx.shards(k, ['#ffcf3f', '#ffe98a'], 26, 'coin', 8); fx.burst(k, ['#ffe27a', '#fff6c8'], 24, 9, 1.5, { g: 10 }); fx.sign(k, 'gold', 1.5); },
  magnet(k) { for (let i = 0; i < 3; i++) setTimeout(() => race && fx.ring(k, i % 2 ? '#ff5a6a' : '#7fb8ff', 15 - i * 3, .7), i * 130); },
  shield(k) { fx.burst(k, ['#ffd24a', '#fff'], 8, 9, 1); }, arrow(k) { fx.ring(k, '#ffe9a8', 4, .3); fx.burst(k, ['#fff2c0'], 8, 10, .9); }, volley(k) { fx.burst(k, ['#fff2c0', '#ffb85a'], 20, 16, .9); },
  bomb(k) { fx.burst(k, ['#ffb03a', '#ff5a1a'], 14, 8, 1.1); }, frost(k) { fx.burst(k, ['#8fdcff', '#fff'], 18, 9, 1.3); }, fire(k) { fx.burst(k, ['#ff5a1a', '#ffd24a'], 24, 12, 2); fx.ring(k, '#ff7a1f', 7, .5); },
  gale(k) { for (let i = 0; i < 4; i++) setTimeout(() => race && fx.ring(k, '#dff6ff', 34, .8, .12, .5 + i * 1.5), i * 110); for (let i = 0; i < 44; i++) { const a = i * .6; fx.glow.add(k.x + Math.cos(a) * 4, k.y + .5 + (i % 6), k.z + Math.sin(a) * 4, '#e8faff', 2, .8, { vx: Math.cos(a + .8) * 34, vz: Math.sin(a + .8) * 34, dr: 1.4 }); } },
  hook(k, o) { if (o.next) { fx.chain(k, o.next, '#c9a25a', 1.4); fx.burst(o.next, ['#ffd24a', '#fff'], 12, 8, 1); } },
  swap(k, o) { for (const q of [k, o.next]) if (q) { fx.beam(q, '#b48cff', 2.6, 46, .7); fx.spiral(q, ['#b48cff', '#ffffff', '#7a4cff'], 3, 7, .9, 34); fx.ring(q, '#b48cff', 8, .6); } },
  thief(k, o) { const v = o.ahead.filter(q => q.item)[0]; fx.burst(k, ['#7dff8a', '#ffd24a'], 16, 7, 1); if (v && v.wp && k.wp) { const A = v.wp.clone(), m = itemMesh('thief'); m.scale.setScalar(2); fx.put(m, .7, u => { m.position.lerpVectors(A, k.wp, u); m.position.y += 2 + Math.sin(u * 3.14) * 9; m.rotation.y = u * 12; fx.glow.add(m.position.x, m.position.y, m.position.z, '#8dff72', 1.4, .4); }); } },
  wand(k, o) { const v = o.next; if (v && v.wp) { fx.bolt({ x: v.wp.x + 6, y: v.wp.y + 70, z: v.wp.z }, v.wp, '#fff2a0', .5, 1.1, 5); for (let i = 0; i < 3; i++) fx.bolt({ x: v.wp.x, y: v.wp.y + 1, z: v.wp.z }, { x: v.wp.x + rnd1() * 26, y: v.wp.y + Math.random() * 6, z: v.wp.z + rnd1() * 26 }, '#bfe0ff', .4, .3, 2); fx.ring(v, '#ffe14d', 11, .5); fx.burst(v, ['#ffe14d', '#fff'], 24, 16, 1.6); } },
  chicken(k, o) { if (o.next) { fx.shards(o.next, ['#fff6e6', '#ffffff', '#f2a02a'], 34); fx.burst(o.next, ['#ffe9c0', '#fff'], 20, 8, 2); fx.ring(o.next, '#fff0c8', 7, .5); } },
  raven(k, o) { o.ahead.slice(0, 3).forEach(v => { flock(v, 'raven', 2.4, 7, .8); fx.shards(v, ['#23202e', '#4a4460'], 16); }); },
  giant(k) { fx.ring(k, '#9cff5a', 14, .7); fx.spiral(k, ['#9cff5a', '#e6ffc8'], 4, 9, .9, 40); fx.beam(k, '#8dff5a', 3.4, 24, .6); },
  boots(k) { fx.ring(k, '#ffffff', 9, .5); fx.burst(k, ['#ffffff', '#cfe8ff'], 26, 9, 1.8, { g: -2, k: 0 }); fx.shards(k, ['#ffffff', '#e8f0ff'], 16); },
  lance(k) { fx.burst(k, ['#ffd24a', '#b3283f', '#fff'], 18, 8, 1.2); fx.sign(k, 'lance', 1.2, .7); }, flail(k) { fx.ring(k, '#c8d0dc', 5.5, .5); fx.burst(k, ['#ffb85a', '#fff'], 14, 12, .8); },
  ghostly(k) { fx.dome(k, '#c8d4ff', 6, .9); fx.spiral(k, ['#e6ecff', '#9aa8ff'], 2.6, 8, 1.1, 34); },
  drum(k) { for (let i = 0; i < 4; i++) setTimeout(() => race && (fx.ring(k, i % 2 ? '#ffd24a' : '#ff4a3a', 32, .7, .16), fx.dome(k, '#ff6a4a', 9, .3)), i * 170); }, dice(k) { fx.sign(k, 'dice', 2.4, 1.2); fx.burst(k, ['#ff6ad5', '#62e0ff', '#ffe14d', '#8dff72'], 34, 11, 1.4); },
  crown(k) { fx.beam(k, '#ffe27a', 4, 70, 1); fx.ring(k, '#ffe27a', 16, .8); fx.spiral(k, ['#ffe14d', '#ff6ad5', '#62e0ff'], 4, 10, 1.2, 50); }, ram(k) { fx.ring(k, '#ffb03a', 12, .5); fx.burst(k, ['#ffb03a', '#fff', '#8f97a5'], 36, 18, 1.8); fx.shards(k, ['#9a6638', '#6d7480'], 18); },
  hex(k, o) { fx.dome(k, '#7a2ac0', 18, .7); o.ahead.forEach(v => { fx.spiral(v, ['#a03aff', '#3a0a5a', '#e08aff'], 3, 5, 1.1, 30); fx.ring(v, '#a03aff', 5, .7); }); },
  quake(k, o) { fx.ring(k, '#ffb070', 46, 1, .1); fx.shards(k, ['#6d7480', '#8a7560', '#5b4a44'], 36); o.ahead.forEach((v, i) => setTimeout(() => { if (race) { fx.ring(v, '#ffb070', 8, .5); fx.shards(v, ['#6d7480', '#8a7560', '#5b4a44', '#ff8a3a'], 22); } }, i * 60)); },
  hourglass(k, o) { fx.dome(k, '#ffd98a', 30, 1.1); [k, ...o.others].forEach(v => v !== k && clockFx(v, 4)); },
  storm(k, o) { o.others.forEach((v, i) => setTimeout(() => { if (!race || !v.wp) return; fx.bolt({ x: v.wp.x + rnd1() * 20, y: v.wp.y + 80, z: v.wp.z + rnd1() * 20 }, v.wp, i % 2 ? '#b8a0ff' : '#fff2a0', .55, .9, 5); fx.ring(v, '#c8b0ff', 8, .5); fx.burst(v, ['#c8b0ff', '#fff'], 14, 12, 1.4); }, i * 90)); },
  stone(k) { fx.burst(k, ['#ffb03a', '#8d8678'], 20, 12, 1.5); fx.ring(k, '#d8c8a8', 8, .5); },
  tornado(k) { fx.spiral(k, ['#e6dcc8', '#ffffff'], 4, 9, .9, 40); }, vines(k) { fx.burst(k, ['#6fd04a', '#ff6ad5', '#d2ffb0'], 26, 9, 1.2); fx.ring(k, '#5fc93a', 8, .6); },
  meteors(k) { fx.beam(k, '#ff8a3a', 2, 80, .8); fx.burst(k, ['#ff8a3a', '#ffd24a'], 24, 12, 1.6, { g: -12 }); }, kraken(k) { fx.ring(k, '#3fd0c0', 20, .9); fx.burst(k, ['#3fd0c0', '#c8fff4'], 30, 11, 1.4, { k: 2, g: -3 }); },
  bees(k) { fx.burst(k, ['#ffd24a', '#ffb000'], 24, 10, .8); }, voidorb(k) { fx.dome(k, '#6a2ad0', 7, .6); fx.burst(k, ['#b48cff', '#3a0a7a'], 20, 9, 1.4); }, tide(k) { fx.ring(k, '#5fd0ff', 12, .7); fx.burst(k, ['#aeeaff', '#fff'], 40, 14, 1.5, { k: 2 }); },
};
function bubbleFx(v) { const m = new THREE.Mesh(new THREE.SphereGeometry(3, 24, 16), new THREE.MeshPhongMaterial({ color: '#bfefff', emissive: '#3a7a98', specular: '#ffffff', shininess: 120, transparent: true, opacity: .34, depthWrite: false })); fx.put(m, 1.9, u => { if (!v.wp || v.out) return false; m.position.copy(v.wp); m.position.y += 1.4; const s = u < .1 ? u * 10 : 1 + Math.sin(u * 30) * .04; m.scale.set(s, s * 1.05, s); if (u > .9) { fx.burst(v, ['#dff8ff', '#a8e8ff'], 18, 9, 1, { k: 2 }); return false; } }); }
function flock(v, id, l, n, s) { const g = new THREE.Group(), L = Array.from({ length: n }, () => { const m = itemMesh(id); m.scale.setScalar(s); g.add(m); return m; }); fx.put(g, l, u => { if (!v.wp || v.out) return false; g.position.copy(v.wp); L.forEach((m, i) => { const a = u * l * 5 + i * 6.283 / n, r = 2.6 + Math.sin(u * 20 + i) * .8; m.position.set(Math.cos(a) * r, 2.2 + Math.sin(a * 2 + i) * 1.1 + (u > .85 ? (u - .85) * 60 : 0), Math.sin(a) * r); m.rotation.set(0, -a, Math.sin(clock * 22 + i) * .5); }); }); }
function clockFx(v, l) { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.RingGeometry(2.5, 2.75, 40), fx.mat('#ffe2a0', .9)), b = new THREE.Mesh(new THREE.PlaneGeometry(.18, 2.1), fx.mat('#fff', .9)), c = new THREE.Mesh(new THREE.PlaneGeometry(.22, 1.4), fx.mat('#ffd24a', .9)); b.geometry.translate(0, 1, 0); c.geometry.translate(0, .65, 0); g.add(a, b, c); g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); w.add(g); fx.put(w, l, u => { if (!v.wp || v.out) return false; w.position.copy(v.wp); w.position.y += 4.4; b.rotation.z = u * 9; c.rotation.z = u * 2; for (const q of [a, b, c]) q.material.opacity = .9 * Math.min(1, (1 - u) * 5); }); }

// ---------- what a hit looks like, by what did it
function hitFx(v, m) {
  const c = { lava: ['#ff5a14', '#ffd24a'], goo: ['#7be052', '#d2ffb0'], slime: ['#7be052', '#d2ffb0'], frost: ['#8fdcff', '#fff'], ice: ['#bff0ff', '#fff'], wand: ['#ffe14d', '#fff'], storm: ['#c8b0ff', '#fff'], bolt: ['#ffe14d', '#fff'], fire: ['#ff5a14', '#ffd24a'], vine: ['#5fc93a', '#ff6ad5'], tent: ['#3fd0c0', '#fff'], void: ['#b48cff', '#3a0a7a'], haunt: ['#c8d4ff', '#fff'] }[m.k] || ['#ffe27a', '#fff', '#ff8a3a'];
  if (m.kind === 'push' || m.kind === 'bless') return fx.ring(v, m.kind === 'bless' ? '#ffe27a' : '#e8faff', 5, .4);
  fx.burst(v, c, m.kind === 'blast' ? 40 : 22, m.kind === 'blast' ? 20 : 13, m.kind === 'blast' ? 2 : 1.4); fx.ring(v, c[0], m.kind === 'blast' ? 13 : 7, .45); if (m.kind === 'blast') fx.dome(v, c[0], 7, .4);
  if (m.kind === 'freeze') fx.shards(v, ['#bff0ff', '#e8fbff'], v.me ? 8 : 20, 0, 7); if (m.kind === 'spin') starsFx(v);
}
function starsFx(v) { const g = new THREE.Group(), L = [0, 1, 2, 3, 4].map(() => { const q = new THREE.Mesh(GEO.fxstar || (GEO.fxstar = keep(new THREE.OctahedronGeometry(.36))), MAT.fxstar || (MAT.fxstar = keep(new THREE.MeshBasicMaterial({ color: '#ffe14d' })))); g.add(q); return q; }); fx.put(g, 1.5, u => { if (!v.wp || v.out) return false; g.position.copy(v.wp); L.forEach((q, i) => { const a = u * 12 + i * 1.257; q.position.set(Math.cos(a) * 1.6, 4 + Math.sin(a * 2) * .2, Math.sin(a) * 1.6); q.scale.setScalar(u > .8 ? (1 - u) * 5 : 1); q.rotation.y = a * 3; }); }); }

// ---------- what a cart looks like while something lasts. Called for every cart near the camera, every frame
function auraFx(k, dt) {
  const Q = Math.random, G = fx.glow, every = p => Q() < dt * p, s = Math.sin(k.h), c = Math.cos(k.h), back = (d, w = 0) => [k.x - s * d + c * w, k.z - c * d - s * w], S = k.scale;
  if (k.star > 0 && every(50)) { const [x, z] = back(1.4, rnd1() * 2.6); G.add(x, k.y + .6 + Q() * 2, z, ['#ff5a5a', '#ffb03a', '#ffe14d', '#7dff72', '#62e0ff', '#c07aff'][clock * 9 % 6 | 0], 2.6, .7, { k: Q() < .4 ? 1 : 0 }); }
  if (k.ram > 0 && every(60)) { const [x, z] = back(-3, rnd1() * 3); G.add(x, k.y + .5 + Q() * 2, z, Q() < .5 ? '#ffb03a' : '#fff2c0', 1.6, .35, { vx: -s * 30 + c * rnd1() * 30, vz: -c * 30 - s * rnd1() * 30, k: 1 }); }
  if (k.boost > 0 && !(k.ram > 0) && every(34)) { const w = Q() < .5 ? -.5 : .5, [x, z] = back(1.7, w); G.add(x, k.y + .8, z, k.tier >= 3 ? DRIFT_C[k.tier] : '#ffae3a', 1.5, .22); }
  if (k.magnet > 0 && every(40)) { const a = Q() * 6.28, r = 13; G.add(k.x + Math.cos(a) * r, k.y + 1 + Q() * 2, k.z + Math.sin(a) * r, Q() < .5 ? '#ff6a7a' : '#8ab8ff', 1.1, .5, { vx: -Math.cos(a) * 24 + s * k.v, vz: -Math.sin(a) * 24 + c * k.v, k: 1 }); }
  if (k.ghostly > 0 && every(34)) { const [x, z] = back(Q() * 2, rnd1() * 2.4); G.add(x, k.y + Q() * 3, z, Q() < .5 ? '#9ab0ff' : '#e6ecff', 2.8, .9, { vy: 2 }); }
  if (k.phoenix > 0 && every(26)) { const w = (Q() < .5 ? -1 : 1) * (1 + Q() * 2.2), [x, z] = back(.4, w); G.add(x, k.y + 1.6 + Math.abs(w) * .6, z, Q() < .5 ? '#ff6a1a' : '#ffd24a', 1.7, .45, { vy: 3 }); }
  if (k.mirror > 0 && every(18)) { const a = Q() * 6.28, b = Q() * 3.14; G.add(k.x + Math.cos(a) * Math.sin(b) * 2.6, k.y + 1.4 + Math.cos(b) * 2.6, k.z + Math.sin(a) * Math.sin(b) * 2.6, '#f0fbff', 1.3, .3, { k: 1, vx: s * k.v, vz: c * k.v }); }
  if (k.giant > 0 && k.ground && k.v > 8 && every(4)) { fx.ring(k, '#c8ff8a', 8, .4); }
  if (k.freeze > 0 && every(26)) G.add(k.x + rnd1() * 4, k.y + Q() * 3, k.z + rnd1() * 4, '#c9f1ff', 1.6, .8, { vy: 1.5, k: 1 });
  if (k.hex > .3 && every(30)) { const a = clock * 7 + Q(); G.add(k.x + Math.cos(a) * 1.3, k.y + 3.1, k.z + Math.sin(a) * 1.3, Q() < .5 ? '#a03aff' : '#e08aff', 1.8, .5); }
  if (k.slow > .2 && every(14)) G.add(k.x + rnd1() * 3, k.y + .4, k.z + rnd1() * 3, '#8a9ac8', 1.4, .6, { vy: 3 });
  if (k.small > 0 && every(16)) G.add(k.x + rnd1() * 2, k.y + Q() * 2, k.z + rnd1() * 2, '#c8b0ff', .9, .5, { k: 1 });
  if (k.chicken > 0 && every(7)) dust.add(k.x, k.y + 1.6, k.z, '#fff6e6', .4, 1.2, rnd1() * 6, 4, rnd1() * 6, 5);
  if (k.lance > 0 && every(30)) { const [x, z] = back(-5.4, -.95); G.add(x, k.y + 1.6, z, '#fff2c0', 1.4, .28, { k: 1 }); }
  if (k.flail > 0 && k.flailM) { const a = clock * 6.5 + k.h; G.add(k.x + Math.sin(a) * 4.2, k.y + 1.2, k.z + Math.cos(a) * 4.2, '#ffb85a', 1.3, .22); }
  if (k.fire > 0) for (let i = 0; i < 2; i++) { const a = k.h + rnd1() * .7, v = k.v + 30; G.add(k.x + s * 2.8, k.y + 1.3, k.z + c * 2.8, pickOf(['#ff4a14', '#ff8a2a', '#ffd24a']), 1.8, .42, { vx: Math.sin(a) * v, vy: 1 + Q() * 3, vz: Math.cos(a) * v, gr: 2 }); }
  if (k.drift && k.tier > 0 && k.ground && every(22 + k.tier * 12)) { const [x, z] = back(1.2, (Q() < .5 ? -1 : 1) * 1.15 * S); G.add(x, k.y + .3, z, DRIFT_C[k.tier], .8 + k.tier * .35, .3, { vx: rnd1() * 9, vy: 3 + Q() * 3, vz: rnd1() * 9, g: 14, k: 1 }); }
  if (k.shot && !(k.shot.load > 0)) if (every(34)) { const [x, z] = back(1.6, rnd1() * 1.8); G.add(x, k.y + .7, z, Q() < .3 ? '#ffffff' : k.r.color, 1.1, .6, { k: Q() < .3 ? 1 : 0 }); }
  if ((k.pace || 1) > 1.3 && k === race.focus && k.v > 25 && every(26 * k.pace)) { const w = (Q() < .5 ? -1 : 1) * (4 + Q() * 9), [x, z] = back(-34 - Q() * 20, w); for (let i = 0; i < 4; i++) G.add(x + s * i * 1.3, k.y + 1 + Q() * .2 + (i ? 0 : 0) + Math.abs(w) * .35, z + c * i * 1.3, k.pace > 2.6 ? '#ff9ad8' : k.pace > 2.2 ? '#ffe9a0' : '#e8f8ff', .34, .45, { vx: -s * 50, vz: -c * 50 }); }
  // hover runes on the walls
  if (k.hov > .3) { for (const w of [-1.2, 1.2]) if (every(26)) { const [x, z] = back(Q() * 2.4 - 1.2, w); G.add(x, k.y + .15, z, race.T.lava ? '#ffb03a' : '#4fd8ff', 1.5, .3); } }
  // in the deep, and wading
  const P = race.P, d = P.lvl[k.idx] - k.y, kind = race.W.wetKind; if (d > 1.4 && every(16)) G.add(k.x + rnd1() * 2, k.y + 2, k.z + rnd1() * 2, kind === 'lava' ? '#ffd24a' : '#d8f8ff', kind === 'lava' ? 1.2 : .7 + Q() * .6, 1.4, { vy: 5 + Q() * 4, k: kind === 'lava' ? 0 : 2, vx: rnd1() * 3, vz: rnd1() * 3 });
  const wet = d > 0 ? (d > 2.4 ? 2 : 1) : 0; if (k.wetS === undefined) k.wetS = wet; if ((wet === 2) !== (k.wetS === 2) && Math.abs(k.v) > 3 && race.state !== 'intro') splash(k, kind, d); k.wetS = wet;
  if (wet === 1 && k.v > 8 && every(44)) { const w = Q() < .5 ? -1 : 1, [x, z] = back(.6, w * 1.2), q = LIQC[kind]; G.add(x, P.lvl[k.idx] + .2, z, pickOf(q), 1.3, .45, { vx: c * w * 9, vy: 5 + Q() * 4, vz: -s * w * 9, g: 18, k: kind === 'lava' ? 0 : 2 }); if (kind === 'lava') k.hot = 2.4; }
  if (k.hot > 0) { k.hot -= dt; if (every(40)) { const [x, z] = back(1.1, (Q() < .5 ? -1 : 1) * 1.1); G.add(x, k.y + .3, z, Q() < .5 ? '#ff5a14' : '#ffc53a', 1.7, .55, { vy: 3 }); } }
}
const LIQC = { water: ['#bfefff', '#ffffff', '#6fd0f0'], lava: ['#ff5a14', '#ffd24a'], soup: ['#ff8a4a', '#ffd9a0'], swamp: ['#b6e86a', '#e6ffb0'] };
function splash(k, kind, d) { const p = { x: k.x, y: race.P.lvl[k.idx] - .6, z: k.z }, C = LIQC[kind]; fx.ring(p, C[0], 10, .8, .2, .8); fx.ring(p, C[1], 6, .6, .3, .9); for (let i = 0; i < 34; i++) { const a = i * .5, v = 5 + Math.random() * 8; fx.glow.add(p.x, p.y + .5, p.z, pickOf(C), 1.8, .9, { vx: Math.cos(a) * v + Math.sin(k.h) * k.v * .4, vy: 9 + Math.random() * 9, vz: Math.sin(a) * v + Math.cos(k.h) * k.v * .4, g: 24, k: kind === 'lava' ? 0 : 2 }); } dust.burst(p.x, p.y + .5, p.z, C, 14, 12, .8); const f = race.focus; if (f && Math.hypot(f.x - k.x, f.z - k.z) < 60) Sound.fx(kind === 'lava' ? 'sizzle' : 'splash', k.me ? .9 : .3); }
