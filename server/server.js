// DRIFT CORE – serwer gry: pliki, konta graczy, pokoje i synchronizacja aut. Port 10000.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), os = require('os');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 10000;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.resolve(__dirname, '..', 'public');
const DATA = path.resolve(process.env.DZ_DATA || path.join(__dirname, '..', 'data'));
fs.mkdirSync(DATA, { recursive: true });

// ---------- trwały zapis ----------
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { if (e.code !== 'ENOENT') { console.error('Uszkodzony plik danych:', f); fs.copyFileSync(path.join(DATA, f), path.join(DATA, f + '.uszkodzony')); } return d; } };
const dirty = new Map();
const write = (f, get) => { if (dirty.has(f)) return; dirty.set(f, setTimeout(() => flush(f, get), 400)); dirty.get(f).get = get; };
const flush = (f, get) => { dirty.delete(f); const p = path.join(DATA, f); fs.writeFileSync(p + '.tmp', JSON.stringify(get(), null, 1)); fs.renameSync(p + '.tmp', p); };
const users = new Map(Object.entries(read('gracze.json', {})));
const sessions = new Map(Object.entries(read('sesje.json', {})));
const saveUsers = () => write('gracze.json', () => Object.fromEntries(users));
const saveSessions = () => write('sesje.json', () => Object.fromEntries(sessions));

// ---------- konta ----------
const NICK = /^[\p{L}\p{N}_\-]{3,16}$/u, DAY = 864e5, TTL = 30 * DAY;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (p, s) => new Promise((ok, no) => crypto.scrypt(p, s, 32, { N: 16384, r: 8, p: 1 }, (e, k) => e ? no(e) : ok(k)));
const emptyStats = () => ({ best: 0, points: 0, distance: 0, time: 0, crashes: 0, runs: 0, angle: 0, chain: 0 });
const pub = u => ({ nick: u.nick, created: u.created, stats: { ...emptyStats(), ...u.stats }, garage: u.garage || null });
const passErr = p => p.length < 8 || p.length > 128 ? 'Hasło musi mieć od 8 do 128 znaków.' : !/\p{Lu}/u.test(p) ? 'Hasło musi zawierać dużą literę.' : !/\d/.test(p) ? 'Hasło musi zawierać cyfrę.' : '';
const tries = new Map();
function limited(key, max, win) { const n = Date.now(), a = (tries.get(key) || []).filter(t => n - t < win); a.push(n); tries.set(key, a); return a.length > max; }
setInterval(() => { const n = Date.now(); for (const [k, a] of tries) if (n - a[a.length - 1] > 6e5) tries.delete(k); for (const [k, s] of sessions) if (s.exp < n) { sessions.delete(k); saveSessions(); } }, 6e5).unref();

const cookie = req => { const m = /(?:^|;\s*)dz=([a-f0-9]{64})/.exec(req.headers.cookie || ''); return m && m[1]; };
function auth(req) { const c = cookie(req); if (!c) return null; const s = sessions.get(sha(c)); if (!s || s.exp < Date.now()) return null; return users.get(s.u) || null; }
function login(res, u) { const t = crypto.randomBytes(32).toString('hex'); sessions.set(sha(t), { u: u.nick.toLowerCase(), exp: Date.now() + TTL }); saveSessions(); res.setHeader('Set-Cookie', `dz=${t}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${TTL / 1000}`); }

// ---------- personalizacja (tylko znane pola i zakresy) ----------
const CARS = ['e36', 'rs6', 'supra', 'mx5'], ENUM = { finish: ['gloss', 'metal', 'pearl', 'matte'], rim: ['oem', 'six', 'mesh', 'turbine', 'five', 'ten', 'fork', 'disc'], wheel: ['oem', 'sport', 'dish', 'flat', 'wood', 'race', 'deep'], knob: ['oem', 'ball', 'tall', 'hex', 'wood', 'grip'], brake: ['oem', 'hydro', 'race', 'tbar'], lamp: ['oem', 'warm', 'yellow', 'cold'], stripe: ['none', 'one', 'two', 'side'] }, NUM = { tint: [0, .95], hf: [-60, 40], hr: [-60, 40], stiff: [.6, 1.7], camber: [-1, 8] };
const tune = t => { const o = {}; if (!t || typeof t !== 'object') return o; for (const k of ['paint', 'rimColor', 'trim', 'dash', 'caliper', 'stripeC']) if (/^#[0-9a-f]{6}$/i.test(t[k])) o[k] = t[k]; for (const k in ENUM) if (ENUM[k].includes(t[k])) o[k] = t[k]; for (const k in NUM) if (typeof t[k] === 'number' && Number.isFinite(t[k])) o[k] = Math.min(NUM[k][1], Math.max(NUM[k][0], t[k])); return o; };

// ---------- pokoje ----------
const rooms = new Map(), online = new Map();
let visits = Number(read('odwiedziny.json', { total: 0 }).total) || 0; const visitCap = 2 ** 53 - 1;
const newSeed = () => crypto.randomInt(1, 2 ** 31);
const defaults = [{ id: 'przelecz', name: 'Biała Przełęcz', max: 16, road: 0 }, { id: 'lesny', name: 'Leśny Trakt', max: 16, road: 1 }];
if (!fs.existsSync(path.join(DATA, 'serwery.json'))) fs.writeFileSync(path.join(DATA, 'serwery.json'), JSON.stringify(defaults, null, 2));
for (const r of defaults) rooms.set(String(r.id), { id: String(r.id), name: String(r.name).slice(0, 32), max: Math.min(16, Math.max(2, r.max | 0)), seed: newSeed(), players: new Map(), open: true, road: r.road === 1 ? 1 : 0, collide: r.collide !== false, time: ['dzien','zachod','zmierzch','noc'].includes(r.time) ? r.time : 'zmierzch', snow: [0.45,1,1.35].includes(r.snow) ? r.snow : 1, visib: [0,1,2].includes(r.visib) ? r.visib : 1 });
const info = r => ({ id: r.id, road: r.road, collide: r.collide, time: r.time || 'zmierzch', snow: [0.45, 1, 1.35].includes(r.snow) ? r.snow : 1, visib: [0, 1, 2].includes(r.visib) ? r.visib : 1, own: !!r.host, host: r.host || null, name: r.name, players: r.players.size, max: r.max, status: r.players.size >= r.max ? 'full' : 'online', names: [...r.players.values()].map(p => p.nick) });
const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// ---------- HTTP ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const send = (res, code, o) => { const b = JSON.stringify(o); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(b) }); res.end(b); };
const body = req => new Promise((ok, no) => { let s = '', n = 0; req.on('data', d => { n += d.length; if (n > 8192) { no(Object.assign(new Error('Za duże żądanie'), { code: 413 })); req.destroy(); } else s += d; }); req.on('end', () => { try { const o = s ? JSON.parse(s) : {}; ok(o && typeof o === 'object' ? o : {}); } catch { no(Object.assign(new Error('Niepoprawne dane'), { code: 400 })); } }); req.on('error', no); });
const fin = (v, max) => { v = Number(v); return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0; };
const same = req => { const o = req.headers.origin; if (!o) return true; try { return new URL(o).host === req.headers.host; } catch { return false; } };

const api = {
  'GET /api/nick': (q, s) => { const n = (new URL(q.url, 'http://x').searchParams.get('n') || '').trim().normalize('NFC'); if (limited('k' + q.socket.remoteAddress, 120, 6e4)) return send(s, 429, { error: 'Za dużo zapytań.' }); send(s, 200, { ok: NICK.test(n), free: !users.has(n.toLowerCase()) }); },
  'POST /api/garage': (q, s, b) => { const u = auth(q); if (!u) return send(s, 401, { error: 'Zaloguj się.' }); const t = {}; for (const c of CARS) if (b.tunes && b.tunes[c]) t[c] = tune(b.tunes[c]); u.garage = { car: CARS.includes(b.car) ? b.car : 'e36', tunes: t }; saveUsers(); send(s, 200, {}); },
  'GET /api/ping': (q, s) => send(s, 200, { t: Date.now() }),
  'GET /api/metrics': (q, s) => send(s, 200, { online: [...rooms.values()].reduce((n, r) => n + r.players.size, 0), visits }),
  'POST /api/visit': (q, s) => { visits = Math.min(visitCap, visits + 1); write('odwiedziny.json', () => ({ total: visits })); send(s, 200, { visits }); },
  'GET /api/me': (q, s) => { const u = auth(q); send(s, 200, { user: u ? pub(u) : null }); },
  'GET /api/servers': (q, s) => send(s, 200, { servers: [...rooms.values()].filter(r => r.open).map(info) }),
  'POST /api/register': async (q, s, b) => {
    const nick = String(b.nick || '').trim().normalize('NFC'), pass = String(b.pass || '');
    if (limited('r' + q.socket.remoteAddress, 12, 36e5)) return send(s, 429, { error: 'Za dużo prób. Spróbuj później.' });
    if (!NICK.test(nick)) return send(s, 400, { error: 'Nick: 3–16 znaków, litery, cyfry, _ lub -.' });
    const pe = passErr(pass); if (pe) return send(s, 400, { error: pe });
    if (users.has(nick.toLowerCase())) return send(s, 409, { error: 'Ten nick jest już zajęty.' });
    const salt = crypto.randomBytes(16).toString('hex'), hash = (await scrypt(pass, salt)).toString('hex');
    if (users.has(nick.toLowerCase())) return send(s, 409, { error: 'Ten nick jest już zajęty.' });
    const u = { nick, salt, hash, created: Date.now(), stats: emptyStats() }; users.set(nick.toLowerCase(), u); saveUsers(); login(s, u); send(s, 200, { user: pub(u) });
  },
  'POST /api/login': async (q, s, b) => {
    const nick = String(b.nick || '').trim().normalize('NFC').toLowerCase(), pass = String(b.pass || '').slice(0, 128);
    if (limited('l' + q.socket.remoteAddress, 20, 3e5) || limited('n' + nick, 10, 3e5)) return send(s, 429, { error: 'Za dużo prób. Odczekaj 5 minut.' });
    const u = users.get(nick), k = await scrypt(pass, u ? u.salt : '0'.repeat(32));
    if (!u || !crypto.timingSafeEqual(k, Buffer.from(u.hash, 'hex'))) return send(s, 401, { error: 'Zły nick lub hasło.' });
    login(s, u); send(s, 200, { user: pub(u) });
  },
  'POST /api/logout': (q, s) => { const c = cookie(q); if (c) { sessions.delete(sha(c)); saveSessions(); } s.setHeader('Set-Cookie', 'dz=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'); send(s, 200, {}); },
  'POST /api/stats': (q, s, b) => {
    const u = auth(q); if (!u) return send(s, 401, { error: 'Zaloguj się.' }); const t = u.stats = { ...emptyStats(), ...u.stats };
    t.best = Math.max(t.best, Math.round(fin(b.best, 1e7))); t.chain = Math.max(t.chain, Math.round(fin(b.chain, 1e6))); t.angle = Math.max(t.angle, Math.round(fin(b.angle, 90)));
    t.points += Math.round(fin(b.points, 1e6)); t.distance += Math.round(fin(b.distance, 1e5)); t.time += Math.round(fin(b.time, 7200)); t.crashes += Math.round(fin(b.crashes, 100)); t.runs += Math.round(fin(b.runs, 100));
    saveUsers(); send(s, 200, { user: pub(u) });
  },
  'GET /api/ranking': (q, s) => send(s, 200, { ranking: [...users.values()].filter(u => u.stats && u.stats.best > 0).sort((a, b) => b.stats.best - a.stats.best).slice(0, 100).map(u => ({ nick: u.nick, best: u.stats.best, distance: u.stats.distance })) }),
  'POST /api/rooms': (q, s, b) => {
    const u = auth(q); if (!u) return send(s, 401, { error: 'Zaloguj się, aby utworzyć pokój.' });
    if (limited('c' + u.nick, 10, 6e5) || rooms.size > 200) return send(s, 429, { error: 'Za dużo pokojów. Spróbuj za chwilę.' });
    let id; do id = Array.from({ length: 5 }, () => CODE[crypto.randomInt(CODE.length)]).join(''); while (rooms.has(id));
    const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 28) || `Pokój ${u.nick}`;
    const r = { id, name, max: Math.min(16, Math.max(2, b.max | 0 || 8)), seed: newSeed(), players: new Map(), open: b.open === true, road: b.road === 1 ? 1 : 0, collide: b.collide === true, time: ['dzien','zachod','zmierzch','noc'].includes(b.time) ? b.time : 'zmierzch', snow: [0.45,1,1.35].includes(b.snow) ? b.snow : 1, visib: [0,1,2].includes(b.visib) ? b.visib : 1, host: u.nick, touched: Date.now() }; rooms.set(id, r); send(s, 200, { room: info(r) });
  },
};
setInterval(() => { for (const [k, r] of rooms) if (r.host && !r.players.size && Date.now() - r.touched > (r.open ? 6e4 : 6e5)) rooms.delete(k); }, 6e4).unref();

const server = http.createServer(async (req, res) => {
  let url; try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin'); res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  if (url.startsWith('/api/')) {
    const h = api[req.method + ' ' + url]; if (!h) return send(res, 404, { error: 'Nie znaleziono.' });
    if (req.method === 'POST' && !same(req)) return send(res, 403, { error: 'Odrzucono.' });
    try { await h(req, res, req.method === 'POST' ? await body(req) : null); } catch (e) { if (!e.code) console.error(e); if (!res.headersSent) send(res, typeof e.code === 'number' ? e.code : 500, { error: typeof e.code === 'number' ? e.message : 'Błąd serwera.' }); }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  const file = path.resolve(ROOT, '.' + (url.endsWith('/') ? url + 'index.html' : url));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(404); return res.end('404'); }
  fs.stat(file, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('404 – nie znaleziono pliku'); }
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    if (req.headers['if-none-match'] === tag) { res.writeHead(304); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache', ETag: tag });
    if (req.method === 'HEAD') return res.end(); fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
server.on('upgrade', (req, sock, head) => {
  sock.on('error', () => {});
  const u = auth(req); if (!req.url.startsWith('/ws') || !same(req) || !u) { sock.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); return sock.destroy(); }
  wss.handleUpgrade(req, sock, head, ws => connect(ws, u));
});
let nextId = 1; const LEN = 18;
const look = l => { l = l && typeof l === 'object' ? l : {}; return { car: CARS.includes(l.car) ? l.car : 'e36', tune: tune(l.tune) }; };
function connect(ws, u) {
  const key = u.nick.toLowerCase(), old = online.get(key); if (old) { old.ws.send('{"t":"kick"}'); old.ws.close(); leave(old); }
  const p = { id: nextId++, nick: u.nick, ws, room: null, look: look(), s: null, fresh: false, alive: true }; online.set(key, p);
  const tx = o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }; p.tx = tx;
  ws.on('error', () => {}); ws.on('pong', () => p.alive = true);
  let bucket = 60, last = Date.now();
  ws.on('message', raw => {
    const n = Date.now(); bucket = Math.min(80, bucket + (n - last) * .06); last = n; if (--bucket < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'ping') return tx({ t: 'pong', c: Number(m.c) || 0 });
    if (m.t === 'join') {
      const r = rooms.get(String(m.room || '').toUpperCase()) || rooms.get(String(m.room || '')); if (!r) return tx({ t: 'err', error: 'Nie ma pokoju o takim kodzie.' });
      leave(p, true); if (r.players.size >= r.max) return tx({ t: 'err', error: 'Ten serwer jest pełny.' });
      p.look = look(m.look); p.s = null; p.room = r; r.players.set(p.id, p); r.touched = n;
      let slot = 0; const used = new Set([...r.players.values()].filter(q => q !== p).map(q => q.slot)); while (used.has(slot)) slot++; p.slot = slot;
      tx({ t: 'joined', id: p.id, room: info(r), code: r.host ? r.id : null, seed: r.seed, slot, players: [...r.players.values()].filter(q => q !== p).map(q => ({ id: q.id, nick: q.nick, look: q.look })) });
      cast(r, { t: 'in', p: { id: p.id, nick: p.nick, look: p.look }, room: info(r) }, p);
    } else if (m.t === 'leave') leave(p);
    else if (m.t === 'collide' && p.room && p.room.host === p.nick) { p.room.collide = m.on === true; cast(p.room, { t: 'collide', on: p.room.collide }); }
    else if (m.t === 'look' && p.room) { p.look = look(m.look); cast(p.room, { t: 'look', id: p.id, look: p.look }, p); }
    else if (m.t === 'b' && p.room && p.room.collide && p.s && Array.isArray(m.d) && m.d.length === 4 && m.d.every(v => typeof v === 'number' && Number.isFinite(v)) && Math.hypot(m.d[0], m.d[1]) < 60000) {
      const q = p.room.players.get(m.to), now = Date.now(); if (!q || q === p || !q.s || Math.hypot(q.s[0] - p.s[0], q.s[2] - p.s[2]) > 9 || now - (p.bt || 0) < 40) return; p.bt = now; q.tx({ t: 'b', id: p.id, d: m.d }); }
    else if (m.t === 's' && p.room && Array.isArray(m.d) && m.d.length === LEN && m.d.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e8)) { p.s = m.d; p.fresh = true; }
  });
  ws.on('close', () => { leave(p); if (online.get(key) === p) online.delete(key); });
}
const cast = (r, o, skip) => { const s = JSON.stringify(o); for (const q of r.players.values()) if (q !== skip && q.ws.readyState === 1) q.ws.send(s); };
function leave(p) { const r = p.room; if (!r) return; r.players.delete(p.id); p.room = null; r.touched = Date.now(); cast(r, { t: 'out', id: p.id }); if (!r.players.size && r.open) r.seed = newSeed(); }
setInterval(() => { for (const r of rooms.values()) { if (r.players.size < 2) continue; const w = []; for (const p of r.players.values()) if (p.fresh) { w.push([p.id, ...p.s]); p.fresh = false; } if (w.length) cast(r, { t: 'w', n: Date.now(), p: w }); } }, 50).unref();
setInterval(() => { for (const p of online.values()) { if (!p.alive) { p.ws.terminate(); continue; } p.alive = false; if (p.ws.readyState === 1) p.ws.ping(); } }, 15000).unref();

const stop = () => { for (const [f, t] of [...dirty]) { clearTimeout(t); flush(f, t.get); } process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop); process.on('SIGHUP', stop);
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`\n  Port ${PORT} jest już zajęty. Gra może być już uruchomiona – otwórz http://localhost:${PORT}\n`); else console.error(e.message); process.exitCode = 2;
});
server.listen(PORT, HOST, () => {
  console.log(`\n  DRIFT CORE działa:  http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') for (const l of Object.values(os.networkInterfaces())) for (const a of l || []) if (a.family === 'IPv4' && !a.internal) console.log(`  Dla znajomych w sieci:  http://${a.address}:${PORT}`);
  console.log('  Zostaw to okno otwarte podczas gry. Ctrl+C zamyka serwer.\n');
});
