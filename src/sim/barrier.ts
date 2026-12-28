import type { CarParams, CarState } from "./car";
import { clamp } from "./math";
import { locate } from "./track/locate";
import type { Point } from "./track/spline";
import { barrierOffset, type Track } from "./track/track";

export interface BarrierParams {
  bounce: number; // 0 to 1, the share of the speed into the wall that comes back
  friction: number; // how strongly the wall slows a car that scrapes along it
}

// One push is nearly always enough. In a bend the wall turns a little between
// two corners of the car, so a second one can be needed.
const MAX_PUSHES = 4;

/**
 * Keeps the car inside the barriers. If a corner is past one, the car is pushed
 * back and its speed changes at once. That is an impulse: a sudden change of
 * velocity, not a force over time.
 */
export function hitBarriers(
  car: CarState,
  params: CarParams,
  barrier: BarrierParams,
  track: Track,
): CarState {
  const limit = barrierOffset(track.data);

  // Most of the time the car is nowhere near a wall, so check that first.
  const reach = Math.hypot(params.length, params.width) / 2;
  if (Math.abs(locate(track, car).offset) + reach < limit) return car;

  let state = car;
  for (let push = 0; push < MAX_PUSHES; push++) {
    const contact = findContact(state, params, track, limit);
    if (!contact) break;

    const { inward, depth, point } = contact;
    // From the centre of mass to the place that touches the wall.
    const arm = { x: point.x - state.x, z: point.z - state.z };
    state = {
      ...bounce(state, params, barrier, inward, arm),
      x: state.x + inward.x * depth,
      z: state.z + inward.z * depth,
    };
  }
  return state;
}

interface Contact {
  point: Point; // where the car touches the wall
  inward: Point; // away from the wall, with a length of 1
  depth: number; // metres past the wall
}

function findContact(
  car: CarState,
  params: CarParams,
  track: Track,
  limit: number,
): Contact | undefined {
  let deepest = 0;
  let inward: Point = { x: 0, z: 0 };
  let total = 0;
  const sum = { x: 0, z: 0 };

  for (const corner of corners(car, params)) {
    const { offset, nearest } = locate(track, corner);
    const depth = Math.abs(offset) - limit;
    if (depth <= 0) continue;

    // The average of all the corners past the wall, where deeper ones count
    // more. With only one, driving straight into a wall would spin the car.
    total += depth;
    sum.x += corner.x * depth;
    sum.z += corner.z * depth;

    if (depth > deepest) {
      deepest = depth;
      const distance = Math.abs(offset);
      inward = {
        x: (nearest.x - corner.x) / distance,
        z: (nearest.z - corner.z) / distance,
      };
    }
  }

  if (total === 0) return undefined;
  const point = { x: sum.x / total, z: sum.z / total };
  return { point, inward, depth: deepest };
}

/** The four corners of the car, seen from above. */
export function corners(
  { x, z, heading }: CarState,
  { length, width }: CarParams,
): Point[] {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return [1, -1].flatMap((front) =>
    [1, -1].map((left) => {
      const forward = (front * length) / 2;
      const sideways = (left * width) / 2;
      return {
        x: x + sin * forward + cos * sideways,
        z: z + cos * forward - sin * sideways,
      };
    }),
  );
}

/** Changes the speed and spin of the car for one hit. */
function bounce(
  car: CarState,
  params: CarParams,
  barrier: BarrierParams,
  inward: Point,
  arm: Point,
): CarState {
  // The speed into the wall. Positive means already moving away from it.
  const away = speedAlong(car, arm, inward);
  if (away >= 0) return car;

  // 1. Stop the part into the wall, and give a little of it back.
  const push = -(1 + barrier.bounce) * away * massAt(params, arm, inward);
  const bounced = applyImpulse(car, params, arm, inward, push);

  // 2. Friction works along the wall. It can stop the sliding but not turn it
  // round, and it is stronger the harder the car hits.
  const along = { x: inward.z, z: -inward.x };
  const sliding = speedAlong(bounced, arm, along);
  const toStop = -sliding * massAt(params, arm, along);
  const most = barrier.friction * push;
  return applyImpulse(bounced, params, arm, along, clamp(toStop, -most, most));
}

/**
 * How well something at the end of the arm turns the car, for a direction. It is
 * 0 when the direction goes straight through the centre of mass.
 */
function leverage(arm: Point, direction: Point): number {
  return arm.z * direction.x - arm.x * direction.z;
}

/** The speed of a place on the car in one direction, with the spin included. */
function speedAlong(car: CarState, arm: Point, direction: Point): number {
  const moving = car.vx * direction.x + car.vz * direction.z; // a dot product
  return moving + car.yawRate * leverage(arm, direction);
}

/**
 * How heavy the car feels to a push at that place. Far from the centre of mass
 * it feels lighter, because the push also turns the car instead of moving it.
 */
function massAt(params: CarParams, arm: Point, direction: Point): number {
  const turning = leverage(arm, direction) ** 2 / params.yawInertia;
  return 1 / (1 / params.mass + turning);
}

function applyImpulse(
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
