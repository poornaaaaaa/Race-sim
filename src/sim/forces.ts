import type { CarParams, CarState } from "./car";
import type { DriverInput } from "./driverInput";
import { clamp } from "./math";
import { sidewaysForce, slipAngle } from "./tyre";

export const GRAVITY = 9.81; // m/s²

/** What the tyres of one axle are doing. */
export interface AxleState {
  slip: number; // radians
  sideways: number; // N, across the wheel, positive to its left
}

/**
 * Every force on the car, in car directions: forward and left are positive. The
 * debug panel and the arrows show these, so they match what the physics uses.
 */
export interface CarForces {
  forwardSpeed: number; // m/s
  leftSpeed: number; // m/s, anything but 0 means the car is sliding a little
  front: AxleState;
  rear: AxleState;
  engine: number; // N
  drag: number; // N, how hard the air resists
  forward: number; // N, everything along the car added up
  left: number; // N, everything across the car added up
  torque: number; // N·m, positive turns the car left
}

/** Works out all the forces on the car for its current state. */
export function carForces(
  state: CarState,
  input: DriverInput,
  params: CarParams,
  dt: number,
): CarForces {
  const { heading, vx, vz, yawRate, wheelAngle } = state;
  const { frontAxleDistance, rearAxleDistance } = params;

  // 1. Split the velocity into speeds along and across the car. Multiplying
  // like this (a dot product) gives how much of it points in each direction.
  const forwardSpeed = vx * Math.sin(heading) + vz * Math.cos(heading);
  const leftSpeed = vx * Math.cos(heading) - vz * Math.sin(heading);

  // 2. When the car turns, its nose and tail also swing in opposite directions.
  const frontLeftSpeed = leftSpeed + frontAxleDistance * yawRate;
  const rearLeftSpeed = leftSpeed - rearAxleDistance * yawRate;

  // 3. The front wheels point somewhere else than the car, so measure their
  // speeds along and across the wheel.
  const cos = Math.cos(wheelAngle);
  const sin = Math.sin(wheelAngle);
  const alongWheel = forwardSpeed * cos + frontLeftSpeed * sin;
  const acrossWheel = frontLeftSpeed * cos - forwardSpeed * sin;

  // 4. The tyre model turns those speeds into sideways forces.
  const loads = restingLoads(params);
  const frontSlip = slipAngle(alongWheel, acrossWheel, params);
  const rearSlip = slipAngle(forwardSpeed, rearLeftSpeed, params);
  const front: AxleState = {
    slip: frontSlip,
    sideways: sidewaysForce(frontSlip, params.frontGrip, loads.front, params),
  };
  const rear: AxleState = {
    slip: rearSlip,
    sideways: sidewaysForce(rearSlip, params.rearGrip, loads.rear, params),
  };

  // 5. Turn the front force back into car directions. With the wheels turned,
  // part of it points backwards, which is why cornering costs speed.
  const frontForwardForce = -front.sideways * sin;
  const frontLeftForce = front.sideways * cos;

  // Power = force * speed, so the same power gives less force the faster we go.
  // Speed counts as at least 1 m/s, so we never divide by zero.
  const powerLimit = params.maxEnginePower / Math.max(forwardSpeed, 1);
  const engine = input.throttle * Math.min(params.maxEngineForce, powerLimit);
  const push = engine + frontForwardForce;

  const drag = 0.5 * params.airDensity * params.dragArea * forwardSpeed ** 2;
  const rolling = params.rollingResistance * params.mass * GRAVITY;
  const brakes = input.brake * params.maxBrakeForce;

  // These three only resist motion, forwards or backwards. Together they can
  // stop the car within this step, but never push it the other way.
  const resistance = drag + rolling + brakes;
  const forceToStop = push + (params.mass * forwardSpeed) / dt;
  const forward = push - clamp(forceToStop, -resistance, resistance);

  // 6. The front force turns the nose left, the rear force turns it right.
  const torque =
    frontAxleDistance * frontLeftForce - rearAxleDistance * rear.sideways;

  return {
    forwardSpeed,
    leftSpeed,
    front,
    rear,
    engine,
    drag,
    forward,
    left: frontLeftForce + rear.sideways,
    torque,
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
