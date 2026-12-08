// Team AI: the player controls the red striker; everyone else plays their
// role — teammates hold shape and offer passes, defenders press, and the
// keeper tracks the ball and dives at shots he can read.

import { clamp, distance } from './rng.js';

export function createPlayer(rosterEntry, teamKey, x, y) {
  return {
    name: rosterEntry.name,
    role: rosterEntry.role,
    number: rosterEntry.number,
    captain: !!rosterEntry.captain,
    striker: !!rosterEntry.striker,
    team: teamKey,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    speed: rosterEntry.role === 'ST' ? 205 : 175,
    stamina: 100,
    facing: teamKey === 'home' ? 1 : -1,
    diving: 0, // seconds left of a keeper dive; 0 means standing
    diveDir: 0,
    tackleCooldown: 0,
    celebrate: 0,
  };
}

function moveToward(player, tx, ty, dt, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const sp = player.speed * speedScale;
  player.x += (dx / len) * sp * dt;
  player.y += (dy / len) * sp * dt;
  player.facing = dx >= 0 ? 1 : -1;
}

function keepOnPitch(player) {
  // Pitch-space bounds (0..1140 by 0..450): the PITCH constants in config
  // are screen pixels for the renderer, not these coordinates.
  player.x = clamp(player.x, 14, 1126);
  player.y = clamp(player.y, 14, 436);
}

// The keeper shadows the ball along his line and dives at a hard shot.
export function updateKeeper(keeper, ball, dt) {
  if (keeper.diving > 0) {
    keeper.diving -= dt;
    keeper.y += keeper.diveDir * 420 * dt;
    keepOnPitch(keeper);
    return;
  }
  const goalX = keeper.team === 'home' ? 16 : 1124;
  const targetY = clamp(ball.y, 165, 285);
  keeper.x += (goalX - keeper.x) * 4 * dt;
  keeper.y += (targetY - keeper.y) * 3 * dt;
  // A shot he can read (low curl, close range) triggers a full dive.
  const shotSpeed = Math.hypot(ball.vx, ball.vy);
  const headingAtGoal =
    (keeper.team === 'home' && ball.vx < -260) || (keeper.team === 'away' && ball.vx > 260);
  if (headingAtGoal && shotSpeed > 300 && Math.abs(ball.x - keeper.x) < 420) {
    const read = ball.keeperRead ?? 0.4;
    if (read < 0.55 || Math.random() < 0.35) {
      keeper.diving = 0.55;
      keeper.diveDir = ball.y > keeper.y ? 1 : -1;
    }
  }
  keepOnPitch(keeper);
}

// An outfield teammate: hold the shape, drift toward the ball when it is
// near, and offer a passing lane when a teammate has it.
export function updateTeammate(player, ball, hasBall, dt) {
  if (player.role === 'GK') return;
  const ballNear = distance(player.x, player.y, ball.x, ball.y) < 170;
  if (hasBall) {
    // Spread out to give the carrier room.
    moveToward(player, player.homeX + player.facing * 60, player.homeY, dt, 0.5);
  } else if (ballNear) {
    moveToward(player, ball.x, ball.y, dt, 0.85);
  } else {
    moveToward(player, player.homeX, player.homeY, dt, 0.45);
  }
  keepOnPitch(player);
}

// A defender presses the ball carrier; the rest hold a compact shape.
// pressScale lets the caller soften the press (first-touch grace).
export function updateDefender(player, ball, ballTeam, dt, pressScale = 0.7) {
  if (player.role === 'GK') return;
  const isClosest = player.closestToBall === true;
  if (ballTeam === 'home' && isClosest) {
    moveToward(player, ball.x, ball.y, dt, pressScale);
  } else {
    const pressY = clamp(ball.y, 40, 410);
    moveToward(player, player.homeX, (player.homeY + pressY) / 2, dt, 0.5);
  }
  keepOnPitch(player);
}

// Mark, on each defender, who is closest to the ball this frame.
export function markClosestDefenders(defenders, ball) {
  let best = null;
  let bestD = Infinity;
  for (const d of defenders) {
    if (d.role === 'GK') continue;
    const dd = distance(d.x, d.y, ball.x, ball.y);
    d.closestToBall = false;
    if (dd < bestD) {
      bestD = dd;
      best = d;
    }
  }
  if (best) best.closestToBall = true;
}

// A timed tackle: only lands when the tackler is close and the timing window
// is fresh. A good tackle steals the ball and grants a momentum bonus.
export function attemptTackle(tackler, ball, ballOwner, nowMs) {
  if (tackler.tackleCooldown > nowMs) return { success: false, reason: 'cooling down' };
  tackler.tackleCooldown = nowMs + 900;
  const d = distance(tackler.x, tackler.y, ball.x, ball.y);
  if (d > 34) return { success: false, reason: 'too far' };
  if (!ballOwner || ballOwner.team === tackler.team) return { success: false, reason: 'no opponent ball' };
  ball.vx = tackler.facing * 260;
  ball.vy = (Math.random() - 0.5) * 200;
  ball.lastTouch = tackler.team;
  return { success: true, reason: 'clean tackle' };
}
