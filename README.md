# MIRROR KART THIEF

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/aithhg/mirror-kart-thief/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/aithhg/mirror-kart-thief/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

**Every lap steals your steering — left becomes right. Win the cup driving your ghost's hands.**

**2,592 races · 24 circuits · 96 corners · 36 karts · 864 medals**

## The theft

You race 3 laps against 7 rivals. Lap 1 is honest. The moment you cross the
line into lap 2, your previous lap's **ghost** appears beside you holding
your steering: it is **stolen and mirrored** — press left, kart goes right.
Steal your hands back three ways:

- **Bump your ghost** — physical contact breaks the curse.
- **Overtake your ghost** — beat your own previous lap's pace.
- **Spend a steering token** — item boxes roll tokens far more often while
  you are mirrored, and token wells guarantee one.

Then the next lap steals it again. Ink puddles mirror you for 3 seconds even
on an honest lap; a mercy token spawns ahead if you stay cursed too long.

## The scale (all of it real, all of it countable in the code)

- **24 circuits** in **6 cups** of 4, each with **4 named corners** — **96 corners**.
- **36 karts**, each with its own paint, driver and stat spread
  (speed / accel / grip / drift) that the physics actually reads.
- **3 difficulties** (Rookie / Pro / Mirror Master) that change AI pace,
  skill, rubber-banding and mercy-token timing.
- **2,592 races** = 24 × 36 × 3. **864 medals** = 24 × 36: podium on a
  circuit in a kart to light that exact slot on the medal wall.
- **48 named hazards** (8 families × 6), **18 feats**, item boxes with
  position-weighted rolls (leaders get shields, trailers get stars).

## Controls

- **WASD / arrow keys** — drive (mirrored while stolen!)
- **Space / E** — use item
- **Shift** — drift
- **P / Esc** — pause · **M** — mute · **Mouse** — menus

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` out and writes the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

One clear job per file under `game/src/`:

- `config.js` — constants, difficulties, cups, the scale ledger
- `tracks.js` — the 24 circuits, 96 named corners, track geometry
- `karts.js` — the 36 karts and their stats
- `hazards.js` — 48 hazards and item-box placement
- `physics.js` — drift-friendly kart physics and contact
- `ai.js` — rival drivers and the mirrored-steering autopilot
- `ghost.js` — previous-lap recording and replay
- `items.js` — position-weighted item rolls and effects
- `race.js` — grid, laps, the curse, positions, finish
- `render.js` — asphalt, neon kerbs, vector karts, ghost, minimap
- `hud.js` — standings, lap counter, the swapped-arrow steering panel
- `menus.js` — title, select, the 864 medal wall, results
- `audio.js` — synthesized engine, chimes and the curse sting
- `input.js` — keyboard/mouse and the mirror mapping
- `shots.js` — deterministic screenshot scenes (`?shot=cover|stolen|ghost|medals&seed=1`)
- `codex.js` — medal slots, feats, the self-count
- `rng.js` — seeded randomness so every circuit is reproducible

Entered in the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).
MIT licensed; original code, art, names and sounds.
