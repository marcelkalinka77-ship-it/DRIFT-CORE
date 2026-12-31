// Strumieniowanie świata: jezdnia z zaspami, teren, las, bariery, znaki i tyczki.
import { THREE, U, canvas, ctex, snowTexture } from './shared.js';
import { DS, CHUNK } from './road.js';
import { clamp, lerp, noise, smooth } from './noise.js';
import { Forest } from './trees.js';

const TILE = 48, TR = 16;
// Pory dnia: barwa i wysokość słońca, niebo, mgła, ekspozycja. lamps = siła latarni.
export const MOODS = {
  dzien: { fog: 0xaab4bf, dens: .0072, top: 0x6f8cb0, hor: 0xc6cdd4, sun: 0xffe6c4, si: 2.9, dir: [-.62, .31, .42], sky: 0xa3b6d2, gnd: 0x8c9096, hi: .5, env: .5, exp: .72, spark: 1, flake: .98, glow: [.62, .52, .4], lamps: 0, dark: 0, grade: [1, 1, 1] },
  zachod: { fog: 0x8d8086, dens: .0074, top: 0x44587c, hor: 0xc98f6c, sun: 0xff9448, si: 3, dir: [-.7, .13, .5], sky: 0x6f86b4, gnd: 0x6e6468, hi: .56, env: .62, exp: .94, spark: 1.1, flake: .74, glow: [1.25, .55, .2], lamps: .55, dark: .35, grade: [1.03, 1, .95] },
  zmierzch: { fog: 0x3f4a5a, dens: .0086, top: 0x18243a, hor: 0x5d6980, sun: 0x9fb0cc, si: .55, dir: [.5, .42, .4], sky: 0x6c7c98, gnd: 0x3c414a, hi: .54, env: .46, exp: 1.14, spark: .8, flake: .44, glow: [.15, .16, .2], lamps: 1, dark: .7, grade: [1, 1, 1.01] },
  noc: { fog: 0x06090d, dens: .0098, top: 0x020306, hor: 0x090d13, sun: 0x9fb6dc, si: .12, dir: [.42, .62, -.3], sky: 0x232f42, gnd: 0x10141a, hi: .2, env: .1, exp: 1.22, spark: .9, flake: .13, glow: [.012, .014, .018], lamps: 1.1, dark: 1, grade: [.98, 1, 1.03] },
};

// Śnieg liczony w całości proceduralnie: kilka skal szumu obróconych względem siebie, więc nic się nie powtarza.
export function groundMaterial() {
  const uni = { uSnow: { value: snowTexture() }, uSun: U.sun, uSunC: U.sunC, uSpark: U.sparkle, uDet: U.detail, uTime: U.time, uGust: U.gust, uWind: U.wind };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, metalness: 0 });
  m.userData.uni = uni;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = 'attribute vec4 surf;attribute vec2 ruv;varying vec4 vSurf;varying vec2 vR;varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;vR=ruv;vW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'uniform sampler2D uSnow;uniform vec3 uSun,uSunC;uniform float uSpark,uDet;varying vec4 vSurf;varying vec2 vR;varying vec3 vW;uniform float uTime,uGust;uniform vec3 uWind;vec3 gN;float gW=0.,gA,gF,gH,gD,gRut,gG;const mat2 R1=mat2(.8,.6,-.6,.8),R2=mat2(.28,.96,-.96,.28);\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      gD=length(vViewPosition);vec2 P=vW.xz;if(uDet>1.5&&gD<26.){vec3 e=normalize(cameraPosition-vW);float q=texture2D(uSnow,R2*P*.211).b-.5;P+=e.xz/max(e.y,.35)*q*.07*(1.-smoothstep(12.,26.,gD));}float nr=(1.-smoothstep(7.,34.,gD))*uDet;
      vec4 m0=texture2D(uSnow,P*.0113),n1=texture2D(uSnow,R1*P*.047+m0.rg*.12),n2=texture2D(uSnow,R2*P*.211+n1.rg*.05),n3=texture2D(uSnow,R1*P*1.07);vec4 n4=nr>.01?texture2D(uSnow,R2*P*4.3):vec4(.5);
      gH=n1.b*.4+n2.b*.38+n3.b*.22;float mac=m0.b*.6+n1.b*.4;
      float ax=abs(vR.x),wob=(n1.b-.5)*.1+(m0.r-.5)*.24,rd=step(.995,vSurf.w),bd=clamp((vSurf.w-.9)*10.,0.,1.),chunk=(1.-rd)*(1.-smoothstep(.35,.98,bd));
      // smugi wzdłuż jazdy, zużycie zmienne co kilkadziesiąt metrów, koleiny z prześwitującym asfaltem
      float s1=texture2D(uSnow,vec2(vR.x*.8+m0.g*.25,vR.y*.021+n1.r*.02)).b,s2=texture2D(uSnow,vec2(vR.x*1.9+n1.r*.1,vR.y*.057+n1.g*.03)).b,s3=texture2D(uSnow,vec2(vR.x*4.7+n2.r*.12,vR.y*.17+n2.g*.05)).b,wear=smoothstep(.3,.72,texture2D(uSnow,vec2(.37,vR.y*.0017)).b*.6+m0.b*.4);
      float l1=abs(ax-.27+wob*.5),l2=abs(ax-.62+wob*.6);gRut=(smoothstep(.15,.03,l1)+smoothstep(.12,.02,l2)*.7)*(1.-smoothstep(.25,.9,vSurf.z))*rd*(.45+.55*wear);
      gF=max(1.-rd,smoothstep(.2,.8,vSurf.z+(gH-.5)*1.2+(s2-.5)*.7-gRut*.5));
      float cov=.9+(gH-.5)*.75+(s1-.5)*.55+(s2-.5)*.45+(s3-.5)*.35*nr-gRut*(.3+.36*wear)-wear*.08;gA=smoothstep(.5,.16,cov+(n4.b-.5)*.3*nr)*(1.-gF)*rd*.7;
      float dirt=smoothstep(.35,.8,n1.b*.5+n3.b*.5);
      vec3 pk=mix(vec3(.66,.685,.71),vec3(.47,.49,.515),gRut*.8)*mix(.76,1.1,smoothstep(.22,.78,gH*.5+s2*.5));pk=mix(pk,vec3(.43,.425,.42),dirt*(gRut*.5+wear*.16));pk*=mix(1.,.9+.2*n4.b,nr);
      // nawiewany śnieg pełznie smugami po jezdni razem z wiatrem
      if(rd>.5&&gD<70.){vec2 wd=normalize(uWind.xz+.001),q=vec2(dot(P,wd),dot(P,vec2(-wd.y,wd.x)));float dr=texture2D(uSnow,vec2(q.x*.012-uTime*.055,q.y*.075+n1.r*.03)).b*.6+texture2D(uSnow,vec2(q.x*.031-uTime*.11,q.y*.16)).b*.4;gW=smoothstep(.54,.74,dr)*(.3+.7*uGust)*(1.-smoothstep(45.,70.,gD))*.75;}
      vec3 fr=mix(vec3(.74,.775,.82),vec3(.87,.885,.905),gH)*mix(.92,1.04,mac);fr*=mix(1.,mix(.66,1.06,smoothstep(.25,.7,n2.b*.55+n3.b*.45)),chunk*.8);fr=mix(fr,vec3(.5,.5,.5),chunk*smoothstep(.52,.78,n2.r*.5+n3.b*.5)*.3);
      vec3 as_=vec3(.17,.168,.166)*(.62+n4.a*.6*nr+.25)+vec3(.2,.205,.21)*smoothstep(.5,.85,n3.b);
      diffuseColor.rgb=mix(mix(pk,fr,gF),as_,gA)*min(vSurf.w,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.86,.89),gW);gG=n4.a;
      vec2 nn=(n1.rg-.5)*.7+(n2.rg-.5)*1.1+(n3.rg-.5)*mix(.55,1.2,gF)*(1.-smoothstep(20.,70.,gD))+(n4.rg-.5)*mix(.5,1.,gF)*nr;nn*=1.+chunk*1.5+(1.-rd)*.35;gN=vec3(nn.x,0.,nn.y);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.84,.66,gRut)+(gH-.5)*.2,.95,gF);roughnessFactor=mix(roughnessFactor,.74,gA);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+mat3(viewMatrix)*gN*mix(mix(.46,.26,gRut),.75,gF)*(1.-gA*.5));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {vec3 V=normalize(vViewPosition),L=normalize(mat3(viewMatrix)*uSun);
      float wrap=clamp((dot(normal,L)+.45)/1.45,0.,1.)-max(0.,dot(normal,L));totalEmissiveRadiance+=uSunC*vec3(.055,.085,.13)*wrap*gF;
      float bk=pow(clamp(dot(V,-normalize(L+normal*.4)),0.,1.),4.);totalEmissiveRadiance+=uSunC*vec3(.2,.24,.3)*bk*.16*gF;
      if(gD<16.&&uDet>.5){vec2 g=vW.xz*75.;vec2 ce=floor(g),cf=fract(g)-.5;float hh=fract(sin(dot(ce,vec2(12.9898,78.233)))*43758.5453),tw=fract(hh*19.+dot(V,vec3(8.,6.,10.))*1.8);totalEmissiveRadiance+=(uSunC*.5+.04)*step(.985,hh)*smoothstep(.86,1.,tw)*smoothstep(.45,.1,length(cf))*uSpark*1.5*(1.-smoothstep(5.,16.,gD))*(1.-gA);}}`);
  };
  m.customProgramCacheKey = () => 'dc-ground'; return m;
}

const COL_OUT = [.1, .32, .6, .95, 1.35, 1.8, 2.35, 3, 3.8, 4.8, 5.9, 7], NO = COL_OUT.length;
function roadGeometry(road, k) {
  const NI = 18, Q = 2, cols = [...COL_OUT.map(v => -v).reverse(), ...Array.from({ length: NI + 1 }, (_, i) => i / NI), ...COL_OUT], C = cols.length, R = CHUNK * Q + 1, pos = new Float32Array(C * R * 3), nor = new Float32Array(C * R * 3), sf = new Float32Array(C * R * 4), uv = new Float32Array(C * R * 2), ix = [], s = {};
  const i0 = k * CHUNK; road.ensure(i0 + CHUNK + 3); const H = new Float32Array((R + 2) * C), F = [];
  for (let r = -1; r <= R; r++) { const f = Math.max(0, i0 + r / Q), a = road.at(Math.floor(f)), b = road.at(Math.floor(f) + 1), t = f - Math.floor(f), w = lerp(a.w, b.w, t), p = road.point(f); F.push({ f, w, p }); for (let c = 0; c < C; c++) { const o = c < NO ? -w + cols[c] : c > NO + NI ? w + cols[c] : -w + cols[c] * 2 * w; H[(r + 1) * C + c] = road.height(f, o, true); } }
  for (let r = 0; r < R; r++) {
    const { f, w, p } = F[r + 1], ch = Math.cos(p.h), sh = Math.sin(p.h);
    for (let c = 0; c < C; c++) {
      const O = q => q < NO ? -w + cols[q] : q > NO + NI ? w + cols[q] : -w + cols[q] * 2 * w, o = O(c), i = r * C + c, q = (r + 1) * C + c; pos[i * 3] = p.x + ch * o; pos[i * 3 + 1] = H[q] - (c === 0 || c === C - 1 ? 1.1 : 0); pos[i * 3 + 2] = p.z - sh * o;
      const c0 = Math.max(0, c - 1), c1 = Math.min(C - 1, c + 1), gl = (H[(r + 1) * C + c1] - H[(r + 1) * C + c0]) / (O(c1) - O(c0)), gf = (H[q + C] - H[q - C]) / (DS * 2 / Q), nx = -(gl * ch + gf * sh), nz = gl * sh - gf * ch, l = Math.hypot(nx, 1, nz); nor[i * 3] = nx / l; nor[i * 3 + 1] = 1 / l; nor[i * 3 + 2] = nz / l;
      road.surf(f, o, w, s); const d = Math.abs(o) - w; sf[i * 4 + 1] = d > .1 ? 0 : s.asp; sf[i * 4 + 2] = s.fresh; sf[i * 4 + 3] = d > 0 ? .9 + .1 * smooth(0, 2, d) : 1; uv[i * 2] = clamp(o / w, -1, 1); uv[i * 2 + 1] = f * DS;
      if (r < R - 1 && c < C - 1) ix.push(i, i + C, i + 1, i + 1, i + C, i + C + 1);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('surf', new THREE.BufferAttribute(sf, 4)); g.setAttribute('ruv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}

export class World {
  constructor(renderer, scene, sim, g) {
    this.r = renderer; this.scene = scene; this.sim = sim; this.gm = groundMaterial(); this.chunks = new Map(); this.tiles = new Map(); this.stamp = -1;
    this.forest = new Forest(renderer, scene, g);
    this.hemi = new THREE.HemisphereLight(); this.sun = new THREE.DirectionalLight(); const sh = this.sun.shadow; this.sun.castShadow = true; sh.mapSize.set(2048, 2048); Object.assign(sh.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 140 }); sh.bias = -.0004; sh.normalBias = .05; sh.radius = 3; scene.add(this.hemi, this.sun, this.sun.target); scene.fog = new THREE.FogExp2(0, .01);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, h: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Color() }, sun: U.sun, t: U.time, n: { value: null } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 a,h,b,s,sun;uniform float t;uniform sampler2D n;varying vec3 d;void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(h,b,smoothstep(.08,.7,y));c=mix(a,c,smoothstep(.015,.2,y));vec2 q=v.xz/(y+.22);float cl=texture2D(n,q*.045+t*.0011).b*.55+texture2D(n,q*.13-t*.0017).b*.3+texture2D(n,q*.37).b*.15;float k=smoothstep(.4,.68,cl);float g=pow(max(dot(v,sun),0.),6.),g2=pow(max(dot(v,sun),0.),60.);
      c=mix(c,mix(b*.8,h*1.12,cl)+s*g*.35,k*smoothstep(.05,.3,y)*.8);c+=s*(g*.42+g2*.6)*(1.-k*.6)*smoothstep(-.02,.1,v.y+.05);gl_FragColor=vec4(c,1.);}` })); this.dome.material.uniforms.n.value = this.gm.userData.uni.uSnow.value; this.dome.renderOrder = 1; /* niebo na końcu: rysuje się tylko tam, gdzie nic go nie zasłania */ this.dome.frustumCulled = false; scene.add(this.dome);
    this.pm = new THREE.PMREMGenerator(renderer); this.props(); this.lampInit(g); this.setQuality(g);
  }
  setQuality(g) {
    this.q = g; this.forest.setQuality(g); this.range = g.range; U.detail.value = g.tex > 2 ? 2 : g.tex > 0 ? 1 : 0; const a = [1, 4, 8, 16][g.tex]; for (const t of [this.gm.userData.uni.uSnow.value, this.forest.map]) if (t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; }
    const sh = this.sun.shadow, z = [0, 1024, 2048, 3072, 4096][g.shadows], w = [30, 30, 32, 40, 48][g.shadows]; this.sun.castShadow = g.shadows > 0; if (z && sh.mapSize.x !== z) { sh.mapSize.set(z, z); sh.map?.dispose(); sh.map = null; } Object.assign(sh.camera, { left: -w, right: w, top: w, bottom: -w }); sh.camera.updateProjectionMatrix(); this.sw = w;
    const n = [1, 2, 2, 4, 4][g.shadows]; this.pool.forEach((l, i) => { l.on = i < n; l.visible = l.on && !(this.mood && !this.mood.lamps); }); this.pool.forEach((l, i) => l.castShadow = i < [0, 0, 0, 1, 2][g.shadows]);
  }
  // latarnie: słup, wysięgnik, oprawa; najbliższe mają prawdziwe światło, dalsze plamę na śniegu
  lampInit() {
    const arm = new THREE.CatmullRomCurve3([[0, 6.7, 0], [-.05, 7.15, 0], [-.35, 7.48, 0], [-.9, 7.62, 0], [-1.62, 7.66, 0]].map(p => new THREE.Vector3(...p))), pole = [new THREE.CylinderGeometry(.05, .095, 6.75, 12).translate(0, 3.37, 0), new THREE.CylinderGeometry(.135, .15, .55, 12).translate(0, .3, 0), new THREE.CylinderGeometry(.062, .062, .1, 12).translate(0, 6.7, 0), new THREE.TubeGeometry(arm, 14, .034, 8), new THREE.BoxGeometry(.012, .42, .1).translate(.09, 1.25, 0)], head = [new THREE.CapsuleGeometry(.115, .42, 6, 14).rotateZ(Math.PI / 2).scale(1, .5, 1.05).translate(-1.92, 7.67, 0), new THREE.BoxGeometry(.46, .035, .2).translate(-1.93, 7.625, 0)], cap = [new THREE.SphereGeometry(.17, 14, 8, 0, 6.3, 0, 1.4).scale(1.95, .42, .8).translate(-1.9, 7.7, 0), new THREE.SphereGeometry(.05, 8, 5, 0, 6.3, 0, 1.5).scale(5, .5, .9).translate(-.9, 7.64, 0)], glass = [new THREE.PlaneGeometry(.4, .15).rotateX(Math.PI / 2).translate(-1.93, 7.605, 0)];
    const mk = (g, m, sh) => { const n = g.map(x => x.toNonIndexed()), P = [], N = []; for (const x of n) { P.push(...x.attributes.position.array); N.push(...x.attributes.normal.array); } const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const o = new THREE.InstancedMesh(b, m, 32); o.count = 0; o.frustumCulled = false; o.castShadow = !!sh; this.scene.add(o); return o; };
    const met = new THREE.MeshStandardMaterial({ color: 0x565c61, roughness: .5, metalness: .7 }); this.lampGlass = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); this.lm = [mk(pole, met, 1), mk(head, met), mk(cap, new THREE.MeshStandardMaterial({ color: 0xe9eef3, roughness: .95 })), mk(glass, this.lampGlass)];
    const pt = ctex(canvas(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }));
    this.pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), 32); this.pools.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(96), 3); this.pools.count = 0; this.pools.frustumCulled = false; this.pools.renderOrder = 1; this.scene.add(this.pools);
    const sg = new THREE.BufferGeometry(); this.halo = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pt, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, color: 0xffd9ae, opacity: 0 })); s.visible = false; this.scene.add(s); return s; });
    this.pool = [0, 1, 2, 3].map(() => { const l = new THREE.SpotLight(0xffe0c0, 0, 34, 1.16, 1, 1.75); l.shadow.mapSize.set(512, 512); l.shadow.camera.near = .4; l.shadow.bias = -.002; this.scene.add(l, l.target); return l; }); this.lampU = Array.from({ length: 4 }, () => new THREE.Vector4());
  }
  lampUpdate(x, z) {
    const sim = this.sim, on = this.mood.lamps, j0 = Math.floor(sim.pos.f / 23), L = []; for (let j = Math.max(0, j0 - 4); j < j0 + 9; j++) { const l = sim.lamp(j); if (l) L.push(l); } const M = this._m ||= new THREE.Matrix4(), key = (L[0]?.i ?? 0) + '_' + L.length + '_' + sim.stamp;
    for (const l of L) { l.d = Math.hypot(l.x - x, l.z - z); const o = -l.sd * 1.93; l.lx = l.x + Math.cos(l.h) * o; l.lz = l.z - Math.sin(l.h) * o; } if (key !== this.lkey) { this.lkey = key; L.forEach((l, i) => { M.makeRotationY(l.h + (l.sd > 0 ? 0 : Math.PI)).setPosition(l.x, l.y, l.z); for (const m of this.lm) m.setMatrixAt(i, M); }); for (const m of this.lm) { m.count = L.length; m.instanceMatrix.needsUpdate = true; } }
    this.lampGlass.color.setRGB(1, .86, .66).multiplyScalar(on ? 5 * on : .06); const S = [...L].sort((a, b) => a.d - b.d), n = this.pool.filter(l => l.on).length, far = S[n]?.d ?? 90;
    this.pool.forEach((p, i) => { const l = S[i], u = this.lampU[i]; if (!on || !l || i >= n) { p.intensity = 0; u.w = 0; return; } const w = n === 1 ? 1 : 1 - smooth(far * .72, far * .98, l.d); l.w = w; p.position.set(l.lx, l.y + 7.55, l.lz); p.target.position.set(l.lx, l.y, l.lz); p.intensity = 84 * on * w; u.set(l.lx, l.y + 7.55, l.lz, on * w); });
    const c = this.pools.instanceColor.array; let k = 0; if (on) for (const l of S) { const w = 1 - (S.indexOf(l) < n ? l.w : 0); if (w < .02) continue; M.makeRotationY(l.h).setPosition(l.lx, l.base + .06, l.lz); this.pools.setMatrixAt(k, M); const v = w * on * .1; c[k * 3] = v; c[k * 3 + 1] = v * .8; c[k * 3 + 2] = v * .58; k++; } this.pools.count = k; this.pools.instanceMatrix.needsUpdate = this.pools.instanceColor.needsUpdate = true;
    this.halo.forEach((h, i) => { const l = S[i]; h.visible = !!(on && l); if (h.visible) { h.position.set(l.lx, l.y + 7.55, l.lz); h.scale.setScalar(.95 + l.d * .022); h.material.opacity = .42 * Math.exp(-l.d * this.scene.fog.density * .9); } });
  }
  props() {
    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: .48, metalness: .75, side: THREE.DoubleSide }); this.mRail = metal; this.mPost = new THREE.MeshStandardMaterial({ color: 0x6f777e, roughness: .6, metalness: .6 });
    this.gPole = new THREE.CylinderGeometry(.022, .026, 2.1, 7).translate(0, .75, 0);
    this.mPole = new THREE.MeshStandardMaterial({ map: ctex(canvas(8, 128, (x, w, h) => { for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#1b1c1e' : '#d8571c'; x.fillRect(0, i * h / 6, w, h / 6 + 1); } x.fillStyle = '#f4f6f8'; x.fillRect(0, 12, w, 12); })), roughness: .6 });
    const st = ctex(canvas(512, 128, (x, w, h) => { x.fillStyle = '#c4161c'; x.fillRect(0, 0, w, h); x.fillStyle = '#f2f3f4'; for (let i = 0; i < 4; i++) { const o = i * 128 + 18; x.beginPath(); x.moveTo(o + 58, 0); x.lineTo(o + 100, 0); x.lineTo(o + 42, 64); x.lineTo(o + 100, 128); x.lineTo(o + 58, 128); x.lineTo(o, 64); x.fill(); } for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(236,241,247,.8)'; const s = Math.random() * 16; x.beginPath(); x.arc(Math.random() * w, Math.random() < .5 ? h - Math.random() * 14 : Math.random() * 7, s, 0, 7); x.fill(); } }));
    this.mSign = new THREE.MeshStandardMaterial({ map: st, roughness: .4, emissive: 0xffffff, emissiveMap: st, emissiveIntensity: .05 }); this.gSign = new THREE.PlaneGeometry(2.4, .6); this.gSignR = this.gSign.clone(); const u = this.gSignR.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, 1 - u.getX(i)); this.mBack = new THREE.MeshStandardMaterial({ color: 0x555b61, roughness: .7, side: THREE.BackSide }); this.gLeg = new THREE.CylinderGeometry(.03, .03, 2.4, 6).translate(0, -.8, 0);
  }
  setMood(name) {
    const m = MOODS[name] || MOODS.zmierzch; this.mood = m; this.pool.forEach(l => l.visible = l.on && m.lamps > 0); this.scene.fog.color.set(m.fog); this.scene.fog.density = m.dens; this.scene.background = null; const du = this.dome.material.uniforms; du.a.value.set(m.fog); du.h.value.set(m.hor); du.b.value.set(m.top); du.s.value.setRGB(...m.glow); U.sun.value.set(...m.dir).normalize(); U.sunC.value.set(m.sun).multiplyScalar(m.si); 
    this.hemi.color.set(m.sky); this.hemi.groundColor.set(m.gnd); this.hemi.intensity = m.hi; this.sun.color.set(m.sun); this.sun.intensity = m.si; U.sparkle.value = m.spark;
    // środowisko odbić: niebo, ściana lasu i śnieżny grunt
    const s = new THREE.Scene(), c = h => new THREE.Color(h), k = 1.5; const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { t: { value: c(m.top).multiplyScalar(k * 1.5) }, f: { value: c(m.hor).multiplyScalar(k * 1.5) }, sg: { value: c(0).setRGB(...m.glow).multiplyScalar(2.4) }, sd: { value: U.sun.value.clone() }, g: { value: c(m.gnd).multiplyScalar(k) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 t,f,g,sg,sd;varying vec3 p;void main(){float a=atan(p.z,p.x),e=.13+.05*sin(a*9.)+.04*sin(a*23.+1.)+.025*sin(a*51.);vec3 c=mix(f*1.2,t,smoothstep(.1,.9,p.y));float sq=max(dot(p,normalize(sd)),0.);c+=sg*(pow(sq,5.)*.6+pow(sq,90.)*5.);c=mix(mix(g*.9,f*.4,.4)*.42,c,smoothstep(e-.02,e+.03,p.y));c=mix(g*1.1,c,smoothstep(-.03,.01,p.y));gl_FragColor=vec4(c,1.);}' })); s.add(dome);
    this.env?.dispose(); this.env = this.pm.fromScene(s, .02); this.scene.environment = this.env.texture; this.scene.environmentIntensity = m.env; dome.geometry.dispose(); dome.material.dispose();
  }
  clear() { for (const c of this.chunks.values()) this.drop(c); for (const t of this.tiles.values()) { this.scene.remove(t); t.geometry.dispose(); } this.chunks.clear(); this.tiles.clear(); }
  drop(c) { this.scene.remove(c.g); c.g.traverse(o => { if (o.userData.own) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  chunk(k) {
    const road = this.sim.road, g = new THREE.Group(), s = this.sim.scatter(k); s.mt ||= Forest.bake(s.trees); s.mb ||= Forest.bake(s.bushes);
    const rm = new THREE.Mesh(roadGeometry(road, k), this.gm); rm.receiveShadow = true; rm.renderOrder = -2; rm.userData.own = true; g.add(rm); const i0 = k * CHUNK;
    // tyczki śniegowe co 24 m
    const poles = []; for (let i = i0; i < i0 + CHUNK; i++) if (i % 12 === 0) for (const sd of [-1, 1]) { const a = road.at(i); if (a.rail === sd) continue; const p = road.point(i, sd * (a.w + .55)); poles.push(new THREE.Matrix4().makeRotationZ((noise(i, sd * 9) - .5) * .16).setPosition(p.x, road.height(i, sd * (a.w + .55), true) - .1, p.z)); }
    if (poles.length) { const o = new THREE.InstancedMesh(this.gPole, this.mPole, poles.length); poles.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = true; o.computeBoundingSphere(); g.add(o); }
    for (const sd of [-1, 1]) this.rail(g, i0, sd);
    { this.gClod ||= (() => { const a = new THREE.SphereGeometry(1, 12, 8), p = a.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .72 + .5 * noise(x * 1.7 + 9, y * 1.9 + z * 1.3 + 4); p.setXYZ(i, x * k, y * k * .72, z * k); } a.computeVertexNormals(); return a; })(); this.mClod ||= new THREE.MeshStandardMaterial({ color: 0xe3e8ee, roughness: 1, emissive: 0x0c1118 }); const n = [30, 60, 110, 160, 230][this.q.veg], o = new THREE.InstancedMesh(this.gClod, this.mClod, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(); let sd = (k * 7919 + 13) % 2147483647 || 1; const R = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const f = i0 + R() * (CHUNK - .1), a = road.at(f), side = R() < .5 ? -1 : 1, d = R() < .8 ? .05 + R() * R() * 1.7 : -R() * 1.6, off = side * (a.w + d), p = road.point(f, off), z = (d < 0 ? .018 + R() * .03 : .025 + R() ** 3 * .13); E.set(R() * 6, R() * 6, R() * 6); M.compose(P3.set(p.x, road.height(f, off, true) + z * .05, p.z), Q.setFromEuler(E), S3.set(z * (.8 + R() * .7), z, z * (.8 + R() * .7))); o.setMatrixAt(i, M); } o.receiveShadow = true; o.castShadow = this.q.shadows > 2; o.computeBoundingSphere(); g.add(o); }
    for (const c of road.corners) if (c.R < 34 && c.i >= i0 - 30 && c.i < i0 + CHUNK) { // tablice prowadzące na zewnątrz łuku
      const n = c.type === 'hairpin' ? 4 : 2, sd = -Math.sign(c.k), len = c.A * c.R / DS; for (let j = 0; j < n; j++) { const i = Math.round(c.i + 8 + len * (.25 + .5 * j / n)); if (i < i0 || i >= i0 + CHUNK) continue; const a = road.at(i), o = sd * (a.w + (a.rail === sd ? 1.5 : 1.9)), p = road.point(i, o), y = road.height(i, o, true) + 1.25, sg = new THREE.Group(); const f = new THREE.Mesh(c.k > 0 ? this.gSignR : this.gSign, this.mSign), b = new THREE.Mesh(this.gSign, this.mBack), l = new THREE.Mesh(this.gLeg, this.mPost), l2 = l.clone(); l.position.set(-.8, 0, -.04); l2.position.set(.8, 0, -.04); f.castShadow = true; sg.add(f, b, l, l2); sg.position.set(p.x, y, p.z); sg.rotation.y = a.h + Math.PI + sd * .55 + (sd > 0 ? .5 : -.5); g.add(sg); }
    }
    this.scene.add(g); return { g, s, k };
  }
  rail(g, i0, sd) {
    const road = this.sim.road, P = [], ix = [], posts = [], prof = [[0, .82], [.05, .76], [.05, .7], [0, .64], [.05, .58], [.05, .52], [0, .46]]; let run = 0;
    for (let i = i0; i <= i0 + CHUNK; i++) { const a = road.at(i); if (a.rail !== sd) { run = 0; continue; } const b = P.length / 3; for (const [d, h] of prof) { const o = sd * (a.w + .72 - d), p = road.point(i, o); P.push(p.x, road.height(i, sd * (a.w + .3)) + h, p.z); } if (run) for (let j = 0; j < 6; j++) { const q = b + j, r = q - 7; ix.push(r, q, r + 1, r + 1, q, q + 1); } run++; if (i < i0 + CHUNK) { const p = road.point(i, sd * (a.w + .8)); posts.push(new THREE.Matrix4().makeRotationY(a.h).setPosition(p.x, road.height(i, sd * (a.w + .3)) + .32, p.z)); } }
    if (!ix.length) return; const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, this.mRail); m.castShadow = m.receiveShadow = true; m.userData.own = true; g.add(m); this.gPost ||= new THREE.BoxGeometry(.1, 1.1, .14); const o = new THREE.InstancedMesh(this.gPost, this.mPost, posts.length); posts.forEach((x, i) => o.setMatrixAt(i, x)); o.castShadow = true; o.computeBoundingSphere(); g.add(o);
  }
  tile(ix, iz) {
    const road = this.sim.road, x0 = ix * TILE, z0 = iz * TILE, cx = x0 + TILE / 2, cz = z0 + TILE / 2, i = Math.round(this.sim.pos.f), list = road.near(cx, cz, i, 720, 165, 3); if (!list.length) return null;
    const N = TR + 3, H = new Float32Array(N * N), t = {}, st = TILE / TR;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const x = x0 + (a - 1) * st, z = z0 + (b - 1) * st; road.terrain(x, z, list, t); let y = t.y; if (t.d < 7.2) y = Math.min(y, t.a.y + t.a.H * .5) - 1.7 * (1 - smooth(5.6, 7.4, t.d)); H[b * N + a] = y; }
    const n = TR + 1, p = new Float32Array(n * n * 3), nn = new Float32Array(n * n * 3), sf = new Float32Array(n * n * 4), ruv = new Float32Array(n * n * 2), ind = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const q = b * n + a, h = H[(b + 1) * N + a + 1]; p.set([x0 + a * st, h, z0 + b * st], q * 3); const dx = (H[(b + 1) * N + a] - H[(b + 1) * N + a + 2]) / (2 * st), dz = (H[b * N + a + 1] - H[(b + 2) * N + a + 1]) / (2 * st), l = Math.hypot(dx, 1, dz); nn.set([dx / l, 1 / l, dz / l], q * 3); sf.set([0, 0, 1, .92], q * 4); if (a < TR && b < TR) ind.push(q, q + n, q + 1, q + 1, q + n, q + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('surf', new THREE.BufferAttribute(sf, 4)); g.setAttribute('ruv', new THREE.BufferAttribute(ruv, 2)); g.setIndex(ind); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.gm); m.receiveShadow = true; m.renderOrder = -1; this.scene.add(m); return m;
  }
  // budżet: kilka elementów na klatkę, więc nowe odcinki nie powodują przycięć
  update(cam, x, z, budget = 1) {
    const sim = this.sim, road = sim.road; if (this.stamp !== sim.stamp) { this.clear(); this.stamp = sim.stamp; budget = 1e9; }
    const f = Math.round(sim.pos.f); road.ensure(f + 760); const k = Math.floor(f / CHUNK), ahead = Math.ceil(this.range / (CHUNK * DS)) + 3; let left = budget;
    for (let j = 0; j <= ahead + 2 && left > 0; j++) { const c = j <= 2 ? k - 2 + j + (j === 2 ? 0 : 0) : k + j - 2; if (c < 0 || this.chunks.has(c)) continue; const p = road.at(c * CHUNK + CHUNK / 2); if (Math.hypot(p.x - x, p.z - z) > this.range + 70 && c > k + 1) continue; if (budget === 1 && !sim.chunks.has(c)) { sim.scatter(c); break; } this.chunks.set(c, this.chunk(c)); left--; }
    for (const [c, o] of this.chunks) if (c < k - 5 || c > k + 40) { this.drop(o); this.chunks.delete(c); }
    for (const c of sim.chunks.keys()) if (c < k - 8) sim.chunks.delete(c);
    const ti = Math.floor(x / TILE), tj = Math.floor(z / TILE), R = Math.ceil((this.range + 20) / TILE); left = Math.max(left, budget > 1e6 ? 1e9 : 2);
    if (budget > 1e6 || (this.tk = (this.tk || 0) + 1) % 2 === 0) {
      const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], want = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Math.hypot(a, b); if (d > R + .3) continue; const key = (ti + a) + ',' + (tj + b); if (!this.tiles.has(key)) want.push([d - .5 * (a * fx + b * fz) / (d + 1), ti + a, tj + b, key]); }
      if (want.length) { want.sort((p, q) => p[0] - q[0]); for (const w of want) { if (left-- <= 0) break; const m = this.tile(w[1], w[2]); this.tiles.set(w[3], m || { geometry: { dispose() {} }, empty: true }); } }
      for (const [key, m] of this.tiles) { const [a, b] = key.split(',').map(Number); if (Math.hypot(a - ti, b - tj) > R + 2) { if (!m.empty) this.scene.remove(m); m.geometry.dispose(); this.tiles.delete(key); } }
    }
    if (f - road.base > 1300) road.trim(f - 700);
    // las
    const sets = []; for (const c of this.chunks.values()) sets.push(c.s); if (budget > 1e6 || (this.fk = (this.fk || 0) + 1) % 2 || cam.userData.cut) this.forest.update(cam, sets);
    // słońce / księżyc podąża za graczem w krokach texela (cień nie pływa)
    this.lampUpdate(x, z); const st = this.sw * 2 / (this.sun.shadow.mapSize.x || 1024) * 8, sx = Math.round(x / st) * st, sz = Math.round(z / st) * st, y = road.at(f).y; this.sun.target.position.set(sx, y, sz); this.sun.position.copy(U.sun.value).multiplyScalar(70).add(this.sun.target.position); this.dome.position.copy(cam.position);
  }
}
