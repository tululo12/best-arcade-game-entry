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
// the orb caught mid-dash with its trail crossing a crowded centre, all
// three shard kinds on screen, so the biggest cell reads as a living
// arena. The demo is searched for its best frame: hard requirements first
// (a real x9 chain at full lives, dense centre, trail crossing it, a fresh
// kill popup in the lower arena, text bands clear), then a goodness score
// over shard density, trail span and charge.
function snapshotWorld(w) {
  return JSON.parse(JSON.stringify({
    score: w.score, lives: w.lives, wave: w.wave, time: w.time, kills: w.kills,
    grazes: w.grazes, deathReason: w.deathReason, banner: w.banner,
    burstRing: w.burstRing, player: w.player, combo: w.combo,
    shards: w.shards, particles: w.particles,
  }));
}

// The cover demo pilot: build a deep chain like the aggressive pilot,
// then hold low-centre ground and harvest shards as they converge —
// seekers home in on the orb, so a centred orb gathers the living field
// the cover needs instead of chasing the last shards to the edges.
// Every step still runs the real rules; only the inputs differ.
export function coverPilot(world) {
  if (world.combo.chain < 34 || world.score < 2400 || world.combo.timer < 1.2) {
    return aggressivePilot(world);
  }
  // Aggressive hunting, but anchored: chase central shards (or any shard
  // already close), and drift back to low-centre ground instead of
  // following the last edge shards out of the frame.
  const { shard, dist } = nearestShard(world);
  const ready = world.player.dashCooldown <= 0;
  const shardCentral = shard && shard.x > 380 && shard.x < 900 && shard.y > 280 && shard.y < 600;
  if (shard && (shardCentral || dist < 200)) {
    const dx = (shard.x - world.player.x) / (dist || 1);
    const dy = (shard.y - world.player.y) / (dist || 1);
    if (ready) return { move: { x: dx, y: dy }, dash: dist < 185 };
    if (dist < 95) return { move: { x: -dx, y: -dy }, dash: false };
    return { move: { x: dx, y: dy }, dash: false };
  }
  if (shard && dist < 95) {
    return { move: { x: -(shard.x - world.player.x) / (dist || 1), y: -(shard.y - world.player.y) / (dist || 1) }, dash: false };
  }
  const dx = 640 - world.player.x;
  const dy = 505 - world.player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { move: { x: dx / len, y: dy / len }, dash: false };
}

// The cover compose pilot: hold low-centre ground and let the field
// gather — seekers home in on the orb, so a centred orb that only
// dashes to refresh its chain (or to survive) accumulates a living
// centre instead of thinning it. Grazes along the way charge the PULSE.
export function composePilot(world) {
  const { shard, dist } = nearestShard(world);
  const ready = world.player.dashCooldown <= 0;
  if (ready && (world.combo.timer < 1.15 || dist < 60)) {
    // Refresh the chain (or survive) like the aggressive pilot. The
    // refresh target is a low shard outside the centre box when one is
    // in reach: its popup lands in the lower arena and the gathered
    // centre keeps its density. A low shard across the centre line is
    // next best, so the dash trail streaks through the middle.
    let target = shard;
    let targetDist = dist;
    if (world.combo.timer < 1.15 && dist >= 60) {
      const tiers = [
        (s) => s.y > 505 && (s.x < 470 || s.x > 810),
        (s) => s.y > 505 && ((world.player.x < 640 && s.x > 640) || (world.player.x > 640 && s.x < 640)),
        (s) => s.y > 505,
      ];
      for (const inTier of tiers) {
        let best = null;
        let bestDist = Infinity;
        for (const s of world.shards) {
          if (!inTier(s)) continue;
          const d = Math.hypot(s.x - world.player.x, s.y - world.player.y);
          if (d < bestDist) { bestDist = d; best = s; }
        }
        if (best && bestDist < 320) { target = best; targetDist = bestDist; break; }
      }
    }
    if (target) {
      const dx = (target.x - world.player.x) / (targetDist || 1);
      const dy = (target.y - world.player.y) / (targetDist || 1);
      return { move: { x: dx, y: dy }, dash: targetDist < 185 };
    }
  }
  // Steering: drift to low-centre ground while every nearby shard pushes
  // the orb away — the field gathers in a ring around the orb instead of
  // catching it. The push radius tightens while the PULSE still needs
  // grazes to charge.
  const pushRadius = world.combo.pulse < 60 ? 102 : 138;
  let mx = (640 - world.player.x) / 620;
  let my = (540 - world.player.y) / 620;
  for (const s of world.shards) {
    const dx = world.player.x - s.x;
    const dy = world.player.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < pushRadius) {
      const weight = ((pushRadius - d) / pushRadius) * 2.4;
      mx += (dx / d) * weight;
      my += (dy / d) * weight;
    }
  }
  const len = Math.hypot(mx, my) || 1;
  return { move: { x: mx / len, y: my / len }, dash: false };
}

function stageCover(world) {
  world.demo = true;
  world.screen = SCREEN_TITLE;
  const centralShards = (w) => w.shards.filter((s) => s.x > 400 && s.x < 880 && s.y > 300 && s.y < 580).length;
  const centreBoxShards = (w) => w.shards.filter((s) => s.x > 480 && s.x < 800 && s.y > 440 && s.y < 600).length;
  const kindCount = (w, kind) => w.shards.filter((s) => s.kind === kind).length;
  // Text bands the frame must keep clear: the combo block is a hard gate,
  // the title glyphs too; subtitle and controls lines earn bonuses.
  const comboBandClear = (w) => !w.shards.some((s) => s.x > 455 && s.x < 825 && s.y > 345 && s.y < 452);
  const titleBandClear = (w) => !w.shards.some((s) => s.x > 320 && s.x < 960 && s.y > 140 && s.y < 252);
  const subtitleBandClear = (w) => !w.shards.some((s) => s.x > 290 && s.x < 990 && s.y > 252 && s.y < 292);
  const controlsBandClear = (w) => !w.shards.some((s) => s.x > 165 && s.x < 1115 && s.y > 302 && s.y < 330);
  const hudBandClear = (w) => !w.shards.some((s) => s.x > 430 && s.x < 850 && s.y > 635);
  const popupsSpaced = (w) => w.combo.popups.every((p, i) => w.combo.popups.every((q, j) => i === j || Math.hypot(p.x - q.x, p.y - q.y) > (p.size >= 52 && q.size >= 52 ? 140 : 85)));
  // The dash trail must streak through the centre zone, not pool at one
  // side: several dashing points inside x 590–690 with a real span.
  const trailCrossing = (w) => {
    const dashing = w.player.trail.filter((t) => t.dashing && t.age < 0.3);
    if (dashing.length < 6) return 0;
    const xs = dashing.map((t) => t.x);
    const span = Math.max(...xs) - Math.min(...xs);
    const throughCentre = dashing.filter((t) => t.x > 590 && t.x < 690).length >= 4;
    return throughCentre ? span : 0;
  };
  const goodness = (w, density) => {
    if (w.lives !== 3 || w.combo.chain < 32 || w.combo.timer < 1.2 || w.score < 2200 || w.burstRing) return -1;
    if (w.shards.length < density.shards || centralShards(w) < density.central || centreBoxShards(w) < density.centreBox) return -1;
    if (kindCount(w, 'seeker') < 1 || kindCount(w, 'splitter') < 1) return -1;
    if (w.combo.pulse < 50) return -1;
    if (!(w.player.y > 460 && w.player.y < 550 && w.player.x > 400 && w.player.x < 880)) return -1;
    if (trailCrossing(w) < 50) return -1;
    if (!w.combo.popups.some((p) => p.size >= 52 && p.age < 0.6 && p.y >= 460)) return -1;
    if (!popupsSpaced(w) || !comboBandClear(w)) return -1;
    let g = centreBoxShards(w) * 4 + centralShards(w) * 2 + Math.min(w.shards.length, 16) * 1.5;
    g += trailCrossing(w) / 40 + Math.min(w.combo.chain, 60) / 20 + w.combo.pulse / 25;
    g += Math.min(kindCount(w, 'seeker'), 3) + Math.min(kindCount(w, 'splitter'), 3);
    if (w.combo.popups.every((p) => p.y >= 440)) g += 4;
    else if (w.combo.popups.every((p) => p.y >= 345)) g += 2;
    if (titleBandClear(w)) g += 3;
    if (subtitleBandClear(w)) g += 2;
    if (controlsBandClear(w)) g += 1;
    if (hudBandClear(w)) g += 1;
    return g;
  };
  // Phase A: build the deep chain at full lives, and keep that state.
  runSteps(world, 150, coverPilot, (w) => w.combo.chain >= 36 && w.lives === 3 && w.score >= 2400);
  const built = snapshotWorld(world);
  // Phase B: compose from the built state in several branches. Each
  // branch starts a fresh dense wave (the chain carries across waves in
  // real play, so this is a wave-start state), holds the centre while
  // the seekers gather, and keeps the best frame the real rules produce.
  // Strict density first; relaxed branches if it never aligns.
  let best = null;
  let bestScore = -1;
  // The freeze frame is triggered, not stumbled into: compose until the
  // field is gathered and every static gate holds, then fire one dash
  // at a low shard outside the centre box — the kill popup lands low,
  // the trail streaks through the centre, the chain timer resets, and
  // the gathered centre keeps its density. Freeze-check the next 0.7s.
  const triggerReady = (w) => {
    if (w.lives !== 3 || w.combo.chain < 32 || w.combo.timer < 0.4 || w.combo.timer > 1.6) return null;
    if (w.score < 2200 || w.burstRing || w.player.dashCooldown > 0) return null;
    if (w.shards.length < 12) return null;
    if (kindCount(w, 'seeker') < 1 || kindCount(w, 'splitter') < 1 || w.combo.pulse < 50) return null;
    if (!(w.player.y > 460 && w.player.y < 550 && w.player.x > 520 && w.player.x < 760)) return null;
    if (!comboBandClear(w)) return null;
    let target = null;
    let targetDist = Infinity;
    for (const s of w.shards) {
      if (s.y <= 500 || (s.x >= 510 && s.x <= 770)) continue;
      const d = Math.hypot(s.x - w.player.x, s.y - w.player.y);
      if (d < 260 && d < targetDist) { target = s; targetDist = d; }
    }
    if (!target) return null;
    // The kill popup must land clear of any big popup already up.
    const popupClear = w.combo.popups.every((p) => p.size < 52 || Math.hypot(p.x - target.x, p.y - (target.y - 26)) > 180);
    if (!popupClear) return null;
    // Density must survive the kill: discount the target itself.
    const inCentral = target.x > 400 && target.x < 880 && target.y > 300 && target.y < 580 ? 1 : 0;
    const inCentreBox = target.x > 480 && target.x < 800 && target.y > 440 && target.y < 600 ? 1 : 0;
    if (centralShards(w) - inCentral < 5 || centreBoxShards(w) - inCentreBox < 3) return null;
    return target;
  };
  const compose = (seconds, density, wave) => {
    Object.assign(world, JSON.parse(JSON.stringify(built)));
    world.wave = wave;
    world.shards = spawnWave(wave, world.rng, world.player);
    world.banner = null;
    let targetId = null;
    let freezeWindow = 0;
    const steps = Math.floor(seconds / STEP);
    for (let i = 0; i < steps; i++) {
      if (targetId === null) {
        // Check the trigger before the compose pilot spends the refresh
        // dash itself: the choreographed dash is the refresh.
        const target = triggerReady(world);
        if (target) { targetId = target.id; freezeWindow = 0; continue; }
        const { move, dash } = composePilot(world);
        stepWorld(world, move, dash, STEP);
        if (world.wave !== wave || world.lives < 3) break;
      } else {
        const target = world.shards.find((s) => s.id === targetId);
        if (!target) { targetId = null; continue; }
        const d = Math.hypot(target.x - world.player.x, target.y - world.player.y) || 1;
        stepWorld(world, { x: (target.x - world.player.x) / d, y: (target.y - world.player.y) / d }, d < 185, STEP);
        freezeWindow += STEP;
        const g = goodness(world, density);
        if (g > bestScore) { bestScore = g; best = snapshotWorld(world); }
        if (freezeWindow > 1.0) targetId = null;
      }
    }
  };
  for (let attempt = 0; attempt < 10 && !best; attempt++) compose(30, { shards: 11, central: 5, centreBox: 3 }, attempt % 2 === 0 ? 7 : 8);
  // A few more branches to beat the first qualifying frame on goodness.
  if (best) for (let attempt = 0; attempt < 6; attempt++) compose(30, { shards: 11, central: 5, centreBox: 3 }, attempt % 2 === 0 ? 8 : 7);
  if (!best) for (let attempt = 0; attempt < 6 && !best; attempt++) compose(30, { shards: 10, central: 4, centreBox: 2 }, attempt % 2 === 0 ? 7 : 8);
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

// Surge: wave 5's ring of seekers and splitters closes in and a seeker
// catches the orb — the respawn moment frozen with its banner up, the
// death reason named, the shield ring on, one life spent, and the chain
// already restarted by a dash kill. One frame proves the escalation, the
// banner system, and that every death explains itself.
function seekerPilot(world) {
  let best = null;
  let bestDist = Infinity;
  for (const shard of world.shards) {
    if (shard.kind !== 'seeker') continue;
    const dist = Math.hypot(shard.x - world.player.x, shard.y - world.player.y);
    if (dist < bestDist) { bestDist = dist; best = shard; }
  }
  if (!best) return carelessPilot(world);
  return { move: { x: (best.x - world.player.x) / (bestDist || 1), y: (best.y - world.player.y) / (bestDist || 1) }, dash: false };
}

function stageSurge(world) {
  startRun(world);
  runSteps(world, 20, aggressivePilot, (w) => w.score > 500);
  world.wave = 5;
  world.shards = spawnWave(5, world.rng, world.player);
  // Walk at a seeker without dashing: the seeker wins, a life is spent,
  // and the respawn banner names the reason.
  runSteps(world, 12, seekerPilot, (w) => w.lives < 3);
  // Respawned at centre under the banner: drop into open ground below
  // the banner band first, then dash-kill to restart the chain — the
  // kill popup lands under the banner text instead of behind it.
  // Freeze while the banner, the shield and the popup are all still up.
  const recoverPilot = (w) => {
    if (w.combo.chain < 1 && w.player.y < 520 && w.banner && w.banner.age < 0.5) {
      const dx = 640 - w.player.x;
      const dy = 545 - w.player.y;
      const len = Math.hypot(dx, dy) || 1;
      return { move: { x: dx / len, y: dy / len }, dash: false };
    }
    if (w.combo.chain < 1) {
      // Dash-kill a low shard so the popup lands below the banner band.
      let target = null;
      let targetDist = Infinity;
      for (const s of w.shards) {
        if (s.y <= 490) continue;
        const d = Math.hypot(s.x - w.player.x, s.y - w.player.y);
        if (d < targetDist) { targetDist = d; target = s; }
      }
      if (target) {
        const dx = (target.x - w.player.x) / (targetDist || 1);
        const dy = (target.y - w.player.y) / (targetDist || 1);
        return { move: { x: dx, y: dy }, dash: targetDist < 185 && w.player.dashCooldown <= 0 };
      }
      return aggressivePilot(w);
    }
    const dx = 640 - w.player.x;
    const dy = 545 - w.player.y;
    const len = Math.hypot(dx, dy) || 1;
    return { move: { x: dx / len, y: dy / len }, dash: false };
  };
  runSteps(world, 1.5, recoverPilot, (w) =>
    w.combo.chain >= 1 && w.player.y > 480 && w.player.shield > 0.2 &&
    w.banner && w.banner.age >= 0.4 &&
    w.combo.popups.every((p) => p.y >= 460) &&
    w.combo.popups.some((p) => p.size >= 52 && p.age < 0.8));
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
