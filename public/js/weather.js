// Zamieć (smugi zależne od prędkości kamery), pył spod kół, ślady opon i snopy świateł.
import { THREE, U, puff } from './shared.js';
export class Snowfall {
  constructor(scene, n = 30000) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); this.max = n; g.instanceCount = n; this.g = g;
    this.off = new THREE.Vector3(); const u = this.u = { off: { value: this.off }, rel: { value: new THREE.Vector3() }, lamp: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(0, 0, 1) }, lit: { value: 0 }, sl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, amb: { value: new THREE.Color() }, carInv: U.carInv, inside: U.inside, time: U.time, aspect: { value: 1.7 }, fogc: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 seed;uniform vec3 off,rel,lamp,dir;uniform mat4 carInv;uniform vec4 sl[4];uniform float inside,time,lit,aspect;varying vec2 q;varying float a,L,Q;
      void main(){float near=step(seed.w,.42);float B=mix(44.,17.,near);vec3 p=seed.xyz*B+off*(.8+.4*fract(seed.w*7.))+vec3(sin(time*1.7+seed.w*40.),sin(time*2.3+seed.x*30.)*.5,cos(time*1.4+seed.y*35.))*.22;
      p=mod(p-cameraPosition+B*.5,B)-B*.5+cameraPosition;vec4 v0=viewMatrix*vec4(p,1.),v1=viewMatrix*vec4(p-rel*.019,1.);
      vec3 c=(carInv*vec4(p,1.)).xyz;bool cab=abs(c.x)<.92&&c.y<1.45&&c.y>0.&&c.z>-2.2&&c.z<2.3;
      float d=-v0.z;if(d<.35||v1.z>-.2||cab||(inside>.5&&d<1.6)){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec4 A=projectionMatrix*v0,Bc=projectionMatrix*v1;vec2 s0=A.xy/A.w,s1=Bc.xy/Bc.w,t=(s1-s0)*vec2(aspect,1.);float len=length(t);vec2 e=len>1e-5?t/len:vec2(0.,1.);len=min(len,.35);
      float r=(.008+.016*fract(seed.w*13.))*projectionMatrix[1][1]/d;r=max(r,.0014);vec2 o=e*position.y*(r+len*.5)+vec2(-e.y,e.x)*position.x*r;vec2 mid=s0*vec2(aspect,1.)+e*len*.5;
      gl_Position=vec4((mid+o)/vec2(aspect,1.)*A.w,A.z,A.w);q=position.xy;a=smoothstep(.4,1.8,d)*(1.-smoothstep(B*.36,B*.5,length(p-cameraPosition)))*sqrt(r/(r+len*.4))*mix(1.05,1.5,near);
      vec3 l=p-lamp;float ld=length(l);L=lit*smoothstep(.76,.97,dot(l/ld,dir))*(1.-smoothstep(4.,42.,ld))*3.2/(1.+ld*.06);Q=0.;for(int i=0;i<4;i++){vec3 k=p-sl[i].xyz;float r2=dot(k,k);Q+=sl[i].w*smoothstep(-.05,.75,-k.y/sqrt(r2))*9./(r2+5.);}}`,
      fragmentShader: 'uniform vec3 amb;varying vec2 q;varying float a,L,Q;void main(){float f=1.-smoothstep(.15,1.,length(q));gl_FragColor=vec4(amb*1.2+vec3(1.,.95,.84)*L*1.3+vec3(1.,.72,.42)*Q,f*a*.95);}' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.last = new THREE.Vector3(); this.cv = new THREE.Vector3();
  }
  setCount(k) { this.g.instanceCount = Math.max(500, Math.floor(this.max * Math.min(1, k))); }
  update(dt, cam, wind, cut) { this.off.addScaledVector(wind, dt); if (dt > 0) { this.cv.copy(cam.position).sub(this.last).divideScalar(dt); if (cut || this.cv.length() > 110) this.cv.set(0, 0, 0); } this.last.copy(cam.position); this.u.rel.value.copy(wind).sub(this.cv); this.u.aspect.value = cam.aspect; }
}
export class Spray {
  constructor(scene, n = 1800) {
    this.n = n; this.i = 0; const g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.p = A('position', 3); this.v = A('vel', 3); this.k = A('info', 4); for (let i = 0; i < n; i++) this.k.array[i * 4] = -99; this.q = []; this.lo = n; this.hi = 0;
    this.u = { time: U.time, map: { value: puff }, amb: { value: new THREE.Color() }, lamp: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3() }, lit: { value: 0 }, scale: { value: 700 }, wind: U.wind, tail: { value: new THREE.Vector4(0, 0, 0, 0) }, carInv: U.carInv, inside: U.inside };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute vec3 vel;attribute vec4 info;uniform float time,scale,lit,inside;uniform vec3 lamp,dir,wind;uniform vec4 tail;uniform mat4 carInv;varying float a,L,rot,Tl,Q;uniform vec4 sl[4];
      void main(){float t=time-info.x,k=t/info.y;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);return;}float dr=(1.-exp(-t*2.1))/2.1;vec3 p=position+vel*dr+wind*.35*t*t/(1.+t)+vec3(0.,-1.6*t*t*info.w,0.);vec4 mv=viewMatrix*vec4(p,1.);vec3 c=(carInv*vec4(p,1.)).xyz;
      if(inside>.5&&(abs(c.x)<1.&&c.z>-2.4&&c.z<2.4||-mv.z<1.2)){gl_Position=vec4(2.,2.,2.,1.);return;}
      gl_Position=projectionMatrix*mv;gl_PointSize=min(420.,info.z*(.35+1.9*sqrt(k))*scale/max(.3,-mv.z));a=smoothstep(0.,.06,k)*pow(1.-k,1.6)*smoothstep(.4,2.2,-mv.z);rot=info.x*37.+t*.5;vec3 l=p-lamp;float ld=length(l);L=lit*smoothstep(.72,.96,dot(l/ld,dir))*(1.-smoothstep(3.,30.,ld));Tl=tail.w/(1.+dot(p-tail.xyz,p-tail.xyz)*.35);Q=0.;for(int i=0;i<4;i++){vec3 k=p-sl[i].xyz;float r2=dot(k,k);Q+=sl[i].w*smoothstep(-.05,.75,-k.y/sqrt(r2))*14./(r2+8.);}}`,
      fragmentShader: 'uniform sampler2D map;uniform vec3 amb;varying float a,L,rot,Tl,Q;void main(){vec2 q=gl_PointCoord-.5;float c=cos(rot),s=sin(rot);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*.98+.5;float f=texture2D(map,q).a;gl_FragColor=vec4(amb*1.05+vec3(1.,.94,.84)*L*.8+vec3(1.,.1,.05)*Tl*.28+vec3(1.,.72,.42)*Q,f*a*.6);}' });
    this.mesh = new THREE.Points(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh); this.u.sl = { value: null };
  }
  emit(x, y, z, vx, vy, vz, life, size, grav = 1) { const i = this.i; this.i = (i + 1) % this.n; this.p.array.set([x, y, z], i * 3); this.v.array.set([vx, vy, vz], i * 3); this.k.array.set([U.time.value, life, size, grav], i * 4); this.dirty = true; }
  flush() { if (this.dirty) { this.p.needsUpdate = this.v.needsUpdate = this.k.needsUpdate = true; this.dirty = false; } }
}
export class Tracks { // cztery wstęgi śladów opon w buforze pierścieniowym
  constructor(scene, n = 700) {
    this.n = n; const N = n * 4, g = new THREE.BufferGeometry(); this.p = new Float32Array(N * 4 * 3); this.c = new Float32Array(N * 4 * 2); this.uv = new Float32Array(N * 4 * 2); const ix = []; for (let i = 0; i < N; i++) { const b = i * 4; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    g.setAttribute('position', this.ap = new THREE.BufferAttribute(this.p, 3)); g.setAttribute('st', this.ac = new THREE.BufferAttribute(this.c, 2)); g.setAttribute('uv', this.au = new THREE.BufferAttribute(this.uv, 2)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); this.w = [0, 1, 2, 3].map(() => ({ i: 0, last: null, d: 0 }));
    const m = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: .62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    m.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 st;varying vec2 vS,vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=st;vT=uv;').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);'); s.fragmentShader = 'varying vec2 vS,vT;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {float e=abs(vT.x-.5)*2.,tr=.62+.38*step(.45,fract(vT.y*9.+abs(vT.x-.5)*2.2))*step(.12,fract(vT.x*4.));tr=mix(tr,.8,vS.y);float a=smoothstep(1.,.78,e)*vS.x;diffuseColor.rgb=mix(vec3(.47,.50,.54),vec3(.33,.355,.39),vS.y)*tr;diffuseColor.a=a*mix(.62,.86,vS.y);}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float s=(vT.x-.5)*2.;normal=normalize(normal+mat3(viewMatrix)*vec3(s*s*s*.7,0.,s*s*s*.4));}'); };
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  reset() { this.p.fill(0); this.w.forEach(w => { w.last = null; }); this.ap.needsUpdate = true; }
  add(k, x, y, z, dx, dz, width, str, slide) {
    const w = this.w[k], l = w.last; if (l && Math.hypot(x - l.x, z - l.z) > 4) { w.last = null; return; } if (l && Math.hypot(x - l.x, z - l.z) < .22) return; const px = -dz * width / 2, pz = dx * width / 2, cur = { x, y, z, px, pz, str, slide, d: l ? l.d + Math.hypot(x - l.x, z - l.z) : 0 }; w.last = cur; if (!l) return;
    const i = (k * this.n + w.i) * 4; w.i = (w.i + 1) % this.n; [[l, 1], [l, -1], [cur, 1], [cur, -1]].forEach(([q, s], j) => { const v = i + j; this.p.set([q.x + q.px * s, q.y + .012, q.z + q.pz * s], v * 3); this.c.set([q.str, q.slide], v * 2); this.uv.set([s > 0 ? 1 : 0, q.d], v * 2); });
    for (const [a, s] of [[this.ap, 3], [this.ac, 2], [this.au, 2]]) { a.addUpdateRange(i * s, 4 * s); a.needsUpdate = true; }
  }
  flush() { this.f = true; }
  after() { for (const a of [this.ap, this.ac, this.au]) a.clearUpdateRanges(); }
}
export function makeBeams(parent) {
  const g = new THREE.ConeGeometry(2.7, 20, 28, 1, true).translate(0, -10, 0).rotateX(-Math.PI / 2), pw = { value: 0 }, m = new THREE.ShaderMaterial({ uniforms: { pw, time: U.time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n,e,w;varying float d;void main(){d=position.z/20.;vec4 W=modelMatrix*vec4(position,1.);w=W.xyz;vec4 mv=viewMatrix*W;e=-mv.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform float pw,time;varying vec3 n,e,w;varying float d;void main(){float k=pow(abs(dot(normalize(n),normalize(e))),2.2),f=pow(max(0.,1.-d),2.2)*smoothstep(0.,.05,d);float s=.75+.25*sin(w.x*.9+time*2.1+sin(w.z*.7-time*1.3)*2.);gl_FragColor=vec4(vec3(1.,.95,.82)*pw*k*f*s*.075,1.);}' });
  const out = []; for (const x of [-.56, .56]) { const c = new THREE.Mesh(g, m); c.position.set(x, .62, 2.1); c.rotation.x = .035; c.renderOrder = 7; c.frustumCulled = false; parent.add(c); out.push(c); } return { pw, meshes: out };
}
