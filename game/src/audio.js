// Procedural sound: every effect is synthesized with the Web Audio API —
// no audio files, no network. The context is created on the first user
// gesture, so browsers never block it as autoplay.

let audioCtx = null;
let crowdGain = null;

export function ensureAudio() {
  if (audioCtx) return;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // A low bed of crowd noise that swells after a goal.
    const buffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    crowdGain = audioCtx.createGain();
    crowdGain.gain.value = 0.015;
    noise.connect(filter).connect(crowdGain).connect(audioCtx.destination);
    noise.start();
  } catch {
    audioCtx = null;
  }
}

function tone(freq, duration, type = 'sine', volume = 0.12, when = 0) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime + when;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + duration);
}

export function playKick() {
  tone(120, 0.12, 'triangle', 0.2);
  tone(60, 0.1, 'sine', 0.18, 0.01);
}

export function playWhistle(times = 1) {
  for (let i = 0; i < times; i++) {
    tone(2350, 0.28, 'square', 0.05, i * 0.35);
    tone(2480, 0.28, 'square', 0.04, i * 0.35);
  }
}

export function playTackle() {
  tone(180, 0.08, 'sawtooth', 0.1);
}

export function playCrowdCheer() {
  if (!audioCtx || !crowdGain) return;
  const t = audioCtx.currentTime;
  crowdGain.gain.cancelScheduledValues(t);
  crowdGain.gain.setValueAtTime(0.09, t);
  crowdGain.gain.exponentialRampToValueAtTime(0.015, t + 4);
  tone(523, 0.4, 'sine', 0.06);
  tone(659, 0.4, 'sine', 0.06, 0.1);
  tone(784, 0.6, 'sine', 0.07, 0.2);
}
