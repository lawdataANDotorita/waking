import { SHIP } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BEAM = { warn: 1.0, burn: 0.55, half: 0.55 };

export class Boss {
  constructor(world) {
    const c = world.cfg, loop = world.run.loop;
    this.w = world; this.c = c;
    this.x = 0; this.vx = 0; this.half = c.half; this.top = c.top;
    this.maxHp = this.hp = c.hp * (1 + loop * 0.5);
    this.rate = c.rate * (1 + loop * 0.15) * (world.W < 18 ? 0.82 : 1); // narrow fields have smaller fleets
    this.targetX = 0; this.cool = 2.2; this.next = 'single'; this.aim = null;
    this.queue = []; this.beam = null; this.beamCool = 4; this.spiral = null;
    this.phase = 1; this.dodgeCool = 0; this.recoil = 0;
  }

  get angry() { return this.w.discovered; }

  alarm() { this.cool = 1.4; this.queue.length = 0; this.aim = null; }

  damage(n) {
    this.hp = Math.max(0, this.hp - n);
    if (this.phase === 1 && this.hp < this.maxHp * 0.45 && this.hp > 0) { this.phase = 2; this.w.emit('phase', { x: this.x }); }
    if (this.hp <= 0) this.w.end('won');
  }

  // Before discovery it shoots at the fleet in general; afterwards almost always at you.
  chooseTarget() {
    const w = this.w, live = w.ships.filter(s => s.alive);
    if (this.angry && w.rand() < 0.8) return w.player;
    let pool = live;
    if (!this.angry) {
      pool = live.filter(s => s.role === 'sleeper' || w.rand() < 0.5);
      // A short grace so a boxed-in player is not shot in the opening seconds.
      if (w.time < 7) pool = pool.filter(s => Math.abs(s.x - w.player.x) > 1.2);
    }
    if (!pool.length) pool = live;
    return pool[Math.floor(w.rand() * pool.length)] || w.player;
  }

  chooseAttack() {
    const bag = [];
    for (const [k, v] of Object.entries(this.c.attacks)) if (k !== 'beam' || this.beamCool <= 0) bag.push([k, v]);
    let r = this.w.rand() * bag.reduce((a, b) => a + b[1], 0);
    for (const [k, v] of bag) if ((r -= v) <= 0) return k;
    return bag[0][0];
  }

  update(dt) {
    const w = this.w, c = this.c;
    const haste = (this.phase === 2 ? 1.3 : 1) * (this.angry ? 1.25 : 1);
    this.cool -= dt; this.beamCool -= dt; this.dodgeCool -= dt;
    this.recoil = Math.max(0, this.recoil - dt * 4);

    if (!this.aim || !this.aim.alive) { this.aim = this.chooseTarget(); this.jitter = (w.rand() - 0.5) * 1.2; }
    if (this.dodgeTime > 0) this.dodgeTime -= dt;
    else this.targetX = this.aim.x + this.jitter;

    if (c.dodge && this.dodgeCool <= 0) {
      for (const s of w.shots) if (s.from !== 'fleet' && s.y - this.top < 3.5 && Math.abs(s.x - this.x) < this.half) {
        this.dodgeCool = 1.4;
        if (w.rand() < c.dodge) { this.targetX = this.x + (s.x > this.x ? -1 : 1) * (this.half + 1.6); this.dodgeTime = 0.5; }
        break;
      }
    }

    const lim = w.W / 2 - this.half - 0.2;
    this.targetX = clamp(this.targetX, -lim, lim);
    const pinned = this.beam || this.spiral;
    const speed = pinned ? 0.4 : c.speed * haste * (this.dodgeTime > 0 ? 1.7 : 1);
    const want = clamp((this.targetX - this.x) * 3, -speed, speed);
    this.vx += clamp(want - this.vx, -c.accel * haste * dt, c.accel * haste * dt);
    this.x = clamp(this.x + this.vx * dt, -lim, lim);

    for (const q of this.queue) if ((q.t -= dt) <= 0) { q.fn(); q.done = true; }
    this.queue = this.queue.filter(q => !q.done);
    this.updateBeam(dt);
    if (this.spiral) this.updateSpiral(dt);

    if (this.cool <= 0 && !pinned && (Math.abs(this.x - this.targetX) < 0.9 || this.cool < -0.9)) {
      this.attack(this.chooseAttack());
      this.cool = (0.75 + w.rand() * 0.5) / (this.rate * haste) + (this.queue.length ? 0.35 : 0);
      this.aim = null;
    }
  }

  // Direction from the muzzle: straight up normally, at the player (with lead) once angry.
  heading(speed, mx) {
    if (!this.angry) return 0;
    const p = this.w.player, t = (p.y - this.top) / speed;
    return clamp((p.x + (p.vx * 0.55) * t - mx) / Math.max(1, p.y - this.top), -0.9, 0.9);
  }

  shoot(dx, slope, extra = {}) {
    const speed = extra.speed || this.c.shot, n = Math.hypot(1, slope);
    const s = { id: this.w.nextId++, type: 'bolt', form: 'arrow', x: this.x + dx, y: this.top + 0.1, vx: slope / n * speed, vy: speed / n, r: 0.18, life: 8, ...extra };
    this.w.hostile.push(s); this.recoil = 1;
    return s;
  }

  attack(kind) {
    const w = this.w, sp = this.c.shot;
    const h = this.heading(sp, this.x);
    const say = () => w.emit('bossFire', { kind, x: this.x, y: this.top });
    if (kind === 'single') { this.shoot(0, h); say(); }
    else if (kind === 'twin') {
      const g = this.half * 0.62;
      this.shoot(-g, this.heading(sp, this.x - g), { form: 'spear' }); say();
      this.queue.push({ t: 0.16, fn: () => { this.shoot(g, this.heading(sp, this.x + g), { form: 'spear' }); say(); } });
    } else if (kind === 'fan') {
      const n = this.angry || this.phase === 2 ? 5 : 3;
      for (let i = 0; i < n; i++) this.shoot(0, h + (i - (n - 1) / 2) * 0.16);
      say();
    } else if (kind === 'flak') {
      const t = this.angry ? w.player : (this.aim && this.aim.alive ? this.aim : this.chooseTarget());
      // Bursts just short of its target so the shards spray into the crowd.
      this.shoot(0, h, { type: 'flak', form: 'vajra', speed: sp * 0.75, r: 0.3, burstY: Math.max(this.top + 2, t.y - 1.4) }); say();
    } else if (kind === 'seeker') {
      const s = this.shoot((w.rand() < 0.5 ? -1 : 1) * this.half * 0.7, 0, { type: 'seeker', form: 'chakra', speed: sp * 0.5, r: 0.26, life: 5.5 });
      s.speed = sp * 0.5; s.target = this.chooseTarget(); say();
    } else if (kind === 'beam') {
      this.beam = { t: 0, x: this.x, burning: false, hit: new Set() }; this.beamCool = 6.5;
      w.emit('beamWarn', { x: this.x });
    } else if (kind === 'spiral') { this.spiral = { t: 0, n: 0 }; say(); }
  }

  updateSpiral(dt) {
    const s = this.spiral; s.t += dt;
    while (s.n < s.t / 0.11) {
      this.shoot(0, Math.sin(s.n * 0.62) * 0.75, { speed: this.c.shot * 0.75 });
      if (s.n % 3 === 0) this.w.emit('bossFire', { kind: 'spiral', x: this.x, y: this.top });
      if (++s.n > 17) { this.spiral = null; return; }
    }
  }

  updateBeam(dt) {
    const b = this.beam, w = this.w; if (!b) return;
    b.t += dt;
    if (b.t < BEAM.warn * 0.7) b.x = this.x; // it slides with Durga, then locks
    if (b.t > BEAM.warn && !b.burning) { b.burning = true; w.emit('beamFire', { x: b.x }); }
    if (b.burning) for (const s of w.ships) {
      if (!s.alive || b.hit.has(s) || Math.abs(s.x - b.x) > BEAM.half + SHIP.hitX * 0.6) continue;
      b.hit.add(s); w.strike(s, s.x, s.y);
      if (w.state !== 'play') return;
    }
    b.warn = Math.min(1, b.t / BEAM.warn);
    if (b.t > BEAM.warn + BEAM.burn) this.beam = null;
  }

  moveHostile(dt) {
    const w = this.w, born = [];
    for (const h of w.hostile) {
      h.life -= dt;
      if (h.type === 'seeker') {
        if (!h.target || !h.target.alive) h.target = this.chooseTarget();
        const want = Math.atan2(h.target.x - h.x, h.target.y - h.y), have = Math.atan2(h.vx, h.vy);
        const diff = Math.atan2(Math.sin(want - have), Math.cos(want - have));
        const a = have + clamp(diff, -1.5 * dt, 1.5 * dt);
        h.vx = Math.sin(a) * h.speed; h.vy = Math.cos(a) * h.speed;
      }
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (h.type === 'flak' && h.y >= h.burstY) {
        h.dead = true;
        w.emit('flakBurst', { x: h.x, y: h.y });
        const n = 7, a0 = w.rand() * 6.28;
        for (let i = 0; i < n; i++) {
          const a = a0 + i / n * Math.PI * 2;
          born.push({ id: w.nextId++, type: 'shard', x: h.x, y: h.y, vx: Math.sin(a) * 5, vy: Math.cos(a) * 5, r: 0.12, life: 0.55 });
        }
        continue;
      }
      for (const s of w.ships) {
        if (!s.alive || Math.abs(s.x - h.x) > SHIP.hitX + h.r || Math.abs(s.y - h.y) > SHIP.hitY + h.r) continue;
        if (w.strike(s, h.x, h.y)) { h.dead = true; break; }
      }
      if (w.state !== 'play') return;
      if (h.life <= 0 || h.y > w.H + 2 || h.y < 0.2 || Math.abs(h.x) > w.W / 2 + 4) h.dead = true;
    }
    w.hostile = w.hostile.filter(h => !h.dead).concat(born);
  }
}
