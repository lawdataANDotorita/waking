import * as THREE from 'three';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// The Warden: one creature in six bodies. Bronze ironwork, red glass and the same eye throughout.
export class BossView {
  constructor() {
    this.root = new THREE.Group();
    this.iron = new THREE.MeshStandardMaterial({ color: '#6a5a4c', metalness: 1, roughness: 0.34, envMapIntensity: 2.1 });
    this.brass = new THREE.MeshStandardMaterial({ color: '#b98a4e', metalness: 1, roughness: 0.22, envMapIntensity: 2.1 });
    this.glass = new THREE.MeshStandardMaterial({ color: '#3a0705', metalness: 0.2, roughness: 0.15, emissive: '#ff2a12', emissiveIntensity: 0.8 });
    this.lens = new THREE.MeshStandardMaterial({ color: '#401008', metalness: 0.1, roughness: 0.1, emissive: '#ff6a3a', emissiveIntensity: 1.2 });
    this.eyeU = { uLook: { value: new THREE.Vector2() }, uTime: { value: 0 }, uRage: { value: 0 }, uLit: { value: 0 } };
    this.eyeMat = new THREE.ShaderMaterial({
      uniforms: this.eyeU,
      vertexShader: `varying vec3 n; void main(){ n=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 n; uniform vec2 uLook; uniform float uTime,uRage,uLit;
        void main(){ vec3 d=normalize(vec3(uLook*.62,1.)); float a=acos(clamp(dot(n,d),-1.,1.)); vec3 r=normalize(cross(vec3(0.,1.,0.),d)), u=cross(d,r); float th=atan(dot(n,u),dot(n,r));
          vec3 white=mix(vec3(.62,.58,.5),vec3(.9,.28,.16),uRage*.6)*(.32+.5*uLit); 
          float vein=pow(abs(sin(th*7.+sin(a*9.+th*3.)*1.4)),18.)*smoothstep(.55,1.2,a); white=mix(white,vec3(.8,.08,.04)*(.3+uLit*.5),vein*(.35+.5*uRage));
          float f=.5+.5*sin(th*34.+sin(th*9.)*2.); vec3 ir=mix(vec3(1.7,.62,.14),vec3(2.4,.14,.05),uRage); ir*=mix(1.15,.35,smoothstep(.24,.62,a))*(.7+.5*f);
          float pupil=mix(.25,.13,uRage)+.012*sin(uTime*3.); vec3 c=mix(white,ir*(.45+.8*uLit),smoothstep(.66,.62,a)); c*=1.-.8*smoothstep(.04,.0,abs(a-.645)); c=mix(c,vec3(.004),smoothstep(pupil+.03,pupil,a));
          c+=vec3(1.6,1.5,1.3)*smoothstep(.13,.07,distance(n,normalize(vec3(-.32,.42,.85))))*(.3+uLit*.7);
          c*=.45+.55*max(0.,n.z); gl_FragColor=vec4(c,1.); }`,
    });
    this.spin = []; this.pulse = 0; this.open = 0; this.look = new THREE.Vector2(); this.sink = 0;
  }

  mesh(g, m, x = 0, y = 0, z = 0, parent = this.form) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; }
  lathe(pts, m, x = 0, y = 0, z = 0, seg = 40, parent) { return this.mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m, x, y, z, parent); }
  ring(r, t, m, y, x = 0, z = 0, flat = true, parent) { const g = new THREE.TorusGeometry(r, t, 10, 56); if (flat) g.rotateX(Math.PI / 2); return this.mesh(g, m, x, y, z, parent); }
  // Whiplash curve: a tapering tube through points, mirrored left and right if asked.
  vine(pts, r, m, mirror = true, parent) {
    const make = s => {
      const curve = new THREE.CatmullRomCurve3(pts.map(p => V(p[0] * s, p[1], p[2] || 0))), g = new THREE.TubeGeometry(curve, 44, r, 7), pos = g.attributes.position;
      for (let i = 0; i <= 44; i++) { const c = curve.getPointAt(i / 44), k = 1 - 0.78 * (i / 44) ** 1.4; for (let j = 0; j <= 7; j++) { const q = i * 8 + j; pos.setXYZ(q, c.x + (pos.getX(q) - c.x) * k, c.y + (pos.getY(q) - c.y) * k, c.z + (pos.getZ(q) - c.z) * k); } }
      g.computeVertexNormals(); this.mesh(g, m, 0, 0, 0, parent);
      const e = pts.at(-1); this.mesh(new THREE.SphereGeometry(r * 0.75, 10, 8), m === this.iron ? this.brass : m, e[0] * s, e[1], e[2] || 0, parent);
    };
    make(1); if (mirror) make(-1);
  }
  barrel(x, y, len, r, rot = 0) {
    const g = new THREE.Group(); g.position.set(x, y, 0); g.rotation.z = rot; this.form.add(g); g.userData.y = y; this.barrels.push(g);
    this.lathe([[r * 1.25, 0], [r * 1.3, len * 0.12], [r * 0.85, len * 0.2], [r * 0.72, len * 0.7], [r * 1.0, len * 0.84], [r * 1.15, len], [r * 0.6, len], [r * 0.6, len * 0.8]], this.iron, 0, 0, 0, 24, g);
    this.ring(r * 0.92, r * 0.16, this.brass, len * 0.24, 0, 0, true, g); this.ring(r * 1.1, r * 0.13, this.brass, len * 0.97, 0, 0, true, g);
    this.mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.06, 18), this.lens, 0, len * 0.93, 0, g);
  }
  // Glass panes set round a drum.
  panes(r, y, h, n, w = 0.5, parent, z = 0, x = 0) {
    for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; const g = new THREE.SphereGeometry(1, 12, 10); g.scale(Math.PI * r / n * w, h / 2, 0.05); const o = this.mesh(g, this.glass, x + Math.sin(a) * r, y, z + Math.cos(a) * r, parent); o.rotation.y = a; }
  }
  eyeball(r, x, y, z, lids = true) {
    const g = new THREE.Group(); g.position.set(x, y, z); this.form.add(g);
    this.mesh(new THREE.SphereGeometry(r, 48, 32), this.eyeMat, 0, 0, 0, g);
    this.eyeR = r; this.eyePos = V(x, y, z); this.lids = null;
    if (lids) {
      const up = new THREE.SphereGeometry(r * 1.07, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), U = new THREE.Group(), L = new THREE.Group(); g.add(U, L);
      const lidMat = this.iron.clone(); lidMat.side = THREE.DoubleSide; lidMat.color.set('#a07c52'); lidMat.roughness = 0.42; this.lidMat = lidMat;
      this.mesh(up, lidMat, 0, 0, 0, U); this.ring(r * 1.08, r * 0.045, this.brass, 0, 0, 0, true, U);
      const lo = this.mesh(up, lidMat, 0, 0, 0, L); lo.rotation.x = Math.PI; this.ring(r * 1.08, r * 0.045, this.brass, 0, 0, 0, true, L);
      this.lids = [U, L];
    }
    return g;
  }

  build(level) {
    if (this.form) { this.root.remove(this.form); this.form.traverse(o => o.geometry && o.geometry.dispose()); }
    this.form = new THREE.Group(); this.root.add(this.form);
    this.barrels = []; this.spin = []; this.level = level; this.sink = 0; this.open = 0; this.lids = null;
    [this.f1, this.f2, this.f3, this.f4, this.f5, this.f6][level].call(this);
  }

  base(r, h = 0.5) {
    this.lathe([[0.01, -1.3], [r * 0.7, -1.1], [r, -0.35], [r * 1.05, 0], [r * 0.98, h * 0.55], [r * 0.8, h], [r * 0.6, h * 1.1]], this.iron);
    this.ring(r * 1.05, 0.07, this.brass, 0.06); this.ring(r * 0.86, 0.045, this.brass, h * 0.92);
    this.panes(r * 0.99, h * 0.48, h * 0.42, 18, 0.62);
  }
  f1() { // Bell buoy, eye shut
    this.base(1.6, 0.42);
    this.lathe([[1.36, 0.4], [1.42, 0.7], [1.36, 1.15], [1.08, 1.62], [0.62, 1.92], [0.34, 2.0]], this.iron);
    this.ring(1.41, 0.05, this.brass, 0.72); this.ring(0.6, 0.05, this.brass, 1.93);
    this.eyeball(0.86, 0, 1.08, 0.74);
    this.barrel(0, 1.92, 0.95, 0.27);
    for (const x of [0.5, 0.95]) this.vine([[x, 1.75 - x * 0.2, 0.55], [x + 0.3, 2.15, 0.4], [x + 0.62, 2.3 - x * 0.4, 0.2], [x + 0.55, 1.95 - x * 0.4, 0.3], [x + 0.36, 2.02 - x * 0.4, 0.35]], 0.055, this.brass);
    this.panes(1.38, 0.92, 0.34, 18, 0.5, undefined, -0.12);
  }
  f2() { // Horned: two barrels swept up like horns
    this.base(1.7, 0.55);
    this.lathe([[1.3, 0.5], [1.35, 1.0], [1.12, 1.55], [0.7, 1.95], [0.2, 2.12], [0.01, 2.3]], this.iron);
    this.panes(1.28, 1.62, 0.42, 14, 0.5, undefined, -0.15);
    this.eyeball(0.74, 0, 1.2, 0.82);
    this.barrel(-1.18, 1.55, 1.35, 0.23, 0.1); this.barrel(1.18, 1.55, 1.35, 0.23, -0.1);
    this.vine([[0.95, 0.6, 0.6], [1.6, 0.75, 0.6], [2.05, 1.3, 0.3], [1.85, 1.95, 0.2], [1.5, 1.8, 0.35], [1.62, 1.5, 0.4]], 0.09, this.iron);
    this.vine([[0.25, 2.0, 0.2], [0.35, 2.5, 0.1], [0.1, 2.85, 0], [-0.12, 2.65, 0]], 0.05, this.brass, false);
  }
  f3() { // Storm crown: five prongs round a mortar
    this.base(1.9, 0.6);
    this.lathe([[1.5, 0.55], [1.6, 1.05], [1.4, 1.6], [1.15, 1.9], [1.3, 2.05], [1.05, 2.1], [0.85, 1.95]], this.iron);
    this.ring(1.3, 0.08, this.brass, 2.05); this.panes(1.55, 1.22, 0.55, 16, 0.55, undefined, -0.1);
    this.eyeball(0.82, 0, 1.22, 1.0);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.2, x = Math.sin(a), z = Math.cos(a);
      this.vine([[x * 1.25, 2.0, z * 1.25], [x * 1.65, 2.4, z * 1.5], [x * 1.5, 2.95, z * 1.3], [x * 1.05, 3.35, z * 0.9]], 0.1, this.iron, false);
      this.mesh(new THREE.OctahedronGeometry(0.13), this.lens, x * 1.02, 3.42, z * 0.88); }
    this.barrel(0, 1.95, 1.2, 0.42);
    this.vine([[1.4, 0.6, 0.7], [2.1, 0.8, 0.7], [2.45, 1.5, 0.3], [2.1, 2.0, 0.3], [1.85, 1.65, 0.4]], 0.1, this.iron);
  }
  f4() { // Lighthouse: the eye sits in the lamp room
    this.base(1.7, 0.6);
    this.lathe([[1.3, 0.5], [1.0, 1.0], [0.8, 1.7], [0.74, 2.2], [1.1, 2.42], [1.15, 2.55], [0.7, 2.6]], this.iron);
    this.ring(1.13, 0.06, this.brass, 2.5); this.ring(0.86, 0.05, this.brass, 1.5); this.panes(0.9, 1.25, 0.34, 10, 0.5); this.panes(0.78, 1.95, 0.34, 9, 0.5);
    this.eyeball(0.72, 0, 3.2, 0.25);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8, x = Math.sin(a), z = Math.cos(a); this.vine([[x * 1.02, 2.5, z * 1.02], [x * 1.12, 3.1, z * 1.12], [x * 0.9, 3.8, z * 0.9], [x * 0.35, 4.1, z * 0.35]], 0.05, this.brass, false); }
    this.lathe([[0.62, 3.98], [0.5, 4.15], [0.25, 4.25], [0.2, 4.3]], this.iron);
    this.barrel(0, 4.12, 0.55, 0.26);
    this.barrel(-1.3, 1.0, 1.25, 0.2, 0.12); this.barrel(1.3, 1.0, 1.25, 0.2, -0.12);
    this.vine([[0.8, 0.7, 0.6], [1.6, 0.6, 0.7], [2.1, 1.1, 0.5], [1.9, 1.7, 0.4], [1.62, 1.45, 0.5]], 0.09, this.iron);
  }
  f5() { // Three heads on one hull
    this.base(2.2, 0.6);
    this.lathe([[1.5, 0.55], [1.55, 1.2], [1.3, 1.9], [0.95, 2.35], [0.6, 2.5]], this.iron); this.panes(1.5, 1.85, 0.5, 16, 0.5, undefined, -0.25);
    this.eyeball(0.95, 0, 1.45, 0.85); this.barrel(0, 2.42, 1.1, 0.3); this.ring(0.7, 0.06, this.brass, 2.45);
    for (const s of [-1, 1]) {
      this.vine([[s * 1.1, 0.8, 0.2], [s * 1.7, 0.7, 0.3], [s * 2.05, 1.1, 0.2], [s * 1.95, 1.7, 0.1]], 0.3, this.iron, false);
      this.lathe([[0.1, 1.45], [0.42, 1.6], [0.52, 1.95], [0.4, 2.3], [0.2, 2.42]], this.iron, s * 1.95); this.ring(0.5, 0.045, this.brass, 1.95, s * 1.95);
      this.mesh(new THREE.SphereGeometry(0.26, 20, 16), this.lens, s * 1.95, 1.98, 0.36); this.barrel(s * 1.95, 2.35, 0.85, 0.19, -s * 0.08);
      this.vine([[s * 2.3, 1.7, 0.1], [s * 2.8, 2.0, 0], [s * 2.75, 2.65, 0], [s * 2.4, 2.6, 0]], 0.07, this.brass, false);
    }
    this.vine([[1.1, 2.0, 0.2], [1.25, 2.7, 0.1], [0.85, 3.2, 0], [0.6, 2.95, 0.1]], 0.08, this.iron);
  }
  f6() { // The Lidless: nothing left but the eye and its rings
    const g = this.eyeball(1.35, 0, 2.55, 0, false);
    this.lathe([[0.01, 0.15], [0.12, 0.35], [0.5, 0.8], [1.0, 1.2], [1.3, 1.75], [1.18, 1.72], [0.6, 1.3]], this.iron); this.ring(1.3, 0.06, this.brass, 1.75);
    for (let i = 0; i < 3; i++) {
      const r = 1.72 + i * 0.27, G = new THREE.Group(); g.add(G);
      this.ring(r, 0.075 - i * 0.012, i === 1 ? this.brass : this.iron, 0, 0, 0, false, G);
      const n = 8 + i * 4; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; const o = this.mesh(i === 1 ? new THREE.OctahedronGeometry(0.1) : new THREE.ConeGeometry(0.07, 0.3, 6), i === 1 ? this.lens : this.brass, Math.cos(a) * r, Math.sin(a) * r, 0, G); o.rotation.z = a - Math.PI / 2; }
      G.rotation.set(0.35 + i * 0.5, 0.2 - i * 0.55, 0); this.spin.push([G, 0.35 - i * 0.31, i]);
    }
    for (let i = 0; i < 9; i++) { const a = (i / 9 - 0.5) * 2.5, x = Math.sin(a), y = Math.cos(a); this.vine([[x * 1.25, 2.55 + y * 1.25, -0.3], [x * 1.7 + 0.1, 2.55 + y * 1.75, -0.35], [x * 2.2, 2.55 + y * 2.05, -0.3]], 0.085, this.iron, false); }
    this.vine([[0.5, 0.9, 0.2], [1.3, 0.5, 0.2], [1.9, 0.9, 0.1], [1.7, 1.45, 0.1], [1.4, 1.2, 0.2]], 0.1, this.iron);
  }

  update(world, view, dt, time) {
    const b = world.boss, hover = this.level === 5 ? 0.12 + Math.sin(time * 1.3) * 0.1 : Math.sin(time * 1.2) * 0.05;
    if (world.state === 'won') this.sink += dt * (0.25 + this.sink * 0.9);
    this.root.position.set(b.x, hover - this.sink * 1.6, 0);
    this.root.rotation.set(0, b.vx * 0.045, -b.vx * 0.018 + Math.sin(time * 0.9) * 0.015 + (this.sink ? this.sink * 0.22 : 0));
    this.pulse = Math.max(0, this.pulse - dt * 5);
    const enraged = b.phase === 2 ? 0.7 + 0.5 * Math.sin(time * 5) : 0, dying = world.state === 'won' ? Math.max(0, 1 - this.sink) : 1;
    this.glass.emissiveIntensity = (0.55 + view.susp * 0.8 + view.alarm * 1.3 + enraged + this.pulse * 3) * dying;
    this.lens.emissiveIntensity = (0.7 + b.recoil * 2.6 + view.alarm + this.pulse * 2) * dying;
    this.iron.emissive.setRGB(this.pulse * 0.35, this.pulse * 0.12, this.pulse * 0.05); this.brass.emissive.copy(this.iron.emissive);
    for (const g of this.barrels) g.position.y = g.userData.y - b.recoil * 0.16;
    for (const [g, s, i] of this.spin) { g.rotation.z += dt * s * (1 + view.alarm * 1.8); g.rotation.x = 0.35 + i * 0.5 + Math.sin(time * 0.5 + i) * 0.25; }
    // Lids: resting opening for the level, wider with suspicion, wide open once it knows.
    let want = world.cfg.eye * 0.62 + view.susp * 0.45; if (view.alarm > 0.3) want = 1.12; if (world.state === 'won') want = 0;
    if (want > 0.05 && Math.sin(time * 0.7) > 0.993) want = 0;
    this.open += (want - this.open) * Math.min(1, dt * 7);
    if (this.lids) { this.lids[0].rotation.x = -this.open * 0.95 + 0.04; this.lids[1].rotation.x = this.open * 0.62 + 0.0; }
    const e = this.eyePos, p = world.player; let tx = Math.sin(time * 0.45) * 0.55, ty = 0.55;
    if (b.aim) { tx = (b.aim.x - b.x) / 9; ty = 0.7; }
    if (view.alarm > 0.2 || view.susp > 0.45) { tx = (p.x - b.x) / 9; ty = (p.y - e.y) / 14; }
    this.look.x += (Math.max(-0.8, Math.min(0.8, tx)) - this.look.x) * Math.min(1, dt * 6); this.look.y += (Math.min(0.8, ty) - this.look.y) * Math.min(1, dt * 6);
    this.eyeU.uLook.value.copy(this.look); this.eyeU.uTime.value = time; this.eyeU.uRage.value = Math.max(view.alarm, view.susp * 0.6); this.eyeU.uLit.value = Math.min(1, 0.45 + this.open * 0.5) * dying;
  }
}
