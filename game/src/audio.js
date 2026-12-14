// Ronda Senja — tiny WebAudio sound effects, no audio files needed.
let ctx = null;
let muted = false;
export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch { /* sound is decoration; never break the game */ }
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle'),
  move: () => tone(330, 0.12, 'sine', 0.05, 120),
  hit: () => { tone(180, 0.16, 'square', 0.07, -90); tone(90, 0.2, 'sine', 0.1, -40); },
  miss: () => tone(520, 0.18, 'sine', 0.05, -260),
  crit: () => { tone(880, 0.12, 'square', 0.06); setTimeout(() => tone(1320, 0.18, 'square', 0.06), 70); },
  heal: () => { tone(523, 0.16, 'sine', 0.06); setTimeout(() => tone(784, 0.22, 'sine', 0.06), 110); },
  down: () => tone(220, 0.4, 'sawtooth', 0.06, -150),
  turn: () => tone(440, 0.14, 'triangle', 0.07, 220),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.08), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.08), i * 170)),
};
