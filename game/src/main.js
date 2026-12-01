// VOID HARVEST — the loop. One requestAnimationFrame, one state machine
// (title / play / paused / over), one screen-shake value. The game runs at
// a fixed 1280x720 logical resolution and the canvas scales to the window,
// so a screenshot is the same frame on every machine.
//
// Shot mode (?shot=cover|start|surge|end&seed=N) builds a staged scene
// from the real simulation and freezes it: the frame the screenshot takes
// is the staged one, with only particles and starlight still moving.

import { COLORS, FX, VIEW_H, VIEW_W } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Particles } from './particles.js';
import {
  drawBackground, drawBanner, drawGameOver, drawHUD, drawPaused,
  drawTitle, drawWorld, makeStarfield,
} from './render.js';
import { buildShot } from './shots.js';
import { World } from './world.js';
import { liveRng } from './random.js';

const BEST_KEY = 'void-harvest-best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = new Input(canvas);
const sound = new SoundBank();
const particles = new Particles();
const starfield = makeStarfield(20261201);

let state = 'title'; // 'title' | 'play' | 'paused' | 'over'
let world = new World(liveRng().int(1, 0xffffffff));
let best = loadBest();
let isNewBest = false;
let time = 0;
let scrollY = 0;
let shake = 0;
let banner = null; // { event, age }
let bannerAge = 0;
let lastNow = performance.now();
let shotMode = null; // { mode, best, isNewBest } when ?shot= is present
let statusEl = null;

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (_err) {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch (_err) {
    // Storage may be unavailable (private mode, hosted sandbox). The
    // score still shows; it just is not remembered.
  }
}

function announce(text) {
  if (!statusEl) statusEl = document.getElementById('status');
  if (statusEl) statusEl.textContent = text;
}

function startGame() {
  world = new World(liveRng().int(1, 0xffffffff));
  world.startWave(1);
  particles.clear();
  isNewBest = false;
  banner = null;
  shake = 0;
  state = 'play';
  sound.unlock();
  sound.startMusic();
  announce('Game started. Wave 1. Collect shards, dodge rocks.');
}

function endGame() {
  state = 'over';
  sound.stopMusic();
  sound.gameOver();
  isNewBest = world.score > best && world.score > 0;
  if (isNewBest) {
    best = world.score;
    saveBest(best);
  }
  announce(`Game over. Final score ${world.score}. Wave ${world.wave}.`);
}

function togglePause() {
  if (state === 'play') {
    state = 'paused';
    sound.stopMusic();
    announce('Paused.');
  } else if (state === 'paused') {
    state = 'play';
    sound.startMusic();
    announce('Resumed.');
  }
}

// -- shot mode ----------------------------------------------------------

function setupShot() {
  const params = new URLSearchParams(window.location.search);
  const kind = params.get('shot');
  if (!kind) return false;
  const seed = parseInt(params.get('seed') || '7', 10) || 7;
  const shot = buildShot(kind, seed);
  world = shot.world;
  shotMode = { mode: shot.mode, best: shot.best, isNewBest: shot.isNewBest };
  // Swap in the shot's own particle set (it holds the staged bursts).
  particles.list.length = 0;
  for (const p of shot.particles.list) particles.list.push(p);
  state = shot.mode === 'title' ? 'title' : shot.mode === 'over' ? 'over' : 'play';
  best = shot.best;
  isNewBest = shot.isNewBest;
  return true;
}

// -- frame --------------------------------------------------------------

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - lastNow) / 1000));
  lastNow = now;
  time += dt;
  scrollY += dt * 0.12;

  if (shotMode) {
    // Frozen scene: only particles and starlight move.
    particles.update(dt);
  } else if (state === 'title') {
    updateTitleAmbient(dt);
    if (input.confirmPressed()) {
      sound.unlock();
      startGame();
    }
  } else if (state === 'play') {
    if (input.pressed('p') || input.pressed('Escape')) togglePause();
    if (input.pressed('m')) sound.toggleMute();
    const hullBefore = world.player.hull;
    const aliveBefore = world.player.alive;
    world.update(dt, input, particles, sound);
    particles.update(dt);
    // Screen shake on hull loss and on bombs (the world reports it by
    // the hull count and the bomb stock).
    if (world.player.hull < hullBefore) shake = Math.max(shake, FX.shakeOnHit);
    if (world.player.bombs < (frame._bombs ?? world.player.bombs)) {
      shake = Math.max(shake, FX.shakeOnBomb);
    }
    frame._bombs = world.player.bombs;
    // Drain wave banners one at a time.
    if (!banner && world.events.length > 0) {
      banner = { event: world.events.shift(), age: 0 };
    }
    if (banner) {
      banner.age += dt;
      if (banner.age > 2.8) banner = null;
    }
    if (aliveBefore && !world.player.alive) endGame();
  } else if (state === 'paused') {
    if (input.pressed('p') || input.pressed('Escape')) togglePause();
  } else if (state === 'over') {
    particles.update(dt);
    if (input.pressed('r') || input.confirmPressed()) {
      sound.unlock();
      startGame();
    }
  }

  shake = Math.max(0, shake - FX.shakeDecay * shake * dt - 2 * dt);

  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// The title screen floats over a drifting field: shards and rocks slide
// down and wrap, nothing scores, nothing can hurt the ship.
function updateTitleAmbient(dt) {
  const dummy = { x: -9999, y: -9999, magnetTimer: 0 };
  if (world.shards.length === 0 && world.rocks.length === 0) {
    world.spawnAmbient(26);
  }
  for (const s of world.shards) {
    s.y += s.vy * dt;
    s.phase += dt * 3;
    if (s.y > VIEW_H + 40) {
      s.y = -20;
      s.x = 30 + Math.random() * (VIEW_W - 60);
    }
  }
  for (const r of world.rocks) {
    r.y += r.vy * dt;
    r.rot += r.rotV * dt;
    if (r.y > VIEW_H + 80) {
      r.y = -60;
      r.x = 30 + Math.random() * (VIEW_W - 60);
    }
  }
  void dummy;
}

function render() {
  ctx.save();
  if (shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }
  if (state === 'title') {
    drawWorld(ctx, world, starfield, time, scrollY);
    drawTitle(ctx, world, best, time);
  } else if (state === 'play') {
    drawWorld(ctx, world, starfield, time, scrollY);
    particles.draw(ctx);
    drawHUD(ctx, world, time);
    if (banner) drawBanner(ctx, banner.event, banner.age);
  } else if (state === 'paused') {
    drawWorld(ctx, world, starfield, time, scrollY);
    particles.draw(ctx);
    drawHUD(ctx, world, time);
    drawPaused(ctx);
  } else if (state === 'over') {
    drawWorld(ctx, world, starfield, time, scrollY);
    particles.draw(ctx);
    drawGameOver(ctx, world, best, isNewBest);
  }
  ctx.restore();
}

// -- boot ----------------------------------------------------------------

setupShot();
if (!shotMode) {
  world.spawnAmbient(26);
}
announce('Void Harvest loaded. Press Enter or click to launch.');
requestAnimationFrame(frame);

// A handle for debugging and for the screenshot harness.
window.__voidHarvest = {
  get state() {
    return state;
  },
  get world() {
    return world;
  },
  get score() {
    return world.score;
  },
  startGame,
};
