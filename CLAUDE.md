# Racing Sim: notes for Claude Code

## What this project is
A browser-based open-wheel racing simulation, built mostly from scratch as a
learning project. I want to understand every line, so treat me as a student
who is building this with you, not a client who wants it finished fast.

## Tech stack
- TypeScript (strict mode), bundled with Vite
- Three.js for rendering only
- All physics, game logic and tools written by hand: no physics engines
  (no cannon.js, Rapier, Ammo, etc.) and no game frameworks
- Blender for 3D models, exported as .glb

## How to work with me
- Work in small steps. Build one thing, let me run it, then move on.
- Before writing non-trivial code, explain the idea in a few sentences:
  the maths or concept, and why this approach.
- Explain new concepts in plain language with a small example. If a
  concept has a well-known name (e.g. "fixed timestep", "slip angle"),
  tell me the name so I can look it up.
- Sometimes ask me to write a small piece myself, then review it.
- After each step, suggest what I could try changing to see what happens.
- Keep code readable over clever. Add comments that explain *why*, not *what*.
- Suggest a git commit message when a step is done.

## Architecture rules (do not break these)
1. **Simulation and rendering are separate.** Code in `src/sim/` must never
   import Three.js or touch the DOM. It works on plain numbers and vectors.
   `src/render/` reads the sim state and draws it.
2. **Fixed timestep.** Physics updates at a fixed rate (start with 120 Hz)
   using an accumulator. Rendering runs at the display's frame rate and
   interpolates between the last two physics states.
3. **Deterministic sim.** Same inputs in, same results out. No
   `Math.random()` or `Date.now()` inside `src/sim/`; use a seeded RNG
   passed in if randomness is ever needed.
4. **Data over code.** Car and track parameters live in JSON files under
   `src/data/`, not hard-coded constants.
5. **Input is abstracted.** The sim receives a plain input object
   (`{ throttle, brake, steer }` in the range 0..1 or -1..1), never raw
   keyboard events. This makes gamepads, AI drivers and replays easy later.

## Folder layout
```
src/
  main.ts        entry point: wires everything together
  loop.ts        fixed-timestep game loop
  sim/           physics and game state (no Three.js!)
  render/        Three.js scene, camera, meshes
  input/         keyboard / gamepad -> input object
  ui/            HUD and menus
  data/          cars/*.json, tracks/*.json
public/
  models/        .glb files from Blender
```

## Naming
This is an original racing series. Do not use real Formula 1, FIA, team,
driver or sponsor names or logos anywhere in code, assets or docs.

## Current phase
Several phases are built side by side. Read PARALLEL.md, then run
`git branch --show-current` to find which plan to follow:
- `phase-1-car`: PHASE-1.md
- `phase-2-tracks`: PHASE-2.md
- `phase-3-look`: PHASE-3.md
- `main`: merging and testing only. Do not build features here.
Work only on this branch's phase and its files. Before each step, check that the
steps it needs from other phases are already merged. If not, stop and tell me.
