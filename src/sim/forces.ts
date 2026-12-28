import type { CarParams, CarState } from "./car";
import type { DriverInput } from "./driverInput";
import {
  driveDirection,
  engineRpm,
  engineTorque,
  forceAtWheels,
} from "./engine";
import { clamp } from "./math";
import { sidewaysForce, slipAngle } from "./tyre";

export const GRAVITY = 9.81; // m/s²

/** What the tyres of one axle are doing. */
export interface AxleState {
  load: number; // N, the weight pressing it onto the ground
  slip: number; // radians
  sideways: number; // N, across the wheel, positive to its left
}

/** How a kind of ground treats the tyres. */
export interface SurfaceParams {
  grip: number; // 1 is dry road, and less is more slippery
  rollingResistance: number; // no unit, share of the weight
}

/** The ground under each axle. */
export interface Ground {
  front: SurfaceParams;
  rear: SurfaceParams;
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
  rpm: number; // engine turns per minute
  engine: number; // N, negative when it pushes backwards or slows the car
  drag: number; // N, how hard the air resists
  forward: number; // N, everything along the car added up
  left: number; // N, everything across the car added up
  torque: number; // N·m, positive turns the car left
}

/** Works out all the forces on the car. Without a ground it is on dry road. */
export function carForces(
  state: CarState,
  input: DriverInput,
  params: CarParams,
  dt: number,
  ground: Ground = dryRoad(params),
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

  // 4. Grip depends on the tyre and on the ground under it. Together with the
  // load on each axle, it sets how much force the tyres can give in total.
  const frontGrip = params.frontGrip * ground.front.grip;
  const rearGrip = params.rearGrip * ground.rear.grip;
  const loads = axleLoads(state.acceleration, params);
  const frontBudget = frontGrip * loads.front;
  const rearBudget = rearGrip * loads.rear;

  // 5. The pedals take their part first, up to a limit. That limit works like
  // simple traction control and ABS, because a key is always fully pressed.
  const frontLimit = params.frontPedalGrip * frontBudget;
  const rearLimit = params.rearPedalGrip * rearBudget;

  // Rear-wheel drive. During a gear shift the engine is disconnected, and also
  // while the car still rolls too fast to change between forwards and reverse.
  const rpm = engineRpm(forwardSpeed, state.gear, params);
  const direction = driveDirection(state.gear);
  const isWantedDirection = (input.reverse ?? false) === (direction === -1);
  const isConnected = state.shiftTimer === 0 && isWantedDirection;
  const torqueFromEngine = isConnected
    ? input.throttle * engineTorque(rpm, params.torqueCurve)
    : 0;
  const engine = Math.min(
    forceAtWheels(torqueFromEngine, state.gear, params),
    rearLimit,
  );

  // With the throttle released the engine resists turning. That works like an
  // extra brake at the rear, so it is added to the rear brakes.
  const engineBraking =
    isConnected && input.throttle === 0
      ? forceAtWheels(params.engineBrakingTorque, state.gear, params)
      : 0;

  const wantedBrakes = input.brake * params.maxBrakeForce;
  const frontBrakes = Math.min(
    wantedBrakes * params.frontBrakeShare,
    frontLimit,
  );
  // Rolling against the engine, such as backwards in first gear, the brakes push
  // the same way as the engine, so there the two have to share the limit.
  const isRollingAgainst = forwardSpeed * direction < 0;
  const rearBrakes = Math.min(
    wantedBrakes * (1 - params.frontBrakeShare) + engineBraking,
    isRollingAgainst ? rearLimit - engine : rearLimit,
  );
  const rearPedals = isRollingAgainst
    ? engine + rearBrakes
    : engine - rearBrakes;

  // 6. Cornering gets the grip that is left (the friction circle).
  const frontSlip = slipAngle(alongWheel, acrossWheel, params);
  const rearSlip = slipAngle(forwardSpeed, rearLeftSpeed, params);
  const front: AxleState = {
    load: loads.front,
    slip: frontSlip,
    sideways:
      sidewaysForce(frontSlip, frontGrip, loads.front, params) *
      corneringShare(frontBrakes, frontBudget),
  };
  const rear: AxleState = {
    load: loads.rear,
    slip: rearSlip,
    sideways:
      sidewaysForce(rearSlip, rearGrip, loads.rear, params) *
      corneringShare(rearPedals, rearBudget),
  };

  // 7. Turn the front force back into car directions. With the wheels turned,
  // part of it points backwards, which is why cornering costs speed.
  const frontForwardForce = -front.sideways * sin;
  const frontLeftForce = front.sideways * cos;
  const push = direction * engine + frontForwardForce;

  // For the panel: engine braking only resists motion, so a parked car has none.
  const usedEngineBraking = clamp(
    (params.mass * forwardSpeed) / dt,
    -engineBraking,
    engineBraking,
  );

  const drag = 0.5 * params.airDensity * params.dragArea * forwardSpeed ** 2;
  // Half of it from each axle, so two wheels on the grass already slow the car.
  const rollingResistance =
    (ground.front.rollingResistance + ground.rear.rollingResistance) / 2;
  const rolling = rollingResistance * params.mass * GRAVITY;

  // These only resist motion, forwards or backwards. Together they can stop the
  // car within this step, but never push it the other way. To keep that simple,
  // the brakes act along the car, even at the turned front wheels.
  const resistance = drag + rolling + frontBrakes + rearBrakes;
  const forceToStop = push + (params.mass * forwardSpeed) / dt;
  const forward = push - clamp(forceToStop, -resistance, resistance);

  // 8. The front force turns the nose left, the rear force turns it right.
  const torque =
    frontAxleDistance * frontLeftForce - rearAxleDistance * rear.sideways;

  return {
    forwardSpeed,
    leftSpeed,
    front,
    rear,
    rpm,
    engine: direction * engine - usedEngineBraking,
    drag,
    forward,
    left: frontLeftForce + rear.sideways,
    torque,
  };
}

function dryRoad({ rollingResistance }: CarParams): Ground {
  const road = { grip: 1, rollingResistance };
  return { front: road, rear: road };
}

/**
 * The weight on each axle in newtons. Standing still, the axle nearer to the
 * centre of mass carries more. Speeding up moves weight to the rear and braking
 * moves it to the front, because the force acts at the ground and the mass sits
 * above it.
 */
export function axleLoads(
  acceleration: number, // m/s², negative when braking
  params: CarParams,
): { front: number; rear: number } {
  const { frontAxleDistance, rearAxleDistance } = params;
  const wheelbase = frontAxleDistance + rearAxleDistance;
  const weight = params.mass * GRAVITY;
  const restingFront = (weight * rearAxleDistance) / wheelbase;
  const restingRear = (weight * frontAxleDistance) / wheelbase;

  const transfer =
    (params.mass * acceleration * params.centreOfMassHeight) / wheelbase;
  // An axle can lose all its weight, but it cannot pull on the ground.
  const moved = clamp(transfer, -restingRear, restingFront);
  return { front: restingFront - moved, rear: restingRear + moved };
}

/**
 * The share of its sideways force a tyre keeps while the pedals use some of its
 * grip. Both forces together must stay inside a circle, so this is Pythagoras.
 */
function corneringShare(pedalForce: number, budget: number): number {
  if (budget === 0) return 0; // no load means no grip to share
  // Never below 0: a tyre whose pedals use all its grip has none left to corner.
  // Without this, rounding could ask for the square root of a negative number.
  return Math.sqrt(Math.max(0, 1 - (pedalForce / budget) ** 2));
}
