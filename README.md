# Gobble Dash — A Turkey's Great Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/btwyn/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/btwyn/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Thanksgiving is coming — and you're dinner. **Gobble Dash** is a fast, juicy
side-view farmyard escape runner: a panicked turkey sprints down a dirt path
at dusk, the farmer thundering after it, with only 1000 metres between the
farmyard and the safety of the forest.

## The run

- **Jump** fences and glowing-hot farmhouse **ovens** (Space / ↑ / W / click).
- **Slide** under spinning **carving knives** (↓ / S).
- **Grab corn** to slow the farmer down — every cob buys you a little distance.
- **3 lives.** Every stumble costs one and lets the farmer lunge closer. He
  creeps nearer the whole time, so dawdling is death: if he grabs your tail
  feathers, dinner is served.
- **Speed ramps** as you run, and the farm throws fences, ovens and knives at
  you faster and closer together. Reach **1000 m** and you escape to the
  forest — with a 500-point freedom bonus.

The HUD shows score, distance to the forest (with a progress bar), and lives.
Feathers fly on every hit, dust kicks up as you run, the screen shakes, and
the farmer shouts "COME BACK HERE!" when he gets close.

## How to run

No build step, no network — just static files under `game/`:

```sh
node serve.ts
# open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html` in
desktop Chrome.

## Controls

| Key | Action |
| --- | --- |
| Space / ↑ / W / click | Jump (also start / restart) |
| ↓ / S | Slide under knives |
| P / Esc | Pause |
| M | Mute |
| Enter | Start / restart |

All art is drawn in code on a canvas (no image files) and all sound is
synthesised with WebAudio (gobbles, boings, knife whooshes, a caught sting and
an escape fanfare) — the game makes zero network requests.

## Screenshots

`1-play.jpg` is the cover: mid-action, the turkey dodging a knife with the
farmer close behind. Then the title screen, the ESCAPED! ending and the
CAUGHT! ending. They are real renders of the game's own code, staged with
`?shot=start|play|escaped|caught&seed=1` (see `shots.json`).

## Handing in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json` with the vendored make.fun
library (`vendor/makefun-game.ts`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
