import type { DriverInput } from "./driverInput";
import {
  chooseDirection,
  stepGearbox,
  type EngineParams,
  type GearboxState,
} from "./engine";
import { carForces, type Ground } from "./forces";
import { moveTowards } from "./math";
import type { TyreParams } from "./tyre";

/**
 * Everything the car remembers from one step to the next. Position and velocity
 * use world directions, because a sliding car does not go where it points.
 */
export interface CarState extends GearboxState {
  x: number; // metres
  z: number; // metres
  heading: number; // radians: 0 faces +Z, and turning left increases it
  vx: number; // m/s
  vz: number; // m/s
  yawRate: number; // radians per second, positive turns left
  wheelAngle: number; // radians, front wheels: positive points left
  acceleration: number; // m/s², forwards and smoothed, for weight transfer
}

/** A car standing still at the start, facing +Z. */
export const PARKED: CarState = {
  x: 0,
  z: 0,
  heading: 0,
  vx: 0,
  vz: 0,
  yawRate: 0,
  wheelAngle: 0,
  acceleration: 0,
  gear: 1,
  shiftTimer: 0,
};

/** Settings that stay the same while driving. Loaded from src/data/cars/. */
export interface CarParams extends TyreParams, EngineParams {
  mass: number; // kg
  length: number; // m, from nose to tail
  width: number; // m, over the outside of the wheels
  maxBrakeForce: number; // N, all wheels together
  airDensity: number; // kg/m³
  dragArea: number; // m², drag coefficient times frontal area (CdA)
  rollingResistance: number; // share of the car's weight on dry road, no unit
  frontAxleDistance: number; // m, from the centre of mass to the front axle
  rearAxleDistance: number; // m, from the centre of mass to the rear axle
  maxWheelAngle: number; // radians, the steering limit at a standstill
  steerFadeSpeed: number; // m/s, where the steering limit has halved
  steerRate: number; // radians per second, how fast the wheels can turn
  frontGrip: number; // no unit: sideways force the tyre can give, per N of load
  rearGrip: number;
  yawInertia: number; // kg·m², how hard it is to start or stop a turn
  centreOfMassHeight: number; // m, above the ground
  weightTransferTime: number; // seconds, how long the weight takes to shift
  frontBrakeShare: number; // 0 to 1, the rest of the braking is at the rear
  frontPedalGrip: number; // 0 to 1, the most grip the pedals may use
  rearPedalGrip: number;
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
 * result, which makes tests and replays possible. Without a ground, the car is
 * on dry road.
 */
export function stepCar(
  state: CarState,
  input: DriverInput,
  params: CarParams,
  dt: number,
  ground?: Ground,
): CarState {
  const forces = carForces(state, input, params, dt, ground);

  // Turn the acceleration from car directions into world directions.
  const forward = forces.forward / params.mass;
  const left = forces.left / params.mass;
  const sin = Math.sin(state.heading);
  const cos = Math.cos(state.heading);

  // Force changes velocity, and torque changes yaw rate in the same way: yaw
  // inertia is to turning what mass is to moving.
  const vx = state.vx + (forward * sin + left * cos) * dt;
  const vz = state.vz + (forward * cos - left * sin) * dt;
  const yawRate = state.yawRate + (forces.torque / params.yawInertia) * dt;

  // The weight takes time to shift. Smoothing also breaks a circle: the load
  // depends on the acceleration, which depends on the load.
  const gap = forward - state.acceleration;
  const acceleration =
    state.acceleration + (gap * dt) / params.weightTransferTime;

  // The wheels take time to reach the angle the driver asks for.
  const speed = Math.hypot(state.vx, state.vz);
  const wheelAngle = moveTowards(
    state.wheelAngle,
    targetWheelAngle(speed, input, params),
    params.steerRate * dt,
  );

  const gearbox = chooseDirection(
    stepGearbox(state, forces.rpm, params, dt),
    input.reverse ?? false,
    forces.forwardSpeed,
    params,
  );

  // Position and heading use the new velocity and yaw rate. This order is
  // called semi-implicit Euler, and it is more stable than using the old ones.
  return {
    x: state.x + vx * dt,
    z: state.z + vz * dt,
    heading: state.heading + yawRate * dt,
    vx,
    vz,
    yawRate,
    wheelAngle,
    acceleration,
    ...gearbox,
  };
}
