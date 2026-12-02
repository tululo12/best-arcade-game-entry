// The whole game state and its rules in one step function: move, dash,
// shatter, graze, die, advance the wave. Every death names its reason so
// the player always knows what killed them.
import { COMBO, PLAYER, waveRecipe } from './config.js';
import { makeCombo, onBurstKill, onDashKill, onGraze, stepCombo, addPopup } from './combo.js';
import { spawnWave, splitShard, stepShards } from './enemies.js';
import { burstHits, makePlayer, respawnPlayer, stepPlayer, tryDash } from './player.js';
import { makeRng } from './rng.js';
import { sfx } from './audio.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function makeWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    screen: SCREEN_TITLE,
    score: 0,
    lives: PLAYER.startLives,
    wave: 1,
    time: 0,
    player: makePlayer(),
    combo: makeCombo(),
    shards: [],
    particles: [],
    banner: null,
    deathReason: '',
    burstRing: null,
    kills: 0,
    grazes: 0,
    demo: false,
  };
  world.shards = spawnWave(1, rng, world.player);
  return world;
}

export function startRun(world) {
  world.screen = SCREEN_PLAY;
  world.score = 0;
  world.lives = PLAYER.startLives;
  world.wave = 1;
  world.time = 0;
  world.kills = 0;
  world.grazes = 0;
  world.combo = makeCombo();
  world.player = makePlayer();
  world.shards = spawnWave(1, world.rng, world.player);
  world.banner = { text: 'WAVE 1', sub: 'DASH THROUGH THE SHARDS', age: 0, life: 1.8 };
  world.deathReason = '';
  sfx.wave();
}

function shatter(world, shard, byBurst) {
  shard.active = false;
  world.kills += 1;
  world.score += byBurst ? onBurstKill(world.combo, shard) : onDashKill(world.combo, shard);
  for (let i = 0; i < 10; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const speed = world.rng.range(60, 300);
    world.particles.push({
      x: shard.x, y: shard.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      age: 0, life: world.rng.range(0.3, 0.7),
      color: shard.kind === 'seeker' ? '#f0f' : shard.kind === 'drifter' ? '#22d3ee' : '#fb923c',
      size: world.rng.range(2, 5),
    });
  }
  if (shard.kind === 'splitter') {
    const recipe = waveRecipe(world.wave);
    world.shards.push(...splitShard(shard, world.rng, recipe.speedScale));
  }
  sfx.shatter(world.combo.multiplier);
}

function die(world, shard) {
  world.lives -= 1;
  world.deathReason = shard.kind === 'seeker' ? 'A SEEKER CAUGHT YOU' : shard.kind === 'splitter' ? 'YOU TOUCHED A SPLITTER' : 'YOU TOUCHED A SHARD';
  world.combo.chain = 0;
  world.combo.multiplier = 1;
  world.combo.timer = 0;
  for (let i = 0; i < 26; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const speed = world.rng.range(80, 380);
    world.particles.push({
      x: world.player.x, y: world.player.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      age: 0, life: world.rng.range(0.4, 0.9), color: '#fde68a', size: world.rng.range(2, 6),
    });
  }
  sfx.death();
  if (world.lives <= 0) {
    world.screen = SCREEN_OVER;
    sfx.over();
  } else {
    respawnPlayer(world.player);
    world.banner = { text: world.deathReason, sub: 'DASH THROUGH IT — SPACE OR CLICK', age: 0, life: 1.6 };
  }
}

function nextWave(world) {
  world.wave += 1;
  const recipe = waveRecipe(world.wave);
  world.shards = spawnWave(world.wave, world.rng, world.player);
  world.banner = {
    text: recipe.surge ? `WAVE ${world.wave} — SURGE` : `WAVE ${world.wave}`,
    sub: world.wave === 2 ? 'SEEKERS HOME IN — KEEP MOVING'
      : world.wave === 3 ? 'SPLITTERS BREAK INTO MINIS'
      : recipe.surge ? 'THE RING CLOSES IN'
      : 'FASTER. DENSER. RICHER.',
    age: 0, life: 1.9,
  };
  sfx.wave();
}

// One fixed step. move is a unit vector; dash asks for a dash this step.
export function stepWorld(world, move, dash, dt) {
  world.time += dt;
  if (world.banner) {
    world.banner.age += dt;
    if (world.banner.age >= world.banner.life) world.banner = null;
  }
  if (world.burstRing) {
    world.burstRing.age += dt;
    if (world.burstRing.age > 0.45) world.burstRing = null;
  }
  for (const particle of world.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.92;
    particle.vy *= 0.92;
  }
  world.particles = world.particles.filter((particle) => particle.age < particle.life);
  stepCombo(world.combo, dt);
  if (world.screen !== SCREEN_PLAY && !world.demo) return;

  const player = world.player;
  if (dash) {
    const result = tryDash(player, world.combo, move);
    if (result === 'burst') {
      world.burstRing = { x: player.x, y: player.y, age: 0 };
      // The summary popup is placed first so it stays anchored to the
      // ring; the per-shard popups then step clear around it.
      const cleared = world.shards.filter((shard) => shard.active && burstHits(player, shard)).length;
      addPopup(world.combo, player.x, player.y - 70, `PRISM BURST x${cleared}`, 66, '#f0abfc', true);
      for (const shard of world.shards) {
        if (shard.active && burstHits(player, shard)) shatter(world, shard, true);
      }
      sfx.burst();
    } else if (result === 'dash') {
      sfx.dash();
    }
  }
  stepPlayer(player, move, dt);
  stepShards(world.shards, player, dt);

  for (const shard of world.shards) {
    if (!shard.active) continue;
    const dist = Math.hypot(shard.x - player.x, shard.y - player.y);
    const touch = dist <= shard.radius + player.radius;
    if (player.dashing > 0 && dist <= shard.radius + player.radius + 6) {
      shatter(world, shard, false);
    } else if (touch && player.shield <= 0) {
      die(world, shard);
      return;
    } else if (!touch && !shard.grazed && dist <= COMBO.grazeRadius + shard.radius) {
      shard.grazed = true;
      world.grazes += 1;
      world.score += onGraze(world.combo, shard);
      sfx.graze();
    }
    if (dist > COMBO.grazeRadius + shard.radius + 30) shard.grazed = false;
  }
  world.shards = world.shards.filter((shard) => shard.active);

  if (world.screen === SCREEN_PLAY && world.shards.length === 0) nextWave(world);
  if (world.demo && world.shards.length === 0) {
    world.wave += 1;
    world.shards = spawnWave(world.wave, world.rng, player);
  }
}
