// Crowds: villagers, animals, giants, goblins, dragons and dinosaurs, hundreds at once.
// Each kind of figure is played once through its animations, and where every corner of it is on every frame is written into a texture.
// One draw call then shows every copy, each on its own frame of its own animation. Nothing here changes the race.
const BAKED = {}, BEAST = {}, PIX = new Map();
async function loadBeasts(onStep) { const L = new THREE.GLTFLoader(), ids = Object.keys(ASSETS.beasts || {}); let n = 0; for (const id of ids) { const g = await new Promise((ok, no) => L.parse(bytes(ASSETS.beasts[id]).buffer, '', ok, no)); g.scene.traverse(o => { if (o.isMesh) o.userData.lin = 1; }); BEAST[id] = { scene: g.scene, clips: Object.fromEntries(g.animations.map(a => [a.name, a])) }; onStep && onStep(++n / ids.length); await new Promise(r => setTimeout(r)); } }
function texel(t, u, v) {
  const im = t && t.image; if (!im || !im.width) return [1, 1, 1]; let d = PIX.get(im); if (!d) { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); d = { w: c.width, h: c.height, p: g.getImageData(0, 0, c.width, c.height).data }; PIX.set(im, d); }
  u = (u % 1 + 1) % 1; v = (v % 1 + 1) % 1; const x = Math.min(d.w - 1, u * d.w | 0), y = Math.min(d.h - 1, (t.flipY ? 1 - v : v) * d.h | 0), i = (y * d.w + x) * 4; return [d.p[i] / 255, d.p[i + 1] / 255, d.p[i + 2] / 255];
}
const comp = (A, i, k) => k === 0 ? A.getX(i) : k === 1 ? A.getY(i) : k === 2 ? A.getZ(i) : A.getW(i);
const packN = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / s, b = y / s; if (z / s < 0) { const A = (1 - Math.abs(b)) * (a < 0 ? -1 : 1), B = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); a = A; b = B; } return Math.round((a * .5 + .5) * 4095) * 4096 + Math.round((b * .5 + .5) * 4095); };
const VAT_HEAD = 'attribute float aVid;attribute vec3 aF;uniform sampler2D vat;uniform float vatW,vatV;\nvec4 vatAt(float f){int i=int(f+.5)*int(vatV)+int(aVid+.5),w=int(vatW);return texelFetch(vat,ivec2(i-(i/w)*w,i/w),0);}\nvec3 vatN(float q){float a=floor(q/4096.),b=q-a*4096.;vec2 e=vec2(a,b)/4095.*2.-1.;vec3 n=vec3(e.x,e.y,1.-abs(e.x)-abs(e.y));if(n.z<0.){n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}return normalize(n);}\n';
function vatMaterial(tex, W, V, depth) {
  const m = depth ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : new THREE.MeshLambertMaterial({ vertexColors: true }), U = { vat: { value: tex }, vatW: { value: W }, vatV: { value: V } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = VAT_HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec4 vq0=vatAt(aF.x),vq1=vatAt(aF.y);vec3 objectNormal=normalize(mix(vatN(vq0.w),vatN(vq1.w),aF.z));').replace('#include <begin_vertex>', 'vec3 transformed=mix(vq0.xyz,vq1.xyz,aF.z);'); if (depth) s.vertexShader = s.vertexShader.replace('vec3 transformed=', 'vec4 vq0=vatAt(aF.x),vq1=vatAt(aF.y);vec3 transformed='); };
  m.customProgramCacheKey = () => 'vat' + (depth ? 'd' : ''); return keep(m);
}
// root: a figure with its mixer. list: [{ n, clip, f: frames, loop, pose(B, u), dur }]. Heights come out as 1, so scale is height in metres.
function bake(key, root, list, o = {}) {
  if (BAKED[key]) return BAKED[key]; if (!renderer.capabilities.isWebGL2) return null;
  const mixer = new THREE.AnimationMixer(root), B = {}; root.traverse(q => { if (q.isBone || q.isObject3D) B[q.name] = B[q.name] || q; }); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1); root.updateMatrixWorld(true);
  const M = []; root.traverse(q => { if (q.isMesh && q.visible !== false && !q.userData.skip) M.push(q); }); const pos = [], col = [], ix = [], src = []; let V = 0;
  for (const m of M) {
    const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, VC = g.attributes.color, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, n = P.count, mats = Array.isArray(m.material) ? m.material : [m.material], per = new Uint8Array(n);
    if (Array.isArray(m.material)) for (const gr of g.groups) { const I = g.index ? g.index.array : null; for (let k = gr.start; k < gr.start + gr.count; k++) per[I ? I[k] : k] = gr.materialIndex; }
    const tint = m.userData.tint ? new THREE.Color(m.userData.tint) : null;
    for (let i = 0; i < n; i++) { const mt = mats[per[i]] || mats[0], c = mt.color ? mt.color.clone() : new THREE.Color(1, 1, 1); if (m.userData.lin && !mt.map) c.convertLinearToSRGB(); if (mt.isMeshBasicMaterial && !mt.map) c.multiplyScalar(1.4); let t = [1, 1, 1]; if (mt.map && UV) t = texel(mt.map, UV.getX(i), UV.getY(i)); let r = c.r * t[0], gg = c.g * t[1], b = c.b * t[2]; if (VC) { r *= VC.getX(i); gg *= VC.getY(i); b *= VC.getZ(i); } if (tint) { r *= tint.r; gg *= tint.g; b *= tint.b; } col.push(Math.min(1, r), Math.min(1, gg), Math.min(1, b)); }
    if (g.index) for (const q of g.index.array) ix.push(q + V); else for (let i = 0; i < n; i++) ix.push(i + V);
    src.push({ m, P, N, SI, SW, n, o: V }); V += n;
  }
  const F = list.reduce((a, c) => a + c.f, 0), W = 2048, rows = Math.ceil(V * F / W), data = new Float32Array(W * rows * 4), inv = new THREE.Matrix4(), bm = [], tmp = new THREE.Matrix4(), v = new V3(), nv = new V3(), e = new Float32Array(16);
  let lo = 1e9, hi = -1e9, sc = 1, fi = 0; const clips = {};
  const frame = (write) => { root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    for (const s of src) { const m = s.m; if (m.isSkinnedMesh) { const sk = m.skeleton; for (let b = 0; b < sk.bones.length; b++) { bm[b] = bm[b] || new THREE.Matrix4(); bm[b].multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).premultiply(tmp.multiplyMatrices(inv, m.matrixWorld).multiply(m.bindMatrixInverse)).multiply(m.bindMatrix); } } else tmp.multiplyMatrices(inv, m.matrixWorld);
      for (let i = 0; i < s.n; i++) { let me; if (m.isSkinnedMesh) { e.fill(0); for (let k = 0; k < 4; k++) { const w = comp(s.SW, i, k); if (!w) continue; const q = bm[comp(s.SI, i, k)].elements; for (let z = 0; z < 16; z++) e[z] += q[z] * w; } me = e; } else me = tmp.elements;
        const x = s.P.getX(i), y = s.P.getY(i), z = s.P.getZ(i), X = me[0] * x + me[4] * y + me[8] * z + me[12], Y = me[1] * x + me[5] * y + me[9] * z + me[13], Z = me[2] * x + me[6] * y + me[10] * z + me[14];
        if (!write) { if (!m.userData.noH) { lo = Math.min(lo, Y); hi = Math.max(hi, Y); } continue; } let nx = 0, ny = 1, nz = 0; if (s.N) { const a = s.N.getX(i), b = s.N.getY(i), c = s.N.getZ(i); nx = me[0] * a + me[4] * b + me[8] * c; ny = me[1] * a + me[5] * b + me[9] * c; nz = me[2] * a + me[6] * b + me[10] * c; }
        const p = ((fi * V) + s.o + i) * 4; data[p] = X * sc; data[p + 1] = (Y - lo) * sc; data[p + 2] = Z * sc; data[p + 3] = packN(nx, ny, nz); } } };
  const rest0 = []; root.traverse(q => rest0.push([q, q.position.clone(), q.quaternion.clone(), q.scale.clone()])); const at = (c, u) => { for (const [q, p, r, s] of rest0) { q.position.copy(p); q.quaternion.copy(r); q.scale.copy(s); } mixer.stopAllAction(); if (c.clip) { const a = mixer.clipAction(c.clip); a.reset(); a.play(); a.time = (c.dur || c.clip.duration) * u; mixer.update(0); a.time = (c.dur || c.clip.duration) * u; mixer.update(0); } if (o.rest) o.rest(B); if (c.pose) c.pose(B, u); };
  at(list[0], 0); frame(false); if (o.floor !== undefined) lo = o.floor; sc = 1 / Math.max(.01, hi - lo);
  for (const c of list) { clips[c.n] = { s: fi, f: c.f, loop: c.loop !== false, dur: c.dur || (c.clip ? c.clip.duration : 1.2) * (c.slow || 1) }; for (let j = 0; j < c.f; j++) { at(c, c.loop !== false ? j / c.f : j / Math.max(1, c.f - 1)); frame(true); fi++; } }
  mixer.stopAllAction(); const tex = new THREE.DataTexture(data, W, rows, THREE.RGBAFormat, THREE.FloatType); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const geo = new THREE.BufferGeometry(), vid = new Float32Array(V), p0 = new Float32Array(V * 3); for (let i = 0; i < V; i++) { vid[i] = i; p0[i * 3] = data[i * 4]; p0[i * 3 + 1] = data[i * 4 + 1]; p0[i * 3 + 2] = data[i * 4 + 2]; } geo.setAttribute('position', new THREE.BufferAttribute(p0, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aVid', new THREE.BufferAttribute(vid, 1)); geo.setIndex(ix); keep(geo);
  return BAKED[key] = { geo, mat: vatMaterial(tex, W, V), depth: vatMaterial(tex, W, V, true), clips, V, h: hi - lo, data };
}

// ---------- villagers, made from the riders' own bodies, heads, hats and tools
const tool = {
  fork: () => [rod([0, 0, 0], [0, -1.7, .1], .04, WOOD), rod([0, .02, 0], [0, .9, 0], .04, WOOD), part(box(.36, .05, .05), IRON, 0, .9, 0), ...[-.15, 0, .15].map(x => part(cone(.03, .4, 4), IRON, x, 1.1, 0))],
  hoe: () => [rod([0, -1, 0], [0, .8, 0], .04, WOOD), part(box(.08, .08, .4), IRON, 0, .82, .16)],
  hammer: () => [rod([0, -.1, 0], [0, .7, 0], .045, WOOD), part(box(.36, .2, .2), IRON, 0, .76, 0)],
  broom: () => [rod([0, -1.5, 0], [0, .6, 0], .035, WOOD), part(cone(.22, .6, 8), '#d9b24a', 0, -1.6, 0)],
  bucket: () => [part(cyl(.2, .16, .34, 10), WOOD, 0, -.32, 0), part(tor(.2, .02, Math.PI), IRON, 0, -.15, 0)],
  mug: () => [part(cyl(.11, .1, .24, 8), WOOD, 0, .08, .05), part(cyl(.1, .1, .04, 8), '#fff6e0', 0, .21, .05)],
  crate: () => [part(box(.9, .6, .6), WOOD, .5, .1, .32), part(box(.92, .1, .62), WOOD2, .5, .4, .32), part(sph(.13, 6), '#e0622e', .3, .5, .3), part(sph(.12, 6), '#7fae3a', .6, .48, .36)],
  spear: () => [rod([0, -1.2, 0], [0, 1.6, 0], .045, WOOD2), part(cone(.09, .4, 6), '#c8ced8', 0, 1.8, 0), part(box(.3, .3, .03), '#b3283f', 0, 1.35, 0)],
  torch: () => [rod([0, -.3, 0], [0, .5, 0], .05, WOOD2), part(cyl(.08, .07, .14, 8), IRON, 0, .5, 0), part(cone(.12, .34, 7), '#ffb03a', 0, .72, 0)],
  lute: () => [part(sph(.28, 10), WOOD, 0, 0, .1, 0, 0, 0, 1, 1.25, .45), rod([0, .3, .1], [0, 1, .1], .04, WOOD2)],
  basket: () => [part(cyl(.28, .2, .3, 10), '#c99a52', 0, -.25, 0), part(tor(.27, .03, Math.PI), '#a87a3a', 0, -.1, 0), part(sph(.09, 6), '#d8324a', .1, -.08, 0), part(sph(.09, 6), '#ffd24a', -.08, -.07, .05)],
  book: () => [part(box(.34, .44, .1), '#7a2a3a', 0, .1, .1), part(box(.3, .4, .11), '#f4ead8', .02, .1, .1)],
  pick: () => [rod([0, -.3, 0], [0, .8, 0], .045, WOOD), part(box(.7, .08, .08), IRON, 0, .82, 0, 0, 0, .15), part(cone(.05, .2, 4), IRON, .42, .86, 0, 0, 0, -1.4), part(cone(.05, .2, 4), IRON, -.42, .76, 0, 0, 0, 1.7)],
  club: () => [part(cyl(.12, .26, 1.5, 8), WOOD2, 0, .65, 0), ...[0, 1, 2, 3, 4].map(i => part(cone(.06, .18, 4), IRON, Math.sin(i * 1.3) * .24, 1 + i * .08, Math.cos(i * 1.3) * .24, Math.cos(i * 1.3) * 1.4, 0, -Math.sin(i * 1.3) * 1.4))],
};
const hat = {
  straw: () => [part(cyl(.62, .66, .06, 16), '#e6c56a', 0, .78, 0), part(cyl(.3, .36, .3, 14), '#d9b24a', 0, .93, 0), part(cyl(.37, .37, .06, 14), '#b3283f', 0, .84, 0)],
  scarf: () => [part(sph(.5, 14), '#c8454a', 0, .5, -.04, 0, 0, 0, 1.05, 1.02, 1.08), part(cone(.12, .3, 6), '#c8454a', 0, .1, -.5, 1.9)],
  hood: () => [part(sph(.52, 14), '#6b4b2e', 0, .52, -.06, 0, 0, 0, 1.04, 1.06, 1.1), part(cone(.2, .5, 8), '#6b4b2e', 0, .78, -.5, -1.2)],
  cap: () => [part(sph(.46, 12), '#3f6fb5', 0, .7, 0, 0, 0, 0, 1, .55, 1), part(cone(.12, .5, 6), '#3f6fb5', 0, .98, -.12, -.7), part(sph(.08, 6), '#ffd24a', 0, 1.1, -.4)],
  helm: () => [part(sph(.5, 14), '#9aa1ad', 0, .62, 0, 0, 0, 0, 1.02, .85, 1.04), part(box(.06, .5, .06), '#9aa1ad', 0, .46, .5), part(cyl(.56, .56, .06, 16), '#7a828e', 0, .4, 0)],
  crown: () => [part(new THREE.CylinderGeometry(.36, .32, .22, 12, 1, true), GOLD, 0, .96, 0), ...[0, 1, 2, 3, 4, 5].map(i => part(cone(.07, .18, 4), GOLD, Math.sin(i * 1.047) * .34, 1.12, Math.cos(i * 1.047) * .34))],
  jester: () => [part(sph(.48, 12), '#b3283f', 0, .6, 0, 0, 0, 0, 1, .7, 1), ...[-1, 1].flatMap(q => [part(cone(.16, .8, 8), q > 0 ? '#ffd24a' : '#3f6fb5', q * .5, .95, 0, 0, 0, -q * 1.1), part(sph(.09, 6), '#fff', q * .86, 1.12, 0)])],
  chef: () => [part(cyl(.36, .34, .38, 14), '#ffffff', 0, .95, 0), part(sph(.4, 12), '#fbf8f0', 0, 1.2, 0)],
  wizard: () => [part(cyl(.6, .62, .05, 16), '#3b2a6a', 0, .8, 0), part(cone(.36, 1.1, 12), '#3b2a6a', 0, 1.35, 0, -.15), part(cyl(.37, .37, .08, 12), '#ffd24a', 0, .86, 0)],
};
// the walking, working and waving that the packs do not have, laid over the stock clips. u runs 0..1 round the loop
const _pq = new THREE.Quaternion(), _pr = new THREE.Quaternion(), _pe = new THREE.Euler();
function turnB(b, x, y, z) { if (!b) return; b.parent.updateMatrixWorld(true); b.parent.getWorldQuaternion(_pq); _pr.setFromEuler(_pe.set(x, y, z)); b.quaternion.premultiply(_pq.clone().invert().multiply(_pr).multiply(_pq)); b.updateMatrixWorld(true); }
const S2 = u => Math.sin(u * 6.2832);
const POSE = {
  work: (B, u) => { const s = Math.max(0, S2(u)) ** .6, d = Math.max(0, -S2(u)); turnB(B.spine, .35 + d * .25, 0, 0); turnB(B.upperarmr, -1.1 - s * 1.5 + d * .4, 0, -.2); turnB(B.upperarml, -1.0 - s * 1.4 + d * .4, 0, .3); turnB(B.lowerarmr, -.3, 0, 0); },
  hammer: (B, u) => { const q = u < .7 ? u / .7 : 1 - (u - .7) / .3, s = q * q; turnB(B.spine, .25, 0, 0); turnB(B.upperarmr, -2.4 * s - .5, 0, -.25); turnB(B.lowerarmr, -.9 * s, 0, 0); turnB(B.upperarml, -.9, 0, .4); },
  wave: (B, u) => { turnB(B.upperarmr, 0, 0, -2.5); turnB(B.lowerarmr, 0, 0, -.25 + S2(u * 2) * .45); turnB(B.head, 0, S2(u) * .2, .12); },
  talk: (B, u) => { turnB(B.upperarmr, -.55 - Math.max(0, S2(u)) * .4, 0, -.1); turnB(B.lowerarmr, -.7 + S2(u * 2) * .3, 0, 0); turnB(B.upperarml, -.35 + Math.max(0, -S2(u)) * .4, 0, .15); turnB(B.lowerarml, -.6, 0, 0); turnB(B.head, S2(u * 2) * .1, S2(u) * .25, 0); },
  sweep: (B, u) => { turnB(B.spine, .3, S2(u) * .4, 0); turnB(B.upperarmr, -.9, S2(u) * .3, 0); turnB(B.upperarml, -.7, S2(u) * .3, .3); },
  carry: (B, u) => { turnB(B.upperarmr, -1.25, 0, .25); turnB(B.upperarml, -1.25, 0, -.25); turnB(B.lowerarmr, -.4, 0, 0); turnB(B.lowerarml, -.4, 0, 0); },
  drink: (B, u) => { const s = smooth(.3, .5, u) * (1 - smooth(.7, .9, u)); turnB(B.upperarmr, -.6 - s * 1.3, 0, -.15); turnB(B.lowerarmr, -1.2 - s * .6, 0, 0); turnB(B.head, -s * .35, 0, 0); },
  strum: (B, u) => { turnB(B.upperarml, -.8, 0, .2); turnB(B.lowerarml, -1.2, 0, 0); turnB(B.upperarmr, -.5, 0, -.2); turnB(B.lowerarmr, -1 + S2(u * 4) * .25, 0, 0); turnB(B.head, S2(u * 2) * .12, S2(u) * .3, 0); },
  dance: (B, u) => { turnB(B.hips, 0, S2(u) * .35, S2(u * 2) * .1); turnB(B.upperarmr, 0, 0, -2 - S2(u * 2) * .4); turnB(B.upperarml, 0, 0, 2 - S2(u * 2) * .4); },
  guard: (B, u) => { turnB(B.upperarmr, -.35, 0, -.05); turnB(B.lowerarmr, -1.1, 0, 0); turnB(B.head, 0, S2(u) * .5, 0); },
  pray: (B, u) => { turnB(B.spine, .2 + S2(u) * .05, 0, 0); turnB(B.upperarmr, -.9, 0, .45); turnB(B.upperarml, -.9, 0, -.45); turnB(B.lowerarmr, -1, 0, 0); turnB(B.lowerarml, -1, 0, 0); turnB(B.head, .3, 0, 0); },
  point: (B, u) => { turnB(B.upperarmr, -1.5, 0, -.3); turnB(B.lowerarmr, -.1, 0, 0); turnB(B.head, 0, -.3 + S2(u) * .1, 0); turnB(B.hips, 0, S2(u * 2) * .05, 0); },
  fear: (B, u) => { turnB(B.spine, -.25, 0, 0); turnB(B.upperarmr, -1.4, 0, -.9 + S2(u * 4) * .15); turnB(B.upperarml, -1.4, 0, .9 + S2(u * 4) * .15); turnB(B.head, 0, S2(u * 3) * .4, 0); },
};
// [body, head (or ''), hat, tool, hand, tints, clips]. Tints recolour clothes, the skin is left alone.
const FOLK = {
  farmer: ['Rogue', 'Barbarian', 'straw', 'fork', 'r', { Body: '#b89060', Arm: '#c8a070', Leg: '#7a5a3a' }, ['Idle', 'Walking_A', 'Cheer', 'work', 'wave', 'talk']],
  wife: ['Mage', 'Rogue', 'scarf', 'basket', 'r', { Body: '#5f8a4a', Arm: '#e8d8b0', Leg: '#5f8a4a' }, ['Idle', 'Walking_A', 'Cheer', 'sweep', 'wave', 'talk']],
  smith: ['Barbarian', '', '', 'hammer', 'r', { Body: '#5a4a40', Leg: '#4a3a30' }, ['Idle', 'Walking_A', 'Cheer', 'hammer', 'talk', 'carry']],
  guard: ['Knight', '', 'helm', 'spear', 'r', { Body: '#b3283f', Arm: '#b3283f' }, ['Idle', 'Walking_A', 'Cheer', 'guard', 'point']],
  noble: ['Mage', 'Mage', 'crown', 'book', 'l', { Body: '#7a3aa0', Arm: '#7a3aa0', Leg: '#5a2a80' }, ['Idle', 'Walking_A', 'Cheer', 'talk', 'wave', 'Sit_Chair_Idle']],
  monk: ['Mage', 'Barbarian', 'hood', 'book', 'l', { Body: '#7a5230', Arm: '#7a5230', Leg: '#5a3a20' }, ['Idle', 'Walking_A', 'pray', 'sweep', 'talk']],
  bard: ['Rogue', 'Knight', 'jester', 'lute', 'l', { Body: '#d8a020', Arm: '#3f6fb5', Leg: '#b3283f' }, ['Idle', 'Walking_A', 'Cheer', 'strum', 'dance']],
  drinker: ['Barbarian', 'Rogue', 'cap', 'mug', 'r', { Body: '#3f6a8a', Leg: '#4a3a30' }, ['Idle', 'Walking_A', 'Cheer', 'drink', 'Sit_Chair_Idle', 'dance']],
  miner: ['Barbarian', 'Knight', '', 'pick', 'r', { Body: '#8a6a4a', Arm: '#8a6a4a' }, ['Idle', 'Walking_A', 'Cheer', 'work', 'carry']],
  porter: ['Rogue', 'Rogue', 'straw', 'crate', 'r', { Body: '#8a6a3a', Leg: '#5a4a3a' }, ['Walking_A', 'carry', 'Idle']],
  wizard: ['Mage', '', 'wizard', 'book', 'l', { Body: '#2b3f94', Arm: '#2b3f94', Leg: '#1f2f70' }, ['Idle', 'Walking_A', 'Cheer', 'talk', 'point']],
  skel: ['Skeleton_Minion', '', '', 'torch', 'r', {}, ['Idle', 'Walking_A', 'Cheer', 'sweep', 'fear']],
  skelw: ['Skeleton_Warrior', '', '', 'spear', 'r', {}, ['Idle', 'Walking_A', 'Cheer', 'guard']],
  chef: ['Barbarian', 'Barbarian', 'chef', 'hammer', 'r', { Body: '#ffffff', Arm: '#f4f0e6', Leg: '#d8d0c0' }, ['Idle', 'Walking_A', 'Cheer', 'hammer', 'talk']],
  fan: ['Knight', 'Rogue', 'cap', '', 'r', { Body: '#3f8f57', Arm: '#3f8f57', Leg: '#4a3a30' }, ['Idle', 'Cheer', 'wave', 'dance']],
  fan2: ['Mage', 'Barbarian', 'straw', '', 'r', { Body: '#c8542d', Arm: '#c8542d', Leg: '#5a3a20' }, ['Idle', 'Cheer', 'wave', 'point']],
};
const STOCK = { Idle: 16, Walking_A: 16, Cheer: 16, Sit_Chair_Idle: 10 };
function folkBake(type) {
  const key = 'folk_' + type; if (BAKED[key]) return BAKED[key]; const [body, head, hatK, toolK, hand, tints, clips] = FOLK[type], C = CHAR[body]; if (!C) return null;
  const root = THREE.SkeletonUtils.clone(C.scene), B = {}; root.traverse(o => { if (o.isBone) B[o.name] = o; }); const kill = [];
  root.traverse(o => { if (!o.isMesh) return; if (/_(Helmet|Hat|Cape|Hood)$/.test(o.name) && (hatK || head)) return kill.push(o); if (head && /_(Head|Jaw|Eyes)/.test(o.name)) return kill.push(o); for (const k in tints) if (new RegExp(k).test(o.name)) o.userData.tint = tints[k]; }); kill.forEach(o => o.parent.remove(o));
  const add = (bone, parts, y = 0, s = 1) => { const m = new THREE.Mesh(merge(parts), MAT.vc); m.position.y = y; m.scale.setScalar(s); B[bone].add(m); };
  if (head) { let srcM; CHAR[head].scene.traverse(o => { if (o.isSkinnedMesh && /_Head$/.test(o.name)) srcM = o; }); if (srcM) { const i = srcM.skeleton.bones.findIndex(b => b.name === 'head'), g = srcM.geometry.clone(); g.applyMatrix4(srcM.bindMatrix); g.applyMatrix4(srcM.skeleton.boneInverses[i]); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); B.head.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: srcM.material.map }))); } }
  if (hatK) add('head', hat[hatK]()); if (toolK) add(hand === 'r' ? 'handslotr' : 'handslotl', tool[toolK]());
  const list = clips.map(n => STOCK[n] ? { n, clip: C.clips[n], f: STOCK[n] } : { n, clip: C.clips[n === 'carry' ? 'Walking_A' : 'Idle'], f: 16, pose: POSE[n], dur: n === 'carry' ? C.clips.Walking_A.duration : { hammer: .9, work: 1.6, wave: 1.4, talk: 2.6, sweep: 1.5, drink: 3, strum: 1.2, dance: 1, guard: 4, pray: 3, point: 2, fear: .8 }[n] || 2 });
  const r = bake(key, root, list); if (r) r.folk = type; return r;
}
// a giant's two-handed overhead blow. u 0..1: wind up, hang, come down, rest on the floor, lift. SLAM_HIT is when the club lands
const CLUB = { s: .42, r: [0, 0, 0], p: [0, 0, 0] }, SLAM_HIT = .66, SLAMP = { a: -1.5, lean: .8, leg: .5 };
function SLAM(B, u) {
  const up = smooth(0, .5, u), dn = smooth(.56, SLAM_HIT, u) ** 2, back = smooth(.8, 1, u), a = -3.3 * up * (1 - dn) + SLAMP.a * dn * (1 - back), lean = -.22 * up * (1 - dn) + SLAMP.lean * dn * (1 - back);
  turnB(B.Body, lean, 0, 0); turnB(B.Head, -lean * .6, 0, 0); turnB(B.ArmR, a, 0, .18 * up * (1 - back)); turnB(B.ArmL, a, 0, -.18 * up * (1 - back)); turnB(B.LegL, -lean * SLAMP.leg, 0, 0); turnB(B.LegR, lean * SLAMP.leg * .6, 0, 0);
}
// beasts: [model, height in the world, clip frames]
const BEASTS = { giant: ['giant', 1, 14], goblin: ['goblin', 1, 12], troll: ['yeti', 1, 14], orc: ['orc', 1, 12], drake: ['dragonC', 1, 14], wyrm: ['dragonA', 1, 14], cow: ['cow', 1, 12], horse: ['horse', 1, 12], pig: ['pig', 1, 12], sheep: ['sheep', 1, 12], hen: ['chicken', 1, 10], trex: ['trex', 1, 14], raptor: ['raptor', 1, 12], trike: ['trike', 1, 12], apato: ['apato', 1, 14], stego: ['stego', 1, 12], para: ['para', 1, 12] };
function beastBake(type) {
  const key = 'beast_' + type; if (BAKED[key]) return BAKED[key]; const [id, , f] = BEASTS[type], S = BEAST[id]; if (!S) return null; const root = THREE.SkeletonUtils.clone(S.scene); root.traverse(o => { if (o.isMesh) o.userData.lin = 1; });
  const big = type === 'giant' || type === 'troll'; if (big) { const B = {}; root.traverse(o => { if (o.isBone) B[o.name] = o; }); const hand = B.ArmR_end || B.ArmR; if (hand) { root.updateMatrixWorld(true); const H = new THREE.Box3().setFromObject(root).getSize(new V3()).y, ws = hand.getWorldScale(new V3()).y, m = new THREE.Mesh(merge(tool.club()), MAT.vc); m.scale.setScalar(CLUB.s * H / 1.5 / ws); m.rotation.set(...CLUB.r); m.position.set(...CLUB.p.map(v => v * H / ws)); m.userData.noH = 1; hand.add(m); } }
  const names = Object.keys(S.clips).sort((a, b) => (b === 'Idle') - (a === 'Idle')), list = names.map(n => ({ n, clip: S.clips[n], f: /Idle|Eating|Peck/.test(n) ? f + 4 : f }));
  if (big) list.push({ n: 'Slam', clip: S.clips.Idle, f: 72, loop: false, dur: 1, pose: SLAM });
  const r = bake(key, root, list, { floor: 0 }); if (r && big) { const K = r.clips.Slam, fr = K.s + Math.round(SLAM_HIT * (K.f - 1)), D = r.data; let z = 0; for (let i = 0; i < r.V; i++) { const p = (fr * r.V + i) * 4; if (D[p + 2] > z) { z = D[p + 2]; r.tip = [D[p], D[p + 1], D[p + 2]]; } } } return r;
}
const bakeOf = t => FOLK[t] ? folkBake(t) : BEASTS[t] ? beastBake(t) : null;

// ---------- one crowd of one kind, for one race. Folk: { x, y, z, ry, s, c: clip, t, sp, tint, u (fixed point in the clip), hide }
const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cs = new V3(), _cv = new V3(), _ce = new THREE.Euler(0, 0, 0, 'YXZ'), _cc = new THREE.Color();
class Crowd {
  constructor(type, n, G, o = {}) {
    const B = this.B = bakeOf(type); this.type = type; this.L = []; if (!B) return; this.n = n; this.far = o.far || 230; const g = new THREE.BufferGeometry(); for (const k in B.geo.attributes) g.setAttribute(k, B.geo.attributes[k]); g.setIndex(B.geo.index);
    this.aF = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.aF.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aF', this.aF); g.boundingSphere = new THREE.Sphere(new V3(), 1e5);
    const m = this.m = new THREE.InstancedMesh(g, B.mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.customDepthMaterial = B.depth; m.castShadow = o.shadow !== false; m.frustumCulled = false; m.count = 0; G.add(m);
    if (o.blob !== false) { const s = this.sh = new THREE.InstancedMesh(GEO.blobsh || (GEO.blobsh = keep(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2))), MAT.blobsh || (MAT.blobsh = keep(new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))), n); s.frustumCulled = false; s.count = 0; G.add(s); }
  }
  add(o) { if (!this.B || this.L.length >= this.n) return o; o = { y: 0, ry: 0, s: 2.4, c: Object.keys(this.B.clips)[0], t: Math.random() * 9, sp: 1, ...o }; if (!this.B.clips[o.c]) o.c = Object.keys(this.B.clips)[0]; this.L.push(o); return o; }
  has(c) { return !!(this.B && this.B.clips[c]); }
  draw(dt, cams) {
    if (!this.B) return; const m = this.m, F = this.aF.array, C = m.instanceColor.array, B = this.B, far2 = this.far * this.far; let n = 0;
    for (const o of this.L) {
      o.t += dt * o.sp; if (o.hide) continue; let near = 1e12; for (const c of cams) { const dx = o.x - c.x, dz = o.z - c.z; near = Math.min(near, dx * dx + dz * dz); } if (near > far2 * (o.s > 8 ? 4 : 1)) continue;
      const K = B.clips[o.c] || B.clips[Object.keys(B.clips)[0]]; let u = o.u !== undefined ? o.u : o.t / K.dur, f; if (K.loop) { u = (u % 1 + 1) % 1; f = u * K.f; } else { u = clamp(u, 0, 1); f = u * (K.f - 1); } const f0 = Math.floor(f), f1 = K.loop ? (f0 + 1) % K.f : Math.min(K.f - 1, f0 + 1);
      F[n * 3] = K.s + f0; F[n * 3 + 1] = K.s + f1; F[n * 3 + 2] = f - f0; _ce.set(o.rx || 0, o.ry, o.rz || 0); _cq.setFromEuler(_ce); _cs.set(o.s, o.s * (o.sy || 1), o.s); _cv.set(o.x, o.y, o.z); _cm.compose(_cv, _cq, _cs); m.setMatrixAt(n, _cm);
      _cc.set(o.tint || '#ffffff'); C[n * 3] = _cc.r; C[n * 3 + 1] = _cc.g; C[n * 3 + 2] = _cc.b;
      if (this.sh) { const r = o.s * (o.shr || .22), lift = Math.max(0, (o.air || 0)); _cs.set(r / (1 + lift * .05), 1, r / (1 + lift * .05)); _cv.set(o.x, (o.gy !== undefined ? o.gy : o.y) + .06, o.z); _cq.identity(); _cm.compose(_cv, _cq, _cs); this.sh.setMatrixAt(n, _cm); }
      n++;
    }
    m.count = n; this.aF.needsUpdate = true; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; if (this.sh) { this.sh.count = n; this.sh.instanceMatrix.needsUpdate = true; }
  }
}
