# Raceway Realm

A 3D medieval kart racer that runs in the browser. Twenty riders (six to unlock by winning cups), twelve carts and bikes and a secret truck, six cups, twenty-four maps, forty-seven power-ups plus one for each rider, online lobbies, and a giant Hand of God that throws things at the riders.

## Play

Open `index.html`, or run the small server, which is needed for online play:

```
npm install
npm start
```

- **Render:** New > Web Service (not Static Site), pick this repo. Build command `npm install`, start command `node server.js`. The free plan works, but it goes to sleep when nobody is playing and takes about a minute to wake.
- **Static hosts** (GitHub Pages and so on) run everything except dependable online play.

## Controls

| Riding | |
|---|---|
| Arrows or WASD | Drive |
| Space | Hop, hold while steering to drift |
| E | Use power-up (hold down/S to send it back) |
| R | Look behind |

| The Hand of God | |
|---|---|
| Mouse | Move the hand |
| Click or Space | Hold to summon, let go to throw |
| WASD, Tab, F | Look around, follow a rider, stop following |
| 1 to 0, -, = | Choose a spell |
| T, U | Rise in rank, strengthen a spell |

## The roads

Every map has its own shape: figures of eight, a star, a heart, a trefoil, spirals and switchbacks. They climb, drop, bank up walls, roll right over, and dive through water, lava, swamp and soup. Crest a hill fast enough and you leave the ground. Some go underground, where the Hand cannot reach, and some stop at a cliff, where a cannon fires you across the canyon.

There are five speeds. The last, Insane, starts at twice the pace and climbs to three times by the final lap.

## Free roam

Every map joined into one realm. Upgrade the cart from slow to ferocious, then be reborn and do it again, faster.

- **The Ballad**: drifts, tricks, near misses and smashed fences build one song with a multiplier. Ride on without a crash and it pays.
- **The King's Trials**: a speed gate, a leap, a drift or a timed dash on every road, with up to three stars.
- **The Great Houses**: beat four riders in each land and it flies your colours. Then face the King's Champion.
- **The Hue and Cry**: five levels of trouble with the Watch, up to barricades and a war wagon.
- **The Raceway Crier** (`gazette.js`): a full-screen front page spins in after every race and whenever something big happens. Win six different roads, in free roam or a single race, and it asks if you are the next Godracer. That opens the Grand Tourney on the main menu.
- **The last fight** (`last.js`): finish the Sunwheel, take a golden part, and the Hand of God comes for it. World's End, alone: three relics load the ballista, five bolts bring it down, and it has your five hearts to take. Beating it is the only way to be reborn.
- **Freight caravans** (`freight.js`): fast travel. Two freight stops in every land and one outside Kingsgate, marked ▣ on the map. Drive up the ramp, choose a stop you have been to, and the wagon carries your cart along the real roads. Hold B on a controller, or Space, to skip. The farthest stop costs 80 coins, rising to 150 for a rider with 3,000 or more. Nearer stops cost less, never under 10 (`FARE`). The map screen no longer moves you.
- **Four rides, one set of parts** (`mountOf` in `models.js`, `buildCar` in `roam.js`): the Cart, the Bike, the Oddity and the Truck all take every upgrade. Each part is placed by measuring the body it goes on. Each ride also has one of its own (`OWNUP`): Leaf Springs, Swan Fairing, Silver Service or Cargo Crates. Golden parts go on whichever ride you choose.
- **Number Nine** (`freight.js`): a secret mission. After three freight rides, ask a clerk about her. Keep up with her at night and the Truck is yours to choose from your next rebirth.
- **Drift and rockets**, a shelf at every wheelwright. Drift Rudders (5 levels) make a slide swing out less and hold its line. Quick Fuse (5) fills drift boosts faster. Rocket Chambers (3) add a fourth, fifth and sixth boost. Hotter Boosts now also makes drift boosts last longer in races.
- **Race maps match the realm** (`realmSites` in `realms.js`): cups and single races use the same roads as free roam, and the same landmarks, temples, arenas, yards, freight stops and trophy hall stand beside them.
- **Unlocking parts** (`PLANS` in `roam.js`): parts have to be won. Each road teaches the wheelwrights one or two more levels, and then any yard fits them for coins. A second and third win on the same road, against quicker rivals, pay more and make those parts cheaper.
- **Arenas** (`fair.js`): three walled rings with Steal the Crown, Hot Turnip, and the Watch and the Thief. One rider against the locals, or two riders. Every cart is as quick as the next in there.
- **The caravan** (`fair.js`): guard four wagons across several lands from bandits, a storm and a troll. Paid by the wagon, half as much again if all four arrive.
- **Stampedes** (`fair.js`): weave through the herd, then drive it back to its pen.
- **Torn drawings** (`fair.js`): three scraps make a sketch of a real place, drawn from the exact spot where something is buried. No marker.
- **The Trophy Hall** (`fair.js`): Old Tobias, in the home village, gives it to you once you have won three roads and fetched back his stolen cup. It remembers everything through a rebirth.
- **Spare parts**: hidden, won and earned. Each makes the cart 2% faster.
- **Guild work**: coachman, physician, beast hauler and royal post, each with ranks.
- **The Sunwheel**: the main quest. Eleven people in eleven lands, every road race, eleven spokes, and Morwen at the end of it.
- **Golden parts** (`gold.js`): finish the Sunwheel and the vault under the Great Temple opens. Take one of five parts: wheels, engine, boosters, body or wings. It is always at its best level, has a power of its own and stays through every rebirth. The story starts again after a rebirth, so all five take five times through.
- **The tracker**: the small box on the left shows what is happening now, and the next step of the main quest.
- **Opening tour** (`opening` in `roam.js`): plays once for each save and explains the game. Replay it from the pause menu, `Show me how it works`.
- **Story scenes** (`TOLD` and the `...Scene` functions in `saga.js`): each chapter has a meeting, Morwen half way, the temple lighting up and the spoke. With two players they are shown as talks.
- **Catching**: a target you hit speeds away (`bolt` in `roam.js`) and cannot be hit again until it has got clear.
- **Temples**: one in each land and the Great Temple in Kingsgate. Drive in for blessings, and shelter from the Watch.
- **The King's Gaol**: get caught and the Watch takes 30 to 80% of your purse, more the further out and the more trouble you made. Serve your time or break out.
- **The King's Tournament** (`court.js`): once you have won four roads, a herald rides up and tells you it has been called. Ride to the royal box at the palace within twelve minutes. Eight riders, three races, a golden laurel for the winner. Riders you have beaten come back faster.
- **Companions** (`court.js`): a dog, an owl and a baby dragon, each with its own secret quest. No map marks them; villagers drop hints. They level up as you ride and stay through a rebirth. Change companion from the pause menu.
- **Music and sound** (`audio.js`): rock, surf, metal, disco and punk. Each land, the city, temples, the gaol, chases and night have their own songs.
- **Looks**: the wheelwright also sells paint, wheel styles, flags, hats, horns and trails.
- **Misfortunes**: boulders, bees, whirlwinds, falling stones, ambushes and trolls.

## Online

One player opens a lobby and shares the code or invite link. From the Couch Coop main screen, give a seat to **Online friend**, or type a friend's code under **Got a code from a friend?**

**Free roam together** (`party.js`): open a room from the online lobby or from the pause menu, `Play with friends`. Everybody rides their own cart on their own screen and keeps their own progress. You see each other on the road and on the map, call out with T or D-pad down, and race each other from any gate. The host has to ride in shared races, because the host's game runs the rivals. Traffic, errands, events and arenas are not shared.
 Everything passes through `server.js`, so players never connect to each other and home routers do not get in the way.

Without the server, players connect directly (WebRTC, introduced by the free public PeerJS service). That often fails between different homes, and lets people in a lobby see each other's IP address.

## Credits

3D models by [Kay Lousberg](https://kaylousberg.com) (KayKit), CC0. Sea creatures, coral, seaweed, crystals and the wreck by Quaternius, Kenney, MiniPoly, Mohabins and iPoly3D, all CC0, from [Poly Pizza](https://poly.pizza). Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both MIT. Fonts from Google Fonts.

Music by Komiku and Loyalty Freak Music, CC0. Sound effects are mixed from CC0 recordings. Songs, packs and links are in [music/CREDITS.md](music/CREDITS.md).

## Ways to play
- **Grand Tourney, Single Race, Time Trial**: alone, against the game.
- **Two Players**: split screen. Race each other, or one rides while the other is the Hand. Keyboard, mouse and controllers all work.
- **Play Online**: online lobby with a code.
- **Defy the Hand**: a points duel against a computer Hand of God.
- **Be the Hand of God**: you are the hand.
- **Hold the Road**: tower defence. Build, then stop eight rounds of riders reaching the line.

**The Outfitter**: coins from every race buy hats, paint, wheels, flags, horns and trails.
