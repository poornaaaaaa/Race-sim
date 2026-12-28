/**
 * Closes part of the gap to a target: exponential smoothing. Slower frames close
 * a larger part, so it looks the same at any frame rate. With a rate of 6, half a
 * second closes 95% of the gap.
 */
export function smooth(
  current: number,
  target: number,
  rate: number, // per second, higher is quicker
  dt: number, // seconds since the last frame
): number {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
