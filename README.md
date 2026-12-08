# FLOODLIGHT DERBY: Curl the Winner

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/hiduplahzomb/best-soccer-game-20261207-1600-ka/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600/hiduplahzomb/best-soccer-game-20261207-1600-ka/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A night-derby soccer game that plays offline in a desktop browser from its
own files. Crimson Strikers lead Azure Guard 2–1 in the 89th minute of the
Floodlight Cup final — one goal wins the cup.

## The game

- **CURL SHOT** — hold SPACE to charge power and curl together, release to
  bend the ball toward the corner. A straight shot is safe but easy to save;
  a big curl can be spectacular — and the keeper reads it sooner. A dashed
  arc previews the bend, and the HUD shows a live CURL meter with a percent.
- **Sprint and stamina** — hold SHIFT to sprint; stamina drains and recovers.
- **Timed tackles** — press X near the ball carrier to steal it clean and
  earn a momentum bonus; X also plays a through ball when you have it.
- **A keeper who dives** — the Azure keeper tracks the ball and throws
  himself at shots he can read.
- **A match that ends** — the clock runs from the 88th minute to full time
  at 90:00, the score can change, the whistle blows, and the champions lift
  the Floodlight Cup under falling gold confetti.
- **Telemetry on screen** — ball speed in km/h, shot distance, accuracy,
  stamina, and a live match feed.
- 12 teams, 4 stadiums, 48 named players, cup mode.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move Dario Flint, the red striker |
| SPACE (hold, release) | Charge and release a curl shot |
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

1. `1-climax.jpg` — the 89th-minute curl shot, keeper diving, CURL 87%
2. `2-kickoff.jpg` — kickoff, tactics and the pictured starting XIs
3. `3-duel.jpg` — the midfield tackle duel, 96 km/h ball speed
4. `4-champions.jpg` — full time, trophy lift, champions 3-1

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/config.js` — pitch, teams, rosters, timing
- `game/src/rng.js` — seeded random, clamps, clock formatting
- `game/src/input.js` — keyboard and pointer input
- `game/src/physics.js` — ball flight, curl, posts, goal lines
- `game/src/ai.js` — teammates, pressing defenders, diving keeper
- `game/src/render.js` — stadium, pitch, players, ball, curl arc
- `game/src/hud.js` — scoreboard, curl meter, telemetry, feed, footer
- `game/src/overlays.js` — kickoff cards and the champions celebration
- `game/src/audio.js` — procedural Web Audio effects (no audio files)
- `game/src/shots.js` — the four deterministic staged screenshots
- `game/src/main.js` — the match loop and state machine
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged

## License

MIT — see `LICENSE`.
