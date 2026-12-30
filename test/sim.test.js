import test from 'node:test';
import assert from 'node:assert/strict';
import { World, newRun, nextLevel } from '../src/sim/world.js';
import { LEVELS } from '../src/sim/config.js';
import { play } from './bot.mjs';

const DT = 1 / 60, idle = { x: 0, y: 0, fire: false, wake: false };
const run = (w, secs, input = idle) => { for (let i = 0; i < secs * 60 && w.state === 'play'; i++) w.update(DT, typeof input === 'function' ? input(w) : input); };
const at = (level, seed = 1) => new World({ run: { ...newRun(), level }, seed });
// Puts the player in a given slot by swapping with whoever is there.
function seat(w, col, row) {
  const p = w.player, o = w.ships.find(s => s.col === col && s.row === row);
  if (o !== p) for (const k of ['col', 'row', 'slotX', 'slotY']) [p[k], o[k]] = [o[k], p[k]];
  w.place(); return p;
}
const calm = w => { w.boss.update = () => {}; w.hostile = []; for (const s of w.ships) s.fire = 1e9; };

test('the starting slot is random', () => {
  const seen = new Set();
  for (let s = 0; s < 60; s++) { const w = at(0, s); seen.add(w.player.col + ',' + w.player.row); }
  assert.ok(seen.size > 25);
});

test('boxed in you cannot move; a dead neighbour makes room; an end slot has a little', () => {
  let w = at(0); calm(w); let p = seat(w, 4, 2);
  run(w, 1, { ...idle, x: 1 }); assert.ok(p.ox < 0.25, 'full row ' + p.ox);
  w = at(0); calm(w); p = seat(w, 4, 2); w.ships.find(s => s.col === 5 && s.row === 2).alive = false;
  run(w, 1, { ...idle, x: 1 }); assert.ok(p.ox > 1.5 && p.ox < 2.2, 'one gap ' + p.ox);
  w = at(0); calm(w); p = seat(w, 0, 2);
  run(w, 1, { ...idle, x: -1 }); assert.ok(p.ox < -0.9 && p.ox > -2, 'edge ' + p.ox);
  w = at(0); calm(w); p = seat(w, 4, 2); w.ships.find(s => s.col === 4 && s.row === 3).alive = false;
  run(w, 1, { ...idle, y: -1 }); assert.ok(p.oy < -1.2, 'down ' + p.oy);
});

test('level 1 never notices 10 shots a second', () => {
  const w = at(0); calm(w); w.boss.hp = 1e9; let fired = 0;
  run(w, 5, { ...idle, fire: true });
  fired = w.drain().filter(e => e.type === 'fire' && e.from === 'player').length;
  assert.ok(fired >= 45); assert.equal(w.suspicion.value, 0); assert.equal(w.discovered, false);
});

test('the same burst gets noticed faster every level', () => {
  const t = LEVELS.slice(1).map((_, i) => {
    const w = at(i + 1); calm(w); w.boss.hp = 1e9; w.boss.x = 12; seat(w, 2, 2);
    let n = 0; while (!w.discovered && n < 3600) { w.update(DT, { ...idle, fire: true }); n++; }
    return n / 60;
  });
  for (let i = 1; i < t.length; i++) assert.ok(t[i] < t[i - 1], t.join(' '));
  assert.ok(t[0] > 2 && t.at(-1) < 0.8, t.join(' '));
});

test('patient aimed fire with decoys stays hidden on the last level; pure aimed fire does not', () => {
  const go = decoy => {
    const w = at(5); calm(w); w.boss.hp = 1e9; seat(w, 4, 2); let n = 0;
    run(w, 14, () => {
      const fire = w.power >= 1; if (fire) n++;
      w.boss.x = decoy && n % 3 === 0 ? w.player.x + 8 : w.player.x; w.boss.vx = 0;
      return { ...idle, fire };
    });
    return w.discovered;
  };
  assert.equal(go(true), false); assert.equal(go(false), true);
});

test('straying from cover raises suspicion, and discovery frees you and makes the Warden aim at you', () => {
  const w = at(3); calm(w); const p = seat(w, 0, 4);
  for (const s of w.ships) if (s !== p && s.col < 6) s.alive = false;
  run(w, 8, { ...idle, x: -1, y: -1 });
  assert.ok(w.discovered); assert.equal(w.suspicion.reason, 'stray');
  delete w.boss.update;
  let mine = 0; for (let i = 0; i < 200; i++) if (w.boss.chooseTarget() === p) mine++;
  assert.ok(mine > 150);
});

test('waking a ship needs a charge and touch; it is weaker than you and never raises suspicion', () => {
  const w = at(5); calm(w); const p = seat(w, 4, 2);
  w.update(DT, { ...idle, wake: true }); assert.equal(w.ships.filter(s => s.role === 'ally').length, 0);
  w.run.charges = 1; run(w, 0.3, { ...idle, x: 1 }); w.update(DT, { ...idle, wake: true });
  const a = w.ships.find(s => s.role === 'ally');
  assert.ok(a && a.col === 5 && a.row === 2, 'wakes the side you lean on'); assert.ok(a.hp < p.hp);
  w.boss.hp = 1e9; run(w, 12, () => { w.boss.x = a.x; return idle; });
  assert.ok(w.drain().some(e => e.type === 'fire' && e.from === 'ally')); assert.equal(w.suspicion.value, 0);
});

test('the fleet stays on the field and ships never overlap while hidden', () => {
  for (const [W, H] of [[27, 16], [13, 22]]) {
    const w = new World({ run: newRun(), W, H, seed: 4 }); calm(w);
    for (let i = 0; i < 60 * 90; i++) {
      w.update(DT, { ...idle, x: Math.sin(i / 40), y: Math.cos(i / 31) });
      for (const s of w.ships) assert.ok(Math.abs(s.x) < W / 2 && s.y > 4 && s.y < H, `${s.x} ${s.y}`);
      assert.equal(w.blocked(w.player, w.player.x, w.player.y), null);
    }
  }
});

test('levels are winnable in order and loop round after the sixth', () => {
  let wins = 0; for (let s = 1; s <= 20; s++) if (play('careful', s, { maxLevels: 1 })[0].state === 'won') wins++;
  assert.ok(wins >= 17, 'level 1 wins ' + wins);
  const r = newRun(); for (let i = 0; i < 6; i++) nextLevel(r); assert.deepEqual([r.level, r.loop], [0, 1]);
});
