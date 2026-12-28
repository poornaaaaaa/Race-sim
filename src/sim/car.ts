import type { DriverInput } from "./driverInput";

/** Everything that changes about the car while driving. */
export interface CarState {
  x: number; // metres
  z: number; // metres
  heading: number; // radians: 0 faces +Z, and turning left increases it
  speed: number; // m/s
}

/** Settings that stay the same while driving. Loaded from src/data/cars/. */
export interface CarParams {
  acceleration: number; // m/s², at full throttle
  braking: number; // m/s², at full brake
  coasting: number; // m/s², slowdown when neither pedal is pressed
  topSpeed: number; // m/s
  turnRate: number; // radians per second, at full steer
  fullTurnSpeed: number; // m/s, where turning reaches its full rate
}

/**
 * Works out the car's state dt seconds later. It is a pure function: it never
 * changes the state it is given, and the same inputs always give the same
 * result, which makes tests and replays possible.
 */
export function stepCar(
  state: CarState,
  input: DriverInput,
  params: CarParams,
  dt: number,
): CarState {
  // 1. Acceleration changes speed.
  const isCoasting = input.throttle === 0 && input.brake === 0;
  const acceleration = isCoasting
    ? -params.coasting
    : input.throttle * params.acceleration - input.brake * params.braking;
  // The lower limit of 0 is what stops braking from turning into reversing.
  const speed = clamp(state.speed + acceleration * dt, 0, params.topSpeed);

  // 2. Steering changes heading. A standing car cannot turn, so turning grows
  // with speed until fullTurnSpeed. Minus, because steering right (+1) must
  // decrease heading.
  const turnStrength = Math.min(speed / params.fullTurnSpeed, 1);
  const heading =
    state.heading - input.steer * params.turnRate * turnStrength * dt;

  // 3. Speed changes position, in the direction the car now faces.
  const distance = speed * dt;
  return {
    x: state.x + Math.sin(heading) * distance,
    z: state.z + Math.cos(heading) * distance,
    heading,
    speed,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
