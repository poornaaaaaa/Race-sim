import { lerp, moveTowards } from "./math";

/** One measured point of the engine's torque curve. */
export interface TorquePoint {
  rpm: number;
  torque: number; // N·m
}

export interface EngineParams {
  torqueCurve: TorquePoint[]; // from low to high rpm
  idleRpm: number; // the engine never turns slower than this
  engineBrakingTorque: number; // N·m, slows the car with the throttle released
  gearRatios: number[]; // 1st gear first: engine turns per output shaft turn
  finalDrive: number; // output shaft turns per wheel turn
  wheelRadius: number; // m
  driveEfficiency: number; // 0 to 1, the share of torque that reaches the wheels
  shiftUpRpm: number;
  shiftDownRpm: number;
  shiftTime: number; // seconds without engine force during a shift
}

export interface GearboxState {
  gear: number; // 1 is first gear
  shiftTimer: number; // seconds until the current shift is done, 0 if none
}

/** How many times the engine turns for each turn of the wheels. */
function totalRatio(gear: number, params: EngineParams): number {
  return params.gearRatios[gear - 1] * params.finalDrive;
}

/** How fast the engine turns, which the speed of the wheels decides. */
export function engineRpm(
  forwardSpeed: number,
  gear: number,
  params: EngineParams,
): number {
  const wheelSpeed = forwardSpeed / params.wheelRadius; // radians per second
  const engineSpeed = wheelSpeed * totalRatio(gear, params);
  const rpm = (engineSpeed * 60) / (2 * Math.PI); // turns per minute
  return Math.max(rpm, params.idleRpm);
}

/** The torque at full throttle: straight lines between the measured points. */
export function engineTorque(rpm: number, curve: TorquePoint[]): number {
  if (rpm <= curve[0].rpm) return curve[0].torque;

  for (let i = 1; i < curve.length; i++) {
    const low = curve[i - 1];
    const high = curve[i];
    if (rpm <= high.rpm) {
      const share = (rpm - low.rpm) / (high.rpm - low.rpm);
      return lerp(low.torque, high.torque, share);
    }
  }
  return 0; // too fast for the engine to make any torque
}

/** Turns torque at the engine into force where the tyres meet the road. */
export function forceAtWheels(
  torque: number, // N·m
  gear: number,
  params: EngineParams,
): number {
  const wheelTorque = torque * totalRatio(gear, params) * params.driveEfficiency;
  return wheelTorque / params.wheelRadius;
}

/** The automatic gearbox: shifts one gear at a time when the rpm asks for it. */
export function stepGearbox(
  { gear, shiftTimer }: GearboxState,
  rpm: number,
  params: EngineParams,
  dt: number,
): GearboxState {
  // A new shift cannot start before the last one is done.
  if (shiftTimer > 0) {
    return { gear, shiftTimer: moveTowards(shiftTimer, 0, dt) };
  }
  if (rpm > params.shiftUpRpm && gear < params.gearRatios.length) {
    return { gear: gear + 1, shiftTimer: params.shiftTime };
  }
  if (rpm < params.shiftDownRpm && gear > 1) {
    return { gear: gear - 1, shiftTimer: params.shiftTime };
  }
  return { gear, shiftTimer: 0 };
}
