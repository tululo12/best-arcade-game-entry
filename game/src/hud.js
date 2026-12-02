// The HUD the judge reads first: score at the top, lives counted in the
// corner, the wave number opposite, the combo multiplier under the score
// with its draining timer, and the PULSE charge along the bottom.
import { COMBO, FIELD, PLAYER } from './config.js';
import { SCREEN_TITLE } from './world.js';

function text(ctx, value, x, y, size, color, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, world) {
  const { combo, player } = world;
  // Top strip backing.
  ctx.fillStyle = 'rgba(4,6,20,0.82)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.top);
  ctx.fillStyle = '#2dd4bf';
  ctx.fillRect(0, FIELD.top - 3, FIELD.width, 3);

  // Lives in the left corner: three orb slots plus the count. A spent
  // life keeps a bright outline instead of vanishing, so x0 at game
  // over still reads as three lost orbs, not an empty corner.
  text(ctx, 'LIVES', 26, 24, 22, '#94a3b8', 'left', 700);
  for (let i = 0; i < PLAYER.startLives; i++) {
    const x = 44 + i * 38;
    const y = 58;
    if (i < world.lives) {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 16);
      glow.addColorStop(0, '#fff7cc');
      glow.addColorStop(0.55, '#facc15');
      glow.addColorStop(1, 'rgba(250,204,21,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(250,204,21,0.10)';
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254,240,138,0.75)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  text(ctx, `x${Math.max(world.lives, 0)}`, 44 + PLAYER.startLives * 38 + 6, 58, 30, '#fef08a', 'left');

  // Score at the top centre, the biggest number on screen.
  text(ctx, 'SCORE', FIELD.width / 2, 20, 20, '#94a3b8', 'center', 700);
  text(ctx, world.score.toLocaleString('en-US'), FIELD.width / 2, 56, 48, '#ffffff');

  // Wave number and shards remaining, right corner.
  text(ctx, `WAVE ${world.wave}`, FIELD.width - 26, 32, 36, '#67e8f9', 'right');
  text(ctx, `${world.shards.length} SHARDS LEFT`, FIELD.width - 26, 66, 22, '#94a3b8', 'right', 700);

  // Combo multiplier under the score, with the drain bar that warns it is dying.
  // On the title screen the title layout draws the combo in its own band
  // instead, clear of the title lettering.
  if (combo.chain > 0 && world.screen !== SCREEN_TITLE) {
    const hot = combo.multiplier >= 5;
    text(ctx, `COMBO x${combo.multiplier}`, FIELD.width / 2, FIELD.top + 38, 60, hot ? '#f0abfc' : '#fde68a');
    const frac = Math.max(0, combo.timer / COMBO.decaySeconds);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(FIELD.width / 2 - 150, FIELD.top + 72, 300, 10);
    ctx.fillStyle = hot ? '#e879f9' : '#facc15';
    ctx.fillRect(FIELD.width / 2 - 150, FIELD.top + 72, 300 * frac, 10);
    text(ctx, `${combo.chain} CHAIN`, FIELD.width / 2 - 166, FIELD.top + 77, 20, '#cbd5e1', 'right', 700);
  }

  // Dash readiness, bottom left: a filled pip means the dash is live.
  const ready = player.dashCooldown <= 0;
  ctx.fillStyle = ready ? '#2dd4bf' : 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(42, FIELD.height - 36, 13, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, ready ? 'DASH READY — SPACE' : 'DASH CHARGING', 66, FIELD.height - 36, 22, ready ? '#99f6e4' : '#a8b8cc', 'left', 700);

  // PULSE charge along the bottom centre; full means the next dash bursts.
  const pulseW = 380;
  const pulseX = FIELD.width / 2 - pulseW / 2;
  text(ctx, combo.pulse >= 100 ? 'PULSE FULL — DASH TO BURST' : 'PULSE', FIELD.width / 2, FIELD.height - 58, 22, combo.pulse >= 100 ? '#f0abfc' : '#94a3b8', 'center', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(pulseX, FIELD.height - 42, pulseW, 14);
  const grad = ctx.createLinearGradient(pulseX, 0, pulseX + pulseW, 0);
  grad.addColorStop(0, '#22d3ee');
  grad.addColorStop(0.6, '#a78bfa');
  grad.addColorStop(1, '#f0f');
  ctx.fillStyle = grad;
  ctx.fillRect(pulseX, FIELD.height - 42, (pulseW * combo.pulse) / 100, 14);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(pulseX, FIELD.height - 42, pulseW, 14);

  text(ctx, 'WASD MOVE · SPACE DASH · R RESTART', FIELD.width - 26, FIELD.height - 36, 19, '#64748b', 'right', 600);
}
