# void-harvest

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/besan11/void-harvest/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/besan11/void-harvest/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

VOID HARVEST is an original neon salvage arcade game: pilot the skiff *Kestrel* through a drifting asteroid belt, collect glowing ore shards, chain them fast for a combo up to x8, and dodge rocks, hunter drones and mines. One rule learned in ten seconds, a hundred waves to master. Hot gold shards pay triple — they hide beside the rocks. Three hulls, limited bombs, instant restart.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network, everything under `game/`.

Or serve `game/` with any static server: `python3 -m http.server` from `game/`, then open `index.html`.

## Play

- **Move** — mouse or WASD / arrow keys. The ship follows the pointer; keys steer.
- **Shoot** — automatic, from the nose. Aim by moving.
- **Bomb** — Space or click. Clears the field, limited stock, +1 from power-ups.
- **Pause** — P or Esc. **Mute** — M. **Restart** — R on the game-over screen.
- **Waves** — collect the shard quota to clear a wave. Drones join from wave 2, mines from wave 3. Every wave is faster and denser than the last.
- **Score** — shards pay 50 (hot: 150) times the combo multiplier; rocks, drones and mines pay too. A hit resets the combo, so survival is the multiplier.

## Structure

All game code is plain ES modules under `game/src/`, one job per file:

- `config.js` — every tuning number in one place
- `random.js` — seeded RNG (mulberry32) for reproducible scenes
- `audio.js` — all sound synthesised with WebAudio, no audio files
- `input.js` — keyboard + mouse
- `particles.js` — sparks, smoke, shockwave rings, floating score text
- `entities.js` — player, shards, rocks, drones, mines, power-ups, bullets
- `world.js` — the rules: waves, spawning, collisions, scoring, combos
- `render.js` — canvas drawing: starfield, entities, HUD, title, game over
- `shots.js` — the screenshot scenes, staged from the real simulation
- `main.js` — the loop and the title / play / paused / over state machine

Screenshots in `screenshots/` are real renders of the game's own code, taken in headless Chrome from the `?shot=` scenes (`shots.json`).

## Notes

- Original art, sounds, music and names — nothing copied from any cabinet game.
- Best score is saved in `localStorage` on the machine that plays it.
- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `makefun-game` library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jpgk45b3&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
