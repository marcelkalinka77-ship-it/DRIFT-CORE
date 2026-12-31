// Klient HTTP + WebSocket: konto, lista serwerów, pokoje, stany innych aut.
const req = async (m, u, b) => { let r; try { r = await fetch('/api' + u, { method: m, headers: b ? { 'Content-Type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); } catch { throw new Error('Brak połączenia z serwerem gry.'); } let j = {}; try { j = await r.json(); } catch {} if (!r.ok) throw new Error(j.error || 'Błąd serwera.'); return j; };
export class Net {
  constructor(on) { this.on = on; this.user = null; this.ws = null; this.room = null; this.ping = null; this.id = 0; this.off = null; }
  async me() { this.user = (await req('GET', '/me')).user; return this.user; }
  metrics() { return req('GET', '/metrics'); }
  visit() { return req('POST', '/visit', {}); }
  async login(n, p, reg) { this.user = (await req('POST', reg ? '/register' : '/login', { nick: n, pass: p })).user; return this.user; }
  async logout() { this.leave(); this.close(); await req('POST', '/logout', {}); this.user = null; }
  async servers() { const t = performance.now(), j = await req('GET', '/servers'); return { list: j.servers, ping: Math.max(1, Math.round(performance.now() - t)) }; }
  ranking() { return req('GET', '/ranking').then(j => j.ranking); }
  nickFree(n) { return req('GET', '/nick?n=' + encodeURIComponent(n)); }
  garage(g) { return this.user ? req('POST', '/garage', g).catch(() => {}) : Promise.resolve(); }
  create(o) { return req('POST', '/rooms', o).then(j => j.room); }
  stats(s) { return this.user ? req('POST', '/stats', s).then(j => this.user = j.user).catch(() => {}) : Promise.resolve(); }
  open() { if (this.ws && this.ws.readyState === 1) return Promise.resolve(); return new Promise((ok, no) => { const w = this.ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws'); w.onopen = () => { ok(); this.beat(); }; w.onerror = () => no(new Error('Nie udało się połączyć z serwerem.')); w.onclose = () => { if (this.ws !== w) return; clearInterval(this.pt); this.ws = null; const r = this.room; this.room = null; this.pend?.no(new Error('Połączenie zostało zamknięte.')); this.pend = null; if (r) this.on('lost'); }; w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } this.msg(m); }; }); }
  beat() { clearInterval(this.pt); const f = () => this.tx({ t: 'ping', c: performance.now() }); f(); this.pt = setInterval(f, 2000); }
  close() { clearInterval(this.pt); const w = this.ws; this.ws = null; w?.close(); }
  tx(o) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }
  async join(room, look) { await this.open(); return new Promise((ok, no) => { this.pend = { ok, no }; this.tx({ t: 'join', room, look }); setTimeout(() => { if (this.pend?.ok === ok) { this.pend = null; no(new Error('Serwer nie odpowiada.')); } }, 6000); }); }
  leave() { if (this.room) { this.tx({ t: 'leave' }); this.room = null; } }
  msg(m) { if (m.t === 'pong') this.ping = Math.max(1, Math.round(performance.now() - m.c)); else if (m.t === 'joined') { this.room = m.room; this.code = m.code; this.id = m.id; this.off = null; this.pend?.ok(m); this.pend = null; } else if (m.t === 'err') { this.pend?.no(new Error(m.error)); this.pend = null; } else if (m.t === 'kick') { this.room = null; this.on('kick'); } else { if (m.t === 'w') { const o = m.n - performance.now(); this.off = this.off === null ? o : Math.max(o, this.off - .05 + (o - this.off) * .02); } this.on(m.t, m); } }
  now() { return performance.now() + (this.off || 0); }
}
