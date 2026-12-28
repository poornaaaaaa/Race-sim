import type { CarParams, CarState } from "../car";
import { clamp } from "../math";

/** Loaded from src/data/race.json. */
export interface SlipstreamParams {
  most: number; // 0 to 1, the share of the drag that is gone right behind a car
  reach: number; // metres behind the car until nothing is left of it
  halfWidth: number; // metres to each side
}

const FULL_SPEED = 30; // m/s. A slower car leaves less moving air behind

/**
 * The share of its air drag that a car saves behind another one. The car ahead
 * drags air along, so the one behind meets less wind. This is called slipstream.
 * It is strongest close behind and in the middle.
 */
export function shelterBehind(
  car: CarState,
  ahead: CarState,
  { length }: CarParams,
  { most, reach, halfWidth }: SlipstreamParams,
): number {
  const speed = Math.hypot(ahead.vx, ahead.vz);
  if (speed < 1) return 0;

  // Seen from the car ahead, along the way it moves and across it.
  const [dirX, dirZ] = [ahead.vx / speed, ahead.vz / speed];
  const awayX = ahead.x - car.x;
  const awayZ = ahead.z - car.z;
  const behind = awayX * dirX + awayZ * dirZ;
  const beside = Math.abs(awayX * dirZ - awayZ * dirX);
  if (behind < length / 2) return 0; // next to it or in front of it

  const along = clamp(1 - (behind - length) / reach, 0, 1);
  const across = clamp(1 - beside / halfWidth, 0, 1);
  return most * along * across * Math.min(speed / FULL_SPEED, 1);
}
