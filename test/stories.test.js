import test from 'node:test';
import assert from 'node:assert/strict';
import { STORIES, pickTale } from '../src/stories.js';

test('every god has at least six tales of readable length with unique titles', () => {
  assert.equal(STORIES.length, 5); const titles = new Set(); let n = 0;
  for (const s of STORIES) { assert.ok(s.who); assert.ok(s.tales.length >= 6);
    for (const t of s.tales) { n++; titles.add(t.title); const w = t.text.split(/\s+/).length; assert.ok(w >= 60 && w <= 120, `${t.title}: ${w} words`); } }
  assert.equal(titles.size, n);
});

test('no tale repeats until all are told, and never twice running', () => {
  STORIES.forEach((s, k) => { const n = s.tales.length, got = Array.from({ length: n * 4 }, () => pickTale(k).title);
    for (let r = 0; r < 4; r++) assert.equal(new Set(got.slice(r * n, r * n + n)).size, n);
    for (let i = 1; i < got.length; i++) assert.notEqual(got[i], got[i - 1]); });
});
