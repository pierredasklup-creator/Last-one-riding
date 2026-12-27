// Draws a Tape at any moment: live rounds, replays and clips all go through here.
import { splatPoints } from './brand.js';
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { candyEnv, candyMat, lights, portraits } from './looks.js';
import { makeRider, setMood, castById } from './cast.js';
import { RULES, pullAt } from './engine.js';
import { HZ } from './tape.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 176, XL = -13, XR = 13, TR = 64, RR = 0.46, SEATS = 24;
const xOf = (i) => XL + ((XR - XL) * i) / (S - 1), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
const STATION = `uniform sampler2D st; vec4 S(float i){ return texelFetch(st, ivec2(int(clamp(i,0.,${S - 1}.)),0),0); } const float DX=${((XR - XL) / (S - 1)).toFixed(6)};`;

export class World {
  constructor(canvas) {
    this.canvas = canvas; const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }));
    r.toneMapping = T.NoToneMapping; r.setClearColor('#0c0422');
    const phone = matchMedia('(pointer: coarse)').matches; this.tier = phone ? 1 : 2; this.maxDpr = phone ? 1.75 : 2; this.q = 1;
    this.env = candyEnv(r); this.faces = portraits(r, this.env); this.mat = candyMat(this.env, this.tier > 1); this.ghostMat = candyMat(this.env, false); this.ghostMat.transparent = true; this.ghostMat.opacity = 0.34;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, 0.5, 120); lights(this.scene);
    this.#sky(); this.#planets(); this.#tube(); this.#water(); this.#trails(); this.#coins(); this.#sparks(); this.#rings(); this.#goo();
    this.riders = []; this.shake = 0; this.flash = 0; this.fx = []; this.dist = 0; this.speed = 1; this.time = 0; this.region = [0, 1]; this.fpsN = 0; this.fpsT = 0; this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(r, rt); this.comp.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.38, 0.5, 0.95); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.resize();
  }
  resize(w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, this.maxDpr) * this.q) {
    this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.comp.setPixelRatio(dpr); this.comp.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); this.frame();
  }
  /** Fit the tunnel between two screen heights (0..1), so the interface never covers the walls. */
  setRegion(a, b) { this.region = [a, b]; this.frame(); }
  frame() {
    const [a, b] = this.region, c = this.cam, need = 9.3, narrow = clamp((this.w / this.h - 0.45) / 1.1, 0, 1), vis = need / Math.max(0.2, b - a), d = vis / 2 / Math.tan((c.fov * Math.PI) / 360);
    this.narrow = narrow; c.aspect = this.w / this.h; const yaw = lerp(0.1, 0.27, narrow), pitch = 0.07, cx = lerp(0.15, 1.1, narrow);
    c.position.set(cx - Math.sin(yaw) * d, Math.sin(pitch) * d, Math.cos(yaw) * d); c.lookAt(cx, 0, 0); this.camHome = c.position.clone(); this.camQ = c.quaternion.clone();
    const mid = (a + b) / 2 - 0.5; c.setViewOffset(this.w, this.h, 0, -mid * this.h, this.w, this.h); c.updateProjectionMatrix(); this.pxPerUnit = ((b - a) * this.h) / need; this.sky.material.uniforms.asp.value = this.w / this.h;
  }

  #sky() {
    const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: 0 }, asp: { value: 1 }, heat: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy*2.,.9999,1.); }',
      fragmentShader: `varying vec2 v; uniform float t,asp,heat; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);} float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);} 
      void main(){ vec2 p=vec2((v.x-.5)*asp,v.y-.5); vec3 c=mix(vec3(.014,.003,.062),vec3(.006,.002,.032),smoothstep(-.5,.5,p.y));
        float q=n(p*1.7+vec2(t*.03,0.)+n(p*2.6-t*.02)); c+=vec3(.085,.012,.21)*pow(max(q,0.),2.4)*.95; float q2=n(p*1.3+vec2(t*.02+9.,4.)); c+=vec3(.0,.07,.09)*pow(max(q2,0.),3.6); c+=vec3(.055,.006,.075)*exp(-pow((p.y+.46)*3.2,2.))*(.5+heat*.6);
        vec2 g=vec2(p.x+t*.006,p.y)*38.; vec2 id=floor(g); float s=h(id); vec2 o=fract(g)-.5-(vec2(h(id+3.),h(id+7.))-.5)*.7; float tw=.6+.4*sin(t*2.+s*40.); c+=vec3(.9,.82,1.)*(1.-smoothstep(.0,.085*s+.001,length(o)))*step(.86,s)*tw*.75;
        gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 }` });
    this.sky = new T.Mesh(new T.PlaneGeometry(1, 1), m); this.sky.frustumCulled = false; this.sky.renderOrder = -100; this.scene.add(this.sky);
  }
  #planets() { // candy planets drifting by, far behind the glass
    this.planets = []; const mk = (r, a, b, ring) => { const g = new T.SphereGeometry(r, 40, 28), p = g.attributes.position, c = new Float32Array(p.count * 3), A = new T.Color(a), B = new T.Color(b), k = new T.Color(); for (let i = 0; i < p.count; i++) { const w = Math.sin((p.getY(i) / r) * 6 + Math.sin((p.getX(i) / r) * 2.4) * 1.3); k.copy(A).lerp(B, clamp(w * 2 + 0.5, 0, 1)).toArray(c, i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv');
      const o = new T.Group(); o.add(new T.Mesh(g, this.ghost2 ??= Object.assign(candyMat(this.env, false), { envMapIntensity: 0.5 }))); if (ring) { const t = new T.Mesh(new T.TorusGeometry(r * 1.6, r * 0.09, 10, 60), new T.MeshBasicMaterial({ color: ring })); t.rotation.set(1.25, 0.35, 0); o.add(t); } o.traverse((m) => (m.renderOrder = -50)); this.scene.add(o); return o; };
    [[2.3, '#5a1fc9', '#8a47ff', '#3dffb0', -16, 7.5, -24, 0.16], [1.3, '#c9307f', '#ff7ab8', null, 5, -8.2, -20, 0.24], [3.4, '#2b1280', '#4a22b8', '#ff5c9e', 22, -7, -34, 0.1], [0.8, '#1fa888', '#7dffd0', null, 13, 8.2, -18, 0.3], [0.6, '#e09a22', '#ffe27a', null, -6, -7.6, -14, 0.36]].forEach(([r, a, b, ring, x, y, z, v]) => { const o = mk(r, a, b, ring); o.position.set(x, y, z); this.planets.push({ o, v, x, w: 40 + -z }); });
  }
  #tube() {
    const A = 56, pos = [], idx = []; for (let i = 0; i < S; i++) for (let j = 0; j <= A; j++) pos.push(i, (j / A) * Math.PI * 2, 0); for (let i = 0; i < S - 1; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.stData = new Float32Array(S * 4); this.st = new T.DataTexture(this.stData, S, 1, T.RGBAFormat, T.FloatType); this.st.needsUpdate = true;
    this.hits = Array.from({ length: 8 }, () => new T.Vector4(0, 0, 99, 0)); this.hitAt = 0;
    const u = (this.tubeU = { st: { value: this.st }, scroll: { value: 0 }, t: { value: 0 }, heat: { value: 0 }, hits: { value: this.hits }, coinFrom: { value: RULES.coinFrom }, warnT: { value: 0 }, warnB: { value: 0 }, flash: { value: 0 } });
    const vs = `${STATION} varying vec3 N,V; varying float x,a,rad; void main(){ float i=position.x; a=position.y; vec4 s=S(i),p=S(i-1.),n=S(i+1.); x=${XL}.+i*DX; float zr=1.75+.18*s.y; rad=s.y; vec3 P=vec3(x,s.x+s.y*cos(a),zr*sin(a)); vec3 tx=vec3(2.*DX,(n.x-p.x)+(n.y-p.y)*cos(a),0.),ta=vec3(0.,-s.y*sin(a),zr*cos(a)); N=normalize(normalMatrix*cross(ta,tx)); vec4 mv=modelViewMatrix*vec4(P,1.); V=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`;
    const fs = (front) => `precision highp float; varying vec3 N,V; varying float x,a,rad; uniform float scroll,t,heat,coinFrom,warnT,warnB,flash; uniform vec4 hits[8];
      float line(float v,float w){ float d=abs(fract(v)-.5); float f=fwidth(v); return smoothstep(w+f,w-f*.2,.5-d); }
      void main(){ float nv=clamp(abs(dot(normalize(N),normalize(V))),0.,1.); float F=pow(1.-nv,${front ? '2.6' : '1.7'}); float up=cos(a), k=abs(up); float w=up>0.?warnT:warnB;
        float edge=smoothstep(.66,1.,k); vec3 cool=vec3(.36,.12,1.), hot=vec3(1.,.10,.34), mint=vec3(.12,1.,.62);
        vec3 rim=mix(cool,vec3(.95,.16,.62),edge*(.45+.4*heat)); rim=mix(rim,hot,clamp(w,0.,1.)*edge);
        float X=x+scroll; float hoop=line(X/3.2,.012), hoopG=exp(-pow((fract(X/3.2)-.5)*9.,2.))*0.; float dist=fract(X/3.2); float glow=exp(-abs(min(dist,1.-dist))*16.);
        float lon=line(a/6.2831853*16.,.016);
        vec3 c=vec3(0.); float al=0.;
        ${front ? `c=rim*F*1.45; c+=vec3(1.)*pow(F,5.)*.75; float gl=(1.-smoothstep(.0,.055,abs(a-.92-.05*sin(X*.7))))*.32+(1.-smoothstep(.0,.02,abs(a-1.12-.05*sin(X*.7))))*.2; c+=vec3(.86,.8,1.)*gl; c+=rim*glow*(.07+.35*F); al=.0;`
          : `c=mix(vec3(.022,.006,.10),vec3(.075,.012,.20),edge); c+=rim*F*.62; c+=rim*hoop*.55+rim*glow*.15; c+=cool*lon*.13; float cz=smoothstep(coinFrom-.05,1.,k); float ch=fract((X*.42)-abs(k)*.5); c+=vec3(1.,.72,.2)*cz*cz*smoothstep(.62,1.,ch)*.10; al=.80;`}
        for(int i=0;i<8;i++){ vec4 h=hits[i]; if(h.z<1.4){ float d=length(vec2(x-h.x,(a-(h.y>0.?1.5708-1.35:3.1416-.22))*1.6)); float r=h.z*3.2; c+=mix(hot,vec3(1.),.35)*exp(-pow((d-r)*3.2,2.))*(1.4-h.z)*.9*h.w; c+=hot*exp(-d*1.6)*exp(-h.z*5.)*1.3*h.w; } }
        c+=rim*flash*F*1.5; float fade=smoothstep(${XL}.,${XL + 3}.,x)*(1.-smoothstep(${XR - 5}.,${XR}.,x)); gl_FragColor=vec4(c*mix(.25,1.,fade),al*fade);
#include <colorspace_fragment>
 }`;
    const back = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs(false), side: T.FrontSide, transparent: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthWrite: false, depthTest: false }));
    const front = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs(true), side: T.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }));
    back.renderOrder = -10; front.renderOrder = 50; back.frustumCulled = front.frustumCulled = false; this.scene.add(back, front); this.back = back; this.front = front;
  }
  #water() { // the price itself: a liquid ribbon, purple turning mint
    const A = 14, pos = [], idx = []; for (let i = 0; i < S; i++) for (let j = 0; j <= A; j++) pos.push(i, (j / A) * Math.PI * 2, 0); for (let i = 0; i < S - 1; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const u = (this.waterU = { st: { value: this.st }, scroll: { value: 0 }, t: { value: 0 } });
    this.water = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, vertexShader: `${STATION} uniform float scroll,t; varying vec3 N,V; varying float x,a; void main(){ float i=position.x; a=position.y; vec4 s=S(i),p=S(i-1.),n=S(i+1.); x=${XL}.+i*DX; float hx=min(x,0.); float taper=1.-smoothstep(-.28,.02,x); float X=x+scroll; float w=(.19+.045*sin(X*2.6+t*2.)+.025*sin(X*6.3-t*3.))*mix(.5,1.25,smoothstep(-9.,0.,x))*taper; vec3 tx=normalize(vec3(2.*DX,n.z-p.z,0.)); vec3 up=vec3(-tx.y,tx.x,0.); vec3 o=up*cos(a)+vec3(0,0,1)*sin(a); vec3 P=vec3(hx,s.z,.0)+o*w; N=normalize(normalMatrix*o); vec4 mv=modelViewMatrix*vec4(P,1.); V=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `precision highp float; varying vec3 N,V; varying float x,a; uniform float scroll,t; void main(){ if(x>.05) discard; float k=smoothstep(-6.5,-.2,x); vec3 c=mix(vec3(.30,.05,1.),vec3(.05,1.,.45),pow(max(k,0.),1.5)); vec3 n=normalize(N); float F=pow(clamp(1.-abs(dot(n,normalize(V))),0.,1.),2.); float fl=.5+.5*sin((x+scroll)*5.+a*2.+sin(t*2.+x)*1.5); c*=.72+.45*fl; c+=F*mix(vec3(.75,.45,1.),vec3(.6,1.,.9),k)*.9; float sp=pow(max(dot(reflect(-normalize(V),n),normalize(vec3(-.3,.8,.55))),0.),26.); c+=sp*1.2; gl_FragColor=vec4(c*1.12,1.);
#include <colorspace_fragment>
 }` })); this.water.frustumCulled = false; this.water.renderOrder = 2; this.scene.add(this.water);
    this.head = new T.Mesh(new T.SphereGeometry(0.24, 24, 18), new T.MeshBasicMaterial({ color: '#c9ffe9' })); this.scene.add(this.head);
    this.halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex(), color: '#3dffb0', blending: T.AdditiveBlending, depthWrite: false, opacity: 0.32 })); this.halo.scale.setScalar(2.4); this.halo.renderOrder = 1; this.scene.add(this.halo);
  }
  #trails() {
    const pos = [], idx = []; for (let i = 0; i < TR; i++) pos.push(i, -1, 0, i, 1, 0); for (let i = 0; i < TR - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = SEATS; g.setAttribute('seat', new T.InstancedBufferAttribute(Float32Array.from({ length: SEATS }, (_, i) => i), 1)); this.trCol = new T.InstancedBufferAttribute(new Float32Array(SEATS * 4), 4); g.setAttribute('tint', this.trCol); this.trPos = new T.InstancedBufferAttribute(new Float32Array(SEATS * 3), 3); g.setAttribute('org', this.trPos);
    this.trData = new Float32Array(TR * SEATS); this.trTex = new T.DataTexture(this.trData, TR, SEATS, T.RedFormat, T.FloatType); this.trTex.needsUpdate = true;
    this.trails = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { y: { value: this.trTex }, dx: { value: 0.1 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: `uniform sampler2D y; uniform float dx; attribute float seat; attribute vec4 tint; attribute vec3 org; varying vec4 c; varying float s,k; float Y(float i){ return texelFetch(y,ivec2(int(clamp(i,0.,${TR - 1}.)),int(seat)),0).r; } void main(){ float i=position.x; k=1.-i/${TR - 1}.; s=position.y; vec2 d=normalize(vec2(-2.*dx,Y(i+1.)-Y(i-1.))+vec2(1e-5)); vec2 q=vec2(-d.y,d.x); vec3 P=vec3(org.x-i*dx,Y(i)-.12,org.z)+vec3(q*s*org.y*k,0.); c=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.); }`, fragmentShader: `precision highp float; varying vec4 c; varying float s,k; void main(){ float e=1.-abs(s); gl_FragColor=vec4(c.rgb*(max(e,0.)*1.1+pow(max(e,0.),4.)*.6)*c.a*k*k,1.);
#include <colorspace_fragment>
 }` })); this.trails.frustumCulled = false; this.trails.renderOrder = 1; this.scene.add(this.trails);
  }
  #coins() {
    const n = 150, paintIt = (g, c) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const k = new T.Color(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) k.toArray(a, i); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
    const g = mergeGeometries([paintIt(new T.CylinderGeometry(0.16, 0.16, 0.05, 22).rotateX(Math.PI / 2), '#ffb000'), paintIt(new T.TorusGeometry(0.158, 0.034, 8, 24), '#ffe266'), paintIt(new T.TorusGeometry(0.062, 0.024, 6, 14), '#ffe97a')]);
    this.coinM = new T.InstancedMesh(g, new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.25, envMap: this.env, envMapIntensity: 0.8, emissive: '#ff9d00', emissiveIntensity: 0.12 }), n); this.coinM.frustumCulled = false; this.scene.add(this.coinM);
    this.coins = Array.from({ length: n }, (_, i) => ({ x: lerp(XL, XR, Math.random()), side: i % 2 ? 1 : -1, d: Math.random(), z: (Math.random() - 0.5) * 1.6, spin: Math.random() * 6, to: null, k: 0 }));
  }
  #sparks() {
    const n = (this.sn = 700), g = new T.BufferGeometry(); this.sp = new Float32Array(n * 3); this.sc = new Float32Array(n * 4); this.ss = new Float32Array(n); this.sv = Array.from({ length: n }, () => ({ l: 0, m: 1, x: 0, y: 0, z: 0, g: 0, s: 0 })); this.si = 0;
    g.setAttribute('position', new T.BufferAttribute(this.sp, 3)); g.setAttribute('tint', new T.BufferAttribute(this.sc, 4)); g.setAttribute('size', new T.BufferAttribute(this.ss, 1)); this.sg = g;
    this.sm = new T.ShaderMaterial({ uniforms: { px: { value: 60 } }, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'attribute vec4 tint; attribute float size; uniform float px; varying vec4 c; void main(){ c=tint; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*px; }', fragmentShader: 'varying vec4 c; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p); if(d>1.) discard; float h=(1.-smoothstep(.0,.45,length(p-vec2(-.3,-.35)))); gl_FragColor=vec4(mix(c.rgb*(1.12-.5*d*d),vec3(1.),h*.7),c.a*(1.-smoothstep(.86,1.,d)));\n#include <colorspace_fragment>\n }' });
    const m = new T.Points(g, this.sm); m.frustumCulled = false; m.renderOrder = 60; this.scene.add(m);
  }
  #goo() { // what a rider leaves on the glass
    const sh = new T.Shape(), pt = splatPoints(0, 0, 0.0145).map(([x, y]) => new T.Vector2(x, -y)).reverse(), c = new T.SplineCurve([...pt, pt[0]]).getPoints(128); sh.setFromPoints(c);
    const g = new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.1, bevelSegments: 4 }), drop = (x, y, r) => new T.SphereGeometry(r, 12, 8).scale(1, 1, 0.6).translate(x, y, 0.05).toNonIndexed(), all = mergeGeometries([g, drop(1.5, 0.35, 0.13), drop(-1.35, 0.8, 0.1), drop(-1.1, -1.05, 0.15), drop(0.75, -1.4, 0.09)]);
    this.goo = Array.from({ length: 24 }, () => { const m = new T.Mesh(all, new T.MeshStandardMaterial({ roughness: 0.16, envMap: this.env, envMapIntensity: 0.7 })); m.visible = false; m.renderOrder = -5; this.scene.add(m); return { m, age: 0, x: 0, side: 1, k: 1 }; }); this.gooAt = 0;
  }
  #splat(x, side, hue, k) { const s = this.goo[this.gooAt++ % this.goo.length]; Object.assign(s, { age: 0, x, side, k }); s.m.material.color.set(hue); s.m.rotation.set(side * 0.3, 0.1, (Math.random() - 0.5) * 1.6); s.m.visible = true; }
  #rings() { this.you = new T.Mesh(new T.TorusGeometry(1.06, 0.035, 8, 60), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthTest: false })); this.you.renderOrder = 55; this.scene.add(this.you); }

  spark(x, y, z, col, n, pow = 3, size = 0.16, grav = 5) {
    const c = new T.Color(col); for (let i = 0; i < n; i++) { const k = this.si++ % this.sn, v = this.sv[k], a = Math.random() * 6.283, e = Math.sqrt(Math.random()) * pow; this.sp.set([x, y, z], k * 3); this.sc.set([c.r, c.g, c.b, 1], k * 4); v.l = v.m = 0.45 + Math.random() * 0.65; v.x = Math.cos(a) * e - 1; v.y = Math.sin(a) * e; v.z = (Math.random() - 0.5) * pow; v.g = grav; v.s = size * (0.4 + Math.random()); }
  }
  /** Use this cast from now on. */
  load(tape, youSeat) {
    for (const r of this.riders) this.scene.remove(r.g); this.fx = []; this.tape = tape; this.youSeat = youSeat; this.lastF = -1;
    this.riders = tape.cast.map((c, j) => { const you = j === youSeat, r = makeRider(c.char, this.mat, you ? lerp(0.74, 0.84, this.narrow) : lerp(0.5, 0.6, this.narrow)); r.seat = j; r.x = you ? 0 : ((j * 0.618) % 1 - 0.5) * 3.2; r.vx = 0; r.z = you ? 0.85 : ((j * 0.382) % 1 - 0.5) * 1.7; r.phase = j * 1.7; r.blink = Math.random() * 4; r.tilt = 0; r.live = true; r.y = 0; this.scene.add(r.g); const col = new T.Color(castById[c.char].hue), a = you ? 0.95 : 0.4; this.trCol.setXYZW(j, col.r, col.g, col.b, a); return r; });
    for (let j = this.riders.length; j < SEATS; j++) this.trCol.setXYZW(j, 0, 0, 0, 0); this.trCol.needsUpdate = true; for (const h of this.hits) h.z = 99; for (const s of this.goo) s.m.visible = false;
  }
  geo(f) { const t = this.tape, W = t.at(t.wall, f), k = W / RULES.wallStart, H = 3.75 * (0.4 + 0.6 * Math.pow(k, 0.7)); return { W, H, zoom: H / W, C: t.at(t.center, f) }; }
  screen(x, y, z = 0) { const v = new T.Vector3(x, y, z).project(this.cam); return [((v.x + 1) / 2) * this.w, ((1 - v.y) / 2) * this.h]; }

  /** f = fractional tape index to show. Returns where things ended up, for the labels. */
  draw(f, dt, { danger = 0, want = null } = {}) {
    const t = this.tape; if (!t || !t.n) return; dt = Math.min(dt, 0.1); this.time += dt; if (f < this.lastF - 5) this.load(t, this.youSeat); const g = this.geo(f), { zoom, C } = g, vx = lerp(1.35, 2.1, this.narrow) * (1 + 0.5 * (1 - g.W / RULES.wallStart)); this.scroll = (this.scroll ?? 0) + vx * dt; const push = t.at(t.push_, f), rate = Math.log(RULES.wallEnd / RULES.wallStart) / RULES.seconds;
    // stations: past = what happened, future = where the walls are heading at the current speed
    const slope = (t.at(t.center, f) - t.at(t.center, f - 10)) * 2;
    for (let i = 0; i < S; i++) { const x = xOf(i), s = x / vx, k = i * 4; if (x <= 0) { const q = f + s * HZ, ex = q < 0 ? q / HZ : 0; this.stData[k] = (t.at(t.center, q) - C) * zoom; this.stData[k + 1] = Math.min(t.at(t.wall, q) * (1 - ex * 0.03) * zoom, 30) + RR; this.stData[k + 2] = (t.at(t.line, q) - C) * zoom; } else { this.stData[k] = slope * zoom * 1.6 * (1 - Math.exp(-s / 1.6)) * 0.8; this.stData[k + 1] = Math.max(RULES.wallMin, g.W * Math.exp(rate * push * s * 1.6)) * zoom + RR; this.stData[k + 2] = (t.at(t.line, f) - C) * zoom; } }
    this.st.needsUpdate = true; const ly = (t.at(t.line, f) - C) * zoom; this.head.position.set(0, ly, 0); this.halo.position.set(0, ly, 0); this.lineY = ly;
    // riders
    const T0 = this.time, k = t.k; let warnT = 0, warnB = 0; const out = { you: null, tags: [], g };
    for (const r of this.riders) {
      const j = r.seat, e = t.exit[j], gone = e && f >= e.i, you = j === this.youSeat, off = t.offAt(j, f), y = ly + off * zoom, u = y / g.H; r.u = u;
      if (gone && r.live) { r.live = false; r.exit = e; r.age = 0; r.gx = r.x; r.gy = e.status === 'out' ? Math.sign(e.side) * (g.H + 0.05) : r.y; this.#leave(r, you, e, g); }
      if (!gone && !r.live) { r.live = true; r.inner.scale.set(1, 1, 1); r.g.visible = true; }
      if (r.live) {
        const dy = (y - r.y) / Math.max(dt, 0.001); r.y = y; r.tilt += (clamp(dy * 0.09, -0.6, 0.6) - r.tilt) * Math.min(1, dt * 7); const bob = Math.sin(T0 * 5 + r.phase) * 0.035;
        r.g.position.set(r.x, y + bob, r.z); r.g.rotation.set(0.1, 0.42 + Math.sin(T0 * 1.7 + r.phase) * 0.12, r.tilt * 0.8); r.inner.scale.set(1, 1, 1); const a = Math.abs(u); r.arms.rotation.z = Math.sin(T0 * 9 + r.phase) * 0.06; r.arms.scale.y = 1 + Math.sin(T0 * 11 + r.phase) * 0.06 + (a > 0.75 ? Math.sin(T0 * 34) * 0.08 : 0);
        r.blink -= dt; if (r.blink < -0.12) r.blink = 2 + Math.random() * 4; setMood(r, a > 0.8 ? 'scared' : r.blink < 0 ? 'blink' : a > 0.42 ? 'thrilled' : 'happy');
        if (a > 0.8) r.g.position.x += Math.sin(T0 * 60) * 0.02; if (you || a > 0.7) { const w = clamp((a - 0.6) / 0.4, 0, 1) * (you ? 1 : 0.35); if (u > 0) warnT = Math.max(warnT, w); else warnB = Math.max(warnB, w); }
      } else this.#gone(r, dt, vx, g, t, f, ly);
      this.trPos.setXYZ(j, r.live ? r.x - 0.1 : r.x, you ? 0.16 : 0.075, r.live ? r.z : r.z); if (you) out.you = { x: r.g.position.x, y: r.g.position.y, z: r.z, u, live: r.live };
      if (t.cast[j].rival && r.live && this.youSeat >= 0 && Math.hypot(r.g.position.x - this.riders[this.youSeat].x, y - this.riders[this.youSeat].y) > 1.7) out.tags.push({ j, x: r.g.position.x, y: r.g.position.y, z: r.z });
      const col = new T.Color(castById[t.cast[j].char].hue); this.trCol.setXYZW(j, col.r, col.g, col.b, r.live ? (you ? 0.95 : 0.42) : Math.max(0, 0.4 - (r.age ?? 0) * 0.7));
      const dx = lerp(0.07, 0.11, this.narrow); this.trails.material.uniforms.dx.value = dx; for (let i = 0; i < TR; i++) { const q = f - ((i * dx) / vx) * HZ, qq = r.live ? q : Math.min(q, e.i); this.trData[j * TR + i] = (t.at(t.line, qq) + t.offAt(j, qq) - C) * zoom; }
    }
    this.trTex.needsUpdate = this.trPos.needsUpdate = this.trCol.needsUpdate = true;
    // keep bodies from overlapping: only ever moves them sideways, never up or down
    const L = this.riders.filter((r) => r.live), lim = lerp(1.3, 3.3, this.narrow); for (const a of L) { a.vx *= 0.9; for (const b of L) if (a !== b) { const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy * 1.05), m = a.seat === this.youSeat || b.seat === this.youSeat ? 1.25 : 0.98; if (d < m) a.vx += ((dx || a.seat - b.seat) > 0 ? 1 : -1) * (m - d) * 2.4 * dt * 4; } a.vx -= a.x * 0.5 * dt; } for (const a of L) { if (a.seat === this.youSeat) { a.x *= 0.9; continue; } a.x = clamp(a.x + clamp(a.vx, -2.5, 2.5) * dt, -lim, lim); }
    // your halo ring + where you are steering to
    const y = out.you; this.you.visible = !!y?.live; if (y?.live) { this.you.position.set(y.x, y.y + 0.04, y.z); this.you.quaternion.copy(this.cam.quaternion); this.you.scale.setScalar(1 + Math.sin(T0 * 4) * 0.02); this.you.material.color.set(Math.abs(y.u) > 0.8 ? '#ff5c80' : Math.abs(y.u) > RULES.coinFrom ? '#ffd23d' : '#ffffff'); }
    // coins
    const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), Z = new T.Vector3(), E = new T.Euler(), started = f > t.start; this.coins.forEach((c, i) => {
      c.x -= vx * dt; c.spin += dt * 4; if (c.x < -9 || (c.to && c.k >= 1)) { c.x = c.to ? XR * 0.4 + Math.random() * 8 : XR * 0.75 + Math.random() * 3; c.to = null; c.k = 0; c.d = Math.random(); }
      const s = clamp(Math.round(((c.x - XL) / (XR - XL)) * (S - 1)), 0, S - 1) * 4, cy = this.stData[s], rad = this.stData[s + 1] - RR; let yy = cy + c.side * rad * (0.62 + c.d * 0.36), xx = c.x, zz = c.z, sc = clamp((9 - Math.abs(c.x)) / 2, 0, 1);
      if (!c.to && started) for (const r of L) if (r.u * c.side > 0 && Math.abs(c.x - r.x) < 0.9) { const p = pullAt(r.u); if (p > 0 && Math.random() < p * dt * (r.seat === this.youSeat ? 16 : 5)) { c.to = r; c.k = 0; break; } }
      if (c.to) { c.k += dt * 4.5; const r = c.to, e = Math.min(1, c.k); xx = lerp(xx, r.x, e); yy = lerp(yy, r.y + 0.1, e * e); zz = lerp(zz, r.z + 0.3, e); sc *= 1 - e * 0.55; if (c.k >= 1 && r.seat === this.youSeat && r.live) { this.spark(r.x, r.y + 0.4, 1, '#ffd23d', 3, 2, 0.1); this.onCoin?.(Math.abs(r.u)); } }
      E.set(0, c.spin, 0.15); M.compose(P.set(xx, yy, zz), Q.setFromEuler(E), Z.setScalar(Math.max(0.0001, sc * (started ? 1 : 0.8)))); this.coinM.setMatrixAt(i, M); }); this.coinM.instanceMatrix.needsUpdate = true;
    for (const s of this.goo) { if (!s.m.visible) continue; s.age += dt; s.x -= vx * dt; const i = clamp(Math.round(((s.x - XL) / (XR - XL)) * (S - 1)), 0, S - 1) * 4, z = s.k * (1 + 0.5 * Math.exp(-s.age * 9) * Math.cos(s.age * 26)) * Math.min(1, s.age * 14 + 0.2); s.m.position.set(s.x, this.stData[i] + s.side * (this.stData[i + 1] - 0.55 * s.k), -1.15); s.m.scale.set(z, z * (1 + Math.min(0.25, s.age * 0.06)), z); if (s.x < XL + 1) s.m.visible = false; }
    // sparks
    for (let i = 0; i < this.sn; i++) { const v = this.sv[i]; if (v.l <= 0) { this.ss[i] = 0; continue; } v.l -= dt; v.y -= v.g * dt; this.sp[i * 3] += v.x * dt; this.sp[i * 3 + 1] += v.y * dt; this.sp[i * 3 + 2] += v.z * dt; this.ss[i] = v.s * Math.min(1, (v.l / v.m) * 1.6); this.sc[i * 4 + 3] = Math.min(1, (v.l / v.m) * 2); } for (const a of ['position', 'tint', 'size']) this.sg.attributes[a].needsUpdate = true; this.sm.uniforms.px.value = this.pxPerUnit * this.r.getPixelRatio();
    if (this.r.info.render.frame % 2 === 0) this.spark(0, ly, 0, Math.random() < 0.5 ? '#3dffb0' : '#b8ffe6', 1, 1.3, 0.09, 3);
    // mood of the room
    const heat = clamp(1 - g.W / RULES.wallStart, 0, 1), U = this.tubeU; U.scroll.value = this.waterU.scroll.value = this.scroll; U.t.value = this.waterU.t.value = this.sky.material.uniforms.t.value = T0; U.heat.value = this.sky.material.uniforms.heat.value = heat; U.warnT.value += (warnT - U.warnT.value) * 0.2; U.warnB.value += (warnB - U.warnB.value) * 0.2; U.flash.value = this.flash = Math.max(0, this.flash - dt * 2.5); for (const h of this.hits) h.z += dt;
    for (const p of this.planets) { p.x -= p.v * dt; if (p.x < -p.w) p.x = p.w; p.o.position.x = p.x; p.o.rotation.y += dt * 0.08; }
    this.shake = Math.max(0, this.shake - dt * 1.9); const s = this.calm ? 0 : this.shake * this.shake; this.cam.position.copy(this.camHome); this.cam.quaternion.copy(this.camQ); this.cam.position.x += Math.sin(T0 * 61) * s * 0.35; this.cam.position.y += Math.sin(T0 * 73 + 1) * s * 0.4; this.cam.rotateZ(Math.sin(T0 * 50) * s * 0.012 + Math.sin(T0 * 0.4) * 0.006); this.cam.updateMatrixWorld();
    this.lastF = f; this.noBloom ? this.r.render(this.scene, this.cam) : this.comp.render(dt); this.#pace(dt); return out;
  }
  #leave(r, you, e, g) {
    const hue = castById[r.id].hue; if (e.status === 'out') { setMood(r, 'dead'); const side = Math.sign(e.side) || 1; this.#splat(r.x, side, hue, you ? 1.25 : 0.72); this.spark(r.x, side * g.H, r.z, hue, you ? 60 : 20, you ? 6 : 3.6, you ? 0.24 : 0.16); this.spark(r.x, side * g.H, r.z, '#ffffff', you ? 18 : 5, 5, 0.1); this.shake = Math.min(1.2, this.shake + (you ? 1.1 : 0.32)); const h = this.hits[this.hitAt++ % 8]; h.set(r.x, side, 0, you ? 1.2 : 0.7); if (you) this.flash = 1; }
    else if (e.status === 'bailed') { setMood(r, 'win'); this.spark(r.x, r.y, r.z, '#3dffb0', you ? 34 : 10, 3, 0.14, 1); } else { setMood(r, 'win'); if (you || e.status === 'won') { for (const c of ['#ffd23d', '#ff5c9e', '#3dffb0', '#a27bff', '#ffffff']) this.spark(r.x, r.y, r.z, c, you ? 40 : 12, you ? 8 : 4.5, 0.2, 4); this.flash = 1; this.shake = Math.min(1, this.shake + (you ? 0.6 : 0.2)); } }
    this.onLeave?.(r.seat, e);
  }
  #gone(r, dt, vx, g) {
    r.age += dt; const a = r.age, e = r.exit;
    if (e.status === 'out') { // squashed on the glass, then left behind
      const side = Math.sign(e.side) || 1, sq = 0.34 + 0.5 * Math.exp(-a * 9) * Math.abs(Math.cos(a * 22)); r.x -= vx * dt * Math.min(1, a * 1.4); const i = clamp(Math.round(((r.x - XL) / (XR - XL)) * (S - 1)), 0, S - 1) * 4, wy = this.stData[i] + side * (this.stData[i + 1] - RR * 0.55); r.y = wy; r.g.position.set(r.x, wy, r.z); r.g.rotation.set(0.1, 0.42, Math.sin(a * 2) * 0.06); r.inner.scale.set(1.28, sq, 1.2); if (a > 3 || r.x < -9) r.g.visible = false;
    } else if (e.status === 'bailed') { r.y += dt * (1.2 + a * 3); r.x -= vx * dt * 0.5; const s = Math.max(0, 1 - a * 0.7); r.g.position.set(r.x, r.y, r.z + a); r.g.rotation.set(0, 0.42 + a * 5, 0); r.inner.scale.setScalar(Math.max(0.001, s)); if (s <= 0) r.g.visible = false; }
    else { const y = Math.abs(Math.sin(a * 4.5)) * 0.45; r.x *= 0.97; r.y *= 0.97; r.g.position.set(r.x, r.y + y, 1); r.g.rotation.set(0, 0.2 + Math.sin(a * 3) * 0.4, 0); r.arms.scale.y = 1 + Math.sin(a * 16) * 0.12; r.inner.scale.setScalar(1 + Math.min(0.5, a)); }
  }
  #pace(dt) { // drop quality before dropping frames
    if (this.fixed) return; this.fpsT += dt; this.fpsN++; if (this.fpsT < 2.5) return; const fps = this.fpsN / this.fpsT; this.fpsT = this.fpsN = 0; if (document.hidden || fps > 47) return; if (this.q > 0.8) this.q = 0.75; else if (!this.noBloom) this.noBloom = true; else if (this.q > 0.55) this.q = 0.55; else return; if (this.noBloom) this.r.toneMapping = T.NoToneMapping; this.resize(this.w, this.h);
  }
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); }
