// VOID HARVEST — tuning constants. One place for every number the game
// balances on, so a wave can be retuned without touching the logic.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLORS = {
  bgDeep: '#04060f',
  bgMid: '#0a1230',
  cyan: '#35f0ff',
  magenta: '#ff3d81',
  gold: '#ffd23d',
  green: '#7dff5e',
  orange: '#ff9a3d',
  red: '#ff4d4d',
  violet: '#b78bff',
  white: '#eef6ff',
  dim: '#8fa3c8',
};

// The player skiff.
export const PLAYER = {
  radius: 15,
  accel: 2600, // px/s^2 toward the pointer / keys
  maxSpeed: 430,
  drag: 3.2, // exponential velocity damping per second
  fireCooldown: 0.16, // seconds between bolts
  boltSpeed: 760,
  boltDamage: 1,
  startHull: 3,
  startBombs: 2,
  invulnSeconds: 2.0, // after a hit
  trailLength: 14,
};

// Shards are the score. A shard collected within COMBO_WINDOW seconds of
// the previous one raises the multiplier by one step, up to MAX_MULT.
export const SHARD = {
  radius: 9,
  baseValue: 50,
  hotValue: 150, // "hot" shards spawn beside hazards: risk pays
  comboWindow: 2.5,
  maxMult: 8,
  driftMin: 26,
  driftMax: 70,
  magnetRadius: 190,
  magnetPull: 620,
};

// Rocks drift down and split when shot. Small rocks are worth points too.
export const ROCK = {
  radiusMin: 20,
  radiusMax: 46,
  smallRadius: 13,
  speedMin: 34,
  speedMax: 92,
  hpBig: 2,
  hpSmall: 1,
  scoreBig: 40,
  scoreSmall: 25,
  splitCount: 2,
};

// Hunter drones arrive from wave 2. They chase slowly and spit slow orbs.
export const DRONE = {
  radius: 17,
  hp: 3,
  chaseSpeed: 118,
  strafeSpeed: 150,
  fireInterval: 2.4,
  orbSpeed: 170,
  orbRadius: 6,
  score: 200,
};

// Mines arrive from wave 3. They pulse, then detonate when the player
// comes close. The flashing ring is the telegraph: a death always warns.
export const MINE = {
  radius: 13,
  triggerRadius: 110,
  blastRadius: 96,
  armSeconds: 1.1,
  fuseSeconds: 0.75,
  score: 120, // shooting a mine before it arms pays
};

// Power-ups drift down slowly and are picked up on touch.
export const POWERUP = {
  radius: 13,
  fallSpeed: 42,
  shieldSeconds: 0, // shield lasts until it absorbs one hit
  magnetSeconds: 9,
};

// Bombs clear the field. One bomb per press, limited stock.
export const BOMB = {
  maxStock: 3,
  rockScore: 25, // each rock cleared by a bomb still pays a little
  shockwaveMs: 420,
};

// A wave ends when its shard quota is collected. The quota grows slowly;
// the hazard rates grow faster, so later waves are about survival, not
// farming. Intermission between waves is a breather with a bonus tally.
export const WAVE = {
  quotaBase: 12,
  quotaPerWave: 4,
  intermissionSeconds: 3.0,
  waveClearBonus: 100, // times the wave number
  hullBonus: 250, // per hull heart still held at wave clear
  shardSpawnMin: 0.55, // seconds between shard spawns (wave 1)
  shardSpawnFloor: 0.22,
  rockSpawnMin: 1.5,
  rockSpawnFloor: 0.55,
  droneSpawnMin: 3.4, // from wave 2
  mineSpawnMin: 4.2, // from wave 3
  powerupEverySeconds: 16,
  speedGrowthPerWave: 0.09, // hazard speed multiplier per wave
  densityGrowthPerWave: 0.11, // spawn-rate multiplier per wave
};

// Presentation.
export const FX = {
  maxParticles: 700,
  shakeDecay: 6.0,
  shakeOnHit: 14,
  shakeOnBomb: 22,
  floatTextRise: 46,
  starLayers: 3,
};
