// ============================================================================
// world.js — builds the static 3D compound: floors, walls, lighting, props,
// barriers, doors, machines (perks, box, forge, armor, extraction terminal).
// ============================================================================
import * as THREE from 'three';
import {
  ZONES, WALLS, LANES, DOORS, COVER, WALLBUYS, PERKS, PAP, ARMOR_STATION, BOX_SPOTS,
  EXTRACTION, CATWALKS, PLANKS, WALLBUY_PRICES, CONFIG, groundHeight,
  POWER_SWITCH, WORKBENCH, S_TRAPS, CRACKED_WALL, GLASS, SKULLS, STATIONS, TUNNEL, TRAIN, ROOFED,
} from './mapData.js';
import { drawTexture, rng } from './textures.js';
import { WEAPONS, drawChalkGun } from './weapons.js';
import { buildSkull } from './models.js';

export function boxGeo(w, h, d, s = 4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / s, (uv.getY(i) * dims[f][1]) / s);
  }
  return g;
}

function planeGeo(w, d, s = 4) {
  const g = new THREE.PlaneGeometry(w, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / s, (uv.getY(i) * d) / s);
  return g;
}

const faceRot = (f) => Math.atan2(f[0], f[1]);

function std(t, extra = {}) {
  return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: 0, ...extra });
}
function glowMat(hex, k = 2.5) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false }); }

function mesh(geo, mat, x = 0, y = 0, z = 0, cast = true, recv = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
  return m;
}

/** Scenery that never moves: bake it into one mesh per material per 32 m tile, so the big map costs few draw calls. */
const isStatic = (m) => m.isMesh && !m.isInstancedMesh && !m.children.length && m.visible && m.material.isMeshStandardMaterial && !m.material.transparent
  && m.geometry.index && m.geometry.attributes.uv && m.geometry.attributes.normal;
function mergeStatic(scene) {
  const groups = new Map();
  for (const m of scene.children) {
    if (!isStatic(m)) continue;
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, Math.floor(m.position.x / 32), Math.floor(m.position.z / 32)].join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const pos = [], nor = [], uv = [], idx = [];
    for (const m of list) {
      m.updateMatrix();
      const g = m.geometry.clone().applyMatrix4(m.matrix), base = pos.length / 3;
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (const v of g.attributes.uv.array) uv.push(v);
      for (const i of g.index.array) idx.push(i + base);
      scene.remove(m); m.geometry.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    scene.add(mesh(g, list[0].material, 0, 0, 0, list[0].castShadow, list[0].receiveShadow));
  }
}

/** Additive light-shaft cone (fake volumetrics). */
function lightCone(height, radius, color) {
  const geo = new THREE.CylinderGeometry(0.15, radius, height, 24, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uH: { value: height } },
    vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
      uniform float uH;
      void main(){ vY = position.y / uH + 0.5; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vY; varying vec3 vN; varying vec3 vV; uniform vec3 uColor;
      void main(){ float f = pow(abs(dot(vN, vV)), 1.5); float a = pow(vY, 1.6) * 0.16 * f; gl_FragColor = vec4(uColor * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = 5;
  return m;
}

function textSign(text, { w = 512, h = 128, color = '#ff3ca0', font = 'bold 84px "Bebas Neue", Impact, sans-serif', bg = null } = {}) {
  return drawTexture(w, h, (x) => {
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = color; x.shadowBlur = 24; x.fillStyle = color;
    x.fillText(text, w / 2, h / 2); x.shadowBlur = 8; x.fillStyle = '#fff'; x.globalAlpha = 0.65; x.fillText(text, w / 2, h / 2);
  });
}

export function buildWorld(scene, T) {
  const R = rng(4242);
  const W = { flickers: [], spin: [], barriers: {}, doors: {}, perks: {}, pallets: [], chalk: [] };

  // ---------------------------------------------------------------- materials
  const M = {
    concrete: std(T.concrete),
    concreteDark: std(T.concreteDark),
    roof: std(T.roof),
    brick: std(T.brick),
    metal: std(T.metal, { metalness: 0.55 }),
    asphalt: std(T.asphalt),
    wood: std(T.wood),
    plate: std(T.plate, { metalness: 0.75 }),
    bunkerFloor: std(T.bunkerFloor, { emissiveMap: T.bunkerFloor.emissiveMap, emissive: 0xffffff, emissiveIntensity: 1.3, metalness: 0.2 }),
    fence: new THREE.MeshStandardMaterial({ map: T.fence, alphaTest: 0.45, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5, transparent: false }),
    darkMetal: std(T.gunmetal, { metalness: 0.8, color: 0x8899aa }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),
    sandbag: new THREE.MeshStandardMaterial({ map: T.clothDark.map, normalMap: T.clothDark.normalMap, color: 0xb8a77a, roughness: 1 }),
    rust: std(T.metal, { color: 0xb07050, metalness: 0.5 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xd8a818, roughness: 0.6, metalness: 0.2 }),
    hazard: new THREE.MeshStandardMaterial({
      map: drawTexture(256, 64, (x) => { for (let i = -2; i < 12; i++) { x.fillStyle = i % 2 ? '#111' : '#e0b020'; x.beginPath(); x.moveTo(i * 32, 64); x.lineTo(i * 32 + 32, 64); x.lineTo(i * 32 + 64, 0); x.lineTo(i * 32 + 32, 0); x.fill(); } }),
      roughness: 0.7,
    }),
    windowsFar: new THREE.MeshStandardMaterial({ map: T.windows, emissiveMap: T.windows, emissive: 0xffffff, emissiveIntensity: 0.9, color: 0x333333, roughness: 0.9 }),
    camo: new THREE.MeshStandardMaterial({ map: T.camo, emissiveMap: T.camo, emissive: 0xffffff, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }),
    tile: std(T.tiles),
    glass: new THREE.MeshStandardMaterial({ color: 0x9fc8e0, transparent: true, opacity: 0.32, metalness: 0.4, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }),
  };
  W.mats = M;
  const wallMat = { brick: M.brick, concrete: M.concreteDark, metal: M.metal, fence: M.concrete, tile: M.tile };

  // ---------------------------------------------------------------- sky / fog
  scene.background = new THREE.Color(0x0a0f16);
  scene.fog = new THREE.FogExp2(0x0b1018, 0.03);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.7, 2.0), fog: false, toneMapped: false }));
  moon.position.set(-160, 140, -260); scene.add(moon);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.dot, color: 0x6680aa, transparent: true, opacity: 0.5, fog: false, depthWrite: false }));
  halo.scale.set(90, 90, 1); halo.position.copy(moon.position); scene.add(halo);

  // ---------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight(0x4a5a78, 0x14110e, 0.55); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xa8baff, 0.75);
  moonL.position.set(-34, 60, -22); moonL.target.position.set(4, 0, -8);
  moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048);
  Object.assign(moonL.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 10, far: 160 });
  moonL.shadow.bias = -0.0006; moonL.shadow.normalBias = 0.04;
  scene.add(moonL, moonL.target);
  W.hemi = hemi; W.moon = moonL;
  W.eye = new THREE.Vector3(0, 2, 10); // the host keeps this at the camera: shadows and roaming lights follow it

  const addPoint = (color, intensity, dist, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, dist, 2); l.position.set(x, y, z); scene.add(l); return l;
  };
  const addSpot = (color, intensity, x, y, z, tx, tz, angle = 0.62) => {
    const s = new THREE.SpotLight(color, intensity, 26, angle, 0.55, 1.6);
    s.position.set(x, y, z); s.target.position.set(tx, groundHeight(tx, tz), tz);
    scene.add(s, s.target);
    const h = y - groundHeight(tx, tz);
    const cone = lightCone(h, Math.tan(angle) * h * 0.85, color);
    cone.position.set((x + tx) / 2, (y + groundHeight(tx, tz)) / 2, (z + tz) / 2);
    cone.lookAt(tx, groundHeight(tx, tz), tz); cone.rotateX(-Math.PI / 2);
    scene.add(cone);
    return { light: s, cone };
  };

  // ---------------------------------------------------------------- ground & floors
  // Ground with a hole cut for the subway stairwell (x -2.3..2.3, z 28..36).
  {
    const sh = new THREE.Shape();
    sh.moveTo(-240, 200); sh.lineTo(240, 200); sh.lineTo(240, -200); sh.lineTo(-240, -200); sh.lineTo(-240, 200);
    for (const { x } of STATIONS) {
      const hole = new THREE.Path();
      hole.moveTo(x - 2.3, -28); hole.lineTo(x - 2.3, -36); hole.lineTo(x + 2.3, -36); hole.lineTo(x + 2.3, -28); hole.lineTo(x - 2.3, -28);
      sh.holes.push(hole);
    }
    const g = new THREE.ShapeGeometry(sh);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 7, uv.getY(i) / 7);
    const ground = mesh(g, M.asphalt, 0, 0, 0, false, true);
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
  }
  const floorMat = { courtyard: M.concrete, street: M.asphalt, bunker: M.bunkerFloor, rooftop: M.roof, docks: M.asphalt, hospital: M.concrete };
  for (const [id, zn] of Object.entries(ZONES)) {
    zn.rects.forEach((r, i) => {
      if (zn.ramp && i === 0) return; // ramps built separately
      const w = r[2] - r[0], d = r[3] - r[1];
      const f = mesh(planeGeo(w, d, id === 'street' || id === 'docks' ? 7 : 5), floorMat[id] || M.concreteDark, (r[0] + r[2]) / 2, zn.floor + 0.012, (r[1] + r[3]) / 2, false, true);
      f.rotation.x = -Math.PI / 2; scene.add(f);
    });
  }
  // Roofed buildings: their own floor and a ceiling
  for (const r of ROOFED) {
    const w = r.x2 - r.x1, d = r.z2 - r.z1, cx = (r.x1 + r.x2) / 2, cz = (r.z1 + r.z2) / 2;
    const f = mesh(planeGeo(w, d, 4), M[r.floor], cx, 0.024, cz, false, true); f.rotation.x = -Math.PI / 2; scene.add(f);
    scene.add(mesh(boxGeo(w + 0.6, 0.35, d + 0.6, 4), M[r.roof], cx, CONFIG.wallHeight + 0.17, cz, true, true));
    for (let x = r.x1 + 4; x < r.x2 - 1; x += 4.5) scene.add(mesh(boxGeo(0.25, 0.35, d, 2), M.darkMetal, x, 4.42, cz, false, false));
  }
  // Street painted lane lines
  for (let z = -16; z < 9; z += 4) {
    const l = mesh(new THREE.PlaneGeometry(0.18, 2), new THREE.MeshStandardMaterial({ color: 0xb8a040, roughness: 0.9 }), 0, 0.02, z, false, true);
    l.rotation.x = -Math.PI / 2; scene.add(l);
  }
  // Ramp (stairwell)
  {
    const g = new THREE.BufferGeometry();
    const v = new Float32Array([-2.2, 0.01, -18, 2.2, 0.01, -18, 2.2, 4.01, -30, -2.2, 0.01, -18, 2.2, 4.01, -30, -2.2, 4.01, -30]);
    const uv = new Float32Array([0, 0, 1.1, 0, 1.1, 3.2, 0, 0, 1.1, 3.2, 0, 3.2]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const ramp = mesh(g, M.plate, 0, 0, 0, false, true);
    scene.add(ramp);
    for (let i = 0; i < 12; i++) {
      const z = -18.5 - i; const y = groundHeight(0, z);
      scene.add(mesh(new THREE.BoxGeometry(4.4, 0.03, 0.08), M.yellow, 0, y + 0.03, z, false, false));
    }
    // ceiling over stairwell
    const ceil = mesh(boxGeo(5.6, 0.3, 12.4, 4), M.concreteDark, 0, 8.2, -24, true, true); scene.add(ceil);
  }
  // Rooftop building mass
  scene.add(mesh(boxGeo(28.6, 4, 16.6, 4), M.concreteDark, 0, 2, -38.15, true, true));
  // Catwalks outside rooftop windows
  for (const c of CATWALKS) {
    const cx = (c.x1 + c.x2) / 2, cz = (c.z1 + c.z2) / 2, sx = c.x2 - c.x1, sz = c.z2 - c.z1;
    if (c.tunnel) {
      // service tunnel beyond the subway windows: floor, walls, ceiling, a dim red work light
      scene.add(mesh(boxGeo(sx, 0.15, sz + 1.2, 2), M.concreteDark, cx, c.y - 0.075, cz));
      scene.add(mesh(boxGeo(sx, 3.3, 0.3, 3), M.concreteDark, cx, c.y + 1.65, c.z1 - 0.75));
      scene.add(mesh(boxGeo(sx, 3.3, 0.3, 3), M.concreteDark, cx, c.y + 1.65, c.z2 + 0.75));
      scene.add(mesh(boxGeo(sx, 0.3, sz + 1.8, 3), M.concreteDark, cx, c.y + 3.35, cz));
      const endX = c.side < 0 ? c.x1 - 0.15 : c.x2 + 0.15;
      scene.add(mesh(boxGeo(0.3, 3.3, sz + 1.8, 3), M.concreteDark, endX, c.y + 1.65, cz));
      scene.add(mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat(0xff3020, 3), cx, c.y + 3.1, c.z1 - 0.55, false, false));
      for (let k = 0; k < 2; k++) { const rail = mesh(boxGeo(sx, 0.08, 0.1, 1), M.rust, cx, c.y + 0.04, cz - 0.4 + k * 0.8, false, true); scene.add(rail); }
      continue;
    }
    scene.add(mesh(boxGeo(sx, 0.15, sz, 2), M.plate, cx, c.y - 0.075, cz));
    for (const x of [c.x1 + 0.3, c.x2 - 0.3]) for (const z of [c.z1 + 0.2, c.z2 - 0.2]) scene.add(mesh(boxGeo(0.12, c.y, 0.12, 2), M.rust, x, c.y / 2, z));
  }

  // Roaming lights: many fixtures on a big map, but only the six nearest are real lights.
  const fixtures = [];
  const fixture = (x, y, z, color, power, o = {}) => { const f = { x, y, z, color, power, dist: 14, mode: 'steady', needsPower: false, ...o }; fixtures.push(f); return f; };
  const tube = (x, y, z, o) => {
    scene.add(mesh(boxGeo(2.2, 0.08, 0.3, 1), M.darkMetal, x, y + 0.08, z, false, false));
    const mat = glowMat(0xd8f0ff, 2.2); scene.add(mesh(new THREE.BoxGeometry(2, 0.05, 0.12), mat, x, y + 0.02, z, false, false));
    return fixture(x, y - 0.35, z, 0xcfe6ff, 20, { mat, ...o });
  };

  // ---------------------------------------------------------------- stations (sunken platforms)
  for (const st of STATIONS) {
    const sx = st.x;
    // stair ramp z 28 (y 0) -> z 36 (y -3)
    const g = new THREE.BufferGeometry();
    const v = new Float32Array([sx - 2, 0.01, 28, sx + 2, -2.99, 36, sx + 2, 0.01, 28, sx - 2, 0.01, 28, sx - 2, -2.99, 36, sx + 2, -2.99, 36]);
    const uv = new Float32Array([0, 0, 1, 2.2, 1, 0, 0, 0, 0, 2.2, 1, 2.2]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    scene.add(mesh(g, M.plate, 0, 0, 0, false, true));
    for (let i = 0; i < 8; i++) { const z = 28.5 + i; scene.add(mesh(new THREE.BoxGeometry(4.0, 0.03, 0.08), M.yellow, sx, groundHeight(sx, z) + 0.03, z, false, false)); }
    // corridor roof (kiosk) + platform ceiling
    scene.add(mesh(boxGeo(5.2, 0.25, 6.0, 3), M.concreteDark, sx, 1.52, 33.0, true, true));
    scene.add(mesh(boxGeo(25, 0.4, 10.6, 4), M.concreteDark, sx, 0.4, 41, true, true));
    scene.add(mesh(boxGeo(4.6, 1.3, 0.3, 2), M.concreteDark, sx, 0.85, 36.0, true, true)); // lintel step
    // ceiling strip lights (dead) + track bed beyond the platform edge
    for (const x of [-8, 0, 8]) scene.add(mesh(boxGeo(2.2, 0.06, 0.25, 1), M.darkMetal, sx + x, 0.17, 39.5, false, false));
    scene.add(mesh(boxGeo(22, 0.05, 0.4, 2), M.yellow, sx, -2.97, 45.4, false, true));
    // SUBWAY sign over the courtyard gate
    const tex = textSign('SUBWAY', { color: '#59d0ff', font: 'bold 88px "Bebas Neue", Impact, sans-serif' });
    const sg = mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8), depthWrite: false }), sx, 4.1, 27.68, false, false);
    sg.rotation.y = Math.PI; scene.add(sg);
    const pl = textSign(`LINE 115 · ${st.name}`, { w: 1024, h: 128, color: '#ffb030', font: 'bold 70px "Bebas Neue", Impact, sans-serif' });
    const ps = mesh(new THREE.PlaneGeometry(5, 0.62), new THREE.MeshBasicMaterial({ map: pl, transparent: true, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4), depthWrite: false }), sx, -0.45, 36.32, false, false);
    scene.add(ps);
    // a failing light + an emergency strobe
    fixture(sx - 5, -0.4, 41, 0xbfe0ff, 26, { mode: 'fluoro', dist: 20 });
    fixture(sx + 3, -0.5, 44.6, 0xd8ecff, 26, { dist: 18 });
    fixture(sx + 8, -0.4, 43.5, 0x30ff70, 5, { mode: 'strobe' });
    // train call post
    const post = new THREE.Group(); post.position.set(sx + 11.5, -3, 45.55);
    post.add(mesh(boxGeo(0.5, 0.7, 0.2, 1), M.darkMetal, 0, 1.35, 0));
    const lamp = mesh(new THREE.SphereGeometry(0.08, 10, 8), glowMat(0x40c8ff, 2.5), 0, 1.85, -0.05, false, false); post.add(lamp);
    const ct = textSign('CALL TRAIN', { color: '#59d0ff', w: 256, h: 64, font: 'bold 50px "Bebas Neue", Impact, sans-serif' });
    const cs = mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshBasicMaterial({ map: ct, transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }), 0, 2.1, -0.12, false, false);
    cs.rotation.y = Math.PI; post.add(cs); scene.add(post);
    (W.callLamps ||= []).push(lamp);
  }

  // ---------------------------------------------------------------- train tunnel + the train
  {
    const t = TUNNEL, len = t.x2 - t.x1, cx = (t.x1 + t.x2) / 2, cz = (t.z1 + t.z2) / 2;
    scene.add(mesh(boxGeo(len + 1, 0.4, t.z2 - t.z1 + 0.9, 4), M.concreteDark, cx, 0.4, cz + 0.1, true, true));
    const trackZ = (TRAIN.z1 + TRAIN.z2) / 2;
    for (const o of [-0.75, 0.75]) scene.add(mesh(boxGeo(len, 0.05, 0.1, 1), M.rust, cx, t.y + 0.035, trackZ + o, false, true));
    const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.03, 2.4), M.wood, Math.floor(len / 1.1)); const mt = new THREE.Matrix4();
    for (let i = 0; i < ties.count; i++) ties.setMatrixAt(i, mt.makeTranslation(t.x1 + 0.6 + i * 1.1, t.y + 0.02, trackZ));
    ties.receiveShadow = true; ties.frustumCulled = false; scene.add(ties);
    scene.add(mesh(boxGeo(len, 0.03, 0.18, 2), M.yellow, cx, t.y + 0.02, TRAIN.z2 + 0.3, false, true)); // stay behind this line
    for (let x = t.x1 + 7; x < t.x2; x += 14) {
      scene.add(mesh(new THREE.SphereGeometry(0.09, 8, 6), glowMat(0xffa040, 3), x, -0.75, t.z2 - 0.36, false, false));
      fixture(x, -0.9, t.z2 - 0.9, 0xffb060, 26, { dist: 18 });
      scene.add(mesh(boxGeo(0.35, 3.2, 0.25, 1), M.concrete, x + 7, t.y + 1.6, t.z2 - 0.4, false, true));
    }

    // car: origin at floor centre
    const g = new THREE.Group(); g.position.set(STATIONS[TRAIN.home].x, TRAIN.y, trackZ);
    const L = TRAIN.half, D = (TRAIN.z2 - TRAIN.z1) / 2, H = TRAIN.h;
    const body = new THREE.MeshStandardMaterial({ map: T.metal.map, normalMap: T.metal.normalMap, color: 0xc4d0d4, metalness: 0.1, roughness: 0.6 });
    const stripe = new THREE.MeshStandardMaterial({ color: 0xa02a20, roughness: 0.6 });
    const wallRun = (a, b, z) => { // window wall between local x a..b
      const w = b - a, c = (a + b) / 2;
      g.add(mesh(boxGeo(w, 1.05, 0.14, 2), body, c, 0.525, z), mesh(boxGeo(w, 0.75, 0.14, 2), body, c, H - 0.375, z), mesh(boxGeo(w + 0.01, 0.16, 0.17, 2), stripe, c, 0.9, z, false, false));
      const n = Math.max(1, Math.round(w / 2)); for (let i = 0; i <= n; i++) g.add(mesh(boxGeo(0.14, 1.05, 0.14, 1), body, clampX(a + (w * i) / n, a, b), 1.55, z, false, false));
      const pane = mesh(new THREE.PlaneGeometry(w, 1), M.glass, c, 1.55, z, false, false); g.add(pane);
    };
    const clampX = (v, a, b) => Math.max(a + 0.07, Math.min(b - 0.07, v));
    const [d1, d2] = TRAIN.doors;
    wallRun(-L, L, D - 0.07);
    wallRun(-L, d1[0], -D + 0.07); wallRun(d1[1], d2[0], -D + 0.07); wallRun(d2[1], L, -D + 0.07);
    for (const s of [-1, 1]) {
      g.add(mesh(boxGeo(0.14, H, D * 2, 2), body, s * (L - 0.07), H / 2, 0));
      const sc = mesh(new THREE.PlaneGeometry(1.8, 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.35, 0.4) }), s * (L + 0.005), 1.75, 0, false, false); sc.rotation.y = s * Math.PI / 2; g.add(sc);
      for (const o of [-0.95, 0.95]) g.add(mesh(new THREE.SphereGeometry(0.14, 10, 8), glowMat(0xfff0c8, 4), s * (L + 0.02), 0.6, o, false, false));
    }
    g.add(mesh(boxGeo(L * 2, 0.16, D * 2, 3), body, 0, H, 0), mesh(boxGeo(L * 2 - 0.2, 0.03, D * 2 - 0.2, 2), M.plate, 0, 0.055, 0, false, true));
    for (const [a, b] of TRAIN.doors) g.add(mesh(boxGeo(b - a, 0.45, 0.14, 1), body, (a + b) / 2, H - 0.22, -D + 0.07, false, false), mesh(boxGeo(b - a, 0.04, 0.3, 1), M.hazard, (a + b) / 2, 0.06, -D + 0.15, false, false));
    for (const x of [-6, -3, 3, 6]) g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, H, 8), M.yellow, x, H / 2, 0.75, false, false));
    for (const x of [-4.4, 0, 4.4]) g.add(mesh(new THREE.BoxGeometry(2, 0.05, 0.3), glowMat(0xe8f4ff, 2.4), x, H - 0.12, 0, false, false));
    // door leaves
    const leaves = [];
    for (const [a, b] of TRAIN.doors) for (const s of [-1, 1]) {
      const w = (b - a) / 2, m = mesh(boxGeo(w, H - 0.45, 0.08, 2), body, (a + b) / 2 + (s * w) / 2, (H - 0.45) / 2, -D + 0.03);
      m.userData = { x: m.position.x, s, w }; leaves.push(m); g.add(m);
    }
    // driver's panels on the far wall: west and east
    for (const [s, txt] of [[-1, '◀ WEST'], [1, 'EAST ▶']]) {
      g.add(mesh(boxGeo(0.7, 0.5, 0.12, 1), M.darkMetal, s * 1.1, 1.3, D - 0.2, false, false));
      const tx = textSign(txt, { color: s < 0 ? '#ffb030' : '#59d0ff', w: 256, h: 96, font: 'bold 64px "Bebas Neue", Impact, sans-serif' });
      const sg = mesh(new THREE.PlaneGeometry(0.64, 0.26), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false, color: new THREE.Color(1.7, 1.7, 1.7), depthWrite: false }), s * 1.1, 1.32, D - 0.27, false, false);
      sg.rotation.y = Math.PI; g.add(sg);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    scene.add(g);
    W.train = {
      group: g, light: fixture(0, -0.9, trackZ, 0xe8f4ff, 24, { dist: 13 }),
      setDoors(k) { for (const m of leaves) m.position.x = m.userData.x + m.userData.s * m.userData.w * 0.94 * k; }, // 0 shut, 1 open
      setX(x) { g.position.x = x; this.light.x = x; },
    };
    W.train.setX(STATIONS[TRAIN.home].x); W.train.setDoors(1);
  }

  // ---------------------------------------------------------------- outer districts
  {
    const pole = (x, z, power = 60) => {
      scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.4, 8), M.darkMetal, x, 3.2, z), mesh(boxGeo(1.1, 0.18, 0.4, 1), M.darkMetal, x, 6.4, z), mesh(new THREE.BoxGeometry(0.9, 0.04, 0.3), glowMat(0xffd0a0, 3), x, 6.29, z, false, false));
      fixture(x, 5.4, z, 0xffc890, power, { dist: 20 });
    };
    // docks: floodlights, warehouse tubes, a crane over black water
    pole(-47, 5.5); pole(-73, 25.5); pole(-46, 25.5); pole(-46, -10.8, 45);
    fixture(-26, 3.6, -16, 0xffb070, 24); scene.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat(0xffb070, 3), -26, 3.9, -17.6, false, false));
    tube(-71, 4.2, -5, { mode: 'fluoro', needsPower: true }); tube(-63, 4.2, -9, { needsPower: true }); tube(-69, 4.2, -16, { needsPower: true });
    const water = mesh(new THREE.PlaneGeometry(130, 220), new THREE.MeshStandardMaterial({ color: 0x0b1c26, roughness: 0.12, metalness: 0.7 }), -155, 0.03, -10, false, false); water.rotation.x = -Math.PI / 2; scene.add(water);
    scene.add(mesh(boxGeo(1, 0.5, 220, 4), M.concrete, -90, 0.25, -10, false, true));
    for (const z of [0, 6]) scene.add(mesh(boxGeo(0.7, 15, 0.7, 2), M.rust, -82, 7.5, z));
    scene.add(mesh(boxGeo(34, 0.9, 1, 3), M.rust, -88, 15, 3), mesh(boxGeo(2.6, 2.2, 2.6, 2), M.yellow, -80, 14, 3), mesh(new THREE.CylinderGeometry(0.03, 0.03, 9, 5), M.rubber, -98, 10.4, 3, false, false));
    // hospital: ward tubes, forecourt lamps, sign
    pole(80, 25, 55); pole(50, 12.5, 45); pole(66, 26, 45);
    fixture(24, 3.6, 24.7, 0xffb070, 22); fixture(42, 3.6, 24.7, 0xffb070, 22);
    for (const x of [24, 42]) scene.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), glowMat(0xffb070, 3), x, 3.9, 22.9, false, false));
    tube(54, 4.2, -6, { mode: 'fluoro', needsPower: true }); tube(61, 4.2, 3, { needsPower: true }); tube(73, 4.2, -7, { needsPower: true }); tube(78, 4.2, 4, { mode: 'fluoro', needsPower: true });
    const wallSign = (txt, color, w, x, y, z, ry) => {
      const s = mesh(new THREE.PlaneGeometry(w, w / 6), new THREE.MeshBasicMaterial({ map: textSign(txt, { w: 768, h: 128, color }), transparent: true, toneMapped: false, color: new THREE.Color(1.9, 1.9, 1.9), depthWrite: false }), x, y, z, false, false);
      s.rotation.y = ry; scene.add(s);
    };
    wallSign('✚ MERCY HOSPITAL', '#ff4a4a', 6, 60.2, 3.7, 10.34, 0);
    wallSign('HARBOR DOCKS', '#ffb030', 5, -57.66, 3.6, -5.5, Math.PI / 2);
    wallSign('DOCKS ▶', '#ffb030', 2.2, -9.66, 4.1, -16, Math.PI / 2);
    wallSign('HOSPITAL ▶', '#ff4a4a', 2.6, 11.66, 4.1, 24.75, -Math.PI / 2);
  }

  // ---------------------------------------------------------------- walls
  for (const w of WALLS) {
    const sx = w.x2 - w.x1, sz = w.z2 - w.z1;
    if (w.tag === 'fence') {
      const par = 1.1;
      scene.add(mesh(boxGeo(sx, par, sz, 3), M.concrete, (w.x1 + w.x2) / 2, w.y1 + par / 2, (w.z1 + w.z2) / 2));
      const fh = w.y2 - w.y1 - par;
      const long = Math.max(sx, sz);
      const fg = planeGeo(long, fh, 2);
      const f = mesh(fg, M.fence, (w.x1 + w.x2) / 2, w.y1 + par + fh / 2, (w.z1 + w.z2) / 2, false, false);
      if (sz > sx) f.rotation.y = Math.PI / 2;
      scene.add(f);
      for (let s = 0; s <= long; s += 3) {
        const px = sx > sz ? w.x1 + s : (w.x1 + w.x2) / 2, pz = sx > sz ? (w.z1 + w.z2) / 2 : w.z1 + s;
        scene.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, fh, 6), M.darkMetal, px, w.y1 + par + fh / 2, pz, false, false));
      }
      continue;
    }
    const m = mesh(boxGeo(sx, w.y2 - w.y1, sz, w.tag === 'brick' ? 3 : 4), wallMat[w.tag] || M.concrete, (w.x1 + w.x2) / 2, (w.y1 + w.y2) / 2, (w.z1 + w.z2) / 2);
    scene.add(m);
    // cap trim
    scene.add(mesh(boxGeo(sx + 0.1, 0.18, sz + 0.1, 2), M.concreteDark, (w.x1 + w.x2) / 2, w.y2 + 0.09, (w.z1 + w.z2) / 2, true, false));
  }
  // Lintels above door gaps (not ramp)
  for (const d of DOORS) {
    const cx = (d.x1 + d.x2) / 2, cz = (d.z1 + d.z2) / 2;
    const sx = d.x2 - d.x1, sz = d.z2 - d.z1;
    const h = CONFIG.wallHeight - d.y2;
    scene.add(mesh(boxGeo(sx, h, sz, 3), M.concreteDark, cx, d.y2 + h / 2, cz));
  }

  // Bunker ceiling + pipes
  scene.add(mesh(boxGeo(20.6, 0.35, 20.6, 4), M.concreteDark, 20, CONFIG.wallHeight + 0.17, 0, true, true));
  for (let i = 0; i < 4; i++) {
    const p = mesh(new THREE.CylinderGeometry(0.12, 0.12, 20, 10), M.rust, 20, 4.1 - i * 0.05, -9 + i * 0.4, false, false);
    p.rotation.z = Math.PI / 2; scene.add(p);
  }
  for (let i = 0; i < 3; i++) {
    const p = mesh(new THREE.CylinderGeometry(0.18, 0.18, 20, 10), M.darkMetal, 29.4 - i * 0.45, 4.0, 0, false, false);
    p.rotation.x = Math.PI / 2; scene.add(p);
  }
  for (let x = 12; x <= 28; x += 4) scene.add(mesh(boxGeo(0.3, 0.4, 20, 2), M.darkMetal, x, 4.4, 0, false, false));

  // ---------------------------------------------------------------- cover / props
  for (const c of COVER) {
    const sx = c.x2 - c.x1, sz = c.z2 - c.z1, cx = (c.x1 + c.x2) / 2, cz = (c.z1 + c.z2) / 2;
    if (c.kind === 'sandbag') {
      const n = Math.round(Math.max(sx, sz) / 0.5);
      for (let row = 0; row < 3; row++) for (let i = 0; i < n; i++) {
        const along = sx > sz;
        const off = -Math.max(sx, sz) / 2 + 0.25 + i * 0.5 + (row % 2) * 0.12;
        if (Math.abs(off) > Math.max(sx, sz) / 2) continue;
        const b = mesh(new THREE.CapsuleGeometry(0.17, 0.3, 4, 8), M.sandbag, along ? cx + off : cx, c.y1 + 0.17 + row * 0.32, along ? cz : cz + off);
        b.rotation.z = along ? Math.PI / 2 : 0; b.rotation.x = along ? 0 : Math.PI / 2; b.scale.set(1, 1, 0.7);
        scene.add(b);
      }
    } else if (c.kind === 'car') {
      scene.add(mesh(boxGeo(sx, 0.8, sz, 2), M.rust, cx, c.y1 + 0.55, cz));
      scene.add(mesh(boxGeo(sx * 0.55, 0.6, sz * 0.92, 2), M.rust, cx + 0.2, c.y1 + 1.15, cz));
      for (const wx of [-1, 1]) for (const wz of [-1, 1]) {
        const wh = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12), M.rubber, cx + wx * sx * 0.32, c.y1 + 0.33, cz + wz * sz * 0.48);
        wh.rotation.x = Math.PI / 2; scene.add(wh);
      }
    } else if (c.kind === 'pillar') {
      scene.add(mesh(boxGeo(sx, c.h, sz, 2), M.concreteDark, cx, c.y1 + c.h / 2, cz));
      scene.add(mesh(boxGeo(sx + 0.04, 0.6, sz + 0.04, 1), M.hazard, cx, c.y1 + 0.3, cz, false, true));
    } else if (c.kind === 'jersey') {
      scene.add(mesh(boxGeo(sx, c.h * 0.4, sz, 2), M.concrete, cx, c.y1 + c.h * 0.2, cz));
      scene.add(mesh(boxGeo(sx, c.h * 0.6, sz * 0.5, 2), M.concrete, cx, c.y1 + c.h * 0.7, cz));
    } else if (c.kind === 'container') {
      const body = new THREE.MeshStandardMaterial({ map: T.metal.map, normalMap: T.metal.normalMap, color: c.color, metalness: 0.5, roughness: 0.6 });
      scene.add(mesh(boxGeo(sx, c.h, sz, 2.5), body, cx, c.y1 + c.h / 2, cz));
      const along = sx > sz, len = Math.max(sx, sz);
      for (let o = -len / 2 + 0.4; o < len / 2; o += 0.6) scene.add(mesh(boxGeo(along ? 0.08 : sx + 0.08, c.h - 0.3, along ? sz + 0.08 : 0.08, 2), body, cx + (along ? o : 0), c.y1 + c.h / 2, cz + (along ? 0 : o), false, false));
    } else if (c.kind === 'ambulance') {
      const white = new THREE.MeshStandardMaterial({ color: 0xc8ccc8, roughness: 0.55, metalness: 0.2 });
      scene.add(mesh(boxGeo(sx * 0.7, 1.75, sz, 2), white, cx - sx * 0.15, c.y1 + 1.3, cz), mesh(boxGeo(sx * 0.3, 1.15, sz * 0.94, 2), white, cx + sx * 0.35, c.y1 + 1.0, cz));
      scene.add(mesh(boxGeo(sx * 0.7 + 0.02, 0.22, sz + 0.02, 2), new THREE.MeshStandardMaterial({ color: 0xb02020, roughness: 0.6 }), cx - sx * 0.15, c.y1 + 1.15, cz, false, false));
      for (const s of [-1, 1]) scene.add(mesh(boxGeo(0.3, 0.16, 0.3, 1), glowMat(s < 0 ? 0xff2020 : 0x3060ff, 2.5), cx + sx * 0.12, c.y1 + 2.26, cz + s * 0.5, false, false));
      for (const wx of [-1, 1]) for (const wz of [-1, 1]) { const wh = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 12), M.rubber, cx + wx * sx * 0.32, c.y1 + 0.36, cz + wz * sz * 0.48); wh.rotation.x = Math.PI / 2; scene.add(wh); }
    } else if (c.kind === 'bed') {
      const sheet = new THREE.MeshStandardMaterial({ color: 0x9fb0a8, roughness: 0.95, normalMap: T.clothDark.normalMap });
      scene.add(mesh(boxGeo(sx, 0.18, sz, 1), sheet, cx, c.y1 + 0.7, cz), mesh(boxGeo(0.4, 0.12, sz * 0.7, 1), M.concrete, c.x1 + 0.3, c.y1 + 0.84, cz, false, true), mesh(boxGeo(0.06, c.h, sz, 1), M.darkMetal, c.x1 + 0.03, c.y1 + c.h / 2, cz));
      for (const lx of [c.x1 + 0.15, c.x2 - 0.15]) for (const lz of [c.z1 + 0.1, c.z2 - 0.1]) scene.add(mesh(boxGeo(0.05, 0.62, 0.05, 1), M.darkMetal, lx, c.y1 + 0.31, lz));
    } else if (c.kind === 'desk') {
      scene.add(mesh(boxGeo(sx, c.h, sz, 1.4), M.metal, cx, c.y1 + c.h / 2, cz), mesh(boxGeo(sx + 0.1, 0.06, sz + 0.1, 1.2), M.wood, cx, c.y1 + c.h, cz));
      scene.add(mesh(boxGeo(0.5, 0.36, 0.06, 1), M.rubber, cx - 1, c.y1 + c.h + 0.24, cz), mesh(new THREE.PlaneGeometry(0.44, 0.3), glowMat(0x40a070, 1.4), cx - 1, c.y1 + c.h + 0.24, cz + 0.035, false, false));
    } else if (c.kind === 'bench') {
      scene.add(mesh(boxGeo(sx, 0.08, sz, 1.2), M.wood, cx, c.y1 + c.h, cz));
      for (const x of [c.x1 + 0.2, c.x2 - 0.2]) scene.add(mesh(boxGeo(0.08, c.h, sz * 0.8, 1), M.darkMetal, x, c.y1 + c.h / 2, cz));
    } else if (c.kind === 'ac') {
      scene.add(mesh(boxGeo(sx, c.h, sz, 2), M.darkMetal, cx, c.y1 + c.h / 2, cz));
      const fan = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.05, 16), M.rubber, cx, c.y1 + c.h + 0.03, cz); scene.add(fan);
    } else {
      scene.add(mesh(boxGeo(sx, c.h, sz, 1.2), M.wood, cx, c.y1 + c.h / 2, cz));
    }
  }

  // Burning barrel (courtyard)
  const fireBarrel = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.95, 14), M.rust, -9.5, 0.47, 25.5); scene.add(fireBarrel);
  const fireGlow = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), glowMat(0xff7a20, 3), -9.5, 0.96, 25.5, false, false); scene.add(fireGlow);
  const fireL = addPoint(0xff8a3a, 22, 15, -9.5, 1.6, 25.5);
  W.flickers.push({ light: fireL, base: 22, mode: 'fire' });
  W.fire = { x: -9.5, y: 1.0, z: 25.5 };

  // Street lamps
  const lampPole = (x, z, ax, az) => {
    scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.6, 8), M.darkMetal, x, 3.3, z));
    const arm = mesh(boxGeo(Math.abs(ax - x) + 0.2 || 0.15, 0.1, Math.abs(az - z) + 0.2 || 0.15, 1), M.darkMetal, (x + ax) / 2, 6.55, (z + az) / 2); scene.add(arm);
    scene.add(mesh(boxGeo(0.6, 0.18, 0.4, 1), M.darkMetal, ax, 6.45, az));
    scene.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.3), glowMat(0xffd0a0, 3), ax, 6.35, az, false, false));
  };
  lampPole(-9.3, -4, -7.4, -4);
  W.streetSpot = addSpot(0xffc890, 150, -7.4, 6.3, -4, -5, -4.5);
  lampPole(-11.3, 22, -9.4, 22);
  W.yardSpot = addSpot(0xffd6a8, 130, -9.4, 6.3, 22, -6, 21);

  // Neon signs on main street
  const neonTex = textSign('LIQUOR', { color: '#ff3ca0' });
  const neonMat = new THREE.MeshBasicMaterial({ map: neonTex, transparent: true, toneMapped: false, color: new THREE.Color(2.2, 2.2, 2.2), depthWrite: false });
  const neon = mesh(new THREE.PlaneGeometry(3.2, 0.8), neonMat, 9.68, 3.4, 6.8, false, false); neon.rotation.y = -Math.PI / 2; scene.add(neon);
  const neonL = addPoint(0xff3ca0, 10, 11, 8.6, 3.2, 6.8);
  W.flickers.push({ light: neonL, base: 10, mode: 'neon', mat: neonMat });
  const exitTex = textSign('NO EXIT', { color: '#ff3020', font: 'bold 90px "Bebas Neue", Impact, sans-serif' });
  const exitMat = new THREE.MeshBasicMaterial({ map: exitTex, transparent: true, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8), depthWrite: false });
  const ex = mesh(new THREE.PlaneGeometry(1.6, 0.4), exitMat, 0, 3.9, -17.68, false, false); scene.add(ex);
  const ex2 = mesh(new THREE.PlaneGeometry(1.6, 0.4), exitMat, 0, 3.9, 9.68, false, false); ex2.rotation.y = Math.PI; scene.add(ex2);
  const sign115 = textSign('SECTOR 115', { color: '#40e0ff', font: 'bold 80px "Bebas Neue", Impact, sans-serif' });
  const s115 = mesh(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshBasicMaterial({ map: sign115, transparent: true, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8), depthWrite: false }), 20, 3.8, 9.68, false, false);
  s115.rotation.y = Math.PI; scene.add(s115);

  // Bunker fluorescents
  for (const [x, z, flick] of [[15, -4, false], [25, 3, true]]) {
    scene.add(mesh(boxGeo(2.4, 0.08, 0.3, 1), M.darkMetal, x, 4.4, z, false, false));
    const tubeMat = glowMat(0xd8f0ff, 2.2);
    scene.add(mesh(new THREE.BoxGeometry(2.2, 0.05, 0.12), tubeMat, x, 4.34, z, false, false));
    const l = addPoint(0xcfe6ff, 30, 16, x, 4.0, z);
    W.flickers.push({ light: l, base: 30, mode: flick ? 'fluoro' : 'steady', mat: tubeMat });
  }
  // Bunker clutter: generators & hazard stripes
  for (const [x, z] of [[28.6, -2.5], [11.4, -4]]) {
    scene.add(mesh(boxGeo(1.0, 1.6, 1.8, 1.5), M.darkMetal, x, 0.8, z));
    const gp = mesh(new THREE.PlaneGeometry(0.5, 0.3), glowMat(0x40ff80, 1.6), x + (x > 20 ? -0.51 : 0.51), 1.2, z, false, false);
    gp.rotation.y = x > 20 ? -Math.PI / 2 : Math.PI / 2;
    scene.add(gp);
  }
  // Aether vent crystals near the forge
  const crystalMat = glowMat(0xff7a2a, 2.8);
  for (let i = 0; i < 7; i++) {
    const c = mesh(new THREE.OctahedronGeometry(0.15 + R() * 0.2, 0), crystalMat, 25 + R() * 4, 0.1, -3 + R() * 2.5, false, false);
    c.scale.y = 2 + R() * 1.5; c.rotation.set(R() * 0.4, R() * 3, R() * 0.4); scene.add(c);
  }

  // Rooftop: helipad, antenna, beacon
  const pad = EXTRACTION.pad;
  const padRing = mesh(new THREE.RingGeometry(pad.r - 0.3, pad.r, 48), new THREE.MeshStandardMaterial({ color: 0xd8b020, roughness: 0.7 }), pad.x, 4.025, pad.z, false, true);
  padRing.rotation.x = -Math.PI / 2; scene.add(padRing);
  const hMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e0, roughness: 0.7 });
  scene.add(mesh(new THREE.BoxGeometry(0.4, 0.02, 3), hMat, pad.x - 0.9, 4.025, pad.z, false, true));
  scene.add(mesh(new THREE.BoxGeometry(0.4, 0.02, 3), hMat, pad.x + 0.9, 4.025, pad.z, false, true));
  scene.add(mesh(new THREE.BoxGeometry(1.4, 0.02, 0.4), hMat, pad.x, 4.025, pad.z, false, true));
  const padLights = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = mesh(new THREE.SphereGeometry(0.07, 8, 6), glowMat(0x40ff60, 3), pad.x + Math.cos(a) * (pad.r + 0.2), 4.07, pad.z + Math.sin(a) * (pad.r + 0.2), false, false);
    padLights.push(m); scene.add(m);
  }
  W.padLights = padLights;
  scene.add(mesh(new THREE.CylinderGeometry(0.06, 0.1, 9, 6), M.darkMetal, 11.5, 8.5, -44.5));
  const antBlink = mesh(new THREE.SphereGeometry(0.15, 8, 6), glowMat(0xff2020, 4), 11.5, 13.1, -44.5, false, false); scene.add(antBlink);
  W.antBlink = antBlink;
  const beaconL = addPoint(0xff2a1a, 0, 18, EXTRACTION.terminal.x, 6.6, EXTRACTION.terminal.z);
  W.beaconLight = beaconL;
  const heliSpot = new THREE.SpotLight(0xe8f4ff, 0, 60, 0.35, 0.4, 1.2);
  heliSpot.position.set(0, 60, -120); heliSpot.target.position.set(pad.x, 4, pad.z);
  scene.add(heliSpot, heliSpot.target);
  W.heliSpot = heliSpot;

  // ---------------------------------------------------------------- skyline
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + R() * 0.2;
    const r = 1 + R() * 0.45;
    const w = 10 + R() * 18, d = 10 + R() * 18, h = 14 + R() * 40;
    if (Math.cos(a) * 126 * r < -84) continue; // open water to the west
    const g = boxGeo(w, h, d, 16);
    const b = mesh(g, M.windowsFar, 4 + Math.cos(a) * 126 * r, h / 2, 2 + Math.sin(a) * 92 * r, false, false);
    b.rotation.y = R() * Math.PI; scene.add(b);
  }
  // Exterior debris near lanes
  for (const l of LANES) {
    if (l.floor !== 0) continue;
    for (let i = 0; i < 2; i++) {
      const px = l.spawn.x + (R() - 0.5) * 6 + l.nx * 3, pz = l.spawn.z + (R() - 0.5) * 6 + l.nz * 3;
      const c = mesh(boxGeo(0.9, 0.9, 0.9, 1), M.wood, px, 0.45, pz); c.rotation.y = R() * 3; scene.add(c);
    }
    const bar = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 12), M.rust, l.spawn.x + l.nz * 3.5, 0.47, l.spawn.z + l.nx * 3.5); scene.add(bar);
  }

  // ---------------------------------------------------------------- barriers (windows)
  for (const l of LANES) {
    const g = new THREE.Group();
    const alongZ = l.nx !== 0;
    g.position.set(l.x, l.floor, l.z);
    if (!alongZ) g.rotation.y = Math.PI / 2;
    // In group space the window spans local z [-1, 1]; outward normal is ±x.
    const outSign = alongZ ? l.nx : -l.nz; // local +x maps to world -z when rotated +90°
    const isFence = l.floor > 0;
    if (!isFence) {
      g.add(mesh(boxGeo(0.7, 0.5, 2, 1), M.concreteDark, 0, 0.25, 0));
      const lintelMat = l.zone === 'bunker' || l.zone === 'docks' ? M.metal : l.floor < 0 ? M.tile : l.zone === 'hospital' || (l.zone === 'street' && l.nx > 0) ? M.concreteDark : M.brick;
      const wh = l.floor < 0 ? 3.2 : CONFIG.wallHeight;
      g.add(mesh(boxGeo(0.62, wh - 2.7, 2.0, 2), lintelMat, 0, 2.7 + (wh - 2.7) / 2, 0));
    }
    for (const s of [-1, 1]) g.add(mesh(boxGeo(0.7, 2.6, 0.14, 1), M.wood, 0, 1.3, s * 1.0));
    g.add(mesh(boxGeo(0.7, 0.14, 2.1, 1), M.wood, 0, 2.62, 0));
    const planks = [];
    for (let i = 0; i < PLANKS; i++) {
      const p = mesh(boxGeo(0.06, 0.24, 2.35, 1.2), M.wood, -outSign * 0.36, 0.7 + i * 0.3, 0);
      p.rotation.x = (R() - 0.5) * 0.5;
      p.userData.base = { y: p.position.y, x: p.position.x, rx: p.rotation.x };
      planks.push(p); g.add(p);
    }
    scene.add(g);
    W.barriers[l.id] = { group: g, planks, outSign };
  }

  // ---------------------------------------------------------------- doors
  for (const d of DOORS) {
    const g = new THREE.Group();
    const cx = (d.x1 + d.x2) / 2, cz = (d.z1 + d.z2) / 2;
    const alongX = d.x2 - d.x1 > d.z2 - d.z1;
    const len = alongX ? d.x2 - d.x1 : d.z2 - d.z1;
    g.position.set(cx, 0, cz);
    if (!alongX) g.rotation.y = Math.PI / 2;
    if (d.style === 'debris') {
      for (let i = 0; i < 14; i++) {
        const w = 0.4 + R() * 0.9;
        const m = mesh(boxGeo(w, 0.3 + R() * 0.6, 0.5 + R() * 0.5, 1), R() < 0.5 ? M.wood : M.concrete, (R() - 0.5) * (len - w), 0.3 + R() * 2.6, (R() - 0.5) * 0.4);
        m.rotation.set((R() - 0.5) * 0.6, (R() - 0.5) * 0.6, (R() - 0.5) * 0.8); g.add(m);
      }
      for (let i = 0; i < 5; i++) { const p = mesh(boxGeo(len + 0.4, 0.22, 0.06, 1.2), M.wood, 0, 0.5 + i * 0.7, 0.35); p.rotation.z = (R() - 0.5) * 0.4; g.add(p); }
    } else if (d.style === 'blast') {
      const panel = mesh(boxGeo(len, d.y2, 0.25, 3), M.metal, 0, d.y2 / 2, 0); g.add(panel);
      g.add(mesh(boxGeo(len, 0.4, 0.27, 1), M.hazard, 0, 0.2, 0, false, false));
    } else {
      const fg = planeGeo(len, d.y2, 2); const f = mesh(fg, M.fence, 0, d.y2 / 2, 0, false, false); g.add(f);
      g.add(mesh(boxGeo(len, 0.1, 0.1, 1), M.darkMetal, 0, d.y2, 0), mesh(boxGeo(len, 0.1, 0.1, 1), M.darkMetal, 0, 0.1, 0));
      const chain = mesh(new THREE.TorusGeometry(0.25, 0.04, 6, 12), M.darkMetal, 0, 1.3, 0.05); g.add(chain);
      g.add(mesh(boxGeo(0.25, 0.3, 0.12, 1), M.yellow, 0, 1.05, 0.1));
    }
    // cost signs on both faces
    const tex = drawTexture(512, 192, (x, w, h) => {
      x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h);
      x.font = 'bold 70px "Special Elite", "Courier New", monospace'; x.textAlign = 'center';
      x.fillStyle = 'rgba(245,240,225,0.9)'; x.fillText(d.name.toUpperCase(), w / 2, 80);
      x.font = 'bold 64px "Special Elite", "Courier New", monospace'; x.fillStyle = 'rgba(255,210,90,0.95)'; x.fillText(`${d.cost}`, w / 2, 160);
    });
    const smat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    for (const s of [-1, 1]) {
      const sign = mesh(new THREE.PlaneGeometry(1.8, 0.68), smat, 0, 2.2, s * 0.42, false, false);
      if (s < 0) sign.rotation.y = Math.PI; g.add(sign);
    }
    scene.add(g);
    W.doors[d.id] = { group: g, style: d.style, openT: -1 };
  }

  // ---------------------------------------------------------------- wall-buys (chalk)
  for (const wb of WALLBUYS) {
    const name = WEAPONS[wb.weapon] ? WEAPONS[wb.weapon].name : 'Bowie Knife';
    const tex = drawTexture(512, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      drawChalkGun(x, wb.weapon, w / 2, 100, 0.9);
      x.font = 'bold 40px "Special Elite", "Courier New", monospace'; x.textAlign = 'center';
      x.fillStyle = 'rgba(240,240,230,0.92)'; x.fillText(name.toUpperCase(), w / 2, 200);
      x.fillStyle = 'rgba(255,215,110,0.95)'; x.fillText(`${WALLBUY_PRICES[wb.weapon]}`, w / 2, 240);
    });
    const m = mesh(new THREE.PlaneGeometry(1.7, 0.85), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xdddddd }), wb.x + wb.face[0] * 0.03, 1.65, wb.z + wb.face[1] * 0.03, false, false);
    m.rotation.y = faceRot(wb.face);
    scene.add(m);
  }

  // ---------------------------------------------------------------- perk machines
  for (const [id, p] of Object.entries(PERKS)) {
    const g = new THREE.Group();
    g.position.set(p.x, groundHeight(p.x, p.z), p.z); g.rotation.y = faceRot(p.face);
    const col = new THREE.Color(p.color);
    const body = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.55), metalness: 0.5, roughness: 0.45, normalMap: T.metal.normalMap });
    g.add(mesh(boxGeo(1.2, 2.2, 0.9, 2), body, 0, 1.1, 0));
    const logo = drawTexture(256, 512, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, p.color); gr.addColorStop(1, '#111');
      x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20);
      x.save(); x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2);
      x.font = 'bold 64px "Bebas Neue", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#fff'; x.shadowColor = '#000'; x.shadowBlur = 10; x.fillText(p.name.toUpperCase(), 0, 0);
      x.restore();
    });
    const panel = mesh(new THREE.PlaneGeometry(0.9, 1.5), new THREE.MeshBasicMaterial({ map: logo, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5) }), 0, 1.35, 0.455, false, false);
    g.add(panel);
    const top = mesh(boxGeo(1.25, 0.25, 0.95, 1), glowMat(p.color, 2.2), 0, 2.32, 0, false, false);
    g.add(top);
    g.add(mesh(boxGeo(0.5, 0.2, 0.1, 1), M.rubber, 0, 0.35, 0.46, false, false));
    scene.add(g);
    W.perks[id] = { group: g, panel, top, color: new THREE.Color(p.color) };
  }
  /** Perks + forge go dark without power. */
  W.setPower = (on) => {
    for (const pk of Object.values(W.perks)) {
      pk.panel.material.color.setScalar(on ? 1.5 : 0.18);
      pk.top.material.color.copy(pk.color).multiplyScalar(on ? 2.2 : 0.15);
    }
    if (W.powerSwitch) {
      W.powerSwitch.lever.rotation.x = on ? -0.9 : 0.9;
      W.powerSwitch.lamp.material.color.setRGB(on ? 0.4 : 4, on ? 4 : 0.3, 0.3);
    }
    M.bunkerFloor.emissiveIntensity = on ? 1.3 : 0.15;
    W.powered = on;
  };

  // ---------------------------------------------------------------- power switch
  {
    const s = POWER_SWITCH;
    const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = faceRot(s.face);
    g.add(mesh(boxGeo(1.2, 1.6, 0.35, 1.5), M.darkMetal, 0, 1.5, 0.05));
    g.add(mesh(boxGeo(1.25, 0.25, 0.4, 1), M.hazard, 0, 2.45, 0.05, false, false));
    const pivot = new THREE.Group(); pivot.position.set(0, 1.5, 0.28); g.add(pivot);
    pivot.add(mesh(boxGeo(0.08, 0.6, 0.08, 1), M.rust, 0, 0.3, 0));
    pivot.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc02020, roughness: 0.5 }), 0, 0.62, 0));
    const lamp = mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat(0xff2020, 2), 0.42, 2.05, 0.25, false, false); g.add(lamp);
    const tex = textSign('POWER', { color: '#ffd040', w: 256, h: 96, font: 'bold 72px "Bebas Neue", Impact, sans-serif' });
    g.add(mesh(new THREE.PlaneGeometry(0.8, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.5, 1.5, 1.5), depthWrite: false }), 0, 2.45, 0.26, false, false));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), M.rust, -0.4 + i * 0.4, 3.4, -0.05, false, false));
    scene.add(g);
    W.powerSwitch = { group: g, lever: pivot, lamp };
  }

  // ---------------------------------------------------------------- workbench (wonder weapon quest)
  {
    const b = WORKBENCH;
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = faceRot(b.face);
    g.add(mesh(boxGeo(1.8, 0.1, 0.8, 1.2), M.wood, 0, 0.95, 0));
    for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) g.add(mesh(boxGeo(0.08, 0.95, 0.08, 1), M.darkMetal, x, 0.47, z));
    g.add(mesh(boxGeo(1.8, 0.9, 0.05, 1), M.plate, 0, 1.45, -0.38));
    const slots = [];
    for (let i = 0; i < 3; i++) {
      const outline = mesh(new THREE.RingGeometry(0.12, 0.15, 20), glowMat(0x40a0ff, 0.8), -0.55 + i * 0.55, 1.011, 0.05, false, false);
      outline.rotation.x = -Math.PI / 2; g.add(outline);
      const slot = new THREE.Object3D(); slot.position.set(-0.55 + i * 0.55, 1.12, 0.05); g.add(slot);
      slots.push(slot);
    }
    const tex = textSign('WORKBENCH', { color: '#7ac8ff', w: 512, h: 96, font: 'bold 70px "Bebas Neue", Impact, sans-serif' });
    g.add(mesh(new THREE.PlaneGeometry(1.4, 0.26), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4), depthWrite: false }), 0, 1.75, -0.35, false, false));
    scene.add(g);
    W.bench = { group: g, slots };
  }

  // ---------------------------------------------------------------- survivor-bought traps
  W.sTraps = {};
  for (const [id, st] of Object.entries(S_TRAPS)) {
    const lv = st.lever;
    const g = new THREE.Group(); g.position.set(lv.x, 0, lv.z); g.rotation.y = faceRot(lv.face);
    g.add(mesh(boxGeo(0.6, 0.9, 0.25, 1), M.darkMetal, 0, 1.3, 0.05));
    const pivot = new THREE.Group(); pivot.position.set(0, 1.3, 0.2); g.add(pivot);
    pivot.add(mesh(boxGeo(0.06, 0.45, 0.06, 1), M.yellow, 0, 0.22, 0));
    const lamp = mesh(new THREE.SphereGeometry(0.06, 10, 8), glowMat(st.color, 1), 0, 1.85, 0.12, false, false); g.add(lamp);
    const tex = textSign(`${st.name.toUpperCase()} ${st.cost}`, { color: st.color, w: 512, h: 96, font: 'bold 58px "Bebas Neue", Impact, sans-serif' });
    g.add(mesh(new THREE.PlaneGeometry(1.1, 0.21), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4), depthWrite: false }), 0, 2.05, 0.18, false, false));
    scene.add(g);
    const [x1, z1, x2, z2] = st.rect;
    const area = new THREE.Group(); area.position.set((x1 + x2) / 2, st.y, (z1 + z2) / 2); scene.add(area);
    if (id === 'electric') {
      // emitter posts on both sides of the doorway
      for (const s of [-1, 1]) area.add(mesh(boxGeo(0.2, 3.2, 0.2, 1), M.darkMetal, s * ((x2 - x1) / 2 + 0.05), 1.6, 0));
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) area.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), glowMat(0x59d0ff, 1.5), s * ((x2 - x1) / 2 - 0.06), 0.5 + i * 0.8, 0, false, false));
    } else {
      const grate = drawTexture(256, 128, (x) => { x.fillStyle = '#111'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#555'; x.lineWidth = 6; for (let i = 0; i < 256; i += 18) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); } });
      const gm = mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshStandardMaterial({ map: grate, metalness: 0.7, roughness: 0.5, emissive: 0xff5010, emissiveIntensity: 0 }), 0, 0.02, 0, false, true);
      gm.rotation.x = -Math.PI / 2; area.add(gm);
      area.userData.grate = gm;
    }
    W.sTraps[id] = { lever: pivot, lamp, area };
  }
  W.trapLight = addPoint(0xff7a2a, 0, 10, 0, 1.5, 0);

  // ---------------------------------------------------------------- cracked wall + rigged barrel
  {
    const c = CRACKED_WALL;
    const g = new THREE.Group(); g.position.set((c.x1 + c.x2) / 2, 0, (c.z1 + c.z2) / 2);
    const crackTex = drawTexture(256, 256, (x) => {
      x.fillStyle = '#5a5550'; x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; x.fillRect(Math.random() * 256, Math.random() * 256, 3, 3); }
      x.strokeStyle = '#120f0c'; x.lineWidth = 3;
      for (let k = 0; k < 7; k++) { x.beginPath(); let px = 128, py = 128; x.moveTo(px, py); for (let s = 0; s < 9; s++) { px += (Math.random() - 0.5) * 60; py += (Math.random() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); }
      x.fillStyle = '#d8b020'; x.font = 'bold 26px "Special Elite", monospace'; x.textAlign = 'center'; x.fillText('UNSTABLE', 128, 230);
    });
    const wm = new THREE.MeshStandardMaterial({ map: crackTex, roughness: 0.95 });
    const chunks = [];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
      const m = mesh(boxGeo(1.0, c.y2 / 4, 0.6, 1), wm, -1 + i, (j + 0.5) * (c.y2 / 4), 0);
      m.userData.base = m.position.clone(); g.add(m); chunks.push(m);
    }
    scene.add(g);
    const barrelTex = drawTexture(128, 128, (x) => { x.fillStyle = '#a01a10'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#e0b020'; x.fillRect(0, 54, 128, 20); x.fillStyle = '#111'; x.font = 'bold 22px monospace'; x.fillText('DANGER', 22, 70); });
    const barrel = mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 14), new THREE.MeshStandardMaterial({ map: barrelTex, metalness: 0.4, roughness: 0.6 }), c.barrel.x, 0.48, c.barrel.z);
    scene.add(barrel);
    W.cracked = { group: g, chunks, barrel };
  }

  // ---------------------------------------------------------------- shootable glass panes
  W.glass = GLASS.map((gl) => {
    const g = new THREE.Group();
    g.position.set(gl.x + gl.face[0] * 0.02, 3.3, gl.z + gl.face[1] * 0.02); g.rotation.y = faceRot(gl.face);
    g.add(mesh(boxGeo(1.3, 0.08, 0.06, 1), M.darkMetal, 0, 0.5, 0.02, false, false), mesh(boxGeo(1.3, 0.08, 0.06, 1), M.darkMetal, 0, -0.5, 0.02, false, false));
    const pane = mesh(new THREE.PlaneGeometry(1.2, 0.95), M.glass, 0, 0, 0.03, false, false); g.add(pane);
    scene.add(g);
    return { group: g, pane, x: gl.x + gl.face[0] * 0.05, y: 3.3, z: gl.z + gl.face[1] * 0.05, face: gl.face, broken: false };
  });

  // ---------------------------------------------------------------- hidden skulls (easter egg)
  W.skulls = SKULLS.map((s) => {
    const g = buildSkull(); g.position.set(s.x, s.y, s.z); g.rotation.y = Math.random() * 6;
    scene.add(g);
    return { group: g, x: s.x, y: s.y, z: s.z, hit: false };
  });

  // ---------------------------------------------------------------- Aether Forge (PaP)
  {
    const g = new THREE.Group(); g.position.set(PAP.x, 0, PAP.z); g.rotation.y = faceRot(PAP.face);
    g.add(mesh(boxGeo(1.9, 1.0, 1.7, 2), M.darkMetal, 0, 0.5, 0));
    g.add(mesh(boxGeo(1.6, 0.6, 1.4, 1), M.camo, 0, 1.3, 0));
    g.add(mesh(boxGeo(1.9, 0.15, 1.7, 2), M.darkMetal, 0, 1.68, 0));
    const rollers = [];
    for (let i = 0; i < 3; i++) {
      const r = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 12), M.darkMetal, 0, 1.02, -0.4 + i * 0.4, false, false);
      r.rotation.z = Math.PI / 2; g.add(r); rollers.push(r);
    }
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.0, 8), M.rust, s * 0.7, 2.2, -0.5));
    const slot = mesh(new THREE.PlaneGeometry(1.2, 0.25), glowMat(0xb040ff, 3), 0, 1.05, 0.86, false, false); g.add(slot);
    const anchor = new THREE.Object3D(); anchor.position.set(0, 1.12, 0.6); g.add(anchor);
    const tex = textSign('AETHER FORGE', { color: '#c060ff', w: 512, h: 96, font: 'bold 70px "Bebas Neue", Impact, sans-serif' });
    const sign = mesh(new THREE.PlaneGeometry(1.8, 0.34), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }), 0, 1.95, 0.87, false, false);
    g.add(sign);
    scene.add(g);
    const l = addPoint(0xb050ff, 16, 9, PAP.x + PAP.face[0] * 1.5, 2.2, PAP.z + PAP.face[1] * 1.5);
    W.pap = { group: g, rollers, anchor, light: l };
  }

  // ---------------------------------------------------------------- Armor station
  {
    const g = new THREE.Group(); g.position.set(ARMOR_STATION.x, 0, ARMOR_STATION.z); g.rotation.y = faceRot(ARMOR_STATION.face);
    g.add(mesh(boxGeo(2.2, 2.2, 0.7, 2), M.metal, 0, 1.1, -0.05));
    const vest = new THREE.MeshStandardMaterial({ color: 0x3c4a38, roughness: 0.85, normalMap: T.clothDark.normalMap });
    for (let i = 0; i < 3; i++) {
      const v = mesh(boxGeo(0.5, 0.65, 0.2, 1), vest, -0.65 + i * 0.65, 1.3, 0.35);
      g.add(v);
      g.add(mesh(boxGeo(0.4, 0.3, 0.05, 1), M.darkMetal, -0.65 + i * 0.65, 1.38, 0.46, false, false));
      for (let k = 0; k <= i; k++) g.add(mesh(new THREE.BoxGeometry(0.08, 0.04, 0.01), glowMat(0x40c0ff, 2.5), -0.65 + i * 0.65 - 0.1 + k * 0.1, 0.85, 0.46, false, false));
    }
    const tex = textSign('ARMOR', { color: '#40c0ff', w: 256, h: 96, font: 'bold 72px "Bebas Neue", Impact, sans-serif' });
    g.add(mesh(new THREE.PlaneGeometry(1.0, 0.38), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }), 0, 2.05, 0.31, false, false));
    scene.add(g);
  }

  // ---------------------------------------------------------------- Box pallets + Mystery Box
  for (const s of BOX_SPOTS) {
    const y = groundHeight(s.x, s.z);
    const g = new THREE.Group(); g.position.set(s.x, y, s.z); g.rotation.y = faceRot(s.face);
    g.add(mesh(boxGeo(2.0, 0.14, 0.9, 1.2), M.wood, 0, 0.07, 0));
    const q = textSign('?', { color: '#40e8ff', w: 128, h: 128, font: 'bold 110px "Special Elite", monospace' });
    const qm = mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: q, transparent: true, opacity: 0.35, depthWrite: false }), 0, 0.15, 0, false, false);
    qm.rotation.x = -Math.PI / 2; g.add(qm);
    scene.add(g); W.pallets.push(g);
  }
  {
    const g = new THREE.Group();
    const base = mesh(boxGeo(1.9, 0.62, 0.8, 1.2), M.wood, 0, 0.45, 0); g.add(base);
    for (const sx of [-0.92, 0.92]) g.add(mesh(boxGeo(0.06, 0.66, 0.84, 1), M.darkMetal, sx, 0.45, 0));
    const lid = new THREE.Group(); lid.position.set(0, 0.76, -0.4); g.add(lid);
    lid.add(mesh(boxGeo(1.92, 0.12, 0.82, 1.2), M.wood, 0, 0.06, 0.4));
    const qTex = textSign('?', { color: '#40e8ff', w: 128, h: 128, font: 'bold 110px "Special Elite", monospace' });
    const qMat = new THREE.MeshBasicMaterial({ map: qTex, transparent: true, toneMapped: false, color: new THREE.Color(2, 2, 2), depthWrite: false });
    for (const s of [-1, 1]) {
      const q = mesh(new THREE.PlaneGeometry(0.45, 0.45), qMat, s * 0.5, 0.45, 0.41, false, false); g.add(q);
      const q2 = mesh(new THREE.PlaneGeometry(0.45, 0.45), qMat, s * 0.5, 0.45, -0.41, false, false); q2.rotation.y = Math.PI; g.add(q2);
    }
    const anchor = new THREE.Object3D(); anchor.position.set(0, 0.8, 0); g.add(anchor);
    const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.6, 1.0), transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const beam = mesh(new THREE.CylinderGeometry(0.25, 0.4, 40, 12, 1, true), beamMat, 0, 20.5, 0, false, false); g.add(beam);
    const inner = mesh(new THREE.PlaneGeometry(1.7, 0.6), glowMat(0x60d0ff, 2.5), 0, 0.76, 0, false, false); inner.rotation.x = -Math.PI / 2; g.add(inner);
    scene.add(g);
    const l = addPoint(0x60c8ff, 10, 8, 0, 1.5, 0);
    W.box = { group: g, lid, anchor, beam, light: l };
  }

  // ---------------------------------------------------------------- Extraction terminal
  {
    const t = EXTRACTION.terminal;
    const g = new THREE.Group(); g.position.set(t.x, 4, t.z); g.rotation.y = faceRot(t.face);
    g.add(mesh(boxGeo(1.4, 1.1, 0.8, 1.5), M.darkMetal, 0, 0.55, 0));
    const scr = document.createElement('canvas'); scr.width = 512; scr.height = 256;
    const screenTex = new THREE.CanvasTexture(scr); screenTex.colorSpace = THREE.SRGBColorSpace;
    const screen = mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false, color: new THREE.Color(1.4, 1.4, 1.4) }), 0, 1.35, 0.15, false, false);
    screen.rotation.x = -0.35; g.add(screen);
    const bezel = mesh(boxGeo(1.3, 0.7, 0.1, 1), M.darkMetal, 0, 1.35, 0.08);
    bezel.rotation.x = -0.35; g.add(bezel);
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), M.darkMetal, 0.55, 1.9, -0.3));
    const beacon = mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat(0xff2020, 1), 0.55, 2.75, -0.3, false, false); g.add(beacon);
    scene.add(g);
    const draw = (lines, color = '#ff5040') => {
      const x = scr.getContext('2d');
      x.fillStyle = '#05080a'; x.fillRect(0, 0, 512, 256);
      x.strokeStyle = color; x.lineWidth = 4; x.strokeRect(8, 8, 496, 240);
      x.fillStyle = color; x.textAlign = 'center'; x.font = 'bold 46px "Bebas Neue", Impact, sans-serif';
      lines.forEach((ln, i) => x.fillText(ln, 256, 70 + i * 62));
      screenTex.needsUpdate = true;
    };
    draw(['EXTRACTION UPLINK', `${CONFIG.extractionCost.toLocaleString()} PTS`, 'STANDBY']);
    W.terminal = { group: g, draw, beacon };
  }

  mergeStatic(scene);

  // ---------------------------------------------------------------- per-frame world animation
  W.lightScale = 1; // blackout dims every practical light
  W.powered = true;
  const roam = Array.from({ length: 6 }, () => ({ light: addPoint(0xffffff, 0, 14, 0, -20, 0), f: null, k: 0 }));
  let roamT = 0;
  const updateRoam = (dt, t, ls) => {
    roamT -= dt;
    if (roamT <= 0) {
      roamT = 0.3;
      for (const f of fixtures) f.d = Math.hypot(f.x - W.eye.x, (f.y - W.eye.y) * 2.5, f.z - W.eye.z);
      const near = [...fixtures].sort((a, b) => a.d - b.d).slice(0, roam.length);
      const free = roam.filter((r) => !near.includes(r.f));
      for (const f of near) if (!roam.some((r) => r.f === f)) { const r = free.pop(); r.f = f; r.k = 0; }
    }
    for (const r of roam) {
      const f = r.f; if (!f) continue;
      r.k = Math.min(1, r.k + dt * 2.5);
      let p = f.power * ls * (f.needsPower && !W.powered ? 0.3 : 1);
      if (f.mode === 'fluoro' && (Math.sin(t * 0.5 + f.x) > 0.85 ? Math.random() < 0.45 : Math.random() < 0.015)) p *= 0.15;
      if (f.mode === 'strobe') p *= Math.sin(t * 2.2) > 0 ? 1 : 0.3;
      r.light.position.set(f.x, f.y, f.z); r.light.color.set(f.color); r.light.distance = f.dist; r.light.intensity = p * r.k;
    }
    const on = W.powered ? ls : 0.3 * ls;
    for (const f of fixtures) if (f.mat) f.mat.color.setRGB(1.8 * on, 2.0 * on, 2.2 * on);
    // the shadow-casting moon follows the player across the big map
    const mx = Math.round(W.eye.x / 2) * 2, mz = Math.round(W.eye.z / 2) * 2;
    moonL.target.position.set(mx, 0, mz); moonL.position.set(mx - 38, 60, mz - 14);
  };
  W.streetSpot.base = W.streetSpot.light.intensity; W.yardSpot.base = W.yardSpot.light.intensity;
  W.update = (dt, t) => {
    const ls = W.lightScale;
    for (const f of W.flickers) {
      const k = ls;
      if (f.mode === 'fire') f.light.intensity = f.base * (0.75 + Math.sin(t * 13) * 0.08 + Math.sin(t * 27.3) * 0.07 + Math.random() * 0.12) * Math.max(0.6, ls);
      else if (f.mode === 'neon') {
        const off = (Math.sin(t * 0.9) > 0.93 && Math.random() < 0.5) || Math.random() < 0.01 || ls < 0.5;
        f.light.intensity = (off ? 0.5 : f.base) * k; f.mat.color.setScalar(off ? 0.25 : 2.2);
      } else if (f.mode === 'fluoro') {
        const off = Math.sin(t * 0.5) > 0.85 ? Math.random() < 0.45 : Math.random() < 0.015;
        const pw = W.powered ? 1 : 0.15;
        f.light.intensity = (off ? 2 : f.base) * k * pw; f.mat.color.setRGB(off ? 0.2 : 1.8 * pw, off ? 0.2 : 2.0 * pw, off ? 0.25 : 2.2 * pw);
      } else if (f.mode === 'steady') {
        const pw = W.powered ? 1 : 0.12;
        f.light.intensity = f.base * k * pw; f.mat.color.setRGB(1.8 * pw, 2.0 * pw, 2.2 * pw);
      }
    }
    W.streetSpot.light.intensity = W.streetSpot.base * ls; W.yardSpot.light.intensity = W.yardSpot.base * ls;
    W.streetSpot.cone.visible = W.yardSpot.cone.visible = ls > 0.5;
    updateRoam(dt, t, ls);
    M.bunkerFloor.emissiveIntensity = W.powered ? (1.0 + Math.sin(t * 1.6) * 0.35) * ls : 0.12;
    T.camo.offset.x = (t * 0.06) % 1; T.camo.offset.y = (t * 0.03) % 1;
    W.antBlink.visible = Math.sin(t * 3) > 0.3;
    if (W.powered) for (const r of W.pap.rollers) r.rotation.x += dt * 2;
    for (const s of W.skulls) if (!s.hit) { s.group.rotation.y += dt * 0.8; s.group.position.y = s.y + Math.sin(t * 1.7 + s.x) * 0.05; }
  };

  return W;
}
