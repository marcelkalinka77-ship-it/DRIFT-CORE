// Łączy samochód z trasą: nawierzchnia, zaspy, drzewa i bariery.
import { Road, DS, CHUNK, TRUNK } from './road.js';
import { clamp, smooth } from './noise.js';
export const STEP = 1 / 240;

export class Sim {
  constructor(car, seed) { this.car = car; this.chunks = new Map(); this.setSeed(seed); }
  setSeed(seed, kind = this.kind || 0) { this.kind = kind; this.road = new Road(seed, kind); this.f = 6; this.chunks.clear(); this.lm = null; this.acc = 0; this.stamp = (this.stamp || 0) + 1; this.tl = null; this.pos = { f: 6, o: 0 }; }
  scatter(c) { if (c < 0) return { trees: [], bushes: [] }; let s = this.chunks.get(c); if (!s) { s = this.road.scatter(c); this.chunks.set(c, s); } return s; }
  place(f, o = 0, turn = 0) { this.air = null; this.road.ensure(f + 80); const p = this.road.point(f, o); this.pos = { f, o }; this.car.reset(p.x, p.z, p.h + turn, this.road.height(f, o)); this.settle(); this.acc = 0; }
  settle() { const c = this.car, a = this.env, inp = { thr: 0, brk: 0, steer: 0, hb: 1, clutch: 1 }; for (let i = 0; i < 360; i++) c.step(STEP, inp, a, { box: 'auto', assist: 0, stab: 0 }); c.vx = c.vz = c.r = 0; }
  _p = {}; _s = {}; _t = {};
  // wysokość gruntu pod kołem: droga, rozjeżdżona zaspa, a dalej prawdziwy teren
  ground(f, o, x, z, d) {
    const r = this.road, y = r.height(f, o); if (d < .5) return y; const k = smooth(.5, 3.4, d); if (k <= 0) return y;
    let v; if (d < 6) v = r.height(f, o, true); else { if (!this.tl || Math.hypot(x - this.tl.x, z - this.tl.z) > 12) this.tl = { x, z, l: r.near(x, z, Math.round(f), 200, 130, 3) }; v = r.terrain(x, z, this.tl.l, this._t).y; }
    return y + (v - .16 - y) * k;
  }
  env = (x, z, w) => {
    const r = this.road, p = r.locate(x, z, this.pos.f, this._p), a = r.at(Math.floor(p.f)), e = .35, d = Math.abs(p.o) - a.w, y = this.ground(p.f, p.o, x, z, d), ch = Math.cos(a.h), sh = Math.sin(a.h);
    const yl = this.ground(p.f, p.o + e, x + ch * e, z - sh * e, d + (p.o > 0 ? e : -e)), yf = this.ground(p.f + e / DS, p.o, x + sh * e, z + ch * e, d), gl = clamp((yl - y) / e, -.5, .5), gf = clamp((yf - y) / e, -.3, .3), h = a.h;
    w.y = y; w.gx = gl * Math.cos(h) + gf * Math.sin(h); w.gz = -gl * Math.sin(h) + gf * Math.cos(h);
    const s = r.surf(p.f, p.o, a.w, this._s), t = this.car.spec.tyre, packed = 1 - s.fresh;
    w.mu = (t.snow * packed + t.fresh * s.fresh) * (1 - s.asp) + t.asphalt * s.asp;
    w.roll = .014 + .035 * s.fresh * (1 - s.asp) + (d > 0 ? .1 + .22 * smooth(0, 3, d) : 0);
    w.surf = s.asp > .5 ? 'asp' : s.fresh > .5 ? 'fresh' : 'snow'; w.fresh = s.fresh; w.o = p.o; w.d = d;
  };
  // zwraca listę uderzeń z tego kroku
  step(inp, o) {
    if (this.air) return this.airStep(); const c = this.car; c.step(STEP, inp, this.env, o); const r = this.road; r.locate(c.x, c.z, this.pos.f, this.pos);
    const hits = [], sp = c.speed; if (++this.n % 2) return hits;
    const a = r.at(Math.floor(this.pos.f)); this.edge = Math.abs(this.pos.o) - a.w;
    if (this.edge > -3.2) { // zaspy i bariery: narożniki auta względem krawędzi drogi
      const sh = Math.sin(c.h), ch = Math.cos(c.h); let best = null; const G = c.spec.geo;
      for (const cx of [-G.hx + .02, G.hx - .02]) for (const cz of [G.zr + .07, G.zf - .03, 0]) {
        const q = r.locate(c.x + ch * cx + sh * cz, c.z - sh * cx + ch * cz, this.pos.f, this._p), n = r.at(Math.floor(q.f)), sd = Math.sign(q.o), d = Math.abs(q.o) - n.w;
        const wx = -Math.cos(n.h) * sd, wz = Math.sin(n.h) * sd, nx = wx * ch - wz * sh, nz = wx * sh + wz * ch;
        if (n.rail === sd && d > .62 && d < 2.4) { if (!best || d > best.d) best = { d, cx, cz, nx, nz }; }
        else if (d > .8 && n.rail !== sd && c.speed > 13.5 && !this.air && -(((c.vx * ch - c.vz * sh) + c.r * cz) * nx + ((c.vx * sh + c.vz * ch) - c.r * cx) * nz) > 6.2) { // za szybko: zaspa działa jak rampa
          const vn = -(((c.vx * ch - c.vz * sh) + c.r * cz) * nx + ((c.vx * sh + c.vz * ch) - c.r * cx) * nz), nose = nz * -1; this.air = { t: 0, land: 0, still: 0, vn }; c.vy = Math.min(7.2, 3 + vn * .3) * (.8 + n.H * .15); c.vx *= .9; c.vz *= .9; c.y += .12; c.rxv = -nose * (.75 + vn * .035); c.rzv = nx * (.7 + vn * .05); c.r = clamp(c.r * .5, -.9, .9); hits.push({ kind: 'launch', dv: vn, cx, cz, nx, nz, speed: sp }); return hits; }
        else if (d > .8 && n.rail !== sd) { // zaspa: sprężysty, stratny opór rosnący z głębokością
          const pen = Math.min(d - .8, 2.2), u = c.vx * sh + c.vz * ch, v = c.vx * ch - c.vz * sh, vx = v + c.r * cz, vz = u - c.r * cx, vn = vx * nx + vz * nz, m = c.spec.mass, dt = STEP * 2;
          const F = m * (2.4 * pen * (vn < 0 ? 1 : .3) + Math.max(0, -vn) * .16 * pen), vv = Math.hypot(vx, vz) + .3, Fd = m * Math.min(.8 * pen * vv, 3.6);
          const fx = nx * F - vx / vv * Fd, fz = nz * F - vz / vv * Fd; c.vx += (fx * ch + fz * sh) / m * dt; c.vz += (-fx * sh + fz * ch) / m * dt; c.r += clamp((cz * fx - cx * fz) / c.spec.inertia * dt * .45, -.05, .05);
          this.plow = Math.min(1, vv * pen * .12); this.plowT = .1; if (vn < -2.2 && !this.bankHit) hits.push({ kind: 'bank', dv: -vn * .35, cx, cz, nx, nz }); this.bankHit = .5;
        }
      }
      if (best && c.speed > 13.5) { const vn = -(((c.vx * ch - c.vz * sh) + c.r * best.cz) * best.nx + ((c.vx * sh + c.vz * ch) - c.r * best.cx) * best.nz); if (vn > 5.8) { // bariera podcina koła i auto przetacza się na drugą stronę
        const side = Math.abs(best.nx) > .35 ? Math.sign(best.nx) : (c.r >= 0 ? 1 : -1); this.air = { t: 0, land: 0, still: 0, vn, roll: 1 }; c.vy = Math.min(6.2, 3.3 + vn * .2); c.vx *= .78; c.vz *= .78; c.y += .2; c.rzv = side * Math.min(4.6, 2.5 + vn * .13); c.rxv = best.nz * .5; c.r = clamp(c.r * .4, -.7, .7); hits.push({ kind: 'launch', rail: true, dv: vn, cx: best.cx, cz: best.cz, nx: best.nx, nz: best.nz, speed: sp }); return hits; } }
      if (best) { const h = c.impulse(best.cx, best.cz, best.nx, best.nz, best.d - .62, .14, .16); if (h.dv > .25) hits.push({ kind: 'rail', ...h }); }
    }
    this.bankHit = Math.max(0, (this.bankHit || 0) - STEP * 2) || 0; this.plowT = (this.plowT || 0) - STEP * 2; if (this.plowT < 0) this.plow = 0;
    if (this.lamps !== false && this.edge > .6) { const j0 = Math.floor(this.pos.f / 23); for (let j = Math.max(0, j0 - 1); j <= j0 + 1; j++) { const l = this.lamp(j); if (l && Math.abs(l.x - c.x) < 4 && Math.abs(l.z - c.z) < 4) { const h = c.hitCircle(l.x, l.z, .1); if (h && h.dv > .3) hits.push({ kind: 'pole', speed: sp, ...h }); } } }
    if (this.others) for (const t of this.others()) { const dx = t.x - c.x, dz = t.z - c.z; if (dx * dx + dz * dz > 36) continue; for (const z of [-t.l, -t.l / 3, t.l / 3, t.l]) { const ux = c.vx, uz = c.vz, h = c.hitCircle(t.x + Math.sin(t.h) * z, t.z + Math.cos(t.h) * z, t.w, t); if (h && h.dv > .15) { const s = Math.sin(c.h), k = Math.cos(c.h), M = c.spec.mass; hits.push({ kind: 'car', speed: sp, ...h, id: t.id, jx: (c.vx - ux) * M, jz: (c.vz - uz) * M, wx: c.x + h.cx * k + h.cz * s, wz: c.z - h.cx * s + h.cz * k }); } } }
    if (this.edge > .8) { const k = Math.floor(this.pos.f / CHUNK); for (let j = k - 1; j <= k + 1; j++) for (const t of this.scatter(j).trees) { const dx = t.x - c.x, dz = t.z - c.z; if (dx * dx + dz * dz > 9) continue; const h = c.hitCircle(t.x, t.z, TRUNK[t.p] * t.s); if (h && h.dv > .3) hits.push({ kind: t.p === 4 ? 'bush' : 'tree', speed: sp, ...h }); } }
    return hits;
  }
  // lot nad zaspą i lądowanie w lesie; auto przechyla się swobodnie, dopóki nie oprze się o grunt lub pień
  airStep() {
    const c = this.car, a = this.air, dt = STEP, hits = [], sp = Math.hypot(c.vx, c.vz); a.t += dt; if (a.rest) { c.speed = 0; return hits; }
    c.vy -= 9.81 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; c.h += c.r * dt; c.rx = clamp(c.rx + c.rxv * dt, -.95, .95); { const L = a.roll ? 3.3 : 1.2; c.rz = clamp(c.rz + c.rzv * dt, -L, L); if (Math.abs(c.rz) === L) c.rzv = 0; } c.r = clamp(c.r, -1.8, 1.8); const r = this.road; r.locate(c.x, c.z, this.pos.f, this.pos); const sh = Math.sin(c.h), ch = Math.cos(c.h), G = c.spec.geo; let touch = 0;
    const cr = Math.cos(c.rz), sr = Math.sin(c.rz); for (const yl of a.roll ? [0, 1.2] : [0]) for (const xi of [-G.hx, G.hx]) for (const zi of [G.zr, G.zf]) { const w = yl ? .72 : 1, xl = xi * w, zl = zi * (yl ? .45 : 1), lat = xl * cr - yl * sr, px = c.x + ch * lat + sh * zl, pz = c.z - sh * lat + ch * zl, q = r.locate(px, pz, this.pos.f, this._p), g = this.ground(q.f, q.o, px, pz, Math.abs(q.o) - r.at(Math.floor(q.f)).w) - .12, yb = c.y + .08 + yl * cr + xl * sr - zl * Math.sin(c.rx), pen = g - yb; if (pen > 0 && (a.t > .3 || c.vy < 0)) { touch++; const F = Math.min(pen, .5) * 95 + Math.max(0, -c.vy) * 1.6; c.vy += F * dt; c.rxv -= zl * F * dt * .42; c.rzv += (xl * cr - (yl - .5) * sr) * F * dt * .9; } }
    if (touch) { const k = Math.min(1, touch / 4); if (!a.land) { a.land = a.t; hits.push({ kind: 'land', dv: Math.min(9, Math.abs(c.vy) + sp * .12), cx: 0, cz: 1, nx: 0, nz: 1, speed: sp }); } const f = Math.exp(-dt * (1.5 + 2 * k)); c.vx *= f; c.vz *= f; c.r *= Math.exp(-dt * (4 + 6 * k)); c.rxv *= Math.exp(-dt * 7 * k); c.rzv *= Math.exp(-dt * 7 * k); c.vy *= Math.exp(-dt * 6 * k); }
    c.u = c.vx * sh + c.vz * ch; c.v = c.vx * ch - c.vz * sh; c.speed = sp; c.slip = 0; for (const w of c.w) { w.a += w.w * dt; w.w *= Math.exp(-dt * .5); w.slide = 0; w.N = 0; w.c += (.02 - w.c) * dt * 6; w.d = 5; } this.plow = touch ? Math.min(1, sp * .12) : 0; this.edge = Math.abs(this.pos.o) - r.at(Math.floor(this.pos.f)).w;
    if (++this.n % 2) return hits; const k = Math.floor(this.pos.f / CHUNK); for (let j = k - 1; j <= k + 1; j++) for (const t of this.scatter(j).trees) { const dx = t.x - c.x, dz = t.z - c.z; if (dx * dx + dz * dz > 10) continue; const r0 = c.r, h = c.hitCircle(t.x, t.z, TRUNK[t.p] * t.s * (t.p === 4 ? 1 : 1.35)); if (h) c.r = clamp(r0 + (c.r - r0) * .3, -1.5, 1.5); if (h && h.dv > .3) { if (t.p !== 4) { c.rzv += clamp(h.nx * h.dv * .16, -2.2, 2.2); c.rxv += clamp(-h.nz * h.dv * .1, -1.4, 1.4); } hits.push({ kind: t.p === 4 ? 'bush' : 'tree', air: true, speed: sp, ...h }); } }
    a.still = sp < .5 && Math.abs(c.vy) < .4 && touch > 0 ? a.still + dt * 2 : 0; if (a.still > .4 || a.t > 7) { a.rest = true; c.vx = c.vz = c.vy = c.r = c.rxv = c.rzv = 0; }
    if ((a.t > 2.4 || a.rest) && !a.done) { a.done = true; hits.push({ kind: 'stuck', dv: 3, cx: 0, cz: 1, nx: 0, nz: 1, speed: sp }); } return hits;
  }
  air = null; n = 0; edge = -9; plow = 0; bankHit = 0; plowT = 0;
  lamp(j) { const m = this.lm ||= new Map(); if (!m.has(j)) { this.road.ensure(j * 23 + 12); m.set(j, j * 23 + 5 < this.road.base ? null : this.road.lamp(j)); } return m.get(j); }
  lastCorner() { let b = null; for (const c of this.road.corners) if (c.i < this.pos.f + 4) b = c; return b; }
}
