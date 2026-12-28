# What I need to learn

My study notes for this project, one section per step of `PHASE-0.md`.
**Bold names** are the proper terms, so I can look them up.

How to use it: read a section with the named file open beside it, try the
experiment, then answer the questions at the bottom without looking.

## Most important ideas

If I only remember six things:

1. Physics always moves in equal steps of 1/120 s, however fast the screen is.
2. Acceleration changes speed, and speed changes position.
3. The simulation is only numbers. Drawing reads those numbers and never
   changes them.
4. The simulation never sees keys, only throttle, brake and steer.
5. `stepCar` is a pure function: same inputs in, same result out.
6. A mesh's position is its centre.

---

## Step 1: Drawing a 3D scene

Files: `src/render/scene.ts`, `src/render/box.ts`

- **Scene:** the container for everything that exists. It draws nothing itself.
- **Camera:** the viewpoint. A **perspective camera** makes far things smaller.
- **Renderer:** draws what the camera sees onto a `<canvas>` on the page.
- **Mesh:** an object, made of a **geometry** (shape) and a **material**
  (surface).
- **Light:** without it, `MeshStandardMaterial` looks black.
- **Axes:** Y is up. The ground is the flat X/Z plane at `y = 0`.

**Position is the centre.** The box is 1 m tall, so its centre must be 0.5 m up
or half of it is underground. The code uses `height / 2`.

**Aspect ratio** is width ÷ height. After a resize the camera must be told the
new value, or the picture stretches.

**Try it:** in `box.ts`, change `height / 2` to `0` and watch the box sink.

## Step 2: The game loop

Files: `src/loop.ts`, `src/sim/math.ts`

**The problem.** Screens draw at 30, 60 or 144 frames a second. If physics ran
once per frame, a faster screen would give a faster car.

**Fixed timestep.** Each physics step is always 1/120 s. We run as many steps as
the time that passed needs.

**Accumulator.** Think of a jar of time:

1. Each frame pours in the time that has passed.
2. Each step takes out 1/120 s (about 8.3 ms).
3. What is left stays for the next frame.

Example: a 20 ms frame pays for 2 steps (16.7 ms) and leaves 3.3 ms.

It needs `while`, not `if`, because one slow frame can owe several steps. A
30 fps frame owes 4.

**Spiral of death.** If catching up takes too long, the next frame has even more
to catch up on. Limiting frame time to 0.25 s prevents it.

**Interpolation.** Frames rarely line up with steps, so the raw position moves by
uneven amounts and looks jittery. We draw between the last two states instead:

    lerp(a, b, t) = a + (b - a) * t       lerp(10, 20, 0.25) = 12.5

`alpha` is the `t`: how far we are towards the next step. The cost is seeing the
car up to 8.3 ms late.

**Try it:** press `F` to cap drawing at 30 fps. It looks rougher, but the car
drives at the same speed.

## Step 3: Keyboard input

Files: `src/input/keyboard.ts`, `src/sim/driverInput.ts`

**Input abstraction.** The physics sees "throttle 1", never "W is pressed". A
gamepad, AI driver or replay can be added later without changing the physics.

**Events and polling.** The browser sends an **event** when a key goes down or
up. We remember which keys are held, and each physics step checks that list.
Checking regularly like this is called **polling**.

**Steering is a subtraction.** `steer = right - left` gives 1, -1 or 0. Holding
both cancels out without a special rule.

**Stuck keys.** If the window loses focus while W is held, we never hear the key
come up. Clearing all keys on `blur` fixes that.

**Try it:** swap `RIGHT_KEYS` and `LEFT_KEYS` in the `steer` line, then drive.

## Step 4: A drivable box

Files: `src/sim/car.ts`, `src/sim/car.test.ts`, `src/data/cars/box.json`

**Three kinds of data.** Keeping them apart is the main design idea here:

| Name | What it is | Example |
|---|---|---|
| `CarState` | changes while driving | speed, position |
| `CarParams` | settings that stay fixed | top speed |
| `DriverInput` | what the driver wants now | throttle |

**Integration.** Adding up many tiny changes over time:

    speed    = speed + acceleration * dt
    distance = speed * dt

Example, from rest at 10 m/s² with `dt = 1/120`: after one step the speed is
0.083 m/s, and after 240 steps (2 s) it is 20 m/s.

Exact maths says the car covers 20 m in those 2 s, but the simulation gives
20.08 m. We update speed first and then move with the *new* speed, so each step
goes slightly too far. This is called **semi-implicit Euler**. Smaller steps
make the error smaller.

**Direction from an angle.** `heading` is an angle in **radians** (a full turn is
2π, about 6.28). Sine and cosine turn it into a direction:

    x = x + sin(heading) * distance
    z = z + cos(heading) * distance

Heading 0 gives sin = 0 and cos = 1, so all the movement is along +Z.

**Why steering has a minus.** Turning left increases heading, but `steer = +1`
means right, so steering is subtracted.

**No spinning on the spot.** The turn rate is multiplied by a number that is 0 at
a standstill and reaches 1 at `fullTurnSpeed` (10 m/s).

**Clamping** keeps a value between two limits. Speed is clamped between 0 and top
speed, so braking cannot turn into reversing.

**Pure function.** `stepCar` returns a new state and never changes the old one.
That gives us three things:

- easy tests, with no browser needed
- replays, because the same inputs always give the same drive (**determinism**)
- both the previous and current states, which interpolation needs

**Automated tests** (`npm test`). Each test sets up a situation, runs the code
and checks the result with `expect(...)`. They use their own fixed settings, so
tuning `box.json` does not break them.

**Follow camera.** It sits 10 m behind the box, using the same sine and cosine
with a minus sign. It must use the interpolated position, or the box would shake
on screen.

**Try it:** in `box.json`, set `turnRate` to `2.5` or `braking` to `5`. In
`car.ts`, change the minus before `input.steer` to a plus and run `npm test`.

---

## TypeScript used so far

| Code | Meaning |
|---|---|
| `const` / `let` | a name that stays fixed / a name whose value can change |
| `interface X { ... }` | describes the shape of an object |
| `(dt: number): void` | takes a number and returns nothing |
| `(key) => ...` | a small function written inline |
| `condition ? a : b` | a short "if": `a` when true, otherwise `b` |
| `value ?? other` | use `other` if `value` is missing |
| `new Set()` | a list with no duplicates |
| `{ ...state, speed: 20 }` | a copy of `state` with `speed` changed |
| `import type` | imports a type only, so nothing is added to the final app |

## Fine to skip for now

`tsconfig.json` options, the inside of `createFrameCap`, and how the graphics
card draws.

---

## Test myself

1. What do the scene, camera and renderer each do?
2. Why should physics not run once per drawn frame?
3. A 20 ms frame arrives and the jar is empty. How many steps run?
4. Why do we draw between two physics states?
5. Why does the physics not know about the W key?
6. The car goes 30 m/s. How far does it move in one step?
7. Which way does the car move if `heading` is π/2 (a quarter turn)?
8. Why can the car not turn when it is standing still?
9. Why is it useful that `stepCar` does not change the state it is given?

<details>
<summary>Answers</summary>

1. The scene holds the objects, the camera is the viewpoint, and the renderer
   draws what the camera sees.
2. The result would depend on the frame rate, so the car would behave differently
   on different computers.
3. Two, leaving about 3.3 ms.
4. Frames and steps do not line up, so drawing the raw state looks jittery.
5. So that any input source can drive the car without changing the physics.
6. 30 × 1/120 = 0.25 m.
7. Along +X, because sin(π/2) = 1 and cos(π/2) = 0. That is to the left of where
   it started facing.
8. The turn rate is multiplied by a number that is 0 when the speed is 0.
9. The old state is still there for interpolation, and results are repeatable, so
   it is easy to test and replay.

</details>
