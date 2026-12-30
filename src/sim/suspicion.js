import { SUSPICION as S, SHIP } from './config.js';

// What the Warden has noticed about the player. `value` runs 0..1; at 1 the player is discovered.
export class Suspicion {
  constructor(awareness) {
    this.awareness = awareness;
    this.value = 0; this.heat = 0; this.streak = 0;
    this.shadowTime = 0; this.quiet = 9; this.sinceShot = 9;
    this.reason = null; this.reasonAge = 9;
  }

  add(amount, reason) {
    if (!(amount > 0) || !this.awareness) return;
    this.value = Math.min(1, this.value + amount);
    this.quiet = 0; this.reason = reason; this.reasonAge = 0;
  }

  // aimed: would this shot hit if the Warden kept doing what it is doing?
  shot(aimed) {
    this.heat += 1; this.sinceShot = 0;
    const over = Math.min(S.burstCap, this.heat - S.heatFree);
    if (over > 0) this.add(this.awareness * S.burst * over, 'burst');
    if (aimed) this.streak += 1; else this.streak = Math.max(0, this.streak - 2);
    const run = this.streak - S.streakFree;
    if (run > 0) this.add(this.awareness * S.tracking * Math.min(3, run), 'tracking');
  }

  // move: player's own velocity; dx: distance to the boss; strayed: world units from cover
  update(dt, { moveX, bossVx, dx, strayed, sleepers, fleetSize }) {
    const A = this.awareness;
    this.heat = Math.max(0, this.heat - S.heatDecay * dt);
    this.quiet += dt; this.reasonAge += dt; this.sinceShot += dt;
    if (this.sinceShot > 4 && this.streak > 0) { this.streak -= 1; this.sinceShot = 2; }

    const shadowing = Math.abs(dx) < 1.4 && Math.abs(moveX) > 1 && Math.sign(moveX) === Math.sign(bossVx) && Math.abs(bossVx) > 1;
    this.shadowTime = shadowing ? this.shadowTime + dt : Math.max(0, this.shadowTime - dt * 2);
    if (this.shadowTime > 0.6) this.add(A * S.shadow * dt, 'tracking');

    if (strayed > 0) this.add(A * S.stray * (0.4 + strayed / SHIP.sx) * dt, 'stray');
    if (sleepers < Math.max(2, fleetSize * 0.12)) this.add((0.03 + A * S.alone) * (sleepers ? 1 : 2.5) * dt, 'alone');

    if (this.quiet > 0.8) this.value = Math.max(0, this.value - S.decay * dt);
  }
}
