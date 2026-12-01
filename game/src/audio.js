// Synthesized sound: short WebAudio blips, no audio files. Dash whoosh,
// shard shatter pitched by the combo, graze tick, burst chord, death thud.
let ctx = null;

function ensure() {
  if (ctx === null) {
    try { ctx = new AudioContext(); } catch { ctx = false; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx || null;
}

function tone(freq, seconds, type, gain, slideTo) {
  const audio = ensure();
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  const now = audio.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(amp).connect(audio.destination);
  osc.start(now);
  osc.stop(now + seconds);
}

export const sfx = {
  dash() { tone(320, 0.16, 'sawtooth', 0.05, 980); },
  shatter(multiplier) { tone(520 + multiplier * 70, 0.12, 'square', 0.06, 180); },
  graze() { tone(1180, 0.05, 'sine', 0.04); },
  burst() { tone(196, 0.4, 'sawtooth', 0.09, 784); tone(392, 0.35, 'square', 0.05, 1175); },
  death() { tone(220, 0.5, 'sawtooth', 0.1, 40); },
  wave() { tone(440, 0.18, 'square', 0.05); tone(660, 0.22, 'square', 0.05); },
  over() { tone(330, 0.3, 'triangle', 0.08); tone(220, 0.45, 'triangle', 0.08); },
};
