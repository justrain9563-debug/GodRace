// ============================================================================
// mapData.js — shared map geometry + game rules.
// Imported by the Host (3D), the Commander (2D) AND the Node server (validation),
// so every cost / cooldown / placement rule has a single source of truth.
// Coordinates: meters. +x = east, -z = north. y = up.
// ============================================================================

export const CONFIG = {
  extractionCost: 25000,
  extractionTime: 45,
  boardRadius: 4.2,
  trapMinDist: 6,
  trapArmTime: 1.5,
  wallHeight: 4.6,
  playerStart: { x: 0, z: 22, yaw: 0 }, // yaw 0 = looking north (-z)
  guestStart: { x: 2.5, z: 23.5, yaw: 0 },
  netHz: 20,
  bleedOut: 30,
  reviveTime: 3,
};

export const MODES = {
  versus: { name: '1v1 Versus', desc: 'A Commander on a phone or second screen controls the horde.', ai: 'versus', extraction: true },
  solo: { name: 'Solo Classic', desc: 'AI director, escalating rounds, extract at 25,000 points.', ai: 'solo', extraction: true },
  endless: { name: 'Endless', desc: 'No extraction. How many rounds can you last? Records saved.', ai: 'solo', extraction: false },
  gauntlet: { name: 'Gauntlet', desc: 'Every round has a twisted rule. Extraction allowed.', ai: 'solo', extraction: true },
};

// --- Zones -------------------------------------------------------------------
// rects: [x1, z1, x2, z2]
export const ZONES = {
  courtyard: { name: 'Starting Courtyard', rects: [[-12, 10, 12, 28]], floor: 0, start: true },
  street: { name: 'Main Street', rects: [[-10, -18, 10, 10]], floor: 0 },
  bunker: { name: 'Power & Armory Bunker', rects: [[10, -10, 30, 10]], floor: 0 },
  rooftop: { name: 'Rooftop Helipad', rects: [[-2.5, -30, 2.5, -18], [-14, -46, 14, -30]], floor: 4, ramp: true },
  subway: { name: 'Subway Platform', rects: [[-2, 28, 2, 36], [-12, 36, 12, 46]], floor: -3, dark: true, ramp: true },
  // --- outer districts: walk there (doors D5 / D6) or ride the train ---
  docks: { name: 'Harbor Docks', rects: [[-44, -18, -10, -14], [-76, -20, -44, 28]], floor: 0 },
  hospital: { name: 'Mercy Hospital', rects: [[12, 22.5, 48, 27], [48, -12, 84, 28]], floor: 0 },
  dockstation: { name: 'Harbor Station', rects: [[-62, 28, -58, 36], [-72, 36, -48, 46]], floor: -3, dark: true, ramp: true },
  medstation: { name: 'Mercy Station', rects: [[60, 28, 64, 36], [50, 36, 74, 46]], floor: -3, dark: true, ramp: true },
  tunnel: { name: 'Train Tunnel', rects: [[-78, 46, 80, 52.3]], floor: -3, dark: true },
};
/** Subway stops, west to east. Same shape: stairs z 28..36, platform x ±12 z 36..46. */
export const STATIONS = [
  { zone: 'dockstation', x: -60, name: 'HARBOR' },
  { zone: 'subway', x: 0, name: 'CENTRAL' },
  { zone: 'medstation', x: 62, name: 'MERCY' },
];
export const TUNNEL = { x1: -78, x2: 80, z1: 46, z2: 52.3, y: -3 };
/** The train: one 16 m car. Track on the platform side, a walkway along the far wall. */
export const TRAIN = {
  half: 8, z1: 46.5, z2: 49.7, y: -3, h: 2.8, wall: 0.16, home: 1,
  doors: [[-5.6, -2.9], [2.9, 5.6]], // local x ranges on the platform side
  speed: 12, warn: 2.5, cooldown: 8, walkZ: 50.7,
};
export const ZONE_IDS = Object.keys(ZONES);

export const BOUNDS = { x1: -90, x2: 98, z1: -50, z2: 55 };

// --- Walls -------------------------------------------------------------------
const T = 0.6; // wall thickness
const H = CONFIG.wallHeight;
function seg(axis, c, a, b, gaps, base, h, tag = 'wall') {
  const out = [];
  let cur = a;
  const gs = [...gaps].sort((p, q) => p[0] - q[0]);
  const piece = (s, e) => {
    const s2 = s === a ? s - T / 2 : s;
    const e2 = e === b ? e + T / 2 : e;
    return axis === 'x'
      ? { x1: s2, x2: e2, z1: c - T / 2, z2: c + T / 2, y1: base, y2: base + h, tag }
      : { x1: c - T / 2, x2: c + T / 2, z1: s2, z2: e2, y1: base, y2: base + h, tag };
  };
  for (const [g0, g1] of gs) { if (g0 > cur) out.push(piece(cur, g0)); cur = g1; }
  if (cur < b) out.push(piece(cur, b));
  return out;
}

export const WALLS = [
  // Courtyard
  ...seg('x', 28, -12, 12, [[-2, 2]], 0, H, 'brick'),
  ...seg('z', -12, 10, 28, [[18, 20]], 0, H, 'brick'),
  ...seg('z', 12, 10, 28, [[18, 20], [23, 26.5]], 0, H, 'brick'),
  ...seg('x', 10, -12, 12, [[-2, 2], [6, 9]], 0, H, 'concrete'),
  // Main Street
  ...seg('z', -10, -18, 10, [[-3, -1], [-13, -11], [-17.4, -14.6]], 0, H, 'brick'),
  ...seg('z', 10, -18, 10, [[-14, -12], [0, 4]], 0, H, 'concrete'),
  ...seg('x', -18, -10, 10, [[-2.5, 2.5]], 0, H, 'concrete'),
  // Bunker
  ...seg('x', -10, 10, 30, [], 0, H, 'metal'),
  ...seg('z', 30, -10, 10, [[-1, 1]], 0, H, 'metal'),
  ...seg('x', 10, 10, 30, [[21, 23]], 0, H, 'metal'),
  // Stairwell / ramp
  ...seg('z', -2.5, -30, -18, [], 0, 9, 'concrete'),
  ...seg('z', 2.5, -30, -18, [], 0, 9, 'concrete'),
  // Rooftop fence line (tall collision, low parapet + chain-link visually)
  ...seg('x', -30, -14, 14, [[-2.5, 2.5]], 4, 3.4, 'fence'),
  ...seg('x', -46, -14, 14, [], 4, 3.4, 'fence'),
  ...seg('z', -14, -46, -30, [[-39, -37]], 4, 3.4, 'fence'),
  ...seg('z', 14, -46, -30, [[-39, -37]], 4, 3.4, 'fence'),
  // Stations: stair corridor + platform (below ground), open to the track on the south side
  ...STATIONS.flatMap(({ x }) => [
    ...seg('z', x - 2.3, 28, 36, [], -3, 4.6, 'concrete'),
    ...seg('z', x + 2.3, 28, 36, [], -3, 4.6, 'concrete'),
    ...seg('x', 36, x - 12, x + 12, [[x - 2, x + 2]], -3, 3.2, 'tile'),
    ...seg('z', x - 12, 36, 46, [[40, 42]], -3, 3.2, 'tile'),
    ...seg('z', x + 12, 36, 46, [[40, 42]], -3, 3.2, 'tile'),
  ]),
  // Train tunnel
  ...seg('x', TUNNEL.z1, TUNNEL.x1, TUNNEL.x2, STATIONS.map((s) => [s.x - 11, s.x + 11]), -3, 3.2, 'concrete'),
  ...seg('x', TUNNEL.z2, TUNNEL.x1, TUNNEL.x2, [], -3, 3.2, 'concrete'),
  ...seg('z', TUNNEL.x1, TUNNEL.z1, TUNNEL.z2, [], -3, 3.2, 'concrete'),
  ...seg('z', TUNNEL.x2, TUNNEL.z1, TUNNEL.z2, [], -3, 3.2, 'concrete'),
  // Dock road (street -> docks)
  ...seg('x', -18, -44, -10, [], 0, H, 'concrete'),
  ...seg('x', -14, -44, -10, [[-29, -27]], 0, H, 'concrete'),
  // Docks yard + warehouse
  ...seg('z', -44, -20, 28, [[-18, -14], [9, 11]], 0, H, 'metal'),
  ...seg('x', -20, -76, -44, [[-53, -51]], 0, H, 'metal'),
  ...seg('z', -76, -20, 28, [[-9, -7], [13, 15]], 0, H, 'metal'),
  ...seg('x', 28, -76, -44, [[-62, -58]], 0, H, 'metal'),
  ...seg('x', 4, -76, -58, [[-70, -66]], 0, H, 'metal'),
  ...seg('z', -58, -20, 4, [[-13, -9], [-2, 1.5]], 0, H, 'metal'),
  // Ambulance alley (courtyard -> hospital)
  ...seg('x', 22.5, 12, 48, [], 0, H, 'brick'),
  ...seg('x', 27, 12, 48, [[29, 31]], 0, H, 'brick'),
  // Hospital forecourt + building
  ...seg('z', 48, -12, 28, [[22.5, 27]], 0, H, 'concrete'),
  ...seg('z', 84, -12, 28, [[-5, -3], [17, 19]], 0, H, 'concrete'),
  ...seg('x', -12, 48, 84, [[57, 59], [74, 76]], 0, H, 'concrete'),
  ...seg('x', 28, 48, 84, [[60, 64]], 0, H, 'concrete'),
  ...seg('x', 10, 48, 84, [[53, 56.5], [64, 68], [77, 80.5]], 0, H, 'concrete'),
  ...seg('z', 66, -12, 10, [[-7.5, -4], [3, 6.5]], 0, H, 'tile'),
];
/** Buildings with a roof and their own floor (drawn by world.js). */
export const ROOFED = [
  { x1: -76, z1: -20, x2: -58, z2: 4, floor: 'concreteDark', roof: 'metal' },
  { x1: 48, z1: -12, x2: 84, z2: 10, floor: 'tile', roof: 'concreteDark' },
];

// Breakable wall between courtyard and street (blow it up with an explosion).
export const CRACKED_WALL = { id: 'CW', x1: 6, x2: 9, z1: 9.7, z2: 10.3, y1: 0, y2: H, opens: 'street', barrel: { x: 7.5, z: 11.3 } };

// --- Spawn lanes / barrier windows ----------------------------------------------
export const LANES = [
  { id: 'L1', zone: 'courtyard', x: -12, z: 19, nx: -1, nz: 0, floor: 0, name: 'Courtyard West' },
  { id: 'L2', zone: 'courtyard', x: 12, z: 19, nx: 1, nz: 0, floor: 0, name: 'Courtyard East' },
  { id: 'L3', zone: 'street', x: -10, z: -2, nx: -1, nz: 0, floor: 0, name: 'Street West' },
  { id: 'L4', zone: 'street', x: -10, z: -12, nx: -1, nz: 0, floor: 0, name: 'Alley West' },
  { id: 'L5', zone: 'street', x: 10, z: -13, nx: 1, nz: 0, floor: 0, name: 'Alley East' },
  { id: 'L6', zone: 'bunker', x: 30, z: 0, nx: 1, nz: 0, floor: 0, name: 'Bunker East' },
  { id: 'L7', zone: 'bunker', x: 22, z: 10, nx: 0, nz: 1, floor: 0, name: 'Bunker South' },
  { id: 'L8', zone: 'rooftop', x: -14, z: -38, nx: -1, nz: 0, floor: 4, name: 'Roof West' },
  { id: 'L9', zone: 'rooftop', x: 14, z: -38, nx: 1, nz: 0, floor: 4, name: 'Roof East' },
  { id: 'L10', zone: 'subway', x: -12, z: 41, nx: -1, nz: 0, floor: -3, name: 'Tunnel West' },
  { id: 'L11', zone: 'subway', x: 12, z: 41, nx: 1, nz: 0, floor: -3, name: 'Tunnel East' },
  { id: 'L12', zone: 'docks', x: -76, z: 14, nx: -1, nz: 0, floor: 0, name: 'Docks Quay' },
  { id: 'L13', zone: 'docks', x: -76, z: -8, nx: -1, nz: 0, floor: 0, name: 'Warehouse West' },
  { id: 'L14', zone: 'docks', x: -52, z: -20, nx: 0, nz: -1, floor: 0, name: 'Docks North' },
  { id: 'L15', zone: 'docks', x: -44, z: 10, nx: 1, nz: 0, floor: 0, name: 'Docks East' },
  { id: 'L16', zone: 'docks', x: -28, z: -14, nx: 0, nz: 1, floor: 0, name: 'Dock Road' },
  { id: 'L17', zone: 'hospital', x: 84, z: 18, nx: 1, nz: 0, floor: 0, name: 'Ambulance Bay' },
  { id: 'L18', zone: 'hospital', x: 84, z: -4, nx: 1, nz: 0, floor: 0, name: 'Hospital East' },
  { id: 'L19', zone: 'hospital', x: 58, z: -12, nx: 0, nz: -1, floor: 0, name: 'Ward A' },
  { id: 'L20', zone: 'hospital', x: 75, z: -12, nx: 0, nz: -1, floor: 0, name: 'Ward B' },
  { id: 'L21', zone: 'hospital', x: 30, z: 27, nx: 0, nz: 1, floor: 0, name: 'Ambulance Alley' },
  { id: 'L22', zone: 'dockstation', x: -72, z: 41, nx: -1, nz: 0, floor: -3, name: 'Harbor Tunnel West' },
  { id: 'L23', zone: 'dockstation', x: -48, z: 41, nx: 1, nz: 0, floor: -3, name: 'Harbor Tunnel East' },
  { id: 'L24', zone: 'medstation', x: 50, z: 41, nx: -1, nz: 0, floor: -3, name: 'Mercy Tunnel West' },
  { id: 'L25', zone: 'medstation', x: 74, z: 41, nx: 1, nz: 0, floor: -3, name: 'Mercy Tunnel East' },
];
for (const l of LANES) {
  l.out = { x: l.x + l.nx * 1.3, z: l.z + l.nz * 1.3 };
  l.in = { x: l.x - l.nx * 1.4, z: l.z - l.nz * 1.4 };
  l.spawn = { x: l.x + l.nx * 8, z: l.z + l.nz * 8 };
  l.box = l.nx !== 0
    ? { x1: l.x - T / 2, x2: l.x + T / 2, z1: l.z - 1, z2: l.z + 1, y1: l.floor, y2: l.floor + H, tag: 'window', lane: l.id }
    : { x1: l.x - 1, x2: l.x + 1, z1: l.z - T / 2, z2: l.z + T / 2, y1: l.floor, y2: l.floor + H, tag: 'window', lane: l.id };
}
export const PLANKS = 6;

// Catwalks / tunnels outside elevated or sunken windows so zombies have somewhere to stand.
export const CATWALKS = [
  { x1: -23, x2: -14.3, z1: -39.3, z2: -36.7, y: 4 },
  { x1: 14.3, x2: 23, z1: -39.3, z2: -36.7, y: 4 },
  ...STATIONS.flatMap(({ x }) => [
    { x1: x - 22, x2: x - 12.3, z1: 39.6, z2: 42.4, y: -3, tunnel: true, side: -1 },
    { x1: x + 12.3, x2: x + 22, z1: 39.6, z2: 42.4, y: -3, tunnel: true, side: 1 },
  ]),
];

// --- Doors -----------------------------------------------------------------------
export const DOORS = [
  { id: 'D1', name: 'Debris', cost: 1000, x1: -2, x2: 2, z1: 9.7, z2: 10.3, y1: 0, y2: 3.6, opens: 'street', style: 'debris' },
  { id: 'D2', name: 'Blast Door', cost: 1250, x1: 9.7, x2: 10.3, z1: 0, z2: 4, y1: 0, y2: 3.6, opens: 'bunker', style: 'blast' },
  { id: 'D3', name: 'Stairwell Gate', cost: 2500, x1: -2.5, x2: 2.5, z1: -18.3, z2: -17.7, y1: 0, y2: 3.6, opens: 'rooftop', style: 'gate' },
  { id: 'D4', name: 'Subway Gate', cost: 1500, x1: -2, x2: 2, z1: 27.7, z2: 28.3, y1: 0, y2: 3.6, opens: 'subway', style: 'gate' },
  { id: 'D5', name: 'Dock Road', cost: 1750, x1: -10.3, x2: -9.7, z1: -17.4, z2: -14.6, y1: 0, y2: 3.6, opens: 'docks', style: 'blast' },
  { id: 'D6', name: 'Alley Gate', cost: 1750, x1: 11.7, x2: 12.3, z1: 23, z2: 26.5, y1: 0, y2: 3.6, opens: 'hospital', style: 'gate' },
];

// --- Low cover (mantle-able when h <= 1.6) -----------------------------------------
export const COVER = [
  { x1: -7, x2: -5, z1: 15, z2: 16, y1: 0, h: 1.0, kind: 'sandbag' },
  { x1: 5, x2: 7, z1: 21.5, z2: 22.5, y1: 0, h: 1.0, kind: 'sandbag' },
  { x1: -1.2, x2: 1.2, z1: 15.5, z2: 16.5, y1: 0, h: 1.1, kind: 'crate' },
  { x1: -5.5, x2: -1.5, z1: -8, z2: -6.2, y1: 0, h: 1.4, kind: 'car' },
  { x1: 3, x2: 5, z1: -1, z2: 1, y1: 0, h: 1.0, kind: 'crate' },
  { x1: 2, x2: 6, z1: -15.5, z2: -14.6, y1: 0, h: 1.0, kind: 'jersey' },
  { x1: 17.4, x2: 18.6, z1: -0.6, z2: 0.6, y1: 0, h: 4.6, kind: 'pillar' },
  { x1: 23.4, x2: 24.6, z1: -0.6, z2: 0.6, y1: 0, h: 4.6, kind: 'pillar' },
  { x1: 15, x2: 17, z1: 4, z2: 6, y1: 0, h: 1.1, kind: 'crate' },
  { x1: 22, x2: 24, z1: 4.5, z2: 5.5, y1: 0, h: 1.0, kind: 'crate' },
  { x1: -9, x2: -7, z1: -34.5, z2: -33.5, y1: 4, h: 1.0, kind: 'sandbag' },
  { x1: 7, x2: 9, z1: -43, z2: -42, y1: 4, h: 1.0, kind: 'sandbag' },
  { x1: 8, x2: 10.5, z1: -34, z2: -32, y1: 4, h: 1.3, kind: 'ac' },
  // Stations
  ...STATIONS.flatMap(({ x }) => [
    { x1: x - 8, x2: x - 5, z1: 38.4, z2: 39.0, y1: -3, h: 0.55, kind: 'bench' },
    { x1: x + 5, x2: x + 8, z1: 38.4, z2: 39.0, y1: -3, h: 0.55, kind: 'bench' },
    { x1: x - 6.4, x2: x - 5.6, z1: 41.1, z2: 41.9, y1: -3, h: 3.0, kind: 'pillar' },
    { x1: x + 5.6, x2: x + 6.4, z1: 41.1, z2: 41.9, y1: -3, h: 3.0, kind: 'pillar' },
  ]),
  // Dock road + docks yard
  { x1: -38, x2: -34, z1: -17.7, z2: -16.2, y1: 0, h: 1.4, kind: 'car' },
  { x1: -56, x2: -50, z1: 14.5, z2: 16.9, y1: 0, h: 2.6, kind: 'container', color: 0x8a3a24 },
  { x1: -72, x2: -66, z1: 18, z2: 20.4, y1: 0, h: 2.6, kind: 'container', color: 0x2f5f7a },
  { x1: -52.6, x2: -50.2, z1: -8, z2: -2, y1: 0, h: 2.6, kind: 'container', color: 0x5c6b38 },
  { x1: -68, x2: -65.8, z1: 8.5, z2: 10.5, y1: 0, h: 1.1, kind: 'crate' },
  { x1: -50, x2: -48, z1: 22, z2: 23, y1: 0, h: 1.0, kind: 'sandbag' },
  { x1: -70, x2: -68, z1: -11, z2: -9, y1: 0, h: 1.1, kind: 'crate' },
  { x1: -66, x2: -63, z1: -16.5, z2: -15, y1: 0, h: 1.3, kind: 'crate' },
  { x1: -67.6, x2: -66.4, z1: -4.6, z2: -3.4, y1: 0, h: 4.6, kind: 'pillar' },
  // Ambulance alley + hospital
  { x1: 20, x2: 22, z1: 22.8, z2: 23.9, y1: 0, h: 1.1, kind: 'crate' },
  { x1: 38, x2: 40, z1: 25.6, z2: 26.7, y1: 0, h: 1.1, kind: 'crate' },
  { x1: 70, x2: 75, z1: 14, z2: 16.2, y1: 0, h: 2.3, kind: 'ambulance' },
  { x1: 51, x2: 55, z1: 15, z2: 16.8, y1: 0, h: 1.4, kind: 'car' },
  { x1: 67, x2: 71, z1: 21.5, z2: 22.4, y1: 0, h: 1.0, kind: 'jersey' },
  { x1: 54, x2: 56, z1: 20.5, z2: 21.5, y1: 0, h: 1.0, kind: 'sandbag' },
  { x1: 51, x2: 53, z1: -9, z2: -8, y1: 0, h: 0.9, kind: 'bed' },
  { x1: 51, x2: 53, z1: -5, z2: -4, y1: 0, h: 0.9, kind: 'bed' },
  { x1: 61, x2: 63, z1: -9, z2: -8, y1: 0, h: 0.9, kind: 'bed' },
  { x1: 79, x2: 81, z1: -9.5, z2: -8.5, y1: 0, h: 0.9, kind: 'bed' },
  { x1: 70, x2: 72, z1: -9, z2: -8, y1: 0, h: 0.9, kind: 'bed' },
  { x1: 71, x2: 76, z1: 3.4, z2: 4.4, y1: 0, h: 1.1, kind: 'desk' },
  { x1: 56.4, x2: 57.6, z1: 1.4, z2: 2.6, y1: 0, h: 4.6, kind: 'pillar' },
  { x1: 74.4, x2: 75.6, z1: -3.6, z2: -2.4, y1: 0, h: 4.6, kind: 'pillar' },
];

// --- Interactables -------------------------------------------------------------------
// face = direction the front of the object points (into the room)
export const WALLBUYS = [
  { weapon: 'm14', x: -5, z: 27.68, face: [0, -1], zone: 'courtyard' },
  { weapon: 'dbl', x: 5, z: 27.68, face: [0, -1], zone: 'courtyard' },
  { weapon: 'smg', x: -9.68, z: 6, face: [1, 0], zone: 'street' },
  { weapon: 'ar', x: 24, z: -9.68, face: [0, 1], zone: 'bunker' },
  { weapon: 'bowie', x: -11.68, z: 13.5, face: [1, 0], zone: 'courtyard' },
  { weapon: 'magnum', x: -20, z: -17.68, face: [0, 1], zone: 'docks' },
  { weapon: 'ak', x: -44.32, z: 18, face: [-1, 0], zone: 'docks' },
  { weapon: 'xbow', x: -69, z: 36.32, face: [0, 1], zone: 'dockstation' },
  { weapon: 'auto12', x: 48.32, z: 3, face: [1, 0], zone: 'hospital' },
  { weapon: 'smg', x: 53, z: 36.32, face: [0, 1], zone: 'medstation' },
];
export const WALLBUY_PRICES = { m14: 500, dbl: 500, smg: 1200, ar: 1400, bowie: 3000, magnum: 1000, ak: 1600, xbow: 2500, auto12: 2000 };

export const PERKS = {
  ironhide: { name: 'Ironhide Tonic', short: 'IRON', desc: 'Max health 100 → 250', cost: 2500, color: '#d8342b', x: 9.15, z: -7, face: [-1, 0], zone: 'street' },
  quickhands: { name: 'Quickhands Cola', short: 'QUICK', desc: '2× reload & barrier repair', cost: 3000, color: '#2fcf52', x: -9.15, z: -7, face: [1, 0], zone: 'street' },
  stride: { name: 'Stride Brew', short: 'STRIDE', desc: 'Faster sprint, longer slide', cost: 2000, color: '#f0c419', x: 19.5, z: -9.15, face: [0, 1], zone: 'bunker' },
  secondwind: { name: 'Second Wind', short: 'REVIVE', desc: 'Self-revive once when downed', cost: 1500, color: '#3a90f0', x: 12.8, z: 9.15, face: [0, -1], zone: 'bunker' },
  thirdhand: { name: 'Third Hand', short: 'MULE', desc: 'Carry a third weapon (key 3)', cost: 4000, color: '#3ad0a0', x: 13.15, z: -41.5, face: [-1, 0], zone: 'rooftop' },
  ramrush: { name: 'Ram Rush', short: 'RAM', desc: 'Sprint into zombies to knock them down', cost: 2500, color: '#ff8a2a', x: -11.15, z: 38, face: [1, 0], zone: 'subway' },
};

export const PAP = { x: 27, z: -7.4, face: [-1, 0], cost: 5000, zone: 'bunker' };
export const ARMOR_STATION = { x: 14.2, z: -9.2, face: [0, 1], zone: 'bunker' };
export const ARMOR_TIERS = [
  { tier: 1, cost: 1000, max: 50, mitigation: 0.35 },
  { tier: 2, cost: 2500, max: 100, mitigation: 0.5 },
  { tier: 3, cost: 5000, max: 150, mitigation: 0.65 },
];
export const ARMOR_REFILL_COST = 500;

export const BOX_COST = 950;
export const BOX_SPOTS = [
  { x: -9.05, z: 3, face: [1, 0], zone: 'street' },
  { x: 29.05, z: 6, face: [-1, 0], zone: 'bunker' },
  { x: -13.05, z: -43, face: [1, 0], zone: 'rooftop' },
  { x: 11.05, z: 37.6, face: [-1, 0], zone: 'subway' },
  { x: -75.05, z: -16, face: [1, 0], zone: 'docks' },
  { x: 83.05, z: 6, face: [-1, 0], zone: 'hospital' },
];

export const EXTRACTION = {
  terminal: { x: 0, z: -45.2, face: [0, 1] },
  pad: { x: 0, z: -37.5, r: 4.2 },
};

// Power: perks + Aether Forge need it. Thrown in the bunker.
export const POWER_SWITCH = { x: 16, z: 9.68, face: [0, -1], zone: 'bunker' };

// Wonder weapon quest: 3 parts (random spots in different zones) → workbench.
export const WORKBENCH = { x: -8.5, z: 10.75, face: [0, 1], zone: 'courtyard' };
export const PART_SPOTS = [
  { x: 10.8, z: 26.8, zone: 'courtyard' },
  { x: 8.4, z: -16.7, zone: 'street' },
  { x: 28.9, z: -9.0, zone: 'bunker' },
  { x: -12.6, z: -31.6, zone: 'rooftop' },
  { x: -11, z: 44.6, zone: 'subway' },
  { x: -74.6, z: 2.6, zone: 'docks' },
  { x: 82.6, z: -10.6, zone: 'hospital' },
];
export const PART_NAMES = ['Cryo Core', 'Coolant Coil', 'Frost Emitter'];

// Easter egg: shoot all five hidden glowing skulls.
export const SKULLS = [
  { x: -11.4, y: 4.85, z: 27.4 },
  { x: 9.5, y: 0.25, z: -17.5 },
  { x: 29.5, y: 4.15, z: -9.5 },
  { x: 13.6, y: 7.55, z: -45.6 },
  { x: -11.5, y: -2.75, z: 45.5 },
];

// Shatterable glass panes high on interior walls (visual destructibles).
export const GLASS = [
  { x: -8, z: 27.68, face: [0, -1] }, { x: 8, z: 27.68, face: [0, -1] },
  { x: -9.68, z: 2, face: [1, 0] }, { x: 9.68, z: -5, face: [-1, 0] },
  { x: 18, z: -9.68, face: [0, 1] }, { x: 29.68, z: -5, face: [-1, 0] },
  { x: -6, z: -17.68, face: [0, 1] }, { x: 6, z: -17.68, face: [0, 1] },
];

// Survivor-purchasable traps (lever + area).
export const S_TRAPS = {
  electric: { name: 'Electro-Fence', cost: 1000, dur: 20, cd: 60, rect: [-2, 9.0, 2, 11.0], y: 0, lever: { x: -3.4, z: 10.75, face: [0, 1] }, zone: 'courtyard', color: '#59d0ff' },
  fire: { name: 'Fire Grate', cost: 1000, dur: 20, cd: 60, rect: [-3, -11.6, 3, -9.4], y: 0, lever: { x: -9.68, z: -9.6, face: [1, 0] }, zone: 'street', color: '#ff7a2a' },
};

export const POINTS = { hit: 10, kill: 60, head: 100, melee: 130, plank: 10, plankCapPerRound: 500 };

export const POWERUPS = {
  maxammo: { name: 'Max Ammo', icon: 'A', color: '#7dff8a' },
  instakill: { name: 'Insta-Kill', icon: '☠', color: '#ff4a3a', dur: 30 },
  double: { name: 'Double Points', icon: '×2', color: '#ffd24a', dur: 30 },
  nuke: { name: 'Nuke', icon: '☢', color: '#ff8a2a' },
  carpenter: { name: 'Carpenter', icon: '⚒', color: '#c8a060' },
};
export const POWERUP_IDS = Object.keys(POWERUPS);
export const DROP_CHANCE = 0.035;
export const MAX_DROPS_PER_ROUND = 4;

export const EQUIPMENT = {
  frag: { name: 'Frag Grenade', start: 2, perRound: 2, max: 4 },
  decoy: { name: 'Siren Decoy', charges: 3 },
  turret: { name: 'Sentry Turret', charges: 1 },
};

export const GAUNTLET_RULES = [
  { id: 'knives', name: 'KNIVES ONLY', desc: 'Guns are jammed. Knife damage ×3.' },
  { id: 'lowgrav', name: 'LOW GRAVITY', desc: 'Jump higher, fall slower.' },
  { id: 'sprinters', name: 'SPRINTERS ONLY', desc: 'Every zombie runs.' },
  { id: 'heads', name: 'HEADSHOTS ONLY', desc: 'Body shots do nothing.' },
  { id: 'turbo', name: 'TURBO HORDE', desc: 'Zombies move 40% faster.' },
  { id: 'fog', name: 'BLIND FOG', desc: 'Visibility drops to almost nothing.' },
  { id: 'tanks', name: 'BRUTE FORCE', desc: 'Brutes everywhere.' },
  { id: 'glass', name: 'GLASS CANNON', desc: 'You deal and take double damage.' },
];

// Footprint helper (w = width along the wall, d = depth out from the wall)
function fp(x, z, face, w, d, h, y = 0, tag = 'prop') {
  const alongX = face[1] !== 0;
  const hx = alongX ? w / 2 : d / 2;
  const hz = alongX ? d / 2 : w / 2;
  return { x1: x - hx, x2: x + hx, z1: z - hz, z2: z + hz, y1: y, y2: y + h, tag };
}
export function propBoxes() {
  const out = [];
  for (const p of Object.values(PERKS)) out.push(fp(p.x, p.z, p.face, 1.3, 1.0, 2.3, groundHeight(p.x, p.z), 'perk'));
  out.push(fp(PAP.x, PAP.z, PAP.face, 1.9, 1.7, 1.9, 0, 'pap'));
  out.push(fp(ARMOR_STATION.x, ARMOR_STATION.z, ARMOR_STATION.face, 2.2, 0.8, 2.2, 0, 'armor'));
  for (const b of BOX_SPOTS) out.push(fp(b.x, b.z, b.face, 2.0, 0.9, 1.0, groundHeight(b.x, b.z), 'box'));
  const t = EXTRACTION.terminal;
  out.push(fp(t.x, t.z, t.face, 1.4, 0.8, 1.4, 4, 'terminal'));
  out.push(fp(WORKBENCH.x, WORKBENCH.z, WORKBENCH.face, 1.8, 0.8, 1.0, 0, 'bench'));
  return out;
}

// --- Geometry helpers ----------------------------------------------------------------
export function zoneAt(x, z) {
  for (const id of ZONE_IDS) for (const r of ZONES[id].rects) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return id;
  return null;
}

export function groundHeight(x, z) {
  if (x > -2.5 && x < 2.5 && z > -30 && z < -18) return ((-18 - z) / 12) * 4;
  if (x >= -14.4 && x <= 14.4 && z >= -46.4 && z <= -30) return 4;
  if (z > 28) {
    if (z >= TUNNEL.z1 && z <= TUNNEL.z2 + 0.4 && x >= TUNNEL.x1 - 0.4 && x <= TUNNEL.x2 + 0.4) return TUNNEL.y;
    for (const s of STATIONS) {
      const dx = Math.abs(x - s.x);
      if (dx < 2.3 && z < 36) return -((z - 28) / 8) * 3;
      if (dx <= 12.4 && z >= 36 && z <= 46.4) return -3;
    }
  }
  for (const c of CATWALKS) if (x >= c.x1 && x <= c.x2 && z >= c.z1 && z <= c.z2) return c.y;
  return 0;
}

export function inBox2D(b, x, z, pad = 0) {
  return x >= b.x1 - pad && x <= b.x2 + pad && z >= b.z1 - pad && z <= b.z2 + pad;
}

let _static = null;
export function staticBlockers() {
  if (_static) return _static;
  _static = [
    ...WALLS,
    ...LANES.map((l) => l.box),
    ...COVER.map((c) => ({ x1: c.x1, x2: c.x2, z1: c.z1, z2: c.z2, y1: c.y1, y2: c.y1 + c.h, tag: 'cover' })),
    ...propBoxes(),
  ];
  return _static;
}

/** Can a Commander trap be placed here? (zone unlocked, not inside geometry) */
export function isPlaceable(x, z, unlocked) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const zn = zoneAt(x, z);
  if (!zn || !unlocked.includes(zn)) return false;
  for (const b of staticBlockers()) if (inBox2D(b, x, z, 0.5)) return false;
  for (const d of DOORS) if (inBox2D(d, x, z, 0.8)) return false;
  if (inBox2D(CRACKED_WALL, x, z, 0.8)) return false;
  return true;
}
export function inBounds(x, z) {
  return Number.isFinite(x) && Number.isFinite(z) && x >= BOUNDS.x1 && x <= BOUNDS.x2 && z >= BOUNDS.z1 && z <= BOUNDS.z2;
}

// --- Round escalation ---------------------------------------------------------------------
export const ROUND = {
  zombieCount(r) {
    return Math.round(6 + 3 * r + (r > 5 ? 2.5 * (r - 5) : 0) + (r > 10 ? 4 * (r - 10) : 0));
  },
  zombieHp(r) {
    const base = r <= 9 ? 100 + 60 * (r - 1) : 580 * Math.pow(1.1, r - 9);
    return Math.round(base * (r > 5 ? 1.08 : 1) * (r > 10 ? 1.12 : 1));
  },
  speedMul(r) {
    return Math.min(2.1, 1 + 0.045 * (r - 1) + (r > 5 ? 0.05 * (r - 5) : 0) + (r > 10 ? 0.06 * (r - 10) : 0));
  },
  runnerFrac(r) { return Math.max(0, Math.min(0.85, (r - 3) * 0.13 + (r > 10 ? 0.1 : 0))); },
  spawnInterval(r) { return Math.max(0.35, 2.2 - 0.17 * (r - 1)); },
  maxAlive(r) { return Math.min(32, 10 + 2 * r); },
  versusQuotaMul: 0.6,
  coopMul: 1.5,
};

// --- Commander rules (validated server-side) ------------------------------------------------------
export const UNITS = {
  walker: { name: 'Walker', cost: 40, cd: 0, pop: 1, hpMul: 1.0, speed: 1.25, dmg: 35, range: 1.35, color: '#9fcf86', icon: 'W', desc: 'Cheap shambler. Overwhelms barriers.' },
  sprinter: { name: 'Sprinter', cost: 90, cd: 1.5, pop: 1, hpMul: 0.7, speed: 4.4, dmg: 25, range: 1.35, color: '#ff5a4a', icon: 'S', desc: 'Fast flanker. Rushes the survivor.' },
  brute: { name: 'Brute', cost: 450, cd: 22, pop: 3, hpMul: 6.5, speed: 2.1, dmg: 70, range: 2.3, color: '#c89b5a', icon: 'B', desc: 'Armored tank. Knockback slam.' },
  spitter: { name: 'Spitter', cost: 200, cd: 5, pop: 2, hpMul: 1.3, speed: 1.9, dmg: 20, range: 1.35, color: '#c8f03a', icon: 'H', desc: 'Hazmat ranged acid. Flushes cover.' },
  crawler: { name: 'Crawler', cost: 60, cd: 1, pop: 1, hpMul: 0.8, speed: 1.7, dmg: 25, range: 1.25, color: '#b08a70', icon: 'C', desc: 'Low to the ground. Hard to headshot.' },
  exploder: { name: 'Exploder', cost: 120, cd: 3, pop: 1, hpMul: 0.9, speed: 2.5, dmg: 32, range: 1.7, color: '#8aff3a', icon: 'X', desc: 'Bloated. Bursts into acid on contact or death.' },
  screamer: { name: 'Screamer', cost: 220, cd: 10, pop: 2, hpMul: 1.2, speed: 1.6, dmg: 20, range: 1.35, color: '#d07aff', icon: 'Y', desc: 'Screams to enrage nearby zombies (+35% speed).' },
  climber: { name: 'Climber', cost: 110, cd: 2, pop: 1, hpMul: 0.6, speed: 3.3, dmg: 22, range: 1.35, color: '#ff9ab0', icon: 'K', desc: 'Vaults barriers without tearing them.' },
  overlord: { name: 'Overlord', cost: 0, cd: 0, pop: 0, hpMul: 28, speed: 2.0, dmg: 60, range: 2.7, color: '#ff3cf0', icon: '♛', desc: 'Boss. Steer it with waypoints. Weak point on its back.', boss: true },
};
export const UNIT_IDS = Object.keys(UNITS);
export const SPAWNABLE_UNITS = UNIT_IDS.filter((u) => !UNITS[u].boss);

export const TRAPS = {
  wire: { name: 'Barbed Mire', cost: 150, cd: 8, radius: 2.2, life: 40, color: '#b08cff', icon: '✱', desc: 'Slows survivor 40% for 12s.' },
  gas: { name: 'Acid Vent', cost: 250, cd: 12, radius: 3.2, life: 45, color: '#7dff5a', icon: '☁', desc: 'Periodic toxic cloud. DoT + blur.' },
  shock: { name: 'EMP Coil', cost: 300, cd: 15, radius: 2.5, life: 60, color: '#59d0ff', icon: 'ϟ', desc: 'Stuns HUD, drains armor.' },
  barrel: { name: 'Explosive Rig', cost: 200, cd: 6, radius: 5, life: 150, color: '#ff8c2a', icon: '✸', desc: 'Remote detonate. Survivor can shoot it.' },
  cursed: { name: 'Cursed Drop', cost: 300, cd: 40, radius: 1.3, life: 60, color: '#ff3cf0', icon: '☠', desc: 'Looks like a power-up. Spawns a Brute when grabbed.' },
};
export const TRAP_IDS = Object.keys(TRAPS);

export const ABILITIES = {
  surge: { name: 'Aether Surge', cost: 1500, cd: 100, dur: 15, icon: '✺', color: '#c56bff', target: null, desc: 'Fog + frenzy: zombies +50% speed, +25% damage.' },
  blackout: { name: 'Blackout', cost: 400, cd: 60, dur: 20, icon: '◐', color: '#6a7aff', target: null, desc: 'Cut the power: perks & forge offline, lights die.' },
  relock: { name: 'Re-Lock Door', cost: 500, cd: 60, dur: 15, icon: '⛓', color: '#ff9a3a', target: 'door', desc: 'Slam an opened door shut for 15s.' },
  phantom: { name: 'Phantom Gunfire', cost: 60, cd: 8, icon: '♫', color: '#cfcfcf', target: 'point', desc: 'Fake gunfire & footsteps at a spot to mislead the survivor.' },
  taunt: { name: 'Taunt', cost: 0, cd: 4, icon: '☻', color: '#9fcf86', target: 'point', desc: 'Play a menacing growl at a tapped spot.' },
  jinx: { name: 'Jinx Box', cost: 400, cd: 90, icon: '🧸', color: '#ffb0d0', target: null, desc: 'Next Mystery Box roll is a Teddy Bear.' },
  gouge: { name: 'Price Gouge', cost: 350, cd: 90, icon: '$', color: '#ffd24a', target: null, desc: 'Mystery Box costs double for the rest of the round.' },
  possess: { name: 'Possess', cost: 250, cd: 45, dur: 10, icon: '◎', color: '#ff5a4a', target: 'zombie', desc: 'Drive one of your zombies with a joystick for 10s.' },
  steer: { name: 'Overlord Orders', cost: 0, cd: 0.4, icon: '♛', color: '#ff3cf0', target: 'point', desc: 'Tap to send your Overlord somewhere.' },
};
export const ABILITY_IDS = Object.keys(ABILITIES);
export const SURGE = ABILITIES.surge;

export const UPGRADES = {
  speed: { group: 'Horde Mutations', name: 'Feral Legs', desc: '+15% zombie speed / tier', costs: [300, 700, 1400] },
  hp: { group: 'Horde Mutations', name: 'Thick Hide', desc: '+20% zombie max HP / tier', costs: [350, 800, 1600] },
  dmg: { group: 'Horde Mutations', name: 'Rotten Claws', desc: '+20% melee damage / tier', costs: [300, 750, 1500] },
  tear: { group: 'Horde Mutations', name: 'Crowbar Hands', desc: '+35% barrier tear speed / tier', costs: [250, 600, 1200] },
  trapDur: { group: 'Trap Engineering', name: 'Long Fuse', desc: '+25% trap duration / tier', costs: [250, 600, 1200] },
  trapCd: { group: 'Trap Engineering', name: 'Rapid Fab', desc: '-20% trap cooldowns / tier', costs: [300, 700, 1400] },
  trapRad: { group: 'Trap Engineering', name: 'Wide Payload', desc: '+15% hazard radius / tier', costs: [300, 700, 1400] },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);

export const COMMANDER = {
  startEnergy: 500,
  maxEnergy: 30000,
  maxTraps: 6,
  laneCd: 1.4,
  energyPerDmg: 0.6,
  energyPerPlank: 4,
  energyPerTrap: 25,
  killRefund: 0.15,
  extractionBonus: 600,
  bossEvery: 5,
  sightRange: 24,
  popCap(r) { return Math.min(40, 6 + 2 * r + (r > 5 ? 2 * (r - 5) : 0)); },
  passive(r) { return 6 + 2 * (r - 1) + (r > 5 ? 3 * (r - 5) : 0) + (r > 10 ? 5 * (r - 10) : 0); },
};

export const WEATHER = ['clear', 'rain', 'storm', 'fog'];
