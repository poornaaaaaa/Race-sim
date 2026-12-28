/**
 * Linear interpolation: the value a fraction t of the way from a to b.
 * t = 0 gives a, t = 1 gives b, t = 0.5 gives the midpoint.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
