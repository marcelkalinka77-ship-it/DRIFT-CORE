// Nieskończona trasa: krzywizna zmienia się płynnie (wejście – środek – wyjście), a pozycja powstaje z całkowania kierunku.
// Kierunek jazdy nie przekracza ±82° od osi trasy, więc droga nigdy nie przetnie samej siebie.
import { rng, noise, fbm, clamp, smooth, lerp } from './noise.js';

export const DS = 2, CHUNK = 30;
const HMAX = 1.42;
export const SHOULDER = 7.5;

export class Road {
  constructor(seed, kind = 0) { this.kind = kind; // 0: szeroka, 1: wąska leśna
   
    this.seed = seed >>> 0; this.r = rng(this.seed); this.nx = (this.seed % 977) * 1.37;
    this.s = []; this.base = 0; this.q = []; this.patches = []; this.corners = [];
    this.cur = { x: 0, z: 0, y: 0, h: 0, g: 0, w: kind ? 5 : 9 }; this.tg = 0; this.tw = this.cur.w; this.n = 0; this.leanL = .1; this.leanR = -.1; this.tl = .1; this.tr = -.1; this.sec = 0;
    this.push({ L: 130, k: 0, type: 'start' });
    this.ensure(60);
  }
  get end() { return this.base + this.s.length; }
  push(o) { this.q.push(o); }
  turn(A, R, type) { // A ze znakiem (+ w lewo)
    const r = this.r, sg = Math.sign(A); A = Math.abs(A);
    let l1 = clamp(R * (.45 + r() * .35), 12, 46), l2 = clamp(R * (.45 + r() * .45), 12, 52);
    let c = A * R - (l1 + l2) / 2; if (c < 4) { const f = A * R / ((l1 + l2) / 2 + 4); l1 *= f; l2 *= f; c = 4 * f; }
    this.push({ L: l1 + c + l2, l1, l2, k: sg / R, A, R, type, corner: true });
  }
  plan() {
    const r = this.r, h = this.ph ?? 0; let H = h;
    const go = (A, R, t) => { let e = H + A; if (Math.abs(e) > HMAX) A = Math.sign(e) * HMAX - H; if (Math.abs(A) < .22) return; this.turn(A, R, t); H += A; };
    const str = L => this.push({ L, k: 0, type: 'straight' });
    const dir = () => Math.abs(H) > .75 ? -Math.sign(H) : (r() < .5 ? -1 : 1);
    const nar = this.kind, t = nar ? .15 + r() * .85 : r();
    if (t < .2) { str(nar ? 30 + r() * 45 : 45 + r() * 95); }
    else if (t < .42) { go(dir() * (.6 + r() * .8), 75 + r() * 85, 'sweeper'); if (r() < .4) str(20 + r() * 40); }
    else if (t < .6) { go(dir() * (.8 + r() * .9), 40 + r() * 24, 'medium'); str(15 + r() * 35); }
    else if (t < .78) { let d = dir(); const n = 3 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { go(d * (.75 + r() * .55), 38 + r() * 26, 'esses'); d = -d; } }
    else { // serpentyny: najpierw ustawienie bokiem do osi, potem seria nawrotów
      let d = H >= 0 ? 1 : -1; if (Math.abs(H) < 1) go(d * 1.3 - H, 48 + r() * 22, 'medium');
      const n = 1 + Math.floor(r() * 4); for (let i = 0; i < n; i++) { str(32 + r() * 55); go(-Math.sign(H) * (2.35 + r() * .4), 25 + r() * 8, 'hairpin'); }
    }
    this.ph = H;
  }
  next() {
    if (!this.q.length) this.plan();
    const o = this.q[0], r = this.r, c = this.cur;
    if (!o.t) {
      o.t = 0; o.i0 = this.end; o.id = ++this.sec; o.off = 0;
      if (o.type !== 'start') {
        this.tg = o.type === 'hairpin' ? (r() - .5) * .07 : clamp((r() - .5) * .17 - clamp(c.y / 900, -.04, .04), -.085, .085);
        this.tw = this.kind ? (o.type === 'hairpin' ? 6.4 + r() * .6 : 4.5 + r() * 1.1) : o.type === 'hairpin' ? 10.6 + r() * 1 : 8.4 + r() * 2.2;
        this.tl = (r() - .45) * .9; this.tr = (r() - .45) * .9; if (r() < .6) this.tr = -this.tl * (.6 + r() * .4);
      }
      if (o.corner) {
        this.corners.push({ i: o.i0, k: o.k, A: o.A, R: o.R, type: o.type, L: o.L });
        o.rail = r() < (o.type === 'hairpin' ? .75 : .4) ? -Math.sign(o.k) : 0; // bariera po zewnętrznej
      }
      const n = 0; r();
      for (let j = 0; j < n; j++) { const kind = 'asp'; this.patches.push({ kind, i: o.i0 + r() * o.L / DS, l: (kind === 'ice' ? 5 + r() * 9 : 9 + r() * 22) / DS, o: (r() - .5) * 11, w: kind === 'ice' ? 2 + r() * 3 : 2.4 + r() * 3.6 }); }
    }
    const s = o.t; let k = o.k;
    if (o.corner) k *= s < o.l1 ? smooth(0, o.l1, s) : s > o.L - o.l2 ? smooth(0, o.l2, o.L - s) : 1;
    c.g += (this.tg - c.g) * .035; c.w += (this.tw - c.w) * .03; this.leanL += (this.tl - this.leanL) * .03; this.leanR += (this.tr - this.leanR) * .03;
    const nd = { i: this.end, x: c.x, z: c.z, y: c.y, h: c.h, k, w: c.w, b: clamp(k * 1.5, -.06, .06), sec: o.id, type: o.type, rail: 0, lL: this.leanL, lR: this.leanR, H: 1.15 + .85 * noise(this.end * .045, this.nx) };
    if (o.rail && s > o.l1 * .3 && s < o.L - o.l2 * .3) nd.rail = o.rail;
    this.s.push(nd);
    const hm = c.h + k * DS / 2; c.x += Math.sin(hm) * DS; c.z += Math.cos(hm) * DS; c.h += k * DS; c.y += c.g * DS;
    o.t += DS; if (o.t >= o.L) this.q.shift();
  }
  ensure(i) { while (this.end <= i) this.next(); }
  trim(i) { const n = i - this.base; if (n > 400) { this.s.splice(0, n); this.base = i; this.patches = this.patches.filter(p => p.i + p.l > i); while (this.corners.length > 1 && this.corners[1].i < i) this.corners.shift(); } }
  at(i) { return this.s[clamp(i | 0, this.base, this.end - 1) - this.base]; }
  point(f, o = 0) { this.ensure(Math.ceil(f) + 2); const a = this.at(Math.floor(f)), b = this.at(Math.floor(f) + 1), t = f - Math.floor(f), h = lerp(a.h, b.h, t), x = lerp(a.x, b.x, t), z = lerp(a.z, b.z, t); return { x: x + Math.cos(h) * o, z: z - Math.sin(h) * o, h, y: lerp(a.y, b.y, t) }; }
  // rzut punktu na oś drogi, startując od wskazówki
  locate(x, z, hint, out = {}) {
    let f = hint; this.ensure(Math.ceil(f) + 12);
    for (let n = 0; n < 8; n++) {
      const a = this.at(Math.round(f)), dx = x - a.x, dz = z - a.z, al = dx * Math.sin(a.h) + dz * Math.cos(a.h), o = dx * Math.cos(a.h) - dz * Math.sin(a.h);
      const d = al / DS / Math.max(.35, 1 - o * a.k), nf = clamp(Math.round(f) + clamp(d, -8, 8), this.base, this.end - 1), done = Math.abs(d) < .75;
      f = nf; if (done) { const hh = a.h + a.k * al, px = a.x + Math.sin(a.h) * al, pz = a.z + Math.cos(a.h) * al; out.f = f; out.o = (x - px) * Math.cos(hh) - (z - pz) * Math.sin(hh); return out; }
      this.ensure(Math.ceil(f) + 12);
    }
    const a = this.at(Math.round(f)); out.f = f; out.o = (x - a.x) * Math.cos(a.h) - (z - a.z) * Math.sin(a.h); return out;
  }
  // profil zaspy w funkcji odległości od krawędzi jezdni
  bank(d, H, rail) {
    if (d <= 0) return 0;
    if (rail) return d < 1.1 ? .12 * d : .13 + (H * .8) * smooth(1.1, 4, d);
    return H * (smooth(.15, 2.1, d) - .34 * smooth(3, 6.8, d));
  }
  surf(f, o, w, out) {
    let ice = 0, asp = 0;
    for (const p of this.patches) { const a = (f - p.i) / p.l; if (a > 1.1 || a < -1.1) continue; const b = (o - p.o) / p.w, d = Math.sqrt(a * a + b * b), v = 1 - smooth(.55, 1.05, d); if (p.kind === 'ice') ice = Math.max(ice, v); else asp = Math.max(asp, v); }
    out.ice = ice; out.asp = asp * (1 - ice); const e = smooth(w - 2.1, w + .1, Math.abs(o)), z = noise(f * .021 + 5, this.nx), q = noise(f * .16, o * .32 + this.nx); if (this.kind) { out.fresh = Math.max(smooth(w - 1.5, w + .1, Math.abs(o)), .1 + smooth(.4, .85, q * .6 + z * .5) * .6, .5 * Math.exp(-((o / w) ** 2) / .012)); return out; } out.fresh = Math.max(e, smooth(.52, .9, q * .62 + z * .5) * .55); return out;
  }
  // wysokość dla fizyki i geometrii: vis=true daje pełną zaspę
  height(f, o, vis) {
    const i = Math.floor(f), a = this.at(i), b = this.at(i + 1), t = f - i, w = lerp(a.w, b.w, t), d = Math.abs(o) - w;
    let y = lerp(a.y, b.y, t) - clamp(o, -w - 1, w + 1) * lerp(a.b, b.b, t);
    { const x = Math.abs(o) / w, rut = Math.exp(-((x - .27) ** 2) / .006) + Math.exp(-((x - .62) ** 2) / .005) * .7; if (d < 0) y -= rut * .022 * (.4 + noise(f * .06, this.nx + 7)); }
    y += (noise(f * .55, o * .45 + this.nx) - .5) * .05 + (noise(f * .97 + 9, o * .8 + this.nx) - .5) * .014;
    if (d > 0) { const H = lerp(a.H, b.H, t), rail = (o > 0 ? 1 : -1) === a.rail; const p = this.bank(d, H, rail); y += vis ? p * (.82 + .36 * noise(f * .8, o * .7 + 40)) : Math.min(p * .28, .4); }
    return y;
  }
  // teren poza drogą: mieszanka wysokości najbliższych odcinków, nachyleń i wzgórz
  terrain(x, z, list, out) {
    let best = 1e9, bi = null, W = 0, Y = 0;
    for (const a of list) {
      const dx = x - a.x, dz = z - a.z, o = dx * Math.cos(a.h) - dz * Math.sin(a.h), D = dx * dx + dz * dz; if (D < best) { best = D; bi = a; }
      const e = 1 / (D * D + 40), d = Math.max(0, Math.sqrt(D) - a.w - 3);
      Y += e * (a.y + (o > 0 ? a.lL : a.lR) * Math.min(d, 55) * .55 + a.H * .62); W += e;
    }
    const dx = x - bi.x, dz = z - bi.z, d = Math.abs(best < 900 ? Math.sqrt(Math.max(0, best - (dx * Math.sin(bi.h) + dz * Math.cos(bi.h)) ** 2)) : Math.sqrt(best)) - bi.w;
    out.d = d; out.a = bi;
    out.y = Y / W + smooth(5, 60, d) * (fbm(x * .011 + this.nx, z * .011) - .5) * 26 + smooth(4, 14, d) * (fbm(x * .09, z * .09 + this.nx, 3) - .45) * 2.1;
    return out;
  }
  // latarnie: co ok. 46 m po jednej stronie, odcinkami oświetlone i ciemne
  lamp(j) { const i = j * 23 + 7, a = this.at(i), zone = noise(j * .11 + 3.3, this.nx) ; if (j > 5 && zone < (this.kind ? .6 : .3)) return null; const sd = noise(Math.floor(j / 6) * 7.7, this.nx) > .5 ? 1 : -1; const s = a.rail === sd ? -sd : sd, o = s * (a.w + 2.1), p = this.point(i, o); return { i, sd: s, x: p.x, z: p.z, h: a.h, y: this.height(i, o, true) - .25, base: a.y }; }
  near(x, z, i, span, rad, step = 3) { const l = [], r2 = rad * rad; for (let j = Math.max(this.base, i - span); j < Math.min(this.end, i + span); j += step) { const a = this.at(j), dx = a.x - x, dz = a.z - z; if (dx * dx + dz * dz < r2) l.push(a); } return l; }
  // drzewa i krzewy fragmentu (deterministycznie z ziarna, więc identyczne u wszystkich graczy)
  scatter(c) {
    const r = rng(this.seed * 31 + c * 7919), i0 = c * CHUNK, trees = [], bushes = []; this.ensure(i0 + CHUNK + 90);
    const L = CHUNK * DS, mid = this.at(i0 + CHUNK / 2), list = this.near(mid.x, mid.z, i0 + CHUNK / 2, 130, 135, 2), t = {};
    const put = (d, sd, arr, min, make) => {
      const f = i0 + r() * CHUNK, a = this.at(Math.floor(f)), o = sd * (a.w + d); if (sd === Math.sign(a.k) && Math.abs(o * a.k) > .82) return;
      const p = this.point(f, o); this.terrain(p.x, p.z, list, t); if (t.d < min) return; arr.push(make(p, t));
    };
    for (const sd of [-1, 1]) {
      for (let n = 0; n < L * .4; n++) put(4.3 + r() * 5.5, sd, trees, 3.9, (p, t) => { const k = r(); return { x: p.x, z: p.z, y: t.y, d: t.d, p: k < .38 ? 4 : k < .6 ? 0 : k < .78 ? 1 : k < .94 ? 2 : 3, s: k < .38 ? .38 + r() * .72 : .62 + r() * .62, r: r() * 6.28, c: r() }; });
      for (let n = 0; n < L * 1.3; n++) put(9 + 50 * Math.pow(r(), 1.45), sd, trees, 5, (p, t) => { const k = r(); return { x: p.x, z: p.z, y: t.y, d: t.d, p: k < .32 ? 0 : k < .6 ? 1 : k < .8 ? 2 : k < .92 ? 3 : 4, s: .8 + r() * .62, r: r() * 6.28, c: r() }; });
      for (let n = 0; n < L * 1.5; n++) put(2.9 + 5.5 * r() * r(), sd, bushes, 2.5, (p, t) => ({ x: p.x, z: p.z, y: t.y, d: t.d, p: r() < .55 ? 5 : 6, s: .6 + r() * .85, r: r() * 6.28, c: r() }));
    }
    for (const b of bushes) if (b.d < 5.5) { const q = this.locate(b.x, b.z, i0 + CHUNK / 2); b.y = Math.min(b.y, this.height(q.f, q.o, true)) - .12; }
    return { trees, bushes };
  }
}
export const TRUNK = [.26, .3, .22, .24, .1];
