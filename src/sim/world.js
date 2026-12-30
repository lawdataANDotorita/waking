import { SHIP, PLAYER, ALLY, FLEET, LEVELS, SUSPICION, FLOOR_Y, PLAYER_FLOOR, wakeThreshold } from './config.js';
import { Suspicion } from './suspicion.js';
import { Boss } from './boss.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Things that outlive a single level.
export function newRun() {
  return { level: 0, loop: 0, score: 0, hp: PLAYER.hp, wakes: 0, charges: 0, allies: 0, earned: 0 };
}

// One level. x runs -W/2..W/2, y runs 0 (water) .. H (top). Pure logic; talks through `events`.
export class World {
  constructor({ run = newRun(), W = 27, H = 16, seed = (Math.random() * 2 ** 32) >>> 0 } = {}) {
    this.rand = mulberry(seed);
    this.run = run; this.W = W; this.H = H;
    this.cfg = LEVELS[run.level];
    this.events = [];
    this.time = 0; this.state = 'play'; this.stateTime = 0;
    this.shots = []; this.hostile = [];
    this.nextId = 1;
    this.discovered = false;
    this.pushDir = { x: 0, y: 0 };
    this.touching = null;

    const portrait = W < 18;
    this.cols = portrait ? 6 : 10;
    this.rows = portrait ? 7 : 5;
    const topY = H - 1.9;
    this.form = { x: 0, y: topY - (this.rows - 1) * SHIP.sy / 2, vx: FLEET.march, sink: 0, dirY: -1 };
    this.ships = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      this.ships.push({
        id: this.nextId++, row: r, col: c,
        slotX: (c - (this.cols - 1) / 2) * SHIP.sx,
        slotY: ((this.rows - 1) / 2 - r) * SHIP.sy,
        ox: 0, oy: 0, vx: 0, vy: 0, x: 0, y: 0,
        kind: r % 3, role: 'sleeper', hp: 1, alive: true,
        fire: this.rand() * FLEET.fireMax, seed: this.rand(), hit: 0,
      });
    }
    this.fleetSize = this.ships.length;

    const pick = () => { let s; do s = this.ships[Math.floor(this.rand() * this.ships.length)]; while (s.role !== 'sleeper'); return s; };
    this.player = pick();
    Object.assign(this.player, { role: 'player', hp: run.hp, invuln: 1.5, sinceShot: 9, cool: 0 });
    for (let i = 0; i < run.allies; i++) this.makeAlly(pick());
    this.place();

    this.suspicion = new Suspicion(this.cfg.awareness * (run.loop ? 1.5 : 1));
    this.boss = new Boss(this);
  }

  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  makeAlly(s) {
    Object.assign(s, { role: 'ally', hp: ALLY.hp, think: this.rand() * 0.2, aim: 1 + this.rand() * 1.5, wantX: 0, wantY: 0, invuln: 0.6 });
  }

  get sleepers() { let n = 0; for (const s of this.ships) if (s.alive && s.role === 'sleeper') n++; return n; }
  get power() { return clamp(this.player.sinceShot / PLAYER.chargeTime, 0, 1); }

  place() {
    for (const s of this.ships) { s.x = this.form.x + s.slotX + s.ox; s.y = this.form.y + s.slotY + s.oy; }
  }

  // input: { x, y, fire, wake }
  update(dt, input) {
    this.stateTime += dt;
    if (this.state !== 'play') { this.moveShots(dt); this.place(); return; }
    this.time += dt;
    this.march(dt);
    this.updatePlayer(dt, input);
    for (const s of this.ships) if (s.alive) {
      if (s.invuln > 0) s.invuln -= dt;
      if (s.role === 'ally') this.updateAlly(s, dt);
      else if (s.role === 'sleeper') this.updateSleeper(s, dt);
    }
    this.place();
    this.boss.update(dt);
    this.moveShots(dt);
    this.updateSuspicion(dt);
  }

  march(dt) {
    const f = this.form, loss = 1 - this.sleepers / this.fleetSize;
    const speed = FLEET.march * (1 + loss * 0.9 + this.run.level * 0.08);
    f.x += Math.sign(f.vx) * speed * dt;
    let lo = Infinity, hi = -Infinity, low = Infinity, high = -Infinity;
    for (const s of this.ships) {
      if (!s.alive || (s.role === 'player' && this.discovered)) continue;
      lo = Math.min(lo, s.x); hi = Math.max(hi, s.x);
      const y = f.y + s.slotY; low = Math.min(low, y); high = Math.max(high, y);
    }
    if (lo === Infinity) { lo = hi = f.x; low = high = f.y; }
    const wall = this.W / 2 - SHIP.hx - 0.1;
    if ((f.vx > 0 && hi >= wall) || (f.vx < 0 && lo <= -wall)) {
      f.vx = -f.vx;
      if (low - FLEET.drop < FLOOR_Y) f.dirY = 1;
      if (high + FLEET.drop > this.H - 1.8) f.dirY = -1;
      f.sink += FLEET.drop * f.dirY;
      this.emit('turn');
    }
    const step = clamp(f.sink, -1.1 * dt, 1.1 * dt);
    f.y += step; f.sink -= step;
  }

  // How far a mover may roam outside the grid.
  roam() {
    if (this.discovered) return 99;
    return SHIP.sx * (0.75 + 4 * (1 - this.sleepers / this.fleetSize));
  }

  blocked(s, x, y) {
    for (const o of this.ships) {
      if (o === s || !o.alive) continue;
      const w = SHIP.hx * 2, h = SHIP.hy * 2;
      if (Math.abs(o.x - x) < w && Math.abs(o.y - y) < h) {
        // Already overlapping (squeezed by a wall): only let it get better.
        if (Math.abs(o.x - s.x) < w && Math.abs(o.y - s.y) < h &&
            Math.hypot(o.x - x, o.y - y) >= Math.hypot(o.x - s.x, o.y - s.y)) continue;
        return o;
      }
    }
    return null;
  }

  // Moves a free ship by its velocity against its neighbours and the tether. Returns who it bumped.
  moveFree(s, dt) {
    let bumped = null;
    const reach = this.roam();
    const halfW = (this.cols - 1) / 2 * SHIP.sx, halfH = (this.rows - 1) / 2 * SHIP.sy;
    const baseX = this.form.x + s.slotX, baseY = this.form.y + s.slotY;
    s.x = baseX + s.ox; s.y = baseY + s.oy;
    const wall = this.W / 2 - SHIP.hx;
    const tryAxis = (axis) => {
      let left = (axis === 'x' ? s.vx : s.vy) * dt;
      // Small steps so a ship slides right up against its neighbour.
      while (Math.abs(left) > 1e-5) {
        const d = clamp(left, -0.04, 0.04); left -= d;
        let nx = s.x, ny = s.y;
        if (axis === 'x') nx = clamp(clamp(s.x + d, this.form.x - halfW - reach, this.form.x + halfW + reach), -wall, wall);
        else ny = clamp(clamp(s.y + d, Math.max(PLAYER_FLOOR, this.form.y - halfH - reach), this.form.y + halfH + Math.min(reach, 1)), PLAYER_FLOOR, this.H - 0.9);
        const o = this.blocked(s, nx, ny);
        if (o) { bumped = o; if (axis === 'x') s.vx = 0; else s.vy = 0; break; }
        s.x = nx; s.y = ny;
      }
    };
    tryAxis('x'); tryAxis('y');
    s.x = clamp(s.x, -wall, wall);
    s.ox = s.x - baseX; s.oy = s.y - baseY;
    return bumped;
  }

  updatePlayer(dt, input) {
    const p = this.player;
    let ix = input.x || 0, iy = input.y || 0;
    const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m; }
    const k = Math.min(1, dt * 14);
    p.vx += (ix * PLAYER.speed - p.vx) * k;
    p.vy += (iy * PLAYER.speed - p.vy) * k;
    if (Math.abs(ix) > 0.3 || Math.abs(iy) > 0.3) this.pushDir = Math.abs(ix) >= Math.abs(iy) ? { x: Math.sign(ix), y: 0 } : { x: 0, y: Math.sign(iy) };
    this.moveFree(p, dt);

    // Which sleeper are we touching? Prefer the side last pushed towards.
    this.touching = null;
    if (this.run.charges > 0) {
      let best = Infinity;
      for (const o of this.ships) {
        if (!o.alive || o.role !== 'sleeper') continue;
        const dx = o.x - p.x, dy = o.y - p.y;
        const gapX = Math.abs(dx) - SHIP.hx * 2, gapY = Math.abs(dy) - SHIP.hy * 2;
        if (gapX > 0.35 || gapY > 0.35) continue;
        const d = Math.hypot(dx, dy) || 1;
        const score = d - 1.6 * (dx * this.pushDir.x + dy * this.pushDir.y) / d;
        if (score < best) { best = score; this.touching = o; }
      }
      if (input.wake && this.touching) this.wake(this.touching);
    }

    p.sinceShot += dt; p.cool -= dt;
    if (input.fire && p.cool <= 0) {
      const power = this.power;
      const damage = PLAYER.minDamage + (PLAYER.maxDamage - PLAYER.minDamage) * power ** 1.6;
      this.shots.push({ id: this.nextId++, x: p.x, y: p.y - 0.6, vx: 0, vy: -PLAYER.shotSpeed, from: 'player', damage, power });
      p.cool = Math.max(-dt, p.cool) + PLAYER.cooldown; p.sinceShot = 0;
      this.emit('fire', { from: 'player', x: p.x, y: p.y, power });
      if (!this.discovered) this.suspicion.shot(this.wouldHit(p, PLAYER.shotSpeed));
    }
  }

  wouldHit(s, speed, margin = 0.35) {
    const b = this.boss, t = Math.max(0, (s.y - b.top) / speed);
    return Math.abs(s.x - (b.x + b.vx * t)) < b.half + margin;
  }

  wake(s) {
    this.run.charges--; this.run.wakes++;
    this.makeAlly(s);
    this.touching = null;
    this.emit('wake', { id: s.id, x: s.x, y: s.y });
  }

  updateSleeper(s, dt) {
    s.fire -= dt;
    if (s.fire > 0) return;
    s.fire = FLEET.fireMin + this.rand() * (FLEET.fireMax - FLEET.fireMin);
    // Sleepers only fire when nobody is below them.
    for (const o of this.ships) if (o.alive && o !== s && o.y < s.y - 0.5 && Math.abs(o.x - s.x) < 0.9) return;
    this.shots.push({ id: this.nextId++, x: s.x, y: s.y - 0.6, vx: 0, vy: -FLEET.shotSpeed, from: 'fleet', kind: s.kind, damage: FLEET.damage });
    this.emit('fire', { from: 'fleet', x: s.x, y: s.y });
  }

  updateAlly(s, dt) {
    s.think -= dt; s.aim -= dt;
    if (s.think <= 0) {
      s.think = 0.12;
      let danger = null, soon = 1.0;
      for (const h of this.hostile) {
        const vy = h.vy; if (vy <= 0) continue;
        const t = (s.y - h.y) / vy; if (t < -0.05 || t > soon) continue;
        if (Math.abs(h.x + h.vx * t - s.x) < 1.15) { soon = t; danger = h.x + h.vx * t; }
      }
      if (this.boss.beam && Math.abs(this.boss.beam.x - s.x) < 1.6) danger = this.boss.beam.x;
      if (danger !== null) {
        let dir = Math.sign(s.x - danger) || (this.rand() < 0.5 ? -1 : 1);
        if (this.blocked(s, s.x + dir * 0.4, s.y)) dir = -dir;
        s.wantX = dir; s.wantY = 0;
      } else {
        // Drift back towards its slot, leaning a little towards the Warden.
        const target = clamp((this.boss.x - (s.x - s.ox)) * 0.15, -1.2, 1.2);
        s.wantX = clamp((target - s.ox) * 0.6, -0.45, 0.45);
        s.wantY = clamp(-s.oy * 0.5, -0.4, 0.4);
      }
    }
    const k = Math.min(1, dt * 12);
    s.vx += (s.wantX * ALLY.speed - s.vx) * k;
    s.vy += (s.wantY * ALLY.speed - s.vy) * k;
    this.moveFree(s, dt);
    if (s.aim <= 0 && this.wouldHit(s, ALLY.shotSpeed, -0.2)) {
      s.aim = 1.7 + this.rand() * 1.4;
      this.shots.push({ id: this.nextId++, x: s.x, y: s.y - 0.6, vx: 0, vy: -ALLY.shotSpeed, from: 'ally', damage: ALLY.damage, power: 0.5 });
      this.emit('fire', { from: 'ally', x: s.x, y: s.y });
    }
  }

  score(n) {
    this.run.score += n;
    while (this.run.score >= wakeThreshold(this.run.earned)) {
      this.run.earned++;
      let allies = 0; for (const s of this.ships) if (s.alive && s.role === 'ally') allies++;
      if (allies + this.run.charges < ALLY.max) { this.run.charges++; this.emit('charge'); }
    }
  }

  moveShots(dt) {
    const b = this.boss;
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (this.state === 'play' && s.y < b.top && s.y > 0 && Math.abs(s.x - b.x) < b.half) {
        s.dead = true;
        b.damage(s.damage);
        this.emit('bossHit', { x: s.x, y: s.y, from: s.from, power: s.power ?? 0 });
        if (s.from === 'player') this.score(Math.round(s.damage * 10));
        else if (s.from === 'ally') this.score(Math.round(s.damage * 5));
        if (this.state !== 'play') break;
      } else if (s.y <= 0) { s.dead = true; this.emit('splash', { x: s.x, from: s.from }); }
    }
    this.shots = this.shots.filter(s => !s.dead);
    if (this.state === 'play') this.boss.moveHostile(dt);
  }

  // A hit on whichever ship; returns true if it was struck.
  strike(s, x, y) {
    if (s.invuln > 0) return false;
    s.hp -= 1; s.hit = this.time;
    if (s.role === 'player') {
      this.run.hp = s.hp; s.invuln = PLAYER.invuln;
      this.emit('playerHit', { x: s.x, y: s.y, hp: s.hp });
      if (s.hp <= 0) { s.alive = false; this.emit('shipDown', { x: s.x, y: s.y, role: 'player', kind: s.kind, row: s.row }); this.end('lost'); }
    } else if (s.hp <= 0) {
      s.alive = false;
      this.emit('shipDown', { x: s.x, y: s.y, role: s.role, kind: s.kind, row: s.row });
    } else { s.invuln = 0.5; this.emit('allyHit', { x: s.x, y: s.y }); }
    return true;
  }

  // Distance the player is outside any cover it could be hiding in.
  strayed() {
    const p = this.player, free = SUSPICION.strayCells * SHIP.sx;
    let d = Math.hypot(p.ox, p.oy);
    for (const s of this.ships) if (s.alive && s.role === 'sleeper') d = Math.min(d, Math.hypot(s.x - p.x, s.y - p.y));
    return Math.max(0, d - free);
  }

  updateSuspicion(dt) {
    if (this.discovered || this.state !== 'play') return;
    const p = this.player, b = this.boss;
    this.suspicion.update(dt, {
      moveX: p.vx, bossVx: b.vx, dx: p.x - b.x, strayed: this.strayed(),
      sleepers: this.sleepers, fleetSize: this.fleetSize,
    });
    if (this.suspicion.value >= 1) {
      this.discovered = true;
      this.boss.alarm();
      this.emit('discovered', { x: p.x, y: p.y });
    }
  }

  end(state) {
    if (this.state !== 'play') return;
    this.state = state; this.stateTime = 0;
    if (state !== 'won') return;
    const r = this.run;
    const allies = this.ships.filter(s => s.alive && s.role === 'ally').length;
    const saved = this.sleepers + allies;
    const stealth = this.discovered || !this.cfg.awareness ? 0 : 1000 * (r.level + 1);
    this.result = { saved, total: this.fleetSize - 1, savedBonus: saved * 25, stealth, allies, time: this.time };
    this.score(this.result.savedBonus + stealth);
    this.result.score = r.score;
    r.allies = allies;
    r.hp = Math.min(PLAYER.maxHp, r.hp + 1);
    this.hostile.length = 0; this.boss.beam = null;
    this.emit('bossDown', { x: this.boss.x });
  }
}

export function nextLevel(run) {
  run.level++;
  if (run.level >= LEVELS.length) { run.level = 0; run.loop++; }
  return run;
}
