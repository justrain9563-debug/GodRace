// ============================================================================
// models.js — procedural zombie rigs (8 archetypes + Overlord boss), survivor
// avatar (co-op), helicopter, teddy bear, turret, decoy, quest parts, skulls,
// power-up drops.
// ============================================================================
import * as THREE from 'three';
import { drawTexture } from './textures.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

function part(mat, sx, sy, sz, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(UNIT_BOX, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = false;
  return m;
}
function glow(r, g, b) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false }); }

export function makeZombieFactory(T) {
  const std = (t, extra = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, ...extra });
  const M = {
    skin: std(T.skin),
    skinPale: std(T.skinPale),
    skinBloat: std(T.skin, { color: 0xa8d080 }),
    clothDark: std(T.clothDark),
    clothBlue: std(T.clothBlue),
    hazmat: std(T.hazmat),
    armor: new THREE.MeshStandardMaterial({ map: T.metal.map, normalMap: T.metal.normalMap, color: 0x8a7a66, metalness: 0.8, roughness: 0.45 }),
    darkArmor: new THREE.MeshStandardMaterial({ map: T.metal.map, normalMap: T.metal.normalMap, color: 0x3a2a3a, metalness: 0.85, roughness: 0.4 }),
    mask: new THREE.MeshStandardMaterial({ color: 0x1a1d1a, roughness: 0.6, metalness: 0.3 }),
    blood: new THREE.MeshStandardMaterial({ color: 0x3a0505, roughness: 0.4 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.6 }),
    eyeAmber: glow(4, 2.2, 0.3),
    eyeRed: glow(5, 0.4, 0.2),
    eyeOrange: glow(5, 1.4, 0.1),
    eyeGreen: glow(1.2, 4.5, 0.6),
    eyePurple: glow(3.5, 0.8, 5),
    eyePink: glow(5, 0.6, 4),
    tank: glow(0.5, 2.2, 0.3),
    pustule: glow(1.0, 3.0, 0.3),
    core: glow(6, 2.0, 0.4),
    eyeSurge: glow(4, 0.3, 5),
    ice: new THREE.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.1, emissive: 0x1a4a6a, depthWrite: false }),
  };

  const SPEC = {
    walker: { s: 1.0, skin: 'skin', shirt: 'clothDark', pants: 'clothBlue', eye: 'eyeAmber', width: 1.0 },
    sprinter: { s: 0.96, skin: 'skinPale', shirt: 'clothBlue', pants: 'clothDark', eye: 'eyeRed', width: 0.82 },
    brute: { s: 1.45, skin: 'skin', shirt: 'clothDark', pants: 'clothDark', eye: 'eyeOrange', width: 1.15 },
    spitter: { s: 1.02, skin: 'hazmat', shirt: 'hazmat', pants: 'hazmat', eye: 'eyeGreen', width: 1.05 },
    crawler: { s: 0.95, skin: 'skinPale', shirt: 'clothDark', pants: 'clothBlue', eye: 'eyeAmber', width: 0.9 },
    exploder: { s: 1.05, skin: 'skinBloat', shirt: 'skinBloat', pants: 'clothDark', eye: 'eyeGreen', width: 1.45 },
    screamer: { s: 1.1, skin: 'skinPale', shirt: 'clothDark', pants: 'clothDark', eye: 'eyePurple', width: 0.78 },
    climber: { s: 0.95, skin: 'skin', shirt: 'clothBlue', pants: 'clothDark', eye: 'eyePink', width: 0.78, arm: 1.3 },
    overlord: { s: 2.1, skin: 'skin', shirt: 'clothDark', pants: 'clothDark', eye: 'eyeOrange', width: 1.25 },
  };

  function build(type) {
    const sp = SPEC[type] || SPEC.walker;
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.scale.setScalar(sp.s * (type === 'overlord' ? 1 : 0.94 + Math.random() * 0.1));
    root.add(body);
    const W = sp.width;
    const hips = new THREE.Group(); hips.position.y = 0.95; body.add(hips);
    const spine = new THREE.Group(); hips.add(spine);
    spine.add(part(M[sp.shirt], 0.46 * W, 0.62, 0.26 * (type === 'exploder' ? 1.6 : 1), 0, 0.32, 0));
    spine.add(part(M.blood, 0.2 * W, 0.18, 0.02, 0.06, 0.3, 0.135 * (type === 'exploder' ? 1.6 : 1), false));
    const neck = new THREE.Group(); neck.position.y = 0.66; spine.add(neck);
    const head = new THREE.Group(); head.position.y = 0.12; neck.add(head);
    const headMat = type === 'spitter' ? M.mask : M[sp.skin];
    head.add(part(headMat, 0.24, 0.27, 0.26, 0, 0.02, 0));
    const eyeL = part(M[sp.eye], 0.05, 0.03, 0.02, -0.055, 0.05, 0.13, false);
    const eyeR = part(M[sp.eye], 0.05, 0.03, 0.02, 0.055, 0.05, 0.13, false);
    if (type === 'spitter') { eyeL.scale.set(0.17, 0.06, 0.02); eyeL.position.x = 0; eyeR.visible = false; head.add(part(M.mask, 0.1, 0.1, 0.08, 0, -0.08, 0.15)); }
    head.add(eyeL, eyeR);
    head.add(part(type === 'screamer' ? M.eyePurple : M.blood, 0.14, type === 'screamer' ? 0.09 : 0.05, 0.02, 0, -0.08, 0.131, false));
    const armLen = sp.arm || 1;
    const mkArm = (side) => {
      const p = new THREE.Group(); p.position.set(side * 0.3 * W, 0.58, 0); spine.add(p);
      p.add(part(M[type === 'spitter' ? 'hazmat' : sp.skin], 0.12, 0.64 * armLen, 0.12, 0, -0.3 * armLen, 0));
      p.add(part(M[sp.shirt], 0.145, 0.22, 0.145, 0, -0.08, 0));
      if (type === 'climber') p.add(part(M.bone, 0.03, 0.12, 0.03, 0, -0.66 * armLen, 0.04, false));
      return p;
    };
    const armL = mkArm(-1), armR = mkArm(1);
    const mkLeg = (side) => {
      const p = new THREE.Group(); p.position.set(side * 0.12 * W, 0, 0); hips.add(p);
      p.add(part(M[sp.pants], 0.17, 0.92, 0.17, 0, -0.46, 0));
      p.add(part(M.clothDark, 0.18, 0.08, 0.26, 0, -0.91, 0.04));
      return p;
    };
    const legL = mkLeg(-1), legR = mkLeg(1);
    let core = null;

    if (type === 'brute' || type === 'overlord') {
      const am = type === 'overlord' ? M.darkArmor : M.armor;
      spine.add(part(am, 0.52 * W, 0.42, 0.08, 0, 0.38, 0.16));
      if (type === 'brute') spine.add(part(am, 0.5, 0.42, 0.06, 0, 0.38, -0.16));
      armL.add(part(am, 0.22, 0.14, 0.24, 0, 0.02, 0));
      armR.add(part(am, 0.22, 0.14, 0.24, 0, 0.02, 0));
      head.add(part(am, 0.29, 0.14, 0.3, 0, 0.13, 0));
      head.add(part(am, 0.3, 0.06, 0.04, 0, 0.09, 0.15));
    }
    if (type === 'overlord') {
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 6), M.bone);
        horn.position.set(s * 0.12, 0.25, 0.02); horn.rotation.z = -s * 0.4; head.add(horn);
      }
      core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), M.core);
      core.position.set(0, 0.42, -0.17); spine.add(core);
      spine.add(part(M.darkArmor, 0.18, 0.5, 0.04, -0.18, 0.38, -0.15));
      spine.add(part(M.darkArmor, 0.18, 0.5, 0.04, 0.18, 0.38, -0.15));
    }
    if (type === 'spitter') {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.45, 10), M.tank);
      tank.position.set(0, 0.36, -0.2); spine.add(tank);
      spine.add(part(M.mask, 0.3, 0.06, 0.06, 0, 0.6, -0.18));
    }
    if (type === 'exploder') {
      for (let i = 0; i < 7; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.05, 8, 6), M.pustule);
        p.position.set((Math.random() - 0.5) * 0.55, 0.1 + Math.random() * 0.5, (Math.random() < 0.5 ? -1 : 1) * 0.21);
        spine.add(p);
      }
    }
    root.traverse((o) => { if (o.isMesh) o.userData.zombie = true; });
    // ice shell for freezing
    const ice = new THREE.Mesh(UNIT_BOX, M.ice);
    ice.scale.set(0.8, 1.9, 0.7); ice.position.y = 0.95; ice.visible = false; body.add(ice);
    return { root, body, hips, spine, head, armL, armR, legL, legR, eyes: [eyeL, eyeR], eyeMat: M[sp.eye], scale: body.scale.x, type, core, ice };
  }

  function setSurge(z, on) {
    const mat = on ? M.eyeSurge : M[(SPEC[z.type] || SPEC.walker).eye];
    z.eyes.forEach((e) => { e.material = mat; });
  }

  return { build, setSurge, mats: M };
}

// --------------------------------------------------------------------------------------
/** Co-op survivor avatar (third-person body seen by the other player). */
export function buildSurvivor(color = 0x4a6a3a) {
  const fat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e2018, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc49a7a, roughness: 0.8 });
  const gunM = new THREE.MeshStandardMaterial({ color: 0x222428, metalness: 0.8, roughness: 0.4 });
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const spine = new THREE.Group(); hips.add(spine);
  spine.add(part(fat, 0.46, 0.62, 0.28, 0, 0.32, 0));
  spine.add(part(dark, 0.48, 0.4, 0.32, 0, 0.36, 0));
  spine.add(part(dark, 0.34, 0.42, 0.18, 0, 0.36, -0.22));
  const head = new THREE.Group(); head.position.y = 0.78; spine.add(head);
  head.add(part(skin, 0.22, 0.25, 0.24, 0, 0.0, 0));
  head.add(part(dark, 0.27, 0.12, 0.29, 0, 0.12, 0));
  head.add(part(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.5, 0.6), toneMapped: false }), 0.18, 0.03, 0.02, 0, 0.03, 0.125, false));
  const mkArm = (side) => { const p = new THREE.Group(); p.position.set(side * 0.3, 0.58, 0); spine.add(p); p.add(part(fat, 0.12, 0.6, 0.12, 0, -0.28, 0)); return p; };
  const armL = mkArm(-1), armR = mkArm(1);
  armL.rotation.x = -1.2; armR.rotation.x = -1.3;
  const gun = part(gunM, 0.07, 0.1, 0.7, 0.05, 0.38, 0.45); spine.add(gun);
  const mkLeg = (side) => { const p = new THREE.Group(); p.position.set(side * 0.12, 0, 0); hips.add(p); p.add(part(fat, 0.17, 0.92, 0.17, 0, -0.46, 0)); p.add(part(dark, 0.18, 0.1, 0.28, 0, -0.9, 0.04)); return p; };
  const legL = mkLeg(-1), legR = mkLeg(1);
  return { root, hips, spine, head, armL, armR, legL, legR, gun, phase: 0 };
}

export function buildHelicopter(T) {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ map: T.metal.map, normalMap: T.metal.normalMap, color: 0x5a6650, metalness: 0.55, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1e1c, metalness: 0.6, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2a33, metalness: 0.9, roughness: 0.1, transparent: true, opacity: 0.75 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 5.0), hull); body.position.y = 1.6; g.add(body);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), glass); nose.scale.set(1, 0.85, 1.2); nose.position.set(0, 1.7, -2.6); g.add(nose);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.55, 6, 10), hull); boom.rotation.x = Math.PI / 2; boom.position.set(0, 2.0, 5.2); g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.6, 1.0), hull); fin.position.set(0, 2.7, 8.0); g.add(fin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 0.6, 8), dark); mast.position.set(0, 2.9, 0); g.add(mast);
  const rotor = new THREE.Group(); rotor.position.set(0, 3.25, 0); g.add(rotor);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 6.5), dark);
    b.position.z = 3.25; const arm = new THREE.Group(); arm.rotation.y = (i * Math.PI) / 2; arm.add(b); rotor.add(arm);
  }
  const tailRotor = new THREE.Group(); tailRotor.position.set(0.2, 2.8, 8.2); g.add(tailRotor);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.6, 0.15), dark); b.rotation.x = (i * Math.PI) / 2; tailRotor.add(b); }
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.6, 8), dark); skid.rotation.x = Math.PI / 2; skid.position.set(s * 1.1, 0.07, 0); g.add(skid);
    for (const z of [-1.2, 1.2]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), dark); st.position.set(s * 1.05, 0.35, z); g.add(st); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.4, 1.8), dark); door.position.set(s * 1.21, 1.5, 0.4); g.add(door);
  }
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(6, 0.2, 0.2)); red.position.set(-1.25, 1.2, -1); g.add(red);
  const grn = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(0.2, 6, 0.3)); grn.position.set(1.25, 1.2, -1); g.add(grn);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), glow(8, 8, 8)); strobe.position.set(0, 3.0, 7.8); g.add(strobe);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, rotor, tailRotor, strobe };
}

export function buildTeddy() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), fur); b.scale.y = 1.2; g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), fur); h.position.y = 0.36; g.add(h);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), fur); e.position.set(s * 0.12, 0.49, 0); g.add(e);
    const ey = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), eye); ey.position.set(s * 0.06, 0.39, 0.14); g.add(ey);
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), fur); a.scale.y = 1.6; a.position.set(s * 0.24, 0.05, 0.05); g.add(a);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), fur); l.position.set(s * 0.12, -0.25, 0.08); g.add(l);
  }
  return g;
}

/** Sentry turret: tripod + yaw head. */
export function buildTurret() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a4038, metalness: 0.8, roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), metal);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.22, 0.4, Math.sin(a) * 0.22); leg.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
    g.add(leg);
  }
  const head = new THREE.Group(); head.position.y = 0.85; g.add(head);
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.4), metal));
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), metal); barrel.rotation.x = Math.PI / 2; barrel.position.z = 0.42; head.add(barrel);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(0.4, 4, 1)); eye.position.set(0, 0.07, 0.2); head.add(eye);
  const muzzle = new THREE.Object3D(); muzzle.position.z = 0.7; head.add(muzzle);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: g, head, muzzle, eye };
}

/** Siren decoy doll (thrown lure). */
export function buildDecoy() {
  const g = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x8a2a3a, roughness: 0.9 });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.22, 10), cloth); b.position.y = 0.12; g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe8d0b8, roughness: 0.6 })); h.position.y = 0.3; g.add(h);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), glow(6, 0.4, 0.3)); light.position.y = 0.42; g.add(light);
  return { group: g, light };
}

export function buildPart(i) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x8090a0, metalness: 0.9, roughness: 0.3 });
  const gl = glow(0.6, 2.8, 4);
  if (i === 0) { g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gl)); g.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 20), metal)); }
  else if (i === 1) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12), metal); c.rotation.z = Math.PI / 2; g.add(c); for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 14), gl); t.rotation.y = Math.PI / 2; t.position.x = -0.1 + k * 0.07; g.add(t); } }
  else { g.add(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 10), metal)); const r = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gl); r.position.y = 0.18; g.add(r); }
  return g;
}

export function buildSkull() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3.2, 1.2), toneMapped: false });
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), m); c.scale.set(1, 0.95, 1.1); g.add(c);
  const j = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.1), m); j.position.set(0, -0.11, 0.05); g.add(j);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), eyeM); e.position.set(s * 0.05, 0.0, 0.12); g.add(e); }
  return g;
}

const dropTex = {};
export function buildDrop(icon, color) {
  const key = icon + color;
  if (!dropTex[key]) {
    dropTex[key] = drawTexture(128, 128, (x, w) => {
      x.clearRect(0, 0, w, w);
      x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, Math.PI * 2);
      x.fillStyle = 'rgba(10,30,10,0.85)'; x.fill();
      x.lineWidth = 6; x.strokeStyle = color; x.stroke();
      x.font = 'bold 62px "Bebas Neue", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 14; x.fillText(icon, w / 2, w / 2 + 3);
    });
  }
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map: dropTex[key], transparent: true, side: THREE.DoubleSide, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false });
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), mat); g.add(disc);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.55, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3, 0.6), transparent: true, opacity: 0.6, side: THREE.DoubleSide, toneMapped: false, depthWrite: false }));
  g.add(halo);
  return { group: g, disc, halo };
}
