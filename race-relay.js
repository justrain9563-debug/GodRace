// Raceway Realm online relay, mounted at /race/relay on the hub server.
// Ported from the original Raceway server.js: a host opens a room with a five-letter
// code and guests join it. Messages start with 'u' if they may be dropped when a
// connection is slow and 'r' if not. The host prefixes who each one is for ('*' = all).
import { WebSocketServer } from 'ws';

const rooms = new Map();
const MAX_ROOMS = 400, MAX_GUESTS = 8;
export const raceWss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, perMessageDeflate: false });

const pass = (ws, droppable, s) => {
  if (!ws || ws.readyState !== 1) return;
  if (droppable && ws.bufferedAmount > 48 * 1024) return;
  if (ws.bufferedAmount > 4 * 1024 * 1024) return ws.terminate();
  ws.send(s);
};

/** Returns true if it took the upgrade. */
export function handleRaceUpgrade(q, sock, head) {
  let u, from;
  try { u = new URL(q.url, 'http://x'); from = new URL(q.headers.origin || 'http://none').host; } catch { return false; }
  if (u.pathname !== '/race/relay') return false;
  if (from !== (q.headers['x-forwarded-host'] || q.headers.host)) { sock.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); sock.destroy(); return true; }
  raceWss.handleUpgrade(q, sock, head, (ws) => hello(ws, u.searchParams));
  return true;
}

function hello(ws, q) {
  const code = String(q.get('code') || '').toUpperCase();
  const bye = (s) => { ws.send('!' + s); ws.close(); };
  ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  let n = 0, t0 = Date.now();
  const busy = () => { const t = Date.now(); if (t - t0 > 1000) { t0 = t; n = 0; } return ++n > 400; };
  if (!/^[A-Z0-9]{5}$/.test(code)) return bye('bad');
  if (q.get('as') === 'host') {
    if (rooms.has(code)) return bye('taken');
    if (rooms.size >= MAX_ROOMS) return bye('busy');
    const room = { host: ws, guests: new Map(), seq: 0 };
    rooms.set(code, room); ws.send('!ok');
    ws.on('message', (b, bin) => {
      if (bin || busy()) return;
      const s = b.toString(), i = s.indexOf('|'); if (i < 2) return;
      const d = s[0] === 'u', to = s.slice(1, i), body = s.slice(i + 1);
      if (to[0] === '*') { for (const [id, g] of room.guests) if (id !== to.slice(1)) pass(g, d, body); }
      else if (to[0] === '-') { const g = room.guests.get(to.slice(1)); if (g) g.close(); }
      else pass(room.guests.get(to), d, body);
    });
    ws.on('close', () => { rooms.delete(code); for (const g of room.guests.values()) g.close(4001, 'host left'); });
  } else {
    const room = rooms.get(code); if (!room) return bye('none');
    if (room.guests.size >= MAX_GUESTS) return bye('full');
    const id = 'p' + (++room.seq); room.guests.set(id, ws); ws.send('!ok'); pass(room.host, false, '+' + id);
    ws.on('message', (b, bin) => { if (bin || busy()) return; const s = b.toString(); if (s.length > 1) pass(room.host, s[0] === 'u', id + '|' + s.slice(1)); });
    ws.on('close', () => { room.guests.delete(id); pass(room.host, false, '-' + id); });
  }
}
setInterval(() => { for (const ws of raceWss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000).unref();
