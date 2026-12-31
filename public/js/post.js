// HDR: SSAO, poświata, rozmycie ruchu, mapowanie tonów, korekcja barw i ziarno.
import { THREE, U } from './shared.js';
export function makePost(renderer) {
  const HF = { type: THREE.HalfFloatType }, size = new THREE.Vector2(), T = (o = {}) => new THREE.WebGLRenderTarget(1, 1, { ...HF, depthBuffer: false, ...o });
  let rt = null; const ao = T(), ao2 = T(), bl = [0, 1, 2, 3].map(() => [T(), T()]);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const mk = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + fs });
  const v1 = x => ({ value: x }), DEPTH = 'uniform sampler2D depth;uniform float near,far;float Z(vec2 p){float d=texture2D(depth,p).x;return near*far/(far-d*(far-near));}';
  const depth = v1(null), near = v1(.05), far = v1(700), proj = v1(new THREE.Vector2());
  const n0 = v1(12), n1 = v1(12), aoM = mk({ depth, near, far, proj, N0: n0, px: v1(new THREE.Vector2()) }, `${DEPTH}uniform vec2 proj,px;uniform float N0;vec3 V(vec2 p){float z=Z(p);return vec3((p*2.-1.)*proj*z,-z);}
   void main(){vec3 P=V(v);if(-P.z>70.){gl_FragColor=vec4(1.);return;}vec3 a=V(v+vec2(px.x,0.)),b=V(v-vec2(px.x,0.)),c=V(v+vec2(0.,px.y)),d=V(v-vec2(0.,px.y));vec3 dx=abs(a.z-P.z)<abs(b.z-P.z)?a-P:P-b,dy=abs(c.z-P.z)<abs(d.z-P.z)?c-P:P-d;vec3 N=normalize(cross(dx,dy));
   float R=-P.z<2.5?.09:.75,r0=min(R/(proj.y*-P.z)*.5,.12),an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
   for(int i=0;i<24;i++){if(float(i)>=N0)break;float t=(float(i)+.5)/N0,g=an+float(i)*2.4;vec2 q=v+vec2(cos(g)*proj.y/proj.x,sin(g))*r0*t;vec3 D=V(q)-P;float l=length(D);o+=max(0.,dot(N,D)/max(l,1e-4)-.08)*smoothstep(1.,0.,l/R);}
   gl_FragColor=vec4(vec3(clamp(1.-o*(1.99/N0)*1.7,0.,1.)),1.);}`);
  const aoB = mk({ map: v1(ao.texture), px: aoM.uniforms.px, depth, near, far }, `${DEPTH}uniform sampler2D map;uniform vec2 px;void main(){float z=Z(v),s=0.,w=0.;for(int x=-2;x<=1;x++)for(int y=-2;y<=1;y++){vec2 q=v+(vec2(x,y)+.5)*px;float k=1./(1.+abs(Z(q)-z)*6.);s+=texture2D(map,q).r*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`);
  const B = { map: v1(null), px: v1(new THREE.Vector2()), thr: v1(0) };
  const down = mk(B, 'uniform sampler2D map;uniform vec2 px;uniform float thr;vec3 S(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(24.));if(thr>0.){float l=max(c.r,max(c.g,c.b));c*=max(0.,l-thr)/max(l,1e-3);}return c;}void main(){gl_FragColor=vec4((S(vec2(0))*2.+S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)))/6.,1.);}');
  const blur = mk(B, 'uniform sampler2D map;uniform vec2 px;void main(){vec3 s=texture2D(map,v).rgb*.227;s+=(texture2D(map,v+px*1.385).rgb+texture2D(map,v-px*1.385).rgb)*.316;s+=(texture2D(map,v+px*3.231).rgb+texture2D(map,v-px*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}');
  const u = { map: v1(null), depth, near, far, aoT: v1(ao2.texture), b0: v1(bl[0][0].texture), b1: v1(bl[1][0].texture), b2: v1(bl[2][0].texture), b3: v1(bl[3][0].texture), blurA: v1(0), yaw: v1(0), useAO: v1(1), useB: v1(1), exp: v1(1), time: U.time, fade: v1(0), hurt: v1(0), cold: v1(1) };
  const VL = { depth, near, far, proj, inv: v1(new THREE.Matrix4()), cp: v1(new THREE.Vector3()), sl: v1([0, 1, 2, 3].map(() => new THREE.Vector4())), hp: v1(new THREE.Vector3()), hd: v1(new THREE.Vector3(0, 0, 1)), hi: v1(0), time: U.time, wind: U.wind, dens: v1(1), N1: n1 }, vol = T(), vol2 = T();
  const volM = mk(VL, `${DEPTH}uniform vec2 proj;uniform mat4 inv;uniform vec3 cp,hp,hd,wind;uniform vec4 sl[4];uniform float hi,time,dens,N1;float hs(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}float ns(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
   void main(){float z=min(Z(v),46.);vec3 r=mat3(inv)*vec3((v*2.-1.)*proj,-1.);float l=length(r),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),st=z/N1;vec3 a=vec3(0.);for(int i=0;i<26;i++){if(float(i)>=N1)break;float t=(float(i)+j)*st;if(t<1.4)continue;vec3 p=cp+r*t;float d=.45+.9*ns(p*.42-wind*time*.2);for(int k=0;k<4;k++){if(sl[k].w<.01)continue;vec3 q=p-sl[k].xyz;float r2=dot(q,q);a+=vec3(1.,.8,.58)*sl[k].w*d*smoothstep(.1,.7,-q.y/sqrt(r2))*3.4/(r2+3.);}if(hi>.01){vec3 q=p-hp;float ql=length(q);a+=vec3(1.,.93,.8)*hi*d*smoothstep(.82,.985,dot(q/ql,hd))*2.4/(ql*ql*.12+3.);}}gl_FragColor=vec4(a*st*l*.034*dens,1.);}`);
  Object.assign(u, { volT: v1(vol.texture), useV: v1(0), sunV: v1(new THREE.Vector3(0, 0, 1)), sunC: v1(new THREE.Color(0)), pj: proj, sharp: v1(.35), dof: v1(0), foc: v1(7), tx: v1(new THREE.Vector2()), gr: v1(new THREE.Vector3(1, 1, 1)) });
  const out = mk(u, `${DEPTH}uniform sampler2D map,aoT,volT,b0,b1,b2,b3;uniform vec2 pj;uniform vec3 sunV,sunC,gr;uniform vec2 tx;uniform float dof,foc,sharp,useV,blurA,yaw,useAO,useB,exp,time,fade,hurt,cold;
   vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
   void main(){vec2 p=v-.5;float z=Z(v);vec3 c=texture2D(map,v).rgb;
   if(blurA+abs(yaw)>.0004&&z>2.2){vec2 o=(p*blurA*smoothstep(.12,.6,length(p))+vec2(yaw,0.));vec3 s=c;float w=1.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=1;i<7;i++){vec2 q=v+o*((float(i)+j)/7.-.5);if(Z(q)>2.2){s+=texture2D(map,q).rgb;w+=1.;}}c=s/w;}
   if(dof>.01){float cr=clamp(abs(z-foc)/z-.08,0.,1.)*dof*(z<foc?.7:1.);if(cr>.02){vec3 s=c;float w=1.;float j=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));for(int i=1;i<20;i++){float r=sqrt(float(i)/20.),a=float(i)*2.4+j;vec2 q=v+vec2(cos(a),sin(a)*1.7)*r*cr*.012;float zz=Z(q),k=zz>foc-.6?1.:.08;vec3 t=min(texture2D(map,q).rgb,vec3(6.));k*=1.+dot(t,vec3(.35));s+=t*k;w+=k;}c=s/w;}}
   if(useAO>.5)c*=mix(texture2D(aoT,v).r,1.,smoothstep(25.,70.,z));
   {vec3 rd=normalize(vec3((v*2.-1.)*pj,-1.));float g=pow(max(dot(rd,sunV),0.),7.);c+=sunC*g*(1.-pow(2.718,-min(z,400.)*.011))*.5;}if(useV>.5)c+=texture2D(volT,v).rgb;
   if(useB>.5)c+=texture2D(b0,v).rgb*.16+texture2D(b1,v).rgb*.14+texture2D(b2,v).rgb*.12+texture2D(b3,v).rgb*.1;
   if(sharp>.01){vec3 q=(texture2D(map,v+vec2(1.,0.)*tx).rgb+texture2D(map,v-vec2(1.,0.)*tx).rgb+texture2D(map,v+vec2(0.,1.)*tx).rgb+texture2D(map,v-vec2(0.,1.)*tx).rgb)*.25,o=texture2D(map,v).rgb;c+=clamp((o-q)*sharp,-c*.3,c*.3);}c=aces(c*exp*gr);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.94);c=mix(c,c*mix(vec3(.93,.985,1.08),vec3(1.02,1.,.98),smoothstep(.08,.75,l)),cold);c=mix(c,c*c*(3.-2.*c),.22);
   c*=1.-.5*pow(length(p)*1.25,2.4);c=mix(c,vec3(l*.75),hurt*.6);c*=1.-hurt*.7*smoothstep(.2,.75,length(p));
   c=pow(c,vec3(1./2.2));c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;gl_FragColor=vec4(c*(1.-fade),1.);}`);
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(quad, cam); };
  const ready = () => { renderer.getDrawingBufferSize(size); const w = Math.max(2, size.x), h = Math.max(2, size.y); if (!rt || rt.samples !== post.samples) { rt?.depthTexture?.dispose(); rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { ...HF, samples: post.samples, depthTexture: new THREE.DepthTexture(w, h) }); u.map.value = rt.texture; depth.value = rt.depthTexture; post.w = 0; } return [w, h]; };
  const post = {
    // kompilacja w tle, w tym samym buforze, w którym potem rysuje gra (inny bufor oznaczałby inne shadery)
    compile(obj, camera, target) { ready(); const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); const p = renderer.compileAsync(obj, camera, target || null); renderer.setRenderTarget(old); return p; },
    u, VL, ao: true, bloom: true, vol: true, samples: 4, hyper: false, aoQ: 1, w: 0, h: 0,
    render(scene, camera) {
      const [w, h] = ready();
      n0.value = post.aoQ > 1 ? 22 : 12; n1.value = post.hyper ? 24 : 12; if (post.w !== w || post.h !== h || post.hq !== post.hyper) { post.hq = post.hyper; post.w = w; post.h = h; rt.setSize(w, h); u.tx.value.set(1 / w, 1 / h); const vs = post.hyper ? 1 : 2; ao.setSize(w >> 1, h >> 1); ao2.setSize(w >> 1, h >> 1); vol.setSize(w >> vs, h >> vs); vol2.setSize(w >> vs, h >> vs); bl.forEach((b, i) => b.forEach(t => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2)))); }
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); near.value = camera.near; far.value = camera.far; proj.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
      const sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; u.useAO.value = post.ao ? 1 : 0; u.useB.value = post.bloom ? 1 : 0;
      if (post.ao) { aoM.uniforms.px.value.set(2 / w, 2 / h); pass(aoM, ao); pass(aoB, ao2); }
      u.useV.value = post.vol ? 1 : 0; if (post.vol) { VL.inv.value.copy(camera.matrixWorld); VL.cp.value.setFromMatrixPosition(camera.matrixWorld); pass(volM, vol); B.map.value = vol.texture; B.px.value.set(4 / w, 0); pass(blur, vol2); B.map.value = vol2.texture; B.px.value.set(0, 4 / h); pass(blur, vol); }
      if (post.bloom) { let src = rt.texture, W = w, H = h; bl.forEach(([a, b], i) => { B.map.value = src; B.px.value.set(1 / W, 1 / H); B.thr.value = i ? 0 : 1.05; pass(down, a); W = a.width; H = a.height; B.map.value = a.texture; B.px.value.set(1 / W, 0); pass(blur, b); B.map.value = b.texture; B.px.value.set(0, 1 / H); pass(blur, a); src = a.texture; }); }
      pass(out, null); renderer.shadowMap.autoUpdate = sh;
    },
  };
  return post;
}
