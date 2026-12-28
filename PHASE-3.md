# Phase 3: Make it look professional

**Goal:** my own car model, under a real sky, with a camera, HUD and engine sound
that make a short clip look like a finished game. I design everything. Claude
Code teaches the tools and writes the code around my work.

## What can start now, and what must wait

| Step | Start with | Finish needs |
|---|---|---|
| 1. Style sheet | nothing | nothing |
| 2. Light and sky | Phase 0 | Phase 0 |
| 3. Blender: first car | nothing | nothing |
| 4. The car in the game | Phase 0, Step 3 | Steering wheels: **Phase 1 Step 2** |
| 5. Materials and livery | Step 4 | nothing more |
| 6. Chase camera | Phase 1 Step 2 (it adds the camera switch) | Sway: **Phase 1 Step 5** |
| 7. HUD | Phase 0, with fake numbers | Gear and RPM: **Phase 1 Step 6** |
| 8. Engine sound | Phase 0, with an RPM slider | Real RPM: **Phase 1 Step 6** |
| 9. Trackside | **Phase 2 Step 4** | Phase 2 Step 4 |
| 10. Final polish | all of the above | Phase 1 finished |

Two parts of the original HUD idea wait longer. The mini-map needs Phase 2 Step
4. Delta time needs lap timing, which is Phase 4.

Claude: before each step, check that what it needs is in this branch. The HUD and
sound can be built early because they receive plain numbers. Feed them from test
sliders until the real ones exist.

## Before Step 2: Phase 0 must work

- [x] The box drives, all tests pass, and `phase-0` is tagged on `main`
- [x] I am in the `phase-3-look` branch (see PARALLEL.md)

## Rules for Claude Code

- Follow CLAUDE.md, PARALLEL.md, and all the working rules in PHASE-0.md: one
  step at a time, teach first, show a plan, wait for my OK, and leave the
  `TODO(human)` parts to me.
- **I make every visual decision.** Do not pick colours, layouts, shapes or fonts
  for me. Offer two or three directions in words, then ask me to choose or
  sketch. Do not generate or download finished models, textures or liveries.
- I am new to Blender. For Blender work, give me one small task at a time with
  the menu names and shortcuts, then ask me to describe or screenshot the
  result. Do not write a Blender script that makes the model for me.
- Only change files in `src/render/`, `src/ui/`, `src/audio/` and `public/`.
  **Never change `src/sim/` in this phase.** If the visuals need a new number
  from the physics, tell me and we add it in the Phase 1 branch.
- Three.js changes often. Check the installed version's own files in
  `node_modules/three/` before using a feature from memory.
- Shapes, liveries and sponsors must be invented. No real teams, series or logos.

## Conventions (added to the Phase 0 ones)

- **Blender:** metres, real size. The car's nose points along **-Y**, so it faces
  me in Front view (numpad 1). The standard export then makes it face +Z in the
  game, which is our heading 0.
- **The model's origin** is on the ground, directly under the centre of mass. The
  front axle is 1.6 m ahead of it and the rear axle 1.4 m behind. Wheel radius is
  0.33 m. These match Phase 1's `car01.json`.
- **Part names:** `body`, `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`. Use
  underscores, because Three.js removes dots from names. With the nose along -Y,
  the car's left side is **+X** in both programs.
- Keep `.blend` files in `art/` and exported `.glb` files in `public/models/`.

---

## Step 1: Style sheet

- **Concept:** **art direction**. Professional games look consistent because
  someone decided the rules first.
- **I make:** `STYLE.md` with 5 to 10 reference pictures (links only, not copied
  into the repo), a palette of five colours with their hex codes, one font for
  numbers and one for text with licences that allow use in a public repo, and
  three words for the mood, such as "clean, dusk, technical".
- **Claude helps by:** asking me questions, checking that text is readable on my
  background colours, and pointing out where my choices disagree.
- **Done when:**
  - [ ] I can use STYLE.md to decide whether something fits the game or not

## Step 2: Light and sky

Do this before modelling. A plain box in good light looks better than a detailed
car in bad light.

- **Concept:** **physically based rendering (PBR)** describes surfaces by how
  metallic and how rough they are. **Image-based lighting** lets the whole sky
  light the scene. **Tone mapping** squeezes very bright light into what a screen
  can show.
- **Claude builds:** the Three.js `Sky`, an environment map made from it with
  `PMREMGenerator`, a sun that matches the sky's sun and casts shadows, tone
  mapping, and a panel of sliders.
- **I write:** the function that turns the sun's height and compass angle into a
  direction. Then I choose the time of day.
- **Watch out:**
  - One shadow map stretched over a whole track looks blocky. Either move a
    small shadow area along with the car, or use the `SunLight` add-on if my
    Three.js version has it. It makes sharper shadows near the camera.
  - If everything looks grey and flat, the sky is lighting the scene too
    strongly compared with the sun.
- **Good first values:** exposure 0.5, sun 4, environment 0.3.
- **Done when:**
  - [ ] The box has a clear shadow that follows it without flickering
  - [ ] I saved three times of day and picked one that fits STYLE.md
  - [ ] I can explain what metalness and roughness do

## Step 3: Blender: first car

This has no code, so it is good for days when I am tired of code. Install the
latest **LTS** version from blender.org.

- **Concept:** **blocking out**. Get the big shapes and proportions right with
  simple boxes before adding any detail.
- **I do, in this order:**
  1. **Learn to move around:** view, select, move, rotate and scale. The first
     parts of Blender Guru's Donut tutorial are enough.
  2. **Draw it:** a side view and a top view on paper, using the wheel positions
     above.
  3. **Block it out:** add my drawings as reference images, then build the nose,
     cockpit, side parts, wings and wheels from cubes and cylinders. Model half
     and use the **Mirror** modifier for the other half.
  4. **Refine it:** loop cuts, bevels on edges that should catch light, and the
     shapes that make it mine.
  5. **Prepare it:** apply scale (`Ctrl+A`), set each wheel's origin to its
     centre, name the parts, and check that all faces point outwards (turn on
     **Face Orientation**: everything should be blue).
- **Claude teaches:** each tool just before I need it, and reviews screenshots.
- **Budget:** under 50 000 triangles for the whole car. Turn on **Statistics** in
  the overlay menu to see the count.
- **Export:** File > Export > glTF 2.0, format **glTF Binary (.glb)**, with
  **+Y Up** and **Apply Modifiers** on. Leave compression off.
- **Done when:**
  - [ ] The outline is recognisable as my car from the side and from above
  - [ ] The `.glb` opens in an online glTF viewer with all five named parts
  - [ ] I finished the blocked-out version before adding details. The rough one is
        enough to start Step 4

## Step 4: The car in the game

> For now the game has a car that is built in code (`src/render/carShapes.ts`), so
> Steps 3 to 5 still wait for my own Blender model. It can replace the body and
> the wheels in `src/render/carModel.ts`, and the wheels already roll and steer.

- **Concept:** a **scene graph**. Parts are children of the car, so they move
  with it and can also move on their own.
- **Claude builds:** a `GLTFLoader` that keeps the box visible until the model has
  loaded, and a clear error if a part name is missing.
- **I write:** the wheel spin angle: add `speed / wheelRadius * dt` each frame.
  At 50 m/s that is about 152 rad/s. Once Phase 1 Step 2 is in, I also write the
  line that turns the front wheels using the steering angle.
- **Watch out:**
  - A wheel both steers and spins. Set its `rotation.order` to `'YXZ'`, then use
    `y` to steer and `x` to spin, or it will wobble.
  - Phase 1 Steps 2 and 5 also change this file (visible wheels, body tilt).
    Merge `main` first. Keep the tilt and replace the simple wheels.
- **Done when:**
  - [ ] My car drives, faces the right way, and its wheels touch the ground
  - [x] Wheels roll forwards, and the front ones steer the right way
  - [ ] Exporting a new `.glb` updates the game with no code change

## Step 5: Materials and livery

- **Concept:** **UV mapping** is unfolding the 3D shape flat, so a 2D picture can
  be painted on it.
- **I do:** give the car four or five materials in Blender (paint, carbon, rubber,
  metal, glass) using the **Principled BSDF** node. Then unwrap the body and paint
  my livery with an invented team name, number and sponsors.
- **Claude teaches:** marking seams, checking for stretching with a test grid, and
  why Blender's built-in pattern nodes do not export unless they are **baked**
  into an image.
- **Good first values:**

  | Material | Metalness | Roughness | Extra |
  |---|---|---|---|
  | paint | 0.0 to 0.3 | 0.35 | coat 1.0, coat roughness 0.05 |
  | carbon | 0 | 0.4 | nearly black |
  | rubber | 0 | 0.9 | dark grey, never pure black |
  | metal | 1 | 0.3 | |

- **Done when:**
  - [ ] The paint reflects the sky, and the tyres do not shine
  - [ ] The livery has no stretched or mirrored text
  - [ ] Textures are 2048 pixels or smaller, and the `.glb` is under 10 MB

## Step 6: Chase camera

- **Concept:** **exponential smoothing**. Each frame, close part of the gap to the
  target. The amount must depend on the frame time, or the camera feels different
  on different screens.
- **I write:** `smooth(current, target, rate, dt)`:
  `current + (target - current) * (1 - exp(-rate * dt))`.
- **Claude builds:** the camera with these parts, each with its own slider:
  - it sits behind the car and turns smoothly towards the direction of
    **travel**, so I can see the car slide
  - it moves back slightly under acceleration and forward under braking (this
    part waits for Phase 1 Step 5)
  - the view widens a little with speed
  - a small shake on kerbs, once Phase 2 Step 6 exists
- **Watch out:**
  - Do not smooth the camera's **position**. It would trail further behind the
    faster I go. Smooth its angle and small extra offsets.
  - Below about 3 m/s the direction of travel is unreliable, so use the car's
    heading.
  - Use the interpolated car position from the loop, or the car will jitter.
- **Tests:** with rate 6, half a second closes 95% of the gap at 30, 60 and 144
  fps.
- **Done when:**
  - [x] Tests pass, and it feels the same with the 30 fps cap on
  - [ ] I can drive fast for five minutes without feeling sick

## Step 7: HUD

- **Concept:** **visual hierarchy**. The most important number is the biggest and
  can be read in a glance.
- **I design first:** a sketch on paper or in any drawing tool, following STYLE.md.
  Decide what to show, how big it is and where it goes. Then install the
  `frontend-design` plugin and ask Claude to critique my sketch, not replace it.
- **Claude builds:** the HUD in HTML and CSS over the canvas, from my sketch. It
  receives one plain object, `{ speedKmh, gear, rpm, throttle, brake }`, and a
  test page feeds it from sliders.
- **I write:** the function that turns RPM into how many shift lights are on. All
  of them should be lit just before the 9800 rpm shift point.
- **Watch out:** give numbers a fixed width (`font-variant-numeric: tabular-nums`)
  so the display does not shake as they change.
- **Done when:**
  - [ ] I can read speed and gear without looking away from the road
  - [x] It works at 1280 x 720 and on a very wide screen
  - [x] Once Phase 1 Step 6 is in, gear and RPM show real values
- **Later:** the mini-map, after Phase 2 Step 4. It draws the centre line and
  the car's position, so it is a small addition.

## Step 8: Engine sound

- **Concept:** an engine's note comes from how often its cylinders fire. For a
  four-stroke engine: `frequency = rpm / 60 * cylinders / 2`.
- **Claude builds:** `src/audio/engine.ts` with the Web Audio API and no recorded
  samples. It layers the main note, several higher **harmonics** and some filtered
  noise. A test page has RPM and throttle sliders.
- **I write:** the frequency function. Then I shape the sound by choosing how
  loud each harmonic is.
- **Tests:** 6 cylinders give 100 Hz at 2000 rpm and 450 Hz at 9000 rpm.
- **Watch out:**
  - Browsers block sound until I click or press a key, so start it on the first
    input.
  - Setting a value instantly makes clicks. Glide to each new value instead.
  - Include a mute key and a volume limit from the first version.
- **Then connect:** real RPM and throttle after Phase 1 Step 6. Add tyre squeal
  after Phase 1 Step 4, louder as the slip angle passes its 8° peak.
- **Done when:**
  - [ ] I can hear each gear change with my eyes closed
  - [ ] There are no clicks, and it is not tiring after five minutes

## Step 9: Trackside

Needs Phase 2 Step 4.

- **Concept:** **instancing** draws one model many times very cheaply. Objects
  passing close by are also what makes speed feel fast.
- **I make:** three to five simple Blender objects, such as a tree, a marshal
  post, a grandstand, a tyre stack and an advertising board with invented brands.
  I also paint small repeating textures for asphalt and grass.
- **Claude builds:** placing them along the track from its distance and offset,
  using `InstancedMesh`, with a fixed random seed so the scenery never changes.
- **I write:** the rule for where each object may go, using distance and offset.
- **Done when:**
  - [x] Nothing stands on the road or inside a barrier
  - [ ] 200 km/h feels faster than it did before
  - [x] The scenery adds only a few draw calls (`renderer.info.render.calls`)

## Step 10: Final polish

> The glow, smoke, skid marks and quality levels are built. The sliders for the
> glow are in the light panel (L), and the switches are in the graphics panel (G).

- **Concept:** **post-processing** changes the finished picture. A little looks
  expensive. A lot looks cheap.
- **Claude builds:** an `EffectComposer` with bloom, smooth edges, and
  `OutputPass` last. It adds light tyre smoke, skid marks, and a quality setting
  that lowers shadows and resolution on slower computers.
- **Watch out:** the sky is so bright that ordinary bloom settings turn the whole
  picture white. Start with strength 0.25 and a high threshold (20 worked in a
  test scene), then make only things like brake lights brighter than that.
- **I do:** tune every slider against STYLE.md, one at a time, with before and
  after screenshots.
- **Done when:**
  - [ ] It runs at 60 fps on my computer at full window size
  - [ ] A friend who has not seen it can watch 15 seconds and say what game it is
        trying to be
  - [ ] I turned every effect off once and kept only the ones I missed

## Phase 3 is finished when

- [ ] Every box above is ticked, except the mini-map if Phase 2 is not done
- [ ] `npm run build` succeeds, and `src/sim/` has not changed in this branch
- [ ] The README opens with a new GIF and credits every font used
- [ ] I can explain how a part gets from Blender to the screen
- [ ] `phase-3` is tagged on `main`

## Not in Phase 3

Delta time and lap timing (Phase 4), driver animation, damage, rain,
replays with TV cameras, menus beyond a start screen.

## Ideas for later

(add ideas here instead of building them now)
