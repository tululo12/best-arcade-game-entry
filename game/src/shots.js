// The screenshot scenes behind ?shot=cover|combo|surge|over. Each scene
// plays the real rules forward with an autopilot at fixed steps, so every
// frame is a moment a real game reaches and the same seed always gives
// the same frame. The aggressive pilot hunts shards and dashes through
// them; the careless pilot never dashes, so the shards catch it.
import { STEP } from './config.js';
import { spawnWave } from './enemies.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, startRun, stepWorld } from './world.js';

function nearestShard(world) {
  let best = null;
  let bestDist = Infinity;
  for (const shard of world.shards) {
    const dist = Math.hypot(shard.x - world.player.x, shard.y - world.player.y);
    if (dist < bestDist) { bestDist = dist; best = shard; }
  }
  return { shard: best, dist: bestDist };
}

// Hunt the nearest shard; dash when close enough that the dash crosses it.
// While the dash recharges, keep a standoff so the pilot survives to chain.
export function aggressivePilot(world) {
  const { shard, dist } = nearestShard(world);
  if (!shard) return { move: { x: 0, y: 0 }, dash: false };
  const dx = (shard.x - world.player.x) / (dist || 1);
  const dy = (shard.y - world.player.y) / (dist || 1);
  const ready = world.player.dashCooldown <= 0;
  if (ready) {
    return { move: { x: dx, y: dy }, dash: dist < 185 };
  }
  if (dist < 95) return { move: { x: -dx, y: -dy }, dash: false };
  return { move: { x: dx, y: dy }, dash: false };
}

// Walk straight at the nearest shard and never dash: the shards win.
export function carelessPilot(world) {
  const { shard, dist } = nearestShard(world);
  if (!shard) return { move: { x: 0, y: 0 }, dash: false };
  return { move: { x: (shard.x - world.player.x) / (dist || 1), y: (shard.y - world.player.y) / (dist || 1) }, dash: false };
}

function runSteps(world, seconds, pilot, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const { move, dash } = pilot(world);
    stepWorld(world, move, dash, STEP);
    if (stopWhen && stopWhen(world)) return true;
  }
  return false;
}

// Freeze on a blink-on moment so prompts are visible in the still frame.
function blinkOn(world) {
  while (Math.sin(world.time * 3.2) < 0.4) world.time += 0.05;
}

// Cover: the title over a live demo run, score and combo already earned,
// the orb caught mid-action in the open lower arena.
function stageCover(world) {
  world.demo = true;
  world.screen = SCREEN_TITLE;
  runSteps(world, 40, aggressivePilot, (w) => w.time > 9 && w.combo.chain >= 3 && w.score > 300 && w.player.y > 420 && w.player.y < 570 && w.player.x > 360 && w.player.x < 920 && w.shards.length >= 4);
  world.banner = null;
  blinkOn(world);
}

// Combo: deep in a chain, multiplier high, shards still crowding the
// arena, and a fat fresh score popup on screen.
function stageCombo(world) {
  startRun(world);
  runSteps(world, 60, aggressivePilot, (w) => w.combo.multiplier >= 6 && w.shards.length >= 5 && w.player.x > 280 && w.player.x < 1000 && w.combo.popups.some((p) => p.size >= 62 && p.age < 0.6));
}

// Surge: wave 5's ring of seekers and splitters, banner up, grid hot.
function stageSurge(world) {
  startRun(world);
  runSteps(world, 20, aggressivePilot, (w) => w.score > 500);
  world.wave = 5;
  world.shards = spawnWave(5, world.rng, world.player);
  world.banner = { text: 'WAVE 5 — SURGE', sub: 'THE RING CLOSES IN', age: 0.55, life: 1.9 };
  runSteps(world, 9, aggressivePilot, (w) => w.shards.length >= 12 && (w.player.y < 270 || w.player.y > 480));
  world.banner = { text: 'WAVE 5 — SURGE', sub: 'THE RING CLOSES IN', age: 0.55, life: 1.9 };
}

// Over: a real run first (score, waves, a best combo worth showing),
// then three careless deaths end it; the final score stands.
function stageOver(world) {
  startRun(world);
  runSteps(world, 60, aggressivePilot, (w) => w.wave >= 3 && w.score >= 1500);
  runSteps(world, 180, carelessPilot, (w) => w.screen === SCREEN_OVER);
  blinkOn(world);
}

export function stageShot(name, world) {
  if (name === 'combo') stageCombo(world);
  else if (name === 'surge') stageSurge(world);
  else if (name === 'over') stageOver(world);
  else stageCover(world);
  return world;
}

export { SCREEN_PLAY };
