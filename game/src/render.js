// VOID HARVEST — everything the eye sees. Canvas 2D, no images, no fonts
// to load: every sprite is a path drawn from code, so the game is one
// self-contained bundle. The HUD is drawn in-canvas so a screenshot always
// shows the same complete arcade frame the player sees.

import { COLORS, DRONE, FX, MINE, SHARD, VIEW_H, VIEW_W } from './config.js';
import { makeRng } from './random.js';

// ---------------------------------------------------------------- stars

// Three parallax layers, generated once from a seed. The layer drifts at
// different speeds, so the field feels deep even when the ship is still.
export function makeStarfield(seed) {
  const rng = makeRng(seed);
  const layers = [];
  const counts = [90, 60, 36];
  for (let layer = 0; layer < FX.starLayers; layer++) {
    const stars = [];
    for (let i = 0; i < counts[layer]; i++) {
      stars.push({
        x: rng.range(0, VIEW_W),
        y: rng.range(0, VIEW_H),
        size: 0.6 + layer * 0.7 + rng.range(0, 0.8),
        twinkle: rng.range(0, Math.PI * 2),
        speed: 6 + layer * 14,
      });
    }
    layers.push(stars);
  }
  // A few soft nebula blobs, fixed positions, drawn as radial gradients.
  const nebulae = [
    { x: 220, y: 150, r: 300, color: 'rgba(64, 40, 140, 0.20)' },
    { x: 1060, y: 560, r: 340, color: 'rgba(16, 90, 120, 0.20)' },
    { x: 980, y: 110, r: 220, color: 'rgba(140, 30, 90, 0.14)' },
    { x: 180, y: 620, r: 240, color: 'rgba(20, 110, 70, 0.12)' },
  ];
  return { layers, nebulae };
}

export function drawBackground(ctx, starfield, time, scrollY) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, COLORS.bgDeep);
  g.addColorStop(0.55, COLORS.bgMid);
  g.addColorStop(1, COLORS.bgDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const n of starfield.nebulae) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
  }
  for (let layer = 0; layer < starfield.layers.length; layer++) {
    for (const s of starfield.layers[layer]) {
      const y = (s.y + scrollY * s.speed + time * s.speed * 0.2) % (VIEW_H + 4);
      const tw = 0.55 + 0.45 * Math.sin(time * 2 + s.twinkle);
      ctx.globalAlpha = tw * (0.35 + layer * 0.25);
      ctx.fillStyle = layer === 2 ? COLORS.white : COLORS.dim;
      ctx.fillRect(s.x, y - 2, s.size, s.size);
    }
  }
  ctx.globalAlpha = 1;
}

// -------------------------------------------------------------- entities

function drawShip(ctx, p, time) {
  // Engine ribbon: the recent nose positions, fading behind the ship.
  ctx.save();
  for (let i = 0; i < p.trail.length; i++) {
    const t = p.trail[i];
    const f = 1 - i / p.trail.length;
    ctx.globalAlpha = f * 0.35;
    ctx.fillStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 1 + f * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.save();
  ctx.translate(p.x, p.y);
  // Blink while invulnerable: the player always knows they are safe.
  if (p.invulnTimer > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame: two flickering triangles behind the nose.
  const flameLen = 16 + Math.sin(p.flame) * 6 + Math.hypot(p.vx, p.vy) * 0.02;
  ctx.rotate(p.angle);
  ctx.fillStyle = COLORS.orange;
  ctx.beginPath();
  ctx.moveTo(-14, -5);
  ctx.lineTo(-14 - flameLen, 0);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.gold;
  ctx.beginPath();
  ctx.moveTo(-14, -3);
  ctx.lineTo(-14 - flameLen * 0.55, 0);
  ctx.lineTo(-14, 3);
  ctx.closePath();
  ctx.fill();
  // Hull: a swept dart with a bright spine and a glowing cockpit.
  ctx.fillStyle = '#1b2b52';
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-12, -13);
  ctx.lineTo(-7, -4);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLORS.cyan;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.arc(7, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Shield ring, drawn unrotated around the ship.
  if (p.shield) {
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 5);
    ctx.strokeStyle = COLORS.violet;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Magnet radius hint, faint, only while the magnet runs.
  if (p.magnetTimer > 0) {
    ctx.save();
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = COLORS.green;
    ctx.beginPath();
    ctx.arc(p.x, p.y, SHARD.magnetRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawShard(ctx, s, time) {
  const pulse = 0.75 + 0.25 * Math.sin(s.phase);
  const color = s.hot ? COLORS.gold : COLORS.cyan;
  ctx.save();
  ctx.translate(s.x, s.y + Math.sin(s.phase * 0.5) * 2);
  ctx.rotate(s.phase * 0.4);
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14 * pulse;
  ctx.fillStyle = color;
  const r = s.radius * (s.hot ? 1.15 : 1);
  // A diamond shard with a bright core: readable at a glance, even small.
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.45);
  ctx.lineTo(r * 0.32, 0);
  ctx.lineTo(0, r * 0.45);
  ctx.lineTo(-r * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (s.hot) {
    ctx.save();
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 6);
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawRock(ctx, r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.fillStyle = r.small ? '#4a3f66' : '#3a3049';
  ctx.strokeStyle = r.small ? '#8a7bb8' : '#a08fd0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const n = r.verts.length;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r.radius * r.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cracks: two lines across the face, brighter on a damaged rock.
  ctx.strokeStyle = r.hp === 1 && !r.small ? COLORS.orange : '#5a4f78';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r.radius * 0.5, -r.radius * 0.2);
  ctx.lineTo(r.radius * 0.1, r.radius * 0.3);
  ctx.lineTo(r.radius * 0.5, -r.radius * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawDrone(ctx, d, time) {
  ctx.save();
  ctx.translate(d.x, d.y);
  const blink = 0.6 + 0.4 * Math.sin(d.phase);
  ctx.fillStyle = '#2a0e22';
  ctx.strokeStyle = COLORS.magenta;
  ctx.lineWidth = 2;
  // A tri-blade hunter: three fins and a hot eye.
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, -6);
    ctx.lineTo(20, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.magenta;
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.white;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health pips above a damaged drone.
  if (d.hp < DRONE.hp) {
    ctx.save();
    ctx.fillStyle = COLORS.magenta;
    for (let i = 0; i < d.hp; i++) {
      ctx.fillRect(d.x - 12 + i * 9, d.y - d.radius - 12, 7, 3);
    }
    ctx.restore();
  }
}

function drawMine(ctx, m, time) {
  ctx.save();
  ctx.translate(m.x, m.y);
  const armed = m.armed;
  const flash = m.triggered
    ? (Math.floor(time * 16) % 2 === 0 ? 1 : 0.25)
    : 0.55 + 0.35 * Math.sin(m.phase);
  ctx.globalAlpha = flash;
  ctx.fillStyle = '#1c0d0d';
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Spikes.
  ctx.strokeStyle = COLORS.red;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + m.phase * 0.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * m.radius, Math.sin(a) * m.radius);
    ctx.lineTo(Math.cos(a) * (m.radius + 6), Math.sin(a) * (m.radius + 6));
    ctx.stroke();
  }
  ctx.fillStyle = COLORS.red;
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Trigger ring: the blast radius, drawn faintly once armed, so the
  // player can read the danger zone before it goes off.
  if (armed) {
    ctx.save();
    ctx.globalAlpha = m.triggered ? 0.5 : 0.14;
    ctx.strokeStyle = COLORS.red;
    ctx.lineWidth = m.triggered ? 2.5 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(m.x, m.y, MINE.blastRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPowerup(ctx, u, time) {
  const bob = Math.sin(u.phase) * 3;
  const color = u.ptype === 'shield' ? COLORS.violet : u.ptype === 'magnet' ? COLORS.green : COLORS.white;
  ctx.save();
  ctx.translate(u.x, u.y + bob);
  ctx.globalAlpha = 0.9;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#0d1526';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, u.radius + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyph = u.ptype === 'shield' ? 'S' : u.ptype === 'magnet' ? 'M' : 'B';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
  void time;
}

export function drawWorld(ctx, world, starfield, time, scrollY) {
  drawBackground(ctx, starfield, time, scrollY);
  for (const s of world.shards) drawShard(ctx, s, time);
  for (const u of world.powerups) drawPowerup(ctx, u, time);
  for (const m of world.mines) drawMine(ctx, m, time);
  for (const r of world.rocks) drawRock(ctx, r);
  for (const d of world.drones) drawDrone(ctx, d, time);
  // Bolts: bright cyan streaks.
  ctx.save();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (const b of world.bolts) {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // Enemy orbs: magenta glow dots.
  ctx.fillStyle = COLORS.magenta;
  for (const o of world.orbs) {
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (world.player.alive) drawShip(ctx, world.player, time);
}

// ------------------------------------------------------------------- HUD

function pad(n, width) {
  return String(n).padStart(width, '0');
}

// The arcade frame, always on screen during play: score big at the top
// centre, wave at the top left with its quota progress, hull hearts and
// bombs at the top right, the combo meter under the score.
export function drawHUD(ctx, world, time) {
  const p = world.player;
  ctx.save();
  ctx.textBaseline = 'middle';
  // Top bar backing: a translucent strip so the HUD reads over any field.
  ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, 64);
  ctx.fillStyle = 'rgba(53, 240, 255, 0.25)';
  ctx.fillRect(0, 64, VIEW_W, 1);

  // Left: wave + quota.
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.cyan;
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${pad(world.wave, 2)}`, 20, 24);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `SHARDS ${Math.min(world.collectedThisWave, world.quota)}/${world.quota}`,
    20, 48,
  );
  // Quota pips under the wave label.
  const pipW = 10;
  const pipGap = 4;
  for (let i = 0; i < world.quota; i++) {
    ctx.fillStyle = i < world.collectedThisWave ? COLORS.cyan : 'rgba(143,163,200,0.35)';
    ctx.fillRect(20 + i * (pipW + pipGap), 56, pipW, 4);
  }

  // Centre: the score, biggest text on the screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 34px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 12;
  ctx.fillText(pad(world.score, 6), VIEW_W / 2, 26);
  ctx.shadowBlur = 0;
  // Combo meter under the score: the multiplier and its shrinking timer.
  if (world.comboMult > 1) {
    const frac = Math.max(0, world.comboTimer / 2.5);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${world.comboMult}`, VIEW_W / 2, 52);
    ctx.fillStyle = 'rgba(255, 210, 61, 0.3)';
    ctx.fillRect(VIEW_W / 2 - 60, 60, 120, 3);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(VIEW_W / 2 - 60, 60, 120 * frac, 3);
  } else {
    ctx.fillStyle = COLORS.dim;
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('CHAIN SHARDS TO RAISE THE COMBO', VIEW_W / 2, 52);
  }

  // Right: hull hearts + bombs, then one status line per active effect,
  // stacked downward so they never print over each other.
  ctx.textAlign = 'right';
  for (let i = 0; i < p.maxHull; i++) {
    const x = VIEW_W - 24 - i * 30;
    const y = 22;
    ctx.fillStyle = i < p.hull ? COLORS.red : 'rgba(143,163,200,0.3)';
    ctx.beginPath();
    ctx.moveTo(x, y + 7);
    ctx.bezierCurveTo(x - 9, y - 2, x - 5, y - 10, x, y - 4);
    ctx.bezierCurveTo(x + 5, y - 10, x + 9, y - 2, x, y + 7);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  let statusY = 48;
  ctx.fillText(`BOMBS ${p.bombs}`, VIEW_W - 20, statusY);
  if (p.shield) {
    statusY += 18;
    ctx.fillStyle = COLORS.violet;
    ctx.fillText('SHIELD', VIEW_W - 20, statusY);
  }
  if (p.magnetTimer > 0) {
    statusY += 18;
    ctx.fillStyle = COLORS.green;
    ctx.fillText(`MAGNET ${Math.ceil(p.magnetTimer)}s`, VIEW_W - 20, statusY);
  }
  ctx.restore();

  // Death-cause banner: one line, centre screen, fading. Every death
  // names its cause, so a loss is never mysterious.
  if (world.lastDeathCause && p.invulnTimer > 1.2 && p.alive) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (p.invulnTimer - 1.2) * 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.red;
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(world.lastDeathCause, VIEW_W / 2, VIEW_H - 90);
    ctx.restore();
  }
  void time;
}

// Wave banner: big centre text for a few seconds after each wave event.
export function drawBanner(ctx, event, age) {
  const alpha = age < 0.3 ? age / 0.3 : age > 2.2 ? Math.max(0, 1 - (age - 2.2) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 54px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 24;
  ctx.fillText(event.text, VIEW_W / 2, VIEW_H / 2 - 30);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(event.sub, VIEW_W / 2, VIEW_H / 2 + 18);
  ctx.restore();
}

// ------------------------------------------------------------ title screen

export function drawTitle(ctx, world, best, time) {
  ctx.save();
  ctx.textAlign = 'center';
  // Logo.
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 84px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 30;
  ctx.fillText('VOID HARVEST', VIEW_W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('SALVAGE THE BELT  •  CHAIN THE SHARDS  •  DODGE THE ROCKS', VIEW_W / 2, 232);
  // How to play, in three short lines.
  ctx.fillStyle = COLORS.white;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MOVE — mouse or WASD / arrows', VIEW_W / 2, 330);
  ctx.fillText('COLLECT shards — chain them fast for up to x8', VIEW_W / 2, 362);
  ctx.fillText('SHOOT — auto-fire  •  BOMB — Space or click (limited)', VIEW_W / 2, 394);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Hot gold shards pay triple — they hide beside the rocks.', VIEW_W / 2, 428);
  ctx.fillText('Hunter drones from wave 2. Mines from wave 3. 3 hulls. Good luck.', VIEW_W / 2, 452);
  // Best score.
  if (best > 0) {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`BEST  ${pad(best, 6)}`, VIEW_W / 2, 500);
  }
  // Blinking start prompt.
  const blink = 0.55 + 0.45 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 570);
  ctx.globalAlpha = 1;
  ctx.fillStyle = COLORS.dim;
  ctx.font = '14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('An original arcade game — art, sound and code made for this bounty. P pauses, M mutes.', VIEW_W / 2, 660);
  ctx.restore();
  void world;
}

// --------------------------------------------------------- game-over screen

export function drawGameOver(ctx, world, best, isNewBest) {
  const s = world.stats;
  const accuracy = s.shotsFired > 0 ? Math.round((s.shotsHit / s.shotsFired) * 100) : 0;
  ctx.save();
  // Dim the field behind the panel.
  ctx.fillStyle = 'rgba(4, 6, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.red;
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = COLORS.red;
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', VIEW_W / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${pad(world.score, 6)}`, VIEW_W / 2, 220);
  if (isNewBest) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('★ NEW BEST ★', VIEW_W / 2, 256);
  }
  // The run, in numbers.
  ctx.fillStyle = COLORS.dim;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  const rows = [
    `WAVE REACHED  ${world.wave}`,
    `SHARDS COLLECTED  ${s.shardsCollected}  (HOT ${s.hotCollected})`,
    `BEST COMBO  x${world.bestCombo}    ROCKS SHATTERED  ${s.rocksDestroyed}`,
    `DRONES DOWN  ${s.dronesDestroyed}    SHOT ACCURACY  ${accuracy}%`,
    `BEST SCORE  ${pad(best, 6)}`,
  ];
  rows.forEach((row, i) => {
    ctx.fillText(row, VIEW_W / 2, 310 + i * 32);
  });
  if (world.lastDeathCause) {
    ctx.fillStyle = COLORS.red;
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`LOST TO: ${world.lastDeathCause}`, VIEW_W / 2, 500);
  }
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK — INSTANT RESTART', VIEW_W / 2, 560);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('ENTER also restarts. Your best score is saved on this machine.', VIEW_W / 2, 596);
  ctx.restore();
}

// Pause overlay: one line, the game frozen behind it.
export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 15, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.white;
  ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.fillStyle = COLORS.dim;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('P or ESC to resume', VIEW_W / 2, VIEW_H / 2 + 32);
  ctx.restore();
}

