import * as THREE from 'three';
import { GLASS, GOLD, PALE_GOLD } from './palettes.js';
import { SHAPE } from './sprites.js';
import { godArt, GOD_BOX } from './art.js';

const SIZE = 0.905; // world units per 100 art units
const VS = `
  attribute vec3 aCol; attribute vec4 aSt; varying vec2 vUv,vP; varying vec3 vCol; varying vec4 vSt; uniform float uTime;
  void main(){ vUv=uv; vCol=aCol; vSt=aSt; vec3 p=position; vP=p.xy;
    // the leather breathes: outer edges (wings, ears, tail feathers) flutter, more when awake
    float out_=smoothstep(.22,.9,abs(p.x)); float f=sin(uTime*(1.6+aSt.y*2.4)+aSt.x*43.+p.y*1.5);
    p.x*=1.-out_*(.035+.045*aSt.y)*(1.+f); p.y+=out_*f*(.012+.02*aSt.y);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.); }`;
// aSt: seed, awake 0..1, lamp strength, hit flash
const FS = `
  varying vec2 vUv,vP; varying vec3 vCol; varying vec4 vSt; uniform sampler2D tOpen,tShut; uniform float uTime,uAlarm; uniform vec3 uSky;
  void main(){ vec4 t=mix(texture2D(tShut,vUv),texture2D(tOpen,vUv),smoothstep(.35,.65,vSt.y)); if(t.a<.02) discard;
    float l=dot(t.rgb,vec3(.3,.55,.15)); float d=length(vP-vec2(0.,-.15));
    float lamp=.62+.75*exp(-d*d*2.2)*(1.+vSt.z);
    float m=l/(1.+l*.9); vec3 night=vCol*(m*1.5+.012)+uSky*m*m*.12;
    vec3 asleep=mix(t.rgb*.8,night,.78)*lamp*.72;
    vec3 awake=t.rgb*(.62+lamp*.2)+vec3(1.,.5,.1)*l*l*.10*vSt.z;
    vec3 col=mix(asleep,awake,vSt.y);
    col+=uSky*pow(max(0.,sin(vP.y*2.2+vP.x*1.5+uTime*.4+vSt.x*9.)),22.)*.12*l;
    col=mix(col,vec3(1.8,1.3,.9),vSt.w); col=mix(col,col*vec3(.85,.5,.52),uAlarm*(1.-vSt.y));
    gl_FragColor=vec4(col,t.a); }`;

export const artTexture = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

const CAP = 60;
export class FleetView {
  constructor() {
    this.group = new THREE.Group();
    this.u = { uTime: { value: 0 }, uAlarm: { value: 0 }, uSky: { value: new THREE.Color('#9fc4e8') } };
    const [x0, y0, x1, y1] = GOD_BOX.map(v => v / 100 * SIZE);
    this.kinds = GLASS.map((_, i) => {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, 10, 2);
      const col = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3), st = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
      g.setAttribute('aCol', col); g.setAttribute('aSt', st);
      const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS,
        uniforms: { ...this.u, tOpen: { value: artTexture(godArt(i, true).canvas) }, tShut: { value: artTexture(godArt(i, false).canvas) } } }), CAP);
      m.frustumCulled = false; m.renderOrder = 1; this.group.add(m); return { m, col, st, n: 0 };
    });
    this.vis = new Map(); this.tmp = new THREE.Object3D(); this.c = new THREE.Color(); this.c2 = new THREE.Color();
  }
  reset() { this.vis.clear(); }
  state(s) { let v = this.vis.get(s.id); if (!v) { v = { open: 0, bank: 0 }; this.vis.set(s.id, v); } return v; }

  draw(world, view, sprites, dt, time) {
    this.u.uTime.value = time; this.u.uAlarm.value = view.alarm;
    for (const k of this.kinds) k.n = 0;
    const o = this.tmp;
    for (const s of world.ships) {
      if (!s.alive) continue;
      const v = this.state(s), awake = s.role !== 'sleeper';
      v.open += ((awake && !(s.role === 'player' && view.eyeShut) ? 1 : 0) - v.open) * Math.min(1, dt * 3.2);
      v.bank += ((s.vx || 0) * 0.03 - v.bank) * Math.min(1, dt * 9);
      const hurt = s.invuln > 0 && s.hit && world.time - s.hit < 1.3 ? (Math.sin(time * 26) > 0 ? 0.55 : 0) : 0;
      const bob = awake ? 0 : Math.sin(time * 1.1 + s.seed * 20) * 0.03, rock = Math.sin(time * 0.9 + s.seed * 31) * 0.03;
      o.position.set(s.x, s.y + bob, 0); o.rotation.set(0, 0, -v.bank + rock); o.scale.setScalar(s.role === 'player' ? 1.05 : 1); o.updateMatrix();
      this.c.copy(GLASS[s.kind]).lerp(this.c2.copy(s.role === 'player' ? GOLD : PALE_GOLD), v.open);
      const core = s.role === 'player' ? world.power * 0.8 * v.open : 0.15 + 0.15 * Math.sin(time * 0.8 + s.seed * 40);
      const blink = awake && Math.sin(time * 0.9 + s.seed * 50) > 0.988 ? 0.2 : 1;
      const k = this.kinds[s.kind], i = k.n++;
      k.m.setMatrixAt(i, o.matrix); k.col.setXYZ(i, GLASS[s.kind].r, GLASS[s.kind].g, GLASS[s.kind].b); k.st.setXYZW(i, s.seed, v.open * blink, core, hurt);
      sprites.add(SHAPE.glow, s.x, s.y, -0.4, 1.35, 1.2, 0, this.c, 0.13 + 0.5 * v.open + core * 0.14);
      // the lamp under the keel
      const lamp = 0.5 + 0.2 * Math.sin(time * 7 + s.seed * 60); sprites.add(SHAPE.glow, s.x, s.y - 0.8, -0.3, 0.2, 0.24, 0, awake ? GOLD : this.c, lamp * (awake ? 1.3 : 0.7), 1.5);
    }
    for (const k of this.kinds) { k.m.count = k.n; k.m.instanceMatrix.needsUpdate = k.col.needsUpdate = k.st.needsUpdate = true; }
  }
}
