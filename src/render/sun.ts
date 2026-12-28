/**
 * The direction from the ground towards the sun, as a vector of length 1. Both
 * angles are in degrees. Height is 0 at the horizon and 90 straight overhead.
 * Compass is 0 for north (+Z, where the car faces at the start) and goes
 * clockwise, so 90 is east (-X).
 */
export function sunDirection(
  height: number,
  compass: number,
): { x: number; y: number; z: number } {
  const up = (height * Math.PI) / 180;
  const round = (compass * Math.PI) / 180;

  // The higher the sun, the less of the direction is left to go sideways.
  const flat = Math.cos(up);
  return {
    x: -Math.sin(round) * flat,
    y: Math.sin(up),
    z: Math.cos(round) * flat,
  };
}
