import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLASS, GOLD, PALE_GOLD, RED } from './palettes.js';
import { SHAPE } from './sprites.js';

// ---- Stained-glass wings, drawn once per hull type ----
// Each blade is a leaf between a leading and a trailing curve, cut into leaded panes.
const WINGS = [
  [ // Moth: broad upper wings, short lower ones
    { r: [0.06, 0.06], t: [0.93, 0.6], a: [0.35, 0.78], b: [0.78, -0.06], nu: 7, nv: 3 },
    { r: [0.06, -0.02], t: [0.62, -0.52], a: [0.62, -0.02], b: [0.14, -0.42], nu: 5, nv: 2 },
  ],
  [ // Ray: one long crescent, small tail fins
    { r: [0.04, 0.08], t: [0.95, -0.42], a: [0.72, 0.72], b: [0.42, -0.02], nu: 8, nv: 3 },
    { r: [0.05, 0.16], t: [0.36, 0.7], a: [0.34, 0.3], b: [0.02, 0.5], nu: 4, nv: 2 },
  ],
  [ // Lily: three separate petals
    { r: [0.05, 0.12], t: [0.6, 0.7], a: [0.12, 0.66], b: [0.56, 0.22], nu: 5, nv: 2 },
    { r: [0.06, 0.04], t: [0.95, 0.08], a: [0.5, 0.36], b: [0.55, -0.2], nu: 6, nv: 2 },
    { r: [0.05, -0.04], t: [0.56, -0.56], a: [0.52, -0.14], b: [0.1, -0.48], nu: 5, nv: 2 },
  ],
];
const bez = (r, c, t, u) => { const k = 1 - u; return [k * k * r[0] + 2 * k * u * c[0] + u * u * t[0], k * k * r[1] + 2 * k * u * c[1] + u * u * t[1]]; };

function wingTexture(blades, seed) {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'); let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const px = ([x, y]) => [x / 1.0 * N * 0.98 + 4, (0.5 - y / 1.6) * N];
  g.lineJoin = g.lineCap = 'round';
  for (const b of blades) {
    const at = (u, v) => { const A = bez(b.r, b.a, b.t, u), B = bez(b.r, b.b, b.t, u); return px([A[0] + (B[0] - A[0]) * v, A[1] + (B[1] - A[1]) * v]); };
    const us = Array.from({ length: b.nu + 1 }, (_, i) => Math.pow(i / b.nu, 0.85));
    const cells = [];
    for (let i = 0; i < b.nu; i++) {
      const nv = i === 0 || i === b.nu - 1 ? 1 : b.nv, cut = [0]; for (let j = 1; j < nv; j++) cut.push(j / nv + (rnd() - 0.5) * 0.22); cut.push(1);
      for (let j = 0; j < nv; j++) {
        const pts = [], K = 7, bow = 0.045;
        for (let k = 0; k <= K; k++) pts.push(at(us[i] + (us[i + 1] - us[i]) * k / K, cut[j]));
        for (let k = 1; k <= K; k++) { const v = cut[j] + (cut[j + 1] - cut[j]) * k / K; pts.push(at(Math.min(1, us[i + 1] + (i < b.nu - 1 ? Math.sin(v * Math.PI) * bow : 0)), v)); }
        for (let k = 1; k <= K; k++) pts.push(at(us[i + 1] + (us[i] - us[i + 1]) * k / K, cut[j + 1]));
        for (let k = 1; k < K; k++) { const v = cut[j + 1] + (cut[j] - cut[j + 1]) * k / K; pts.push(at(us[i] + (i ? Math.sin(v * Math.PI) * bow : 0), v)); }
        cells.push(pts);
      }
    }
    for (const pts of cells) {
      const lum = 110 + rnd() * 145, hue = rnd() * 255, [x0, y0] = pts[0], [x1, y1] = pts[Math.floor(pts.length / 2)];
      const gr = g.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, `rgb(${lum | 0},${hue | 0},0)`); gr.addColorStop(1, `rgb(${lum * 0.62 | 0},${hue | 0},0)`);
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
      g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgb(0,0,255)'; g.lineWidth = 6; g.stroke();
    }
    for (const c of [b.a, b.b]) { // heavier outer frame
      g.beginPath(); for (let k = 0; k <= 30; k++) { const p = px(bez(b.r, c, b.t, k / 30)); k ? g.lineTo(...p) : g.moveTo(...p); }
      g.lineWidth = c === b.a ? 14 : 10; g.strokeStyle = 'rgb(0,0,255)'; g.stroke();
    }
    g.fillStyle = 'rgb(0,0,255)'; g.beginPath(); g.arc(...px(b.t), 9, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t;
}

function wingGeometry() {
  const half = side => {
    const g = new THREE.PlaneGeometry(1, 1.6, 6, 1); g.translate(0.5, 0, 0);
    if (side < 0) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i)); }
    return g;
  };
  return mergeGeometries([half(1), half(-1)]);
}

const WING_VS = `
  attribute vec3 aCol; attribute vec4 aSt; varying vec2 vUv; varying vec3 vCol; varying vec4 vSt; varying float vFlap; varying vec2 vP; uniform float uTime;
  void main(){ vUv=uv; vCol=aCol; vSt=aSt; vec3 p=position; vP=p.xy; float side=sign(p.x); float ax=abs(p.x);
    float f=.30+sin(uTime*(1.5+aSt.y*2.2)+aSt.x*43.)*(.17+.1*aSt.y); f*=.55+.6*ax; vFlap=f*side;
    p.x=side*ax*cos(f); p.z=ax*sin(f)*.9-.08; p.y+=ax*sin(f)*.06;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p*.95,1.); }`;
// aSt: seed, awake, core light, hit flash
const WING_FS = `
  varying vec2 vUv; varying vec3 vCol; varying vec4 vSt; varying float vFlap; varying vec2 vP; uniform sampler2D tW; uniform float uTime,uAlarm; uniform vec3 uSky;
  void main(){ vec4 t=texture2D(tW,vUv); if(t.a<.02) discard;
    float d=length(vP*vec2(1.,1.1)); float lead=smoothstep(.35,.75,t.b);
    float core=exp(-d*1.7)*(2.3+2.4*vSt.z);
    vec3 warm=vCol.gbr*vec3(.5,.5,.9)+vCol*.6, c=mix(vCol,warm,(t.g-.35)*.55);
    float lum=t.r*t.r*1.35;
    vec3 glass=c*lum*(.6+core)+vec3(1.)*pow(t.r,3.)*exp(-d*4.5)*(.35+vSt.z*.7)*vCol;
    // moonlight sliding over the panes
    float sw=pow(max(0.,sin(vP.y*2.6+vP.x*1.7+vFlap*7.+uTime*.35+vSt.x*9.)),18.);
    glass+=uSky*sw*(.25+.5*t.r)*.55;
    vec3 metal=mix(vec3(.018,.014,.012),uSky*.35+vCol*.16,.35+.6*smoothstep(.2,1.,sw)+.35*core);
    vec3 col=mix(glass,metal,lead);
    col=mix(col,vec3(2.4,1.9,1.6),vSt.w);
    col=mix(col,col*vec3(.78,.5,.55),uAlarm*(1.-vSt.y));
    gl_FragColor=vec4(col,t.a*mix(.93,1.,lead)); }`;

const EYE_FS = `
  varying vec2 q; varying vec3 vCol; varying vec4 vSt; varying vec2 vLook; uniform float uTime;
  void main(){ float open=vSt.y; float x=q.x; if(abs(x)>.98) discard;
    float arc=(1.-x*x); float up=mix(-.30,.62,open)*arc, lo=-.30*arc-.30*open*arc; // closed: both lids meet in a smile
    float lid=max(.05,fwidth(q.y)*1.2);
    float line=smoothstep(lid*1.6,0.,abs(q.y-up))+smoothstep(lid*1.6,0.,abs(q.y-lo)); 
    float lash=0.; for(int i=-2;i<=2;i++){ float a=float(i)*.36; vec2 r=q-vec2(a,-.30*(1.-a*a)); vec2 dir=normalize(vec2(a*.9,-1.)); float al=dot(r,dir); float ac=abs(dot(r,vec2(-dir.y,dir.x))); lash+=smoothstep(.06,.0,ac)*step(0.,al)*step(al,.26); }
    float in_=smoothstep(lo-.02,lo+.04,q.y)*smoothstep(up+.02,up-.04,q.y)*step(.08,open);
    vec2 e=q-vLook*vec2(.26,.2); float r=length(e); float a=atan(e.y,e.x);
    vec3 iris=mix(vCol*1.9,vCol*.55,smoothstep(.12,.44,r))*(.75+.35*sin(a*14.)); 
    vec3 ball=vec3(1.,.93,.78)*(1.05-.3*r); vec3 c=mix(ball,iris,smoothstep(.47,.43,r)); c=mix(c,vec3(.01,.0,.02),smoothstep(.22,.17,r)); c+=vec3(1.8)*smoothstep(.1,.04,length(e-vec2(-.12,.14)));
    vec3 lc=mix(vCol*1.5+.12,vec3(1.8,1.3,.6),open);
    float L=clamp(line+lash*(1.-open)*.7,0.,1.);
    float plate=smoothstep(.98,.9,length(q*vec2(1.,1.25)));
    vec3 col=mix(vec3(.02,.016,.018),c,in_); col=mix(col,lc,L);
    float al=max(max(plate*.88,in_),L); gl_FragColor=vec4(col,al); }`;

function bodyGeometry() {
  const lathe = (pts, seg = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  const hull = lathe([[0.001, -0.6], [0.03, -0.55], [0.045, -0.44], [0.08, -0.3], [0.15, -0.12], [0.185, 0.04], [0.165, 0.2], [0.1, 0.33], [0.06, 0.4], [0.075, 0.47], [0.03, 0.56], [0.001, 0.6]]);
  const ring = (r, y, t) => { const g = new THREE.TorusGeometry(r, t, 6, 24); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; };
  const all = [hull, ring(0.16, 0.215, 0.02), ring(0.135, -0.16, 0.017), ring(0.075, -0.4, 0.014)].map(g => { g.deleteAttribute('uv'); return g; });
  return mergeGeometries(all);
}

const CAP = 80;
export class FleetView {
  constructor() {
    this.group = new THREE.Group();
    this.u = { uTime: { value: 0 }, uAlarm: { value: 0 }, uSky: { value: new THREE.Color('#9fc4e8') } };
    const wg = wingGeometry();
    this.kinds = WINGS.map((w, i) => {
      const g = wg.clone(), col = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3), st = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      g.setAttribute('aCol', col); g.setAttribute('aSt', st);
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: WING_VS, fragmentShader: WING_FS, uniforms: { ...this.u, tW: { value: wingTexture(w, 71 + i * 991) } } }), CAP);
      m.frustumCulled = false; m.renderOrder = 1; this.group.add(m); return { m, col, st, n: 0 };
    });
    this.metal = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: 0.27, envMapIntensity: 1.7 });
    this.body = new THREE.InstancedMesh(bodyGeometry(), this.metal, CAP); this.body.frustumCulled = false; this.body.renderOrder = 2;
    this.body.setColorAt(0, new THREE.Color(1, 1, 1));
    const eg = new THREE.PlaneGeometry(2, 2);
    this.eCol = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3); this.eSt = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); this.eLook = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2);
    eg.setAttribute('aCol', this.eCol); eg.setAttribute('aSt', this.eSt); eg.setAttribute('aLook', this.eLook);
    this.eye = new THREE.InstancedMesh(eg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, fragmentShader: EYE_FS,
      vertexShader: `attribute vec3 aCol; attribute vec4 aSt; attribute vec2 aLook; varying vec2 q,vLook; varying vec3 vCol; varying vec4 vSt; void main(){ q=position.xy; vCol=aCol; vSt=aSt; vLook=aLook; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position.xy*vec2(.245,.215)+vec2(0.,.03),.3,1.); }` }), CAP);
    this.eye.frustumCulled = false; this.eye.renderOrder = 3;
    this.group.add(this.body, this.eye);
    this.vis = new Map(); this.tmp = new THREE.Object3D(); this.c = new THREE.Color(); this.c2 = new THREE.Color();
    this.bronze = new THREE.Color('#7a5b3c'); this.gilt = new THREE.Color('#ffc766');
  }

  reset() { this.vis.clear(); }

  // visual state per ship that eases behind the sim
  state(s) {
    let v = this.vis.get(s.id);
    if (!v) { v = { open: 0, bank: 0, px: s.x, flash: 0 }; this.vis.set(s.id, v); }
    return v;
  }

  draw(world, view, sprites, dt, time) {
    this.u.uTime.value = time; this.u.uAlarm.value = view.alarm;
    for (const k of this.kinds) k.n = 0;
    let n = 0; const o = this.tmp, b = world.boss;
    for (const s of world.ships) {
      if (!s.alive) continue;
      const v = this.state(s), awake = s.role !== 'sleeper';
      const wantOpen = awake && !(s.role === 'player' && view.eyeShut) ? 1 : 0;
      v.open += (wantOpen - v.open) * Math.min(1, dt * 3.2);
      const lateral = s.vx || 0; v.bank += (lateral * 0.055 - v.bank) * Math.min(1, dt * 9);
      const hurt = s.invuln > 0 && s.hit && world.time - s.hit < 1.3 ? (Math.sin(time * 26) > 0 ? 0.55 : 0) : 0;
      const bob = awake ? 0 : Math.sin(time * 1.1 + s.seed * 20) * 0.035, rock = Math.sin(time * 0.9 + s.seed * 31) * 0.045;
      o.position.set(s.x, s.y + bob, 0); o.rotation.set(0, v.bank * 1.6, -v.bank + rock); 
      const z = s.role === 'player' ? 1.04 : 1; o.scale.setScalar(z); o.updateMatrix();
      this.c.copy(GLASS[s.kind]); this.c2.copy(s.role === 'player' ? GOLD : PALE_GOLD);
      this.c.lerp(this.c2, v.open * (s.role === 'ally' ? 0.8 : 1));
      const core = s.role === 'player' ? world.power * 0.75 * v.open : 0.22 + 0.16 * Math.sin(time * 0.8 + s.seed * 40);
      const k = this.kinds[s.kind], i = k.n++;
      k.m.setMatrixAt(i, o.matrix); k.col.setXYZ(i, this.c.r, this.c.g, this.c.b); k.st.setXYZW(i, s.seed, v.open, core, hurt);
      this.body.setMatrixAt(n, o.matrix); this.body.setColorAt(n, this.c2.copy(this.bronze).lerp(this.gilt, v.open));
      this.eye.setMatrixAt(n, o.matrix); this.eCol.setXYZ(n, this.c.r, this.c.g, this.c.b); 
      const blink = awake && Math.sin(time * 0.9 + s.seed * 50) > 0.988 ? 0.1 : 1;
      this.eSt.setXYZW(n, s.seed, v.open * blink, core, 0);
      const dx = b.x - s.x, dy = -(s.y - 2), d = Math.hypot(dx, dy) || 1; this.eLook.setXY(n, dx / d, dy / d * 0.8);
      sprites.add(SHAPE.glow, s.x, s.y, -0.4, 1.35, 1.2, 0, this.c, 0.2 + 0.3 * v.open + core * 0.14);
      n++;
      if (s.role === 'player') { this.px = s.x; this.py = s.y; }
    }
    for (const k of this.kinds) { k.m.count = k.n; k.m.instanceMatrix.needsUpdate = k.col.needsUpdate = k.st.needsUpdate = true; }
    this.body.count = this.eye.count = n;
    for (const a of [this.body.instanceMatrix, this.body.instanceColor, this.eye.instanceMatrix, this.eCol, this.eSt, this.eLook]) a.needsUpdate = true;
  }
}
export { GOLD, RED };
