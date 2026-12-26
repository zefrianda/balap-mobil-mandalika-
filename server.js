// Server Balap Mandalika: menyajikan game dan meneruskan posisi antar pemain.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX_CONN = 200;      // total pemain terhubung
const MAX_ROOM = 16;       // koneksi per ruang (game sendiri membatasi 8 pemain)
const MAX_MSG = 60;        // pesan per detik per pemain
const MAX_STATE = 4096;    // ukuran data per pemain (byte)

const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/net.js': ['net.js', 'text/javascript; charset=utf-8'],
  '/three.min.js': ['three.min.js', 'text/javascript; charset=utf-8'],
};
// berkas dicari sejajar dengan server.js, lalu di folder public
const find = n => [path.join(__dirname, n), path.join(__dirname, 'public', n)].find(p => fs.existsSync(p));
const missing = Object.values(FILES).map(f => f[0]).filter(n => !find(n));
if (missing.length) console.error('BERKAS BELUM TERUNGGAH: ' + missing.join(', '));
const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/main') { res.writeHead(302, { Location: '/#bareng' }); return res.end(); } // tautan pendek
  if (url === '/sehat') { res.writeHead(200); return res.end('ok'); }
  const f = FILES[url];
  if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.writeHead(404); return res.end('Tidak ditemukan'); }
  const file = find(f[0]);
  if (!file) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Server jalan, tetapi berkas ini belum diunggah ke GitHub: ' + missing.join(', ')); }
  res.writeHead(200, { 'Content-Type': f[1], 'Cache-Control': url === '/three.min.js' ? 'public, max-age=604800' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
});

const rooms = new Map(); // nama ruang -> Map(id pemain -> { ws, state })
const okRoom = r => typeof r === 'string' && /^(hub|balap-\d{4})$/.test(r);
const send = (ws, o) => { if (ws.readyState === 1 && ws.bufferedAmount < 262144) ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
function cast(r, from, o) { const m = rooms.get(r); if (!m) return; const s = JSON.stringify(o); for (const [id, p] of m) if (id !== from) send(p.ws, s); }
function leave(ws, r) {
  const m = rooms.get(r); ws.rooms.delete(r);
  if (!m || m.get(ws.id)?.ws !== ws) return;
  m.delete(ws.id); if (m.size) cast(r, ws.id, { t: 'bye', r, id: ws.id }); else rooms.delete(r);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
wss.on('connection', ws => {
  if (wss.clients.size > MAX_CONN) return ws.close(1013, 'penuh');
  ws.rooms = new Set(); ws.alive = true; ws.n = 0; ws.t = Date.now();
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  ws.on('close', () => { for (const r of [...ws.rooms]) leave(ws, r); });
  ws.on('message', raw => {
    const now = Date.now(); if (now - ws.t > 1000) { ws.t = now; ws.n = 0; }
    if (++ws.n > MAX_MSG) { if (ws.n > MAX_MSG * 10) ws.terminate(); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hi' && !ws.id && typeof m.k === 'string' && m.k.length >= 16 && m.k.length <= 64) {
      // kunci rahasia pemain menghasilkan id tetap, sehingga sambung ulang tetap orang yang sama
      ws.id = 'p' + crypto.createHash('sha256').update(m.k).digest('hex').slice(0, 14);
      return send(ws, { t: 'hi', id: ws.id });
    }
    if (!ws.id || !okRoom(m.r)) return;
    if (m.t === 'join') {
      let g = rooms.get(m.r); if (!g) rooms.set(m.r, g = new Map());
      const old = g.get(ws.id);
      if (!old && m.r !== 'hub' && g.size >= MAX_ROOM) return send(ws, { t: 'full', r: m.r });
      if (old && old.ws !== ws) old.ws.terminate();
      g.set(ws.id, { ws, state: old ? old.state : {} }); ws.rooms.add(m.r);
      send(ws, { t: 'all', r: m.r, l: [...g].filter(([id]) => id !== ws.id).map(([id, p]) => [id, p.state]) });
      cast(m.r, ws.id, { t: 'p', r: m.r, id: ws.id, p: {} });
    } else if (m.t === 'leave') leave(ws, m.r);
    else if (m.t === 'p' && m.p && typeof m.p === 'object' && !Array.isArray(m.p)) {
      const me = rooms.get(m.r)?.get(ws.id); if (!me || me.ws !== ws) return;
      const next = { ...me.state }, patch = {};
      for (const k of Object.keys(m.p)) if (/^[a-z]{1,8}$/.test(k)) { patch[k] = m.p[k]; if (m.p[k] === null) delete next[k]; else next[k] = m.p[k]; }
      if (JSON.stringify(next).length > MAX_STATE) return;
      me.state = next; cast(m.r, ws.id, { t: 'p', r: m.r, id: ws.id, p: patch });
    }
  });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
server.listen(PORT, '0.0.0.0', () => console.log(`Balap Mandalika jalan di http://localhost:${PORT}  (main bareng: /main)`));
