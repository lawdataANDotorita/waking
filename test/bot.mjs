// Bots used to check balance: node test/bot.mjs [runs]
import { World, newRun, nextLevel } from '../src/sim/world.js';
import { pathToFileURL } from 'node:url';

// style: 'spray' holds fire, 'careful' charges shots, dodges, mixes in decoys
export function play(style, seed, { W = 27, H = 16, maxLevels = 6 } = {}) {
  const run = newRun(), log = [];
  for (let l = 0; l < maxLevels; l++) {
    const w = new World({ run, W, H, seed: seed * 97 + l });
    let foundAt = null;
    const why = {}; let think = 0, dir = 0;
    for (let i = 0; i < 60 * 300 && w.state === 'play'; i++) {
      const p = w.player, inp = { x: 0, y: 0, fire: false, wake: true };
      // react every ~0.15s like a person
      if (--think <= 0) {
        think = 9; dir = 0;
        for (const h of w.hostile) {
          const t = (p.y - h.y) / h.vy;
          if (h.vy > 0 && t > 0 && t < 0.8 && Math.abs(h.x + h.vx * t - p.x) < 1.1) dir = Math.sign(p.x - h.x - h.vx * t) || 1;
        }
        if (w.boss.beam && Math.abs(w.boss.beam.x - p.x) < 1.6) dir = Math.sign(p.x - w.boss.beam.x) || 1;
        if (dir && w.blocked(p, p.x + dir * 0.3, p.y)) dir = -dir;
      }
      if (dir) inp.x = dir;
      else if (style === 'careful' && !w.discovered) inp.x = Math.max(-0.4, Math.min(0.4, -p.ox));
      else inp.x = Math.max(-0.6, Math.min(0.6, w.boss.x - p.x));
      const s = w.suspicion;
      if (style === 'spray' || w.discovered) inp.fire = w.wouldHit(p, 15, 1.2);
      else if (s.value < 0.6 && w.power >= 1) inp.fire = s.streak >= 2 && w.cfg.awareness > 0.2 ? !w.wouldHit(p, 15) : w.wouldHit(p, 15, -0.2);
      w.update(1 / 60, inp);
      for (const e of w.drain()) if (e.type === 'discovered') { foundAt = w.time; why.reason = s.reason; }
    }
    log.push({ l: l + 1, state: w.state, t: +w.time.toFixed(0), hp: run.hp, left: w.sleepers, found: foundAt && +foundAt.toFixed(0), why: why.reason, allies: w.ships.filter(s => s.alive && s.role === 'ally').length, score: run.score });
    if (w.state !== 'won') break;
    nextLevel(run);
  }
  return log;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = +process.argv[2] || 30;
  for (const dims of [{ W: 27, H: 16 }, { W: 13, H: 22 }]) for (const style of ['spray', 'careful']) {
    const by = {};
    for (let i = 1; i <= n; i++) for (const r of play(style, i, dims)) (by[r.l] ??= []).push(r);
    console.log('\n', dims, style);
    const avg = (a, f) => (a.reduce((x, y) => x + f(y), 0) / (a.length || 1)).toFixed(1);
    for (const [l, a] of Object.entries(by)) {
      const f = a.filter(r => r.found);
      console.log(`L${l} played ${a.length} won ${a.filter(r => r.state === 'won').length} time ${avg(a, r => r.t)} hp ${avg(a, r => r.hp)} fleet left ${avg(a, r => r.left)} found ${f.length} at ${avg(f, r => r.found)}s (${[...new Set(f.map(r => r.why))]}) allies ${avg(a, r => r.allies)} score ${avg(a, r => r.score)}`);
    }
  }
}
