// FLOODLIGHT DERBY — the match loop: kickoff, two minutes of derby, the
// final whistle and the trophy lift. The player is Dario Flint, the red
// striker; the derby sits at 2-1 in the 89th minute and one goal decides it.

import { VIEW, MATCH, FORMATION, ROSTERS, KEYS } from './config.js';
import { clamp, formatClock } from './rng.js';
import { createInput } from './input.js';
import {
  createBall,
  chargeFromHold,
  releaseCurlShot,
  passBall,
  updateBall,
  crossedGoalLine,
  bounceOffPost,
} from './physics.js';
import {
  createPlayer,
  updateKeeper,
  updateTeammate,
  updateDefender,
  markClosestDefenders,
  attemptTackle,
} from './ai.js';
import {
  drawStadium,
  drawPitch,
  drawPlayer,
  drawBall,
  drawCurlArc,
  project,
} from './render.js';
import {
  drawScoreboard,
  drawCurlBanner,
  drawTelemetry,
  drawEventFeed,
  drawFooter,
  drawControlsHint,
  drawGoalBanner,
  drawPauseOverlay,
} from './hud.js';
import { drawKickoffOverlay, drawChampionsOverlay } from './overlays.js';
import { SHOT_PRESETS } from './shots.js';
import { ensureAudio, playKick, playWhistle, playTackle, playCrowdCheer } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput(canvas);

function freshState() {
  const state = {
    phase: 'kickoff', // kickoff | play | goal | fulltime
    phaseTime: 0,
    time: 0,
    clockSeconds: MATCH.startMinute * 60 + MATCH.startSecond,
    score: { home: MATCH.startScoreHome, away: MATCH.startScoreAway },
    ball: createBall(570, 225),
    owner: null, // sticky possession: whoever has the ball keeps it
    ownerSince: 0, // game time the current possession began (first-touch grace)
    players: { home: [], away: [] },
    controlled: null,
    charge: 0,
    charging: false,
    holdSeconds: 0,
    stamina: MATCH.staminaMax,
    shotsTaken: 0,
    shotsOnTarget: 0,
    feed: [],
    goalBanner: null,
    excitement: 0.3,
    paused: false,
    shot: 0,
    lastGoalScorer: null,
  };
  for (const teamKey of ['home', 'away']) {
    state.players[teamKey] = ROSTERS[teamKey].map((entry) => {
      const f = FORMATION[entry.role];
      let x = teamKey === 'home' ? f.x * 1140 : 1140 - f.x * 1140;
      // At kickoff the away striker must wait outside the centre circle,
      // or he would stand on the ball and steal it before the whistle.
      if (teamKey === 'away' && entry.role === 'ST') x += 130;
      return createPlayer(entry, teamKey, x, f.y * 450);
    });
  }
  state.controlled = state.players.home.find((p) => p.striker);
  state.owner = state.controlled;
  state.feed.push("88' — Welcome to the Floodlight Derby!");
  state.feed.push("88' — Crimson lead 2-1. One goal wins it.");
  return state;
}

let state = freshState();

function pushFeed(line) {
  state.feed.push(line);
  if (state.feed.length > 6) state.feed.shift();
}

function resetKickoffPositions(scoringTeam) {
  for (const teamKey of ['home', 'away']) {
    for (const p of state.players[teamKey]) {
      const f = FORMATION[p.role];
      p.x = teamKey === 'home' ? f.x * 1140 : 1140 - f.x * 1140;
      if (teamKey === 'away' && p.role === 'ST') p.x += 130;
      p.y = f.y * 450;
      p.diving = 0;
      p.celebrate = 0;
    }
  }
  state.ball = createBall(570, 225);
  state.charge = 0;
  state.charging = false;
  state.controlled = state.players.home.find((p) => p.striker);
  state.owner = state.controlled;
  state.ownerSince = state.time;
  if (scoringTeam === 'home') {
    state.controlled = state.players.away.find((p) => p.striker);
    state.owner = state.controlled;
  }
}

function onGoal(scoringTeam) {
  const scorer = scoringTeam === 'home' ? 'DARIO FLINT' : 'SILAS STORM';
  state.score[scoringTeam] += 1;
  state.lastGoalScorer = scorer;
  state.phase = 'goal';
  state.phaseTime = 0;
  state.excitement = 1;
  state.goalBanner = {
    text: 'GOAL!',
    sub: `${scorer} — ${state.score.home}-${state.score.away} in the ${formatClock(state.clockSeconds)}`,
    t: 0,
  };
  pushFeed(`${formatClock(state.clockSeconds)} — GOAL! ${scorer} scores!`);
  playCrowdCheer();
  playWhistle(1);
}

function endMatch() {
  state.phase = 'fulltime';
  state.phaseTime = 0;
  state.excitement = 1;
  state.goalBanner = null;
  pushFeed("90' — FULL TIME! CRIMSON WIN " + `${state.score.home}-${state.score.away}`);
  playWhistle(3);
  playCrowdCheer();
}

function currentOwner() {
  // Possession is STICKY: once a player has the ball it stays theirs until
  // the ball gets loose (a pass, a shot, a fast ball) or an opponent
  // genuinely reaches it. Without the stickiness the ball flapped between
  // feet every frame in a crowd and a curl charge could never build.
  const ball = state.ball;
  if (Math.hypot(ball.vx, ball.vy) > 120) {
    state.owner = null;
    return null;
  }
  if (state.owner) {
    const d = Math.hypot(state.owner.x - ball.x, state.owner.y - ball.y);
    if (d < 50) return state.owner;
    state.owner = null;
  }
  // No sticky owner: the nearest player within 26px of the ball takes it.
  let best = null;
  let bestD = 26;
  for (const teamKey of ['home', 'away']) {
    for (const p of state.players[teamKey]) {
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  if (best !== state.owner) state.ownerSince = state.time;
  state.owner = best;
  return best;
}

// An opponent who gets right onto the ball (within 14px) wins it off the
// carrier's feet — a press that actually reaches the ball, not a near miss.
// No steal in the first second of a possession: a first touch is sacred.
function checkPressSteal(owner) {
  if (!owner) return owner;
  if (state.time - (state.ownerSince || 0) < 1.5) return owner;
  for (const p of state.players[owner.team === 'home' ? 'away' : 'home']) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < 14) {
      state.owner = p;
      pushFeed(`${formatClock(state.clockSeconds)} — ${p.name} steals it!`);
      return p;
    }
  }
  return owner;
}

function update(dt) {
  state.time += dt;
  if (state.goalBanner) state.goalBanner.t += dt;
  state.excitement = Math.max(0.3, state.excitement - dt * 0.12);

  if (state.phase === 'kickoff') {
    if (input.wasPressed(KEYS.shoot) || input.wasPressed(['Pointer'])) {
      ensureAudio();
      state.phase = 'play';
      // The first-touch grace starts at the whistle, not at page load:
      // state.time already ran through the kickoff wait.
      state.ownerSince = state.time;
      playWhistle(1);
      pushFeed(`${formatClock(state.clockSeconds)} — Kickoff! The derby resumes.`);
    }
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.wasPressed(['KeyR'])) {
      state = freshState();
    }
    // Idle drift: the champions keep celebrating.
    for (const p of state.players.home) {
      p.celebrate = 1;
    }
    return;
  }
  if (state.phase === 'goal') {
    state.phaseTime += dt;
    updateBall(state.ball, dt);
    if (state.phaseTime > 3.2) {
      state.goalBanner = null;
      if (state.clockSeconds >= MATCH.endMinute * 60) {
        endMatch();
      } else {
        resetKickoffPositions(state.lastGoalScorer === 'DARIO FLINT' ? 'home' : 'away');
        state.phase = 'play';
      }
    }
    return;
  }

  // --- play phase ---
  state.clockSeconds += dt * MATCH.clockRate;
  if (state.clockSeconds >= MATCH.endMinute * 60) {
    state.clockSeconds = MATCH.endMinute * 60;
    endMatch();
    return;
  }

  const me = state.controlled;
  let owner = currentOwner();
  owner = checkPressSteal(owner);
  const iHaveBall = owner === me;

  // Sprint drains stamina; standing still restores it.
  const sprinting = input.isHeld(KEYS.sprint) && state.stamina > 1;
  if (sprinting) state.stamina -= MATCH.staminaDrainPerSecond * dt;
  else state.stamina += MATCH.staminaRegenPerSecond * dt;
  state.stamina = clamp(state.stamina, 0, MATCH.staminaMax);

  // Move the controlled striker.
  const mx = input.moveX();
  const my = input.moveY();
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    const speed = me.speed * (sprinting ? 1.45 : 1) * (state.stamina < 15 ? 0.7 : 1);
    me.x += (mx / len) * speed * dt;
    me.y += (my / len) * speed * dt;
    me.facing = mx !== 0 ? Math.sign(mx) : me.facing;
    ensureAudio();
  }
  me.x = clamp(me.x, 20, 1120);
  me.y = clamp(me.y, 20, 430);

  // The ball sticks to its owner's feet.
  if (owner) {
    state.ball.x = owner.x + owner.facing * 16;
    state.ball.y = owner.y + 14;
    state.ball.z = 0;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.curl = 0;
  }

  // Charge the curl shot while SPACE is held; release to shoot. Losing the
  // ball mid-charge cancels the shot — it never fires on its own.
  const shootHeld = input.isHeld(KEYS.shoot);
  if (iHaveBall && shootHeld) {
    state.charging = true;
    state.holdSeconds += dt;
    state.charge = chargeFromHold(state.holdSeconds);
  } else if (state.charging) {
    const charge = state.charge;
    state.charge = 0;
    state.charging = false;
    state.holdSeconds = 0;
    if (iHaveBall && !shootHeld) {
      const aimY = clamp(state.ball.y + (input.pointer.y ? (project(state.ball.x, state.ball.y).sy - input.pointer.y) * -0.4 : -40), 120, 330);
      const keeperRead = charge * 0.7; // a big curl is easier for the keeper to read
      releaseCurlShot(state.ball, charge, aimY, keeperRead);
      state.shotsTaken += 1;
      if (charge > 0.15) state.shotsOnTarget += 1;
      pushFeed(
        `${formatClock(state.clockSeconds)} — Flint curls it! ${Math.round(charge * 100)}% curl, ${state.ball.speedKmh} km/h`,
      );
      playKick();
    }
  }

  // X: pass when we have the ball, tackle when we do not.
  if (input.wasPressed(KEYS.action)) {
    ensureAudio();
    if (iHaveBall) {
      const mate = state.players.home.find((p) => p !== me && p.role !== 'GK');
      passBall(state.ball, mate.x, mate.y, 460);
      state.controlled = mate;
      pushFeed(`${formatClock(state.clockSeconds)} — Through ball to ${mate.name}!`);
    } else {
      const result = attemptTackle(me, state.ball, owner, performance.now());
      if (result.success) {
        state.controlled = me;
        state.stamina = clamp(state.stamina + 12, 0, MATCH.staminaMax);
        pushFeed(`${formatClock(state.clockSeconds)} — TACKLE! Flint wins it clean!`);
        pushFeed('+MOMENTUM — Crimson surge!');
        playTackle();
      }
    }
  }

  // Pause.
  if (input.wasPressed(KEYS.pause)) state.paused = !state.paused;
  if (state.paused) return;

  // Everyone else plays their role.
  const homeKeeper = state.players.home.find((p) => p.role === 'GK');
  const awayKeeper = state.players.away.find((p) => p.role === 'GK');
  updateKeeper(homeKeeper, state.ball, dt);
  updateKeeper(awayKeeper, state.ball, dt);
  for (const p of state.players.home) {
    if (p === me || p.role === 'GK') continue;
    updateTeammate(p, state.ball, owner && owner.team === 'home', dt);
  }
  markClosestDefenders(state.players.away, state.ball);
  // The press softens during the carrier's first 1.5s with the ball.
  const pressGrace = state.time - (state.ownerSince || 0) < 1.5;
  for (const p of state.players.away) {
    if (p.role === 'GK') continue;
    updateDefender(p, state.ball, owner ? owner.team : null, dt, pressGrace ? 0.3 : 0.45);
  }

  // An away player who reaches a loose ball dribbles it upfield.
  if (!owner && Math.hypot(state.ball.vx, state.ball.vy) < 60) {
    const chaser = state.players.away.find((p) => p.closestToBall);
    if (chaser && Math.hypot(chaser.x - state.ball.x, chaser.y - state.ball.y) < 26) {
      state.ball.x = chaser.x - 16;
      state.ball.y = chaser.y + 12;
      state.ball.lastTouch = 'away';
    }
  }

  // An away carrier dribbles upfield toward the home goal and shoots when
  // he gets close — lose the ball and the derby can swing the other way.
  if (owner && owner.team === 'away' && owner.role !== 'GK') {
    owner.x -= 110 * dt;
    owner.y += (225 - owner.y) * 0.4 * dt;
    owner.facing = -1;
    if (owner.x < 210) {
      releaseCurlShot(state.ball, 0.4, 225 + (Math.random() - 0.5) * 120, 0.4);
      state.ball.vx = -Math.abs(state.ball.vx);
      state.owner = null;
      pushFeed(`${formatClock(state.clockSeconds)} — ${owner.name} shoots at the Crimson goal!`);
      playKick();
    }
  }

  updateBall(state.ball, dt);
  bounceOffPost(state.ball);

  const goal = crossedGoalLine(state.ball);
  if (goal) {
    onGoal(goal);
    return;
  }
  // A shot that flies past the goal line but wide is a goal kick: reset.
  if (state.ball.x > 1150 || state.ball.x < -10) {
    state.ball = createBall(570, 225);
    pushFeed(`${formatClock(state.clockSeconds)} — Wide! Goal kick.`);
  }
}

// Name-tag de-collision: two labelled players standing close together (a
// midfield duel) would print their names as one stacked block. Measure each
// tag on screen; when two tags sit closer than a readable gap, lift the
// higher one until they read as separate tags. Returns player -> vertical
// nudge in pixels (0 when nothing overlaps).
function computeLabelOffsets(players) {
  const tags = [];
  ctx.font = 'bold 12px Arial, sans-serif';
  for (const p of players) {
    if (!(p.captain || p.striker || (p === state.controlled && state.phase === 'play'))) continue;
    const pr = project(p.x, p.y);
    tags.push({
      p,
      x: pr.sx,
      y: pr.sy - 46 * pr.scale, // tag baseline, same math as drawPlayer
      w: ctx.measureText(p.name.toUpperCase()).width,
      dy: 0,
    });
  }
  for (let pass = 0; pass < 6; pass++) {
    let changed = false;
    const ordered = [...tags].sort((a, b) => a.y + a.dy - (b.y + b.dy));
    for (let i = 0; i < ordered.length; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const a = ordered[i];
        const b = ordered[j];
        if (b.y + b.dy - (a.y + a.dy) >= 28) continue; // readable gap already
        if (Math.abs(a.x - b.x) * 2 >= a.w + b.w + 8) continue; // side by side
        a.dy -= 18; // lift the higher tag, never down onto a head
        changed = true;
      }
    }
    if (!changed) break;
  }
  return new Map(tags.map((t) => [t.p, t.dy]));
}

function render() {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawStadium(ctx, state.time, state.excitement);
  drawPitch(ctx);
  drawCurlArc(ctx, state.ball, state.charging ? state.charge : 0, state.ball.y - 60);
  // Draw players far-to-near so nearer bodies overlap farther ones.
  const all = [...state.players.home, ...state.players.away].sort((a, b) => a.y - b.y);
  // While the champions overlay owns the middle of the frame, player name
  // tags would land on its headline and subtitle — hide them there.
  const showNameTags = state.phase !== 'fulltime';
  const labelOffsets = showNameTags ? computeLabelOffsets(all) : new Map();
  for (const p of all) {
    drawPlayer(ctx, p, p === state.controlled && state.phase === 'play', labelOffsets.get(p) || 0, showNameTags);
  }
  drawBall(ctx, state.ball);
  drawScoreboard(ctx, state);
  drawCurlBanner(ctx, state);
  drawTelemetry(ctx, state);
  drawEventFeed(ctx, state);
  drawControlsHint(ctx);
  drawFooter(ctx);
  drawGoalBanner(ctx, state);
  if (state.phase === 'kickoff') drawKickoffOverlay(ctx, state);
  if (state.phase === 'fulltime') drawChampionsOverlay(ctx, state, state.time);
  if (state.paused && state.phase === 'play') drawPauseOverlay(ctx);
}

// --- staged screenshots ---------------------------------------------------
const params = new URLSearchParams(window.location.search);
const shotParam = parseInt(params.get('shot') || '0', 10);
if (SHOT_PRESETS[shotParam]) {
  state.shot = shotParam;
  SHOT_PRESETS[shotParam](state);
  render();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Expose a hook so an automated play-test can drive the game and read it.
window.__derby = {
  get state() {
    return state;
  },
  freshState,
};
