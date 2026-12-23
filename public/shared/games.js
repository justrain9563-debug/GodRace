// ============================================================================
// shared/games.js — the Coop Couch shelf. To add a game: put its folder in
// /public, add an entry here, a box picture shared/art/box_<id>.jpg (480 x 640), and a
// `.t-<id>` title font in hub.css.
//   shots     pictures the TV shows    spine  colour of the box's side
//   local     how many players can share this screen
//   fits()    one line about how the current couch will play it
//   controls  device ('kbm' | 'pad' | 'phone') -> [action, keys]
// The game reads the couch from localStorage 'arcade_setup' and ?players=N.
// ============================================================================
export const GAMES = [
  {
    id: 'zombies',
    title: 'OUTBREAK<em>:</em> OVERLORD',
    shots: ['shared/art/tv_zombies.jpg'], spine: '#5e130d',
    tag: 'Hold out against the horde. A friend on a phone can run it.',
    url: '/zombies.html',
    local: 4,
    playLabel: 'DEPLOY',
    fits(local, ps) {
      const phone = ps.some((p) => p.device === 'phone');
      const base = local <= 1 ? 'One survivor, full screen.' : `${local} survivors. Survivor 2 plays in a second window for now (split screen isn't built yet).`;
      const net = ps.some((p) => p.device === 'net');
      return `${base}${phone ? ' The phone player is the Commander.' : ''}${net ? ' One online friend can be Survivor 2: send them the co-op link from the game lobby.' : ''}`;
    },
    overWarn: () => '',
    controls: {
      kbm: [['Move · sprint', 'W A S D · Shift'], ['Look · aim · fire', 'Mouse · RMB · LMB'], ['Jump · crouch/slide', 'Space · C'], ['Reload · knife', 'R · V'], ['Buy / use · hold to rebuild', 'E'], ['Frag · tactical', 'G · Q'], ['Swap weapon', '1 2 3 / wheel'], ['Flashlight · pause', 'L · Esc']],
      pad: [['Move · look', 'Left stick · right stick'], ['Aim · fire', 'LT · RT'], ['Jump · crouch/slide', 'A · B'], ['Reload / buy (hold: rebuild)', 'X'], ['Swap weapon', 'Y'], ['Frag · tactical', 'RB · LB'], ['Sprint · knife', 'Click L-stick · R-stick'], ['Flashlight · pause', 'D-Up · Start'], ['In menus', 'D-pad moves, A selects, B back']],
      phone: [['Be the Commander', 'Scan the QR code in the game lobby'], ['Spawn · trap', 'Pick from the bar, tap the map'], ['Abilities', 'Right-hand rail'], ['Pan · zoom', 'Drag · pinch']],
      net: [['Be Survivor 2', 'Open the co-op link from the game lobby']],
    },
  },
  {
    id: 'race',
    title: 'Raceway Realm',
    shots: ['shared/art/tv_race.jpg', 'race/img/dragonmaw.jpg', 'race/img/skycitadel.jpg', 'race/img/fairday.jpg', 'race/img/frostpeak.jpg'], spine: '#6d2018',
    tag: 'Medieval kart racing, with a giant Hand of God in the sky.',
    url: '/race/index.html',
    local: 2,
    online: true, // opens a room straight away if anyone on the couch is an online friend
    playLabel: 'Ride Out',
    fits(local, ps) {
      const phone = ps.some((p) => p.device === 'phone');
      const base = local <= 1 ? 'One rider, full screen.' : 'Two riders side by side. The game already knows who holds what.';
      if (ps.some((p) => p.device === 'net')) return `Everyone on their own full screen. Ride Out opens a room and gives you a link and a code to send. Ride free roam together, or race.${local > 1 ? ' Only one rider per computer when online.' : ''}`;
      return `${base}${phone ? ' Phones can\'t join a couch race.' : ''}`;
    },
    overWarn: (local) => `Raceway holds 2 riders on one screen. ${local === 3 ? 'Player 3 sits' : 'Players 3 and 4 sit'} this one out.`,
    controls: {
      kbm: [['Drive', 'Arrows / W A S D'], ['Hop · drift', 'Space (hold + steer)'], ['Use item', 'E'], ['Fire ballista', 'F'], ['Look behind', 'R'], ['Hand of God', 'Mouse, click to grab and throw']],
      pad: [['Steer', 'Left stick / D-pad'], ['Go · brake', 'RT or A · LT or B'], ['Drift', 'RB'], ['Use item', 'X or LB'], ['Fire ballista', 'Y'], ['Look behind', 'Click a stick'], ['Hand of God', 'Left stick moves, hold A to grab']],
      phone: [['Phones', 'Pick Online friend instead, for someone on another computer']],
      net: [['Join', 'Open the link you send, or type the code on this screen'], ['Controls', 'Their own keyboard or controller'], ['Free roam: call out to friends', 'T, or D-pad down'], ['Race together', 'At any gate: Call your friends to race here']],
    },
  },
  {
    id: 'epoch',
    title: 'Epoch Siege',
    shots: ['shared/art/tv_epoch.jpg', 'shared/art/tv_epoch2.jpg'], spine: '#3b2413',
    tag: 'Lead an empire through ten ages, then step into the boots of any soldier.',
    url: '/epoch/index.html',
    local: 1,
    playLabel: 'March to War',
    fits: (local) => (local <= 1 ? 'One commander against the computer, full screen.' : 'One commander for now. Player 1 plays against the computer.'),
    overWarn: (local) => `Epoch Siege is single player for now. ${local === 2 ? 'Player 2 sits' : 'The other players sit'} this one out.`,
    controls: {
      kbm: [['Select · box select', 'LMB · drag'], ['Move / attack / mine', 'RMB'], ['Move the view', 'W A S D / screen edge'], ['Turn · zoom', 'Q E · wheel'], ['Build and train', '1 to 9'], ['Possess a unit · return', 'F'], ['First person: strike · aim · ability', 'LMB · RMB · E'], ['Pause', 'Esc']],
      pad: [['Move the view · turn/zoom', 'Left stick · right stick'], ['Select · hold for a circle', 'A'], ['Move / attack / mine', 'X'], ['Pick · press console button', 'D-pad · RT'], ['Army · idle builder', 'RB · LB'], ['Possess a unit · return', 'Y'], ['First person: strike · aim · ability', 'RT · LT · X'], ['Pause', 'Start']],
      phone: [['Phones', "Can't join this one yet"]],
      net: [['Online friends', "Can't join this one yet"]],
    },
  },
  {
    id: 'halflight',
    title: 'Halflight',
    shots: ['halflight/art/title.jpg', 'shared/art/tv_halflight2.jpg', 'shared/art/tv_halflight3.jpg'], spine: '#2b1a55',
    tag: 'The sun broke in two. Pick Light or Dark, learn moves, take new forms and win the sky.',
    url: '/halflight/index.html',
    local: 2,
    playLabel: 'Choose a Side',
    fits: (local) => (local <= 1 ? 'One fighter, full screen. The computer plays the other five.' : 'Two fighters side by side, as allies or as rivals. The computer plays the rest.'),
    overWarn: (local) => `Halflight holds 2 fighters on one screen. ${local === 3 ? 'Player 3 sits' : 'Players 3 and 4 sit'} this one out.`,
    controls: {
      kbm: [['Move · look', 'W A S D · mouse'], ['Strike · guard', 'LMB · RMB'], ['Jump, again to leap', 'Space'], ['Dash · charge or absorb', 'Shift · Q'], ['Your spells · ultimate', '1 2 3 4 · V'], ['Transform · lock on', 'R · F'], ['Spells · Hall of Forms', 'Tab · T'], ['Healing flask', 'E'], ['Pause', 'Esc']],
      pad: [['Move · look', 'Left stick · right stick'], ['Strike · guard', 'X · LB'], ['Jump, again to leap', 'A'], ['Dash · charge or absorb', 'B · LT'], ['Your spells · ultimate', 'Hold RB + A B X Y · RT'], ['Transform · lock on', 'Y · click R-stick'], ['Spells · Hall of Forms', 'Back · D-pad down'], ['Healing flask', 'D-pad up'], ['Pause', 'Start']],
      phone: [['Phones', "Can't join this one yet"]],
      net: [['Online friends', "Can't join this one yet"]],
    },
  },
];
