import type { DriverInput } from "./driverInput";

const GRAVITY = 9.81; // m/s²

/** Everything that changes about the car while driving. */
export interface CarState {
  x: number; // metres
  z: number; // metres
  heading: number; // radians: 0 faces +Z, and turning left increases it
  speed: number; // m/s
}

/** Settings that stay the same while driving. Loaded from src/data/cars/. */
export interface CarParams {
  mass: number; // kg
  maxEngineForce: number; // N, the limit at low speed
  maxEnginePower: number; // W, the limit at high speed
  maxBrakeForce: number; // N, all wheels together
  airDensity: number; // kg/m³
  dragArea: number; // m², drag coefficient times frontal area (CdA)
  rollingResistance: number; // share of the car's weight, no unit

  // Phase 0 turning. Phase 1 Step 2 replaces these with steered wheels.
  turnRate: number; // radians per second, at full steer
  fullTurnSpeed: number; // m/s, where turning reaches its full rate
}

/** The forces along the car, in newtons. Positive pushes it forwards. */
export interface ForwardForces {
  engine: number;
  drag: number;
  rolling: number;
  brakes: number;
  total: number;
}

/**
 * Adds up the forces along the car. It is separate from stepCar so that the
 * debug panel can show the same numbers the physics uses.
 */
export function forwardForces(
  speed: number,
  input: DriverInput,
  params: CarParams,
  dt: number,
): ForwardForces {
  // Power = force * speed, so the same power gives less force the faster we go.
  // Speed counts as at least 1 m/s, so we never divide by zero.
  const powerLimit = params.maxEnginePower / Math.max(speed, 1);
  const engine = input.throttle * Math.min(params.maxEngineForce, powerLimit);

  const drag = 0.5 * params.airDensity * params.dragArea * speed ** 2;
  const rolling = params.rollingResistance * params.mass * GRAVITY;
  const brakes = input.brake * params.maxBrakeForce;

  // These three only resist motion, so together they can cancel the engine and
  // stop the car within this step, but never push it backwards.
  const forceToStop = engine + (params.mass * speed) / dt;
  const slowing = Math.min(drag + rolling + brakes, forceToStop);

  return {
    engine,
    drag: -drag,
    rolling: -rolling,
    brakes: -brakes,
    total: engine - slowing,
  };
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
  // 1. Force changes speed: acceleration = force / mass.
  const force = forwardForces(state.speed, input, params, dt).total;
  const speed = state.speed + (force / params.mass) * dt;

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
