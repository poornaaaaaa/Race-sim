import type { CarParams, CarState } from "./car";
import type { Point } from "./track/spline";

// An arm goes from the centre of mass to the place where something hits the car.

/**
 * How well something at the end of the arm turns the car, for a direction. It is
 * 0 when the direction goes straight through the centre of mass.
 */
function leverage(arm: Point, direction: Point): number {
  return arm.z * direction.x - arm.x * direction.z;
}

/** The speed of a place on the car in one direction, with the spin included. */
export function speedAlong(car: CarState, arm: Point, direction: Point): number {
  const moving = car.vx * direction.x + car.vz * direction.z; // a dot product
  return moving + car.yawRate * leverage(arm, direction);
}

/**
 * How heavy the car feels to a push at that place. Far from the centre of mass
 * it feels lighter, because the push also turns the car instead of moving it.
 */
export function massAt(params: CarParams, arm: Point, direction: Point): number {
  const turning = leverage(arm, direction) ** 2 / params.yawInertia;
  return 1 / (1 / params.mass + turning);
}

/** Changes the speed and the spin at once, as in a crash. */
export function applyImpulse(
  car: CarState,
  params: CarParams,
  arm: Point,
  direction: Point,
  impulse: number, // N·s
): CarState {
  return {
    ...car,
    vx: car.vx + (direction.x * impulse) / params.mass,
    vz: car.vz + (direction.z * impulse) / params.mass,
    yawRate:
      car.yawRate + (leverage(arm, direction) * impulse) / params.yawInertia,
  };
}
