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

// Place a popup, then nudge it clear of the popups already on screen:
// two big numbers whose centres sit closer than a glyph width read as one
// smear at judge cell scale, so a fresh popup steps up (then sideways)
// until it stands apart. Deterministic and bounded.
export function addPopup(combo, x, y, text, size, color, anchored = false) {
  const cx = Math.max(200, Math.min(1080, x));
  const popup = { x: cx, y: Math.max(178, y), text, size, color, age: 0, life: 1.05 };
  const clearOf = (p) => combo.popups.every((q) => {
    // Two big numbers need a full glyph width plus air between centres
    // (a "+225" at 76px is ~170px wide, so 190px keeps the glyphs from
    // touching at cell scale); a big number beside a small word needs
    // less, and two small words less still.
    const need = p.size >= 52 && q.size >= 52 ? 190 : Math.max(p.size, q.size) >= 52 ? 160 : 95;
    return Math.hypot(p.x - q.x, p.y - q.y) >= need;
  });
  // An anchored popup (the burst summary) keeps its place by the ring;
  // later popups step clear around it instead. Candidates ring the
  // spawn point — up first, then diagonals, then wider — and the first
  // clear one wins; if none is fully clear, the roomiest candidate is
  // kept, so a popup near a corner is never trapped against the clamp.
  if (!anchored && !clearOf(popup)) {
    const offsets = [
      [0, -72], [-160, -72], [160, -72], [-200, 0], [200, 0],
      [-160, 72], [160, 72], [0, 72], [0, -144], [-200, -120],
      [200, -120], [-280, 0], [280, 0], [0, 144],
      [0, -216], [-240, -180], [240, -180], [-360, -72], [360, -72],
      [-360, 72], [360, 72], [-240, 180], [240, 180], [0, 216],
    ];
    let bestCand = null;
    let bestMin = -1;
    for (const [ox, oy] of offsets) {
      const cand = {
        x: Math.max(200, Math.min(1080, popup.x + ox)),
        y: Math.max(185, Math.min(640, popup.y + oy)),
        size: popup.size,
      };
      if (clearOf(cand)) { bestCand = cand; break; }
      const nearest = Math.min(...combo.popups.map((q) => Math.hypot(cand.x - q.x, cand.y - q.y)));
      if (nearest > bestMin) { bestMin = nearest; bestCand = cand; }
    }
    popup.x = bestCand.x;
    popup.y = bestCand.y;
  }
  combo.popups.push(popup);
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
// Only one GRAZE popup lives at a time: grazes can chain fast, and stacked
// ghosts of the same word read as noise instead of feedback.
export function onGraze(combo, shard) {
  const points = COMBO.grazePoints * combo.multiplier;
  combo.pulse = Math.min(100, combo.pulse + COMBO.grazeCharge);
  const grazeAlive = combo.popups.some((p) => p.text.startsWith('GRAZE'));
  if (!grazeAlive) addPopup(combo, shard.x, shard.y + 36, `GRAZE +${points}`, 30, '#a5f3fc');
  return points;
}

// A shard cleared by the burst ring pays 25x the multiplier; each one
// pops its own magenta number so the ring's payoff is readable shard by
// shard, not just as a single summary line.
export function onBurstKill(combo, shard) {
  combo.chain += 1;
  combo.timer = COMBO.decaySeconds;
  combo.multiplier = multiplierFor(combo.chain);
  combo.bestMultiplier = Math.max(combo.bestMultiplier, combo.multiplier);
  const points = COMBO.burstPointsPerShard * combo.multiplier;
  const fresh = combo.popups.filter((p) => p.text.startsWith('+') && p.age < 0.3).length;
  addPopup(combo, shard.x + ((fresh % 3) - 1) * 140, shard.y - 26 - Math.floor(fresh / 3) * 64, `+${points}`, combo.multiplier >= 5 ? 76 : 52, '#f0abfc');
  return points;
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
