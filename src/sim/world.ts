import { hitBarriers, type BarrierParams } from "./barrier";
import { stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";
import type { Ground, SurfaceParams } from "./forces";
import { locate, surfaceAt, type Surface } from "./track/locate";
import type { Track } from "./track/track";

/** Everything around the car. It stays the same while driving. */
export interface World {
  track: Track;
  surfaces: Record<Surface, SurfaceParams>;
  barrier: BarrierParams;
}

/** What each axle stands on. The rear can be on grass with the front on road. */
export function surfacesUnder(
  { x, z, heading }: CarState,
  params: CarParams,
  track: Track,
): { front: Surface; rear: Surface } {
  const surfaceAhead = (distance: number): Surface => {
    const axle = {
      x: x + Math.sin(heading) * distance,
      z: z + Math.cos(heading) * distance,
    };
    return surfaceAt(track, locate(track, axle));
  };
  return {
    front: surfaceAhead(params.frontAxleDistance),
    rear: surfaceAhead(-params.rearAxleDistance),
  };
}

/** The grip and rolling resistance under each axle. */
export function groundUnder(
  car: CarState,
  params: CarParams,
  world: World,
): Ground {
  const { front, rear } = surfacesUnder(car, params, world.track);
  return { front: world.surfaces[front], rear: world.surfaces[rear] };
}

/** Moves the car by one step, on its track and between the barriers. */
export function stepWorld(
  car: CarState,
  input: DriverInput,
  params: CarParams,
  world: World,
  dt: number,
): CarState {
  const moved = stepCar(car, input, params, dt, groundUnder(car, params, world));
  return hitBarriers(moved, params, world.barrier, world.track);
}
