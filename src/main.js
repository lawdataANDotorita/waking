import { World, newRun, nextLevel } from './sim/world.js';
import { LEVELS, PLAYER } from './sim/config.js';
import { GODS } from './render/art.js';
import { Stage } from './render/stage.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { UI, tally } from './ui.js';
import { load, save } from './store.js';
import { STORIES, pickTale } from './stories.js';

const LINES = [
  'Durga is deep in meditation, loosing arrows from Vayu’s bow with her eyes shut. Fire as fast as you like.',
  'Agni has given her his spears, and her eyes are starting to open. She notices anyone who fires too fast.',
  'Indra has given her the thunderbolt, and it bursts in the crowd. Don’t follow her around, and miss on purpose now and then.',
  'Shiva has given her the trident. When two red lines close in, get out from between them.',
  'Vishnu has given her the discus, and it hunts. A few quick shots are too many now.',
  'She holds every gift at once, and her third eye is open. One slip and she knows.',
];
const STEP = 1 / 60, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const best = { get v() { return +(load('best') || 0); }, put(n) { if (n > this.v) { save('best', n); return true; } return false; } };
const params = new URLSearchParams(location.search);

const canvas = document.getElementById('c'), ui = new UI(), sound = new Sound();
let stage;
try { stage = new Stage(canvas, { reduced }); } catch (e) {
  console.error(e);
  ui.screen('<h2>This browser can’t draw the game</h2><p>Wakeling needs WebGL 2. Turn on hardware acceleration in your browser settings, or open it in a current Chrome, Edge, Firefox or Safari.</p>');
  throw e;
}
let mode = 'title', world, checkpoint, acc = 0, slow = 0, modeT = 0, hints = [], paused = false;

const input = new Input({
  mute: toggleMute, touch: () => { ui.touchMode(); resize(); },
  pause: () => (paused ? resume() : pause()),
  confirm: () => { if (mode !== 'play' || paused) { const a = ui.actions; if (a?.main && modeT > 0.4) a.main(); } },
});
function toggleMute() { sound.setMuted(!sound.muted); ui.muted(sound.muted); }
document.getElementById('mute').onclick = e => { toggleMute(); e.currentTarget.blur(); };
document.getElementById('pause').onclick = e => { e.currentTarget.blur(); paused ? resume() : pause(); };
ui.muted(sound.muted);

const tall = () => innerWidth / innerHeight < 0.85;
function dims() {
  if (!tall()) return { W: 27, H: 16 };
  return { W: 13, H: Math.max(17, Math.min(23, 13.8 * innerHeight / innerWidth - 6)) };
}
function resize() { stage.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.75), input.touch); }
addEventListener('resize', resize);

function keysHtml() {
  return input.touch || matchMedia('(pointer: coarse)').matches
    ? '<dl class="keys"><dt>Left thumb</dt><dd>Move, if there’s a gap</dd><dt>Right thumb</dt><dd>Fire</dd></dl>'
    : '<dl class="keys"><dt>Arrows or WASD</dt><dd>Move, if there’s a gap</dd><dt>Space</dt><dd>Fire</dd><dt>E</dt><dd>Wake the god you’re touching</dd><dt>P, M</dt><dd>Pause, sound</dd></dl>';
}
function title() {
  setMode('title'); ui.hud(false); ui.dim(true); sound.playing = false; sound.alarm = false; sound.tension = 0;
  world = new World({ run: newRun(), ...dims() });
  // A ship with neighbours on every side makes the best portrait.
  const p = world.player, mid = world.ships.find(s => s.col === (tall() ? 2 : 0) && s.row === 2);
  if (mid !== p) for (const k of ['slotX', 'slotY', 'row', 'col', 'kind']) [p[k], mid[k]] = [mid[k], p[k]];
  world.place(); stage.startLevel(world); stage.view.eyeShut = false;
  ui.screen(`<h1>Wakeling</h1><p>The gods drift over the river in their lotus boats, asleep. One of them has just opened its eyes. It’s you. Win Durga’s game before she works out which one you are.</p><button class="go" data-do="main">Play</button>${best.v ? `<p>Best score ${best.v.toLocaleString('en')}</p>` : ''}${keysHtml()}`,
    { main: () => { sound.start(); sound.play({ type: 'ui' }); const run = newRun(); if (params.has('level')) run.level = Math.max(0, Math.min(5, params.get('level') - 1 || 0)); begin(run); } });
}
function setMode(m) { mode = m; modeT = 0; }

function begin(run) {
  checkpoint = { ...run };
  world = new World({ run, ...dims() });
  stage.startLevel(world); sound.level = run.level; sound.alarm = false; sound.tension = 0; sound.playing = false;
  stage.view.eyeShut = true; setMode('story'); ui.hud(true); ui.dim(true); input.clear(); acc = 0; slow = 0;
  // Nothing moves until the player has read their story and chosen to wake.
  const kind = world.player.kind, tale = pickTale(kind);
  ui.screen(`<h2>${GODS[kind]}</h2><p class="who">${STORIES[kind].who}</p><div class="tale" tabindex="0"><h3>${tale.title}</h3><p>${tale.text}</p></div><div class="foot"><p><b>Level ${run.level + 1}, ${world.cfg.gift.toLowerCase()}.</b> ${LINES[run.level]}</p><button class="go" data-do="main">Wake up</button></div>`,
    { main: () => { if (mode !== 'story' || modeT < 0.8) return; setMode('intro'); ui.screen(null); } }, 'story');
  hints = run.level === 0 && !run.loop ? [
    [0.4, input.touch ? 'You’re the gold one. Drag on the left to move, if there’s a gap.' : 'You’re the gold one. Arrow keys move you, if there’s a gap.'],
    [6, input.touch ? 'Hold the button to fire. Her eyes are shut.' : 'Hold Space to fire. Her eyes are shut.'],
    [12, 'Pause between shots. When the gold arc is full, a shot hits ten times harder.'],
    [20, 'When a neighbour falls, its place is yours to move into.'],
  ] : run.level === 1 && !run.loop ? [[0.4, 'The eye at the top opens as she gets suspicious. Behave, and it closes again.']] : [];
}
function finish() {
  best.put(world.run.score);
  const r = world.result, last = world.run.level === LEVELS.length - 1;
  const rows = [[`Boats saved, ${r.saved} of ${r.total}`, r.savedBonus]];
  if (world.cfg.awareness) rows.push(world.discovered ? ['She found you', 0] : ['Never discovered', r.stealth]);
  if (r.allies) rows.push([r.allies > 1 ? 'Woken gods coming with you' : 'Woken god coming with you', r.allies]);
  rows.push(['Score', r.score, true]);
  setMode('done'); ui.dim(true); const go = () => { sound.play({ type: 'ui' }); begin(nextLevel(world.run)); };
  if (last) ui.screen(`<h2>Morning</h2><p>Durga lays down all ten weapons. It was her game from the start, and she was waiting for someone to wake. She goes home to the river until next year.</p>${tally(rows)}<button class="go" data-do="main">Play a harder night</button><button class="alt" data-do="home">Back to title</button>`, { main: go, home: title });
  else ui.screen(`<h2>She smiles</h2><p>Durga goes back under the river. Another god is waiting there with a stronger weapon for her.</p>${tally(rows)}<button class="go" data-do="main">Next level</button>`, { main: go });
}
function lost() {
  const top = best.put(world.run.score); setMode('done'); ui.dim(true); const cp = checkpoint;
  ui.screen(`<h2>You went down</h2><p>${world.discovered ? 'She knew exactly which one you were.' : 'She never knew who she had hit.'}</p>${tally([['Level', `${world.run.level + 1} of ${LEVELS.length}`], ['Durga’s strength left', Math.ceil(world.boss.hp / world.boss.maxHp * 100) + '%'], [top ? 'New best score' : 'Score', world.run.score, true]])}<button class="go" data-do="main">Try this level again</button><button class="alt" data-do="home">Start over</button>`,
    { main: () => { sound.play({ type: 'ui' }); begin({ ...cp, hp: Math.max(cp.hp, PLAYER.hp) }); }, home: title });
}
function pause() {
  if (mode !== 'play' || paused) return; paused = true; sound.suspend(true); modeT = 1;
  ui.screen(`<h2>Paused</h2>${keysHtml()}<button class="go" data-do="main">Keep playing</button><button class="alt" data-do="home">Quit to title</button>`, { main: resume, home: () => { paused = false; sound.suspend(false); title(); } });
}
function resume() { if (!paused) return; paused = false; sound.suspend(false); input.clear(); ui.screen(null); }
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function onEvents() {
  for (const e of world.drain()) {
    stage.onEvent(e, world); sound.play(e);
    if (e.type === 'discovered') { slow = 0.7; ui.shout('You’ve been discovered'); sound.alarm = true; hints = []; ui.hint(input.touch ? 'Nothing holds you now. Dodge, and give it everything.' : 'Nothing holds you now. Dodge, and give it everything.', 4); navigator.vibrate?.([80, 60, 160]); }
    else if (e.type === 'bossDown') { slow = 1.3; sound.alarm = false; sound.tension = 0; sound.playing = false; ui.hint(null); }
    else if (e.type === 'charge') ui.hint(input.touch ? 'You can wake another god. Touch one and press Wake.' : 'You can wake another god. Touch one and press E.', 6);
    else if (e.type === 'wake') ui.hint('It’s awake. It will look after itself, and it won’t give you away.', 4);
    else if (e.type === 'playerHit') navigator.vibrate?.(50);
  }
}

const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function aimFocus(k, sideX = 0, sideY = 0) { const f = stage.focus; f.x = world.player.x + sideX; f.y = world.player.y + sideY; f.k = k; }

// Close on the sleeping player, beside or above the text.
const storyShot = k => (tall() ? aimFocus(0.86 * k, 0, -3.1 * k) : aimFocus(0.92 * k, -3.1 * k, 0));

export function tick(real) {
  modeT += real; let dt = real;
  if (slow > 0 && !reduced) { slow -= real; dt *= 0.3; }
  if (paused) dt = 0;
  if (mode === 'title') { tall() ? aimFocus(0.86, 0, -2.2) : aimFocus(0.96, -1.35, 0); stage.sleep = Math.max(0, 1 - modeT / 1.4); }
  else if (mode === 'story') { stage.sleep = Math.max(0, 0.75 - modeT * 1.2); storyShot(1); }
  else if (mode === 'intro') {
    stage.sleep = 0;
    if (stage.view.eyeShut) { stage.view.eyeShut = false; sound.play({ type: 'eye' }); }
    storyShot(1 - ease((modeT - 1.1) / 1.3));
    if (modeT > 1.3) ui.dim(false);
    if (modeT > 2.4) { setMode('play'); sound.playing = true; stage.focus.k = 0; }
  } else if (mode === 'play') {
    acc = Math.min(acc + dt, 0.1);
    while (acc >= STEP) { world.update(STEP, input.read()); acc -= STEP; onEvents(); }
    sound.tension = world.discovered ? 1 : world.suspicion.value;
    if (!paused && hints.length && world.time > hints[0][0]) ui.hint(hints.shift()[1], 5);
    if (world.state === 'won' && world.stateTime > 2.4) finish();
    if (world.state === 'lost' && world.stateTime > 1.3) lost();
  }
  ui.frame(world, stage.view, LEVELS.length, stage.toScreen(world.player.x, world.player.y - 1.15));
  stage.render(world, dt, paused ? 0 : real);
}

// Lowers internal resolution when a device can't keep up.
let slowFrames = 0, frames = 0;
function pace(ms) {
  if (paused || document.hidden || ms > 250) return; frames++; if (ms > 24) slowFrames++;
  if (frames >= 90) { if (slowFrames > 50 && stage.scale > 0.45) { stage.scale *= 0.8; resize(); } frames = slowFrames = 0; }
}
stage.onThunder = () => setTimeout(() => sound.play({ type: 'thunder' }), 500);
stage.onBoom = () => sound.play({ type: 'boom' });

resize(); title();
if (params.has('dev')) window.wk = { sound, get world() { return world; }, stage, input, tick, begin, fast(n, dt = 1 / 30) { const r = stage.render; stage.render = () => {}; for (let i = 0; i < n; i++) tick(dt); stage.render = r; }, newRun, get mode() { return mode; }, ui };
else { let prev = performance.now(); const loop = now => { const ms = now - prev; prev = now; pace(ms); tick(Math.min(0.1, ms / 1000)); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
