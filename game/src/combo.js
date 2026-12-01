// The scoring heart: dashing through shards builds a combo, the combo
// raises the multiplier, and the multiplier is what pays for risk. Grazing
// a shard without touching it charges the PULSE; a full PULSE turns the
// next dash into a PRISM BURST that clears a ring of shards.
import { COMBO } from './config.js';

export function makeCombo() {
  return {
    chain: 0,
    multiplier: 1,
    bestMultiplier: 1,
    timer: 0,
    pulse: 0,
    popups: [],
  };
}

export function multiplierFor(chain) {
  return Math.min(COMBO.maxMultiplier, 1 + Math.floor(chain / COMBO.perMultiplier));
}

export function addPopup(combo, x, y, text, size, color) {
  combo.popups.push({ x, y: Math.max(178, y), text, size, color, age: 0, life: 1.05 });
  if (combo.popups.length > 14) combo.popups.shift();
}

// A shard destroyed by a dash: chain grows, points scale with multiplier.
export function onDashKill(combo, shard) {
  combo.chain += 1;
  combo.timer = COMBO.decaySeconds;
  combo.multiplier = multiplierFor(combo.chain);
  combo.bestMultiplier = Math.max(combo.bestMultiplier, combo.multiplier);
  const points = shard.points * combo.multiplier;
  addPopup(combo, shard.x, shard.y - 26, `+${points}`, combo.multiplier >= 5 ? 76 : 52, '#fef08a');
  return points;
}

// A near miss: small points, real PULSE charge. Risk without contact pays.
export function onGraze(combo, shard) {
  const points = COMBO.grazePoints * combo.multiplier;
  combo.pulse = Math.min(100, combo.pulse + COMBO.grazeCharge);
  const recentGraze = combo.popups.some((p) => p.text.startsWith('GRAZE') && p.age < 0.45);
  if (!recentGraze) addPopup(combo, shard.x, shard.y + 36, `GRAZE +${points}`, 30, '#a5f3fc');
  return points;
}

export function onBurstKill(combo, shard) {
  combo.chain += 1;
  combo.timer = COMBO.decaySeconds;
  combo.multiplier = multiplierFor(combo.chain);
  combo.bestMultiplier = Math.max(combo.bestMultiplier, combo.multiplier);
  return COMBO.burstPointsPerShard * combo.multiplier;
}

export function stepCombo(combo, dt) {
  if (combo.chain > 0) {
    combo.timer -= dt;
    if (combo.timer <= 0) {
      combo.chain = 0;
      combo.multiplier = 1;
      combo.timer = 0;
    }
  }
  for (const popup of combo.popups) {
    popup.age += dt;
    popup.y -= 42 * dt;
  }
  combo.popups = combo.popups.filter((popup) => popup.age < popup.life);
}
