// VOID HARVEST — the screenshot scenes. Each shot is a real state of the
// game: the world is built from a seed, then stepped forward with the
// actual update code driven by a scripted autopilot (the ship steers
// toward the nearest shard and fires). Nothing here is drawn by hand or
// mocked: the same render functions draw the live game and the shots.
// After staging, the numbers are set to the scene's story and the world
// is frozen, so the captured frame is exactly the staged one.

import { COLORS, MINE, SHARD, VIEW_H, VIEW_W } from './config.js';
import {
  makeDrone, makeMine, makePowerup, makeRock, makeShard,
  updateRock, updateShard,
} from './entities.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { World } from './world.js';

const STEP = 1 / 60;
const SILENT = new SoundBank(); // never unlocked: every method is a no-op

// An input stand-in for the autopilot: steer toward the nearest shard,
// never press anything.
function autopilotInput(world) {
  return {
    usingMouse: false,
    mouseX: null,
    mouseY: null,
    mouseClicked: false,
    steerVector() {
      let best = null;
      let bestD = Infinity;
      for (const s of world.shards) {
        const d = (s.x - world.player.x) ** 2 + (s.y - world.player.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      if (!best) return { x: 0, y: 0 };
      const dx = best.x - world.player.x;
      const dy = best.y - world.player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: dx / len, y: dy / len };
    },
    pressed() {
      return false;
    },
  };
}

// Step the live simulation forward N fixed steps. The player is
// invulnerable while staging, so the scene never ends mid-build.
function stagePlay(world, particles, steps) {
  const input = autopilotInput(world);
  world.player.invulnTimer = 999;
  for (let i = 0; i < steps; i++) {
    world.update(STEP, input, particles, SILENT);
    particles.update(STEP);
  }
  world.player.invulnTimer = 0;
  world.events.length = 0; // no banner over the staged frame
}

// Scatter a dense mid-wave field: shards (some hot, beside rocks), rocks,
// drones, a mine, a power-up. Then let it play itself briefly.
function seedField(world, shardCount, rockCount, droneCount, mineCount) {
  const rng = world.rng;
  for (let i = 0; i < rockCount; i++) {
    const rock = makeRock(rng, world.wave);
    rock.y = rng.range(40, VIEW_H * 0.75);
    world.rocks.push(rock);
  }
  for (let i = 0; i < shardCount; i++) {
    const shard = makeShard(rng, world.wave);
    shard.y = rng.range(80, VIEW_H * 0.9);
    world.shards.push(shard);
  }
  for (let i = 0; i < droneCount; i++) {
    const drone = makeDrone(rng, world.wave);
    drone.x = rng.range(200, VIEW_W - 200);
    drone.y = rng.range(90, 320);
    world.drones.push(drone);
  }
  for (let i = 0; i < mineCount; i++) {
    const mine = makeMine(rng, world.wave);
    mine.y = rng.range(140, VIEW_H * 0.6);
    mine.armed = true;
    world.mines.push(mine);
  }
  const power = makePowerup(rng, 'shield');
  power.y = rng.range(140, 420);
  world.powerups.push(power);
}

// A burst of action frozen around the ship: an explosion going off, a
// fresh pickup sparkle, a shockwave ring still expanding.
function addActionBurst(world, particles) {
  const p = world.player;
  particles.burst(p.x + 180, p.y - 90, COLORS.orange, 24, 300, 0.8, 3.2);
  particles.smoke(p.x + 180, p.y - 90, '#6b5a8a', 7, 70, 1.0);
  particles.ring(p.x + 180, p.y - 90, COLORS.orange, 130, 0.6);
  particles.burst(p.x - 60, p.y + 70, COLORS.cyan, 12, 180, 0.6, 2.6);
  particles.floatText(p.x + 40, p.y - 70, '+400', COLORS.gold, 20);
  particles.floatText(p.x - 120, p.y - 40, '+150 HOT', COLORS.gold, 18);
}

// Drift-only stepping for the title screen: shards and rocks float down
// and wrap to the top. No player, no scoring, no danger.
function driftAmbient(world, steps) {
  const dummy = { x: -9999, y: -9999, magnetTimer: 0 };
  for (let i = 0; i < steps; i++) {
    for (const s of world.shards) {
      updateShard(s, STEP, dummy, world.time);
      if (s.y > VIEW_H + 40) {
        s.y = -20;
        s.x = world.rng.range(30, VIEW_W - 30);
      }
    }
    for (const r of world.rocks) {
      updateRock(r, STEP);
      if (r.y > VIEW_H + 80) {
        r.y = -60;
        r.x = world.rng.range(30, VIEW_W - 30);
      }
    }
  }
}

// Build one shot. Returns { mode, world, particles, best, isNewBest }.
// mode: 'title' | 'play' | 'over'. The caller freezes the world after
// this and renders the frame.
export function buildShot(kind, seed) {
  const particles = new Particles();
  if (kind === 'start') {
    const world = new World(seed);
    world.spawnAmbient(26);
    driftAmbient(world, 300);
    // Park the ship low-left, clear of the centred title text.
    world.player.x = 150;
    world.player.y = 600;
    world.player.angle = -Math.PI / 2;
    return { mode: 'title', world, particles, best: 24860, isNewBest: false };
  }

  if (kind === 'end') {
    const world = new World(seed);
    world.wave = 5;
    world.score = 24860;
    world.bestCombo = 8;
    world.stats = {
      shardsCollected: 87,
      hotCollected: 19,
      rocksDestroyed: 64,
      dronesDestroyed: 9,
      minesShot: 4,
      shotsFired: 412,
      shotsHit: 233,
      bombsUsed: 3,
      wavesCleared: 4,
    };
    world.lastDeathCause = 'ROCK IMPACT';
    world.player.alive = false;
    world.player.x = VIEW_W / 2;
    world.player.y = VIEW_H * 0.55;
    world.spawnAmbient(14);
    driftAmbient(world, 120);
    particles.burst(world.player.x, world.player.y, COLORS.cyan, 40, 320, 1.1, 3.4);
    particles.smoke(world.player.x, world.player.y, '#6b5a8a', 10, 80, 1.2);
    particles.ring(world.player.x, world.player.y, COLORS.cyan, 220, 0.8);
    return { mode: 'over', world, particles, best: 24860, isNewBest: true };
  }

  if (kind === 'surge') {
    const world = new World(seed);
    world.startWave(5);
    seedField(world, 18, 11, 3, 2);
    stagePlay(world, particles, 150);
    // Frame the ship mid-screen, nose up-right into the thick of it.
    world.player.x = 620;
    world.player.y = 400;
    world.player.vx = 0;
    world.player.vy = 0;
    world.player.angle = -1.2;
    world.player.trail.length = 0;
    world.score = 24860;
    world.comboMult = 8;
    world.comboTimer = 2.2;
    world.bestCombo = 8;
    world.player.hull = 1;
    world.player.bombs = 1;
    world.player.magnetTimer = 0;
    world.collectedThisWave = 14;
    world.stats.shardsCollected = 87;
    world.stats.hotCollected = 19;
    world.stats.rocksDestroyed = 64;
    addActionBurst(world, particles);
    particles.burst(world.player.x - 260, world.player.y + 40, COLORS.magenta, 22, 280, 0.9, 3);
    return { mode: 'play', world, particles, best: 24860, isNewBest: false };
  }

  // Default: 'cover' — a dense wave-3 frame, the game's best foot forward.
  const world = new World(seed);
  world.startWave(3);
  seedField(world, 18, 10, 2, 1);
  stagePlay(world, particles, 110);
  // Frame the ship mid-screen, nose up-right into the thick of it.
  world.player.x = 560;
  world.player.y = 390;
  world.player.vx = 0;
  world.player.vy = 0;
  world.player.angle = -0.6;
  world.player.trail.length = 0;
  world.score = 12450;
  world.comboMult = 6;
  world.comboTimer = 2.0;
  world.bestCombo = 6;
  world.player.hull = 2;
  world.player.bombs = 2;
  world.player.shield = true;
  world.collectedThisWave = 9;
  world.stats.shardsCollected = 41;
  world.stats.hotCollected = 8;
  world.stats.rocksDestroyed = 23;
  addActionBurst(world, particles);
  return { mode: 'play', world, particles, best: 12450, isNewBest: false };
}

export { MINE, SHARD };
