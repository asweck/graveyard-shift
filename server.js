// Graveyard Shift - self-hosted server.
// Serves the game from ./public and relays co-op rooms over WebSocket at /ws.
// Run:  npm install   then   node server.js      (PORT=8080 by default)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 8080;
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const MAX_PRESENCE = 16 * 1024;   // bytes of JSON per player
const MAX_ROOMS_PER_CLIENT = 4;

const server = http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(PUB, p));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

// rooms: name -> Map(clientId -> { ws, p })
const rooms = new Map();
let nextId = 1;
const ROOM_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });
wss.on('connection', ws => {
  const id = 'p' + (nextId++).toString(36) + Math.random().toString(36).slice(2, 6);
  ws.id = id; ws.rooms = new Set(); ws.alive = true;
  const send = (o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
  send({ t: 'hello', id });
  ws.on('pong', () => { ws.alive = true; });

  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (process.env.DEBUG) console.log(id, m.t, m.room, m.p ? JSON.stringify(m.p).length : '');
    const name = typeof m.room === 'string' ? m.room : '';
    if (!ROOM_RE.test(name)) return;
    if (m.t === 'join') {
      if (!ws.rooms.has(name) && ws.rooms.size >= MAX_ROOMS_PER_CLIENT) return;
      let r = rooms.get(name); if (!r) { r = new Map(); rooms.set(name, r); }
      if (!r.has(id)) r.set(id, { ws, p: {} });
      ws.rooms.add(name);
      send({ t: 'joined', room: name, list: [...r].map(([cid, c]) => ({ id: cid, p: c.p })) });
      broadcast(name, { t: 'p', room: name, id, p: r.get(id).p }, id);
    } else if (m.t === 'pres') {
      const r = rooms.get(name); if (!r || !r.has(id)) return;
      if (!m.p || typeof m.p !== 'object') return;
      if (JSON.stringify(m.p).length > MAX_PRESENCE) return;
      r.get(id).p = m.p;
      broadcast(name, { t: 'p', room: name, id, p: m.p }, id);
    } else if (m.t === 'leave') {
      leave(ws, name);
    }
  });
  ws.on('close', () => { for (const n of [...ws.rooms]) leave(ws, n); });
});

function broadcast(name, msg, except) {
  const r = rooms.get(name); if (!r) return;
  const s = JSON.stringify(msg);
  for (const [cid, c] of r) if (cid !== except && c.ws.readyState === 1) c.ws.send(s);
}
function leave(ws, name) {
  const r = rooms.get(name); ws.rooms.delete(name);
  if (!r) return;
  r.delete(ws.id);
  if (!r.size) rooms.delete(name); else broadcast(name, { t: 'left', room: name, id: ws.id });
}
// drop dead connections
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 15000);

server.listen(PORT, () => console.log(`Graveyard Shift running: http://localhost:${PORT}  (co-op relay at /ws)`));
