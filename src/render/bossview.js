import * as THREE from 'three';
import { DURGA, weaponArt } from './art.js';
import { artTexture } from './fleet.js';

const VS = `varying vec2 vUv; varying float vY; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `varying vec2 vUv; varying float vY; uniform sampler2D t; uniform float uPulse,uAlarm,uGain,uFade,uMirror; uniform vec3 uSky;
  void main(){ if(uMirror>.5 && vY>0.) discard; vec4 c=texture2D(t,vUv); if(c.a<.02) discard;
    vec3 col=c.rgb*mix(vec3(1.),uSky*1.5+.35,.22)*(.74+uGain*.55);
    float gold=max(0.,min(c.r,c.g*1.35)-c.b*1.6); col+=vec3(1.,.46,.1)*gold*gold*(.3+uGain*.5); col*=vec3(1.05,.93,.95); // gilding catches the lamp
    col+=vec3(1.,.55,.2)*uPulse*(.08+c.rgb*.45); col=mix(col,col*vec3(1.2,.72,.68),uAlarm*.6);
    gl_FragColor=vec4(col,c.a*uFade); }`;
const EYE_FS = `varying vec2 vUv; varying float vY; uniform float uOpen,uRage,uFlame,uFade,uMirror; uniform vec2 uLook;
  void main(){ if(uMirror>.5 && vY>0.) discard; vec2 q=(vUv-.5)*2.; q.y*=.8; float x=abs(q.x); float arc=max(0.,1.-x*x);
    float up=mix(-.22,.56,uOpen)*arc, lo=mix(-.22,-.36,uOpen)*arc; float w=.07+.05*(1.-uOpen);
    float lines=smoothstep(w*1.5,w*.6,abs(q.y-up))*1.+smoothstep(w,w*.4,abs(q.y-lo)); lines*=step(x,1.);
    float lash=0.; for(int i=-2;i<=2;i++){ float a=float(i)*.36; vec2 r=q-vec2(a,-.22*(1.-a*a)); vec2 d=normalize(vec2(a*.9,-1.)); float al=dot(r,d); lash+=smoothstep(.07,.02,abs(dot(r,vec2(-d.y,d.x))))*step(0.,al)*step(al,.26); }
    float in_=smoothstep(lo-.02,lo+.03,q.y)*smoothstep(up+.02,up-.03,q.y)*step(.06,uOpen)*step(x,1.);
    vec2 e=q-uLook*vec2(.4,.16); float r=length(e);
    vec3 iris=mix(vec3(.20,.06,.02),vec3(3.2,.32,.06),max(uRage,uFlame)); float f=.7+.3*sin(atan(e.y,e.x)*16.); iris*=mix(1.5,.7,smoothstep(.1,.42,r))*f;
    vec3 c=mix(mix(vec3(1.,.96,.88),vec3(1.,.55,.4),uRage*.6),iris,smoothstep(.45,.40,r)); c=mix(c,vec3(.005),smoothstep(.21,.16,r)); c+=vec3(1.4)*smoothstep(.1,.05,length(e-vec2(-.13,.13)));
    c=mix(c,vec3(4.,1.3,.25)*(1.2-r),uFlame*.45);
    float L=clamp(lines+lash*(1.-uOpen)*(1.-uFlame),0.,1.); float a=max(in_,L); if(a<.01) discard;
    gl_FragColor=vec4(mix(c,mix(vec3(.02,.002,.01),vec3(1.6,.35,.05),uFlame*uOpen),L),a*uFade); }`;

// Pairs of hands, in the order the gods arm her. Angles are from straight up, in degrees.
const PAIRS = [
  { a: 112, w: ['bow', 'arrow'] }, { a: 85, w: ['spear', 'spear'] }, { a: 61, w: ['vajra', 'conch'] },
  { a: 39, w: ['sword', 'trident'] }, { a: 17, w: ['chakra', 'mace'] },
];
const USES = { single: ['bow', 'arrow'], fan: ['bow', 'arrow'], spiral: ['bow', 'arrow', 'chakra'], twin: ['spear'], flak: ['vajra'], beam: ['trident'], seeker: ['chakra'] };

let shared = null;
function art() {
  if (shared) return shared; shared = {};
  for (const [k, f] of Object.entries(DURGA)) shared[k] = f();
  for (const k of ['bow', 'arrow', 'spear', 'vajra', 'conch', 'trident', 'sword', 'chakra', 'mace']) shared[k] = weaponArt(k);
  for (const p of Object.values(shared)) { p.tex = artTexture(p.canvas); const [x0, y0, x1, y1] = p.box; p.geo = new THREE.PlaneGeometry((x1 - x0) / 100, (y1 - y0) / 100); p.geo.translate((x0 + x1) / 200, -(y0 + y1) / 200, 0); }
  return shared;
}

export class BossView {
  constructor() {
    this.root = new THREE.Group(); this.pulse = 0; this.open = 0; this.sink = 0; this.rest = 0; this.look = new THREE.Vector2(); this.use = {};
    this.u = { uPulse: { value: 0 }, uAlarm: { value: 0 }, uFade: { value: 1 }, uMirror: { value: 0 }, uSky: { value: new THREE.Color('#fff') }, uRage: { value: 0 }, uLook: { value: this.look } };
  }
  part(name, order, parent) {
    const a = art()[name], mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { ...this.u, t: { value: a.tex }, uGain: { value: 0 } } });
    const m = new THREE.Mesh(a.geo, mat); m.renderOrder = order; m.userData.gain = mat.uniforms.uGain; parent.add(m); return m;
  }
  eye(x, y, w, parent, flame) {
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: EYE_FS, uniforms: { ...this.u, uOpen: { value: 0 }, uFlame: { value: flame ? 1 : 0 } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.8), mat); m.position.set(x, y, 0.02); m.renderOrder = 7.2; parent.add(m); return m;
  }

  build(level) {
    for (const c of [...this.root.children]) { this.root.remove(c); c.traverse(o => o.material?.dispose()); }
    this.level = level; this.sink = this.rest = this.open = 0; this.use = {};
    const S = this.form = new THREE.Group(); this.size = level === 5 ? 1.24 : 1.16; S.scale.setScalar(this.size); this.root.add(S);
    const lion = level >= 2, seat = lion ? 0.72 : 0.52; this.seat = seat;
    this.aura = this.part('aura', 3, S); this.aura.position.set(0, seat + 1.95, -0.6); this.auraSize = 0.62 + level * 0.075;
    this.aura2 = level === 5 ? this.part('aura', 2.9, S) : null; if (this.aura2) this.aura2.position.set(0, seat + 1.95, -0.8);
    this.torso = new THREE.Group(); this.torso.position.y = seat; S.add(this.torso);
    this.hair = this.part('hair', 3.5, this.torso); this.hair.position.set(0, 2.02, -0.25); 
    this.arms = [];
    PAIRS.slice(0, Math.min(5, level + 1)).forEach((pr, k) => [-1, 1].forEach((side, j) => {
      const g = new THREE.Group(); g.position.set(side * 0.36, 1.24 + k * 0.02, -0.2 + (4 - k) * 0.03); this.torso.add(g);
      const order = 4 + (4 - k) * 0.2, hand = new THREE.Group(); hand.position.y = 1.18; g.add(hand);
      const name = pr.w[j], w = this.part(name, order, hand), arm = this.part('arm', order + 0.1, g); arm.scale.x = side;
      if (name === 'chakra') w.position.y = 0.6; if (name === 'bow') w.scale.x = side;
      this.arms.push({ g, hand, w, name, side, base: pr.a * Math.PI / 180, k, fresh: k === level });
    }));
    this.part('body', 5.5, this.torso).position.z = 0.1;
    this.head = new THREE.Group(); this.head.position.set(0, 1.98, 0.3); this.torso.add(this.head); this.part('head', 7, this.head);
    this.eyes = [this.eye(-0.265, 0.03, 0.47, this.head), this.eye(0.265, 0.03, 0.47, this.head)];
    this.third = this.eye(0, 0.265, 0.25, this.head, true); this.third.rotation.z = Math.PI / 2;
    const lotus = this.part('lotus', 6, S); lotus.position.set(0, 0.36, 0.25); lotus.scale.setScalar(0.98); this.lotus = lotus;
    this.lion = lion ? this.part('lion', 6.5, S) : null; if (this.lion) { this.lion.position.set(0, 0.62, 0.5); this.lionSize = 0.86 + level * 0.03; }
    this.eyePos = { x: 0, y: (seat + 2.0) * this.size };
  }

  fired(kind) { for (const w of USES[kind] || []) this.use[w] = 1; }

  update(world, view, dt, time) {
    const b = world.boss, won = world.state === 'won', s = Math.sin;
    if (won) { this.rest = Math.min(1, this.rest + dt * 0.9); if (this.rest > 0.6) this.sink += dt * (0.12 + this.sink * 0.8); }
    this.root.position.set(b.x, s(time * 1.2) * 0.05 - this.sink * 1.7, 0); this.root.rotation.z = -b.vx * 0.012 + s(time * 0.9) * 0.012;
    this.pulse = Math.max(0, this.pulse - dt * 5);
    const rage = Math.max(view.alarm, (b.phase === 2 && !won ? 0.35 : 0)), calm = 1 - this.rest;
    this.u.uPulse.value = Math.min(1, this.pulse); this.u.uAlarm.value = view.alarm; this.u.uRage.value = Math.max(view.alarm, view.susp * 0.45) * calm;
    this.aura.rotation.z -= dt * (0.12 + rage * 0.9); const a = this.auraSize * (1 + rage * 0.16 + s(time * 3) * 0.012 + this.pulse * 0.03 + this.rest * 0.4); this.aura.scale.setScalar(a); this.aura.userData.gain.value = 0.1 + this.level * 0.05 + rage * 0.7 + this.rest;
    if (this.aura2) { this.aura2.rotation.z += dt * (0.2 + rage); this.aura2.scale.setScalar(a * 1.22); this.aura2.userData.gain.value = 0.2 + rage * 0.6; }
    this.torso.rotation.z = -b.vx * 0.012 + s(time * 1.1) * 0.012; this.torso.scale.y = 1 + s(time * 1.7) * 0.007; this.head.rotation.z = -b.vx * 0.022 + s(time * 0.8) * 0.02; this.hair.rotation.z = b.vx * 0.02 + s(time * 1.3) * 0.02;
    for (const n in this.use) this.use[n] = Math.max(0, this.use[n] - dt * 3);
    for (const m of this.arms) {
      const use = Math.max(this.use[m.name] || 0, m.name === 'trident' && b.beam ? 1 : 0), sway = s(time * (1 + rage * 1.6) + m.k * 1.1 + m.side) * (0.045 + rage * 0.07);
      const up = m.base * (1 - use * 0.16) * calm + (2.35 - m.k * 0.1) * this.rest, ang = -m.side * (up + sway);
      m.g.rotation.z = ang; let tilt = -m.side * (0.34 - m.k * 0.03 + sway * 1.5); if (m.name === 'chakra') tilt = -time * (2 + rage * 6); if (m.name === 'arrow') tilt = 0.12;
      m.hand.rotation.z = tilt - ang; if (m.name === 'chakra') { m.hand.rotation.z = -ang; m.w.rotation.z = tilt; }
      const z = (m.fresh ? 1.0 : 0.82) * (1 + use * 0.22) * Math.max(0.001, 1 - this.rest * 1.4); m.w.scale.set(m.name === 'bow' ? z * m.side : z, z, 1);
      m.w.userData.gain.value = (m.fresh ? 0.25 + 0.15 * s(time * 3) : 0) + use * 1.3;
    }
    if (this.lion) { const r = 1 + s(time * 1.7 + 1) * 0.012 + b.recoil * 0.05; this.lion.scale.set(this.lionSize * r, this.lionSize * r, 1); this.lion.rotation.z = s(time * 1.2) * 0.02; }
    // Her lids: resting opening for the level, wider with suspicion, wide once she knows. The third eye is the alarm.
    let want = Math.min(1, world.cfg.eye * 0.72 + view.susp * 0.4); if (view.alarm > 0.3) want = 1; if (won) want = 0;
    if (want > 0.05 && s(time * 0.7) > 0.993) want = 0;
    this.open += (want - this.open) * Math.min(1, dt * 7); for (const e of this.eyes) e.material.uniforms.uOpen.value = this.open;
    this.third.material.uniforms.uOpen.value = Math.max(view.alarm, this.level === 5 ? 0.6 + view.susp * 0.4 : Math.max(0, view.susp - 0.5) * 1.2) * calm;
    const p = world.player; let tx = s(time * 0.45) * 0.5, ty = 0.4; if (b.aim) { tx = (b.aim.x - b.x) / 9; ty = 0.6; } if (view.alarm > 0.2 || view.susp > 0.45) { tx = (p.x - b.x) / 8; ty = (p.y - 3) / 14; }
    const f = Math.min(1, dt * 6); this.look.x += (Math.max(-0.8, Math.min(0.8, tx)) - this.look.x) * f; this.look.y += (Math.min(0.8, ty) - this.look.y) * f;
  }
}

// What she throws, drawn as itself. A small pool of flat meshes.
export class Missiles {
  constructor(cap = 70) {
    this.group = new THREE.Group(); this.pool = [];
    for (let i = 0; i < cap; i++) { const m = new THREE.Mesh(art().arrow.geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS, uniforms: { t: { value: null }, uPulse: { value: 0 }, uAlarm: { value: 0 }, uGain: { value: 1.1 }, uFade: { value: 1 }, uMirror: { value: 0 }, uSky: { value: new THREE.Color('#fff') } } })); m.renderOrder = 11; m.visible = false; this.group.add(m); this.pool.push(m); }
    this.n = 0;
  }
  begin() { this.n = 0; }
  add(name, x, y, rot, size, gain = 1.1) { const m = this.pool[this.n]; if (!m) return; this.n++; const a = art()[name]; m.visible = true; m.geometry = a.geo; m.material.uniforms.t.value = a.tex; m.material.uniforms.uGain.value = gain; m.position.set(x, y, 0.16); m.rotation.z = rot; m.scale.setScalar(size); }
  end() { for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false; }
}
