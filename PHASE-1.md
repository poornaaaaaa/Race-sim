# Phase 1: A car that feels like a car

**Goal:** replace the Phase 0 box physics with a real car model: engine force,
tyres that can slide, weight that shifts, and gears. It still looks like a box
on a grid. By the end I can feel understeer, cause a spin, and explain both.

## Before Step 1: Phase 0 must work

Claude: check these first. If one fails, stop and help me finish it in
PHASE-0.md. Do not work around it here.

- [x] Physics runs at 120 Hz whatever the frame rate, and drawing interpolates
- [x] `stepCar(state, input, params, dt)` is a pure function in `src/sim/`
- [x] Input is `{ throttle, brake, steer }`, and D turns right on screen
- [x] `R` resets the car, and the debug overlay works
- [x] All tests pass and the last commit is tagged `phase-0`

Then change the "Current phase" line in CLAUDE.md to:
`Phase 1: car physics (tyres, weight transfer, engine and gears). See PHASE-1.md.`

## Rules for Claude Code

- Follow CLAUDE.md and all the working rules in PHASE-0.md: one step at a time,
  teach first, show a plan, wait for my OK, and leave the `TODO(human)` parts
  to me.
- Before each step, ask me to predict one thing the car will do. After I drive
  it, ask whether I was right.
- Build only the forces that the current step names. If the car feels wrong
  because a later step is missing, tell me that instead of adding a fix.
- When the car misbehaves, look at the overlay numbers with me before changing
  code. Check signs first: they are the most common bug in this phase.
- Never hide a bug by clamping, smoothing or adding fake grip. The only limits
  allowed are the ones written in this file.
- Some old tests will stop being true (Phase 0's "2 s gives 20 m/s", for
  example). Tell me which test changes and why before you edit it.

## Conventions (added to the Phase 0 ones)

- **Two sets of directions.** Position and velocity are stored in world
  directions (`x`, `z`). Tyre forces are worked out in car directions (forward,
  left), then turned back into world directions.
  - forward = `(sin(heading), cos(heading))` as `(x, z)`
  - left = `(cos(heading), -sin(heading))` as `(x, z)`
- **Left is positive** for sideways speed, sideways force, yaw rate and the
  angle of the front wheels. Only the input is the other way round, so
  `targetSteerAngle = -input.steer * limit`. Flip it once, there, and nowhere
  else.
- Forces in newtons, mass in kg, torque in newton-metres, angles in radians.
  Show degrees, km/h, g and RPM only in the overlay.
- **Everything the car remembers goes in the state**: wheel angle, smoothed
  acceleration, gear, shift timer. No hidden variables, or replays will break.
- `stepCar` stays pure. Put the force calculation in its own pure function, so
  the overlay can show the same numbers that the physics used.

## Starting car: `src/data/cars/car01.json`

Add each group when its step needs it. This is an invented car, not a copy of a
real one.

| Step | Setting | Value |
|---|---|---|
| 1 | mass | 700 kg |
| 1 | simple engine: maximum force, maximum power | 7000 N, 300 000 W |
| 1 | maximum brake force (all wheels together) | 14 000 N |
| 1 | drag: air density, drag area (CdA) | 1.2 kg/m³, 1.1 m² |
| 1 | rolling resistance coefficient | 0.015 |
| 2 | centre of mass to front axle, to rear axle | 1.6 m, 1.4 m |
| 2 | maximum wheel angle at a standstill | 0.35 rad (20°) |
| 2 | steering fade speed, steering rate | 20 m/s, 1.5 rad/s |
| 3 | tyre shape: B, C | 12, 1.5 |
| 3 | grip: front, rear | 1.6, 1.9 |
| 3 | minimum speed used in the slip angle | 3 m/s |
| 4 | yaw inertia | 900 kg·m² |
| 5 | centre of mass height | 0.25 m |
| 5 | weight transfer smoothing time | 0.1 s |
| 5 | brake share at the front axle | 0.58 |
| 5 | most grip the pedals may use: front, rear | 0.85, 0.6 |
| 6 | gear ratios 1 to 6 | 3.2, 2.4, 1.9, 1.55, 1.3, 1.1 |
| 6 | final drive, wheel radius, efficiency | 3.6, 0.33 m, 0.92 |
| 6 | idle, shift up above, shift down below | 2000, 9800, 5800 rpm |
| 6 | shift time, engine braking torque | 0.1 s, 20 N·m |

---

## Step 1: Forces in a straight line

- **Concept:** Newton's second law, `acceleration = force / mass`. Top speed is
  not a number I type in. It is where the engine and the air push equally hard.
- **Claude builds:** the new car file and its type. Tyre and engine limits come
  later, so the turning from Phase 0 stays for now.
- **I write:** the function that adds up the forward forces:
  - engine: `throttle * min(maxForce, maxPower / speed)`, with speed treated as
    at least 1 m/s so I never divide by zero
  - air drag: `0.5 * airDensity * dragArea * speed²`, against the motion
  - rolling resistance: `coefficient * mass * 9.81`, against the motion
  - brakes: `brake * maxBrakeForce`, against the motion
- **Watch out:** add the forces that slow the car together, then cap the total
  so they can stop the car in one physics step but never push it backwards.
- **Tests:**
  - Full throttle from rest: about 9.8 m/s after 1 s, and 19.5 m/s after 2 s
  - Top speed settles near 76 m/s (274 km/h)
  - Full braking from 200 km/h stops in about 71 m
- **Done when:**
  - [x] Tests pass, and acceleration fades as I go faster
  - [ ] I doubled the mass, predicted the result, and was right about it
  - [ ] I can explain why the car has a top speed

## Step 2: Steering with wheels

- **Concept:** the **bicycle model**. Treat the two front wheels as one and the
  two rear wheels as one. With no sliding, geometry alone decides the turn:
  `yawRate = speed / wheelbase * tan(wheelAngle)`.
- **Claude builds:** four simple wheels on the box with front ones that visibly
  steer, a `C` key that switches between chase and top-down cameras, and a
  steering limit that shrinks with speed:
  `limit = maxWheelAngle / (1 + speed / fadeSpeed)`. A keyboard is all or
  nothing, so without this limit fast corners would be impossible.
- **I write:** the code that moves the current wheel angle towards the target by
  at most `steerRate * dt`, and the yaw rate line above.
- **Tests:**
  - Wheel angle fixed at 0.1 rad, 10 m/s: yaw rate 0.334 rad/s, which is a
    circle of about 29.9 m radius
  - Steering at a standstill does not turn the car
- **Done when:**
  - [x] The front wheels point right when I press D, and the car follows them
  - [ ] At 60 m/s the car still turns impossibly well. I can say what is missing
  - [ ] I can explain why a longer car needs more room to turn

## Step 3: The tyre, on its own

Nothing about the driving changes in this step. We build and test the tyre
before we trust the car to it.

- **Concept:** **slip angle** is the angle between where a tyre points and where
  it is really going. Sideways grip grows with it, reaches a peak, then drops.
  That drop is why a slide is hard to catch. The curve is a short version of
  the **Pacejka magic formula**.
- **Claude builds:** `src/sim/tyre.ts` with tests, and a small graph in the
  debug panel that plots force against slip angle using my function.
- **I write:** both functions.
  - `slipAngle(forwardSpeed, leftSpeed)`, measured along and across the wheel:
    `-atan2(leftSpeed, max(|forwardSpeed|, minSpeed))`
  - `sidewaysForce(slip, grip, load)`:
    `grip * load * sin(C * atan(B * slip))`
- **Why the minus sign:** a tyre sliding left must be pushed right.
- **Why the minimum speed:** near a standstill the angle jumps around wildly, so
  the car would jitter when parked.
- **Tests** (front grip 1.6, load 3205 N):

  | Slip angle | Force | Share of peak |
  |---|---|---|
  | 0° | 0 N | 0% |
  | 2° | 2874 N | 56% |
  | 4° | 4437 N | 87% |
  | 8.3° | 5127 N | 100% |
  | 20° | 4652 N | 91% |

  Also: the opposite slip angle gives exactly the opposite force.
- **Done when:**
  - [x] Tests pass, and the graph rises, peaks near 8°, then falls
  - [ ] I changed B, C and grip one at a time and can say what each one does

## Step 4: A car that can slide

This is the hardest step and the most important one. Take several sessions.

- **Concept:** the **dynamic bicycle model**. The car no longer goes where it
  points. Tyres make forces, forces change velocity, and the front and rear
  tyres twist the car like two hands on a steering wheel (**torque**).
- **State changes:** `speed` is replaced by velocity `vx`, `vz` and by
  `yawRate`. Show me the old and new state types side by side first.
- **Order inside one physics step:**
  1. Split the velocity into forward and left speeds using the two directions
     in the conventions.
  2. Find the left speed at each axle. The car is also rotating, so the front
     is `left + frontDistance * yawRate` and the rear is
     `left - rearDistance * yawRate`.
  3. For the front, turn those speeds into the wheel's own directions, using
     the wheel angle. The rear wheels already point straight ahead.
  4. Get slip angle, then sideways force, from my Step 3 functions. For now each
     axle carries a fixed load: 3205 N front, 3662 N rear.
  5. Turn the front force back into car directions, and add engine, brakes,
     drag and rolling resistance.
  6. Turning force:
     `torque = frontDistance * frontLeftForce - rearDistance * rearLeftForce`.
  7. Update velocity and yaw rate first, then position and heading using the
     **new** values (**semi-implicit Euler**).
- **Claude builds:** steps 1, 3 and 5, coloured arrows for the force at each
  axle, a line showing the direction of travel, and overlay rows for the front
  and rear slip angles, yaw rate and sideways g.
- **I write:** steps 2, 6 and 7.
- **Tests:**
  - Slow driving matches Step 2: steering fully at 3 m/s, the yaw rate is within
    2% of the geometry formula. At 30 m/s it is less than half of it
  - Full steering at 30 m/s with 30% throttle never passes 1.8 g sideways
  - Left and right inputs give exactly mirrored paths
  - Parked with full steering for 5 s, the car does not move or turn
- **If it goes wrong:**
  - Spins as soon as it moves: a sign is flipped in the slip angle or torque
  - Steers the wrong way: the steer input was flipped twice, or not at all
  - Shakes when parked: the minimum speed is missing
- **Done when:**
  - [x] Tests pass, and the car runs wide if I enter a corner too fast
  - [x] In a fast corner, the travel line and the car's nose point differently
  - [ ] I set the rear grip below the front grip, predicted the result, saw it,
        and put it back
  - [ ] I can explain **understeer** and **oversteer** using the two slip angles

## Step 5: Weight transfer and shared grip

- **Concept, part one:** a tyre with more weight on it grips more. Braking moves
  weight to the front and accelerating moves it to the rear:
  `transfer = mass * forwardAcceleration * height / wheelbase`.
- **Concept, part two:** the **friction circle**. A tyre has one budget of grip,
  shared between pedals and cornering. If the pedals use share `p`, cornering
  keeps `sqrt(1 - p²)` of its force.
- **How it works:**
  - Front load is `3205 - transfer`, rear load is `3662 + transfer`. Neither may
    drop below zero, and the two always add up to the car's weight.
  - Use the *smoothed* acceleration from the previous step, because this step's
    acceleration depends on the load we are trying to find. Each step it moves
    towards the real value by `dt / smoothingTime` of the gap.
  - The engine drives the rear axle only. Brakes are split 58% front, 42% rear.
  - Pedal force at each axle is capped at 85% (front) or 60% (rear) of
    `grip * load`. This works like simple traction control and ABS. A key is
    always fully pressed, so without it full throttle in a corner would leave
    the rear tyres no sideways grip at all.
- **Claude builds:** the caps, the brake split, load bars for each axle in the
  overlay, and a small nose-up or nose-down tilt of the body.
  In Three.js, set `rotation.order = 'YXZ'` so that the tilt follows the car's
  heading. Positive `rotation.x` is nose down.
- **I write:** the weight transfer line, the smoothing line, and the friction
  circle line.
- **Tests:**
  - Constant 1 g of braking moves 572 N from the rear axle to the front
  - The two loads always add up to 6867 N
  - 0 to 100 km/h now takes about 4.5 s (it was 2.9 s in Step 4)
  - 200 to 0 km/h now takes about 110 m (it was 71 m)
- **Done when:**
  - [x] Tests pass, and the nose dips when I brake
  - [x] Braking hard while steering turns the car much less than steering alone
  - [ ] I raised the rear pedal cap to 0.85, spun the car with the throttle, and
        can explain it with the friction circle
  - [ ] I can explain why racing drivers brake in a straight line

## Step 6: Engine, gears and RPM

- **Concept:** an engine makes **torque**, which depends on its RPM. A low gear
  multiplies torque but runs out of RPM early. Gears keep the engine where it is
  strong.
- **How it works:** this replaces the simple engine from Step 1.
  - `rpm = forwardSpeed / wheelRadius * gearRatio * finalDrive * 60 / (2π)`,
    never below idle
  - `force = throttle * torque(rpm) * gearRatio * finalDrive * efficiency / wheelRadius`
  - Torque table (rpm: N·m), with straight lines between the points:
    2000: 220, 4000: 300, 6000: 360, 8000: 370, 9500: 330, 10500: 250.
    Below the table use the first value. Above it use zero.
  - Shifting is automatic, one gear at a time. During the 0.1 s shift there is
    no engine force and no new shift can start.
  - With the throttle released, the engine braking torque goes through the same
    gears and slows the car.
- **Claude builds:** the shift logic, its timer, engine braking, and RPM and gear
  in the overlay.
- **I write:** the torque lookup between two table points (this is `lerp` again)
  and the RPM formula.
- **Tests:**
  - Torque at 3000 rpm is 260 N·m, and at 7000 rpm it is 365 N·m
  - At 50 m/s in 4th gear the engine turns at about 8070 rpm
  - Full throttle from rest shifts up near 106, 141, 178, 218 and 261 km/h, and
    never shifts back down on the way
  - Top speed is about 273 km/h, in 6th gear
- **Done when:**
  - [x] Tests pass, and I can see the RPM drop at each shift
  - [x] The car never flickers between two gears
  - [ ] I set "shift down below" to 9000, saw what happened, and can explain why
        the two shift points must be far apart

## Step 7: Tune it and prove it

- **Concept:** tuning. Change **one** number at a time, predict the effect, drive
  the same test, and write down the result.
- **Claude builds:** cones for a slalom and a 40 m radius circle, sliders in the
  debug panel for the main settings, and a button that copies the current
  settings as JSON.
- **I write:** `TUNING.md`, a table with the change, my prediction and what
  happened, for at least five changes. Then I pick my own final settings.
- **Good first changes:** rear grip, centre of mass height, brake share, steering
  fade speed, rear pedal cap.
- **Tests:**
  - The same input list run twice gives exactly the same final state
  - 60 s of mixed inputs never produces `NaN`
- **Done when:**
  - [ ] I can drive the slalom and the circle without spinning
  - [ ] I can spin the car on purpose, and explain what caused it
  - [x] The car drives the same with the 30 fps cap on
  - [ ] My final settings are saved in `car01.json`

## Phase 1 is finished when

- [ ] Every box above is ticked
- [x] `npm run build` succeeds, and nothing in `src/sim/` imports Three.js
- [x] The README has a new GIF of the car sliding with the force arrows on
- [ ] I can draw the car from above with its forces, without looking at the code
- [ ] The final commit is tagged `phase-1`

## Useful reading

- Before Step 4: *Car Physics for Games* by Marco Monster. Its axes and signs
  differ from ours, so take the ideas and not the code.
- Around Step 5: *The Physics of Racing* by Brian Beckman.

## Not in Phase 1

Tracks, walls, collisions, lap times, sound, Blender models, reverse gear, tyre
temperature or wear, wheels that lock or spin separately, four separate wheels,
AI drivers.

## Ideas for later

- Downforce: more grip at high speed. It is a small addition once Step 5 works
- Manual gear shifting
- Gamepad support
