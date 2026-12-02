// Nova Drift — tuning and palette. One fixed logical field, 1280x720.
// All numbers here are the only place the game's feel is tuned.
export const FIELD_W = 1280;
export const FIELD_H = 720;
export const STEP = 1 / 60;

export const PALETTE = {
  bgTop: '#070b1e',
  bgBottom: '#12082b',
  grid: 'rgba(90, 140, 255, 0.10)',
  star: '#cfe4ff',
  nebulaA: 'rgba(120, 60, 220, 0.16)',
  nebulaB: 'rgba(20, 160, 200, 0.14)',
  player: '#5ef2ff',
  playerCore: '#ffffff',
  bullet: '#ffe95e',
  enemyBullet: '#ff5e7a',
  hud: '#eaf6ff',
  hudDim: '#8fb4d8',
  gold: '#ffd75e',
  danger: '#ff4d6d',
  panel: 'rgba(8, 14, 34, 0.88)',
  panelEdge: '#3d6fb8',
};

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.86, // per-step velocity retention when no thrust
  fireCooldown: 0.14,
  rapidCooldown: 0.07,
  bulletSpeed: 640,
  bulletRadius: 4,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnTime: 2.0,
  startLives: 3,
  startBombs: 1,
  maxBombs: 3,
};

export const ENEMIES = {
  drifter: { hp: 2, radius: 16, speed: 70, score: 100, color: '#ff8a5c', shape: 'diamond' },
  dart: { hp: 1, radius: 12, speed: 130, score: 150, color: '#ff5e7a', shape: 'arrow' },
  weaver: { hp: 3, radius: 15, speed: 85, score: 200, color: '#b78cff', shape: 'hex' },
  splitter: { hp: 3, radius: 20, speed: 55, score: 250, color: '#7dff8a', shape: 'blob' },
  orbiter: { hp: 2, radius: 13, speed: 110, score: 200, color: '#5ea8ff', shape: 'ring' },
  mini: { hp: 1, radius: 9, speed: 150, score: 50, color: '#a8ff7d', shape: 'tri' },
};

export const BOSS = {
  name: 'Star Maw',
  hp: 90,
  radius: 64,
  score: 5000,
  color: '#ff3d81',
  ringSpeed: 0.5,
};

// Wave n (1-based) spawns this many non-boss enemies, mixed by type.
export function waveComposition(n) {
  const total = 6 + n * 2;
  const types = ['drifter', 'drifter', 'dart', 'weaver'];
  if (n >= 2) types.push('dart', 'splitter');
  if (n >= 3) types.push('orbiter', 'weaver');
  if (n >= 4) types.push('splitter', 'dart', 'orbiter');
  const out = [];
  for (let i = 0; i < total; i++) out.push(types[i % types.length]);
  return out;
}

export function isBossWave(n) {
  return n % 5 === 0;
}

export const POWERUPS = {
  spread: { duration: 20, color: '#ffd75e', label: 'SPREAD' },
  rapid: { duration: 20, color: '#5ef2ff', label: 'RAPID' },
  shield: { duration: 0, color: '#7dff8a', label: 'SHIELD' },
  bomb: { duration: 0, color: '#ff8a5c', label: '+BOMB' },
  magnet: { duration: 15, color: '#b78cff', label: 'MAGNET' },
};

export const COMBO_WINDOW = 3.0; // seconds without a kill before the combo decays
export const BOMB_DAMAGE = 45;
export const DROP_CHANCE = 0.16;
export const WAVE_CLEAR_BONUS = 500;
export const BOSS_CLEAR_BONUS = 2500;
