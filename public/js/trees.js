// Proceduralne świerki, jodły, sosny i krzewy: 3 poziomy szczegółów, kiście z igłami i śniegiem.
import { THREE, U, canvas, ctex, mergeGeo } from './shared.js';
import { rng } from './noise.js';

function atlasCanvas() {
  const W = 1024, H = 1024, r = rng(7);
  return canvas(W, H, x => {
    x.lineCap = 'round';
    const needle = (px, py, a, l, c, w = 1.5) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); };
    const green = () => { const k = r(); return `rgb(${22 + k * 30 | 0},${36 + k * 38 | 0},${27 + k * 22 | 0})`; };
    const white = a => { const k = 205 + r() * 50 | 0; return `rgba(${k - 8},${k},${Math.min(255, k + 7)},${a})`; };
    // kiście: 0 i 1, każda 512x360
    for (let q = 0; q < 2; q++) {
      const ox = q * 512, cy = 180, len = 490;
      const twigs = [];
      for (let t = 0; t < 1; t += .028) for (const sd of [-1, 1]) { const l = (Math.sin(Math.min(1, t * 1.5 + .16) * 1.57) * (1 - t * .82)) * 172 * (.75 + r() * .3), a = sd * (.95 - t * .35 + (r() - .5) * .16); twigs.push([ox + 8 + t * len, cy, a, Math.max(16, l)]); }
      x.strokeStyle = '#33261c'; x.lineWidth = 7; x.beginPath(); x.moveTo(ox + 2, cy); x.lineTo(ox + len * .92, cy); x.stroke();
      const pts = [];
      for (const [px, py, a, l] of twigs) {
        x.strokeStyle = '#2c2219'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
        for (let d = 3; d < l + 5; d += 2.6) { const qx = px + Math.cos(a) * d, qy = py + Math.sin(a) * d; for (const s of [-1, 1]) for (let e = 0; e < 2; e++) needle(qx, qy, a + s * (.55 + r() * .6), 9 + r() * 8, green(), 1.7); if (r() < .5) pts.push([qx, qy, a]); }
      }
      for (let d = 0; d < len; d += 2) for (const s of [-1, 1]) needle(ox + 6 + d, cy, s * (.6 + r() * .5), 11 + r() * 7, green(), 1.8);
      // śnieg: nieregularne poduszki wzdłuż gałązek
      for (const [qx, qy, a] of pts) { const n = Math.sin(qx * .037 + q * 9) * Math.cos(qy * .051) + r() * .9; if (n < (q ? .12 : .34)) continue; x.fillStyle = white(.72 + r() * .28); const s = 4 + r() * 6.5; x.beginPath(); x.ellipse(qx, qy, s * 1.7, s * .85, a, 0, 6.3); x.fill(); }
      for (let d = 0; d < len * .95; d += 6) if (r() < .8) { x.fillStyle = white(.9); x.beginPath(); x.ellipse(ox + 8 + d, cy + (r() - .5) * 8, 9 + r() * 5, 5 + r() * 4, 0, 0, 6.3); x.fill(); }
      for (let n = 0; n < 900; n++) { const p = pts[r() * pts.length | 0]; needle(p[0], p[1], p[2] + (r() < .5 ? -1 : 1) * (.6 + r() * .5), 10 + r() * 7, r() < .55 ? green() : white(.8), 1.5); }
    }
    // krzew: gołe gałązki ze śniegiem, 512x512
    const br = (px, py, a, l, w, d) => { const ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l; x.strokeStyle = d < 2 ? '#3a2d24' : '#4b3b30'; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke(); x.strokeStyle = white(.95); x.lineWidth = w * .8 + 1.1; x.beginPath(); x.moveTo(px, py - w * .6 - .6); x.lineTo(ex, ey - w * .6 - .6); x.stroke(); if (d < 5) { const n = d < 1 ? 3 : 2; for (let i = 0; i < n; i++) br(ex, ey, a + (r() - .5) * 1.25, l * (.66 + r() * .22), Math.max(1.1, w * .66), d + 1); } };
    x.save(); x.beginPath(); x.rect(0, 400, 512, 560); x.clip(); for (let i = 0; i < 9; i++) br(150 + i * 26, 958, -1.57 + (i - 4) * .17 + (r() - .5) * .3, 110 + r() * 40, 5.5, 0); x.restore();
    // kora świerka i sosny
    for (const [ox, c1, c2] of [[560, [58, 48, 42], [92, 80, 70]], [780, [88, 58, 40], [132, 90, 62]]]) {
      x.fillStyle = `rgb(${c1})`; x.fillRect(ox, 400, 200, 560);
      for (let n = 0; n < 1500; n++) { const k = r(), g = c1.map((v, i) => v + (c2[i] - v) * k | 0); x.fillStyle = `rgba(${g},.8)`; x.fillRect(ox + r() * 196, 400 + r() * 550, 2 + r() * 9, 4 + r() * 20); }
      for (let n = 0; n < 420; n++) { x.fillStyle = 'rgba(16,12,10,.55)'; x.fillRect(ox + r() * 198, 400 + r() * 545, 1.5, 8 + r() * 26); }
      for (let n = 0; n < 260; n++) { x.fillStyle = white(.75); x.beginPath(); x.ellipse(ox + 20 + r() * 44, 400 + r() * 556, 2 + r() * 7, 3 + r() * 12, 0, 0, 6.3); x.fill(); }
    }
  });
}
const S = 1024, uvA = q => [q * 512 / S, 1 - 360 / S, 512 / S, 360 / S];
const BARK = [[560 / S, 1 - 958 / S, 200 / S, 556 / S], [780 / S, 1 - 958 / S, 200 / S, 556 / S]], BUSH = [0, 1 - 959 / S, .5, 556 / S];

function trunk(h, r0, r1, seg, bark, lean, rnd, rings = 5) {
  const g = { p: [], n: [], u: [], c: [], i: [] }, [a, b, w, k] = BARK[bark];
  for (let j = 0; j <= rings; j++) { const t = j / rings, y = -.5 + (h + .5) * t, r = (r0 + (r1 - r0) * t) * (j ? 1 : 1.35); for (let i = 0; i <= seg; i++) { const f = i / seg * 6.2832; g.p.push(Math.cos(f) * r + lean * t * t, y, Math.sin(f) * r); g.n.push(Math.cos(f), .1, Math.sin(f)); g.u.push(a + w * (.02 + .96 * i / seg), b + k * t); const s = .34 + .3 * t; g.c.push(s, s, s); } }
  const n = seg + 1; for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const q = j * n + i; g.i.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); } return g;
}
function bough(y, az, L, W, up, droop, seg, q, ao, lean) {
  const g = { p: [], n: [], u: [], c: [], i: [] }, [a, b, w, k] = uvA(q), ca = Math.cos(az), sa = Math.sin(az);
  for (let j = 0; j <= seg; j++) { const t = j / seg, r = .04 + t * L, h = y + L * (up * t - droop * t * t), wd = W * (.5 + .5 * Math.sin(Math.min(1, t * 1.6) * 1.57));
    for (const s of [-1, 0, 1]) { const o = s * wd * .5, d = h - Math.abs(s) * W * .24; g.p.push(ca * r - sa * o + lean, d, sa * r + ca * o); const nx = ca * (.35 + t * .4) - sa * s * .3, nz = sa * (.35 + t * .4) + ca * s * .3, l = Math.hypot(nx, .85, nz); g.n.push(nx / l, .85 / l, nz / l); g.u.push(a + w * t, b + k * (.5 + s * .5)); const v = ao * (.34 + .66 * t); g.c.push(v, v, v); } }
  for (let j = 0; j < seg; j++) for (let s = 0; s < 2; s++) { const e = j * 3 + s; g.i.push(e, e + 3, e + 1, e + 1, e + 3, e + 4); } return g;
}
function conifer(o, lod) {
  const r = rng(o.seed), L = [], q = lod ? .5 : 1; L.push(trunk(o.h * .97, o.r * .82, .012, lod ? 5 : 8, o.bark, o.lean, r, lod ? 2 : 5));
  const n = Math.round(o.whorls * (lod ? .7 : 1)), per = Math.max(4, Math.round(o.per * (lod ? .85 : 1)));
  for (let k = 0; k < n; k++) { const t = (k + .3) / n, y = o.h * (o.y0 + (1 - o.y0) * Math.pow(t, .92)), sh = o.pine ? Math.sin(Math.min(1, .25 + (1 - t) * 1.1) * 2.4) * .9 : Math.pow(1 - t, .7), R = o.R * sh * (.86 + r() * .28) + .16, tw = r() * 6.28, m = t > .86 ? 4 : per;
    for (let i = 0; i < m; i++) { if (o.pine && r() < .22) continue; const l = R * (.78 + r() * .4); L.push(bough(y + (r() - .5) * .28, tw + i / m * 6.283 + (r() - .5) * .35, l, l * (lod ? 1 : .82) * (o.wide || 1) + .12, o.up + t * .45 + (r() - .5) * .16, o.droop * (1 - t * .5), lod ? 1 : 2, r() < o.snow ? 1 : 0, .62 + .38 * t, o.lean * (y / o.h) ** 2)); } }
  for (let i = 0; i < 3; i++) L.push(bough(o.h * .955, i * 2.09, .42, .3, 1.7, .4, 1, 0, 1, o.lean)); // czubek
  return mergeGeo(L);
}
function twigs(lod) { const L = []; for (let i = 0; i < (lod ? 2 : 4); i++) { const a = i / (lod ? 2 : 4) * 3.14 + .3, c = Math.cos(a), s = Math.sin(a), w = 1.05, h = 1.75, g = { p: [], n: [], u: [], c: [], i: [0, 1, 2, 2, 1, 3] }; for (const [u, v] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { g.p.push(c * u * w, v * h - .25, s * u * w); g.n.push(-s * .3, .9, c * .3); g.u.push(BUSH[0] + BUSH[2] * (u * .5 + .5), BUSH[1] + BUSH[3] * v); g.c.push(.75 + v * .2, .75 + v * .2, .78 + v * .2); } L.push(g); } return mergeGeo(L); }

export const PROTOS = [
  { h: 15, R: 2.9, r: .24, whorls: 25, per: 7, y0: .15, up: -.06, droop: .42, snow: .6, bark: 0, lean: .2, seed: 11 },
  { h: 18.5, R: 2.7, r: .27, whorls: 32, per: 6, y0: .13, up: -.16, droop: .4, snow: .45, bark: 0, lean: -.3, seed: 23 },
  { h: 11.5, R: 2.5, r: .19, whorls: 17, per: 7, y0: .17, up: .02, droop: .36, snow: .8, bark: 0, lean: .1, seed: 37 },
  { h: 19, R: 3, r: .23, whorls: 10, per: 6, y0: .6, up: .3, droop: .3, snow: .55, bark: 1, lean: .6, seed: 51, pine: true, wide: 1.25 },
  { h: 4.6, R: 1.45, r: .07, whorls: 11, per: 6, y0: .03, up: .04, droop: .34, snow: .75, bark: 0, lean: .05, seed: 63 },
  null,
  { h: 1.9, R: 1.05, r: .04, whorls: 6, per: 6, y0: .02, up: .12, droop: .3, snow: 1, bark: 0, lean: 0, seed: 77, wide: 1.2 },
];

export class Forest {
  constructor(renderer, scene, q) {
    this.scene = scene; const map = ctex(atlasCanvas(), {}); map.generateMipmaps = true; this.map = map;
    const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .92, metalness: 0, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true, envMapIntensity: .8 });
    const wind = `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 iw=vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z);float ph=iw.x*.31+iw.z*.23,hh=position.y*.06;
      float sw=(sin(uTime*1.25+ph)*.5+sin(uTime*2.9+ph*2.3)*.18+.5)*hh*hh*(.5+uGust*1.2),fl=sin(uTime*7.+ph*3.+position.y*2.1+position.x*3.)*.018*length(position.xz)*(.4+uGust);
      transformed.x+=sw*.55+fl;transformed.z+=sw*.3;transformed.y+=fl*.6;
      #endif`;
    const hook = m => { m.onBeforeCompile = s => { s.uniforms.uTime = U.time; s.uniforms.uGust = U.gust; s.vertexShader = 'uniform float uTime,uGust;\n' + s.vertexShader.replace('#include <begin_vertex>', wind); }; m.customProgramCacheKey = () => 'dz-tree'; return m; };
    this.clear = { value: new THREE.Vector4(0, 0, 0, 0) }; // gałęzie między kamerą a autem ustępują miejsca
    const thin = m => { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.uniforms.uClr = this.clear; s.vertexShader = 'varying vec3 vPw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPw=transformed;\n#ifdef USE_INSTANCING\nvPw=(instanceMatrix*vec4(transformed,1.)).xyz;\n#endif'); s.fragmentShader = 'uniform vec4 uClr;varying vec3 vPw;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      {vec3 q=vPw-cameraPosition;float dz=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);if(length(q)<.5+dz*.3)discard;if(uClr.w>0.){vec3 ax=uClr.xyz-cameraPosition;float t=clamp(dot(q,ax)/dot(ax,ax),0.,1.);if(length(q-ax*t)<uClr.w*(.8+dz*.35)*(.45+.55*t))discard;}}`); }; };
    hook(mat); thin(mat); this.mat = mat;
    const dep = hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .42, side: THREE.DoubleSide })); dep.customProgramCacheKey = () => 'dz-tree-d';
    this.geo = PROTOS.map((p, i) => i === 5 ? [twigs(0), twigs(1)] : [conifer(p, 0), conifer(p, 1)]);
    const imp = this.impostors(renderer), CAP = [700, 1900, 4200];
    this.b = PROTOS.map((p, i) => [0, 1, 2].map(l => { if (l === 2 && i > 4) return null; const m = new THREE.InstancedMesh(l < 2 ? this.geo[i][l] : imp.geo[i], l < 2 ? mat : imp.mat, CAP[l]); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CAP[l] * 3).fill(1), 3); m.count = 0; m.frustumCulled = false; m.castShadow = l < 2; m.receiveShadow = l < 2; m.customDepthMaterial = dep; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.cap = CAP[l]; scene.add(m); return m; }));
    this.setQuality(q);
  }
  setQuality(g) { const v = g.veg; this.d0 = [8, 16, 26, 38, 62][v]; this.d1 = [30, 52, 78, 112, 175][v]; this.far = g.range; this.skip = [.62, .42, .2, 0, 0][v]; }
  impostors(renderer) {
    const N = 5, W = 256, H = 512, rt = new THREE.WebGLRenderTarget(W * N, H, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(), m = new THREE.MeshBasicMaterial({ map: this.map, vertexColors: true, alphaTest: .35, side: THREE.DoubleSide }), old = new THREE.Color(), oa = renderer.getClearAlpha(); renderer.getClearColor(old);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x767f86, 0); renderer.clear(); const ac = renderer.autoClear; renderer.autoClear = false; const geo = [];
    for (let i = 0; i < N; i++) { const p = PROTOS[i], mesh = new THREE.Mesh(this.geo[i][0], m), w = p.R * 1.32 + Math.abs(p.lean); sc.add(mesh); cam.left = -w; cam.right = w; cam.bottom = -.3; cam.top = p.h * 1.03; cam.near = -30; cam.far = 30; cam.updateProjectionMatrix(); rt.viewport.set(i * W, 0, W, H); rt.scissor.set(i * W, 0, W, H); rt.scissorTest = true; renderer.setRenderTarget(rt); renderer.render(sc, cam); sc.remove(mesh);
      const g = { p: [], n: [], u: [], c: [], i: [] }; for (const [cx, cz] of [[1, 0], [0, 1]]) { const b = g.p.length / 3; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const s = u * 2 - 1; g.p.push(cx * s * w, -.3 + v * (p.h * 1.03 + .3), cz * s * w); const nx = cx * s * .6, nz = cz * s * .6, l = Math.hypot(nx, .75, nz); g.n.push(nx / l, .75 / l, nz / l); g.u.push((i + .01 + u * .98) / N, v); g.c.push(1, 1, 1); } g.i.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } geo.push(mergeGeo([g])); }
    renderer.setRenderTarget(null); renderer.setClearColor(old, oa); renderer.autoClear = ac;
    return { geo, mat: new THREE.MeshStandardMaterial({ map: rt.texture, roughness: 1, alphaTest: .3, side: THREE.DoubleSide, alphaToCoverage: true, envMapIntensity: .8 }) };
  }
  static bake(list) { const m = new Float32Array(list.length * 16), q = new THREE.Quaternion(), M = new THREE.Matrix4(), e = new THREE.Euler(); list.forEach((t, i) => { e.set((t.c - .5) * .07, t.r, (t.c * 7 % 1 - .5) * .07); const w = .88 + (t.c * 13 % 1) * .3; M.compose(new THREE.Vector3(t.x, t.y - .1, t.z), q.setFromEuler(e), new THREE.Vector3(t.s * w, t.s, t.s * w)).toArray(m, i * 16); }); return m; }
  // przydział egzemplarzy do poziomów szczegółów i odrzucenie tych poza kadrem
  update(cam, sets) {
    const c = cam.position, e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1, ax = fx / fl, az = fz / fl, half = Math.min(1.45, cam.fov * Math.PI / 360 * cam.aspect * 1.15 + .2), cs = Math.cos(half), n = this.b.map(() => [0, 0, 0]);
    for (const s of sets) for (const [list, M] of [[s.trees, s.mt], [s.bushes, s.mb]]) for (let i = 0; i < list.length; i++) {
      const t = list[i], dx = t.x - c.x, dz = t.z - c.z, d2 = dx * dx + dz * dz, d = Math.sqrt(d2); if (d > this.far) continue; if (d > 26 && (dx * ax + dz * az) < cs * d) continue;
      const small = t.p > 4; if (this.skip && (small || t.d > 11) && t.c < this.skip) continue; if (small && d > this.d1 * 1.05) continue; let l = d < this.d0 ? 0 : d < this.d1 ? 1 : 2; if (small && l > 1) l = 1; const b = this.b[t.p][l], k = n[t.p][l]; if (k >= b.cap) continue;
      const A = b.instanceMatrix.array, o = k * 16, q = i * 16; for (let j = 0; j < 16; j++) A[o + j] = M[q + j]; const C = b.instanceColor.array, v = .8 + t.c * .34; C[k * 3] = v * (.97 + (t.c * 5 % 1) * .06); C[k * 3 + 1] = v; C[k * 3 + 2] = v; n[t.p][l] = k + 1;
    }
    this.b.forEach((r, p) => r.forEach((b, l) => { if (!b) return; b.count = n[p][l]; b.visible = b.count > 0; if (b.count) { for (const [a, z] of [[b.instanceMatrix, 16], [b.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, b.count * z); a.needsUpdate = true; } } }));
  }
}
