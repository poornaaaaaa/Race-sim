import type { DriverInput } from "./driverInput";
import { moveTowards } from "./math";
import type { TyreParams } from "./tyre";

const GRAVITY = 9.81; // m/s²

/** Everything that changes about the car while driving. */
export interface CarState {
  x: number; // metres
  z: number; // metres
  heading: number; // radians: 0 faces +Z, and turning left increases it
  speed: number; // m/s
  wheelAngle: number; // radians, front wheels: positive points left
}

/** Settings that stay the same while driving. Loaded from src/data/cars/. */
export interface CarParams extends TyreParams {
  mass: number; // kg
  maxEngineForce: number; // N, the limit at low speed
  maxEnginePower: number; // W, the limit at high speed
  maxBrakeForce: number; // N, all wheels together
  airDensity: number; // kg/m³
  dragArea: number; // m², drag coefficient times frontal area (CdA)
  rollingResistance: number; // share of the car's weight, no unit
  frontAxleDistance: number; // m, from the centre of mass to the front axle
  rearAxleDistance: number; // m, from the centre of mass to the rear axle
  maxWheelAngle: number; // radians, the steering limit at a standstill
  steerFadeSpeed: number; // m/s, where the steering limit has halved
  steerRate: number; // radians per second, how fast the wheels can turn

  // Only the tyre graph uses the grip and tyre settings until Phase 1 Step 4.
  frontGrip: number; // no unit: sideways force the tyre can give, per N of load
  rearGrip: number;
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
 * The weight on each axle in newtons when the car is not speeding up or slowing
 * down. The axle nearer to the centre of mass carries more, like two people
 * carrying a plank with a bag on it.
 */
export function restingLoads(params: CarParams): {
  front: number;
  rear: number;
} {
  const { frontAxleDistance, rearAxleDistance } = params;
  const wheelbase = frontAxleDistance + rearAxleDistance;
  const weight = params.mass * GRAVITY;
  return {
    front: (weight * rearAxleDistance) / wheelbase,
    rear: (weight * frontAxleDistance) / wheelbase,
  };
}

/**
 * How fast the car turns, in radians per second, if its tyres never slide. This
 * is the bicycle model: each pair of wheels is treated as one wheel in the
 * middle, and geometry alone decides the turn.
 */
export function rollingYawRate(
  speed: number,
  wheelAngle: number,
  params: CarParams,
): number {
  const wheelbase = params.frontAxleDistance + params.rearAxleDistance;
  return (speed / wheelbase) * Math.tan(wheelAngle);
}

/**
 * The angle the driver is asking the front wheels for. The limit shrinks with
 * speed because a key is all or nothing: full lock would be far too much in a
 * fast corner.
 */
function targetWheelAngle(
  speed: number,
  input: DriverInput,
  params: CarParams,
): number {
  const limit = params.maxWheelAngle / (1 + speed / params.steerFadeSpeed);
  // Input counts right as positive, but the sim counts left as positive. This
  // minus is the only place where that is flipped.
  return -input.steer * limit;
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

  // 2. The wheels take time to reach the angle the driver asks for.
  const wheelAngle = moveTowards(
    state.wheelAngle,
    targetWheelAngle(speed, input, params),
    params.steerRate * dt,
  );

  // 3. Rolling along on turned wheels changes heading.
  const heading =
    state.heading + rollingYawRate(speed, wheelAngle, params) * dt;

  // 4. Speed changes position, in the direction the car now faces.
  const distance = speed * dt;
  return {
    x: state.x + Math.sin(heading) * distance,
    z: state.z + Math.cos(heading) * distance,
    heading,
    speed,
    wheelAngle,
  };
}
