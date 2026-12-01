// The player orb and its one verb: the dash. Moving is free, dashing is
// the only way to destroy a shard, and touching one outside a dash is
// death. A full PULSE turns the dash into a ring-clearing PRISM BURST.
import { COMBO, FIELD, PLAYER } from './config.js';

export function makePlayer() {
  return {
    x: FIELD.width / 2,
    y: FIELD.height / 2 + 60,
    vx: 0, vy: 0,
    facingX: 0, facingY: -1,
    radius: PLAYER.radius,
    dashing: 0,
    dashCooldown: 0,
    shield: 0,
    trail: [],
  };
}

export function tryDash(player, combo, move) {
  if (player.dashing > 0 || player.dashCooldown > 0) return false;
  let dx = move.x;
  let dy = move.y;
  if (dx === 0 && dy === 0) { dx = player.facingX; dy = player.facingY; }
  const len = Math.hypot(dx, dy) || 1;
  player.vx = (dx / len) * PLAYER.dashSpeed;
  player.vy = (dy / len) * PLAYER.dashSpeed;
  player.facingX = dx / len;
  player.facingY = dy / len;
  player.dashing = PLAYER.dashTime;
  player.dashCooldown = PLAYER.dashCooldown;
  if (combo.pulse >= 100) {
    combo.pulse = 0;
    return 'burst';
  }
  return 'dash';
}

export function stepPlayer(player, move, dt) {
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.shield = Math.max(0, player.shield - dt);
  if (player.dashing > 0) {
    player.dashing -= dt;
    const drag = Math.pow(0.12, dt / PLAYER.dashTime);
    player.vx *= drag;
    player.vy *= drag;
  } else {
    player.vx = move.x * PLAYER.speed;
    player.vy = move.y * PLAYER.speed;
    if (move.x !== 0 || move.y !== 0) {
      player.facingX = move.x;
      player.facingY = move.y;
    }
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x));
  player.y = Math.min(FIELD.height - player.radius, Math.max(FIELD.top + player.radius, player.y));
  player.trail.push({ x: player.x, y: player.y, dashing: player.dashing > 0, age: 0 });
  for (const point of player.trail) point.age += dt;
  player.trail = player.trail.filter((point) => point.age < 0.34);
  if (player.trail.length > 40) player.trail.splice(0, player.trail.length - 40);
}

export function respawnPlayer(player) {
  player.x = FIELD.width / 2;
  player.y = FIELD.height / 2 + 60;
  player.vx = 0;
  player.vy = 0;
  player.dashing = 0;
  player.dashCooldown = 0;
  player.shield = PLAYER.respawnShield;
  player.trail = [];
}

export function burstHits(player, shard) {
  return Math.hypot(shard.x - player.x, shard.y - player.y) <= COMBO.burstRadius + shard.radius;
}
