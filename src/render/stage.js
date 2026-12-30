import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { bakeNoise } from './noise.js';
import { PALETTES, GLASS, GOLD, PALE_GOLD, RED } from './palettes.js';
import { Sky } from './sky.js';
import { Water, LIGHTS } from './water.js';
import { Sprites, Particles, SHAPE } from './sprites.js';
import { FleetView } from './fleet.js';
import { BossView, Missiles } from './bossview.js';

const EYE_Y = 3.1, DIST = 24, NEAR = 1, FAR = 900;
const ALERT = new THREE.Color('#ffd0a0');
const MARIGOLD = new THREE.Color('#ff8a12'), ROSE = new THREE.Color('#ff3a6a');
const HOT = new THREE.Color('#ff4a2a'), WHITE = new THREE.Color('#fff4e0'), EMBER = new THREE.Color('#ff7a30'), SPRAY = new THREE.Color('#a8c8e8');
const rnd = (a, b) => a + Math.random() * (b - a);

export class Stage {
  constructor(canvas, { reduced = false } = {}) {
    this.reduced = reduced;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.autoClear = true; r.info.autoReset = false;
    this.scene = new THREE.Scene(); this.root = new THREE.Group(); this.scene.add(this.root);
    this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = true;
    const maps = bakeNoise();
    this.sky = new Sky(maps.noise); this.water = new Water(maps.normal);
    this.back = new Sprites(300); this.front = new Sprites(4200); this.particles = new Particles(); this.fleet = new FleetView(); this.boss = new BossView(); this.missiles = new Missiles();
    this.back.mesh.renderOrder = 0; this.front.mesh.renderOrder = 10; this.water.mesh.renderOrder = -50;
    this.towers = this.makeTowers();
    this.root.add(this.towers, this.back.mesh, this.fleet.group, this.boss.root, this.front.mesh, this.missiles.group);
    this.scene.add(this.sky.mesh, this.water.mesh);

    this.reflRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
    this.water.u.tRefl.value = this.reflRT.texture;
    this.clip = [new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)];
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.62, 0.55, 0.72); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAlarm: { value: 0 }, uPulse: { value: 0 }, uAb: { value: 0 }, uFade: { value: 0 }, uFlash: { value: 0 }, uAsp: { value: 1 }, uWave: { value: new THREE.Vector4(0, 0, 9, 0) }, uSleep: { value: 0 } },
      vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `varying vec2 v; uniform sampler2D tDiffuse; uniform float uTime,uAlarm,uPulse,uAb,uFade,uFlash,uAsp,uSleep; uniform vec4 uWave;
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){ vec2 p=v-.5; vec2 uv=v;
          vec2 w=(v-uWave.xy)*vec2(uAsp,1.); float l=length(w), k=uWave.z; float s=exp(-pow((l-k)*16.,2.))*uWave.w; uv-=w/(l+.001)*s*.035;
          float ab=(uAb+.0004+uAlarm*.0008)*(.4+dot(p,p)*3.)+s*.004; vec2 d=p*ab*4.;
          vec3 c=vec3(texture2D(tDiffuse,uv+d).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-d).b);
          vec2 e=p*vec2(1.05,1.); float vig=smoothstep(.95,.25,length(e)); c*=mix(.42,1.,vig);
          c+=vec3(.55,.02,.0)*(1.-vig)*uAlarm*(.35+.65*uPulse);
          c=aces(c*1.08); c+=uFlash*vec3(1.,.92,.8);
          // a waking eyelid at the start of a level
          float lid=uSleep; float open=(1.-lid)*1.25; float curve=open*(1.-pow(abs(p.x)*1.25,2.)); float shut=smoothstep(curve-.10,curve+.03,abs(p.y)*1.7); c*=1.-shut*smoothstep(0.,.06,lid);
          c=pow(max(c,0.),vec3(1./2.2)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5); c+=(g-.5)*.022;
          gl_FragColor=vec4(c*(1.-uFade),1.); }`,
    });
    this.composer.addPass(this.grade);

    this.boltCol = new THREE.Color(); this.view = { alarm: 0, susp: 0, eyeShut: false };
    this.shake = 0; this.flash = 0; this.wave = 9; this.waveK = 0; this.ab = 0; this.time = 0; this.sleep = 0; this.nextBolt = 3;
    this.focus = { x: 0, y: 0, k: 0 }; this.scale = 1; this.slow = []; this.bolts = [];
    this.field = { W: 28, H: 17 }; this.camX = 0; this.rect = [0, 0, 1, 1];
    this.setPalette(0, true); this.boss.build(0);
  }

  makeTowers() {
    // Temples along the far bank.
    const g = new THREE.Group(); this.towerMat = new THREE.ShaderMaterial({
      uniforms: { uFog: { value: new THREE.Color() }, uDark: { value: new THREE.Color() }, uAlarm: { value: 0 } },
      vertexShader: `varying float d; varying float h; varying vec3 n; void main(){ vec4 w=modelMatrix*vec4(position,1.); d=-w.z; h=abs(w.y); n=normalMatrix*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying float d; varying float h; varying vec3 n; uniform vec3 uFog,uDark; uniform float uAlarm; void main(){ float f=clamp(.35+d*.0024+.35*exp(-h*.09),0.,.92); vec3 c=mix(uDark,uFog,f*.85)+uFog*.25*pow(clamp(1.-abs(normalize(n).z),0.,1.),3.); float l=dot(c,vec3(.4)); c=mix(c,vec3(.8,.05,.035)*l,uAlarm*.93); gl_FragColor=vec4(c,1.); }`,
    });
    const lathe = (pts, x, z, s) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(Math.max(0.02, p[0]), p[1])), 18), this.towerMat); m.position.set(x, 0, z); m.scale.set(s, s, s); m.rotation.z = ((x * 13.7) % 1) * 0.07; g.add(m); };
    const crown = (r, y) => [[r * .7, y], [r * 1.25, y + r * .25], [r * 1.25, y + r * .6], [r * .7, y + r * .85], [r * .3, y + r], [r * .55, y + r * 1.5], [r * .3, y + r * 1.9], [.05, y + r * 2.6], [0, y + r * 3.4]];
    const curve = (r, h, n) => Array.from({ length: n * 2 }, (_, i) => { const t = (i >> 1) / n, k = r * Math.sqrt(Math.max(0, 1 - t ** 2.1)) * .95 + r * .12; return [k * (i % 2 ? .93 : 1.04), h * (t + (i % 2 ? .6 / n : 0))]; });
    // shikhara, stepped gopuram, small shrine
    const A = [[2.9, -2], [2.9, .8], [2.5, 1], ...curve(2.3, 11, 11).map(([r, y]) => [r, y + 1]), ...crown(.85, 11.6)];
    const B = [[3.4, -2], [3.4, 2], ...Array.from({ length: 12 }, (_, i) => [3 - (i >> 1) * .36 + (i % 2 ? 0 : .22), 2 + (i >> 1) * 1.25 + (i % 2 ? 1 : 0)]), ...crown(.7, 9.4)];
    const C = [[1.7, -2], [1.7, 2.4], [2.1, 2.5], [2.1, 2.9], ...curve(1.6, 5, 7).map(([r, y]) => [r, y + 2.9]), ...crown(.55, 7.7)];
    for (const [t, x, z, s] of [[A, -62, -130, 2.1], [C, -47, -118, 1.5], [B, -92, -170, 2.1], [A, 74, -150, 1.8], [B, 52, -120, 1.35], [C, 63, -128, 2.1], [C, 104, -190, 2.8], [A, 128, -230, 3], [A, -150, -250, 3.4], [B, -28, -270, 2.0], [C, 22, -300, 2.6], [B, 160, -260, 3], [C, -112, -210, 3.2]]) lathe(t, x, z, s);
    return g;
  }

  setPalette(i, now = false) {
    this.palette = PALETTES[i];
    if (now) { this.sky.blend(this.palette, 1); this.water.blend(this.palette, 1); }
    this.boss.u.uSky.value.copy(this.palette.horizon).lerp(WHITE, .55);
  }
  startLevel(world) { this.setPalette(world.run.level); this.boss.build(world.run.level); this.fleet.reset(); this.view.alarm = 0; this.view.susp = 0; this.field = { W: world.W, H: world.H }; this.slow.length = 0; }

  // Fits the field into any screen, keeping spare room as sky and sea.
  resize(w, h, pixelRatio, touch) {
    this.size = [w, h]; this.touch = touch; this.pr = Math.min(pixelRatio, Math.sqrt(3.4e6 / (w * h))) * this.scale;
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.pr); this.composer.setSize(w, h);
    const f = 0.5 * this.pr; this.reflRT.setSize(Math.max(2, w * f | 0), Math.max(2, h * f | 0));
    this.water.u.uRes.value.set(Math.floor(w * this.pr), Math.floor(h * this.pr)); this.grade.uniforms.uAsp.value = w / h;
  }
  fitRect() {
    const { W, H } = this.field, a = this.size[0] / this.size[1], tall = a < 0.85;
    const below = this.touch && tall ? 4.6 : 2.4;
    let w = W + 0.8, h = H + below + (tall ? 1.9 : 0.75);
    if (w / h < a) w = h * a; else h = w / a;
    const x0 = -w / 2, y0 = -below - Math.max(0, h - (H + below + 0.2)) * 0.35;
    let r = [x0, y0, x0 + w, y0 + h];
    const f = this.focus;
    if (f.k > 0.001) { const z = 1 - 0.8 * f.k, cx = f.x, cy = f.y, W2 = w * z / 2, H2 = h * z / 2, m = (p, q) => p + (q - p) * f.k; r = [m(r[0], cx - W2), m(r[1], cy - H2), m(r[2], cx + W2), m(r[3], cy + H2)]; }
    return r;
  }
  toScreen(x, y) { const r = this.rect; return [(x - r[0]) / (r[2] - r[0]) * this.size[0], (1 - (y - r[1]) / (r[3] - r[1])) * this.size[1]]; }

  // ---- reactions to sim events ----
  onEvent(e, world) {
    const P = this.particles;
    switch (e.type) {
      case 'fire': {
        const c = e.from === 'fleet' ? SPRAY : GOLD, n = e.from === 'player' ? 3 + (e.power * 7 | 0) : 2;
        P.burst(n, () => ({ x: e.x + rnd(-.08, .08), y: e.y - .6, vx: rnd(-1.4, 1.4), vy: rnd(-4, -1), life: rnd(.15, .35), size: rnd(.05, .12), col: c, drag: 3 }));
        if (e.power > 0.9) P.spawn({ shape: SHAPE.ring, x: e.x, y: e.y - .65, vx: 0, vy: 0, size: .18, grow: 3, life: .28, col: GOLD, a: .8 });
        break; }
      case 'bossHit': {
        const strong = e.from === 'player' ? .4 + e.power : e.from === 'ally' ? .7 : .2; this.boss.pulse = Math.min(1.2, this.boss.pulse + strong * .8);
        P.burst(5 + strong * 14 | 0, () => ({ x: e.x, y: e.y, vx: rnd(-5, 5) * (.5 + strong), vy: rnd(1, 7) * (.5 + strong * .6), g: 9, life: rnd(.25, .8), size: rnd(.04, .1), col: Math.random() < .5 ? GOLD : EMBER, gain: 1.8, z: rnd(.6, 1.2), splash: true }));
        P.spawn({ shape: SHAPE.flare, x: e.x, y: e.y, z: 1.2, vx: 0, vy: 0, size: .5 + strong * .9, life: .16, col: e.from === 'fleet' ? SPRAY : GOLD, gain: 1.4 });
        if (e.power > .8) this.kick(.12); break; }
      case 'splash': this.water.ripple(e.x, .5); P.burst(5, () => ({ x: e.x, y: .1, vx: rnd(-.8, .8), vy: rnd(1.5, 4), g: 9, life: .7, size: rnd(.03, .07), col: SPRAY, a: .7 })); break;
      case 'shipDown': this.shatter(e, e.role === 'sleeper' ? GLASS[e.kind] : e.role === 'ally' ? PALE_GOLD : GOLD, e.role === 'player' ? 2.4 : e.role === 'ally' ? 1.4 : 1); this.kick(e.role === 'player' ? 1 : .16); if (e.role === 'player') this.shock(e.x, e.y, 1.4); break;
      case 'playerHit': this.kick(.7); this.ab = .004; this.shock(e.x, e.y, .7); P.burst(26, () => ({ shape: SHAPE.shard, x: e.x, y: e.y, vx: rnd(-6, 6), vy: rnd(-4, 7), g: 7, life: rnd(.4, 1), size: rnd(.05, .13), spin: rnd(-9, 9), col: GOLD, gain: 1.6, splash: true })); break;
      case 'allyHit': P.burst(14, () => ({ shape: SHAPE.shard, x: e.x, y: e.y, vx: rnd(-5, 5), vy: rnd(-3, 5), g: 7, life: rnd(.4, .8), size: rnd(.05, .1), spin: rnd(-9, 9), col: PALE_GOLD })); break;
      case 'wake': this.shock(e.x, e.y, .6); P.spawn({ shape: SHAPE.ring, x: e.x, y: e.y, vx: 0, vy: 0, size: .4, grow: 5, life: .9, col: GOLD, gain: 1.4 });
        P.burst(34, i => ({ x: e.x, y: e.y, vx: Math.cos(i) * rnd(1, 4), vy: Math.sin(i) * rnd(1, 4), drag: 2.4, life: rnd(.5, 1.4), size: rnd(.05, .13), col: GOLD, gain: 1.5 })); break;
      case 'bossFire': this.boss.fired(e.kind); P.burst(6, () => ({ x: e.x + rnd(-.1, .1), y: e.y + .1, vx: rnd(-1.5, 1.5), vy: rnd(1, 5), drag: 2, life: rnd(.15, .4), size: rnd(.07, .16), col: HOT, gain: 1.4 })); break;
      case 'beamFire': this.kick(.5); this.water.ripple(e.x, 1.6); break;
      case 'flakBurst': P.spawn({ shape: SHAPE.ring, x: e.x, y: e.y, vx: 0, vy: 0, size: .4, grow: 4.5, life: .35, col: HOT, gain: 1.4 }); P.spawn({ shape: SHAPE.flare, x: e.x, y: e.y, vx: 0, vy: 0, size: 1.7, life: .22, col: HOT, gain: 1.6 }); this.kick(.15); break;
      case 'phase': this.kick(.8); this.shock(e.x, 2, 1); this.boss.pulse = 2; this.water.ripple(e.x, 2); P.burst(50, () => ({ x: e.x + rnd(-1, 1), y: rnd(.5, 2.5), vx: rnd(-7, 7), vy: rnd(2, 9), g: 9, life: rnd(.5, 1.3), size: rnd(.05, .14), col: EMBER, gain: 1.8, splash: true })); break;
      case 'discovered': this.kick(1.1); this.ab = .006; this.flash = this.reduced ? 0 : .22; this.shock(world.boss.x, 2, 1.6); this.water.ripple(world.boss.x, 3); break;
      case 'bossDown': this.kick(1.4); this.flash = this.reduced ? .1 : .5; this.shock(e.x, 2, 2.2); this.chain = { t: 0, x: e.x, next: 0 }; break;
    }
  }
  shatter(e, col, k) {
    const P = this.particles;
    P.burst(24 * k | 0, () => ({ shape: SHAPE.shard, x: e.x + rnd(-.6, .6), y: e.y + rnd(-.4, .4), vx: rnd(-4, 4) * k, vy: rnd(-3, 5) * k, vz: rnd(-1, 3), g: 6, drag: .6, life: rnd(.8, 2.2), size: rnd(.06, .17), sy: rnd(.8, 2), spin: rnd(-8, 8), rot: rnd(0, 6), col: Math.random() < .5 ? MARIGOLD : Math.random() < .5 ? ROSE : col, gain: 1.3, splash: Math.random() < .3 }));
    P.burst(16 * k | 0, () => ({ x: e.x, y: e.y, vx: rnd(-3, 3) * k, vy: rnd(-2, 4) * k, g: 3, drag: 1.2, life: rnd(.4, 1.3), size: rnd(.05, .12), col: EMBER, gain: 1.6 }));
    P.spawn({ shape: SHAPE.flare, x: e.x, y: e.y, vx: 0, vy: 0, size: 1.35 * k, life: .2, col: WHITE }); P.spawn({ x: e.x, y: e.y, vx: 0, vy: 0, size: 2 * k, life: .4, col, a: .8 });
    P.spawn({ shape: SHAPE.ring, x: e.x, y: e.y, vx: 0, vy: 0, size: .4, grow: 3.5 * k, life: .4, col });
  }
  kick(n) { this.shake = Math.min(1.4, Math.max(this.shake, n * (this.reduced ? 0.15 : 1))); }
  shock(x, y, k) { const [sx, sy] = this.toScreen(x, y); this.grade.uniforms.uWave.value.set(sx / this.size[0], 1 - sy / this.size[1], 0, k); this.wave = 0; this.waveK = this.reduced ? 0 : k; }

  drawShots(world, dt) {
    const f = this.front, t = this.time, bolt = this.boltCol.copy(RED).lerp(ALERT, this.view.alarm * .8);
    for (const s of world.shots) {
      if (s.from === 'fleet') { f.add(SHAPE.bolt, s.x, s.y, .1, .13, .42, Math.PI, GLASS[s.kind], .95, 1.5); }
      else { const p = s.power, c = s.from === 'player' ? GOLD : PALE_GOLD; f.add(SHAPE.bolt, s.x, s.y, .1, .13 + p * .16, .45 + p * .65, Math.PI, c, 1, 1.5 + p); if (p > .4) f.add(SHAPE.glow, s.x, s.y - .2, .05, .5 + p * .45, .6 + p * .5, 0, c, .5 * p);
        if (p > .8 && Math.random() < dt * 60) this.particles.spawn({ x: s.x + rnd(-.1, .1), y: s.y + .4, vx: rnd(-.5, .5), vy: rnd(0, 2), life: .3, size: .07, col: c }); }
    }
    for (const h of world.hostile) {
      const rot = Math.atan2(-h.vx, h.vy), M = this.missiles;
      if (h.type === 'bolt') { M.add(h.form, h.x, h.y, rot, h.form === 'spear' ? .52 : .56, .9); f.add(SHAPE.bolt, h.x, h.y - .1, .12, .26, .8, rot, bolt, .8, 1.5); f.add(SHAPE.glow, h.x, h.y, .05, .75, .75, 0, HOT, .5); }
      else if (h.type === 'shard') f.add(SHAPE.bolt, h.x, h.y, .12, .16, .36, rot, bolt, Math.min(1, h.life * 4), 2.4);
      else { const k = 1 + .12 * Math.sin(t * 22); M.add(h.form, h.x, h.y, h.form === 'chakra' ? -t * 14 : t * 5, h.form === 'chakra' ? .62 : .72, .8); f.add(SHAPE.glow, h.x, h.y, .05, 1.05 * k, 1.05 * k, 0, h.type === 'flak' ? EMBER : RED, 1, 1.6); f.add(SHAPE.ring, h.x, h.y, .1, .56 * k, .56 * k, 0, bolt, .7);
        if (Math.random() < dt * 50) this.particles.spawn({ x: h.x, y: h.y, vx: rnd(-.6, .6), vy: rnd(-1.6, 0), life: rnd(.3, .6), size: rnd(.08, .16), col: h.type === 'flak' ? EMBER : RED, a: .8 }); }
    }
    const bm = world.boss.beam;
    if (bm) { const top = world.H + 6, y0 = world.boss.top - .4, mid = (top + y0) / 2, half = (top - y0) / 2;
      if (!bm.burning) { const w = .5 - .38 * (bm.warn || 0); f.add(SHAPE.line, bm.x - w, mid, .1, .035, half, 0, HOT, .5 + .5 * (bm.warn || 0), 1.4); f.add(SHAPE.line, bm.x + w, mid, .1, .035, half, 0, HOT, .5 + .5 * (bm.warn || 0), 1.4); f.add(SHAPE.orb, bm.x, world.boss.top, .8, .4 + .6 * (bm.warn || 0), .4 + .6 * (bm.warn || 0), 0, HOT, bm.warn || 0, 1.6); }
      else { const k = Math.min(1, (1.55 - bm.t) * 6); this.missiles.add('trident', bm.x, y0 + (bm.t - 1) / .55 * (world.H + 3 - y0), 0, 1.7, 1.6); f.add(SHAPE.beam, bm.x, mid, .14, (.95 + .08 * Math.sin(t * 60)) * k, half, 0, RED, 1, 1.1); f.add(SHAPE.flare, bm.x, world.boss.top, .9, 1.7, 1.7, t, HOT, k); this.particles.spawn({ x: bm.x + rnd(-.5, .5), y: rnd(y0, top), vx: rnd(-1, 1), vy: rnd(3, 8), life: .4, size: .08, col: HOT }); } }
  }

  // Leaf lamps adrift on the river, as at the evening aarti.
  drawDiyas(t) {
    this.diyas ??= Array.from({ length: 46 }, (_, i) => { const z = i < 9 ? rnd(1.5, 7) : -(rnd(0, 1) ** 1.6) * 110 - 2; return { x: rnd(-1, 1) * (17 - z * .5), z, s: rnd(.8, 1.3), p: rnd(0, 9) }; });
    const a = 1 - this.view.alarm * .3;
    for (const d of this.diyas) { const w = 19 - d.z * .5, x = ((d.x + t * .16 * d.s + w) % (2 * w)) - w, y = .14 + Math.sin(t * 1.1 + d.p) * .03, f = .8 + .2 * Math.sin(t * 9 + d.p * 7) * Math.sin(t * 5.3 + d.p), k = d.s * (d.z > 0 ? .75 : 1);
      this.back.add(SHAPE.glow, x, y + .12, d.z, .62 * k, .5 * k, 0, EMBER, .5 * f * a); this.back.add(SHAPE.shard, x, y + .16, d.z + .01, .055 * k, .17 * k * f, 0, WHITE, a, 1.8); this.back.add(SHAPE.glow, x, y - .04, d.z, .24 * k, .05 * k, 0, GOLD, a, 1.3); }
  }

  // Thin instruments round your ship: gold = shot charge, red = suspicion.
  drawMarks(world) {
    const p = world.player, f = this.front; if (!p.alive || this.view.eyeShut) return;
    const pw = world.power, s = this.view.susp;
    for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .16, on = (Math.abs(i - 4) + .5) / 4.6 < pw; f.add(SHAPE.glow, p.x + Math.cos(a) * .86, p.y + Math.sin(a) * .8, .35, .07, .07, 0, GOLD, on ? 1 : .16, pw >= 1 ? 2.2 : 1.3); }
    if (s > .02 && !world.discovered) { const n = 17, lit = s * n; for (let i = 0; i < n; i++) { const a = Math.PI * (1 - (i + .5) / n); f.add(SHAPE.glow, p.x + Math.cos(a) * .95, p.y + .08 + Math.sin(a) * .85, .35, .075, .075, 0, RED, i < lit ? 1 : .12, 2); } }
    if (world.discovered) f.add(SHAPE.ring, p.x, p.y, .35, 1.15 + .08 * Math.sin(this.time * 8), 1.15 + .08 * Math.sin(this.time * 8), 0, RED, .65, 1.3);
    const o = world.touching; if (o) { const k = .5 + .5 * Math.sin(this.time * 6); f.add(SHAPE.ring, o.x, o.y, .35, .98 + .06 * k, .94 + .06 * k, 0, GOLD, .5 + .5 * k, 1.4); }
  }

  render(world, dt, realDt) {
    this.time += realDt; const t = this.time, v = this.view, k = 1 - Math.exp(-realDt * 1.6);
    this.sky.blend(this.palette, k); this.water.blend(this.palette, k);
    const wantA = world.discovered && world.state !== 'won' ? 1 : 0; v.alarm += (wantA - v.alarm) * Math.min(1, realDt * (wantA ? 6 : 1.5));
    v.susp += ((world.discovered ? 1 : world.suspicion.value) - v.susp) * Math.min(1, realDt * 10);
    // lightning
    if (this.palette.storm) { this.nextBolt -= realDt; if (this.nextBolt < 0) { this.nextBolt = rnd(5, 11); this.lit = this.reduced ? 0 : 1; this.onThunder?.(); } }
    this.lit = Math.max(0, (this.lit || 0) - realDt * 2.2); this.sky.u.uFlash.value = this.lit * this.lit * (this.palette.storm || 0);
    if (this.palette.storm) for (let i = 0; i < 2; i++) this.particles.spawn({ x: rnd(-24, 24), y: 19, z: rnd(-8, 3), vx: -3, vy: -26, life: 1, size: .018, sy: 22, rot: -.11, col: SPRAY, a: .3 });
    // she goes back to the river under a shower of petals
    if (this.chain) { const c = this.chain; c.t += dt; if (c.t > c.next && c.t < 3) { c.next += .13; const x = c.x + rnd(-2, 2), y = rnd(.3, 3.6); this.particles.burst(14, () => ({ x, y, z: rnd(.5, 1.5), vx: rnd(-6, 6), vy: rnd(0, 9), g: 8, life: rnd(.4, 1.4), size: rnd(.06, .2), shape: SHAPE.shard, spin: rnd(-6, 6), sy: 1.5, col: Math.random() < .3 ? ROSE : Math.random() < .5 ? GOLD : MARIGOLD, gain: 1.5, splash: true })); this.particles.spawn({ shape: SHAPE.flare, x, y, z: 1.5, vx: 0, vy: 0, size: rnd(1, 2), life: .3, col: GOLD, gain: 1.1 }); this.water.ripple(x, 1.2); this.onBoom?.(); } if (c.t > 4) this.chain = null; }

    this.particles.update(dt, p => { this.splashes = (this.splashes || 0) + 1; if (this.splashes % 6 === 0) this.water.ripple(p.x, .35, p.z); });
    this.back.begin(); this.front.begin(); this.missiles.begin(); this.drawDiyas(t);
    this.fleet.draw(world, v, this.back, realDt, t);
    this.boss.update(world, v, dt, t);
    this.drawShots(world, dt); this.particles.draw(this.front); this.drawMarks(world);
    const red = v.alarm * (.6 + .4 * Math.sin(t * 5)); if (red > .01) this.back.add(SHAPE.glow, world.boss.x, 2, -1.5, 9, 6, 0, RED, red * .28);
    this.back.end(); this.front.end(); this.missiles.end();
    this.updateLights(world, v); this.water.update(dt, t); this.water.u.uAlarm.value = v.alarm;
    this.towerMat.uniforms.uFog.value.copy(this.water.u.uFog.value); this.towerMat.uniforms.uDark.value.copy(this.water.u.uDeep.value); this.towerMat.uniforms.uAlarm.value = v.alarm;

    // camera: an off-axis window, so moving the eye gives depth without skewing the field
    this.shake = Math.max(0, this.shake - realDt * 2.2); const sh = this.shake * this.shake * .34;
    const r = this.fitRect().slice(), jx = Math.sin(t * 61) * sh, jy = Math.cos(t * 53) * sh; r[0] += jx; r[2] += jx; r[1] += jy; r[3] += jy; this.rect = r;
    this.camX += (((world.player.x || 0) * .22) - this.camX) * Math.min(1, realDt * 2);
    const cx = (r[0] + r[2]) / 2 * this.focus.k + this.camX, s = NEAR / DIST;
    this.cam.position.set(cx, EYE_Y, DIST); this.cam.updateMatrixWorld();
    this.cam.projectionMatrix.makePerspective((r[0] - cx) * s, (r[2] - cx) * s, (r[3] - EYE_Y) * s, (r[1] - EYE_Y) * s, NEAR, FAR, this.renderer.coordinateSystem); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); this.cam.updateProjectionMatrix = () => {};
    const S = this.sky.u; S.uRect.value.set(...r); S.uCam.value.set(cx, EYE_Y, DIST); S.uTime.value = t; S.uAlarm.value = v.alarm;

    // mirror pass
    const R = this.renderer; R.info.reset();
    S.uFlip.value = -1; this.root.scale.y = -1; this.water.mesh.visible = false; this.fleet.group.visible = false; this.boss.u.uMirror.value = 1;
    // The mirrored world is drawn with the same eye, so its rays bend with the horizon.
    R.clippingPlanes = this.clip; R.setRenderTarget(this.reflRT); R.clear(); R.render(this.scene, this.cam); R.setRenderTarget(null); R.clippingPlanes = [];
    S.uFlip.value = 1; this.root.scale.y = 1; this.water.mesh.visible = this.fleet.group.visible = true; this.boss.u.uMirror.value = 0;

    const G = this.grade.uniforms; G.uTime.value = t; G.uAlarm.value = v.alarm; G.uPulse.value = .5 + .5 * Math.sin(t * 5.2);
    this.ab = Math.max(0, this.ab - realDt * .01); G.uAb.value = this.reduced ? 0 : this.ab; this.flash = Math.max(0, this.flash - realDt * 1.4); G.uFlash.value = this.flash;
    this.wave += realDt * 1.1; G.uWave.value.z = this.wave; G.uWave.value.w = this.waveK * Math.max(0, 1 - this.wave * .8); G.uSleep.value = this.sleep;
    this.composer.render(realDt);
  }

  updateLights(world, v) {
    const L = this.water.lights, C = this.water.lightCol; let i = 0;
    const put = (x, y, z, k, c) => { if (i < LIGHTS) { L[i].set(x, y, z, k); C[i++].copy(c); } };
    const b = world.boss; put(b.x, 1.6, 1.2, .5 + v.alarm * 1.4 + v.susp * .6 + b.recoil, RED);
    if (b.beam?.burning) put(b.x, 6, .5, 3, RED);
    if (world.player.alive) put(world.player.x, world.player.y, 0, 0.8, GOLD);
    for (const s of world.shots) if (s.from !== 'fleet' && i < 6) put(s.x, s.y, .2, 0.3 + (s.power || 0) * 0.7, GOLD);
    for (const h of world.hostile) if (i < 8) put(h.x, h.y, .2, 1.4, HOT);
    // the fleet's glass as three broad lamps
    for (let k = 0; k < GLASS.length; k++) { let n = 0, x = 0, y = 0; for (const s of world.ships) if (s.alive && s.kind === k) { n++; x += s.x; y += s.y; } if (n) put(x / n + (k - 2) * 3, y / n, -3, .12 + n * .025, GLASS[k]); }
    while (i < LIGHTS) L[i++].w = 0;
  }
}
