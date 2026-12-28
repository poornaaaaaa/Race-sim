# Phase 0: Foundations

**Goal:** a box I can drive around a flat 3D world, which behaves the same at
any frame rate. No tyres, no real car physics, no nice graphics yet.

## Rules for Claude Code

- Follow CLAUDE.md. This file says what to build and in what order.
- Do **one step per session turn**, then stop. Never start the next step until
  I have run the code and said the "Done when" checks pass.
- At the start of each step, teach the concept first, then show me a short plan
  of which files will change. Wait for my OK.
- Leave the "I write" parts to me. Mark each with a `TODO(human)` comment and
  give me the inputs, the expected output and one hint. Do not fill it in
  unless I ask.
- If I am missing TypeScript knowledge for a part, teach just that piece.
- When a step passes, tick its boxes in this file and suggest a commit message.
- If I ask for something in "Not in Phase 0", remind me and add it to "Ideas
  for later" at the bottom.

## Conventions (agree on these once, use them everywhere)

- Units: metres, seconds, radians, m/s. Convert to km/h only for display.
- Three.js is Y-up. The sim is flat, so it uses only `x` and `z`.
- Heading 0 faces +Z. Forward is `(sin(heading), cos(heading))` for `(x, z)`,
  which matches Three.js `rotation.y = heading`.
- Positive heading turns **left** as seen from behind the car. Input
  `steer = +1` means **right**, so steering right *decreases* heading.
- Do not wrap heading at 360 degrees. Wrapping breaks interpolation.

## Step 1: Clean project and a 3D scene

- **Concept:** scene, camera, renderer, mesh, light.
- **Claude builds:** removes the Vite demo code, creates the CLAUDE.md folder
  layout, sets up the renderer in `src/render/`, handles window resizing, and
  adds a ground with a grid plus one light.
- **I write:** the code that creates a 2 x 1 x 5 m box and places it so it sits
  on the ground instead of sinking through it.
- **Done when:**
  - [x] I see a box on a grid, and resizing the window does not stretch it
  - [x] The browser console has no errors
  - [ ] I can explain what the scene, camera and renderer each do

## Step 2: The fixed-timestep loop

- **Concept:** fixed timestep, accumulator, interpolation.
- **Claude builds:** `src/loop.ts` around `requestAnimationFrame`, calling
  `step(dt)` at 120 Hz and `render(alpha)` once per frame. Frame time is capped
  at 0.25 s so a paused tab does not cause a huge catch-up. A development key
  (`F`) caps rendering at 30 fps for testing.
- **I write:** the accumulator `while` loop, and the `lerp(a, b, t)` function
  used to blend between the last two physics states.
- **Done when:**
  - [x] A test box sliding at a constant 5 m/s covers 50 m in 10 s, both
        normally and with the 30 fps cap on
  - [x] Its movement looks smooth, not jittery
  - [x] Switching tabs for 10 s and coming back does not break anything
        (tested with a simulated 10 s gap)
  - [ ] I can explain why physics should not run once per drawn frame

## Step 3: Input

- **Concept:** separating *which key is held* from *what the driver wants*.
- **Claude builds:** `src/input/keyboard.ts`, which tracks held keys, stops the
  arrow keys scrolling the page and releases all keys if the window loses focus.
- **I write:** the function that turns held keys into
  `{ throttle, brake, steer }`. Throttle and brake are 0..1, steer is -1..1.
  Left and right together should cancel out.
- **Done when:**
  - [x] WASD and arrow keys both work, and values print correctly
  - [x] Throttle and steering work at the same time
  - [x] No key gets stuck after switching windows while holding it
        (tested with a simulated focus loss)

## Step 4: A drivable box

- **Concept:** acceleration changes speed, speed changes position (integration).
- **Claude builds:** the state type, a pure `stepCar(state, input, params, dt)`
  function in `src/sim/`, the settings file `src/data/cars/box.json`, a simple
  camera that follows the box, and an `R` key to reset.
- **I write:** the lines that update speed, then heading, then `x` and `z`.
- **Starting values:** acceleration 10 m/s², braking 20 m/s², coasting
  slowdown 2 m/s² (only when neither pedal is pressed), top speed 80 m/s, turn
  rate 1.2 rad/s. Turning fades to zero at a standstill. No reverse yet.
- **Tests (install Vitest):**
  - Full throttle from rest for 2 s gives 20 m/s and about 20.1 m travelled
  - The same list of inputs run twice gives exactly the same final state
  - Braking stops at 0 and never goes negative
- **Done when:**
  - [ ] All tests pass
  - [ ] D turns right on screen, A turns left
  - [ ] The box cannot spin on the spot
  - [ ] Nothing in `src/sim/` imports Three.js or touches the browser page

## Step 5: Debug overlay

- **Concept:** measuring instead of guessing.
- **Claude builds:** `src/ui/debug.ts`, a small panel toggled with the
  backtick key, refreshed about 10 times a second.
- **I write:** the m/s to km/h conversion and the averaged FPS calculation.
- **Shows:** FPS, physics steps per second, speed, heading in degrees,
  position, and the current throttle, brake and steer values.
- **Done when:**
  - [ ] Physics steps stay near 120 per second with and without the 30 fps cap
  - [ ] Every number changes the way I expect while driving

## Phase 0 is finished when

- [ ] Every box above is ticked
- [ ] `npm run build` succeeds
- [ ] The README says what the project is, how to run it, the controls, and has
      a short GIF
- [ ] I can explain the loop and `stepCar` without looking at the code
- [ ] The final commit is tagged `phase-0`

## Not in Phase 0

Tyres, gears, engine, sound, tracks, collisions, lap times, Blender models,
shadows, menus, AI drivers, multiplayer.

## Ideas for later

(add ideas here instead of building them now)
