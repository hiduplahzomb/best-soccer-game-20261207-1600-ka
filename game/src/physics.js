// Ball physics: rolling, rising shots, the CURL SHOT's sideways bend, and
// goal-mouth collisions. A curl shot bends because a sideways force keeps
// pushing the ball while it flies; a straight shot has none of that.

import { MATCH, KMH_PER_PX_S } from './config.js';
import { clamp } from './rng.js';

// The goal mouth in pitch space: the ball must cross a goal line between
// these y values and below this height to count as a goal.
export const GOAL_MOUTH = { top: 150, bottom: 300, maxZ: 46 };

// How hard a full-charge curl bends the ball sideways, in px/s^2. At full
// charge from 270 px out the bend is about 44 px by the goal line — more
// than a diving keeper can reach, which is the whole point of the curl.
export const CURL_ACCEL = 1200;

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
    shot: null, // { id, curl, shooter, team, speedKmh } while a shot flies
  };
}

// Power and curl grow together while the shot button is held: 0..1.
export function chargeFromHold(holdSeconds) {
  return clamp(holdSeconds / MATCH.maxChargeSeconds, 0, 1);
}

// Where a shot is aimed: W held at release picks the top corner, S the
// bottom corner, neither the middle of the goal. The same function picks
// the aim for the live shot and for the preview arc, so the arc can never
// disagree with the shot.
export function shotAimY(ballY, aimUp, aimDown) {
  if (aimUp) return 170;
  if (aimDown) return 280;
  return 225;
}

// Release a curl shot toward a goal: dir 1 attacks the right-hand goal,
// dir -1 the left-hand one. The further the charge, the faster and
// bendier the shot. The launch height is picked so the ball is still below
// 40 px when it reaches the goal line at any charge — high enough to stay
// airborne, low enough for the keeper to reach.
export function releaseCurlShot(ball, charge, aimY, dir = 1) {
  const power = 380 + charge * 620; // px/s
  const goalX = dir > 0 ? 1140 : 0;
  // Aim at the chosen corner: the straight-line path reaches aimY exactly
  // at the goal line, so W/S really pick the top / bottom corner. The curl
  // then bends the ball away from that line — toward the corner or out.
  const flightSeconds = Math.abs(goalX - ball.x) / power;
  ball.vx = power * dir;
  ball.vy = clamp((aimY - ball.y) / Math.max(flightSeconds, 0.05), -450, 450);
  ball.vz = 190 + charge * 20;
  // Curl bends the ball sideways (in y) while it flies: a shot aimed above
  // the ball bends further up, a shot aimed low bends further down.
  ball.curl = charge * CURL_ACCEL * (aimY < ball.y ? -1 : 1);
  ball.spin = charge * 14;
  ball.speedKmh = Math.round(Math.hypot(ball.vx, ball.vy) * KMH_PER_PX_S);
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
  ball.speedKmh = Math.round(power * KMH_PER_PX_S);
}

// Fly a copy of the ball through a shot, one 1/60 s step at a time, and
// return the pitch-space points it passes through. The preview arc draws
// these points, so the arc is a simulation of the real shot, not a sketch
// of it: same release, same curl, same gravity, same friction.
export function simulateShot(ball, charge, aimY) {
  const ghost = {
    ...ball,
    trail: [],
    shot: null,
  };
  releaseCurlShot(ghost, charge, aimY);
  const points = [{ x: ghost.x, y: ghost.y, z: ghost.z }];
  const dt = 1 / 60;
  for (let i = 0; i < 60; i++) {
    updateBall(ghost, dt);
    points.push({ x: ghost.x, y: ghost.y, z: ghost.z });
    if (ghost.x >= 1140) break; // reached the goal line
    if (Math.hypot(ghost.vx, ghost.vy) < 10) break; // died on the grass
  }
  return points;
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
  ball.speedKmh = Math.round(speed * KMH_PER_PX_S);

  // A fading golden trail so a fast ball reads at speed.
  ball.trail.push({ x: ball.x, y: ball.y - ball.z, a: 0.55 });
  if (ball.trail.length > 14) ball.trail.shift();
  for (const t of ball.trail) t.a *= 0.92;
}

// Which team just scored, if the ball crossed a goal line inside the
// mouth: home attacks the right-hand goal, away the left-hand one.
// Pitch-space: the goal lines are x=0 and x=1140, the mouths y=150..300.
export function crossedGoalLine(ball) {
  const goalTop = GOAL_MOUTH.top;
  const goalBottom = GOAL_MOUTH.bottom;
  const insideMouth = ball.y > goalTop && ball.y < goalBottom && ball.z < GOAL_MOUTH.maxZ;
  if (ball.x >= 1138 && insideMouth) return 'home';
  if (ball.x <= 2 && insideMouth) return 'away';
  return null;
}

// Bounce off a goalpost; returns true when a post was hit.
export function bounceOffPost(ball) {
  const postY = [GOAL_MOUTH.top, GOAL_MOUTH.bottom];
  for (const py of postY) {
    for (const px of [0, 1140]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      if (dx * dx + dy * dy < 100 && ball.z < GOAL_MOUTH.maxZ) {
        ball.vx = -ball.vx * 0.6;
        ball.vy = -ball.vy * 0.4;
        ball.x = px + (dx >= 0 ? 12 : -12);
        return true;
      }
    }
  }
  return false;
}
