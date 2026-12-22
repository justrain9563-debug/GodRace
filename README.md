# Couch Coop

Browser games to play together, on one screen or online. The front page lists them all.

- **Raceway Realm** (`/race/`): medieval kart racing with cups, split screen, online lobbies, the Hand of God, and Free Roam with the city of Kingsgate.
- **Outbreak** (`/zombies.html`): zombie survival, solo, co-op, or against a Commander on a phone.
- **Epoch** (`/epoch/`)

Keyboard and Xbox, PlayStation or Switch style controllers work in Raceway Realm.

## Run it

Needs Node.js 18 or newer.

```
npm install
npm start
```

Then open http://localhost:3000. Set `PORT` to use another port.

## Render

A Web Service (not a Static Site). Build command `npm install`, start command `node server.js`, health check `/api/health`. The free plan sleeps when nobody is playing and takes about a minute to wake.

One server does everything: the pages, Raceway's online relay at `/race/relay`, and Outbreak's rooms.