import { hitBarriers, type BarrierParams } from "./barrier";
import { stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";
import type { Track } from "./track/track";

/** Everything around the car. It stays the same while driving. */
export interface World {
  track: Track;
  barrier: BarrierParams;
}

/** Moves the car by one step, on its track and between the barriers. */
export function stepWorld(
  car: CarState,
  input: DriverInput,
  params: CarParams,
  world: World,
  dt: number,
): CarState {
  const moved = stepCar(car, input, params, dt);
  return hitBarriers(moved, params, world.barrier, world.track);
}
