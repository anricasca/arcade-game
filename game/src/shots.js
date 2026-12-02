// Nova Drift — staged screenshot scenes. Each scene plays the real rules
// forward from a fresh world with a deterministic autopilot input script,
// paints twice, and sets window.__shotReady for the screenshot taker.
import { createWorld, startGame, step, skipToWave, spawnPowerup } from './world.js';
import { createInput } from './input.js';
import { mulberry32 } from './random.js';
import { FIELD_W, FIELD_H } from './config.js';

function nearestTarget(world) {
  if (world.boss) return world.boss;
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const d = Math.hypot(e.x - world.player.x, e.y - world.player.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

// Deterministic autopilot: aim at the nearest threat, fire constantly, keep a
// standoff distance, dash away when something gets too close.
function autopilotInput(world, rng, opts) {
  const input = createInput();
  const p = world.player;
  const target = nearestTarget(world);
  if (!target) {
    input.mouseX = FIELD_W / 2;
    input.mouseY = FIELD_H / 2 - 100;
    return input;
  }
  input.mouseX = target.x;
  input.mouseY = target.y;
  input.fire = true;
  const dx = p.x - target.x;
  const dy = p.y - target.y;
  const d = Math.hypot(dx, dy) || 1;
  // Desired position: 260 px from the target, drifting slowly around it.
  const want = 260;
  const ox = Math.cos(world.time * 0.25) * 60;
  const oy = Math.sin(world.time * 0.25) * 60;
  const gx = target.x + (dx / d) * want + ox;
  const gy = target.y + (dy / d) * want + oy;
  const mx = gx - p.x;
  const my = gy - p.y;
  if (mx < -24) input.left = true;
  if (mx > 24) input.right = true;
  if (my < -24) input.up = true;
  if (my > 24) input.down = true;
  if (d < 110 && p.dashCd <= 0) input.dash = true;
  if (!opts?.noBomb && world.ebullets.length > 14 && world.bombs > 0 && rng() < 0.05) input.bomb = true;
  return input;
}

function runAutopilot(world, rng, maxSteps, until) {
  let steps = 0;
  let restarts = 0;
  while (steps < maxSteps) {
    const ev = step(world, autopilotInput(world, rng));
    void ev;
    steps++;
    if (world.state === 'over') {
      restarts++;
      if (restarts > 3) return false;
      startGame(world);
      steps = 0;
      continue;
    }
    if (until && until(world)) return true;
  }
  return false;
}

export function stageShot(name, seed) {
  const rng = mulberry32((seed || 1) * 7919 + 13);
  const world = createWorld(seed || 1);
  if (name === 'start') return world; // title screen, Vela posed in the arena

  startGame(world);
  if (name === 'action') {
    const ok = runAutopilot(world, rng, 60 * 300, (w) =>
      w.wave >= 3 && w.waveState === 'fighting' && w.enemies.length >= 4 && w.combo >= 4);
    if (!ok && world.wave < 3) {
      skipToWave(world, 3);
      runAutopilot(world, rng, 60 * 60, (w) => w.combo >= 4 && w.enemies.length >= 4);
    }
    // Guarantee a Spread power-up floating in frame.
    if (!world.powerups.some((u) => u.kind === 'spread')) {
      spawnPowerup(world, 'spread',
        Math.max(80, Math.min(FIELD_W - 80, world.player.x + 170)),
        Math.max(80, Math.min(FIELD_H - 80, world.player.y - 130)));
    }
    // A few more steps so bullets and explosions are mid-flight.
    for (let i = 0; i < 18; i++) step(world, autopilotInput(world, rng));
    return world;
  }

  if (name === 'boss') {
    const ok = runAutopilot(world, rng, 60 * 300, (w) => !!w.boss);
    if (!ok || !world.boss) skipToWave(world, 5);
    // Staging only: fresh lives + a long invulnerability window so the
    // autopilot survives the boss fight for the shot — without this it dies
    // in ~4 s and every seed 1–5 rendered GAME OVER instead of the fight.
    world.lives = 3;
    world.player.invulnT = 12;
    // Fight the boss a few seconds: bullet ring out, Vela dashing.
    // No bombs while staging: a bomb would wipe the bullet pattern the shot needs.
    const noBomb = { noBomb: true };
    for (let i = 0; i < 60 * 4; i++) {
      const input = autopilotInput(world, rng, noBomb);
      if (i === 30) input.dash = true;
      step(world, input);
      if (world.state === 'over') break;
    }
    // Fire one radial burst right now through the real step path, then let
    // the bullets spread for a few frames so the pattern reads in the shot.
    if (world.boss && world.state === 'play') {
      world.boss.burstT = 0.01;
      world.boss.fanT = 0.01;
      step(world, autopilotInput(world, rng, noBomb));
      for (let i = 0; i < 12; i++) step(world, autopilotInput(world, rng, noBomb));
    }
    // Make sure a radial bullet pattern is visible.
    let guard = 0;
    while (world.ebullets.length < 8 && guard < 60 * 6 && world.state === 'play') {
      step(world, autopilotInput(world, rng, noBomb));
      guard++;
    }
    // Clear the staging invulnerability so the ship paints fully opaque.
    world.player.invulnT = 0;
    return world;
  }

  return world;
}
