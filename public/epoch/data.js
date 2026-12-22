// ============================================================================
// Epoch Siege: Empires at War. data.js: every age, unit, building and map type.
// ============================================================================
export const AGES = [
  { name: 'Stone Age', units: ['Cave Gatherer', 'Clubman', 'Stone Slinger', 'Tribal Skirmisher', 'Shaman', 'Wild Runner', 'Pterodactyl Rider'], blds: ['Tribal Settlement', 'Club Warrior Hut', 'Slinger Pit', 'Shaman Totem', 'Pterodactyl Roost', 'Wood Lookout', 'Stone Quarry'] },
  { name: 'Bronze Age', units: ['Bronze Laborer', 'Hoplite Spearman', 'Bronze Bowman', 'Composite Archer', 'High Priest', 'War Charioteer', 'Pegasus Rider'], blds: ['Bronze Acropolis', 'Hoplite Barracks', 'Bowman Yard', 'Oracle Shrine', 'Chariot Corral', 'Bronze Watchtower', 'Copper Mine'] },
  { name: 'Classical Iron', units: ['Plebeian Artisan', 'Legionnaire', 'Auxiliary', 'Cretan Bowman', 'Mystic Druid', 'Numidian Cavalry', 'Gargoyle Bat'], blds: ['Grand Forum', 'Legion Barracks', 'Auxiliary Range', 'Pantheon Temple', 'Equites Stables', 'Stone Bastion', 'Iron Mine'] },
  { name: 'Medieval Feudal', units: ['Peasant', 'Knight', 'Archer', 'Longbowman', 'Wizard', 'Horseman', 'Dragon'], blds: ['Medieval Castle', 'Knight Barracks', 'Archery House', 'Wizard Spire', 'Warhorse Stables', 'Castle Watchtower', 'Timber Mine Shaft'] },
  { name: 'Renaissance', units: ['Guild Craftsman', 'Royal Pikeman', 'Heavy Crossbowman', 'Arquebusier', 'Scholar Mage', 'Gendarme Knight', 'Gryphon Rider'], blds: ['Grand Palazzo', 'Pikeman Armory', 'Arquebus Yard', 'Academy of Sciences', 'Cavalry Garrison', 'Fortified Keep', 'Guild Mine'] },
  { name: 'Imperial Gunpowder', units: ['Construction Worker', 'Man-at-Arms', 'Flintlock Guard', 'Musketeer', 'Alchemist Mage', 'Hussar Cavalry', 'Fire Wyvern'], blds: ['Imperial Bastion', 'Musketeer Barracks', 'Rifle Range', 'Alchemical Laboratory', 'Hussar Depot', 'Cannon Redoubt', 'Blast Mine'] },
  { name: 'Industrial War', units: ['Steam Mechanic', 'Trench Raider', 'Sharpshooter', 'Trench Gunner', 'Tesla Inventor', 'Motor Scout', 'Biplane Fighter'], blds: ['Industrial HQ', 'Trench Outpost', 'Sniper Nest', 'Tesla Power Plant', 'Motor Pool & Airfield', 'Flak Turret', 'Steam Mine Hoist'] },
  { name: 'Modern Warfare', units: ['Civil Engineer', 'Special Forces', 'Rifleman Sniper', 'Assault Trooper', 'Arcane Scientist', 'Armored Biker', 'Gunship'], blds: ['Command Center', 'Military Base', 'Special Ops Compound', 'Particle Collider', 'Heliport & Armor Bay', 'Missile Turret', 'Deep Drill Mine'] },
  { name: 'Atomic Space', units: ['Nuclear Technician', 'Exo-Suit Marine', 'Railgun Operative', 'Laser Rifleman', 'Particle Physicist', 'Hover Scout', 'Stealth Interceptor'], blds: ['Spaceport Complex', 'Orbital Barracks', 'Laser Armory', 'Antimatter Reactor', 'Jet Hangar & Hover Bay', 'Railgun Battery', 'Fusion Extractor'] },
  { name: 'Cyber Transcendent', units: ['AI Cyber Engineer', 'Heavy War Mech', 'Plasma Marksman', 'Pulse Commando', 'Quantum Weaver', 'Grav-Speeder', 'Orbital Sky Wyrm'], blds: ['Cyber Nexus Core', 'War Mech Foundry', 'Plasma Array Grid', 'Quantum Spire', 'Grav-Speeder Starport', 'Quantum Defense Matrix', 'Nanotech Extractor'] },
];
export const MAX_AGE = AGES.length;
const R = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const roman = (a) => R[a - 1];

/** The seven archetypes. Every age has its own version of each. */
export const UNIT_IDS = ['builder', 'melee', 'archer', 'rapid', 'mage', 'rider', 'flyer'];
export const UNITS = {
  builder: { role: 'Worker', hp: 60, dmg: 6, rate: 1.1, range: 2.2, speed: 4.4, cost: 50, time: 8, r: 0.55, ability: 'bless' },
  melee: { role: 'Melee', hp: 160, dmg: 15, rate: 0.95, range: 2.4, speed: 4.4, cost: 75, time: 9, r: 0.6, ability: 'whirl' },
  archer: { role: 'Ranged', hp: 80, dmg: 16, rate: 1.55, range: 22, speed: 4.3, cost: 90, time: 10, r: 0.55, ability: 'volley' },
  rapid: { role: 'Fast ranged', hp: 78, dmg: 9, rate: 0.75, range: 19, speed: 4.6, cost: 110, time: 11, r: 0.55, ability: 'barrage' },
  mage: { role: 'Special', hp: 74, dmg: 24, rate: 1.9, range: 18, speed: 4.0, cost: 160, tech: 20, time: 15, r: 0.55, splash: 2.6, ability: 'meteor' },
  rider: { role: 'Fast melee', hp: 185, dmg: 18, rate: 1.05, range: 3, speed: 8.4, cost: 140, time: 14, r: 1, ability: 'charge' },
  flyer: { role: 'Flying', hp: 260, dmg: 28, rate: 1.5, range: 15, speed: 10, cost: 250, time: 20, r: 1.4, splash: 2.8, fly: 7.5, ability: 'inferno' },
};
export const ABILITIES = {
  bless: { name: 'Divine Blessing', cd: 30, desc: 'Kneel in a beam of light: 12 s of triple-speed mining, and nearby buildings are repaired.' },
  whirl: { name: 'Whirlwind', cd: 9, desc: 'Spin and hit every enemy around you.' },
  volley: { name: 'Piercing Volley', cd: 13, desc: 'Rain shots over an area.' },
  barrage: { name: 'Barrage', cd: 13, desc: 'Fire four times faster for 4 s.' },
  meteor: { name: 'Meteor Storm', cd: 20, desc: 'Call meteors down on an area.' },
  charge: { name: 'Trample Charge', cd: 11, desc: 'Surge forward at 2.5× speed, trampling enemies.' },
  inferno: { name: 'Inferno', cd: 15, desc: 'A stream of fire that burns everything below.' },
};
const UK = 1.15;
export function unitStats(id, age) {
  const u = UNITS[id], k = UK ** (age - 1), gun = id === 'melee' && age >= 8;
  return {
    ...u, id, age, name: AGES[age - 1].units[UNIT_IDS.indexOf(id)],
    hp: Math.round(u.hp * k), dmg: u.dmg * k * (gun ? 0.62 : 1), rate: gun ? 0.6 : u.rate, range: gun ? 12 : u.range,
    cost: Math.round((u.cost * (1 + 0.13 * (age - 1))) / 5) * 5, tech: u.tech ? u.tech + 5 * (age - 1) : 0,
    ranged: gun || u.range > 5,
  };
}

/** Buildings. trains: which archetypes it recruits. */
export const BLD_IDS = ['citadel', 'barracks', 'range', 'arcane', 'stables', 'tower', 'mine'];
export const BLDS = {
  citadel: { hp: 2300, cost: 600, time: 60, r: 7, trains: ['builder'], role: 'Your capital. Lose it and the war is over.', pop: 24 },
  barracks: { hp: 1000, cost: 120, time: 16, r: 4.6, trains: ['melee'], role: 'Recruits melee troops', pop: 8 },
  range: { hp: 900, cost: 140, time: 16, r: 4.6, trains: ['archer', 'rapid'], role: 'Recruits ranged troops', pop: 8 },
  arcane: { hp: 850, cost: 190, time: 20, r: 4.4, trains: ['mage'], role: 'Recruits spellcasters', pop: 6 },
  stables: { hp: 1000, cost: 220, time: 20, r: 5, trains: ['rider', 'flyer'], role: 'Recruits riders and flyers', pop: 8 },
  tower: { hp: 850, cost: 110, time: 14, r: 2.4, trains: [], role: 'Shoots at enemies. Holds 4 troops, and archers and mages fire from the top', atk: { dmg: 20, rate: 1.2, range: 27 }, top: 10.5 },
  mine: { hp: 600, cost: 60, time: 10, r: 3.4, trains: [], role: 'Must sit on a gold or crystal deposit' },
};
export function bldStats(id, age) {
  const b = BLDS[id], k = 1.15 ** (age - 1);
  return { ...b, id, age, name: AGES[age - 1].blds[BLD_IDS.indexOf(id)], hp: Math.round(b.hp * k), cost: Math.round((b.cost * (1 + 0.1 * (age - 1))) / 5) * 5, atk: b.atk && { ...b.atk, dmg: b.atk.dmg * k } };
}
export const UPGRADE_COST = 150;
export const ageCost = (age) => ({ gold: 220 + 110 * age, tech: age < 3 ? 0 : 18 * (age - 2), time: 16 + age * 2 }); // to leave this age
export const mineTime = (age) => Math.max(1.5, 4 - 0.27 * (age - 1)); // seconds per sack, starts slow
export const SACK = (age) => 20 + age * 5;

/** Which weapon each archetype carries in each age (index = age - 1). */
export const WEAPON_OF = {
  builder: ['pick', 'pick', 'pick', 'pick', 'pick', 'pick', 'wrench', 'wrench', 'tool', 'tool'],
  melee: ['club', 'spear', 'sword', 'sword', 'pike', 'saber', 'mace', 'rifle', 'laser', 'cannon'],
  archer: ['sling', 'bow', 'bow', 'bow', 'crossbow', 'musket', 'sniper', 'sniper', 'rail', 'plasma'],
  rapid: ['javelin', 'bow', 'bow', 'bow', 'musket', 'musket', 'smg', 'rifle', 'laser', 'pulse'],
  mage: ['staff', 'staff', 'staff', 'staff', 'staff', 'staff', 'tesla', 'tesla', 'tesla', 'quantum'],
  rider: ['club', 'spear', 'spear', 'lance', 'lance', 'saber', 'mace', 'mace', 'blade', 'blade'],
  flyer: ['claw', 'claw', 'claw', 'fire', 'claw', 'fire', 'mg', 'rocket', 'laser', 'plasma'],
};
/** What a shot looks like: [projectile kind, speed, arc] */
export const SHOT = {
  sling: ['stone', 30, 1], javelin: ['arrow', 32, 1], bow: ['arrow', 42, 1], crossbow: ['arrow', 55, 0.4], musket: ['ball', 80, 0], sniper: ['ball', 130, 0], smg: ['ball', 90, 0], rifle: ['ball', 100, 0], mg: ['ball', 90, 0],
  laser: ['laser', 110, 0], rail: ['laser', 160, 0], pulse: ['plasma', 80, 0], plasma: ['plasma', 70, 0], cannon: ['plasma', 60, 0], staff: ['magic', 30, 0], tesla: ['tesla', 70, 0], quantum: ['magic', 45, 0], fire: ['fire', 32, 0], claw: ['fire', 34, 0], rocket: ['rocket', 45, 0], tower: ['arrow', 42, 1],
};

export const THEMES = {
  plains: { name: 'Emerald Plains', ground: ['grass', 'meadow', 'rock'], tint: [0.92, 1.0, 0.72], water: 0x2c5b66, fog: 0xb8c8cc, sun: 0xfff0d8, tree: 'oak', trees: 420, grass: 1 },
  iron: { name: 'Iron Valley', ground: ['meadow', 'dirt', 'rock'], tint: [0.95, 0.9, 0.82], water: 0x35505a, fog: 0xa9b1b4, sun: 0xffe6c4, tree: 'pine', trees: 460, grass: 0.6 },
  frozen: { name: 'Frozen Citadel', ground: ['snow', 'snow', 'rock'], tint: [0.94, 0.98, 1.06], water: 0x6fa3b8, fog: 0xcfdde6, sun: 0xeaf2ff, tree: 'pine', trees: 380, grass: 0, snow: 1 },
  volcanic: { name: 'Volcanic Bastion', ground: ['ash', 'dirt', 'rock'], tint: [0.7, 0.62, 0.6], water: 0xff4a10, lava: 1, fog: 0x5a3d36, sun: 0xffb080, tree: 'dead', trees: 160, grass: 0 },
  desert: { name: 'Desert Dunes', ground: ['sand', 'sand', 'rock'], tint: [1.12, 0.98, 0.78], water: 0x3f8f8c, fog: 0xe2cfa8, sun: 0xfff0cc, tree: 'palm', trees: 130, grass: 0.1 },
  crystal: { name: 'Crystal Canyon', ground: ['rock', 'sand', 'rock'], tint: [1.0, 0.82, 0.9], water: 0x4a5fb8, fog: 0xc7a9c4, sun: 0xffe2f0, tree: 'dead', trees: 120, grass: 0, crystals: 1 },
  swamp: { name: 'Mystic Swamp', ground: ['dirt', 'meadow', 'rock'], tint: [0.72, 0.82, 0.62], water: 0x33432a, fog: 0x7f9080, sun: 0xdfe8c0, tree: 'oak', trees: 520, grass: 1 },
  orbital: { name: 'Orbital Ruins', ground: ['ash', 'cobble', 'rock'], tint: [0.82, 0.86, 1.0], water: 0x2f6a9a, fog: 0x6d7c94, sun: 0xe0ecff, tree: 'dead', trees: 110, grass: 0, ruins: 1 },
};
export const WEATHERS = {
  clear: { name: 'Clear Skies', note: 'Normal conditions' },
  storm: { name: 'Thunderstorm', note: 'Ranged troops fire 35% slower', rate: 1.35 },
  eclipse: { name: 'Solar Eclipse', note: 'Magic deals double damage', magic: 2 },
  sand: { name: 'Sandstorm', note: 'Everyone moves 25% slower', speed: 0.75 },
  meteor: { name: 'Meteor Shower', note: 'Meteors strike the open field' },
};
/** How the computer plays. think: seconds between decisions, first/gap: attack timing, size/grow/max: troops per attack,
 *  workers/army/towers: limits, ageGap: least seconds per age, ahead: ages it may lead you by, skill: ability use,
 *  gold/tech: free income per second, dmg and train: strength of its troops and speed of its recruiting. */
export const LEVELS = {
  easy: { name: 'Easy', note: 'For your first war. Slow to build, small late attacks, weak troops.', think: 3, first: 330, gap: 170, size: 2, grow: 1, max: 6, workers: 5, army: 8, towers: 1, ageGap: 270, ahead: 0, skill: 0, gold: 0, tech: 0, dmg: 0.6, train: 0.7, start: 0 },
  medium: { name: 'Medium', note: 'A steady opponent that plays by your rules.', think: 1.5, first: 170, gap: 105, size: 4, grow: 1, max: 14, workers: 10, army: 22, towers: 3, ageGap: 110, ahead: 1, skill: 0.15, gold: 0, tech: 0, dmg: 0.85, train: 0.9, start: 0 },
  hard: { name: 'Hard', note: 'Full strength. Expands fast and keeps the pressure on.', think: 1.1, first: 90, gap: 70, size: 4, grow: 2, max: 26, workers: 14, army: 60, towers: 9, ageGap: 0, ahead: 9, skill: 0.35, gold: 0, tech: 0, dmg: 1, train: 1, start: 0 },
  veryhard: { name: 'Very Hard', note: 'Attacks early and often, with a little extra income.', think: 0.8, first: 65, gap: 50, size: 4, grow: 2, max: 32, workers: 16, army: 60, towers: 9, ageGap: 0, ahead: 9, skill: 0.6, gold: 3, tech: 0.2, dmg: 1.1, train: 1.25, start: 150 },
  cheater: { name: 'Cheater', note: 'Does not play fair: free gold, faster recruits, stronger troops.', think: 0.5, first: 50, gap: 36, size: 5, grow: 3, max: 40, workers: 16, army: 60, towers: 9, ageGap: 0, ahead: 9, skill: 1, gold: 9, tech: 0.7, dmg: 1.3, train: 2, start: 600 },
};
export const levelOf = (xp) => Math.min(100, 1 + Math.floor(Math.sqrt(xp / 6)));
export const stars = (lv) => (lv >= 40 ? 3 : lv >= 18 ? 2 : lv >= 7 ? 1 : 0);
