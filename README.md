# Emberwild

A survival game of firelight and wolves, in plain HTML5 Canvas and ES
modules — no engine, no build step, no network. Open `game/index.html`
from any static server (or run `node serve.ts` and visit
http://localhost:8080) and play.

**Gather by day. Build before dusk. Hold the firelight at night.**

- **WASD / arrows** — move
- **E** (hold) — gather wood, stone, berries, mushrooms
- **Space** — swing at wolves
- **Q** — eat your best food
- **1 / 2 / 3 / 4** — build a campfire, wooden wall, torch, or spike trap

Days are for gathering: hunger drains slowly, and a full belly mends
wounds in daylight. Nights are for surviving: hunger drains twice as
fast, and a wolf pack slips in from the dark. Wolves will not cross
firelight — a campfire's warmth also holds your hunger and heals you —
so spend the day turning trees and stone into light, walls and spikes
before the sun goes down. How many days can you last?

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` (Node 22, stdlib only)
- `game/index.html` — the page
- `game/src/` — the game, one job per file: `config.js` (tuning),
  `random.js` (seeded world dice), `world.js` (world generation),
  `player.js` (the survivor), `wolves.js` (the pack), `crafting.js`
  (inventory and recipes), `sprites.js` (art), `render.js` (world,
  lighting, HUD), `audio.js` (synth sound effects), `main.js` (state,
  day/night cycle, loop), `screenshot-scenes.js` (maker tooling that
  stages the screenshots)
- `screenshots/` — four screenshots of the game, staged with
  `?scene=gather|build|fire|wolves` and captured from the running game

## Credits

Ground and foliage tiles: Kenney "Tiny Town" (CC0 1.0). Everything else —
the survivor, the wolves, the boulder, the structures, the code — is
original to this entry. Licensed MIT (see `LICENSE`).
