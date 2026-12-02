// Nova Drift — simulation only. No drawing, no browser, no audio here.
// Fixed 1/60 s step. step() returns the event flags the shell turns into
// sound and announcements.
import {
  FIELD_W, FIELD_H, STEP, PLAYER, ENEMIES, BOSS, POWERUPS,
  COMBO_WINDOW, BOMB_DAMAGE, DROP_CHANCE, WAVE_CLEAR_BONUS,
  BOSS_CLEAR_BONUS, waveComposition, isBossWave,
} from './config.js';
import { mulberry32, pick, range } from './random.js';

export function comboMultiplier(combo) {
  return 1 + Math.min(7, Math.floor(combo / 4));
}

export function createWorld(seed) {
  const rng = mulberry32(seed || 1);
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: rng() * FIELD_W, y: rng() * FIELD_H,
      r: 0.5 + rng() * 1.6, tw: rng() * Math.PI * 2, sp: 0.5 + rng() * 2,
    });
  }
  const world = {
    rng, seed: seed || 1, time: 0, state: 'title',
    score: 0, hiScore: 0, combo: 0, comboTimer: 0, bestCombo: 0,
    kills: 0, wave: 0, lives: PLAYER.startLives, bombs: PLAYER.startBombs,
    shield: false, spreadT: 0, rapidT: 0, magnetT: 0,
    player: freshPlayer(),
    enemies: [], bullets: [], ebullets: [], powerups: [],
    particles: [], popups: [], boss: null,
    spawnQueue: [], spawnT: 0, waveState: 'idle', waveClearT: 0,
    banner: null, shake: 0, flash: 0, bossPatternT: 0, bossSummonT: 0,
    stars, announced: [],
  };
  return world;
}

function freshPlayer() {
  return {
    x: FIELD_W / 2, y: FIELD_H / 2 + 80, vx: 0, vy: 0,
    angle: -Math.PI / 2, fireCd: 0,
    dashT: 0, dashCd: 0, dashDirX: 0, dashDirY: -1, invulnT: 0,
  };
}

export function startGame(world) {
  world.state = 'play';
  world.score = 0; world.combo = 0; world.comboTimer = 0; world.bestCombo = 0;
  world.kills = 0; world.wave = 0;
  world.lives = PLAYER.startLives; world.bombs = PLAYER.startBombs;
  world.shield = false; world.spreadT = 0; world.rapidT = 0; world.magnetT = 0;
  world.player = freshPlayer();
  world.enemies = []; world.bullets = []; world.ebullets = []; world.powerups = [];
  world.particles = []; world.popups = []; world.boss = null;
  world.spawnQueue = []; world.waveState = 'idle';
  world.banner = null; world.shake = 0; world.flash = 0;
  world.announced = [];
  startWave(world, 1);
}

export function startWave(world, n) {
  world.wave = n;
  world.waveState = 'spawning';
  world.spawnQueue = waveComposition(n);
  world.spawnT = 0.4;
  world.banner = { text: `WAVE ${n}`, sub: isBossWave(n) ? `${BOSS.name} approaches…` : `${world.spawnQueue.length} hostiles inbound`, t: 2.2 };
  if (isBossWave(n)) spawnBoss(world);
}

export function skipToWave(world, n) {
  world.enemies = []; world.bullets = []; world.ebullets = []; world.powerups = [];
  world.boss = null; world.spawnQueue = [];
  startWave(world, n);
}

export function spawnBoss(world) {
  world.boss = {
    type: 'boss', x: FIELD_W / 2, y: 150, vx: 0, vy: 0,
    hp: BOSS.hp, maxHp: BOSS.hp, radius: BOSS.radius,
    score: BOSS.score, angle: 0, burstT: 2.0, fanT: 1.2, summonT: 5.0,
    flashT: 0,
  };
  world.bossPatternT = 0;
  world.bossSummonT = 0;
}

export function spawnPowerup(world, kind, x, y) {
  world.powerups.push({
    kind, x, y, vx: 0, vy: 22, t: 0, life: 12,
    color: POWERUPS[kind].color, label: POWERUPS[kind].label,
  });
}

function edgeSpawn(world) {
  const r = world.rng;
  const side = Math.floor(r() * 4);
  const m = 30;
  if (side === 0) return { x: range(r, m, FIELD_W - m), y: m };
  if (side === 1) return { x: range(r, m, FIELD_W - m), y: FIELD_H - m };
  if (side === 2) return { x: m, y: range(r, m, FIELD_H - m) };
  return { x: FIELD_W - m, y: range(r, m, FIELD_H - m) };
}

export function spawnEnemy(world, type, x, y) {
  const s = ENEMIES[type];
  const p = (x === undefined) ? edgeSpawn(world) : { x, y };
  const e = {
    type, x: p.x, y: p.y, vx: 0, vy: 0,
    hp: s.hp, maxHp: s.hp, radius: s.radius, speed: s.speed,
    score: s.score, color: s.color, shape: s.shape,
    t: range(world.rng, 0, Math.PI * 2), // behaviour clock
    state: 'chase', stateT: 0, fireT: range(world.rng, 1.2, 2.4),
    flashT: 0, orbitDir: world.rng() < 0.5 ? 1 : -1,
  };
  world.enemies.push(e);
  return e;
}

function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + world.rng() * 0.4, maxLife: 0.9,
      color, size: 2 + world.rng() * 3,
    });
  }
}

function popup(world, x, y, text, color) {
  world.popups.push({ x, y, text, life: 1.0, color: color || '#eaf6ff' });
}

function addScore(world, base, x, y) {
  const mult = comboMultiplier(world.combo);
  const pts = base * mult;
  world.score += pts;
  if (x !== undefined) popup(world, x, y, `+${pts}`, mult > 1 ? '#ffd75e' : '#eaf6ff');
  return pts;
}

function killEnemy(world, e, events) {
  world.kills++;
  world.combo++;
  world.comboTimer = COMBO_WINDOW;
  if (world.combo > world.bestCombo) world.bestCombo = world.combo;
  addScore(world, e.score, e.x, e.y);
  burst(world, e.x, e.y, e.color, e.type === 'splitter' ? 22 : 14, 180);
  events.push('kill');
  if (e.type === 'splitter') {
    for (let i = 0; i < 2; i++) {
      const m = spawnEnemy(world, 'mini', e.x + (i === 0 ? -18 : 18), e.y);
      m.vx = (i === 0 ? -120 : 120);
    }
  }
  if (e.type === 'boss') {
    world.boss = null;
    addScore(world, BOSS_CLEAR_BONUS, e.x, e.y);
    popup(world, e.x, e.y - 40, `${BOSS.name} DESTROYED`, '#ffd75e');
    burst(world, e.x, e.y, '#ffd75e', 60, 320);
    burst(world, e.x, e.y, BOSS.color, 40, 240);
    for (let i = 0; i < 4; i++) {
      spawnPowerup(world, pick(world.rng, ['spread', 'rapid', 'shield', 'bomb']),
        e.x + range(world.rng, -90, 90), e.y + range(world.rng, -50, 50));
    }
    events.push('bosskill');
    world.flash = 0.5;
    world.shake = 14;
    return;
  }
  if (world.rng() < DROP_CHANCE) {
    spawnPowerup(world, pick(world.rng, ['spread', 'rapid', 'shield', 'bomb', 'magnet']),
      e.x, e.y);
  }
}

function hurtPlayer(world, events) {
  const p = world.player;
  if (p.invulnT > 0 || p.dashT > 0 || world.state !== 'play') return;
  if (world.shield) {
    world.shield = false;
    p.invulnT = 1.2;
    burst(world, p.x, p.y, '#7dff8a', 18, 200);
    popup(world, p.x, p.y - 26, 'SHIELD DOWN', '#7dff8a');
    events.push('shield');
    return;
  }
  world.lives--;
  world.combo = 0;
  world.comboTimer = 0;
  p.invulnT = PLAYER.invulnTime;
  world.shake = 10;
  world.flash = 0.35;
  burst(world, p.x, p.y, '#ff4d6d', 24, 260);
  events.push('hit');
  if (world.lives <= 0) {
    world.state = 'over';
    if (world.score > world.hiScore) world.hiScore = world.score;
    burst(world, p.x, p.y, PLAYER.player, 50, 320);
    events.push('gameover');
  }
}

function fireEnemyBullet(world, x, y, angle, speed) {
  world.ebullets.push({
    x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    radius: 5, life: 6,
  });
}

function stepPlayer(world, input, events) {
  const p = world.player;
  const dt = STEP;
  // Aim follows the mouse.
  p.angle = Math.atan2(input.mouseY - p.y, input.mouseX - p.x);
  // Dash.
  p.dashCd = Math.max(0, p.dashCd - dt);
  if (input.dash && p.dashCd <= 0 && p.dashT <= 0) {
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    if (dx === 0 && dy === 0) { dx = Math.cos(p.angle); dy = Math.sin(p.angle); }
    const len = Math.hypot(dx, dy) || 1;
    p.dashDirX = dx / len; p.dashDirY = dy / len;
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCooldown;
    p.invulnT = Math.max(p.invulnT, PLAYER.dashTime + 0.08);
    burst(world, p.x, p.y, PLAYER.player, 10, 140);
    events.push('dash');
  }
  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dashDirX * PLAYER.dashSpeed;
    p.vy = p.dashDirY * PLAYER.dashSpeed;
  } else {
    const ax = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * PLAYER.accel;
    const ay = ((input.down ? 1 : 0) - (input.up ? 1 : 0)) * PLAYER.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > PLAYER.maxSpeed) { p.vx *= PLAYER.maxSpeed / sp; p.vy *= PLAYER.maxSpeed / sp; }
    if (ax === 0) p.vx *= Math.pow(PLAYER.drag, dt * 60);
    if (ay === 0) p.vy *= Math.pow(PLAYER.drag, dt * 60);
  }
  p.x = Math.max(PLAYER.radius, Math.min(FIELD_W - PLAYER.radius, p.x + p.vx * dt));
  p.y = Math.max(PLAYER.radius, Math.min(FIELD_H - PLAYER.radius, p.y + p.vy * dt));
  p.invulnT = Math.max(0, p.invulnT - dt);
  // Thruster particles while moving.
  if (Math.hypot(p.vx, p.vy) > 120 && world.rng() < 0.5) {
    world.particles.push({
      x: p.x - Math.cos(p.angle) * 16, y: p.y - Math.sin(p.angle) * 16,
      vx: -Math.cos(p.angle) * 60 + range(world.rng, -20, 20),
      vy: -Math.sin(p.angle) * 60 + range(world.rng, -20, 20),
      life: 0.35, maxLife: 0.35, color: '#3fb8d8', size: 2.5,
    });
  }
  // Fire.
  p.fireCd -= dt;
  const cd = world.rapidT > 0 ? PLAYER.rapidCooldown : PLAYER.fireCooldown;
  if (input.fire && p.fireCd <= 0) {
    p.fireCd = cd;
    const shots = world.spreadT > 0 ? [-0.16, 0, 0.16] : [0];
    for (const off of shots) {
      const a = p.angle + off;
      world.bullets.push({
        x: p.x + Math.cos(a) * 20, y: p.y + Math.sin(a) * 20,
        vx: Math.cos(a) * PLAYER.bulletSpeed, vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius, life: 1.2,
      });
    }
    events.push('shoot');
  }
  // Bomb.
  if (input.bomb && world.bombs > 0) {
    world.bombs--;
    world.flash = 0.4;
    world.shake = 8;
    world.ebullets = [];
    for (const e of [...world.enemies]) {
      e.hp -= BOMB_DAMAGE;
      e.flashT = 0.2;
      if (e.hp <= 0) killEnemy(world, e, events);
    }
    if (world.boss) {
      world.boss.hp -= BOMB_DAMAGE;
      world.boss.flashT = 0.2;
      if (world.boss.hp <= 0) killEnemy(world, world.boss, events);
    }
    world.enemies = world.enemies.filter((e) => e.hp > 0);
    events.push('bomb');
  }
  // Power-up timers.
  world.spreadT = Math.max(0, world.spreadT - dt);
  world.rapidT = Math.max(0, world.rapidT - dt);
  world.magnetT = Math.max(0, world.magnetT - dt);
  // Combo decay.
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
}

function stepEnemy(world, e, events) {
  const p = world.player;
  const dt = STEP;
  e.t += dt;
  e.flashT = Math.max(0, e.flashT - dt);
  const dx = p.x - e.x, dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d, ny = dy / d;
  if (e.type === 'drifter') {
    e.vx += nx * e.speed * 2.4 * dt;
    e.vy += ny * e.speed * 2.4 * dt;
  } else if (e.type === 'dart') {
    e.stateT -= dt;
    if (e.state === 'chase') {
      e.vx += nx * e.speed * 2.2 * dt;
      e.vy += ny * e.speed * 2.2 * dt;
      if (d < 230) { e.state = 'telegraph'; e.stateT = 0.5; e.vx *= 0.2; e.vy *= 0.2; }
    } else if (e.state === 'telegraph') {
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.stateT <= 0) {
        e.state = 'lunge'; e.stateT = 0.55;
        e.vx = nx * 560; e.vy = ny * 560;
      }
    } else if (e.state === 'lunge') {
      if (e.stateT <= 0) { e.state = 'recover'; e.stateT = 0.8; }
    } else {
      e.vx *= 0.92; e.vy *= 0.92;
      if (e.stateT <= 0) e.state = 'chase';
    }
  } else if (e.type === 'weaver') {
    const px = -ny, py = nx;
    const sway = Math.sin(e.t * 3.2) * 120;
    e.vx = nx * e.speed + px * sway;
    e.vy = ny * e.speed + py * sway;
    e.fireT -= dt;
    if (e.fireT <= 0 && d < 560) {
      e.fireT = 2.4;
      fireEnemyBullet(world, e.x, e.y, Math.atan2(dy, dx), 170);
      events.push('eshoot');
    }
  } else if (e.type === 'splitter') {
    e.vx += nx * e.speed * 2.0 * dt;
    e.vy += ny * e.speed * 2.0 * dt;
  } else if (e.type === 'orbiter') {
    const want = 250;
    const radial = (d - want) * 0.9;
    const tx = nx * radial + -ny * e.speed * e.orbitDir;
    const ty = ny * radial + nx * e.speed * e.orbitDir;
    e.vx += (tx - e.vx) * 3 * dt;
    e.vy += (ty - e.vy) * 3 * dt;
    e.fireT -= dt;
    if (e.fireT <= 0 && d < 620) {
      e.fireT = 2.0;
      fireEnemyBullet(world, e.x, e.y, Math.atan2(dy, dx), 210);
      events.push('eshoot');
    }
  } else { // mini
    e.vx += nx * e.speed * 2.6 * dt;
    e.vy += ny * e.speed * 2.6 * dt;
  }
  const sp = Math.hypot(e.vx, e.vy);
  const cap = e.type === 'dart' && e.state === 'lunge' ? 580 : e.speed * 1.9;
  if (sp > cap) { e.vx *= cap / sp; e.vy *= cap / sp; }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Keep inside the arena (bounce softly off the walls).
  if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
  if (e.x > FIELD_W - e.radius) { e.x = FIELD_W - e.radius; e.vx = -Math.abs(e.vx); }
  if (e.y < e.radius) { e.y = e.radius; e.vy = Math.abs(e.vy); }
  if (e.y > FIELD_H - e.radius) { e.y = FIELD_H - e.radius; e.vy = -Math.abs(e.vy); }
}

function stepBoss(world, events) {
  const b = world.boss;
  const p = world.player;
  const dt = STEP;
  b.flashT = Math.max(0, b.flashT - dt);
  b.angle += BOSS.ringSpeed * dt;
  const dx = p.x - b.x, dy = p.y - b.y;
  const d = Math.hypot(dx, dy) || 1;
  // Drift to keep ~280 px from the player, slowly.
  const want = 280;
  b.vx += ((dx / d) * (d - want) * 0.35 - b.vx) * 2 * dt;
  b.vy += ((dy / d) * (d - want) * 0.35 - b.vy) * 2 * dt;
  b.x = Math.max(90, Math.min(FIELD_W - 90, b.x + b.vx * dt));
  b.y = Math.max(90, Math.min(FIELD_H - 90, b.y + b.vy * dt));
  // Pattern 1: radial burst.
  b.burstT -= dt;
  if (b.burstT <= 0) {
    b.burstT = 2.4;
    const n = 14;
    for (let i = 0; i < n; i++) {
      fireEnemyBullet(world, b.x, b.y, (i / n) * Math.PI * 2 + b.angle, 150);
    }
    events.push('bossburst');
  }
  // Pattern 2: aimed fan.
  b.fanT -= dt;
  if (b.fanT <= 0) {
    b.fanT = 1.5;
    const base = Math.atan2(dy, dx);
    for (const off of [-0.28, -0.14, 0, 0.14, 0.28]) {
      fireEnemyBullet(world, b.x, b.y, base + off, 230);
    }
    events.push('bossfan');
  }
  // Pattern 3: summon minis.
  b.summonT -= dt;
  if (b.summonT <= 0) {
    b.summonT = 5.5;
    for (let i = 0; i < 3; i++) {
      spawnEnemy(world, 'mini', b.x + range(world.rng, -70, 70), b.y + range(world.rng, -70, 70));
    }
    events.push('bosssummon');
  }
}

function collide(world, events) {
  const p = world.player;
  // Player bullets vs enemies + boss.
  for (const b of world.bullets) {
    if (b.life <= 0) continue;
    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const dx = b.x - e.x, dy = b.y - e.y;
      const rr = b.radius + e.radius;
      if (dx * dx + dy * dy < rr * rr) {
        b.life = 0;
        e.hp -= 1;
        e.flashT = 0.12;
        burst(world, b.x, b.y, '#ffe95e', 3, 90);
        if (e.hp <= 0) killEnemy(world, e, events);
        break;
      }
    }
    if (b.life <= 0) continue;
    const boss = world.boss;
    if (boss) {
      const dx = b.x - boss.x, dy = b.y - boss.y;
      const rr = b.radius + boss.radius;
      if (dx * dx + dy * dy < rr * rr) {
        b.life = 0;
        boss.hp -= 1;
        boss.flashT = 0.12;
        popup(world, b.x, b.y - 10, '-1', '#ff8fb0');
        burst(world, b.x, b.y, '#ffe95e', 3, 90);
        if (boss.hp <= 0) killEnemy(world, boss, events);
      }
    }
  }
  world.bullets = world.bullets.filter((b) => b.life > 0);
  world.enemies = world.enemies.filter((e) => e.hp > 0);
  // Enemies touching the player.
  for (const e of world.enemies) {
    const dx = p.x - e.x, dy = p.y - e.y;
    const rr = PLAYER.radius + e.radius - 2;
    if (dx * dx + dy * dy < rr * rr) {
      hurtPlayer(world, events);
      // Knock the enemy back so one touch is one hit.
      e.x -= (dx / (Math.hypot(dx, dy) || 1)) * 26;
      e.y -= (dy / (Math.hypot(dx, dy) || 1)) * 26;
      if (world.state !== 'play') break;
    }
  }
  const boss = world.boss;
  if (boss && world.state === 'play') {
    const dx = p.x - boss.x, dy = p.y - boss.y;
    const rr = PLAYER.radius + boss.radius - 4;
    if (dx * dx + dy * dy < rr * rr) hurtPlayer(world, events);
  }
  // Enemy bullets vs player.
  for (const b of world.ebullets) {
    if (b.life <= 0) continue;
    const dx = p.x - b.x, dy = p.y - b.y;
    const rr = PLAYER.radius + b.radius - 2;
    if (dx * dx + dy * dy < rr * rr) {
      b.life = 0;
      hurtPlayer(world, events);
      if (world.state !== 'play') break;
    }
  }
  world.ebullets = world.ebullets.filter((b) => b.life > 0);
  // Power-ups vs player.
  for (const u of world.powerups) {
    const dx = p.x - u.x, dy = p.y - u.y;
    const rr = PLAYER.radius + 24;
    if (dx * dx + dy * dy < rr * rr) {
      u.life = 0;
      applyPowerup(world, u.kind);
      popup(world, u.x, u.y - 18, POWERUPS[u.kind].label, u.color);
      events.push('powerup');
    }
  }
  world.powerups = world.powerups.filter((u) => u.life > 0);
}

function applyPowerup(world, kind) {
  if (kind === 'spread') world.spreadT = POWERUPS.spread.duration;
  else if (kind === 'rapid') world.rapidT = POWERUPS.rapid.duration;
  else if (kind === 'shield') world.shield = true;
  else if (kind === 'bomb') world.bombs = Math.min(PLAYER.maxBombs, world.bombs + 1);
  else if (kind === 'magnet') world.magnetT = POWERUPS.magnet.duration;
}

export function step(world, input) {
  const events = [];
  const dt = STEP;
  world.time += dt;
  if (world.banner) {
    world.banner.t -= dt;
    if (world.banner.t <= 0) world.banner = null;
  }
  world.shake = Math.max(0, world.shake - dt * 30);
  world.flash = Math.max(0, world.flash - dt * 1.6);
  // Particles and popups always age.
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vx *= 0.98; pt.vy *= 0.98;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const pp of world.popups) { pp.life -= dt; pp.y -= 34 * dt; }
  world.popups = world.popups.filter((pp) => pp.life > 0);
  if (world.state !== 'play') return events;

  stepPlayer(world, input, events);

  // Wave spawning.
  if (world.waveState === 'spawning') {
    world.spawnT -= dt;
    if (world.spawnT <= 0 && world.spawnQueue.length > 0) {
      spawnEnemy(world, world.spawnQueue.shift());
      world.spawnT = 0.45;
    }
    if (world.spawnQueue.length === 0) world.waveState = 'fighting';
  }
  for (const e of world.enemies) stepEnemy(world, e, events);
  if (world.boss) stepBoss(world, events);

  // Gentle separation so enemies never stack into one blob.
  const all = world.boss ? [...world.enemies, world.boss] : world.enemies;
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const rr = a.radius + b.radius;
      if (d < rr && d > 0.01) {
        const push = (rr - d) * 0.25;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }

  // Bullets fly.
  for (const b of world.bullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  world.bullets = world.bullets.filter(
    (b) => b.life > 0 && b.x > -20 && b.x < FIELD_W + 20 && b.y > -20 && b.y < FIELD_H + 20);
  for (const b of world.ebullets) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
  world.ebullets = world.ebullets.filter(
    (b) => b.life > 0 && b.x > -20 && b.x < FIELD_W + 20 && b.y > -20 && b.y < FIELD_H + 20);

  // Power-ups drift, blink, and get magnet-pulled.
  const p = world.player;
  for (const u of world.powerups) {
    u.t += dt;
    u.life -= dt;
    if (world.magnetT > 0) {
      const dx = p.x - u.x, dy = p.y - u.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 240) { u.vx = (dx / d) * 260; u.vy = (dy / d) * 260; }
    }
    u.x += u.vx * dt; u.y += u.vy * dt;
    u.vy = Math.min(u.vy + 6 * dt, 30);
    if (u.y > FIELD_H - 16) { u.y = FIELD_H - 16; u.vy = 0; }
  }
  world.powerups = world.powerups.filter((u) => u.life > 0);

  collide(world, events);

  // Wave clear: queue empty, no enemies, no boss.
  if (world.state === 'play' && world.waveState === 'fighting'
    && world.enemies.length === 0 && !world.boss) {
    world.waveState = 'clear';
    world.waveClearT = 2.4;
    const bonus = WAVE_CLEAR_BONUS + world.wave * 100;
    world.score += bonus;
    world.banner = { text: `WAVE ${world.wave} CLEAR`, sub: `+${bonus} bonus`, t: 2.2 };
    events.push('waveclear');
  }
  if (world.waveState === 'clear') {
    world.waveClearT -= dt;
    if (world.waveClearT <= 0) startWave(world, world.wave + 1);
  }
  return events;
}

export function enemiesRemaining(world) {
  return world.enemies.length + world.spawnQueue.length + (world.boss ? 1 : 0);
}
