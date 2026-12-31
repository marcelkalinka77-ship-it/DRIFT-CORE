// Model pojazdu RWD: silnik – sprzęgło – skrzynia – dyferencjał – 4 opony z łączonym poślizgiem – 4 kolumny zawieszenia.
import { clamp, lerp, smooth } from './noise.js';
const G = 9.81, RPM = 9.5493;

const table = (c, x) => { if (x <= c[0][0]) return c[0][1]; for (let i = 1; i < c.length; i++) if (x < c[i][0]) { const a = c[i - 1], b = c[i]; return lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return 0; };

export class Car {
  constructor(spec) { this.setSpec(spec); this.reset(0, 0, 0, 0); }
  setSpec(s) { this.spec = s; const g = s.geo; this.pos = [[g.t, g.a], [-g.t, g.a], [g.t, -g.b], [-g.t, -g.b]]; /* PL PP TL TP */ }
  reset(x, z, h, y) {
    Object.assign(this, { x, z, h, y: y + .02, vx: 0, vz: 0, vy: 0, r: 0, rx: 0, rz: 0, rxv: 0, rzv: 0, steer: 0, thr: 0, brk: 0, hb: 0, we: 0, gear: 0, want: 0, shiftT: 0, clutch: 0, boost: 0, ax: 0, ay: 0, slip: 0, u: 0, v: 0, speed: 0, stalled: false, limiter: 0, sRev: false, load: 0, spin: 0 });
    this.w = this.pos.map(() => ({ w: 0, a: 0, N: this.spec.mass * G / 4, c: 0, fy: 0, slide: 0, surf: 'snow', mu: .5, y: 0, gx: 0, gz: 0, roll: 0 }));
    this.on = false; this.temp ??= 18; this.sx = this.intent = this.press = 0;
  }
  get rpm() { return this.we * RPM; }
  ratio(g = this.gear) { const s = this.spec; return g === 0 ? 0 : (g < 0 ? -3.75 : s.gears[g - 1]) * s.fd; }
  shift(d) { const n = clamp((this.shiftT > 0 ? this.want : this.gear) + d, -1, this.spec.gears.length); if (n === this.gear || (n < 0 && this.u > 2.5)) return false; this.hold = .9; this.want = n; this.shiftT = .3; this.shiftDur = this.shiftT; return true; }

  // próba zmiany bez sprzęgła: zgrzyt i szarpnięcie, bieg zostaje
  grind() { if (!this.on || !this.gear) return; this.we *= .93; const k = this.spec.mass; this.rxv += .22; const h = this.h, f = this.speed > 1 ? .22 : 0; this.vx -= Math.sin(h) * f; this.vz -= Math.cos(h) * f; }

  // inp: thr brk steer hb clutch(0..1 wciśnięte) | box: auto/seq/manual
  step(dt, inp, env, o) {
    const s = this.spec, { a: A, b: B, r: R } = s.geo, WHEELBASE = A + B, POS = this.pos, q8 = s.red / 7850, m = s.mass, W = this.w , sh = Math.sin(this.h), ch = Math.cos(this.h);
    let u = this.vx * sh + this.vz * ch, v = this.vx * ch - this.vz * sh; this.u = u; this.v = v; const spd = Math.hypot(u, v); this.speed = spd;
    this.slip = spd > 3 ? Math.atan2(v, Math.abs(u)) : 0;
    const rate = (c, t, up, dn) => c + clamp(t - c, -dn * dt, up * dt);
    this.thr = rate(this.thr, inp.thr, inp.analog ? 12 : 3.4, 7); this.brk = rate(this.brk, inp.brk, 5, 9); this.hb = rate(this.hb, inp.hb, 9, 9);

    // skrzynia
    const auto = o.box === 'auto', manual = o.box === 'manual', nG = s.gears.length;
    let thr = this.thr, brk = this.brk;
    if (auto) {
      if (inp.brk > .1 && !this.sB && Math.abs(u) < .8) this.sRev = true; if (inp.thr > .1 && u > -.8) this.sRev = false; this.sB = inp.brk > .1;
      if (this.sRev && u < 1.2) { [thr, brk] = [brk, thr]; if (this.gear !== -1 && !this.shiftT) { this.want = -1; this.shiftT = this.shiftDur = .3; } }
      else if (this.gear < 1 && !this.shiftT && inp.thr > .1) { this.want = 1; this.shiftT = this.shiftDur = .3; }
      else if (this.gear > 0 && !this.shiftT && this.on) {
        const wr = Math.abs((W[2].w + W[3].w) / 2), rw = wr * this.ratio() * RPM, rv = Math.abs(u) / R * this.ratio() * RPM, sliding = Math.abs(this.slip) > .16 && spd > 6;
        this.hold = Math.max(0, (this.hold || 0) - dt); this.redT = rw > 7200 * q8 && thr > .5 ? (this.redT || 0) + dt : 0;
        if (this.gear < 2 && this.redT > .4 && spd > 3.5) { this.redT = 0; this.shift(1); }
        else if (this.gear < nG && rw > (sliding ? 7350 : 3000 + 4150 * thr) * q8 && rv > (sliding ? 5200 : 2300 + 2300 * thr) * q8) this.shift(1);
        else if (!this.hold && this.gear > (spd > 4.5 ? 2 : 1)) { const lo = rv * s.gears[this.gear - 2] / s.gears[this.gear - 1]; if (lo < (sliding ? 4300 : 2100 + 2100 * thr) * q8 && (sliding || rw < 5200)) this.shift(-1); }
      }
    }
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= this.shiftDur * .45) this.gear = this.want; if (this.shiftT <= 0) this.shiftT = 0; thr *= .15; }

    // klawisze dają oś, która narasta i wraca płynnie, zamiast skoku od zera do pełnego skrętu
    let sx = this.sx || 0; if (inp.analog) sx = inp.steer; else { const t = inp.steer, back = t === 0 || t * sx < 0; sx += clamp(t - sx, -1, 1) === 0 ? 0 : clamp(t - sx, -dt * (back ? 7 : lerp(4.2, 2.1, smooth(4, 24, spd))), dt * (back ? 7 : lerp(4.2, 2.1, smooth(4, 24, spd)))); } this.sx = sx;
    // stopa kierowcy: na prostej nie mieli kołami, a dopiero długi skręt, ręczny lub trwający drift daje pełny gaz
    this.intent = this.hb > .3 || inp.clutch > .5 ? 1.1 : Math.max(0, (this.intent || 0) - dt); if (this.intent < .35 && inp.thr > .5 && Math.abs(this.slip) > (this.was ? .17 : .42)) this.intent = .35; this.was = this.intent > 0;
    this.press = Math.abs(sx) > .55 && inp.thr > .6 && spd > 5 ? (this.press || 0) + dt : 0; if (this.press > .22) this.intent = Math.max(this.intent, .7); // skręt i gaz w podłodze to świadome zerwanie tyłu
    if (spd > 7 && (this.lift = inp.thr < .1 ? .5 : Math.max(0, (this.lift || 0) - dt)) > 0 && Math.abs(sx) > .5 && inp.thr > .5) this.intent = Math.max(this.intent, .8); // odjęcie i ponowne dodanie gazu w łuku
    if (o.trac && !this.hb && this.gear && this.intent <= 0) { const over = Math.abs((W[2].w + W[3].w) / 2 * R) - Math.abs(u) - Math.max(2.4, spd * .22) * (1 - .6 * smooth(.05, .3, Math.abs(this.slip))); thr *= clamp(1 - over * .5, .06, 1); }

    if (o.stab > 0) thr *= 1 - Math.min(.85, o.stab * 1.5) * smooth(.55, .95, Math.abs(this.slip)); // odjęcie gazu, zanim auto się obróci

    // kierownica: koła samoczynnie ustawiają się w kierunku jazdy (wyprzedzenie sworznia), kierowca dodaje swój skręt
    const lock = s.lock * Math.PI / 180, fwd = Math.max(0, u), dirF = fwd > 2.5 ? Math.atan2(v + this.r * A, Math.max(fwd, 3)) * smooth(2.5, 7, fwd) : 0;
    const range = inp.analog ? lock : lerp(Math.min(lock * .92, .64), .12, smooth(1, 20, spd)) + Math.min(lock * .42, Math.abs(this.slip) * .6), inw = !inp.analog && sx * this.slip < 0 ? 1 - .72 * smooth(.16, .5, Math.abs(this.slip)) * o.assist : 1;
    const tgt = clamp(sx * range * inw + clamp(dirF, -lock, lock) * o.assist, -lock, lock);
    this.steer += clamp(tgt - this.steer, -3.8 * dt, 3.8 * dt);

    // silnik
    const rpm = this.we * RPM; let Te = 0;
    if (this.on) {
      if (rpm > s.red) this.limiter = .045; this.limiter = Math.max(0, this.limiter - dt);
      const idle = clamp((s.idle + (this.temp < 50 ? 230 : 0) - rpm) / 450, 0, .4), t = this.limiter > 0 ? 0 : Math.max(thr, idle);
      const spool = s.turbo ? clamp((rpm - 1100) / 900, 0, 1) * thr : 1; this.boost += (spool - this.boost) * dt * (spool > this.boost ? 3.2 : 5);
      const full = table(s.curve, rpm) * s.power * (s.turbo ? .5 + .5 * this.boost : 1) * (this.temp > 118 ? .5 : 1);
      Te = full * t; this.load = t;
    } else this.load = 0;
    const Tf = 14 + rpm * .0062;
    Te -= this.we > .5 ? Tf : 0; if (this.cranking) { Te += 60 * clamp((26 - this.we) / 10, 0, 1); }
    // sprzęgło
    const G0 = this.ratio(), wr = (W[2].w + W[3].w) / 2, gs = wr * G0; let eng;
    if (manual) { eng = 1 - inp.clutch; if (o.stab > 0 && Math.abs(gs) * RPM < 1000) eng *= clamp((rpm - 700) / 900, 0, 1); } // pomoc: silnik nie gaśnie przy ruszaniu
    else { eng = !this.on && !G0 ? 0 : clamp((rpm - 850 - thr * (s.turbo ? 900 : 700)) / 1300, 0, 1) * (thr > .04 ? 1 : 0); if (Math.abs(gs) * RPM > 1150) eng = 1; if (inp.clutch || this.hb > .3 || rpm < 780) eng = 0; }
    if (this.shiftT > 0 || !this.gear) eng = 0;
    this.clutch = rate(this.clutch, eng, 9, 16);
    const cap = s.cap * this.clutch;

    // zawieszenie + opony
    const k0 = m / 4 * 150 * s.stiff, c0 = m / 4 * 13.5 * s.damp * Math.sqrt(s.stiff), arb = 9000 * s.stiff; let Fz = 0, Mx = 0, Mz = 0;
    for (let i = 0; i < 4; i++) {
      const w = W[i], [xi, zi] = POS[i], px = this.x + ch * xi + sh * zi, pz = this.z - sh * xi + ch * zi; env(px, pz, w);
      const yb = this.y + xi * Math.sin(this.rz) - zi * Math.sin(this.rx), c = clamp(w.y - yb + .065, -.02, .16), cd = clamp((c - w.c) / dt, -2.5, 2.5); w.c = c; w.cd = cd;
    }
    for (let i = 0; i < 4; i++) {
      const w = W[i], [xi, zi] = POS[i]; let F = k0 * w.c + c0 * w.cd + arb * (w.c - W[i ^ 1].c); if (w.c > .13) F += (w.c - .13) * 4e5; F = clamp(F, 0, m * G * 1.6); if (w.c <= 0) F = 0;
      w.N = F; Fz += F; Mx -= zi * F; Mz += xi * F;
    }
    let FF = 0, FL = 0, My = 0; const den0 = 1.6, tr = [0, 0, 0, 0], kT = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const w = W[i], [xi, zi] = POS[i], dl = i < 2 ? this.steer * (1 + (xi * this.steer > 0 ? .06 : -.03)) : 0, cd = Math.cos(dl), sd = Math.sin(dl);
      const fu = u - this.r * xi, vl = v + this.r * zi, vlo = fu * cd + vl * sd, vla = vl * cd - fu * sd, den = Math.max(Math.abs(vlo), den0);
      const kx = (w.w * R - vlo) / den, ky = -vla / den, S = Math.hypot(kx, ky) + 1e-6;
      const mu = w.mu * s.grip * (i < 2 ? 1.07 : .985) * (1 - .05 * (w.N * 4 / (m * G) - 1)), F = mu * w.N * Math.sin(1.42 * Math.atan(7.5 * S)); // szczyt przy ok. 25% poślizgu, potem łagodny spadek
      const Fx = F * kx / S; let Fy = F * ky / S; w.fy += (Fy - w.fy) * Math.min(1, dt * (22 + spd * 5)); Fy = w.fy;
      kT[i] = F / S / den * R * R; tr[i] = Fx * R; w.slide = Math.hypot(w.w * R - vlo, vla); w.kx = kx;
      const ff = Fx * cd - Fy * sd, fl = Fx * sd + Fy * cd; FF += ff; FL += fl; My += zi * fl - xi * ff;
      // opór toczenia i kopny śnieg
      const rr = w.N * w.roll, vv = Math.max(.6, Math.hypot(fu, vl)); FF -= rr * fu / vv; FL -= rr * vl / vv; My -= rr * (zi * vl - xi * fu) / vv;
      const nx = -w.N * w.gx, nz = -w.N * w.gz; FF += nx * sh + nz * ch; FL += nx * ch - nz * sh;
    }
    // napęd: układ niejawny (silnik + dwa koła), stabilny przy dużych przełożeniach
    const Iw = 1.35, Ie = .19, K = 26, Dd = 60 + 1500 * s.diff, H = G0 / 2;
    let tc = 0;
    const solve = (Kc, Tc) => {
      const a11 = Ie / dt + Kc, a12 = -Kc * H, a22 = Iw / dt + Kc * H * H + kT[2] + Dd, a33 = Iw / dt + Kc * H * H + kT[3] + Dd, a23 = Kc * H * H - Dd;
      const b1 = Ie / dt * this.we + Te - Tc, b2 = Iw / dt * W[2].w + kT[2] * W[2].w - tr[2] + H * Tc, b3 = Iw / dt * W[3].w + kT[3] * W[3].w - tr[3] + H * Tc;
      const q = a12 / a11, c22 = a22 - q * a12, c23 = a23 - q * a12, c33 = a33 - q * a12, d2 = b2 - q * b1, d3 = b3 - q * b1, D = c22 * c33 - c23 * c23;
      const w2 = (d2 * c33 - d3 * c23) / D, w3 = (d3 * c22 - d2 * c23) / D; return [(b1 - a12 * (w2 + w3)) / a11, w2, w3];
    };
    // quattro: sprzęgło międzyosiowe oddaje moment na przód, gdy tył zaczyna się ślizgać
    const Tf4 = s.awd ? clamp(((W[2].w + W[3].w) - (W[0].w + W[1].w)) / 2 * 75, -500, thr > .1 ? 1500 : 500) * (this.hb > .3 ? 0 : 1) : 0; if (Tf4) { tr[2] += Tf4 / 2; tr[3] += Tf4 / 2; tr[0] -= Tf4 / 2; tr[1] -= Tf4 / 2; }
    let S = solve(G0 && cap > 1 ? K : 0, 0);
    if (G0 && cap > 1) { tc = K * (S[0] - H * (S[1] + S[2])); if (Math.abs(tc) > cap) { tc = Math.sign(tc) * cap; S = solve(0, tc); } }
    this.we = clamp(S[0], 0, 880); this.torque = tc; W[2].w = S[1]; W[3].w = S[2];
    for (let i = 0; i < 2; i++) W[i].w = (W[i].w * (Iw / dt + kT[i]) - tr[i]) / (Iw / dt + kT[i]);
    // hamulce (ABS na przodzie trzyma opony w okolicy szczytu)
    const BT = 4300 * m / 1460; for (let i = 0; i < 4; i++) {
      const w = W[i], f = i < 2; let Tb = brk * BT * (f ? s.bias : 1 - s.bias) / 1; if (brk && this.on && w.kx < -.22 && spd > 2.5 && !this.hb) Tb *= .12; // ABS
      if (!f) Tb = Math.max(Tb, this.hb * 2600 * m / 1460); if (Tb > 0) { const dw = Tb / (Iw / dt + kT[i]); w.w = Math.abs(w.w) <= dw ? 0 : w.w - Math.sign(w.w) * dw; }
      w.a += w.w * dt;
    }
    // Automatyczne gasniecie przy niskich obrotach wylaczone: silnik nie powinien gasnac podczas normalnej jazdy.
    // nadwozie
    const drag = .42; FF -= drag * u * spd; FL -= drag * 1.9 * v * spd;
    if (o.stab > 0 && Math.abs(this.slip) > .75 && this.r * this.slip < 0) My -= this.r * o.stab * smooth(.75, 1.25, Math.abs(this.slip)) * s.inertia * 3.2; // wyłapanie obrotu
    if (o.stab > 0 && this.intent <= 0 && spd > 3) { const want = this.u * Math.tan(clamp(this.steer - dirF * o.assist, -.5, .5)) / WHEELBASE; My -= clamp(this.r - want, -1.2, 1.2) * o.stab * 4.4 * s.inertia * smooth(3, 8, spd); My += this.slip * o.stab * 5 * s.inertia * smooth(3, 8, spd) * (this.u > 0 ? 1 : 0); }
    // utrzymanie poślizgu: gaz trzyma kąt, a kierownica go pogłębia albo prostuje
    const sa = Math.abs(this.slip), ds = (sa - (this.sa0 ?? sa)) / dt; this.sa0 = sa; this.dsf = (this.dsf || 0) + (clamp(ds, -6, 6) - (this.dsf || 0)) * Math.min(1, dt * 18);
    { const dp = Math.max(W[0].d ?? -9, W[1].d ?? -9, W[2].d ?? -9, W[3].d ?? -9), k = smooth(.3, 1.6, dp); this.deep = k; if (k > 0) { My -= this.r * s.inertia * k * 3.4; this.r = clamp(this.r, -4 + 2.4 * k, 4 - 2.4 * k); } }
    if (o.stab > 0 && this.deep < .3 && this.thr > .3 && sa > .15 && sa < 1.5 && spd > 5 && u > 1 && this.hb < .3) { const sg = Math.sign(this.slip), tgA = clamp(.52 - sg * sx * .24, .1, .78), out = sg * sx > .3 ? .5 : 1, hold = clamp((tgA - sa) * 12 - this.dsf * 3.6, -10, 5 * out) * smooth(.15, .28, sa) * smooth(4, 8, spd); My -= sg * hold * o.stab * 2 * s.inertia; const push = this.thr * smooth(.25, .6, sa) * lerp(3.4, 0, smooth(12, 21, spd)) * o.stab * m, vx = u / spd, vy = v / spd; FF += push * vx; FL += push * vy; }
    const hc = s.cg; Mx += -hc * FF * .92; Mz += hc * FL * .92;
    this.ax += (FF / m - this.ax) * Math.min(1, dt * 14); this.ay += (FL / m - this.ay) * Math.min(1, dt * 14);
    this.vx += (FL * ch + FF * sh) / m * dt; this.vz += (-FL * sh + FF * ch) / m * dt; this.r += My / s.inertia * dt;
    this.vy += (Fz / m - G) * dt; this.y += this.vy * dt;
    this.rxv += (Mx - this.rxv * 900) / (m * 1.45) * dt; this.rzv += (Mz - this.rzv * 700) / (m * .42) * dt; this.rx = clamp(this.rx + this.rxv * dt, -.5, .5); this.rz = clamp(this.rz + this.rzv * dt, -.4, .4);
    if (spd < .12 && Math.abs(this.r) < .06 && (this.hb > .5 || (thr < .03 && (brk > .3 || !this.on)))) { this.vx = this.vz = this.r = 0; }
    this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.r * dt;
    this.spin = (W[2].w + W[3].w) / 2 * R - u;
    // temperatura
    const amb = -6, heat = this.on ? .3 + this.we * RPM / 7000 * (.3 + thr * .9) : 0, cool = clamp((this.temp - 84) / 12, 0, 1) * (1.2 + spd * .05);
    this.temp += (heat - cool - (this.temp - amb) * .0016) * dt; this.temp = Math.min(this.temp, 132); // Ochrona termiczna ogranicza moc, ale nie wylacza automatycznie silnika podczas jazdy.
  }

  // zderzenie z pionowym walcem (pień, słupek); zwraca zmianę prędkości i punkt
  hitCircle(px, pz, rad, mv) {
    const sh = Math.sin(this.h), ch = Math.cos(this.h), dx = px - this.x, dz = pz - this.z, lx = dx * ch - dz * sh, g = this.spec.geo, zc = (g.zf + g.zr) / 2, lz = dx * sh + dz * ch, hx = g.hx, hz = (g.zf - g.zr) / 2;
    if (Math.abs(lx) > hx + rad || Math.abs(lz - zc) > hz + rad) return null;
    let cx = clamp(lx, -hx, hx), cz = clamp(lz, zc - hz, zc + hz), nx = cx - lx, nz = cz - lz, d = Math.hypot(nx, nz);
    if (d > rad) return null;
    if (d < 1e-5) { const ex = hx - Math.abs(lx), ez = hz - Math.abs(lz - zc); if (ex < ez) { nx = -Math.sign(lx || 1); nz = 0; d = -ex; } else { nx = 0; nz = -Math.sign(lz - zc || 1); d = -ez; } } else { nx /= d; nz /= d; }
    if (mv) { this.vx -= mv.vx; this.vz -= mv.vz; const h = this.impulse(cx, cz, nx, nz, Math.min(rad - d, .02), .1, .2, .5); this.vx += mv.vx; this.vz += mv.vz; return h; }
    return this.impulse(cx, cz, nx, nz, rad - d, .08, .45);
  }
  // cx,cz punkt w układzie auta, n normalna skierowana w stronę auta
  impulse(cx, cz, nx, nz, pen, e, fr, sh2 = 1) {
    const sh = Math.sin(this.h), ch = Math.cos(this.h), m = this.spec.mass, I = this.spec.inertia, u = this.vx * sh + this.vz * ch, v = this.vx * ch - this.vz * sh;
    this.x += (nx * ch + nz * sh) * pen; this.z += (-nx * sh + nz * ch) * pen;
    const vx = v + this.r * cz, vz = u - this.r * cx, vn = vx * nx + vz * nz; if (vn >= 0) return { dv: 0, cx, cz };
    const rn = cz * nx - cx * nz, J = -(1 + e) * vn / (1 / m + rn * rn / I) * sh2, tx = -nz, tz = nx, vt = vx * tx + vz * tz, rt = cz * tx - cx * tz, Jt = clamp(-vt / (1 / m + rt * rt / I), -fr * J, fr * J);
    const jx = nx * J + tx * Jt, jz = nz * J + tz * Jt; this.vx += (jx * ch + jz * sh) / m; this.vz += (-jx * sh + jz * ch) / m; this.r += (cz * jx - cx * jz) / I;
    this.rzv += jx * .25 / m; this.rxv -= jz * .18 / m;
    return { dv: Math.hypot(jx, jz) / m, cx, cz, nx, nz };
  }
}
