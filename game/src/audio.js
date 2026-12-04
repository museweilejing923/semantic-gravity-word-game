// Semantic Gravity sound: tiny synthesized tones, no audio files. The guess
// tone rises with the pull, so a player can hear the word getting closer
// before they read the meter. All failures are silent by design.

let context = null;

/** Lazily create the WebAudio context on the first user gesture. */
function audioContext() {
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

/** One short sine blip at a frequency, with a soft decay envelope. */
function blip(frequency, delay = 0, duration = 0.14, gain = 0.08) {
  const ctx = audioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration);
}

/** Guess feedback: pitch climbs with the pull (200 Hz cold → 800 Hz exact). */
export function playPullTone(pull) {
  blip(200 + pull * 6, 0, 0.16, 0.09);
}

/** A clue unlocked: two rising notes. */
export function playUnlockTone() {
  blip(660, 0, 0.12);
  blip(990, 0.1, 0.18);
}

/** Rejected guess: a low, dull thud. */
export function playRejectTone() {
  blip(140, 0, 0.18, 0.07);
}

/** Slingshot: a quick two-note sweep upward. */
export function playSlingshotTone() {
  blip(520, 0, 0.1);
  blip(780, 0.08, 0.14);
}

/** Orbit lock: three rising notes and a bright landing. */
export function playOrbitTone() {
  [523, 659, 784, 1174].forEach((frequency, i) => blip(frequency, i * 0.09, 0.2, 0.1));
}

/** Win: a little four-note orbit. */
export function playWinTone() {
  [523, 659, 784, 1046].forEach((frequency, i) => blip(frequency, i * 0.11, 0.22, 0.09));
}

/** Loss: two falling notes into deep space. */
export function playLossTone() {
  blip(330, 0, 0.2);
  blip(196, 0.16, 0.3);
}
