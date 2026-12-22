# Raceway Realm

A 3D medieval kart racer that runs in the browser. Twenty riders (six to unlock by winning cups), twelve carts and bikes, six cups, twenty-four maps, forty-seven power-ups plus one for each rider, online lobbies, and a giant Hand of God that throws things at the riders.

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

## Online

One player opens a lobby and shares the code or invite link. Everything passes through `server.js`, so players never connect to each other and home routers do not get in the way.

Without the server, players connect directly (WebRTC, introduced by the free public PeerJS service). That often fails between different homes, and lets people in a lobby see each other's IP address.

## Credits

3D models by [Kay Lousberg](https://kaylousberg.com) (KayKit), CC0. Sea creatures, coral, seaweed, crystals and the wreck by Quaternius, Kenney, MiniPoly, Mohabins and iPoly3D, all CC0, from [Poly Pizza](https://poly.pizza). Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both MIT. Fonts from Google Fonts.

Music by [Komiku](https://loyaltyfreakmusic.com), CC0: [Incredible Kart Game](https://archive.org/details/komiku-incredible-kart-game) and [Poupi's Incredible Adventures](https://archive.org/details/Komiku-Poupis_incredible_adventures), both from the Internet Archive.

## Ways to play
- **Grand Tourney, Single Race, Time Trial**: alone, against the game.
- **Two Players**: split screen. Race each other, or one rides while the other is the Hand. Keyboard, mouse and controllers all work.
- **Play Online**: online lobby with a code.
- **Defy the Hand**: a points duel against a computer Hand of God.
- **Be the Hand of God**: you are the hand.
- **Hold the Road**: tower defence. Build, then stop eight rounds of riders reaching the line.

**The Outfitter**: coins from every race buy hats, paint, wheels, flags, horns and trails.
