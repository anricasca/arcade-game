// Nova Drift — all drawing. Screen space only (no camera transform): the
// starfield, grid and panels are painted in 1280x720 logical coordinates and
// the canvas is scaled to fit the window, so a screenshot never shows a
// black backdrop behind the play field.
import { FIELD_W, FIELD_H, PALETTE, PLAYER, BOSS, POWERUPS, ENEMIES } from './config.js';
import { comboMultiplier, enemiesRemaining } from './world.js';

export function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / FIELD_W, window.innerHeight / FIELD_H);
  canvas.width = FIELD_W;
  canvas.height = FIELD_H;
  canvas.style.width = `${Math.floor(FIELD_W * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD_H * scale)}px`;
}

function drawBackground(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD_H);
  g.addColorStop(0, PALETTE.bgTop);
  g.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Nebula blobs, fixed in screen space.
  ctx.fillStyle = PALETTE.nebulaA;
  ctx.beginPath(); ctx.ellipse(220, 150, 260, 130, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.nebulaB;
  ctx.beginPath(); ctx.ellipse(1050, 560, 300, 140, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.nebulaA;
  ctx.beginPath(); ctx.ellipse(980, 120, 200, 100, 0.2, 0, Math.PI * 2); ctx.fill();
  // Glowing grid floor.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= FIELD_W; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, FIELD_H); }
  for (let y = 0; y <= FIELD_H; y += 64) { ctx.moveTo(0, y); ctx.lineTo(FIELD_W, y); }
  ctx.stroke();
  // Drifting stars.
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.time * s.sp + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShip(ctx, x, y, angle, color, scale, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (invuln && Math.floor(worldTime * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath(); ctx.arc(4, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
let worldTime = 0;

function drawEnemy(ctx, e) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flashT > 0;
  const color = flash ? '#ffffff' : e.color;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  const r = e.radius;
  if (e.shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.8, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.shape === 'arrow') {
    const a = Math.atan2(e.vy, e.vx);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r + 4, 0); ctx.lineTo(-r, -r * 0.7); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r, r * 0.7);
    ctx.closePath(); ctx.fill();
    if (e.state === 'telegraph') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -r - 16);
    }
  } else if (e.shape === 'hex') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + e.t * 0.8;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
  } else if (e.shape === 'blob') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = r * (0.85 + 0.2 * Math.sin(a * 3 + e.t * 2));
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#12351a';
    ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.2, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.shape === 'ring') {
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  } else { // tri (mini)
    const a = Math.atan2(e.vy, e.vx);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(-r, -r * 0.8); ctx.lineTo(-r, r * 0.8);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Small hp ticks for tougher enemies.
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28, 4);
    ctx.fillStyle = '#7dff8a';
    ctx.fillRect(e.x - 14, e.y - e.radius - 10, 28 * (e.hp / e.maxHp), 4);
  }
}

function drawBoss(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.shadowColor = BOSS.color;
  ctx.shadowBlur = 26;
  const flash = b.flashT > 0;
  // Spinning outer ring.
  ctx.strokeStyle = flash ? '#ffffff' : BOSS.color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, b.radius, b.angle, b.angle + Math.PI * 2);
  ctx.stroke();
  // Teeth around the ring.
  ctx.fillStyle = flash ? '#ffffff' : '#ff8fb0';
  for (let i = 0; i < 10; i++) {
    const a = b.angle + (i / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (b.radius - 4), Math.sin(a) * (b.radius - 4), 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The maw: a dark core with a glowing eye.
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1a0512';
  ctx.beginPath(); ctx.arc(0, 0, b.radius - 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = BOSS.color;
  ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Health bar across the top.
  const w = 420, x = (FIELD_W - w) / 2, y = 56;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 2, y - 2, w + 4, 16);
  ctx.fillStyle = BOSS.color;
  ctx.fillRect(x, y, w * Math.max(0, b.hp / b.maxHp), 12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`${BOSS.name}  ${Math.max(0, Math.ceil(b.hp))} / ${b.maxHp}`, FIELD_W / 2, y + 28);
}

function drawPowerup(ctx, u) {
  const blink = u.life < 3 ? (Math.floor(u.t * 8) % 2 === 0 ? 0.35 : 1) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.translate(u.x, u.y);
  ctx.shadowColor = u.color;
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(8,14,34,0.9)';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = u.color;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const glyph = { spread: 'S', rapid: 'R', shield: '◈', bomb: 'B', magnet: 'M' }[u.kind] || '?';
  ctx.fillText(glyph, 0, 1);
  ctx.restore();
  ctx.fillStyle = u.color;
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(u.label, u.x, u.y + 26);
}

function drawHUD(ctx, world) {
  ctx.textBaseline = 'alphabetic';
  // Score, top-centre, big and labelled.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('SCORE', FIELD_W / 2, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.shadowColor = '#3d6fb8'; ctx.shadowBlur = 10;
  ctx.fillText(String(world.score).padStart(6, '0'), FIELD_W / 2, 52);
  ctx.shadowBlur = 0;
  // Combo multiplier beside the score.
  const mult = comboMultiplier(world.combo);
  if (world.combo >= 4) {
    ctx.fillStyle = '#ff9a3d';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`🔥 COMBO x${mult}`, FIELD_W / 2 + 92, 50);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '12px sans-serif';
    ctx.fillText(`${world.combo} kills`, FIELD_W / 2 + 94, 68);
  }
  // Wave, top-left, with enemies-remaining pips.
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('WAVE', 24, 22);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(world.wave), 24, 52);
  const rem = enemiesRemaining(world);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '12px sans-serif';
  ctx.fillText(`${rem} hostile${rem === 1 ? '' : 's'} left`, 24, 72);
  // Lives / credits, top-right corner, as ship icons.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('LIVES', FIELD_W - 24, 22);
  for (let i = 0; i < Math.max(0, world.lives); i++) {
    const x = FIELD_W - 34 - i * 30;
    ctx.save();
    ctx.translate(x, 44);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = PALETTE.player;
    ctx.shadowColor = PALETTE.player; ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(12, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  if (world.shield) {
    ctx.fillStyle = '#7dff8a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('◈ SHIELD', FIELD_W - 24, 72);
  }
  // Bombs, under the lives.
  ctx.fillStyle = '#ff8a5c';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(`BOMBS ${'●'.repeat(world.bombs)}${'○'.repeat(PLAYER.maxBombs - world.bombs)}  [Q]`, FIELD_W - 24, 92);
  // Active power-up icons under the score.
  const active = [];
  if (world.spreadT > 0) active.push(['SPREAD', Math.ceil(world.spreadT), '#ffd75e']);
  if (world.rapidT > 0) active.push(['RAPID', Math.ceil(world.rapidT), '#5ef2ff']);
  if (world.magnetT > 0) active.push(['MAGNET', Math.ceil(world.magnetT), '#b78cff']);
  if (active.length > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px sans-serif';
    let x = FIELD_W / 2 - ((active.length - 1) * 62) / 2;
    for (const [label, secs, color] of active) {
      ctx.fillStyle = 'rgba(8,14,34,0.8)';
      ctx.fillRect(x - 28, 78, 56, 20);
      ctx.strokeStyle = color; ctx.lineWidth = 1;
      ctx.strokeRect(x - 28, 78, 56, 20);
      ctx.fillStyle = color;
      ctx.fillText(`${label} ${secs}s`, x, 92);
      x += 62;
    }
  }
  // Dash cooldown bar under the ship.
  const p = world.player;
  if (p.dashCd > 0) {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + 26, w, 5);
    ctx.fillStyle = '#5ef2ff';
    ctx.fillRect(p.x - w / 2, p.y + 26, w * (1 - p.dashCd / 1.6), 5);
  }
  // Wave banner.
  if (world.banner) {
    const a = Math.min(1, world.banner.t);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.shadowColor = '#3d6fb8'; ctx.shadowBlur = 16;
    ctx.fillText(world.banner.text, FIELD_W / 2, 300);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '20px sans-serif';
    ctx.fillText(world.banner.sub, FIELD_W / 2, 332);
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, lines, title) {
  const w = 620;
  const h = 92 + lines.length * 26;
  const x = (FIELD_W - w) / 2;
  const y = (FIELD_H - h) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(title, FIELD_W / 2, y + 52);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = PALETTE.hud;
  lines.forEach((line, i) => {
    ctx.fillText(line, FIELD_W / 2, y + 88 + i * 26);
  });
}

export function render(ctx, world, screen) {
  worldTime = world.time;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate(
      (world.rng ? 0 : 0) + (Math.random() - 0.5) * world.shake,
      (Math.random() - 0.5) * world.shake);
  }
  drawBackground(ctx, world);

  if (screen === 'title' || world.state === 'title') {
    // Vela posed in the arena behind the panel.
    drawShip(ctx, FIELD_W / 2, 150, -Math.PI / 2, PALETTE.player, 2.2, false);
    drawEnemy(ctx, { x: 300, y: 180, type: 'drifter', shape: 'diamond', color: ENEMIES.drifter.color, radius: 18, t: 0, flashT: 0, state: 'chase', stateT: 0, maxHp: 2, hp: 2 });
    drawEnemy(ctx, { x: 980, y: 170, type: 'weaver', shape: 'hex', color: ENEMIES.weaver.color, radius: 18, t: 1, flashT: 0, state: 'chase', stateT: 0, maxHp: 3, hp: 3 });
    drawPanel(ctx, [
      'Pilot the ship Vela through endless waves of the Star Maw’s swarm.',
      'Chain kills into combos, grab power-ups, and break the boss every 5 waves.',
      '',
      'WASD / arrows — move      Mouse — aim      Hold click / Space — fire',
      'Shift — dash      Q — bomb      P — pause      M — mute',
      '',
      'Press Enter or click to start',
    ], 'NOVA DRIFT');
    ctx.restore();
    return;
  }

  // Playfield entities.
  for (const u of world.powerups) drawPowerup(ctx, u);
  for (const e of world.enemies) drawEnemy(ctx, e);
  if (world.boss) drawBoss(ctx, world.boss);
  // Player bullets.
  ctx.fillStyle = PALETTE.bullet;
  ctx.shadowColor = PALETTE.bullet; ctx.shadowBlur = 8;
  for (const b of world.bullets) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
  }
  // Enemy bullets.
  ctx.fillStyle = '#ff5e7a';
  ctx.shadowColor = '#ff5e7a';
  for (const b of world.ebullets) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(b.x, b.y, 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5e7a';
  }
  ctx.shadowBlur = 0;
  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Player ship (blink while invulnerable).
  const p = world.player;
  if (world.state !== 'over') {
    drawShip(ctx, p.x, p.y, p.angle, PALETTE.player, 1, p.invulnT > 0);
  }
  // Floating score popups.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px sans-serif';
  for (const pp of world.popups) {
    ctx.globalAlpha = Math.max(0, pp.life);
    ctx.fillStyle = pp.color;
    ctx.fillText(pp.text, pp.x, pp.y);
  }
  ctx.globalAlpha = 1;

  drawHUD(ctx, world);

  if (world.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.flash * 0.45})`;
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  }
  ctx.restore();

  if (screen === 'paused') {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    drawPanel(ctx, [
      `Wave ${world.wave} — Score ${world.score.toLocaleString('en-US')}`,
      'Press P to resume',
    ], 'PAUSED');
  }
  if (world.state === 'over') {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
    ctx.fillRect(0, 0, FIELD_W, FIELD_H);
    drawPanel(ctx, [
      `WAVE ${world.wave}  —  SCORE ${world.score.toLocaleString('en-US')}`,
      `BEST COMBO x${comboMultiplier(world.bestCombo)}  (${world.bestCombo} kills)   •   ${world.kills} kills`,
      `BEST THIS SESSION: ${world.hiScore.toLocaleString('en-US')}`,
      '',
      'Press R to try again',
    ], 'GAME OVER');
  }
}
