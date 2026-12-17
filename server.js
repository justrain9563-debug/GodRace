// Serves the game and passes messages between players in a lobby.
// Players talk to this server only, never to each other, so it works from behind any home router.
//   node server.js [port] [folder]
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { WebSocketServer } = require('ws');
const PORT = +process.env.PORT || +process.argv[2] || 8080, ROOT = path.resolve(process.argv[3] || __dirname), HOST = process.env.PORT ? '0.0.0.0' : '127.0.0.1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp3': 'audio/mpeg' }, HIDDEN = /(^|[\\/])(\.|node_modules|server\.js|package(-lock)?\.json|render\.yaml)/, zipped = new Map();

const server = http.createServer((q, r) => {
  const end = (c, t = '') => { r.writeHead(c, { 'Content-Type': 'text/plain' }); r.end(t); };
  if (q.method !== 'GET' && q.method !== 'HEAD') return end(405); let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch { return end(400); }
  if (p === '/relay') return end(200, 'relay'); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p), ext = path.extname(f).toLowerCase(); if (!f.startsWith(ROOT + path.sep) || HIDDEN.test(f.slice(ROOT.length)) || !TYPES[ext]) return end(404, 'Not found');
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) return end(404, 'Not found'); const tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`, h = { 'Content-Type': TYPES[ext], ETag: tag, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' };
    if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); return r.end(); }
    if (/^\.(js|css|html)$/.test(ext) && /\bgzip\b/.test(q.headers['accept-encoding'] || '')) {
      const send = b => { r.writeHead(200, { ...h, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding', 'Content-Length': b.length }); r.end(q.method === 'HEAD' ? undefined : b); }, z = zipped.get(f); if (z && z.tag === tag) return send(z.b);
      return fs.readFile(f, (e2, b) => e2 ? end(500) : zlib.gzip(b, { level: 6 }, (e3, g) => { if (e3) return end(500); zipped.set(f, { tag, b: g }); send(g); }));
    }
    h['Accept-Ranges'] = 'bytes'; const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''); let a = 0, b = s.size - 1; if (m) { a = +m[1]; if (m[2]) b = Math.min(b, +m[2]); if (a > b) { r.writeHead(416, { 'Content-Range': `bytes */${s.size}` }); return r.end(); } h['Content-Range'] = `bytes ${a}-${b}/${s.size}`; }
    h['Content-Length'] = Math.max(0, b - a + 1); r.writeHead(m ? 206 : 200, h); if (q.method === 'HEAD' || !s.size) return r.end(); fs.createReadStream(f, { start: a, end: b }).on('error', () => r.destroy()).pipe(r);
  });
});

// ---------- the relay
// A host opens a room with a five letter code and guests join it. Messages start with 'u' if they may be dropped when a
// connection is slow (cart positions) and 'r' if they may not. The host adds who each one is for: '*' is everybody.
const rooms = new Map(), MAX_ROOMS = 400, MAX_GUESTS = 8, wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024, perMessageDeflate: false });
const pass = (ws, droppable, s) => { if (!ws || ws.readyState !== 1) return; if (droppable && ws.bufferedAmount > 48 * 1024) return; if (ws.bufferedAmount > 4 * 1024 * 1024) return ws.terminate(); ws.send(s); };
server.on('upgrade', (q, sock, head) => {
  const no = () => { sock.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); sock.destroy(); }; let u, from; try { u = new URL(q.url, 'http://x'); from = new URL(q.headers.origin || 'http://none').host; } catch { return no(); }
  if (u.pathname !== '/relay' || from !== (q.headers['x-forwarded-host'] || q.headers.host)) return no(); wss.handleUpgrade(q, sock, head, ws => hello(ws, u.searchParams));
});
function hello(ws, q) {
  const code = String(q.get('code') || '').toUpperCase(), bye = s => { ws.send('!' + s); ws.close(); }; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => { });
  let n = 0, t0 = Date.now(); const busy = () => { const t = Date.now(); if (t - t0 > 1000) { t0 = t; n = 0; } return ++n > 400; }; if (!/^[A-Z0-9]{5}$/.test(code)) return bye('bad');
  if (q.get('as') === 'host') {
    if (rooms.has(code)) return bye('taken'); if (rooms.size >= MAX_ROOMS) return bye('busy'); const room = { host: ws, guests: new Map(), seq: 0 }; rooms.set(code, room); ws.send('!ok');
    ws.on('message', (b, bin) => { if (bin || busy()) return; const s = b.toString(), i = s.indexOf('|'); if (i < 2) return; const d = s[0] === 'u', to = s.slice(1, i), body = s.slice(i + 1); if (to[0] === '*') { for (const [id, g] of room.guests) if (id !== to.slice(1)) pass(g, d, body); } else if (to[0] === '-') { const g = room.guests.get(to.slice(1)); if (g) g.close(); } else pass(room.guests.get(to), d, body); });
    ws.on('close', () => { rooms.delete(code); for (const g of room.guests.values()) g.close(4001, 'host left'); });
  } else {
    const room = rooms.get(code); if (!room) return bye('none'); if (room.guests.size >= MAX_GUESTS) return bye('full'); const id = 'p' + (++room.seq); room.guests.set(id, ws); ws.send('!ok'); pass(room.host, false, '+' + id);
    ws.on('message', (b, bin) => { if (bin || busy()) return; const s = b.toString(); if (s.length > 1) pass(room.host, s[0] === 'u', id + '|' + s.slice(1)); });
    ws.on('close', () => { room.guests.delete(id); pass(room.host, false, '-' + id); });
  }
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 20000).unref();
server.listen(PORT, HOST, () => console.log('Raceway Realm is at http://localhost:' + PORT));
