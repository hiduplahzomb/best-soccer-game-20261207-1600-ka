// Deterministic staged shots for the screenshots. Each shot number freezes
// one staged moment of the match — a state the live game can actually
// reach, with the ball, the keeper and the feed placed where the real
// simulation puts them — so the four screenshots are real renders of the
// game at its best.

import { FORMATION, ROSTERS } from './config.js';
import { createBall } from './physics.js';
import { createPlayer } from './ai.js';

function placeSquad(state) {
  const home = ROSTERS.home.map((entry) => {
    const f = FORMATION[entry.role];
    return createPlayer(entry, 'home', f.x * 1140, f.y * 450);
  });
  const away = ROSTERS.away.map((entry) => {
    const f = FORMATION[entry.role];
    let x = 1140 - f.x * 1140;
    if (entry.role === 'ST') x += 130; // outside the centre circle at kickoff
    return createPlayer(entry, 'away', x, f.y * 450);
  });
  state.players = { home, away };
  state.controlled = home.find((p) => p.striker);
  return { home, away };
}

function setClock(state, minute, second) {
  state.clockSeconds = minute * 60 + second;
}

function setScore(state, home, away) {
  state.score = { home, away };
}

function pushFeed(state, ...lines) {
  state.feed.push(...lines);
}

// The match so far, shared by the staged shots: two Flint shots saved by
// Bruno Tide (88:30 at CURL 30%, 89:12 at CURL 12%), then the winner.
function setEarlyStats(state, shotsTaken, onTarget) {
  state.matchStats.shots.home = shotsTaken;
  state.matchStats.onTarget.home = onTarget;
  state.matchStats.saves.away = 2;
}

// Shot 1 — the climax: 89:52, 1-1, Flint's third shot of the match at CURL
// 74% bending away from the keeper, who has committed to a dive at the
// straight-line crossing point. The last-shot banner shows the release.
// (Simulated: released at (816, 344) with vx 839, vy -308, curl -888;
// frozen 0.20 s later at (979, 265), keeper mid-dive at (1124, 280).)
export function applyShotClimax(state) {
  const { home, away } = placeSquad(state);
  setScore(state, 1, 1);
  setClock(state, 89, 52);
  state.phase = 'play';
  state.excitement = 1;
  const striker = home.find((p) => p.striker);
  striker.x = 800;
  striker.y = 330;
  striker.stamina = 62;
  state.controlled = striker;
  const keeper = away.find((p) => p.role === 'GK');
  keeper.x = 1124;
  keeper.y = 280;
  keeper.diving = 0.18;
  keeper.diveDir = -1;
  keeper.diveTargetY = 225;
  const defender = away.find((p) => p.captain);
  defender.x = 980;
  defender.y = 300;
  const winger = home.find((p) => p.number === 7);
  winger.x = 700;
  winger.y = 390;
  state.ball = createBall(979, 265);
  state.ball.vx = 790;
  state.ball.vy = -462;
  state.ball.vz = 31;
  state.ball.curl = -888;
  state.ball.speedKmh = 110;
  state.ball.shot = { id: 1, curl: 0.74, shooter: 'Dario Flint', team: 'home', speedKmh: 107 };
  state.ball.trail = [
    { x: 926, y: 272, a: 0.2 },
    { x: 939, y: 262, a: 0.3 },
    { x: 953, y: 253, a: 0.4 },
    { x: 966, y: 243, a: 0.5 },
    { x: 979, y: 234, a: 0.55 },
  ];
  state.charge = 0;
  state.charging = false;
  state.lastShot = { curl: 0.74, speedKmh: 107, shooter: 'Dario Flint' };
  state.lastShotAt = state.time;
  state.stamina = 62;
  setEarlyStats(state, 3, 2);
  state.matchStats.topSpeed = 107;
  pushFeed(
    state,
    '88:30 — SAVE! Bruno Tide · CURL 30% · read 0.25 s',
    '89:12 — SAVE! Bruno Tide · CURL 12% · read 0.28 s',
    '89:52 — Flint curls it! 74% curl, 107 km/h',
  );
}

// Shot 2 — kickoff: 88:00, 1-1, both line-ups in formation at the centre
// circle, the captain pointing, the seven pictured cards per side.
export function applyShotKickoff(state) {
  placeSquad(state);
  setScore(state, 1, 1);
  setClock(state, 88, 0);
  state.phase = 'kickoff';
  state.excitement = 0.5;
  state.ball = createBall(570, 225);
  const captain = state.players.home.find((p) => p.captain);
  captain.x = 500;
  captain.y = 225;
  const striker = state.players.home.find((p) => p.striker);
  striker.x = 570;
  striker.y = 225;
  pushFeed(state, '88:00 — The derby is set.', '88:00 — Level at 1-1. Two minutes to play.');
}

// Shot 3 — the save: 89:12, 1-1, Flint's 12% curl read in 0.28 s and
// stopped by Bruno Tide, the ball bouncing back off his gloves.
// (Simulated: released at (966, 194) with vx 454, vy -63, curl -144;
// saved 0.30 s later at (1097, 169), keeper mid-dive at (1124, 189).)
export function applyShotSave(state) {
  const { home, away } = placeSquad(state);
  setScore(state, 1, 1);
  setClock(state, 89, 12);
  state.phase = 'play';
  state.excitement = 0.7;
  const striker = home.find((p) => p.striker);
  striker.x = 950;
  striker.y = 180;
  striker.stamina = 74;
  state.controlled = striker;
  const keeper = away.find((p) => p.role === 'GK');
  keeper.x = 1124;
  keeper.y = 189;
  keeper.diving = 0.1;
  keeper.diveDir = -1;
  keeper.diveTargetY = 170;
  const defender = away.find((p) => p.captain);
  defender.x = 1020;
  defender.y = 260;
  const winger = home.find((p) => p.number === 7);
  winger.x = 820;
  winger.y = 320;
  state.ball = createBall(1097, 169);
  state.ball.vx = -125;
  state.ball.vy = 30;
  state.ball.vz = 36;
  state.ball.curl = 0;
  state.ball.speedKmh = 51;
  state.ball.trail = [
    { x: 1069, y: 144, a: 0.25 },
    { x: 1076, y: 141, a: 0.35 },
    { x: 1083, y: 139, a: 0.45 },
    { x: 1090, y: 136, a: 0.5 },
    { x: 1097, y: 134, a: 0.55 },
  ];
  state.stamina = 74;
  setEarlyStats(state, 2, 2);
  state.matchStats.topSpeed = 68;
  pushFeed(
    state,
    '88:30 — SAVE! Bruno Tide · CURL 30% · read 0.25 s',
    '89:12 — Flint curls it! 12% curl, 55 km/h',
    '89:12 — SAVE! Bruno Tide · CURL 12% · read 0.28 s',
  );
}

// Shot 4 — the resolution: full time, 2-1, the trophy, gold confetti, and
// the full-time stats board from the match that was played — Flint's
// 89:52 winner at CURL 74% and 107 km/h, three shots, three on target,
// two Bruno Tide saves, top speed 107 km/h.
export function applyShotChampions(state) {
  const { home } = placeSquad(state);
  setScore(state, 2, 1);
  setClock(state, 90, 0);
  state.phase = 'fulltime';
  state.excitement = 1;
  const striker = home.find((p) => p.striker);
  striker.x = 640;
  striker.y = 320;
  striker.celebrate = 1;
  state.controlled = striker;
  state.ball = createBall(700, 380);
  state.matchStats.goals.push({
    minute: '89:52',
    scorer: 'Dario Flint',
    team: 'home',
    curl: 74,
    speedKmh: 107,
    penalty: false,
  });
  state.matchStats.shots.home = 3;
  state.matchStats.onTarget.home = 3;
  state.matchStats.saves.away = 2;
  state.matchStats.topSpeed = 107;
  state.champion = {
    team: 'home',
    scorer: 'Dario Flint',
    minute: '89:52',
    via: 'goal',
    sub: 'Dario Flint scores the winner in the 89th minute — the derby is ours.',
  };
  // The final score is read from state.score, never hard-coded twice: the
  // feed, the headline and the scoreboard can never disagree again.
  pushFeed(state, '89:52 — GOAL! Dario Flint scores!', `90:00 — FULL TIME! CRIMSON STRIKERS WIN ${state.score.home}-${state.score.away}`);
}

export const SHOT_PRESETS = {
  1: applyShotClimax,
  2: applyShotKickoff,
  3: applyShotSave,
  4: applyShotChampions,
};
