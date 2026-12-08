// Team AI: the player controls the red striker; everyone else plays their
// role — teammates hold shape and offer passes, defenders press, and the
// keeper tracks the ball and dives at shots. A big curl makes the keeper
// commit sooner, but he dives at the ball's straight-line crossing point,
// so the bend — not his speed — is what beats him.

import { KEEPER } from './config.js';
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
    reactTimer: 0, // seconds until the keeper commits to a dive (0 = no shot)
    committed: false, // true once he has picked a dive for this shot
    diveTargetY: 225, // where the ball would cross the line flying straight
    shotId: 0, // id of the last shot this keeper reacted to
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

// How long this keeper takes to commit to a dive for a shot of this curl:
// 0.30 s for a straight shot, 0.12 s for a full curl.
export function reactionSeconds(curl) {
  return KEEPER.reactSlow - (KEEPER.reactSlow - KEEPER.reactFast) * clamp(curl, 0, 1);
}

// Arm a keeper for a shot that was just released toward his goal: note the
// straight-line crossing point and start his reaction clock. He only dives
// once the clock runs out, and only at that straight-line point — a shot
// that bends after he commits is what gets past him.
export function armKeeperReaction(keeper, ball) {
  if (!ball.shot || keeper.diving > 0) return;
  if (keeper.shotId === ball.shot.id) return;
  keeper.shotId = ball.shot.id;
  const goalX = keeper.team === 'home' ? 0 : 1140;
  const dx = goalX - ball.x;
  if (ball.vx === 0 || Math.sign(dx) !== Math.sign(ball.vx)) return;
  const flightSeconds = Math.abs(dx) / Math.abs(ball.vx);
  keeper.diveTargetY = ball.y + ball.vy * flightSeconds;
  keeper.reactTimer = reactionSeconds(ball.shot.curl);
  keeper.committed = false;
}

// The keeper shadows the ball along his line and dives at a shot once his
// reaction time has run out. While he waits he keeps tracking the ball, so
// a slow straight shot finds him already in place.
export function updateKeeper(keeper, ball, dt) {
  if (keeper.diving > 0) {
    keeper.diving -= dt;
    // Dive toward the straight-line point he committed to — and stop on
    // it. He does not get to chase the bend after committing; the bend is
    // what beats him.
    const next = keeper.y + keeper.diveDir * KEEPER.diveSpeed * dt;
    keeper.y =
      keeper.diveDir > 0
        ? Math.min(next, keeper.diveTargetY)
        : Math.max(next, keeper.diveTargetY);
    keepOnPitch(keeper);
    return;
  }
  const goalX = keeper.team === 'home' ? 16 : 1124;
  keeper.x += (goalX - keeper.x) * 4 * dt;
  // While a shot is flying he does NOT track the ball: his only answer to
  // a shot is the dive, committed after his reaction time, at the
  // straight-line crossing point. Tracking the bend would let him follow
  // a curl he is supposed to be beaten by. Between shots he shadows the
  // ball along his line as before.
  if (!ball.shot) {
    const targetY = clamp(ball.y, 165, 285);
    keeper.y += (targetY - keeper.y) * 3 * dt;
  }
  // Reaction over: commit to the dive at the straight-line crossing point.
  // A ball bending away from that point after the commit is what beats him.
  if (keeper.reactTimer > 0) {
    keeper.reactTimer -= dt;
    if (keeper.reactTimer <= 0 && !keeper.committed) {
      keeper.committed = true;
      const d = keeper.diveTargetY - keeper.y;
      const inRange = keeper.diveTargetY > 120 && keeper.diveTargetY < 330;
      if (Math.abs(d) > 6 && inRange) {
        keeper.diving = clamp(Math.abs(d) / KEEPER.diveSpeed, 0.12, 0.9);
        keeper.diveDir = Math.sign(d);
      }
    }
  }
  keepOnPitch(keeper);
}

// Try to save a shot: the ball moves up to 17 px a frame, so the check is
// the distance from the keeper to the ball's path between frames, not to
// one frozen position. Reach is 20 px standing, 34 px diving, and only a
// ball below 40 px high can be reached at all. A save bounces the ball
// back off the keeper and kills the shot. Returns the saved shot, or null.
export function tryKeeperSave(keeper, ball, prevX, prevY) {
  if (!ball.shot) return null;
  if (ball.z >= KEEPER.saveMaxZ) return null;
  const headingAtGoal =
    (keeper.team === 'home' && ball.vx < 0) || (keeper.team === 'away' && ball.vx > 0);
  if (!headingAtGoal) return null;
  const dx = ball.x - prevX;
  const dy = ball.y - prevY;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 0) {
    t = clamp(((keeper.x - prevX) * dx + (keeper.y - prevY) * dy) / lenSq, 0, 1);
  }
  const cx = prevX + dx * t;
  const cy = prevY + dy * t;
  const reach = keeper.diving > 0 ? KEEPER.reachDiving : KEEPER.reachStanding;
  if (Math.hypot(keeper.x - cx, keeper.y - cy) > reach) return null;
  const saved = ball.shot;
  ball.vx = -ball.vx * 0.3;
  ball.vy = -ball.vy * 0.3;
  ball.vz = Math.max(0, ball.vz * 0.3);
  ball.curl = 0;
  ball.shot = null;
  return saved;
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
// pressScale lets the caller soften the press (first-touch grace). The
// caller skips the keeper and the ball carrier: a carrier dragged back to
// his own starting spot by his own press would never get upfield.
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
