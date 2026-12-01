// Every tuning number of PRISM DASH in one place: the arena, the player,
// the dash that is the whole game, the three shard kinds, and the waves.
export const FIELD = { width: 1280, height: 720, top: 92 };
export const STEP = 1 / 120;

export const PLAYER = {
  radius: 14,
  speed: 330,
  dashSpeed: 980,
  dashTime: 0.24,
  dashCooldown: 0.85,
  respawnShield: 1.6,
  startLives: 3,
};

export const COMBO = {
  decaySeconds: 2.4,
  perMultiplier: 4,
  maxMultiplier: 9,
  grazePoints: 5,
  grazeRadius: 52,
  grazeCharge: 9,
  burstRadius: 200,
  burstPointsPerShard: 25,
};

export const SHARDS = {
  drifter: { radius: 16, speed: 62, points: 10, color: '#22d3ee' },
  seeker: { radius: 15, speed: 96, points: 20, color: '#f0f' },
  splitter: { radius: 25, speed: 48, points: 30, color: '#fb923c' },
  mini: { radius: 10, speed: 120, points: 5, color: '#fdba74' },
};

// Wave recipes: counts per kind. Every fifth wave is a SURGE ring.
export function waveRecipe(wave) {
  const surge = wave % 5 === 0;
  return {
    surge,
    drifter: 5 + wave,
    seeker: wave >= 2 ? 2 + Math.floor(wave * 0.9) : 0,
    splitter: wave >= 3 ? 1 + Math.floor(wave / 2) : 0,
    speedScale: 1 + (wave - 1) * 0.07,
  };
}
