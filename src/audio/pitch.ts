const SQUEAL_START = 8; // degrees of slip, where the tyre curve has its peak
const SQUEAL_FULL = 20; // degrees
const SQUEAL_SPEED = 10; // m/s, below this the squeal fades out

/**
 * How often the engine fires, in times per second (Hz). This is the main note.
 * In a four-stroke engine each cylinder fires once every two turns.
 */
export function firingFrequency(rpm: number, cylinders: number): number {
  return ((rpm / 60) * cylinders) / 2;
}

/** How loud the tyres squeal, 0 to 1. slip is the largest one, in radians. */
export function squealLevel(slip: number, speed: number): number {
  const degrees = (Math.abs(slip) * 180) / Math.PI;
  const past = (degrees - SQUEAL_START) / (SQUEAL_FULL - SQUEAL_START);
  const sliding = Math.min(Math.max(past, 0), 1);
  return sliding * Math.min(speed / SQUEAL_SPEED, 1);
}
