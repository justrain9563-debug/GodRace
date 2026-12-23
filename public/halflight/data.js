// Halflight: who the fighters are, what they can turn into, and every move there is to learn.
// All names, looks, moves and places here are made up for this game.

const SIDE = {
  light: { name: 'Light', col: 0xffc65a, css: '#ffc65a', line: 'Guard what is left of the day.', perk: 'You heal slowly near allies.' },
  dark: { name: 'Dark', col: 0x9a6bff, css: '#a98aff', line: 'Night was promised to you. Collect.', perk: 'You take a little life back with every fallen foe.' },
};

// type: beam, volley, burst, dash, well, heal, ward, drop, blink, pull
const MOVES = {
  stormlance: { n: 'Thunder Cannon', type: 'beam', cost: 34, cd: 7, dmg: 9, col: 0x63f0e0, w: 1.0, text: 'A straight blast of lightning. Can meet another beam head on.' },
  thunderstep: { n: 'Lightning Rush', type: 'dash', cost: 18, cd: 5, dmg: 26, col: 0x9ff8ff, text: 'Cross the gap in a flash, fist first.' },
  squall: { n: 'Tempest Burst', type: 'burst', cost: 26, cd: 8, dmg: 28, col: 0x7fd8ff, r: 9, text: 'A blast of wind that throws everybody back.' },
  cinderline: { n: 'Blaze Cannon', type: 'beam', cost: 32, cd: 7, dmg: 8.6, col: 0xff8a3c, w: 1.2, text: 'A long river of fire.' },
  mend: { n: 'Warm Heart', type: 'heal', cost: 30, cd: 12, dmg: 34, col: 0xffd27a, text: 'Heals you and every ally close by.' },
  ashbloom: { n: 'Fire Blossom', type: 'drop', cost: 30, cd: 9, dmg: 44, col: 0xff6a4a, r: 7, text: 'A burning flower opens under your target.' },
  lampwall: { n: 'Sun Barrier', type: 'ward', cost: 24, cd: 11, dmg: 46, col: 0xffe39a, text: 'A shell of light that soaks up blows.' },
  glasspanes: { n: 'Solar Shards', type: 'volley', cost: 22, cd: 6, dmg: 9, col: 0xfff2c4, k: 6, text: 'Six shards of light that chase their mark.' },
  daybreaker: { n: 'Sunbreaker Beam', type: 'beam', cost: 36, cd: 8, dmg: 9.4, col: 0xffe27a, w: 1.5, text: 'Everything the sun has, in one direction.' },
  gravline: { n: 'Void Cannon', type: 'beam', cost: 36, cd: 8, dmg: 9.6, col: 0x8f5bff, w: 1.4, text: 'A beam as heavy as a hill.' },
  sinkhole: { n: 'Black Hole', type: 'well', cost: 32, cd: 11, dmg: 7, col: 0x5a37d8, r: 10, text: 'Drags everybody in and grinds them down.' },
  fallenstar: { n: 'Dark Star', type: 'drop', cost: 34, cd: 10, dmg: 52, col: 0xb79bff, r: 8, text: 'Calls a dead star down on them.' },
  needles: { n: 'Night Needles', type: 'volley', cost: 20, cd: 5, dmg: 7, col: 0xff5ab8, k: 8, text: 'Eight dark blades that turn in the air.' },
  swap: { n: 'Shadow Step', type: 'blink', cost: 18, cd: 6, dmg: 24, col: 0xd84a9a, text: 'Vanish, and appear behind them.' },
  inklash: { n: 'Shadow Beam', type: 'beam', cost: 30, cd: 6.5, dmg: 8.2, col: 0xe0408a, w: .9, text: 'Fast, and hard to shake off.' },
  toll: { n: 'Titan Slam', type: 'burst', cost: 28, cd: 8, dmg: 32, col: 0x7fe08a, r: 11, text: 'Hits the ground so hard it hits back.' },
  knell: { n: 'Grave Cannon', type: 'beam', cost: 34, cd: 7.5, dmg: 9, col: 0x5fd07a, w: 1.6, text: 'A wide green beam that does not hurry.' },
  gravehook: { n: 'Chain of the Dead', type: 'pull', cost: 16, cd: 6, dmg: 16, col: 0x9fe8a8, text: 'Hooks a foe and drags them over.' },
  // learned from shrines, lessons and wardens; anyone can use these
  shardfan: { n: 'Ice Volley', type: 'volley', cost: 18, cd: 5, dmg: 8, col: 0x8fe0ff, k: 6, text: 'A spread of ice. Good while they are running.' },
  windhook: { n: 'Wind Pull', type: 'pull', cost: 16, cd: 6, dmg: 14, col: 0xc8fff0, text: 'Pulls a far foe into reach.' },
  mossmail: { n: 'Stone Skin', type: 'ward', cost: 22, cd: 12, dmg: 40, col: 0x8fd06a, text: 'Armour that soaks up blows for a while.' },
  tidefall: { n: 'Tidal Crash', type: 'drop', cost: 30, cd: 9, dmg: 42, col: 0x4aa8ff, r: 8, text: 'A piece of the sea, dropped from a height.' },
  springheart: { n: 'Healing Spring', type: 'heal', cost: 28, cd: 14, dmg: 30, col: 0x9ff0a0, text: 'Heals you and your friends.' },
  hailstep: { n: 'Frost Slide', type: 'dash', cost: 16, cd: 5, dmg: 22, col: 0xbfe8ff, text: 'Slide in low on a sheet of ice.' },
  quakefall: { n: 'Earthbreaker', type: 'burst', cost: 32, cd: 9, dmg: 42, col: 0xd8a060, r: 12, text: 'Brakk\'s own slam. The ground does the hitting.' },
  mothdust: { n: 'Frozen Field', type: 'well', cost: 30, cd: 12, dmg: 8, col: 0xffd6f2, r: 11, text: 'Syla\'s snow: slows and bites everyone inside.' },
  crownfire: { n: 'Empress Ray', type: 'beam', cost: 40, cd: 9, dmg: 11.5, col: 0xffffff, w: 1.9, text: 'Zhula kept this for herself. Not any more.' },
  meteorrush: { n: 'Meteor Rush', type: 'dash', cost: 22, cd: 6, dmg: 40, col: 0xff7a4a, text: 'Golgor\'s charge. Nothing in the way stays in the way.' },
  cometrain: { n: 'Comet Rain', type: 'rain', cost: 38, cd: 13, dmg: 24, col: 0xffa860, r: 5, k: 7, text: 'Seven comets. Aiming is optional.' },
  sunorb: { n: 'Giant Sun Orb', type: 'orb', cost: 42, cd: 14, dmg: 92, col: 0xffd060, r: 9, text: 'Slow, huge and very hard to argue with.' },
  bonecrush: { n: 'Dark Moon Orb', type: 'orb', cost: 40, cd: 13, dmg: 84, col: 0x9060ff, r: 9, text: 'Throw the moon at them.' },
  warpaint: { n: 'Battle Trance', type: 'rage', cost: 30, cd: 18, dmg: 0, col: 0xff5050, text: 'Hit a quarter harder for eight seconds.' },
  icelance: { n: 'Glacier Ray', type: 'beam', cost: 33, cd: 7, dmg: 9, col: 0x9fe8ff, w: 1.1, text: 'A beam of winter.' },
  galeblades: { n: 'Gale Blades', type: 'volley', cost: 24, cd: 6, dmg: 9, col: 0xa0ffd0, k: 9, text: 'Nine cuts of wind.' },
  thornwell: { n: 'Thorn Garden', type: 'well', cost: 30, cd: 12, dmg: 8, col: 0x80d050, r: 10, text: 'The ground grabs back.' },
  leapstrike: { n: 'Falcon Strike', type: 'dash', cost: 20, cd: 5.5, dmg: 32, col: 0xffe0a0, text: 'One leap, one hit.' },
  halofall: { n: 'Judgement', type: 'rain', cost: 40, cd: 13, dmg: 30, col: 0xfff0b0, r: 5.5, k: 7, text: 'Auriel\'s own. Light falls like hail.' },
  hellgate: { n: 'Hell Gate', type: 'well', cost: 36, cd: 13, dmg: 13, col: 0xff4020, r: 12, text: 'Mordane opens the floor.' },
  warcry: { n: 'War Cry', type: 'burst', cost: 34, cd: 9, dmg: 50, col: 0xff3a50, r: 11, text: 'Thane\'s shout. It breaks more than silence.' },
};
const LESSONS = ['shardfan', 'windhook', 'mossmail', 'tidefall', 'springheart', 'hailstep', 'cometrain', 'sunorb', 'warpaint', 'icelance', 'bonecrush', 'galeblades', 'thornwell', 'leapstrike'];

// Ten forms each. The sixth splits: Light or Dark path. The tenth burns energy while it lasts.
const FORM = [1, 3, 6, 9, 12, 15, 18, 21, 25, 29].map((lvl, i) => ({ lvl, pow: 1 + i * .115, spd: 1 + i * .026, size: 1 + i * .016, drain: i === 9 ? 4.5 : 0 })), TOP = 9, SPLIT = 5;
const FIGHTERS = {
  ren: {
    n: 'Ren Raiko', side: 'light', title: 'The Storm Fist', col: 0x3fd8ff,
    text: 'Fastest hands on the island. Trains in thunderstorms because the quiet bores him.', perk: 'Rolling Thunder: every hit in a row adds power, up to a fifth more.',
    moves: ['stormlance', 'thunderstep'], teach: 'squall', forms: [
      { n: 'Ren Raiko', c: 0x3fd8ff },
      { n: 'Thunder Aura', c: 0x50e8ff },
      { n: 'Live Wire', c: 0xffe04a },
      { n: 'Wind Dancer', c: 0x7affe0 },
      { n: 'Thunder Drake', c: 0x58ffb0 },
      { light: { n: 'White Tempest', c: 0xcfeeff }, dark: { n: 'Black Tempest', c: 0xff4058 } },
      { n: 'Skybreaker', c: 0x8fc8ff },
      { n: 'Cyclone Lord', c: 0x90ffd0 },
      { n: 'Living Lightning', c: 0xb8f0ff },
      { n: 'Storm Emperor', c: 0x9c80ff },
    ],
  },
  mika: {
    n: 'Mika Homura', side: 'light', title: 'The Blazing Heart', col: 0xff7a2c,
    text: 'Keeps her village warm and her enemies warmer.', perk: 'Burning Will: hits harder the more hurt she is.',
    moves: ['cinderline', 'mend'], teach: 'ashbloom', forms: [
      { n: 'Mika Homura', c: 0xff7a2c },
      { n: 'Ember Aura', c: 0xff9040 },
      { n: 'Wildfire', c: 0xff6a20 },
      { n: 'Fox Fire', c: 0x80ffc0 },
      { n: 'Magma Knight', c: 0xff5a18 },
      { light: { n: 'Phoenix Flame', c: 0xffb048 }, dark: { n: 'Hellfire', c: 0xff2c20 } },
      { n: 'Blue Blaze', c: 0x50a8ff },
      { n: 'Volcano Heart', c: 0xff6a18 },
      { n: 'Solar Dancer', c: 0xffd070 },
      { n: 'Inferno Queen', c: 0xff8a30 },
    ],
  },
  garan: {
    n: 'Garan Sol', side: 'light', title: 'The Sun Breaker', col: 0xffc83a,
    text: 'Old master of the Sun Temple. Retired twice. Bad at it.', perk: 'Steady Hands: twice as long to time a perfect guard.',
    moves: ['lampwall', 'glasspanes'], teach: 'daybreaker', forms: [
      { n: 'Garan Sol', c: 0xffc83a },
      { n: 'Dawn Aura', c: 0xffd860 },
      { n: 'Iron Monk', c: 0xff9a40 },
      { n: 'Lion of the Sun', c: 0xffb040 },
      { n: 'Bronze Colossus', c: 0x7affd8 },
      { light: { n: 'Golden Titan', c: 0xffe070 }, dark: { n: 'Eclipse Titan', c: 0xff7a20 } },
      { n: 'Six-Armed Saint', c: 0xff9ae0 },
      { n: 'Solar Forge', c: 0xff8a28 },
      { n: 'White Noon', c: 0xfff2d0 },
      { n: 'Sun Incarnate', c: 0xffc040 },
    ],
  },
  kage: {
    n: 'Kage Vorn', side: 'dark', title: 'The Fallen King', col: 0x8f5bff,
    text: 'Lost his throne in one night. Has spent ten years planning the next one.', perk: 'Crushing Presence: anyone he hits is slowed.',
    moves: ['gravline', 'sinkhole'], teach: 'fallenstar', forms: [
      { n: 'Kage Vorn', c: 0x8f5bff },
      { n: 'Void Aura', c: 0x9c60ff },
      { n: 'Crownless', c: 0xb050ff },
      { n: 'Raven King', c: 0xa0a0ff },
      { n: 'Black Knight', c: 0xff3040 },
      { light: { n: 'Redeemed King', c: 0xffe8a0 }, dark: { n: 'Abyss King', c: 0xb040ff } },
      { n: 'Bone Monarch', c: 0x70ffb0 },
      { n: 'Star Eater', c: 0xc8b8ff },
      { n: 'Void Walker', c: 0x7a30ff },
      { n: 'Void Emperor', c: 0xc070ff },
    ],
  },
  rin: {
    n: 'Rin Kurogane', side: 'dark', title: 'The Shadow Blade', col: 0xff4fa3,
    text: 'You will not see her twice. Most people do not see her once.', perk: 'Stolen Arts: beating a fighter teaches her one of their moves.',
    moves: ['needles', 'swap'], teach: 'inklash', forms: [
      { n: 'Rin Kurogane', c: 0xff4fa3 },
      { n: 'Shadow Aura', c: 0xff70b8 },
      { n: 'Silent Step', c: 0xa0d8ff },
      { n: 'Crimson Ronin', c: 0xff4030 },
      { n: 'Viper', c: 0xb8ff50 },
      { light: { n: 'Moonlit Blade', c: 0xd8e4ff }, dark: { n: 'Demon Blade', c: 0xff3050 } },
      { n: 'Thousand Blades', c: 0xff90c8 },
      { n: 'Phantom', c: 0xa8e8ff },
      { n: 'Blood Moon', c: 0xe02838 },
      { n: 'Night Itself', c: 0xff90e0 },
    ],
  },
  drogan: {
    n: 'Drogan Thul', side: 'dark', title: 'The Grave Titan', col: 0x6fe05a,
    text: 'Buried three times. Came back angrier each time.', perk: 'Aftershock: his bursts reach a third farther.',
    moves: ['toll', 'gravehook'], teach: 'knell', forms: [
      { n: 'Drogan Thul', c: 0x6fe05a },
      { n: 'Grave Aura', c: 0x70f070 },
      { n: 'Chainbreaker', c: 0xff8030 },
      { n: 'Moss Giant', c: 0xb0e050 },
      { n: 'Iron Coffin', c: 0x40e0b8 },
      { light: { n: 'Stone Guardian', c: 0x90e0ff }, dark: { n: 'Bone Titan', c: 0xf0e0b0 } },
      { n: 'Skull Warlord', c: 0xff5030 },
      { n: 'Plague Dragon', c: 0xb8f030 },
      { n: 'Soulfire Golem', c: 0x40ff90 },
      { n: 'World Ender', c: 0x90ff60 },
    ],
  },
};
const IDS = Object.keys(FIGHTERS), idsOf = s => IDS.filter(i => FIGHTERS[i].side === s);
const formOf = (id, f, path) => { const n = FIGHTERS[id].forms[f]; return n.n ? n : n[path || FIGHTERS[id].side]; }, formName = (id, f, path) => formOf(id, f, path).n;

const WARDENS = [ // the villains of the story, in order. Each one changes form when nearly beaten.
  { id: 'brakk', n: 'Brakk the Raider King', at: 75, lvl: 3, hp: 1000, big: 1.3, far: 4, moves: ['quakefall', 'windhook'], gift: 'quakefall', say: 'The raiders have a king. He is holding court in the red canyon.', rage: 'Raider King Unleashed', pos: [175, -140], col: 0xff8a3a },
  { id: 'syla', n: 'Syla of the White North', at: 160, lvl: 7, hp: 2600, big: 1.15, far: 15, moves: ['shardfan', 'hailstep', 'tidefall'], gift: 'mothdust', say: 'Snow is falling the wrong way on Frostpeak.', rage: 'Frozen Heart Syla', pos: [-150, -140], col: 0x7fe0ff },
  { id: 'golgor', n: 'Iron Golgor', at: 355, lvl: 14, hp: 6000, big: 1.6, far: 5, moves: ['toll', 'gravehook', 'fallenstar'], gift: 'meteorrush', say: 'Something made of iron has climbed out of the crater.', rage: 'Golgor Overload', pos: [0, 160], col: 0xff6a3a },
  { id: 'thane', n: 'Warlord Thane', at: 455, lvl: 18, hp: 9500, big: 1.35, far: 5, moves: ['meteorrush', 'cinderline', 'squall', 'ashbloom'], gift: 'warcry', say: 'The Warlord is burning his way through the Great Forest.', rage: 'Blood-Red Thane', pos: [-170, 165], col: 0xff3048 },
  { id: 'zhula', n: 'Empress Zhula', at: 670, lvl: 26, hp: 17000, big: 1.35, far: 12, moves: ['crownfire', 'mothdust', 'needles', 'fallenstar', 'thunderstep'], gift: 'crownfire', say: 'The one they all answered to is standing on the Crown.', rage: 'Zhula, Final Form', pos: [0, 0], col: 0xd08aff },
];
const GUARDS = [ // these two never leave home. You have to go through a gate to find them.
  { id: 'auriel', n: 'Auriel, Keeper of the Sky', at: 0, lvl: 20, hp: 9500, big: 1.35, far: 13, moves: ['halofall', 'glasspanes', 'daybreaker', 'mend'], gift: 'halofall', rage: 'Auriel Unveiled', pos: [0, -2400], col: 0xffe8a0 },
  { id: 'mordane', n: 'Mordane, Lord of the Deep', at: 0, lvl: 22, hp: 11500, big: 1.6, far: 5, moves: ['hellgate', 'meteorrush', 'ashbloom', 'toll'], gift: 'hellgate', rage: 'Mordane Unchained', pos: [0, 2400], col: 0xff6020 },
];
const BOSS = { ...Object.fromEntries([...WARDENS, ...GUARDS].map(w => [w.id, w])), merchant: { col: 0xffd080 }, villager: { col: 0 } };
const SLOTLV = [1, 3, 8, 13], ULTFORM = 4; // level that opens each spell slot, and the form (counting from 0) that wakes the ultimate
const FINAL_AT = 900, MAXLVL = 30, CUPS = [225, 545], needXp = l => 80 + 66 * l;
const SHRINES = [
  { n: 'Shrine of Ice', x: -178, z: -178, y: 63, mv: 'shardfan' }, { n: 'Shrine of Wind', x: 175, z: -175, y: 40, mv: 'windhook' },
  { n: 'Shrine of Stone', x: -178, z: 178, y: 13, mv: 'mossmail' }, { n: 'Shrine of the Sea', x: 178, z: 178, y: 5, mv: 'tidefall' },
];
const GATES = [ // step in, come out at the other end
  { realm: 'earth', x: -62, z: -78, to: [0, -2342], col: 0xbfe8ff, n: 'Sky Gate' }, { realm: 'earth', x: 62, z: 82, to: [0, 2345], col: 0xff5a30, n: 'Deep Gate' },
  { realm: 'sky', x: 0, z: -2334, to: [-62, -70], col: 0xffd890, n: 'Way home' }, { realm: 'deep', x: 0, z: 2337, to: [62, 90], col: 0xffd890, n: 'Way home' },
], GATE_LVL = 8;
const SHOPS = [{ x: -232, z: 13, ry: 3.14 }, { x: 232, z: 13, ry: 3.14 }, { x: 22, z: -150, ry: 3.6 }];
const CHESTS = [[-178, -150], [-120, -190], [-215, -205], [128, -150], [218, -140], [150, -222], [118, -205], [190, -118], [-215, 150], [-140, 215], [-185, 225], [215, 200], [150, 215], [200, 140], [0, 172], [-24, 206], [-140, 40], [140, -40], [-60, 120], [60, -110], [300, 20], [-300, -20], [40, -2400], [-42, -2420], [0, -2458], [60, 2420], [-64, 2385], [0, 2470]];
const GEAR = { // three can be worn at once
  bands: { n: 'Weighted Bands', cost: 120, text: 'Learn a quarter faster.' }, boots: { n: 'Swift Boots', cost: 110, text: 'Run a tenth faster.' }, gloves: { n: 'Iron Gloves', cost: 180, text: 'Hit a tenth harder.' }, belt: { n: 'Titan Belt', cost: 160, text: 'A fifth more health.' }, ring: { n: 'Focus Ring', cost: 140, text: 'Energy comes back twice as fast.' }, fang: { n: 'Fang Charm', cost: 200, text: 'Drink back a little of every hit.' }, shell: { n: 'Guardian Shell', cost: 190, text: 'Take an eighth less from every hit.' },
}, FLASK = 45, SCROLL = 350;
const HOME = { light: [-245, 0], dark: [245, 0] };

// Two forms of every fighter cannot simply be reached. Their power lives inside something else: find it, wear it down, drink it in.
const HUNT = {
  ren: { 4: { n: 'Storm Drakes', kind: 'dragon', tint: 0x50ffb0, at: [-108, -205], place: 'the Storm Shelf, north on Frostpeak' }, 7: { n: 'Gale Totems', kind: 'mask', tint: 0x90ffd0, at: [236, -62], place: 'the Great Ribs in the red canyon' } },
  mika: { 4: { n: 'Magma Fiends', kind: 'demon', tint: 0xff6a20, at: [-14, 186], place: 'the crater floor' }, 7: { n: 'Furnace Ogres', kind: 'ogre', tint: 0xff7a30, at: [18, 212], place: 'the far side of the crater' } },
  garan: { 4: { n: 'Bronze Horns', kind: 'bull', tint: 0xffa040, at: [-96, -96], place: 'the northern meadow' }, 7: { n: 'Forge Ogres', kind: 'ogre', tint: 0xffa030, at: [-106, 66], place: 'the old forge field' } },
  kage: { 4: { n: 'Oathless Knights', kind: 'skeleton', tint: 0x9090b0, at: [116, -78], place: 'the traitors\' field' }, 7: { n: 'Fallen Lights', kind: 'ghost', tint: 0xc8b8ff, at: [180, 146], place: 'the drowned colonnade' } },
  rin: { 4: { n: 'Jade Weavers', kind: 'spider', tint: 0x90ff40, at: [-184, 132], place: 'the deep forest' }, 7: { n: 'Pale Souls', kind: 'ghost', tint: 0xa8e8ff, at: [116, 182], place: 'the edge of the mire' } },
  drogan: { 4: { n: 'Rust Giants', kind: 'yeti', tint: 0x60c0a0, at: [112, -172], place: 'the iron gulch' }, 7: { n: 'Plague Wyrms', kind: 'dragon', tint: 0xb8f030, at: [206, 214], place: 'the rotten shore' } },
}, HUNT_N = 2;
