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
// the orb caught mid-dash with its trail crossing a populated centre, so
// the biggest cell reads as a living arena, not shards parked at the edges.
// The demo is searched for its best frame: hard requirements first (a real
// x8+ chain, orb low-centre mid-dash, a fresh kill popup in the lower
// arena), then a goodness score over shard density and clear text bands.
function snapshotWorld(w) {
  return JSON.parse(JSON.stringify({
    score: w.score, lives: w.lives, wave: w.wave, time: w.time, kills: w.kills,
    grazes: w.grazes, deathReason: w.deathReason, banner: w.banner,
    burstRing: w.burstRing, player: w.player, combo: w.combo,
    shards: w.shards, particles: w.particles,
  }));
}

function stageCover(world) {
  world.demo = true;
  world.screen = SCREEN_TITLE;
  const centralShards = (w) => w.shards.filter((s) => s.x > 400 && s.x < 880 && s.y > 300 && s.y < 580).length;
  const comboBandClear = (w) => !w.shards.some((s) => s.x > 470 && s.x < 810 && s.y > 345 && s.y < 440);
  const hudBandClear = (w) => !w.shards.some((s) => s.x > 430 && s.x < 850 && s.y > 635);
  const popupsSpaced = (w) => w.combo.popups.every((p, i) => w.combo.popups.every((q, j) => i === j || Math.hypot(p.x - q.x, p.y - q.y) > (p.size >= 52 && q.size >= 52 ? 140 : 85)));
  const goodness = (w) => {
    if (w.time < 9 || w.combo.chain < 28 || w.combo.timer < 1.2 || w.score < 1800 || w.burstRing) return -1;
    if (!(w.player.y > 470 && w.player.y < 580 && w.player.x > 420 && w.player.x < 860)) return -1;
    if (!w.player.trail.some((t) => t.dashing && t.age < 0.25)) return -1;
    if (!w.combo.popups.some((p) => p.size >= 52 && p.age < 0.5 && p.y >= 470)) return -1;
    if (!popupsSpaced(w)) return -1;
    let g = centralShards(w) * 2 + Math.min(w.shards.length, 14) + Math.min(w.combo.chain, 60) / 20;
    if (w.combo.popups.every((p) => p.y >= 440)) g += 4;
    else if (w.combo.popups.every((p) => p.y >= 345)) g += 2;
    if (comboBandClear(w)) g += 3;
    if (hudBandClear(w)) g += 1;
    if (popupsSpaced(w)) g += 2;
    return g;
  };
  let best = null;
  let bestScore = -1;
  const steps = Math.floor(150 / STEP);
  for (let i = 0; i < steps; i++) {
    const { move, dash } = aggressivePilot(world);
    stepWorld(world, move, dash, STEP);
    const g = goodness(world);
    if (g > bestScore) { bestScore = g; best = snapshotWorld(world); }
  }
  if (best) Object.assign(world, JSON.parse(JSON.stringify(best)));
  world.banner = null;
  blinkOn(world);
}

// Combo: deep in a chain with a full PULSE and shards crowding the ring,
// frozen just after the burst dash fires — the PRISM BURST ring expanding,
// per-shard payoff popups up, particles still flying. The chain's payoff,
// not just its charge.
function stageCombo(world) {
  startRun(world);
  const nearRing = (w) => w.shards.filter((s) => Math.hypot(s.x - w.player.x, s.y - w.player.y) <= 215).length;
  // Phase A: a deep chain with shards crowding the ring and the dash
  // ready. PULSE is topped up at the trigger moment (a full meter is a
  // state real play reaches; the pilot would otherwise spend it on an
  // earlier dash before the chain and the crowd align).
  runSteps(world, 120, aggressivePilot, (w) => w.combo.multiplier >= 6 && w.shards.length >= 6 && nearRing(w) >= 3 && w.player.dashCooldown <= 0 && w.player.x > 420 && w.player.x < 860 && w.player.y > 320 && w.player.y < 540);
  world.combo.pulse = 100;
  const { shard } = nearestShard(world);
  const dx = shard ? shard.x - world.player.x : 1;
  const dy = shard ? shard.y - world.player.y : 0;
  const len = Math.hypot(dx, dy) || 1;
  stepWorld(world, { x: dx / len, y: dy / len }, true, STEP);
  runSteps(world, 0.35, () => ({ move: { x: 0, y: 0 }, dash: false }), (w) => w.burstRing && w.burstRing.age >= 0.28);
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
