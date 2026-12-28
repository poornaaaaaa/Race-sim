/**
 * Linear interpolation: the value a fraction t of the way from a to b.
 * t = 0 gives a, t = 1 gives b, t = 0.5 gives the midpoint.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Moves current towards target by at most maxChange, without passing it. */
export function moveTowards(
  current: number,
  target: number,
  maxChange: number,
): number {
  const gap = target - current;
  if (Math.abs(gap) <= maxChange) return target;
  return current + Math.sign(gap) * maxChange;
}
