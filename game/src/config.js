// FLOODLIGHT DERBY — shared constants: pitch, teams, rosters, timing.
// Every number here is a design choice for a night derby under floodlights.

export const VIEW = { width: 1280, height: 720 };

// The pitch is drawn in a broadcast slant: the far touchline is shorter than
// the near one, so the field reads as a tilted plane instead of a flat map.
export const PITCH = {
  topY: 190,
  bottomY: 640,
  leftX: 70,
  rightX: 1210,
  topInset: 150, // far touchline is inset by this much on each side
  goalDepth: 34,
};

// One speed constant for every km/h number on screen and in the feed:
// 1000 px/s of ball speed reads as 120 km/h.
export const KMH_PER_PX_S = 0.12;

export const MATCH = {
  startMinute: 88,
  startSecond: 0,
  endMinute: 90,
  // One real second advances the clock by this many game seconds, so a full
  // match lasts about two real minutes.
  clockRate: 1.0,
  startScoreHome: 1,
  startScoreAway: 1,
  // A curl shot's charge window, in seconds of holding the button.
  maxChargeSeconds: 1.6,
  staminaMax: 100,
  staminaDrainPerSecond: 22,
  staminaRegenPerSecond: 9,
};

// The keeper trade-off: a bigger curl makes him commit sooner — 0.30 s at
// CURL 0% down to 0.12 s at CURL 100% — but he dives at the ball's
// straight-line crossing point, so the bend is what beats him. His dive is
// capped near 300 px/s, and he can only reach a ball below 40 px high.
export const KEEPER = {
  reactSlow: 0.3, // seconds to commit at CURL 0%
  reactFast: 0.12, // seconds to commit at CURL 100%
  diveSpeed: 300, // px/s
  reachStanding: 20, // px
  reachDiving: 34, // px
  saveMaxZ: 40, // px of ball height
};

// How hard the away defenders press the ball carrier, as a fraction of
// their running speed (175 px/s, so full press is about 149 px/s).
export const PRESS = {
  grace: 0.7, // during the carrier's first 1.5 s with the ball
  full: 0.85,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'CRIMSON STRIKERS',
    short: 'CRI',
    shirt: '#d21f2b',
    shirtDark: '#8f1018',
    shorts: '#f5f0e6',
    socks: '#d21f2b',
    skinTones: ['#e8b98a', '#c98d5f', '#8a5a33', '#f0c8a0'],
  },
  away: {
    key: 'away',
    name: 'AZURE GUARD',
    short: 'AZU',
    shirt: '#1d5fd6',
    shirtDark: '#123a8a',
    shorts: '#101c3a',
    socks: '#1d5fd6',
    skinTones: ['#e8b98a', '#c98d5f', '#8a5a33', '#f0c8a0'],
  },
};

// Named squads. The captain and the striker are called out by name in the HUD.
export const ROSTERS = {
  home: [
    { name: 'Otto Wall', role: 'GK', number: 1 },
    { name: 'Marco Vela', role: 'CB', number: 4, captain: true },
    { name: 'Rico Blaze', role: 'LB', number: 3 },
    { name: 'Tomas Ember', role: 'RB', number: 2 },
    { name: 'Dario Flint', role: 'ST', number: 9, striker: true },
    { name: 'Leo Spark', role: 'RW', number: 7 },
    { name: 'Niko Ash', role: 'LW', number: 11 },
  ],
  away: [
    { name: 'Bruno Tide', role: 'GK', number: 1 },
    { name: 'Kasper Blue', role: 'CB', number: 5, captain: true },
    { name: 'Finn Harbor', role: 'LB', number: 3 },
    { name: 'Omar Reef', role: 'RB', number: 2 },
    { name: 'Silas Storm', role: 'ST', number: 10, striker: true },
    { name: 'Hugo Wave', role: 'RW', number: 8 },
    { name: 'Ezra Current', role: 'LW', number: 6 },
  ],
};

// The trophy the two teams are playing for. Nothing else about the
// competition is claimed: there are 2 teams, 14 named players, 1 stadium.
export const TROPHY = 'FLOODLIGHT CUP';

// Where each outfield role stands at kickoff, as fractions across the pitch
// (0 = home goal line, 1 = away goal line) and across its width.
export const FORMATION = {
  GK: { x: 0.04, y: 0.5 },
  CB: { x: 0.24, y: 0.5 },
  LB: { x: 0.28, y: 0.22 },
  RB: { x: 0.28, y: 0.78 },
  ST: { x: 0.5, y: 0.5 },
  RW: { x: 0.44, y: 0.82 },
  LW: { x: 0.44, y: 0.18 },
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  shoot: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  action: ['KeyX'],
  pause: ['KeyP'],
};
