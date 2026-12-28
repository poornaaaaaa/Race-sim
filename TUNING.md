# Tuning log

**The rule:** change one number, predict, run the same test, write down the
result. With two changes at once, I cannot tell which one did it.

## The tests

Each result comes from the simulation, with the same inputs every time. The keys
show how to repeat it by hand.

| Test | Keys | Starting car |
|---|---|---|
| 0 to 100 km/h | W | 4.5 s |
| 200 to 0 km/h | S | 110 m |
| Power corner: 5 s from 72 km/h | W + D | slides 4° |
| Lift-off corner: 3 s from 200 km/h | D | slides 14° |
| Braking corner: 3 s from 144 km/h | S + D | slides 9° |

The slide is the largest angle between where the car points and where it goes.
Above 90° the car has spun.

## The changes

The predictions were written before the tests ran.

| Change | Prediction | What happened | Right? |
|---|---|---|---|
| `rearGrip` 1.9 to 1.6 | The rear lets go first, so the car spins in the power corner | It spun in all three corners. It was also slower: 5.5 s to 100 km/h | Yes |
| `centreOfMassHeight` 0.25 to 0.6 | Stops a little sooner, because the front grips more, but spins when lifting off | Stopped in 107 m and spun in the lift-off corner. The braking corner spun too | Yes |
| `frontBrakeShare` 0.58 to 0.3 | The front brakes do too little, so it needs about 15 m more to stop | It needed 14 m more. The surprise: it now spins in the braking corner | Yes, but I missed the spin |
| `steerFadeSpeed` 20 to 60 | Turns in faster at high speed, then slides more | Almost nothing changed: it slid 11° | No |
| `rearPedalGrip` 0.6 to 0.85 | Faster to 100 km/h, but spins in the power corner | 3.0 s to 100 km/h, and it spun. It also stopped in 97 m | Yes |
| `yawInertia` 900 to 3000 | Slower to start turning, with a smaller slide | After 0.5 s in the lift-off corner it had turned 11° instead of 18°. The slide was nearly the same, 13° | Half |

## What the surprises teach

- **More steering is not more turning.** At high speed the front tyres are
  already near their peak at about 8° of slip. Turning the wheels further only
  pushes them past it.
- **Front brakes keep the car straight.** With less braking at the front, the
  front tyres keep more grip for turning. The rear tyres are still busy braking,
  so the tail comes round.
- **Moving a little of the brake share does nothing.** At 0.4 the car still stops
  in 110 m, because both axles are still at their pedal limits.

## Cones

A scripted driver using only full key presses managed these without hitting a cone:

- **Slalom:** 60 km/h, sliding less than 2°
- **Circle:** 90 km/h just outside the cones. At 95 km/h the car starts to run
  wide, which is **understeer**

## Settings kept

The starting values stay in `car01.json`. They are stable in all three corners,
and every change above made at least one test worse or made no useful difference.
