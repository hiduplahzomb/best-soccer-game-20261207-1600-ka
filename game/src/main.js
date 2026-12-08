// FLOODLIGHT DERBY — the match loop: kickoff, two minutes of derby, the
// final whistle, and — if it is level — one penalty to decide the cup.
// The player is Dario Flint, the red striker; the derby starts 1-1 in the
// 88th minute and the cup is decided by what happens next.

import { VIEW, MATCH, FORMATION, ROSTERS, TEAMS, KEYS, PRESS } from './config.js';
import { clamp, formatClock } from './rng.js';
import { createInput } from './input.js';
import {
  createBall,
  chargeFromHold,
  releaseCurlShot,
  shotAimY,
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
  armKeeperReaction,
  tryKeeperSave,
  reactionSeconds,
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
  drawLastShotBanner,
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
    // Everything the full-time stats board shows, tracked as it happens:
    // goals with minute, scorer, curl and speed; shots and on-target
    // counts per team; saves per keeper; the fastest shot of the match.
    matchStats: {
      goals: [],
      shots: { home: 0, away: 0 },
      onTarget: { home: 0, away: 0 },
      saves: { home: 0, away: 0 },
      topSpeed: 0,
    },
    shotSeq: 0, // running id so a keeper reacts to each shot exactly once
    lastShot: null, // { curl, speedKmh, shooter } of the latest release
    lastShotAt: -10, // game time of that release (banner shows for 1.5 s)
    penalty: null, // { taken } while a shootout decides a level match
    champion: null, // { team, scorer, minute, via, sub } once it is decided
    feed: [],
    goalBanner: null,
    excitement: 0.3,
    paused: false,
    shot: 0,
    lastGoalScorer: null,
    lastGoalTeam: null,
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
  state.feed.push(`${formatClock(state.clockSeconds)} — Welcome to the Floodlight Derby!`);
  state.feed.push(`${formatClock(state.clockSeconds)} — Level at 1-1. Two minutes to play — or one penalty.`);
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
      p.y = f.y * 450;
      p.diving = 0;
      p.celebrate = 0;
    }
  }
  // The team that conceded kicks off: their striker stands on the ball and
  // owns it, the other striker waits outside the centre circle. The human
  // always controls the home striker, whoever kicked off.
  const conceded = scoringTeam === 'home' ? 'away' : 'home';
  const taker = state.players[conceded].find((p) => p.striker);
  taker.x = 570;
  taker.y = 225;
  const other = state.players[scoringTeam].find((p) => p.striker);
  other.x = 570 + (scoringTeam === 'home' ? -130 : 130);
  other.y = 225;
  state.ball = createBall(570, 225);
  state.charge = 0;
  state.charging = false;
  state.controlled = state.players.home.find((p) => p.striker);
  state.owner = taker;
  state.ownerSince = state.time;
}

// A goal is recorded with the shot that produced it, so the scorer is the
// player who actually shot — never a fixed name — and the stats board can
// show the minute, the curl and the speed.
function recordGoal(team, scorer, minute, curl, speedKmh, isPenalty) {
  state.score[team] += 1;
  state.matchStats.goals.push({
    minute,
    scorer,
    team,
    curl: Math.round(curl * 100),
    speedKmh,
    penalty: !!isPenalty,
  });
  if (state.ball.shot) state.matchStats.onTarget[team] += 1;
  state.lastGoalScorer = scorer;
  state.lastGoalTeam = team;
}

function onGoal(scoringTeam, shooterName) {
  const scorer = shooterName || (scoringTeam === 'home' ? 'Dario Flint' : 'Silas Storm');
  const shot = state.ball.shot;
  recordGoal(
    scoringTeam,
    scorer,
    formatClock(state.clockSeconds),
    shot ? shot.curl : 0,
    shot ? shot.speedKmh : state.ball.speedKmh,
    false,
  );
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

// Level at full time: one penalty decides the cup. Flint takes a single
// curl shot from the spot; the other players freeze and the away keeper
// defends with the same reaction-and-dive rules as open play.
function startPenalty() {
  state.phase = 'penalty';
  state.phaseTime = 0;
  state.excitement = 1;
  state.goalBanner = null;
  const flint = state.players.home.find((p) => p.striker);
  flint.x = 1019;
  flint.y = 225;
  flint.diving = 0;
  flint.celebrate = 0;
  state.controlled = flint;
  state.ball = createBall(1035, 225);
  state.owner = flint;
  state.ownerSince = state.time;
  state.charge = 0;
  state.charging = false;
  state.penalty = { taken: false, shotAt: 0 };
  pushFeed(`90:00 — LEVEL AT ${state.score.home}-${state.score.away}. ONE PENALTY DECIDES IT.`);
  playWhistle(2);
}

// The match is over: name the winner and how it was won, from the log.
// via is 'goal' (open play), 'penalty-goal', 'penalty-save' or
// 'penalty-miss'; scorer is the player the log (or the penalty) names.
function finishMatch(winner, outcome) {
  state.phase = 'fulltime';
  state.phaseTime = 0;
  state.excitement = 1;
  state.goalBanner = null;
  const teamName = TEAMS[winner].name;
  let sub;
  if (outcome.via === 'penalty-goal') {
    sub = `${outcome.scorer} wins it from the spot — the derby is ${winner === 'home' ? 'ours' : 'theirs'}.`;
  } else if (outcome.via === 'penalty-save') {
    sub = `${outcome.scorer} saves the penalty — ${teamName} take the derby.`;
  } else if (outcome.via === 'penalty-miss') {
    sub = `${outcome.scorer} misses from the spot — ${teamName} take the derby.`;
  } else {
    const minute = String(outcome.minute).split(':')[0];
    sub = `${outcome.scorer} scores the winner in the ${minute}th minute — ${
      winner === 'home' ? 'the derby is ours.' : `${teamName} take the derby.`
    }`;
  }
  state.champion = {
    team: winner,
    scorer: outcome.scorer,
    minute: outcome.minute || '90:00',
    via: outcome.via,
    sub,
  };
  pushFeed(`90:00 — FULL TIME! ${teamName} WIN ${state.score.home}-${state.score.away}`);
  playWhistle(3);
  playCrowdCheer();
}

function endMatch() {
  if (state.score.home === state.score.away) {
    startPenalty();
    return;
  }
  const winner = state.score.home > state.score.away ? 'home' : 'away';
  const last = [...state.matchStats.goals].reverse().find((g) => g.team === winner);
  finishMatch(winner, {
    via: 'goal',
    scorer: last ? last.scorer : winner === 'home' ? 'Dario Flint' : 'Silas Storm',
    minute: last ? last.minute : formatClock(state.clockSeconds),
  });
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
// The human never steals by walking into the ball: their tackle is the X
// key, and only the AI steals automatically. When an AI teammate wins it
// for the home side, control moves to them so the human stays on the ball.
function checkPressSteal(owner) {
  if (!owner) return owner;
  if (state.time - (state.ownerSince || 0) < 1.5) return owner;
  for (const p of state.players[owner.team === 'home' ? 'away' : 'home']) {
    if (p.role === 'GK') continue;
    if (p === state.controlled) continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < 14) {
      state.owner = p;
      if (p.team === 'home') state.controlled = p;
      pushFeed(`${formatClock(state.clockSeconds)} — ${p.name} steals it!`);
      return p;
    }
  }
  return owner;
}

// Record a shot that was just released: who shot it, how much curl, how
// fast — for the stats board, the feed and the keeper's reaction. The
// keeper on the other end is armed: his reaction clock starts now.
function armShot(shooter, charge) {
  state.shotSeq += 1;
  state.ball.shot = {
    id: state.shotSeq,
    curl: charge,
    shooter: shooter.name,
    team: shooter.team,
    speedKmh: state.ball.speedKmh,
  };
  state.matchStats.shots[shooter.team] += 1;
  state.matchStats.topSpeed = Math.max(state.matchStats.topSpeed, state.ball.speedKmh);
  state.lastShot = { curl: charge, speedKmh: state.ball.speedKmh, shooter: shooter.name };
  state.lastShotAt = state.time;
  const keeper = state.players[shooter.team === 'home' ? 'away' : 'home'].find(
    (p) => p.role === 'GK',
  );
  armKeeperReaction(keeper, state.ball);
}

// Charge the curl shot while SPACE is held; release to shoot. W held at
// release aims for the top corner, S for the bottom corner, neither for
// the middle — the same aim the preview arc simulates. Losing the ball
// mid-charge cancels the shot — it never fires on its own. On-target is
// counted later, only when the shot ends in a goal or a save.
function updateShooting(iHaveBall, dt) {
  const shootHeld = input.isHeld(KEYS.shoot);
  if (iHaveBall && shootHeld) {
    state.charging = true;
    state.holdSeconds += dt;
    state.charge = chargeFromHold(state.holdSeconds);
  } else if (state.charging) {
    const charge = state.charge;
    const held = state.holdSeconds;
    state.charge = 0;
    state.charging = false;
    state.holdSeconds = 0;
    // A tap shorter than 0.12 s never meant to be a shot: the same key
    // starts the match from kickoff, and that tap must not fire a weak
    // shot down the pitch.
    if (iHaveBall && !shootHeld && held >= 0.12) {
      const shooter = state.controlled;
      const aimY = shotAimY(state.ball.y, input.isHeld(KEYS.up), input.isHeld(KEYS.down));
      releaseCurlShot(state.ball, charge, aimY);
      armShot(shooter, charge);
      const surname = shooter.name.split(' ').slice(-1)[0];
      pushFeed(
        `${formatClock(state.clockSeconds)} — ${surname} curls it! ${Math.round(charge * 100)}% curl, ${state.ball.speedKmh} km/h`,
      );
      playKick();
    }
  }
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
    // Idle drift: the champions keep celebrating — only the winning team.
    // celebrate is a running timer, so the jump in drawPlayer keeps bouncing.
    const winners = state.players[state.champion ? state.champion.team : 'home'];
    for (const p of winners) {
      p.celebrate += dt;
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
        resetKickoffPositions(state.lastGoalTeam || 'home');
        state.phase = 'play';
      }
    }
    return;
  }

  // Pause is checked first, before the clock or anything else moves: while
  // paused, nothing below this line runs — not the clock, not the players,
  // not a shot. Pressing P again resumes from exactly where it stopped.
  if (input.wasPressed(KEYS.pause)) state.paused = !state.paused;
  if (state.paused) return;

  // --- penalty phase ---
  // One curl shot from the spot decides a level match. Everyone else is
  // frozen; only Flint, the ball and the away keeper move.
  if (state.phase === 'penalty') {
    state.phaseTime += dt;
    const flint = state.controlled;
    // The ball sits on the spot until Flint shoots — it is not stuck to
    // his feet, so it stays exactly on the penalty spot (1035, 225).
    updateShooting(state.owner === flint, dt);
    if (state.ball.shot && !state.penalty.taken) {
      // The shot is away: Flint no longer owns the ball, and the miss
      // clock starts now — not from the start of the shootout.
      state.penalty.taken = true;
      state.penalty.shotAt = state.time;
      state.owner = null;
    }
    const keeper = state.players.away.find((p) => p.role === 'GK');
    updateKeeper(keeper, state.ball, dt);
    const prevX = state.ball.x;
    const prevY = state.ball.y;
    updateBall(state.ball, dt);
    bounceOffPost(state.ball);
    const savedShot = tryKeeperSave(keeper, state.ball, prevX, prevY);
    if (savedShot) {
      state.matchStats.saves.away += 1;
      state.matchStats.onTarget.home += 1;
      pushFeed(
        `90:00 — SAVE! ${keeper.name} · CURL ${Math.round(savedShot.curl * 100)}% · read ${reactionSeconds(savedShot.curl).toFixed(2)} s`,
      );
      finishMatch('away', { via: 'penalty-save', scorer: keeper.name });
      return;
    }
    if (crossedGoalLine(state.ball)) {
      const shot = state.ball.shot;
      recordGoal(
        'home',
        'Dario Flint',
        '90:00',
        shot ? shot.curl : 0,
        shot ? shot.speedKmh : state.ball.speedKmh,
        true,
      );
      finishMatch('home', { via: 'penalty-goal', scorer: 'Dario Flint' });
      return;
    }
    // Wide of the goal, or a shot that dies before the line: a miss, and
    // the cup goes to Azure.
    if (state.ball.x > 1150 || state.ball.x < -10) {
      finishMatch('away', { via: 'penalty-miss', scorer: 'Dario Flint' });
      return;
    }
    if (
      state.penalty.taken &&
      (Math.hypot(state.ball.vx, state.ball.vy) < 20 ||
        state.time - (state.penalty.shotAt || 0) > 4)
    ) {
      finishMatch('away', { via: 'penalty-miss', scorer: 'Dario Flint' });
      return;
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

  updateShooting(iHaveBall, dt);

  // X: pass when we have the ball, tackle when we do not.
  if (input.wasPressed(KEYS.action)) {
    ensureAudio();
    if (iHaveBall) {
      // A through ball goes to the furthest-forward teammate — the one
      // ahead of the ball by more than 40 px — into the space in front of
      // him, not to a centre-back behind the play.
      const mates = state.players.home.filter((p) => p !== me && p.role !== 'GK');
      const ahead = mates.filter((p) => p.x > state.ball.x + 40).sort((a, b) => b.x - a.x);
      const mate = ahead[0] || mates.sort((a, b) => b.x - a.x)[0];
      passBall(state.ball, mate.x + 60, mate.y, 460);
      state.controlled = mate;
      pushFeed(`${formatClock(state.clockSeconds)} — Through ball to ${mate.name}!`);
    } else {
      const result = attemptTackle(me, state.ball, owner, performance.now());
      if (result.success) {
        state.controlled = me;
        state.stamina = clamp(state.stamina + 12, 0, MATCH.staminaMax);
        pushFeed(`${formatClock(state.clockSeconds)} — TACKLE! ${me.name} wins it clean!`);
        pushFeed('+12 STAMINA');
        playTackle();
      }
    }
  }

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
  // The loop skips the keeper and the carrier himself: the carrier is
  // never dragged back to his own starting spot by his own press.
  const pressGrace = state.time - (state.ownerSince || 0) < 1.5;
  for (const p of state.players.away) {
    if (p.role === 'GK' || p === owner) continue;
    updateDefender(p, state.ball, owner ? owner.team : null, dt, pressGrace ? PRESS.grace : PRESS.full);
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
  // His aim is fixed: the far corner from where he stands.
  if (owner && owner.team === 'away' && owner.role !== 'GK') {
    owner.x -= 110 * dt;
    owner.y += (225 - owner.y) * 0.4 * dt;
    owner.facing = -1;
    if (owner.x < 210) {
      const aimY = owner.y < 225 ? 280 : 170;
      releaseCurlShot(state.ball, 0.4, aimY, -1);
      armShot(owner, 0.4);
      state.owner = null;
      pushFeed(`${formatClock(state.clockSeconds)} — ${owner.name} shoots at the Crimson goal!`);
      playKick();
    }
  }

  const prevBallX = state.ball.x;
  const prevBallY = state.ball.y;
  updateBall(state.ball, dt);
  bounceOffPost(state.ball);
  // A shot that has slowed to a dribble is over: clear it so the keeper
  // goes back to shadowing the ball instead of waiting for a dive.
  if (state.ball.shot && Math.hypot(state.ball.vx, state.ball.vy) < 120) {
    state.ball.shot = null;
  }

  // A keeper save is checked before the goal line: a ball the keeper
  // reaches is a save, not a goal.
  const keeper = state.ball.vx > 0 ? awayKeeper : homeKeeper;
  const savedShot = tryKeeperSave(keeper, state.ball, prevBallX, prevBallY);
  if (savedShot) {
    state.matchStats.saves[keeper.team] += 1;
    state.matchStats.onTarget[savedShot.team] += 1;
    pushFeed(
      `${formatClock(state.clockSeconds)} — SAVE! ${keeper.name} · CURL ${Math.round(savedShot.curl * 100)}% · read ${reactionSeconds(savedShot.curl).toFixed(2)} s`,
    );
  }

  const goal = crossedGoalLine(state.ball);
  if (goal) {
    onGoal(goal, state.ball.shot ? state.ball.shot.shooter : null);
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
  // The arc previews the shot the release will actually produce: same aim
  // function, same simulation — W/S held now pick the corner.
  const aimY = state.charging
    ? shotAimY(state.ball.y, input.isHeld(KEYS.up), input.isHeld(KEYS.down))
    : state.ball.y - 60;
  drawCurlArc(ctx, state.ball, state.charging ? state.charge : 0, aimY);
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
  // Gameplay HUD lives only while the match is actually being played:
  // at kickoff and full time the curl banner, telemetry, feed and
  // controls hint would be stale noise over the overlay.
  const hudLive = state.phase !== 'fulltime' && state.phase !== 'kickoff';
  if (hudLive) {
    drawCurlBanner(ctx, state);
    drawLastShotBanner(ctx, state);
    drawTelemetry(ctx, state);
    drawEventFeed(ctx, state);
    drawControlsHint(ctx);
  }
  drawFooter(ctx);
  drawGoalBanner(ctx, state);
  if (state.phase === 'kickoff') drawKickoffOverlay(ctx, state);
  if (state.phase === 'fulltime') drawChampionsOverlay(ctx, state, state.time);
  if (state.paused && (state.phase === 'play' || state.phase === 'penalty')) drawPauseOverlay(ctx);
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
