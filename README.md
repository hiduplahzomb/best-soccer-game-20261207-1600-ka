# FLOODLIGHT DERBY: Curl the Winner

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/hiduplahzomb/best-soccer-game-20261207-1600-ka/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/hiduplahzomb/best-soccer-game-20261207-1600-ka/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

88:00, Crimson Strikers 1-1 Azure Guard, Floodlight Cup final, 7v7.
CURL 0-100%: the keeper reacts in 0.30 s at CURL 0% down to 0.12 s at
CURL 100%, but he dives at the ball's straight-line crossing point — the
bend is what beats him. 120 seconds, full time at 90:00, or one penalty
if level. Offline, vanilla JS, canvas.

A night-derby soccer game that plays offline in a desktop browser from its
own files. Crimson Strikers and Azure Guard are level at 1-1 in the
88th minute of the Floodlight Cup final — two minutes to play, and if
neither side scores, one penalty decides the cup. The CURL SHOT is the
trade-off: hold SPACE to charge power and curl together, release to bend
the ball toward the corner. A straight shot is safe but the keeper reads
it in 0.30 s; a big curl is read in 0.12 s, yet it bends away from where
he dives. A dashed arc previews the true flight, and the HUD shows a live
CURL meter with a percent.

## The game

- **CURL SHOT** — hold SPACE to charge power and curl together, release to
  bend the ball toward the corner. Aim with W (top corner), S (bottom
  corner), or neither (down the middle) — the same aim the preview arc
  simulates, with no randomness in the release. The last shot is shown as
  a banner under the scoreboard for 1.5 seconds ("LAST SHOT · CURL 74% ·
  107 km/h").
- **A keeper who can save** — the keeper reacts faster to a bigger curl
  (0.30 s down to 0.12 s) but dives at the straight-line crossing point,
  at 300 px/s, and stops on it. While a shot flies he does not track the
  ball, so the bend beats him. Standing reach 20 px, diving reach 34 px,
  only below 40 px height. A save bounces the ball back and writes
  "SAVE! Bruno Tide" in the feed.
- **Sprint and stamina** — hold SHIFT to sprint; stamina drains and recovers.
- **Timed tackles** — press X near the ball carrier to steal it clean and
  earn +12 STAMINA; X also plays a through ball to the furthest-forward
  teammate when you have it.
- **A match that ends** — the clock runs from the 88th minute to full time
  at 90:00. If the score is level, one penalty decides it: the ball on the
  spot, everyone else frozen, one curl shot — a goal wins the cup for
  Crimson, a save or a miss hands it to Azure. The champions overlay names
  the winner and the scorer from the match log, and shows a full-time
  stats board (goals with minute, curl and speed; shots and on-target per
  team; saves per keeper; top speed).
- **Telemetry on screen** — one speed constant everywhere (1000 px/s =
  120 km/h), ball speed in km/h, shot distance, on-target counted only
  for goals and saves, stamina, and a live match feed.
- Floodlight Cup final: 2 teams, 14 named players, 1 stadium
  (`game/src/config.js`: `ROSTERS` names 7 players per team).

## Match log — keeper shot test

20 varied shots per curl level (distances 140/240/340 px, top/mid/bottom
aim, keeper starting 0/80/120 px off the ball after a dribble), run against
the real physics and keeper code:

- CURL 0% (keeper reads it in 0.30 s) — 60% saved, 40% goal
- CURL 50% (reads it in 0.21 s) — 20% saved, 45% goal, 15% wide,
  20% off the post
- CURL 90% (reads it in 0.14 s) — 20% saved, 55% goal, 15% wide,
  10% off the post

A straight shot is saved most of the time; a full curl scores most of the
time but sometimes bends wide or off the post. From the penalty spot a
corner aim scores and a shot straight down the middle is saved.

- Match: 88:00-90:00, about 2 real minutes, 1 real second = 1 game second
- Charge window: 1.6 seconds of holding SPACE for a full curl
- Stamina: 100 max, drains 22 per second sprinting, recovers 9 per second
- View: 1280x720, pseudo-3D broadcast slant, all art procedural

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move the ball carrier (starts as Dario Flint, the red striker) |
| SPACE (hold, release) | Charge and release a curl shot |
| W / S while charging | Aim top corner / bottom corner (neither = down the middle) |
| SHIFT | Sprint (drains stamina) |
| X | Tackle when defending, through pass when attacking |
| P | Pause |
| R | Play again after full time |

## Play it

Serve `game/` with any static server and open `game/index.html`, for
example:

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No network, no
libraries, no assets: vanilla JavaScript on canvas, all art procedural.

## Screenshots

The four screenshots under `screenshots/` are renders of the game itself,
taken with `?shot=1` … `?shot=4` in the URL:

1. `1-climax.jpg` — 89:52, 1-1, the curl shot at CURL 74% and 107 km/h:
   the ball bends on a dashed arc, the keeper dives at the straight line,
   and the last-shot banner is up
2. `2-kickoff.jpg` — 88:00, the derby is set: LINE-UP, 7 cards per team,
   level at 1-1, two minutes to play
3. `3-save.jpg` — 89:12, 1-1, the save: "SAVE! Bruno Tide · CURL 12% ·
   read 0.28 s", the ball bouncing back off his gloves
4. `4-champions.jpg` — 90:00, full time, Crimson win 2-1, with the
   full-time stats board

## Layout

2,581 lines of code in total (`game/src/` 2,483 + `main.ts` 50 +
`game/index.html` 48):

- `game/index.html` (48) — the page; loads `game/src/main.js`
- `game/src/config.js` (127) — pitch, teams, rosters, timing
- `game/src/rng.js` (34) — seeded random, clamps, clock formatting
- `game/src/input.js` (65) — keyboard and pointer input
- `game/src/physics.js` (177) — ball flight, curl, posts, goal lines
- `game/src/ai.js` (215) — teammates, pressing defenders, diving keeper
- `game/src/render.js` (378) — stadium, pitch, players, ball, curl arc
- `game/src/hud.js` (220) — scoreboard, curl meter, telemetry, feed, footer
- `game/src/overlays.js` (244) — kickoff line-up and the champions board
- `game/src/audio.js` (71) — procedural Web Audio effects (no audio files)
- `game/src/shots.js` (218) — the four deterministic staged screenshots
- `game/src/main.js` (734) — the match loop and state machine
- `main.ts` (50) — the make.fun entrypoint: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged

## License

MIT — see `LICENSE`.
