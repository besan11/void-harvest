// VOID HARVEST — the rules. The world owns every entity array, the score,
// the combo, the wave state and the statistics the game-over screen shows.
// Rendering and input live elsewhere; this file only decides what happens.

import {
  BOMB, COLORS, DRONE, MINE, POWERUP, ROCK, SHARD, VIEW_H, VIEW_W, WAVE,
} from './config.js';
import {
  makeBolt, makeDrone, makeMine, makeOrb, makePlayer, makePowerup,
  makeRock, makeShard, offScreen, steerPlayer, updateBullet, updateDrone,
  updateMine, updateRock, updateShard,
} from './entities.js';
import { makeRng } from './random.js';

export class World {
  constructor(seed) {
    this.rng = makeRng(seed);
    this.time = 0;
    this.reset();
  }

  reset() {
    this.player = makePlayer(VIEW_W / 2, VIEW_H * 0.72);
    this.shards = [];
    this.rocks = [];
    this.drones = [];
    this.mines = [];
    this.powerups = [];
    this.bolts = [];
    this.orbs = [];
    this.score = 0;
    this.wave = 1;
    this.waveState = 'active'; // 'active' | 'clear' | 'intro'
    this.waveTimer = 0; // intermission countdown
    this.collectedThisWave = 0;
    this.quota = this.quotaFor(1);
    this.comboMult = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.shardTimer = 0;
    this.rockTimer = 1.2;
    this.droneTimer = 4;
    this.mineTimer = 6;
    this.powerupTimer = WAVE.powerupEverySeconds;
    this.bonusText = null; // wave-clear bonus breakdown for the banner
    this.lastDeathCause = null;
    this.stats = {
      shardsCollected: 0,
      hotCollected: 0,
      rocksDestroyed: 0,
      dronesDestroyed: 0,
      minesShot: 0,
      shotsFired: 0,
      shotsHit: 0,
      bombsUsed: 0,
      wavesCleared: 0,
    };
    this.events = []; // one-frame notices for the renderer ("WAVE 2", ...)
  }

  quotaFor(wave) {
    return WAVE.quotaBase + (wave - 1) * WAVE.quotaPerWave;
  }

  // Spawn-rate multipliers: hazards arrive faster every wave.
  densityMul() {
    return 1 + (this.wave - 1) * WAVE.densityGrowthPerWave;
  }

  shardInterval() {
    return Math.max(WAVE.shardSpawnFloor, WAVE.shardSpawnMin / this.densityMul());
  }

  rockInterval() {
    return Math.max(WAVE.rockSpawnFloor, WAVE.rockSpawnMin / this.densityMul());
  }

  // -- scoring ----------------------------------------------------------

  addScore(base, x, y, label) {
    const gained = base * this.comboMult;
    this.score += gained;
    return gained;
  }

  // Called on every shard pickup. Returns the points gained.
  collectShard(s, particles) {
    this.stats.shardsCollected++;
    if (s.hot) this.stats.hotCollected++;
    this.collectedThisWave++;
    // Chain: a pickup inside the window raises the multiplier one step.
    if (this.comboTimer > 0) {
      this.comboMult = Math.min(SHARD.maxMult, this.comboMult + 1);
    } else {
      this.comboMult = 1;
    }
    this.comboTimer = SHARD.comboWindow;
    this.bestCombo = Math.max(this.bestCombo, this.comboMult);
    const gained = this.addScore(s.value, s.x, s.y);
    const label = s.hot ? `+${gained} HOT` : `+${gained}`;
    particles.floatText(s.x, s.y - 14, label, s.hot ? COLORS.gold : COLORS.cyan, s.hot ? 22 : 17);
    particles.burst(s.x, s.y, s.hot ? COLORS.gold : COLORS.cyan, s.hot ? 14 : 8, 160, 0.5, 2.6);
    return gained;
  }

  // -- damage -----------------------------------------------------------

  damagePlayer(cause, particles, sound) {
    const p = this.player;
    if (!p.alive || p.invulnTimer > 0) return false;
    if (p.shield) {
      p.shield = false;
      p.invulnTimer = 1.2;
      particles.ring(p.x, p.y, COLORS.violet, 90, 0.5);
      particles.floatText(p.x, p.y - 30, 'SHIELD DOWN', COLORS.violet, 18);
      sound.hurt();
      return true; // hit absorbed, hull kept
    }
    p.hull--;
    p.invulnTimer = 2.0;
    this.comboMult = 1;
    this.comboTimer = 0;
    this.lastDeathCause = cause;
    particles.burst(p.x, p.y, COLORS.red, 26, 320, 0.8, 3.4);
    particles.smoke(p.x, p.y, COLORS.orange, 10, 90, 1.0);
    particles.ring(p.x, p.y, COLORS.red, 120, 0.5);
    sound.hurt();
    if (p.hull <= 0) {
      p.alive = false;
      particles.burst(p.x, p.y, COLORS.cyan, 60, 420, 1.2, 4);
      particles.burst(p.x, p.y, COLORS.white, 30, 260, 1.0, 3);
      particles.ring(p.x, p.y, COLORS.cyan, 260, 0.8);
      sound.explode(true);
    }
    return true;
  }

  // -- bombs ------------------------------------------------------------

  useBomb(particles, sound) {
    const p = this.player;
    if (!p.alive || p.bombs <= 0) return false;
    p.bombs--;
    this.stats.bombsUsed++;
    let cleared = 0;
    for (const r of this.rocks) {
      this.score += BOMB.rockScore;
      particles.burst(r.x, r.y, COLORS.orange, 6, 140, 0.5, 2.4);
      cleared++;
    }
    for (const d of this.drones) {
      this.score += DRONE.score;
      particles.burst(d.x, d.y, COLORS.magenta, 10, 180, 0.6, 2.6);
      cleared++;
    }
    for (const m of this.mines) {
      this.score += MINE.score;
      particles.burst(m.x, m.y, COLORS.red, 8, 160, 0.5, 2.4);
      cleared++;
    }
    this.stats.rocksDestroyed += this.rocks.length;
    this.rocks.length = 0;
    this.drones.length = 0;
    this.mines.length = 0;
    this.orbs.length = 0;
    particles.ring(p.x, p.y, COLORS.white, 560, 0.7);
    particles.ring(p.x, p.y, COLORS.cyan, 380, 0.55);
    particles.floatText(p.x, p.y - 44, cleared > 0 ? `BOMB +${cleared * BOMB.rockScore}` : 'BOMB', COLORS.white, 22);
    sound.bomb();
    return true;
  }

  // -- waves ------------------------------------------------------------

  startWave(n) {
    this.wave = n;
    this.quota = this.quotaFor(n);
    this.collectedThisWave = 0;
    this.waveState = 'active';
    this.events.push({ text: `WAVE ${n}`, sub: n === 1 ? 'COLLECT SHARDS — DODGE THE ROCKS' : this.waveHint(n) });
  }

  waveHint(n) {
    if (n === 2) return 'HUNTER DRONES INBOUND';
    if (n === 3) return 'MINES IN THE FIELD — WATCH THE RINGS';
    if (n === 5) return 'THE BELT IS ANGRY NOW';
    return `QUOTA: ${this.quota} SHARDS`;
  }

  clearWave(particles, sound) {
    const bonus = WAVE.waveClearBonus * this.wave + WAVE.hullBonus * this.player.hull;
    this.score += bonus;
    this.stats.wavesCleared++;
    this.waveState = 'clear';
    this.waveTimer = WAVE.intermissionSeconds;
    this.bonusText = `WAVE ${this.wave} CLEAR  +${bonus}`;
    particles.ring(this.player.x, this.player.y, COLORS.green, 300, 0.8);
    sound.waveClear();
    this.events.push({ text: `WAVE ${this.wave} CLEAR`, sub: `BONUS +${bonus}` });
  }

  // -- spawning ---------------------------------------------------------

  spawnAmbient(n) {
    // Decorative drift for the title screen: no scoring, no danger.
    for (let i = 0; i < n; i++) {
      if (this.rng.chance(0.55)) this.shards.push(makeShard(this.rng, 1));
      else this.rocks.push(makeRock(this.rng, 1));
    }
  }

  // -- update -----------------------------------------------------------

  update(dt, input, particles, sound) {
    this.time += dt;
    const p = this.player;
    if (!p.alive) return;

    // Timers.
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboMult = 1;
    }
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.magnetTimer > 0) p.magnetTimer -= dt;
    if (p.fireTimer > 0) p.fireTimer -= dt;

    // Steering: pointer wins when it moved last, keys win when held.
    const keyVec = input.steerVector();
    const target = input.usingMouse && input.mouseX !== null
      ? { x: input.mouseX, y: input.mouseY }
      : null;
    steerPlayer(p, dt, target, keyVec);

    // Auto-fire: bolts fly from the nose, always. Aiming is movement.
    if (p.fireTimer <= 0) {
      p.fireTimer = 0.16;
      this.bolts.push(makeBolt(p.x + Math.cos(p.angle) * 20, p.y + Math.sin(p.angle) * 20, p.angle));
      this.stats.shotsFired++;
      sound.shoot();
    }

    // Bomb on Space or click.
    if (input.pressed(' ') || input.mouseClicked) {
      this.useBomb(particles, sound);
    }

    // Engine exhaust.
    if (Math.hypot(p.vx, p.vy) > 60) {
      const back = p.angle + Math.PI;
      particles.exhaust(
        p.x + Math.cos(back) * 18, p.y + Math.sin(back) * 18,
        -p.vx * 0.2, -p.vy * 0.2,
        this.rng.chance(0.5) ? COLORS.cyan : COLORS.orange,
      );
    }

    if (this.waveState === 'clear') {
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) this.startWave(this.wave + 1);
    } else {
      this.spawnStep(dt);
    }

    this.updateEntities(dt, particles, sound);
    this.collide(particles, sound);

    // Wave quota met: clear it.
    if (this.waveState === 'active' && this.collectedThisWave >= this.quota) {
      this.clearWave(particles, sound);
    }
  }

  spawnStep(dt) {
    this.shardTimer -= dt;
    if (this.shardTimer <= 0) {
      this.shardTimer = this.shardInterval();
      this.shards.push(makeShard(this.rng, this.wave));
      // Hot shards spawn beside a rock: the risk is visible.
      if (this.rng.chance(0.3) && this.rocks.length > 0) {
        const rock = this.rocks[Math.floor(this.rng.next() * this.rocks.length)];
        const hot = makeShard(this.rng, this.wave, rock.x + this.rng.range(-70, 70), rock.y + this.rng.range(20, 70));
        hot.hot = true;
        hot.value = SHARD.hotValue;
        this.shards.push(hot);
      }
    }
    this.rockTimer -= dt;
    if (this.rockTimer <= 0) {
      this.rockTimer = this.rockInterval();
      this.rocks.push(makeRock(this.rng, this.wave));
    }
    if (this.wave >= 2) {
      this.droneTimer -= dt;
      if (this.droneTimer <= 0) {
        this.droneTimer = WAVE.droneSpawnMin / this.densityMul();
        if (this.drones.length < 2 + this.wave) this.drones.push(makeDrone(this.rng, this.wave));
      }
    }
    if (this.wave >= 3) {
      this.mineTimer -= dt;
      if (this.mineTimer <= 0) {
        this.mineTimer = WAVE.mineSpawnMin / this.densityMul();
        if (this.mines.length < 1 + Math.floor(this.wave / 2)) this.mines.push(makeMine(this.rng, this.wave));
      }
    }
    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0) {
      this.powerupTimer = WAVE.powerupEverySeconds;
      this.powerups.push(makePowerup(this.rng));
    }
  }

  updateEntities(dt, particles, sound) {
    const p = this.player;
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      updateShard(s, dt, p, this.time);
      if (s.y > VIEW_H + 40) this.shards.splice(i, 1);
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      updateRock(r, dt);
      if (offScreen(r, 120)) this.rocks.splice(i, 1);
    }
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      updateDrone(d, dt, p, this.rng);
      if (d.fireTimer <= 0) {
        d.fireTimer = DRONE.fireInterval;
        const a = Math.atan2(p.y - d.y, p.x - d.x);
        this.orbs.push(makeOrb(d.x, d.y, a));
        sound.shoot();
      }
      if (offScreen(d, 140)) this.drones.splice(i, 1);
    }
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      updateMine(m, dt, p);
      if (m.triggered && m.fuse <= 0) {
        // Detonation: hurts only inside the blast ring.
        particles.burst(m.x, m.y, COLORS.red, 34, 380, 0.9, 3.6);
        particles.ring(m.x, m.y, COLORS.red, MINE.blastRadius, 0.6);
        particles.smoke(m.x, m.y, COLORS.orange, 8, 70, 1.1);
        sound.explode(false);
        const dist = Math.hypot(p.x - m.x, p.y - m.y);
        if (dist < MINE.blastRadius + p.radius) {
          this.damagePlayer('MINE BLAST', particles, sound);
        }
        this.mines.splice(i, 1);
      } else if (offScreen(m, 120)) {
        this.mines.splice(i, 1);
      }
    }
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const u = this.powerups[i];
      u.y += u.vy * dt;
      u.phase += dt * 3;
      if (u.y > VIEW_H + 30) this.powerups.splice(i, 1);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      updateBullet(b, dt);
      if (b.life <= 0 || offScreen(b, 40)) this.bolts.splice(i, 1);
    }
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      updateBullet(o, dt);
      if (o.life <= 0 || offScreen(o, 40)) this.orbs.splice(i, 1);
    }
  }

  // -- collisions -------------------------------------------------------

  collide(particles, sound) {
    const p = this.player;
    // Shards: touch to collect.
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < p.radius + s.radius + 6) {
        this.collectShard(s, particles);
        if (s.hot) sound.hotPickup();
        else sound.pickup(this.comboMult);
        this.shards.splice(i, 1);
      }
    }
    // Power-ups.
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const u = this.powerups[i];
      const d = Math.hypot(p.x - u.x, p.y - u.y);
      if (d < p.radius + u.radius + 6) {
        this.applyPowerup(u, particles, sound);
        this.powerups.splice(i, 1);
      }
    }
    // Bolts vs rocks / drones / mines.
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      let consumed = false;
      for (let j = this.rocks.length - 1; j >= 0; j--) {
        const r = this.rocks[j];
        if (Math.hypot(b.x - r.x, b.y - r.y) < b.radius + r.radius) {
          consumed = true;
          this.stats.shotsHit++;
          this.hitRock(j, particles, sound);
          break;
        }
      }
      if (!consumed) {
        for (let j = this.drones.length - 1; j >= 0; j--) {
          const d = this.drones[j];
          if (Math.hypot(b.x - d.x, b.y - d.y) < b.radius + d.radius) {
            consumed = true;
            this.stats.shotsHit++;
            d.hp--;
            particles.burst(b.x, b.y, COLORS.magenta, 8, 180, 0.4, 2.4);
            if (d.hp <= 0) {
              this.stats.dronesDestroyed++;
              const gained = DRONE.score * this.comboMult;
              this.score += gained;
              particles.floatText(d.x, d.y - 16, `+${gained}`, COLORS.magenta, 18);
              particles.burst(d.x, d.y, COLORS.magenta, 26, 300, 0.8, 3.2);
              sound.explode(false);
              this.drones.splice(j, 1);
            }
            break;
          }
        }
      }
      if (!consumed) {
        for (let j = this.mines.length - 1; j >= 0; j--) {
          const m = this.mines[j];
          if (Math.hypot(b.x - m.x, b.y - m.y) < b.radius + m.radius) {
            consumed = true;
            this.stats.shotsHit++;
            this.stats.minesShot++;
            const gained = MINE.score * this.comboMult;
            this.score += gained;
            particles.floatText(m.x, m.y - 16, `+${gained}`, COLORS.red, 18);
            particles.burst(m.x, m.y, COLORS.red, 22, 280, 0.7, 3);
            sound.explode(false);
            this.mines.splice(j, 1);
            break;
          }
        }
      }
      if (consumed) this.bolts.splice(i, 1);
    }
    // Rocks vs player.
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if (Math.hypot(p.x - r.x, p.y - r.y) < p.radius + r.radius - 4) {
        if (this.damagePlayer('ROCK IMPACT', particles, sound)) {
          // The rock that hit shatters too: every death has a visible cause.
          this.shatterRock(i, particles, sound, false);
        }
        break;
      }
    }
    // Drones vs player (ramming).
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      if (Math.hypot(p.x - d.x, p.y - d.y) < p.radius + d.radius - 2) {
        if (this.damagePlayer('DRONE RAM', particles, sound)) {
          this.drones.splice(i, 1);
          particles.burst(d.x, d.y, COLORS.magenta, 20, 260, 0.7, 3);
        }
        break;
      }
    }
    // Enemy orbs vs player.
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (Math.hypot(p.x - o.x, p.y - o.y) < p.radius + o.radius) {
        if (this.damagePlayer('DRONE ORB', particles, sound)) {
          this.orbs.splice(i, 1);
        }
        break;
      }
    }
  }

  hitRock(index, particles, sound) {
    const r = this.rocks[index];
    r.hp--;
    particles.burst(r.x, r.y, COLORS.orange, 6, 150, 0.4, 2.2);
    if (r.hp > 0) return;
    this.shatterRock(index, particles, sound, true);
  }

  shatterRock(index, particles, sound, award) {
    const r = this.rocks[index];
    this.rocks.splice(index, 1);
    this.stats.rocksDestroyed++;
    if (award) {
      const value = r.small ? ROCK.scoreSmall : ROCK.scoreBig;
      const gained = value * this.comboMult;
      this.score += gained;
      particles.floatText(r.x, r.y - 14, `+${gained}`, COLORS.orange, 16);
    }
    particles.burst(r.x, r.y, COLORS.orange, r.small ? 12 : 22, 260, 0.7, 3);
    particles.smoke(r.x, r.y, '#6b5a8a', 5, 60, 0.9);
    sound.explode(r.small ? false : true);
    // Big rocks split into two small ones that keep flying.
    if (!r.small) {
      for (let k = 0; k < ROCK.splitCount; k++) {
        const small = makeRock(this.rng, this.wave, r.x, r.y, ROCK.smallRadius, true);
        small.vx = this.rng.range(-140, 140);
        small.vy = this.rng.range(30, 130);
        this.rocks.push(small);
      }
    }
  }

  applyPowerup(u, particles, sound) {
    const p = this.player;
    if (u.ptype === 'shield') {
      p.shield = true;
      particles.floatText(p.x, p.y - 30, 'SHIELD UP', COLORS.violet, 18);
    } else if (u.ptype === 'magnet') {
      p.magnetTimer = POWERUP.magnetSeconds;
      particles.floatText(p.x, p.y - 30, 'MAGNET 9s', COLORS.green, 18);
    } else if (u.ptype === 'bomb') {
      p.bombs = Math.min(BOMB.maxStock, p.bombs + 1);
      particles.floatText(p.x, p.y - 30, 'BOMB +1', COLORS.white, 18);
    }
    particles.ring(p.x, p.y, COLORS.green, 80, 0.45);
    sound.powerup();
  }
}
