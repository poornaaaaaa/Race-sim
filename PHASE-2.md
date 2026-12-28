# Phase 2: Tracks

**Goal:** a closed circuit I designed in my own editor, with a road, kerbs, grass
and barriers all generated from one curve, and a car that reacts to each of them.

## What can start now, and what must wait

| Step | Needs |
|---|---|
| 1. The track curve | Phase 0 |
| 2. The road mesh | Phase 0 |
| 3. The track editor | Phase 0 |
| 4. Kerbs, barriers and "where am I?" | Phase 0 |
| 5. Barriers that stop the car | **Phase 1 Step 4** merged (`vx`, `vz`, `yawRate`) |
| 6. Kerbs and grass that change grip | **Phase 1 Step 5** merged (weight transfer, friction circle) |
| 7. Finish the circuit | Steps 1 to 6, and Phase 1 finished |

Steps 1 to 4 work with the Phase 0 box, so I can build them beside Phase 1.
Claude: before Step 5 and Step 6, check that the Phase 1 step they need is in
this branch. If it is not, stop and tell me. Do not write a temporary version of
the car physics.

## Before Step 1: Phase 0 must work

- [x] The box drives, all tests pass, and `phase-0` is tagged on `main`
- [x] I am in the `phase-2-tracks` branch (see PARALLEL.md)

## Rules for Claude Code

- Follow CLAUDE.md, PARALLEL.md, and all the working rules in PHASE-0.md: one
  step at a time, teach first, show a plan, wait for my OK, and leave the
  `TODO(human)` parts to me.
- **Do not edit `stepCar`, `tyre.ts` or the car JSON files before Step 6.** Phase
  1 is changing them in another branch.
- No track libraries, and no `THREE.CatmullRomCurve3`. I want to write the curve.
- Track maths goes in `src/sim/track/` and never imports Three.js. The physics,
  the road mesh, the editor and later the AI drivers all use the same functions.
- Invent all track names. Do not use real circuit or event names.

## Conventions (added to the Phase 0 ones)

- The track is flat and closed. The last point joins back to the first.
- **Distance** runs along the centre line from the start line, in metres.
- **Offset** is how far left of the centre line something is. Left is positive,
  using the same left direction as Phase 1: `(cos(heading), -sin(heading))`.
- **Curvature** is `1 / radius`, positive for left turns. A straight is 0.
- Only the control points and settings are saved. Everything else is calculated
  from them when the track loads.

## Starting track: `src/data/tracks/track01.json`

| Setting | Value |
|---|---|
| road width | 12 m |
| kerb width | 1 m |
| grass from road edge to barrier | 8 m |
| sample spacing | 2 m |
| kerbs appear where the radius is under | 80 m |

Control points as `[x, z]`:

```
[0,0] [0,120] [0,260] [40,330] [120,340] [170,290] [150,220]
[190,160] [270,150] [310,90] [290,10] [210,-50] [90,-70] [20,-50]
```

This gives a lap of about 1241 m. It is only for testing. My own circuit
replaces it in Step 7.

---

## Step 1: The track curve

- **Concept:** a **spline** is a smooth curve through a few points. We use the
  **Catmull-Rom** spline because it passes through every point I place.
- **Claude builds:** the track type, the JSON loader, and a test page that draws
  the curve from above. It also builds **resampling**: the raw curve has points
  that are close together in some places and far apart in others, so we walk
  along it and place a new point about every 2 m.
- **I write:**
  - `catmullRom(p0, p1, p2, p3, t)` for one number. I use it once for `x` and
    once for `z`:
    `0.5 * (2*p1 + (p2 - p0)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t² + (3*p1 - p0 - 3*p2 + p3)*t³)`
  - heading at each sample, from the previous sample to the next one:
    `atan2(dx, dz)`. Note the order, which matches heading 0 facing +Z
  - curvature: change in heading divided by the distance travelled
- **Watch out:** the first and last points need neighbours too, so the list must
  wrap round. Subtract headings carefully: the change from 179° to -179° is 2°,
  not -358°.
- **Tests:**
  - `t = 0` gives exactly `p1`, and `t = 1` gives exactly `p2`
  - `catmullRom(0, 0, 10, 10, 0.5)` is 5
  - 16 points on a circle of radius 100 m give a length of about 628 m
  - Adding up `curvature * spacing` round any simple track gives 360°, positive
    if it runs left (anticlockwise from above) and negative if it runs right
  - `track01` is about 1241 m long
- **Done when:**
  - [x] Tests pass, and I see a smooth closed loop through all the points
  - [ ] I can explain why evenly spaced samples matter

## Step 2: The road mesh

- **Concept:** a **mesh** is a list of corners (**vertices**) and a list saying
  which three make each triangle (**indices**). Making one in code is
  **procedural generation**.
- **Claude builds:** `src/render/track.ts`, which turns my lists into a Three.js
  `BufferGeometry`, plus UVs measured in metres so textures will not stretch. It
  also adds grass, a start line, and `R` putting the car on the start line.
- **I write:**
  - the left and right edge points: `centre + left * offset`, with offset
    `+6` and `-6`
  - the two triangles between each pair of samples, joining the last back to
    the first
- **Watch out:**
  - A triangle is only visible from one side. If the road is invisible from
    above, the corner order is backwards.
  - Two surfaces at the same height flicker (**z-fighting**). Put the road at
    0.05 m and the kerbs at 0.06 m. Keep the camera's near distance at 0.5 m.
- **Tests:**
  - There are 2 vertices and 2 triangles per sample
  - Every triangle's normal points up
- **Done when:**
  - [x] I can drive a full lap on the road, with no gap at the start line
  - [ ] The road does not flicker in the distance
  - [ ] I can explain what a vertex, an index and a normal are

## Step 3: The track editor

- **Concept:** separate the **data** from the **tool**. The editor only changes
  the list of control points. The game's own code does everything else.
- **Claude builds:** `editor.html`, a separate top-down page drawn on a 2D
  canvas, with pan, zoom, undo, JSON export and import, and a background picture
  I can trace over. It adds the page to the Vite build, so it also works online.
- **I write:**
  - the conversion between screen pixels and world metres, both ways
  - finding which control point is under the mouse
- **It must warn me when** a corner is too tight. If the radius is smaller than
  the distance from the centre line to the barrier (14 m here), the inside edge
  folds over itself. Mark those samples in red.
- **Watch out:** seen from above, if +X points right then +Z must point **down**
  the screen. Draw +Z upwards and the track is mirrored, so every left corner in
  the editor becomes a right corner in the game.
- **Tests:** world to screen and back gives the same point, at any zoom.
- **Done when:**
  - [x] I can drag, add and delete points and see the road change as I drag
  - [ ] I exported a track, and the game loaded it without a code change
  - [x] I made a corner too tight and got the red warning
- **Tracing a real place:** OpenStreetMap data has a licence. If I trace a track
  from it, the game must show "Map data from OpenStreetMap" with a link to
  openstreetmap.org/copyright, on the menu or credits page. A track I draw
  myself needs no credit. That is simpler, so start there.

## Step 4: Kerbs, barriers and "where am I?"

- **Concept:** **projection**. Given any position, find the nearest point on the
  centre line. That one answer tells us how far round the lap the car is and how
  far off centre. Lap timing, the mini-map and AI drivers all need it later.
- **Claude builds:** kerbs with red and white stripes, barriers on both sides,
  and overlay rows for distance, offset and surface. Kerbs go where the radius is
  under 80 m, using the average curvature of the 11 nearest samples. The raw
  value jumps at each control point.
- **I write:** `projectOnSegment(point, a, b)`, which gives how far along the
  segment the nearest place is, kept between 0 and 1. A loop then tries every
  segment and keeps the closest. That is only about 620 segments, so there is no
  need to be clever.
- **Also I write:** `surfaceAt(offset)`, which returns `road`, `kerb` or `grass`.
- **Tests:**
  - A point placed 5 m left of any sample returns an offset of 5 m, within 1 cm
  - The same on the right returns -5 m
  - The distance rises steadily through a lap and starts again at the line
- **Done when:**
  - [x] The overlay shows the right surface as I drive across each edge
  - [x] Kerbs appear in the corners and not on the straights

**STOP. Steps 5 to 7 need Phase 1.** Merge this work into `main` first, then
bring the finished Phase 1 steps into this branch.

## Step 5: Barriers that stop the car

Needs Phase 1 Step 4.

- **Concept:** **collision detection** (are we touching?) and **collision
  response** (what happens now?). A hit is an **impulse**: a sudden change in
  velocity, not a force over time.
- **How it works:** `stepWorld` in `src/sim/world.ts` calls `stepCar`, then
  handles the barriers. That keeps the car physics separate from the track.
  1. Find the offset of each of the car's four corners.
  2. If any corner is past the barrier, push the car straight back by the
     deepest amount.
  3. The contact point is the average of the corners that are past it, weighted
     by depth. Using one corner would make a head-on hit spin the car.
  4. Take the contact point's velocity, including the part from the car's
     rotation, and split it into "into the wall" and "along the wall".
  5. Bounce back 20% of the part going into the wall. Friction (0.3) slows the
     part along the wall. Hitting off-centre also turns the car.
- **Claude builds:** the corners, the contact point, and the friction and
  rotation parts.
- **I write:** the split into "into" and "along", using a dot product, and a
  first version of the bounce with no rotation. Then we add rotation together.
- **Tests:**
  - Hitting a straight wall head-on at 20 m/s bounces back at under 5 m/s and
    does not turn the car
  - Touching at 60 m/s and 10° keeps more than 90% of the speed at first contact
  - A hit never increases the car's total energy
  - At top speed, the car never ends a step outside the barrier
- **Done when:**
  - [x] Tests pass, and I can scrape along a wall without sticking to it
  - [ ] I can explain why bouncing back 100% would feel wrong

## Step 6: Kerbs and grass that change grip

Needs Phase 1 Step 5. This is the first step allowed to change `stepCar`. Merge
the latest `main` first, and make this change small.

- **Concept:** grip depends on the tyre **and** the ground.
- **How it works:** `stepCar` receives a surface for each axle, found from the
  axle's own position. So the rear can be on grass while the front is on the
  road. Its grip number multiplies the tyre grip, and its rolling number replaces
  the car's rolling resistance (average the two axles).

  | Surface | Grip | Rolling resistance |
  |---|---|---|
  | road | 1.0 | 0.015 |
  | kerb | 0.9 | 0.015 |
  | grass | 0.45 | 0.12 |

- **Claude builds:** the surface data file and passing it through `stepWorld`.
- **I write:** the lines that find each axle's position and apply the grip.
- **Tests:**
  - With road under both axles, every Phase 1 test still gives the same result
  - Braking from 100 km/h takes about 30 m on road and about 54 m on grass
  - Full throttle on grass from rest is slow (under 60 km/h after 10 s), but the
    car can still drive out
- **Done when:**
  - [ ] Two wheels on the grass at speed feels dangerous
  - [ ] I put only the rear axle on grass in a corner and can explain the spin

## Step 7: Finish the circuit

- **I design:** my own circuit in the editor, 3 to 5 km long. Include one long
  straight, one slow hairpin, one fast sweeping corner and one left-right
  sequence. Give it an invented name.
- **Claude builds:** a loader for choosing between tracks, a check script that
  reports length, tightest radius and any folded edges, and a performance check.
- **Done when:**
  - [ ] I can drive three laps in a row without leaving the track
  - [ ] The check script finds no problems
  - [ ] It still runs at 60 fps
  - [ ] I changed at least one corner because it was not fun, and noted why

## Phase 2 is finished when

- [ ] Every box above is ticked, and all Phase 1 tests still pass
- [ ] `npm run build` succeeds, and nothing in `src/sim/` imports Three.js
- [ ] The README has a GIF of the editor and the game side by side
- [ ] I can explain the path from control points to a road I can drive on
- [ ] `phase-2` is tagged on `main`

## Useful reading

- *The Beauty of Bézier Curves* and *The Continuity of Splines*, two videos by
  Freya Holmér. Best watched before Step 1.

## Not in Phase 2

Hills and banking, lap timing, pit lanes, trees and grandstands (Phase 3), car
to car collisions, damage, AI drivers.

## Ideas for later

(add ideas here instead of building them now)
