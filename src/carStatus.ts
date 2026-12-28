import { squealLevel } from "./audio/pitch";
import { FIXED_DT } from "./loop";
import type { AxleSlide } from "./render/tyreSpots";
import type { CarParams, CarState } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import { carForces, type CarForces } from "./sim/forces";
import { lerp } from "./sim/math";
import type { Surface } from "./sim/track/locate";
import { surfacesUnder, type World } from "./sim/world";

export interface CarStatus {
  forces: CarForces;
  surfaces?: { front: Surface; rear: Surface };
  front: AxleSlide;
  rear: AxleSlide;
  squeal: number; // 0 to 1
}

/** Everything about a car that its picture and its sound need to know. */
export function statusOf(
  car: CarState,
  input: DriverInput,
  params: CarParams,
  world: World | undefined,
): CarStatus {
  const surfaces = world && surfacesUnder(car, params, world.track);
  const ground = surfaces && {
    front: world.surfaces[surfaces.front],
    rear: world.surfaces[surfaces.rear],
  };
  const forces = carForces(car, input, params, FIXED_DT, ground);

  const speed = Math.hypot(car.vx, car.vz);
  const slideOf = (axle: "front" | "rear"): AxleSlide => ({
    slide: squealLevel(forces[axle].slip, speed),
    isOnGrass: surfaces?.[axle] === "grass",
  });
  const front = slideOf("front");
  const rear = slideOf("rear");
  const squeal = Math.max(front.slide, rear.slide);
  return { forces, surfaces, front, rear, squeal };
}

/** The car a fraction t of the way from one physics step to the next. */
export function blend(before: CarState, now: CarState, t: number) {
  const between = (
    key: "x" | "z" | "heading" | "wheelAngle" | "acceleration",
  ) => lerp(before[key], now[key], t);
  return {
    x: between("x"),
    z: between("z"),
    heading: between("heading"),
    wheelAngle: between("wheelAngle"),
    acceleration: between("acceleration"),
  };
}
