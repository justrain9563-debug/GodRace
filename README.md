# Raceway Realm

A 3D medieval kart racer that runs in the browser. Fourteen riders, twelve carts and bikes, six cups, twenty-four maps, forty-one power-ups, online lobbies, and a giant Hand of God that throws things at the riders.

## Play

Open `index.html`, or host this folder as a static site. There is nothing to build.

- **Render:** New > Static Site, pick this repo, leave the build command empty, set the publish directory to `.`
- **GitHub Pages:** Settings > Pages > deploy from the `main` branch, root folder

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

## Online

One player opens a lobby and shares the code or invite link. Players connect directly to each other (WebRTC), introduced by the free public PeerJS server, so people in the same lobby could see each other's IP address.

## Credits

3D models by [Kay Lousberg](https://kaylousberg.com) (KayKit), CC0. Uses [three.js](https://threejs.org) and [PeerJS](https://peerjs.com), both MIT. Fonts from Google Fonts.