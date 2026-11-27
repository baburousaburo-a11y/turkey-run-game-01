[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/baburousaburo-a11y/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/baburousaburo-a11y/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Gobble Dash — The Turkey's Great Escape

My entry for the [make.fun turkey-run-game-01 bounty](https://make.fun/bounty/turkey-run-game-01): a complete, original turkey escape game that runs offline in a desktop browser from static files.

Thanksgiving is coming, and the farmer is coming faster. You are the turkey. Run 1500 metres of farm track to the forest gate — jump the hay bales, fences and glowing hot ovens, duck under the farmer's thrown carving knives, grab corn on the way, and don't let the farmer catch up. Three hits and you're Thanksgiving dinner; reach the gate and you're free.

## How to play

- **Space / ↑ / W / click** — jump (press again mid-air for a double jump)
- **↓ / S** — duck under a thrown knife (also drops fast while airborne)
- **P / Esc** — pause · **M** — mute

The HUD shows score, distance to the forest gate, lives (hearts) and a FARMER meter: every hit lets the farmer close in, and clean running lets you pull away again. The game ends **CAUGHT** (three hits, or the farmer catches you) or **ESCAPED** (1500 m), with a restart on Space or click. Best score is kept in the browser.

## How it is built

A side-scrolling runner in plain JavaScript (ES modules, no library, no network request), drawn on one canvas with synthesized WebAudio sound — no audio files, no assets to download:

- `game/src/world.js` — the simulation: fixed 1/60 s steps, seeded and deterministic, so the same seed always plays the same farm
- `game/src/render.js` — the dusk farm in parallax layers (sky, sun, barn, trees, fence), the turkey, the farmer, ovens, knives and the HUD
- `game/src/shots.js` — the four screenshot scenes, played forward by an autopilot under the real rules
- `game/src/input.js`, `game/src/audio.js`, `game/src/random.js`, `game/src/config.js` — input, synthesized sound, the seeded random source and all tuning in one place
- `game/src/main.js` — boot and the one loop, plus the `?shot=` staging used for the screenshots

Serve it locally with `node serve.ts`, then open http://localhost:8080. `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored make.fun library; running it twice produces byte-identical output.

## Files

- `main.ts` — the entry program
- `serve.ts` — a tiny static server for local play
- `shots.json` — the four screenshot scenes (title, run, chase, escaped)
- `game/` — the playable game as static files (`index.html` + `src/`)
- `screenshots/` — 4 real renders of the game's own code (title, mid-run, farmer chase, escaped)
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `LICENSE` — MIT
