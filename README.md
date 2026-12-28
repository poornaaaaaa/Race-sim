# Racing Sim

An open-wheel racing simulation that runs in the browser. It is a learning
project: the physics, game loop and tools are written by hand, without a physics
engine or game framework.

![A box-shaped car seen from above, spinning, with arrows for its tyre forces](docs/phase-1.gif)

It is at an early stage. The car is made of simple shapes, but it drives like a
car: tyres that slide, weight that shifts, and an engine with six gears. In the picture, the arrows show the sideways force of the front (blue) and
rear (orange) tyres. The white line shows where the car is really going.

## How to run it

You need [Node.js](https://nodejs.org/) 22.12 or newer.

```
npm install
npm run dev
```

Then open the address it prints, usually http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app while you work on it |
| `npm test` | Runs the automated tests |
| `npm run build` | Checks the types and builds the final app |
| `npm run check-tracks` | Checks every track for corners that are too tight and parts that touch |

## Controls

| Key | Action |
|---|---|
| W or Up | Accelerate |
| S or Down | Brake. Hold it when stopped to drive backwards |
| A, D or Left, Right | Steer |
| Esc | Open the menu, or go on driving. The game waits while it is open |
| R | Back to the start, or to the start of the same race or qualifying. The best lap stays |
| C | Switch between the chase and top-down cameras |
| Backtick (`` ` ``) | Show or hide the debug panel, the tuning sliders and the force arrows. On a track they start hidden |
| L | Show or hide the light panel: night or day, sun, sky, exposure and glow |
| G | Show or hide the graphics panel: quality, glow, tyre smoke, skid marks and the ghost car |
| M | Sound off and on. It starts at the first key or click |
| V | Show or hide the camera panel |
| H | Show or hide the race display, the lap times, the race order and the mini-map |
| F | Cap drawing at 30 fps, to test the game loop (only with `npm run dev`) |

A **gamepad** works too, in the menus as well. Press any of its buttons first, so
that the browser shows it to the game. How far you push counts, so you can steer a
little or use half the throttle.

| Gamepad | Action |
|---|---|
| Left stick | Steer |
| Right trigger | Accelerate |
| Left trigger | Brake. Hold it when stopped to drive backwards |
| Start | Open the menu, or go on driving |
| Select | The same as R |
| Y | Switch the camera |
| D-pad or stick, A, B | Move, press and go back in a menu |

These are the names on most gamepads, but yours may have other ones at the same
places. Browsers block sound until you press a key or click once. The dead zone and
the steering curve are in `src/data/gamepad.json`.

## Racing

The game opens with a menu. Choose a track, the number of laps and how fast the
rivals are, and press **Start race**. Five red lights come on one by one, and
the race starts when they all go out. The wait is different every time. **Drive
alone** gives you the empty track, with your ghost car.

**Qualifying:** before the race, everybody drives one fast lap, and the times decide
the grid. You start 250 m before the line, and the clock starts when you cross it.
The rivals drive their lap at the same time, but you do not see them and they cannot
get in your way. **R** starts the lap again. Choose **start last** in the menu to
skip it.

The five rivals have the same car as you, with the same physics: they only use the
pedals and the steering wheel. They know how fast each corner can be driven, brake
in time for it, and move over to pass. Cars that touch push each other.

**Slipstream:** close behind another car there is less wind against you, so you are
faster than the car ahead. The word "slipstream" next to the speed tells you when
it helps. Follow on the straight, and pull out just before you reach the car. The
rivals do the same to you.

You hear the rivals from the left or the right, louder when they are near. When one
slides, you see its smoke and tyre marks.

**Championship:** four races in a row on both circuits, at different times of day.
The laps, the rivals and the qualifying are the ones chosen in the menu. The first six places give
12, 9, 7, 5, 3 and 1 points, and after each race you see the table. With equal
points, the driver with more wins is ahead. It is saved after every race, so you
can close the page and go on another day. A race that you leave before the finish
does not count, and you can drive it again. The points and the races are in
`src/data/championship.json`.

At the top left you see the order and how many seconds each car is behind the
leader. The names, colours and speeds are in `src/data/race.json`.

## Tracks

All tracks are invented. Choose one in the menu:

| Track | Length | Character |
|---|---|---|
| Harbour Night Circuit | 3.4 km | Narrow, with slow corners and walls close to the road |
| Ember Canyon Circuit | 4.3 km | Wide and fast, in the desert, through a gorge and round one hairpin |
| Test Loop | 1.2 km | Short, for trying things out |

The address keeps the track, for example `/?track=canyon`.

**Track editor:** open http://localhost:5173/editor.html. Drag, add and delete
points, and the road changes as you drag. Corners that are too tight turn red.
Put an exported file in `src/data/tracks/`, and the game finds it by its file
name. Then run `npm run check-tracks`.

The grandstands, boards, palms, buildings and boats are placed by rules, so a new
track gets its own scenery without any extra work. It looks like the harbour, unless
you give it a look in `src/data/looks.json`: the kind of place, the time of day and
the colours.

## The race display

The strips on both sides of the gear are the shift lights. They fill towards the
gear and turn white just before the car shifts up. The bars along the sides are
the pedals: brake on the left and throttle on the right.

Open http://localhost:5173/hud-test.html to try the display with sliders.

The lap times are on its left: this lap, the last one and the best one. The clock
starts when you move off. A new best lap turns cyan, and it is still there on your
next visit, unless the car or the track has changed. Laps driven with changed
tuning sliders are not saved.

**Ghost car:** once you have finished a lap, a see-through car drives your fastest
one. "Gap" shows how many seconds you are behind it (+, pink) or ahead of it (−,
cyan) at this place on the track. Watch where the number changes: that is where
you win or lose time. The ghost disappears when it is very close to you.

The mini-map is drawn from the track itself, so every new track has one. The
bright part is what you have driven of this lap.

## Graphics

Smoke and black marks appear where the tyres slide, so you can see where you lost
grip. If the game does not run smoothly, press G and choose medium or low. To keep
your choice, copy it from the panel into `src/data/graphics.json`.

## Sound

The engine sound has no recordings. It is a few tones and some noise, and the
main note follows the real RPM. Open http://localhost:5173/sound-test.html to
change it with sliders.

## Tuning the car

The sliders on the right change the car while you drive. **Copy settings as JSON**
copies all settings, ready to paste into `src/data/cars/car01.json`. Reloading
the page goes back to the saved ones. [TUNING.md](TUNING.md) shows what some
changes do.

Open http://localhost:5173/?practice for the practice area. It has no track, but
there are cones for a slalom straight ahead and a 40 m circle to the left. The
car drives through them, because only the barriers of a track can stop it.

## How it works

- **Fixed timestep:** physics always runs 120 times a second, so the car drives
  the same at any frame rate.
- **Separate simulation:** `src/sim/` works on plain numbers and knows nothing
  about graphics or the keyboard. `src/render/` draws the result with Three.js.
- **Tracks from a few points:** a track file holds about 14 points. The curve, the
  road and the grass are all calculated from them. The
  game and the track editor use the same curve.
- **Repeatable:** the same inputs always give exactly the same drive.

The plan for each stage is in the `PHASE-*.md` files.
