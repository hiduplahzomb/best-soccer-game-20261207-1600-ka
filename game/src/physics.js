// Ball physics: rolling, rising shots, the CURL SHOT's sideways bend, and
// goal-mouth collisions. A curl shot bends because a sideways force keeps
// pushing the ball while it flies; a straight shot has none of that.

import { MATCH } from './config.js';
import { clamp } from './rng.js';

export function createBall(x, y) {
  return {
    x,
    y,
    z: 0, // height above the grass, in pixels
    vx: 0,
    vy: 0,
    vz: 0,
    curl: 0, // sideways acceleration while airborne, px/s^2
    spin: 0,
    speedKmh: 0,
    trail: [],
    lastTouch: 'home',
  };
}

// Power and curl grow together while the shot button is held: 0..1.
export function chargeFromHold(holdSeconds) {
  return clamp(holdSeconds / MATCH.maxChargeSeconds, 0, 1);
}

// Release a curl shot toward the away goal. The further the charge, the
// faster and bendier the shot — and the more the keeper can read it.
export function releaseCurlShot(ball, charge, aimY, keeperRead) {
  const power = 380 + charge * 620; // px/s
  const dir = 1; // home attacks the right-hand goal
  ball.vx = power * dir;
  ball.vy = (aimY - ball.y) * 2.2 + (Math.random() - 0.5) * 30;
  ball.vz = 90 + charge * 160;
  // Curl bends the ball sideways (in y) while it flies: a shot aimed above
  // the keeper bends further up, a shot aimed low bends further down.
  ball.curl = charge * 300 * (aimY < ball.y ? -1 : 1);
  ball.spin = charge * 14;
  ball.keeperRead = keeperRead;
  ball.speedKmh = Math.round((power / 10) * 0.36 * 10) / 10;
  return ball;
}

export function passBall(ball, targetX, targetY, power = 420) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / len) * power;
  ball.vy = (dy / len) * power;
  ball.vz = 0;
  ball.curl = 0;
  ball.speedKmh = Math.round((power / 10) * 0.36);
}

export function updateBall(ball, dt) {
  // Curl only bends the ball while it is in the air.
  if (ball.z > 2 || ball.vz > 0) {
    ball.vy += ball.curl * dt;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= 520 * dt; // gravity pulls a rising shot back down
  }
  if (ball.z < 0) {
    ball.z = 0;
    ball.vz = 0;
    ball.curl = 0;
  }
  // Rolling friction on the grass.
  const friction = ball.z > 0 ? 0.995 : 0.92;
  ball.vx *= Math.pow(friction, dt * 60);
  ball.vy *= Math.pow(friction, dt * 60);
  if (Math.abs(ball.vx) < 4) ball.vx = 0;
  if (Math.abs(ball.vy) < 4) ball.vy = 0;

  // Keep the ball on the pitch (pitch-space: 0..1140 by 0..450); bounce
  // off the touchlines, not the goal lines.
  const top = 6;
  const bottom = 444;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.5;
  }
  if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.5;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  ball.speedKmh = Math.round(speed * 0.36);

  // A fading golden trail so a fast ball reads at speed.
  ball.trail.push({ x: ball.x, y: ball.y - ball.z, a: 0.55 });
  if (ball.trail.length > 14) ball.trail.shift();
  for (const t of ball.trail) t.a *= 0.92;
}

// Which team just scored, if the ball crossed a goal line inside the
// mouth: home attacks the right-hand goal, away the left-hand one.
// Pitch-space: the goal lines are x=0 and x=1140, the mouths y=150..300.
export function crossedGoalLine(ball) {
  const goalTop = 150;
  const goalBottom = 300;
  const insideMouth = ball.y > goalTop && ball.y < goalBottom && ball.z < 46;
  if (ball.x >= 1138 && insideMouth) return 'home';
  if (ball.x <= 2 && insideMouth) return 'away';
  return null;
}

// Bounce off a goalpost; returns true when a post was hit.
export function bounceOffPost(ball) {
  const postY = [150, 300];
  for (const py of postY) {
    for (const px of [0, 1140]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      if (dx * dx + dy * dy < 100 && ball.z < 46) {
        ball.vx = -ball.vx * 0.6;
        ball.vy = -ball.vy * 0.4;
        ball.x = px + (dx >= 0 ? 12 : -12);
        return true;
      }
    }
  }
  return false;
}
