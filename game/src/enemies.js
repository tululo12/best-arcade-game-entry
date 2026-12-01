// The shards: three kinds with readable silhouettes. Drifters wander,
// seekers home in, splitters break into two fast minis when shattered.
// Waves spawn from the arena edges in seeded patterns, so escalation is
// a pattern the player can learn, not noise.
import { FIELD, SHARDS, waveRecipe } from './config.js';

let nextId = 1;

export function spawnShard(kind, x, y, rng, speedScale) {
  const spec = SHARDS[kind];
  const angle = rng.range(0, Math.PI * 2);
  return {
    id: nextId++,
    kind,
    x, y,
    vx: Math.cos(angle) * spec.speed * speedScale,
    vy: Math.sin(angle) * spec.speed * speedScale,
    radius: spec.radius,
    points: spec.points,
    spin: rng.range(0, Math.PI * 2),
    spinRate: rng.range(-1.6, 1.6),
    grazed: false,
    active: true,
  };
}

function edgePoint(rng) {
  const side = rng.int(0, 3);
  if (side === 0) return { x: rng.range(40, FIELD.width - 40), y: FIELD.top + 24 };
  if (side === 1) return { x: rng.range(40, FIELD.width - 40), y: FIELD.height - 24 };
  if (side === 2) return { x: 24, y: rng.range(FIELD.top + 40, FIELD.height - 40) };
  return { x: FIELD.width - 24, y: rng.range(FIELD.top + 40, FIELD.height - 40) };
}

export function spawnWave(wave, rng, player) {
  const recipe = waveRecipe(wave);
  const shards = [];
  const place = (kind) => {
    for (let tries = 0; tries < 12; tries++) {
      const spot = recipe.surge
        ? { x: FIELD.width / 2 + Math.cos(rng.range(0, Math.PI * 2)) * 430, y: FIELD.height / 2 + Math.sin(rng.range(0, Math.PI * 2)) * 250 }
        : edgePoint(rng);
      spot.x = Math.min(FIELD.width - 30, Math.max(30, spot.x));
      spot.y = Math.min(FIELD.height - 30, Math.max(FIELD.top + 30, spot.y));
      if (Math.hypot(spot.x - player.x, spot.y - player.y) > 190) {
        shards.push(spawnShard(kind, spot.x, spot.y, rng, recipe.speedScale));
        return;
      }
    }
    shards.push(spawnShard(kind, 60, FIELD.top + 60, rng, recipe.speedScale));
  };
  for (let i = 0; i < recipe.drifter; i++) place('drifter');
  for (let i = 0; i < recipe.seeker; i++) place('seeker');
  for (let i = 0; i < recipe.splitter; i++) place('splitter');
  return shards;
}

export function splitShard(shard, rng, speedScale) {
  const minis = [];
  for (let i = 0; i < 2; i++) {
    const mini = spawnShard('mini', shard.x, shard.y, rng, speedScale);
    const angle = Math.atan2(shard.vy, shard.vx) + (i === 0 ? 0.9 : -0.9);
    mini.vx = Math.cos(angle) * SHARDS.mini.speed * speedScale;
    mini.vy = Math.sin(angle) * SHARDS.mini.speed * speedScale;
    minis.push(mini);
  }
  return minis;
}

export function stepShards(shards, player, dt) {
  for (const shard of shards) {
    if (!shard.active) continue;
    shard.spin += shard.spinRate * dt;
    if (shard.kind === 'seeker') {
      const dx = player.x - shard.x;
      const dy = player.y - shard.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = Math.hypot(shard.vx, shard.vy);
      const steer = 1.9 * dt;
      shard.vx += (dx / dist) * speed * steer;
      shard.vy += (dy / dist) * speed * steer;
      const now = Math.hypot(shard.vx, shard.vy) || 1;
      shard.vx = (shard.vx / now) * speed;
      shard.vy = (shard.vy / now) * speed;
    }
    shard.x += shard.vx * dt;
    shard.y += shard.vy * dt;
    if (shard.x < shard.radius) { shard.x = shard.radius; shard.vx = Math.abs(shard.vx); }
    if (shard.x > FIELD.width - shard.radius) { shard.x = FIELD.width - shard.radius; shard.vx = -Math.abs(shard.vx); }
    if (shard.y < FIELD.top + shard.radius) { shard.y = FIELD.top + shard.radius; shard.vy = Math.abs(shard.vy); }
    if (shard.y > FIELD.height - shard.radius) { shard.y = FIELD.height - shard.radius; shard.vy = -Math.abs(shard.vy); }
  }
}
