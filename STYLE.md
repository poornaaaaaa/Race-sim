# Style

**Mood:** night, harbour, floodlit.

The reference is the feeling of a modern night race beside the water. It is not a
copy of a real place: names, layout, buildings and signs are all invented.

## Rules

- The track is the brightest thing on screen. Everything around it stays dark.
- Light comes from lamps, windows and thin strips, never from the ground itself.
- Few colours. Bright ones mark an edge or something important.

## Colours

| Colour | Hex | Used for |
|---|---|---|
| Night | `#03040c` | the sky overhead |
| City glow | `#2b2550` | the horizon and everything far away |
| Water cyan | `#19c8ff` | the light strip on the water side |
| Neon pink | `#ff4fa0` | the light strip on the city side |
| Floodlight | `#f4f8ff` | lamps, lines and text |

## Beside the track

- **Water side:** boats and thin cyan lights. Nothing tall, to keep the view open.
- **City side:** boards, palms, grandstands with a pink roof light, and marshal
  huts with a warm window.
- **Brands** on the boards are invented: Tidewire, Moth & Mast, Quay Nine Radio and
  Saltlight.
- **The crowd is quiet.** Its colours are dull, so that it never competes with the
  track.
- **Grass has mown stripes** of 12 m. They pass by at a steady beat, which makes
  speed easy to see.

## The canyon

The Ember Canyon Circuit is the opposite of the harbour: warm, dry, open and in
daylight.

- **Rock in layers** of red, orange and sand. All towers have a flat top, and the
  layers are always in the same order.
- **Everything is made of flat triangles,** so that the rock has hard edges.
- **Low near the road and high behind it,** to keep the view open. Only in the gorge
  does the rock stand right behind both barriers.
- **Far away, the rock fades into dust.** That shows how large the desert is.
- **No neon.** There are no lamps, light strips, palms or boats. The boards, stands
  and the arch are the same as everywhere, because it is the same series.

## The car

- **Orange-red paint** (`#ff5a3c`), the same colour as its dot on the mini-map, with
  a dark underside and a thin white line. Wings and floor are carbon black.
- **White parts** help you see the car at night: rear wing, helmet, mirrors and the
  tips of the front wing.
- **A cyan ring with gaps** on every tyre shows that the wheels turn.
- Number 58, and Saltlight on the rear wing. Both are invented.
- **The rivals** have the same shape in one clear colour each: yellow, blue, green,
  white and purple. None is red or cyan, so you never mix them up with your own car
  or the ghost. Their names are invented.

## Effects

- **Only lights glow:** lamps, the two strips on the barriers and the brake light.
  White paint never does. The glow is a thin edge and not a fog.
- **Pink needs more light than cyan** to look equally bright.
- **By day** there is almost no glow. The sun would cover half the screen.
- **All cars smoke and leave marks** in the same way, so you can read what a rival does.
- **Smoke is grey and thin.** You must always see the road through it.
- **The ghost car is cyan**, see-through and without a shadow. It never glows.
- **Skid marks stay** until newer ones need their place.

## Fonts

- **Numbers:** our own, drawn as strips of light in `src/ui/digits.ts`. They are
  all equally wide. There is no font file, so there is no licence to follow.
- **Text:** the normal font of the player's system (`system-ui`). There is very
  little text on screen.

## The race display

- It sits at the bottom in the middle, close to the car, on a dark plate in the
  shape of a road.
- Speed is the largest number. The gear sits where the shift lights meet.
- The shift lights fill from the outside: cyan on the left and pink on the right.
  Only when both sides are full does everything turn white.
- The pedals follow the sloping sides of the plate. Upright bars next to the speed
  look like the digit 1.
- The lap times sit on the left with the same slope, so that the two look like one.
  Cyan means faster and pink means slower. The + or − says the same without colour.
- The mini-map has no plate. Its dark edge keeps it readable, and the dot has the
  colour of the car.
- The race order sits at the top left. The strip before a name has the colour of the
  car and of its dot on the mini-map. Your own row is bold.
- The menu and the results use the same dark plate, as tall as the window. The road
  stays in view beside it. Only the main button has the colour of your car.
- A circuit is always drawn as a thin line, and only the chosen or the next one
  glows. In the points table, each drawing is the heading of its race.
- Red is only for the start lights and the brake lights.
- "slipstream" appears in cyan beside "km/h", because it makes you faster.
- Lights that are off stay faintly visible, so that you can see how many are left.
