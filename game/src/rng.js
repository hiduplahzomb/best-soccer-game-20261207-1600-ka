// A tiny deterministic random generator (mulberry32) so the crowd, the
// confetti and every staged screenshot render exactly the same every run.

export function makeSeededRandom(seed) {
  let a = seed >>> 0;
  return function seededRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Format the match clock the way a broadcast does: 89:24.
export function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// A shot's distance from the goal mouth, in metres, for the telemetry strip.
export function shotDistanceMetres(ballX, pitchWidthPx, goalX) {
  const px = Math.abs(ballX - goalX);
  return Math.round((px / pitchWidthPx) * 105);
}
