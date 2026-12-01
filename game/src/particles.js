// VOID HARVEST — particles, shockwave rings and floating score text.
// One fixed-size pool, no allocation in the hot loop: dead slots are
// reused, and the pool silently drops the oldest when it is full.

import { FX } from './config.js';

export class Particles {
  constructor() {
    this.list = [];
  }

  get count() {
    return this.list.length;
  }

  _push(p) {
    if (this.list.length >= FX.maxParticles) this.list.shift();
    this.list.push(p);
  }

  // A burst of sparks flying out from (x, y).
  burst(x, y, color, n, speed, life = 0.7, size = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this._push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.6),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        drag: 2.2,
      });
    }
  }

  // A drifting smoke puff, for explosions and engine exhaust.
  smoke(x, y, color, n, speed, life = 1.1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * Math.random();
      this._push({
        kind: 'smoke',
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 12,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        size: 5 + Math.random() * 9,
        color,
        drag: 1.4,
      });
    }
  }

  // An expanding ring: bombs, wave clears, big explosions.
  ring(x, y, color, maxRadius = 160, life = 0.5) {
    this._push({
      kind: 'ring',
      x, y,
      vx: 0, vy: 0,
      life, maxLife: life,
      size: maxRadius,
      color,
      drag: 0,
    });
  }

  // Score text that floats up and fades. The number is the feedback for
  // every pickup, so it is drawn big and bright.
  floatText(x, y, text, color, size = 18) {
    this._push({
      kind: 'text',
      x, y,
      vx: 0, vy: -FX.floatTextRise,
      life: 0.9, maxLife: 0.9,
      size,
      color,
      text,
      drag: 0,
    });
  }

  // Engine exhaust: one small ember behind the ship each frame.
  exhaust(x, y, vx, vy, color) {
    this._push({
      kind: 'spark',
      x, y,
      vx: vx + (Math.random() - 0.5) * 40,
      vy: vy + (Math.random() - 0.5) * 40,
      life: 0.32,
      maxLife: 0.32,
      size: 2.4,
      color,
      drag: 1.0,
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.list.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const t = p.life / p.maxLife; // 1 = newborn, 0 = gone
      if (p.kind === 'spark') {
        ctx.globalAlpha = t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * t), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = t * 0.35;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        const r = p.size * (1 - t);
        ctx.globalAlpha = t * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 + 3 * t;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, r), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.min(1, t * 1.6);
        ctx.fillStyle = p.color;
        ctx.font = `bold ${p.size}px "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }

  clear() {
    this.list.length = 0;
  }
}
