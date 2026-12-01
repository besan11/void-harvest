// VOID HARVEST — every thing that flies, floats or explodes. Entities are
// plain objects built by factories; the world owns the arrays and the
// rules, these functions only know how one thing moves and looks.

import {
  COLORS, DRONE, MINE, PLAYER, POWERUP, ROCK, SHARD, VIEW_H, VIEW_W,
} from './config.js';

// ---------------------------------------------------------------- player

export function makePlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    radius: PLAYER.radius,
    hull: PLAYER.startHull,
    maxHull: PLAYER.startHull,
    bombs: PLAYER.startBombs,
    shield: false,
    magnetTimer: 0,
    invulnTimer: 0,
    fireTimer: 0,
    alive: true,
    trail: [], // recent nose positions, for the engine ribbon
    flame: 0, // flicker phase
  };
}

// Steer toward a point (the pointer) with acceleration, or along a key
// vector. Returns nothing; mutates the player.
export function steerPlayer(p, dt, target, keyVec) {
  let ax = 0;
  let ay = 0;
  if (keyVec.x !== 0 || keyVec.y !== 0) {
    ax = keyVec.x * PLAYER.accel;
    ay = keyVec.y * PLAYER.accel;
  } else if (target) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 6) {
      const pull = Math.min(1, d / 140) * PLAYER.accel;
      ax = (dx / d) * pull;
      ay = (dy / d) * pull;
    }
  }
  p.vx += ax * dt;
  p.vy += ay * dt;
  const damp = Math.exp(-PLAYER.drag * dt);
  p.vx *= damp;
  p.vy *= damp;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > PLAYER.maxSpeed) {
    p.vx = (p.vx / speed) * PLAYER.maxSpeed;
    p.vy = (p.vy / speed) * PLAYER.maxSpeed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(p.radius, Math.min(VIEW_W - p.radius, p.x));
  p.y = Math.max(p.radius, Math.min(VIEW_H - p.radius, p.y));
  // The nose points along the velocity when moving, else at the pointer.
  if (speed > 40) {
    p.angle = Math.atan2(p.vy, p.vx);
  } else if (target) {
    p.angle = Math.atan2(target.y - p.y, target.x - p.x);
  }
  p.flame += dt * 30;
  p.trail.unshift({ x: p.x, y: p.y });
  if (p.trail.length > PLAYER.trailLength) p.trail.pop();
}

// ----------------------------------------------------------------- shard

export function makeShard(rng, wave, x, y) {
  // One in five shards is "hot": it spawns close to a rock and pays triple.
  const hot = rng.chance(0.2);
  return {
    kind: 'shard',
    x: x ?? rng.range(30, VIEW_W - 30),
    y: y ?? rng.range(-40, -10),
    vx: rng.range(-14, 14),
    vy: rng.range(SHARD.driftMin, SHARD.driftMax) * (1 + wave * 0.03),
    radius: SHARD.radius,
    hot,
    value: hot ? SHARD.hotValue : SHARD.baseValue,
    phase: rng.range(0, Math.PI * 2),
    bob: rng.range(0.8, 1.4),
  };
}

export function updateShard(s, dt, player, time) {
  // Magnet power-up (or a short pickup radius) pulls shards in.
  const dx = player.x - s.x;
  const dy = player.y - s.y;
  const d = Math.hypot(dx, dy);
  if (player.magnetTimer > 0 && d < SHARD.magnetRadius && d > 1) {
    s.vx += (dx / d) * SHARD.magnetPull * dt;
    s.vy += (dy / d) * SHARD.magnetPull * dt;
  }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.phase += dt * 3 * s.bob;
  void time;
}

// ------------------------------------------------------------------ rock

export function makeRock(rng, wave, x, y, radius, small) {
  const r = radius ?? rng.range(ROCK.radiusMin, ROCK.radiusMax);
  const speedMul = 1 + (wave - 1) * 0.09;
  return {
    kind: 'rock',
    x: x ?? rng.range(30, VIEW_W - 30),
    y: y ?? rng.range(-80, -30),
    vx: rng.range(-26, 26),
    vy: rng.range(ROCK.speedMin, ROCK.speedMax) * speedMul,
    radius: r,
    small: Boolean(small),
    hp: small ? ROCK.hpSmall : ROCK.hpBig,
    rot: rng.range(0, Math.PI * 2),
    rotV: rng.range(-1.2, 1.2),
    // Irregular outline, fixed per rock so it keeps its shape.
    verts: Array.from({ length: 9 }, () => rng.range(0.72, 1.12)),
  };
}

export function updateRock(r, dt) {
  r.x += r.vx * dt;
  r.y += r.vy * dt;
  r.rot += r.rotV * dt;
}

// ----------------------------------------------------------------- drone

export function makeDrone(rng, wave) {
  const fromLeft = rng.chance(0.5);
  return {
    kind: 'drone',
    x: fromLeft ? -30 : VIEW_W + 30,
    y: rng.range(60, VIEW_H * 0.45),
    vx: 0, vy: 0,
    radius: DRONE.radius,
    hp: DRONE.hp,
    fireTimer: rng.range(1.2, DRONE.fireInterval),
    strafeDir: rng.chance(0.5) ? 1 : -1,
    strafeTimer: rng.range(1.5, 3),
    phase: rng.range(0, Math.PI * 2),
  };
}

export function updateDrone(d, dt, player, rng) {
  d.phase += dt * 4;
  d.strafeTimer -= dt;
  if (d.strafeTimer <= 0) {
    d.strafeDir *= -1;
    d.strafeTimer = rng.range(1.5, 3);
  }
  // Chase the player slowly, strafe sideways while doing it.
  const dx = player.x - d.x;
  const dy = player.y - d.y;
  const dist = Math.hypot(dx, dy) || 1;
  const chase = DRONE.chaseSpeed;
  d.vx = (dx / dist) * chase + -dy / dist * DRONE.strafeSpeed * 0.4 * d.strafeDir;
  d.vy = (dy / dist) * chase + dx / dist * DRONE.strafeSpeed * 0.4 * d.strafeDir;
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.x = Math.max(20, Math.min(VIEW_W - 20, d.x));
  d.y = Math.max(40, Math.min(VIEW_H - 20, d.y));
  d.fireTimer -= dt;
}

// ------------------------------------------------------------------ mine

export function makeMine(rng, wave) {
  void wave;
  return {
    kind: 'mine',
    x: rng.range(40, VIEW_W - 40),
    y: rng.range(-30, -10),
    vx: rng.range(-10, 10),
    vy: rng.range(24, 44),
    radius: MINE.radius,
    phase: rng.range(0, Math.PI * 2),
    armed: false,
    armTimer: MINE.armSeconds,
    fuse: 0, // counts down once triggered
    triggered: false,
  };
}

export function updateMine(m, dt, player) {
  m.phase += dt * 5;
  if (!m.armed) {
    m.armTimer -= dt;
    if (m.armTimer <= 0) m.armed = true;
  }
  if (m.armed && !m.triggered) {
    const d = Math.hypot(player.x - m.x, player.y - m.y);
    if (d < MINE.triggerRadius) {
      m.triggered = true;
      m.fuse = MINE.fuseSeconds;
    }
  }
  if (m.triggered) m.fuse -= dt;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
}

// --------------------------------------------------------------- power-up

const POWERUP_KINDS = ['shield', 'magnet', 'bomb'];

export function makePowerup(rng, kind, x, y) {
  return {
    kind: 'powerup',
    ptype: kind ?? rng.pick(POWERUP_KINDS),
    x: x ?? rng.range(40, VIEW_W - 40),
    y: y ?? rng.range(-30, -10),
    vx: 0,
    vy: POWERUP.fallSpeed,
    radius: POWERUP.radius,
    phase: rng.range(0, Math.PI * 2),
  };
}

// ---------------------------------------------------------------- bullets

export function makeBolt(x, y, angle) {
  return {
    kind: 'bolt',
    x, y,
    vx: Math.cos(angle) * PLAYER.boltSpeed,
    vy: Math.sin(angle) * PLAYER.boltSpeed,
    radius: 4,
    life: 1.1,
  };
}

export function makeOrb(x, y, angle) {
  return {
    kind: 'orb',
    x, y,
    vx: Math.cos(angle) * DRONE.orbSpeed,
    vy: Math.sin(angle) * DRONE.orbSpeed,
    radius: DRONE.orbRadius,
    life: 5,
  };
}

export function updateBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.life -= dt;
}

export function offScreen(e, margin = 80) {
  return (
    e.x < -margin || e.x > VIEW_W + margin ||
    e.y < -margin || e.y > VIEW_H + margin
  );
}
