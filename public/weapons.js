// ============================================================================
// weapons.js — weapon stats, Aether Forge (pack-a-punch) upgrades, Mystery Box
// pool, and procedural 3D weapon models built from primitives.
// ============================================================================
import * as THREE from 'three';

export const WEAPONS = {
  m1911: { name: 'M1911', cls: 'pistol', sound: 'pistol', dmg: 40, head: 3, rpm: 420, auto: false, mag: 8, reserve: 80, reload: 1.5, spread: 0.018, adsSpread: 0.003, recoil: 0.024, adsFov: 58, pellets: 1, range: 70, move: 1.0, tier: 'standard', model: 'pistol' },
  m14: { name: 'M14', cls: 'rifle', sound: 'rifle', dmg: 105, head: 3, rpm: 360, auto: false, mag: 8, reserve: 96, reload: 2.2, spread: 0.022, adsSpread: 0.0015, recoil: 0.04, adsFov: 46, pellets: 1, range: 120, move: 0.95, tier: 'standard', model: 'dmr' },
  dbl: { name: 'Double-Barrel', cls: 'shotgun', sound: 'shotgun', dmg: 48, head: 1.5, rpm: 320, auto: false, mag: 2, reserve: 38, reload: 2.4, spread: 0.085, adsSpread: 0.06, recoil: 0.09, adsFov: 62, pellets: 8, range: 26, move: 0.97, tier: 'standard', model: 'dbl' },
  pump: { name: 'Pump Shotgun', cls: 'shotgun', sound: 'shotgun', dmg: 45, head: 1.5, rpm: 80, auto: false, mag: 6, reserve: 54, reload: 3.0, spread: 0.075, adsSpread: 0.05, recoil: 0.08, adsFov: 62, pellets: 8, range: 28, move: 0.95, tier: 'standard', model: 'pump' },
  smg: { name: 'MP5K', cls: 'smg', sound: 'smg', dmg: 42, head: 2.5, rpm: 820, auto: true, mag: 30, reserve: 150, reload: 2.0, spread: 0.035, adsSpread: 0.012, recoil: 0.011, adsFov: 60, pellets: 1, range: 50, move: 1.05, tier: 'standard', model: 'smg' },
  ar: { name: 'AR-15 Carbine', cls: 'rifle', sound: 'rifle', dmg: 62, head: 3, rpm: 650, auto: true, mag: 30, reserve: 210, reload: 2.3, spread: 0.03, adsSpread: 0.005, recoil: 0.016, adsFov: 52, pellets: 1, range: 100, move: 0.97, tier: 'standard', model: 'ar' },
  lmg: { name: 'RPK Light MG', cls: 'lmg', sound: 'lmg', dmg: 78, head: 2.5, rpm: 700, auto: true, mag: 80, reserve: 320, reload: 4.2, spread: 0.05, adsSpread: 0.011, recoil: 0.018, adsFov: 52, pellets: 1, range: 100, move: 0.85, pen: 1, tier: 'rare', model: 'lmg' },
  sniper: { name: '.50 Cal Marksman', cls: 'sniper', sound: 'sniper', dmg: 650, head: 4, rpm: 55, auto: false, mag: 5, reserve: 40, reload: 3.2, spread: 0.11, adsSpread: 0.0, recoil: 0.12, adsFov: 20, pellets: 1, range: 200, move: 0.88, pen: 4, scope: true, tier: 'rare', model: 'sniper' },
  raypistol: { name: 'Ray Pistol', cls: 'ray', sound: 'ray', dmg: 1000, head: 1, rpm: 330, auto: false, mag: 20, reserve: 160, reload: 2.0, spread: 0.01, adsSpread: 0.003, recoil: 0.03, adsFov: 58, pellets: 1, range: 120, move: 1.0, projectile: true, splash: 2.2, tier: 'wonder', model: 'ray' },
  tesla: { name: 'Tesla Rifle', cls: 'tesla', sound: 'tesla', dmg: 100000, head: 1, rpm: 70, auto: false, mag: 3, reserve: 18, reload: 3.2, spread: 0.0, adsSpread: 0.0, recoil: 0.07, adsFov: 60, pellets: 1, range: 30, move: 0.95, chain: 6, chainRange: 7, tier: 'wonder', model: 'tesla' },
  cryo: { name: 'Cryo Blaster', cls: 'cryo', sound: 'cryo', dmg: 450, head: 1, rpm: 110, auto: false, mag: 6, reserve: 36, reload: 2.6, spread: 0.0, adsSpread: 0.0, recoil: 0.06, adsFov: 60, pellets: 1, range: 80, move: 0.97, projectile: true, splash: 3.5, freeze: 4, tier: 'wonder', model: 'cryo', crafted: true },
  magnum: { name: '.44 Longhorn', cls: 'magnum', sound: 'magnum', dmg: 210, head: 3, rpm: 170, auto: false, mag: 6, reserve: 66, reload: 2.3, spread: 0.02, adsSpread: 0.002, recoil: 0.075, adsFov: 54, pellets: 1, range: 90, move: 1.0, pen: 2, tier: 'standard', model: 'revolver' },
  ak: { name: 'AK-47', cls: 'rifle', sound: 'rifle', dmg: 78, head: 3, rpm: 580, auto: true, mag: 30, reserve: 210, reload: 2.5, spread: 0.036, adsSpread: 0.008, recoil: 0.024, adsFov: 52, pellets: 1, range: 95, move: 0.95, pen: 1, tier: 'standard', model: 'ak' },
  auto12: { name: 'Auto-12', cls: 'shotgun', sound: 'shotgun', dmg: 40, head: 1.5, rpm: 260, auto: true, mag: 12, reserve: 84, reload: 3.1, spread: 0.08, adsSpread: 0.055, recoil: 0.05, adsFov: 62, pellets: 7, range: 26, move: 0.9, tier: 'rare', model: 'auto12' },
  minigun: { name: 'Rotary Minigun', cls: 'lmg', sound: 'lmg', dmg: 58, head: 2, rpm: 1150, auto: true, mag: 200, reserve: 600, reload: 5.5, spread: 0.055, adsSpread: 0.03, recoil: 0.008, adsFov: 62, pellets: 1, range: 90, move: 0.7, pen: 1, spin: 0.5, tier: 'rare', model: 'minigun' },
  launcher: { name: 'Thumper Launcher', cls: 'launcher', sound: 'thump', dmg: 620, head: 1, rpm: 95, auto: false, mag: 6, reserve: 30, reload: 3.6, spread: 0.012, adsSpread: 0.003, recoil: 0.09, adsFov: 60, pellets: 1, range: 80, move: 0.9, projectile: true, proj: 'shell', pspeed: 30, splash: 4.2, tier: 'rare', model: 'launcher' },
  xbow: { name: 'Blast Crossbow', cls: 'launcher', sound: 'bolt', dmg: 900, head: 1, rpm: 60, auto: false, mag: 1, reserve: 32, reload: 1.7, spread: 0.0, adsSpread: 0.0, recoil: 0.03, adsFov: 42, pellets: 1, range: 120, move: 1.0, projectile: true, proj: 'bolt', pspeed: 62, splash: 3, tier: 'rare', model: 'xbow' },
  flamer: { name: 'Flamethrower', cls: 'flame', sound: 'flame', dmg: 26, head: 1, rpm: 720, auto: true, mag: 120, reserve: 360, reload: 3.4, spread: 0.0, adsSpread: 0.0, recoil: 0.002, adsFov: 66, pellets: 1, range: 9, move: 0.88, burn: 60, tier: 'rare', model: 'flamer' },
  vortex: { name: 'Vortex Cannon', cls: 'vortex', sound: 'vortex', dmg: 300, head: 1, rpm: 45, auto: false, mag: 2, reserve: 14, reload: 3.4, spread: 0.0, adsSpread: 0.0, recoil: 0.1, adsFov: 60, pellets: 1, range: 90, move: 0.93, projectile: true, proj: 'vortex', pspeed: 26, splash: 7, tier: 'wonder', model: 'vortex' },
};

export const PAP_NAMES = {
  m1911: 'Twin Fang .45', m14: 'Mnemosyne M14-X', dbl: 'Hades Coachgun', pump: 'Gorgon Pump',
  smg: 'Wraith-115', ar: 'Aether Carbine', lmg: 'Dread Engine', sniper: 'Eclipse .50',
  raypistol: 'Ray Pistol Mk-II', tesla: 'Storm Caller', cryo: 'Absolute Zero',
  magnum: 'Judgement Day', ak: 'Red Winter', auto12: 'Hailstorm XII', minigun: 'Thousand Suns',
  launcher: 'Earthbreaker', xbow: 'Widowmaker', flamer: 'Dragon Lung', vortex: 'Event Horizon',
};

/** Return the Aether-Forged (pack-a-punched) stats for a weapon id. */
export function weaponStats(id, pap) {
  const w = WEAPONS[id];
  if (!pap) return { ...w, id, pap: false };
  const p = {
    ...w, id, pap: true, name: PAP_NAMES[id] || `${w.name} ✦`,
    dmg: w.dmg * (w.cls === 'pistol' ? 3.2 : 2.3),
    mag: Math.ceil(w.mag * (w.cls === 'shotgun' && w.mag === 2 ? 2 : 1.5)),
    reserve: Math.ceil(w.reserve * 2),
    rpm: w.rpm * 1.22,
    reload: w.reload * 0.8,
    spread: w.spread * 0.8,
    adsSpread: w.adsSpread * 0.7,
  };
  if (id === 'm1911') { p.splash = 1.6; p.projectile = false; p.explosive = true; p.dmg = 160; p.mag = 12; }
  if (id === 'raypistol') { p.splash = 3.2; p.mag = 40; p.reserve = 200; p.dmg = 2600; }
  if (id === 'tesla') { p.chain = 11; p.chainRange = 10; p.mag = 6; p.reserve = 30; }
  if (id === 'sniper') { p.pen = 8; }
  if (id === 'launcher') { p.splash = 5.5; p.mag = 12; }
  if (id === 'xbow') { p.splash = 4.5; p.mag = 3; }
  if (id === 'flamer') { p.range = 12; p.burn = 220; p.mag = 200; p.reserve = 600; }
  if (id === 'vortex') { p.splash = 9.5; p.mag = 4; p.reserve = 24; }
  if (id === 'cryo') { p.splash = 5; p.freeze = 6; p.mag = 10; p.reserve = 60; p.dmg = 1400; }
  return p;
}

export const BOX_POOL = [
  { id: 'm14', w: 9 }, { id: 'pump', w: 10 }, { id: 'smg', w: 10 }, { id: 'ar', w: 10 }, { id: 'dbl', w: 6 },
  { id: 'lmg', w: 6 }, { id: 'sniper', w: 5 },
  { id: 'magnum', w: 8 }, { id: 'ak', w: 9 }, { id: 'auto12', w: 6 }, { id: 'minigun', w: 4 },
  { id: 'launcher', w: 5 }, { id: 'xbow', w: 5 }, { id: 'flamer', w: 4 },
  { id: 'raypistol', w: 2.6 }, { id: 'tesla', w: 2.0 }, { id: 'vortex', w: 2.0 },
  { id: 'decoy', w: 4, equip: true }, { id: 'turret', w: 3, equip: true },
];
export const EQUIP_IDS = ['decoy', 'turret'];
export const EQUIP_NAMES = { decoy: 'Siren Decoy', turret: 'Sentry Turret' };
export const TIER_COLORS = { standard: '#cfd8dc', rare: '#4fc3ff', wonder: '#ff4fd8', equip: '#7dff8a' };

export function rollBox(exclude) {
  const pool = BOX_POOL.filter((p) => !exclude.includes(p.id));
  if (!pool.length) return 'm14';
  const total = pool.reduce((s, p) => s + p.w, 0);
  let r = Math.random() * total;
  for (const p of pool) { r -= p.w; if (r <= 0) return p.id; }
  return pool[pool.length - 1].id;
}

// --------------------------------------------------------------------------------------
// Models. All guns point down -Z. Units are meters (viewmodel scale).
// --------------------------------------------------------------------------------------
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); return m;
}
function cyl(r, l, mat, x = 0, y = 0, z = 0, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), mat);
  m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m;
}

/**
 * mats: { metal, polymer, wood, brass, glowG, glowB, camo }
 * returns { group, muzzle:Object3D, mag:Object3D }
 */
export function buildWeaponModel(id, mats, pap = false) {
  const w = WEAPONS[id];
  const g = new THREE.Group();
  const M = pap ? mats.camo : mats.metal;
  const P = pap ? mats.camo : mats.polymer;
  const W = pap ? mats.camo : mats.wood;
  let muzzleZ = -0.3, muzzleY = 0.0, mag = null;
  const add = (...ms) => ms.forEach((m) => g.add(m));

  switch (w.model) {
    case 'pistol': {
      add(box(0.034, 0.038, 0.2, M, 0, 0.025, -0.02));
      add(box(0.03, 0.025, 0.16, P, 0, -0.005, -0.01));
      const grip = box(0.03, 0.11, 0.045, P, 0, -0.06, 0.055); grip.rotation.x = 0.22; add(grip);
      mag = box(0.024, 0.02, 0.035, M, 0, -0.115, 0.07); add(mag);
      add(box(0.008, 0.01, 0.01, M, 0, 0.048, -0.11), box(0.02, 0.012, 0.012, M, 0, 0.048, 0.07));
      add(box(0.006, 0.03, 0.03, P, 0, -0.03, 0.0));
      muzzleZ = -0.125; muzzleY = 0.025;
      break;
    }
    case 'dmr': {
      add(box(0.05, 0.06, 0.3, M, 0, 0.0, -0.02));
      add(box(0.056, 0.075, 0.42, W, 0, -0.025, 0.12));
      add(box(0.06, 0.06, 0.3, W, 0, -0.01, -0.2));
      add(cyl(0.012, 0.32, M, 0, 0.015, -0.48));
      mag = box(0.03, 0.09, 0.06, M, 0, -0.07, -0.02); add(mag);
      add(box(0.006, 0.03, 0.006, M, 0, 0.045, -0.6), box(0.02, 0.02, 0.02, M, 0, 0.04, 0.08));
      muzzleZ = -0.65; muzzleY = 0.015;
      break;
    }
    case 'dbl': {
      add(cyl(0.017, 0.55, M, -0.018, 0.01, -0.33), cyl(0.017, 0.55, M, 0.018, 0.01, -0.33));
      add(box(0.06, 0.05, 0.12, M, 0, 0.0, -0.02));
      add(box(0.05, 0.035, 0.28, W, 0, -0.02, -0.22));
      const stock = box(0.05, 0.08, 0.32, W, 0, -0.05, 0.18); stock.rotation.x = 0.12; add(stock);
      mag = box(0.03, 0.02, 0.03, M, 0, 0.035, 0.03); add(mag);
      muzzleZ = -0.62; muzzleY = 0.01;
      break;
    }
    case 'pump': {
      add(cyl(0.016, 0.55, M, 0, 0.02, -0.3), cyl(0.014, 0.45, M, 0, -0.012, -0.26));
      add(box(0.05, 0.07, 0.22, M, 0, 0.005, 0.02));
      mag = box(0.05, 0.04, 0.14, W, 0, -0.015, -0.26); add(mag);
      const st = box(0.045, 0.075, 0.28, P, 0, -0.03, 0.24); st.rotation.x = 0.1; add(st);
      muzzleZ = -0.58; muzzleY = 0.02;
      break;
    }
    case 'smg': {
      add(box(0.05, 0.07, 0.28, M, 0, 0, 0));
      add(cyl(0.012, 0.08, M, 0, 0.01, -0.18));
      add(box(0.055, 0.05, 0.12, P, 0, -0.01, -0.12));
      const grip = box(0.03, 0.09, 0.04, P, 0, -0.07, 0.08); grip.rotation.x = 0.25; add(grip);
      mag = box(0.026, 0.12, 0.035, M, 0, -0.09, -0.04); mag.rotation.x = -0.25; add(mag);
      add(box(0.012, 0.03, 0.18, M, 0, 0.0, 0.2));
      add(box(0.018, 0.02, 0.03, M, 0, 0.045, 0.06), box(0.008, 0.02, 0.01, M, 0, 0.045, -0.12));
      muzzleZ = -0.23; muzzleY = 0.01;
      break;
    }
    case 'ar': {
      add(box(0.05, 0.07, 0.34, M, 0, 0, 0));
      add(box(0.058, 0.058, 0.22, P, 0, 0.005, -0.25));
      add(cyl(0.011, 0.2, M, 0, 0.008, -0.45));
      add(box(0.02, 0.015, 0.3, M, 0, 0.045, -0.08));
      add(box(0.024, 0.03, 0.04, M, 0, 0.065, 0.05));
      const grip = box(0.03, 0.09, 0.04, P, 0, -0.07, 0.09); grip.rotation.x = 0.3; add(grip);
      mag = box(0.028, 0.12, 0.06, M, 0, -0.09, -0.04); mag.rotation.x = -0.18; add(mag);
      add(box(0.045, 0.07, 0.22, P, 0, -0.01, 0.27));
      muzzleZ = -0.56; muzzleY = 0.008;
      break;
    }
    case 'lmg': {
      add(box(0.07, 0.08, 0.4, M, 0, 0, 0));
      add(cyl(0.02, 0.5, M, 0, 0.01, -0.45));
      add(cyl(0.028, 0.25, P, 0, 0.01, -0.3, 8));
      mag = box(0.09, 0.1, 0.1, M, 0.045, -0.06, -0.02); add(mag);
      const grip = box(0.03, 0.09, 0.04, P, 0, -0.08, 0.1); grip.rotation.x = 0.3; add(grip);
      add(box(0.05, 0.08, 0.28, W, 0, -0.02, 0.33));
      const b1 = box(0.008, 0.16, 0.008, M, -0.03, -0.08, -0.55); b1.rotation.z = 0.3; add(b1);
      const b2 = box(0.008, 0.16, 0.008, M, 0.03, -0.08, -0.55); b2.rotation.z = -0.3; add(b2);
      muzzleZ = -0.72; muzzleY = 0.01;
      break;
    }
    case 'sniper': {
      add(box(0.055, 0.07, 0.42, M, 0, 0, 0));
      add(cyl(0.016, 0.62, M, 0, 0.01, -0.5));
      add(box(0.05, 0.035, 0.07, M, 0, 0.01, -0.83));
      add(cyl(0.024, 0.3, P, 0, 0.08, -0.02, 14));
      add(cyl(0.03, 0.05, P, 0, 0.08, -0.17, 14), cyl(0.028, 0.04, P, 0, 0.08, 0.13, 14));
      mag = box(0.04, 0.07, 0.08, M, 0, -0.07, 0.0); add(mag);
      add(box(0.05, 0.09, 0.3, P, 0, -0.02, 0.34));
      muzzleZ = -0.87; muzzleY = 0.01;
      break;
    }
    case 'ray': {
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), pap ? mats.camo : mats.rayRed);
      body.scale.set(0.8, 0.9, 1.4); add(body);
      add(cyl(0.022, 0.16, M, 0, 0.0, -0.12));
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.04 - i * 0.006, 0.006, 6, 18), mats.glowG);
        t.position.z = -0.08 - i * 0.045; add(t);
      }
      const grip = box(0.03, 0.1, 0.04, P, 0, -0.07, 0.05); grip.rotation.x = 0.25; add(grip);
      add(box(0.012, 0.04, 0.05, mats.glowG, 0, 0.055, 0.02));
      mag = box(0.02, 0.02, 0.04, mats.glowG, 0, -0.12, 0.06); add(mag);
      muzzleZ = -0.21; muzzleY = 0;
      break;
    }
    case 'tesla': {
      add(box(0.07, 0.09, 0.36, M, 0, 0, 0.02));
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 14), mats.glass);
      glass.rotation.x = Math.PI / 2; glass.position.set(0, 0.075, -0.02); add(glass);
      const core = cyl(0.016, 0.19, mats.glowB, 0, 0.075, -0.02); add(core);
      for (let i = 0; i < 4; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 6, 16), mats.brass);
        t.position.set(0, 0.0, -0.2 - i * 0.05); add(t);
      }
      add(cyl(0.016, 0.26, M, 0, 0, -0.28));
      add(box(0.008, 0.06, 0.008, mats.brass, -0.03, 0.03, -0.43), box(0.008, 0.06, 0.008, mats.brass, 0.03, 0.03, -0.43));
      const grip = box(0.035, 0.1, 0.045, W, 0, -0.08, 0.12); grip.rotation.x = 0.3; add(grip);
      add(box(0.05, 0.08, 0.2, W, 0, -0.01, 0.3));
      mag = core;
      muzzleZ = -0.45; muzzleY = 0.0;
      break;
    }
    case 'cryo': {
      const shell = pap ? mats.camo : mats.ice;
      add(box(0.075, 0.09, 0.32, shell, 0, 0, 0.02));
      add(cyl(0.03, 0.3, M, 0, 0.01, -0.26));
      for (let i = 0; i < 3; i++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 16), mats.glowC);
        t.position.set(0, 0.01, -0.16 - i * 0.07); add(t);
      }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 12), mats.glowC);
      tank.position.set(0.055, 0.04, 0.02); tank.rotation.x = Math.PI / 2; add(tank);
      add(box(0.05, 0.03, 0.05, M, 0, 0.065, 0.0));
      add(box(0.01, 0.01, 0.08, M, -0.025, 0.02, -0.44), box(0.01, 0.01, 0.08, M, 0.025, 0.02, -0.44));
      const grip = box(0.035, 0.1, 0.045, P, 0, -0.08, 0.1); grip.rotation.x = 0.3; add(grip);
      mag = tank;
      muzzleZ = -0.48; muzzleY = 0.01;
      break;
    }
    case 'revolver': {
      add(cyl(0.013, 0.2, M, 0, 0.03, -0.14), box(0.012, 0.012, 0.2, M, 0, 0.05, -0.14), box(0.03, 0.045, 0.12, M, 0, 0.015, 0.01));
      mag = cyl(0.028, 0.06, M, 0, 0.018, -0.01, 6); add(mag);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(cyl(0.006, 0.064, mats.brass, Math.cos(a) * 0.017, 0.018 + Math.sin(a) * 0.017, -0.009, 6)); }
      const grip = box(0.03, 0.11, 0.045, W, 0, -0.06, 0.075); grip.rotation.x = 0.35; add(grip);
      const ham = box(0.008, 0.03, 0.012, M, 0, 0.05, 0.075); ham.rotation.x = 0.5; add(ham);
      add(box(0.006, 0.014, 0.012, M, 0, 0.062, -0.23));
      muzzleZ = -0.25; muzzleY = 0.03;
      break;
    }
    case 'ak': {
      add(box(0.05, 0.065, 0.3, M, 0, 0, 0), box(0.054, 0.05, 0.2, W, 0, 0.0, -0.25), cyl(0.011, 0.26, M, 0, 0.0, -0.45), cyl(0.012, 0.18, M, 0, 0.028, -0.3));
      add(box(0.012, 0.05, 0.012, M, 0, 0.035, -0.54), box(0.02, 0.018, 0.03, M, 0, 0.045, -0.1));
      const grip = box(0.03, 0.09, 0.04, W, 0, -0.07, 0.1); grip.rotation.x = 0.35; add(grip);
      mag = new THREE.Group(); mag.position.set(0, -0.075, -0.05);
      for (let i = 0; i < 3; i++) { const s = box(0.028, 0.055, 0.055, M, 0, -0.045 * i, -0.012 * i * i); s.rotation.x = -0.12 - i * 0.2; mag.add(s); } add(mag);
      const st = box(0.042, 0.075, 0.26, W, 0, -0.03, 0.27); st.rotation.x = 0.1; add(st);
      muzzleZ = -0.59; muzzleY = 0;
      break;
    }
    case 'auto12': {
      add(box(0.06, 0.08, 0.36, M, 0, 0, 0.02), cyl(0.02, 0.36, M, 0, 0.015, -0.32), box(0.06, 0.05, 0.18, P, 0, -0.005, -0.24), box(0.02, 0.03, 0.2, M, 0, 0.055, -0.04));
      mag = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 18), P); mag.rotation.z = Math.PI / 2; mag.position.set(0, -0.1, -0.06); add(mag);
      const grip = box(0.032, 0.09, 0.042, P, 0, -0.08, 0.13); grip.rotation.x = 0.3; add(grip); add(box(0.045, 0.08, 0.2, P, 0, -0.01, 0.3));
      muzzleZ = -0.51; muzzleY = 0.015;
      break;
    }
    case 'minigun': {
      const barrels = new THREE.Group(); barrels.position.set(0, -0.01, -0.3);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; barrels.add(cyl(0.011, 0.5, M, Math.cos(a) * 0.033, Math.sin(a) * 0.033, 0, 8)); }
      barrels.add(cyl(0.05, 0.02, P, 0, 0, -0.2, 16), cyl(0.05, 0.02, P, 0, 0, 0.05, 16)); add(barrels); g.userData.spinner = barrels;
      add(cyl(0.065, 0.2, M, 0, -0.01, 0.06, 16), box(0.09, 0.09, 0.14, P, 0, -0.01, 0.2), box(0.02, 0.05, 0.16, M, 0, 0.075, 0.08));
      mag = box(0.11, 0.12, 0.14, mats.brass, 0.09, -0.08, 0.1); add(mag);
      const grip = box(0.032, 0.1, 0.045, P, 0, -0.1, 0.2); grip.rotation.x = 0.25; add(grip);
      muzzleZ = -0.57; muzzleY = -0.01;
      break;
    }
    case 'launcher': {
      add(cyl(0.032, 0.34, M, 0, 0.015, -0.28, 16), box(0.055, 0.07, 0.2, M, 0, 0, 0.06), cyl(0.036, 0.03, P, 0, 0.015, -0.44, 16));
      mag = cyl(0.062, 0.11, P, 0, 0.0, -0.06, 14); add(mag);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; add(cyl(0.017, 0.114, mats.brass, Math.cos(a) * 0.038, Math.sin(a) * 0.038, -0.06, 10)); }
      const grip = box(0.032, 0.1, 0.045, P, 0, -0.08, 0.12); grip.rotation.x = 0.3; add(grip); add(box(0.045, 0.075, 0.24, W, 0, -0.02, 0.28), box(0.01, 0.05, 0.01, M, 0, 0.065, -0.4));
      muzzleZ = -0.46; muzzleY = 0.015;
      break;
    }
    case 'xbow': {
      add(box(0.04, 0.045, 0.5, W, 0, -0.01, -0.05), box(0.012, 0.012, 0.42, M, 0, 0.02, -0.1));
      for (const s of [-1, 1]) {
        const limb = box(0.2, 0.012, 0.03, M, s * 0.11, 0.012, -0.27); limb.rotation.y = s * 0.35; add(limb);
        const str = box(0.215, 0.004, 0.004, mats.brass, s * 0.1, 0.02, -0.14); str.rotation.y = -s * 0.42; add(str);
      }
      mag = new THREE.Group(); mag.add(cyl(0.006, 0.34, mats.brass, 0, 0.034, -0.18, 8)); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), mats.glowG); tip.position.set(0, 0.034, -0.36); mag.add(tip); add(mag);
      const grip = box(0.03, 0.09, 0.04, W, 0, -0.07, 0.1); grip.rotation.x = 0.3; add(grip); add(box(0.04, 0.08, 0.2, W, 0, -0.03, 0.26), cyl(0.018, 0.16, P, 0, 0.075, 0.03, 12));
      muzzleZ = -0.38; muzzleY = 0.034;
      break;
    }
    case 'flamer': {
      add(box(0.05, 0.06, 0.3, M, 0, 0, 0.04), cyl(0.014, 0.4, M, 0, 0.01, -0.3), cyl(0.026, 0.07, mats.brass, 0, 0.01, -0.5, 14), cyl(0.006, 0.36, mats.brass, 0, -0.022, -0.3, 8));
      const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), mats.glowB); pilot.position.set(0, -0.022, -0.5); add(pilot);
      mag = new THREE.Group(); for (const s of [-1, 1]) mag.add(cyl(0.034, 0.22, pap ? mats.camo : mats.rayRed, s * 0.036, -0.075, 0.02, 14)); add(mag);
      const grip = box(0.03, 0.1, 0.04, P, 0, -0.09, 0.17); grip.rotation.x = 0.25; add(grip); add(box(0.03, 0.09, 0.035, P, 0, -0.06, -0.2));
      muzzleZ = -0.55; muzzleY = 0.01;
      break;
    }
    case 'vortex': {
      add(box(0.08, 0.09, 0.3, M, 0, 0, 0.06), box(0.05, 0.08, 0.2, P, 0, -0.01, 0.3));
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 18, 14), mats.glowV || mats.glowB); orb.position.set(0, 0.01, -0.2); add(orb);
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.07 - i * 0.004, 0.007, 8, 24), pap ? mats.camo : mats.brass); t.position.set(0, 0.01, -0.13 - i * 0.07); t.rotation.set(i * 0.25 - 0.25, i * 0.3 - 0.3, 0); add(t); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; const r = box(0.014, 0.014, 0.3, M, Math.cos(a) * 0.07, 0.01 + Math.sin(a) * 0.07, -0.23); add(r); }
      const grip = box(0.035, 0.1, 0.045, P, 0, -0.09, 0.13); grip.rotation.x = 0.3; add(grip);
      mag = orb;
      muzzleZ = -0.4; muzzleY = 0.01;
      break;
    }
    default: add(box(0.05, 0.05, 0.3, M));
  }
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, muzzleY, muzzleZ);
  g.add(muzzle);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return { group: g, muzzle, mag };
}

/** Knife viewmodel */
export function buildKnifeModel(mats, bowie = false) {
  const g = new THREE.Group();
  const L = bowie ? 0.32 : 0.2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.008, bowie ? 0.045 : 0.03, L), mats.blade);
  blade.position.z = -0.02 - L / 2;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(bowie ? 0.024 : 0.016, 0.05, 4), mats.blade);
  tip.rotation.x = -Math.PI / 2; tip.position.z = -0.045 - L; tip.scale.x = 0.4;
  if (bowie) { const spine = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.008, L * 0.8), mats.brass); spine.position.set(0, 0.024, -0.02 - L * 0.45); g.add(spine); }
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.012), mats.metal);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 0.11), mats.polymer);
  handle.position.z = 0.06;
  g.add(blade, tip, guard, handle);
  return g;
}

/** Simple chalk-silhouette drawing for wall-buys (2D canvas). */
export function drawChalkGun(ctx, id, cx, cy, scale) {
  const w = WEAPONS[id];
  if (!w) {
    // melee wall-buy (Bowie knife)
    ctx.save(); ctx.translate(cx, cy); ctx.scale(scale, scale);
    ctx.lineWidth = 3 / scale; ctx.strokeStyle = 'rgba(240,240,230,0.92)';
    ctx.beginPath(); ctx.moveTo(-140, 0); ctx.lineTo(60, -18); ctx.lineTo(80, -8); ctx.lineTo(60, 10); ctx.lineTo(-140, 12); ctx.closePath(); ctx.stroke();
    ctx.strokeRect(-150, -24, 10, 48); ctx.strokeRect(-230, -8, 80, 18);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.lineWidth = 3 / scale; ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(240,240,230,0.92)';
  const L = { pistol: 0.25, dmr: 1.15, dbl: 1.05, pump: 1.0, smg: 0.6, ar: 1.0, lmg: 1.2, sniper: 1.4, ray: 0.3, tesla: 0.95, revolver: 0.35, ak: 1.05, auto12: 1.0, minigun: 1.15, launcher: 0.95, xbow: 0.95, flamer: 1.05, vortex: 0.95 }[w.model] || 1;
  const len = 300 * L;
  ctx.beginPath();
  ctx.moveTo(-len / 2, -10); ctx.lineTo(len * 0.15, -14); ctx.lineTo(len * 0.18, -22); ctx.lineTo(len * 0.3, -22); ctx.lineTo(len * 0.32, -12);
  ctx.lineTo(len / 2, -8); ctx.lineTo(len / 2 + 10, 25); ctx.lineTo(len * 0.38, 28); ctx.lineTo(len * 0.3, 8); ctx.lineTo(len * 0.12, 8);
  ctx.lineTo(len * 0.08, 40); ctx.lineTo(len * 0.0, 38); ctx.lineTo(len * 0.02, 8); ctx.lineTo(-len * 0.1, 8);
  ctx.lineTo(-len * 0.12, 30); ctx.lineTo(-len * 0.18, 30); ctx.lineTo(-len * 0.18, 8); ctx.lineTo(-len / 2, 6); ctx.closePath();
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-len / 2, -2); ctx.lineTo(-len / 2 - 40 * Math.min(L, 1), -2); ctx.stroke();
  ctx.restore();
}
