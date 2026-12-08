// Deterministic staged shots for the screenshots. Each shot number freezes
// one staged moment of the same match — same code, same state, no edits —
// so the four screenshots are real renders of the game at its best.

import { FORMATION, ROSTERS } from './config.js';
import { createBall } from './physics.js';
import { createPlayer } from './ai.js';

function placeSquad(state, formationX) {
  const home = ROSTERS.home.map((entry) => {
    const f = FORMATION[entry.role];
    const x = formationX ? f.x * 1140 : f.x * 1140;
    return createPlayer(entry, 'home', x, f.y * 450);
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

// Shot 1 — the climax: minute 89, 2-1, Dario Flint mid curl shot at 87%,
// the ball bending gold toward the top corner, the keeper fully diving.
export function applyShotClimax(state) {
  const { home, away } = placeSquad(state, true);
  setScore(state, 2, 1);
  setClock(state, 89, 24);
  state.phase = 'play';
  state.excitement = 1;
  const striker = home.find((p) => p.striker);
  striker.x = 830;
  striker.y = 250;
  striker.stamina = 62;
  state.controlled = striker;
  const keeper = away.find((p) => p.role === 'GK');
  keeper.x = 1124;
  keeper.y = 225;
  keeper.diving = 0.55;
  keeper.diveDir = -1;
  keeper.y = 196;
  const defender = away.find((p) => p.captain);
  defender.x = 980;
  defender.y = 300;
  const winger = home.find((p) => p.number === 7);
  winger.x = 760;
  winger.y = 330;
  state.ball = createBall(880, 235);
  state.ball.vx = 640;
  state.ball.vy = -260;
  state.ball.vz = 130;
  state.ball.curl = 260;
  state.ball.speedKmh = 96;
  state.ball.trail = [
    { x: 700, y: 300, a: 0.2 },
    { x: 740, y: 288, a: 0.3 },
    { x: 780, y: 272, a: 0.4 },
    { x: 820, y: 256, a: 0.5 },
    { x: 855, y: 244, a: 0.55 },
  ];
  state.charge = 0.87;
  state.charging = true;
  state.stamina = 62;
  state.shotsTaken = 4;
  state.shotsOnTarget = 3;
  pushFeed(
    state,
    "89' — FLINT CURLS IT…",
    "88' — Vela wins it back!",
  );
}

// Shot 2 — kickoff and tactics: both XIs in formation at the centre circle,
// the captain pointing, tactic banner and pictured starting-XI cards.
export function applyShotKickoff(state) {
  placeSquad(state, true);
  setScore(state, 2, 1);
  setClock(state, 89, 0);
  state.phase = 'kickoff';
  state.excitement = 0.5;
  state.ball = createBall(570, 225);
  const captain = state.players.home.find((p) => p.captain);
  captain.x = 500;
  captain.y = 225;
  const striker = state.players.home.find((p) => p.striker);
  striker.x = 545;
  striker.y = 235;
  pushFeed(state, "89' — The derby is set.", 'Tactic: high press, wing overloads.');
}

// Shot 3 — the midfield duel: a timed tackle, the ball loose, stamina and
// ball speed on show, the feed logging the steal and the momentum bonus.
export function applyShotDuel(state) {
  const { home, away } = placeSquad(state, true);
  setScore(state, 2, 1);
  setClock(state, 89, 41);
  state.phase = 'play';
  state.excitement = 0.7;
  const tackler = home.find((p) => p.captain);
  tackler.x = 560;
  tackler.y = 225;
  state.controlled = tackler;
  const carrier = away.find((p) => p.striker);
  carrier.x = 600;
  carrier.y = 245;
  carrier.stamina = 48;
  const striker = home.find((p) => p.striker);
  striker.x = 760;
  striker.y = 330;
  state.ball = createBall(585, 240);
  state.ball.vx = 240;
  state.ball.vy = 120;
  state.ball.speedKmh = 96;
  state.ball.trail = [
    { x: 520, y: 210, a: 0.25 },
    { x: 545, y: 222, a: 0.4 },
    { x: 568, y: 232, a: 0.55 },
  ];
  state.stamina = 48;
  state.shotsTaken = 4;
  state.shotsOnTarget = 3;
  pushFeed(
    state,
    "89' — TACKLE! Vela wins it clean!",
    '+MOMENTUM — Crimson surge!',
  );
}

// Shot 4 — the resolution: full time, the trophy lift, gold confetti, the
// champions board reading 3-1.
export function applyShotChampions(state) {
  const { home } = placeSquad(state, true);
  setScore(state, 3, 1);
  setClock(state, 90, 0);
  state.phase = 'fulltime';
  state.excitement = 1;
  const striker = home.find((p) => p.striker);
  striker.x = 640;
  striker.y = 320;
  striker.celebrate = 1;
  state.controlled = striker;
  state.ball = createBall(700, 380);
  // The final score is read from state.score, never hard-coded twice: the
  // feed, the headline and the scoreboard can never disagree again.
  pushFeed(state, `90' — FULL TIME! CRIMSON WIN ${state.score.home}-${state.score.away}`, "89' — FLINT CURLS THE WINNER!");
}

export const SHOT_PRESETS = {
  1: applyShotClimax,
  2: applyShotKickoff,
  3: applyShotDuel,
  4: applyShotChampions,
};
