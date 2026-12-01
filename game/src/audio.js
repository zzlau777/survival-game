// Tiny synthesized sound effects (WebAudio, no audio files): a soft blip
// for a pickup, a thunk for building, a crack for a swing hit, a low snap
// for a wolf bite. Created lazily on the first user gesture.

let audioCtx = null;

function ensureContext() {
  if (audioCtx) return audioCtx;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}

function tone(freqFrom, freqTo, seconds, type, volume) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), ctx.currentTime + seconds);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

export const sfx = {
  unlock() {
    ensureContext();
  },
  pickup() {
    tone(520, 880, 0.09, 'sine', 0.08);
  },
  gatherTick() {
    tone(190, 120, 0.05, 'triangle', 0.04);
  },
  craft() {
    tone(140, 70, 0.16, 'square', 0.07);
  },
  eat() {
    tone(300, 420, 0.1, 'sine', 0.06);
  },
  swingHit() {
    tone(700, 160, 0.08, 'sawtooth', 0.06);
  },
  bitten() {
    tone(220, 60, 0.2, 'sawtooth', 0.1);
  },
  wolfSlain() {
    tone(420, 90, 0.28, 'triangle', 0.09);
  },
  nightfall() {
    tone(196, 98, 0.7, 'sine', 0.07);
  },
};
