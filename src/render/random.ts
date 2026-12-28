/**
 * A tiny random number generator (0 to 1) with a fixed start. The same seed
 * always gives the same numbers, so the scenery never changes between visits.
 */
export function createRandom(seed: number): () => number {
  let state = seed;
  return () => (state = (state * 48271) % 2147483647) / 2147483647;
}
