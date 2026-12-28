import type { Track } from "../track/track";

/** How much a driver dares to ask from the tyres. */
export interface Limits {
  cornering: number; // m/s², sideways
  braking: number; // m/s²
}

const TOP_SPEED = 90; // m/s, more than the car can reach

/**
 * The highest sensible speed at every sample of the track, in m/s. Corners set a
 * limit first: the sideways acceleration is v² × curvature. Then the lap is
 * walked backwards, because braking has to start before the corner: v² may only
 * be 2 × braking × distance higher one step earlier.
 */
export function planSpeeds(track: Track, limits: Limits): number[] {
  const { samples, spacing } = track;
  const count = samples.length;
  const speeds = samples.map(({ curvature }) =>
    Math.min(Math.sqrt(limits.cornering / Math.abs(curvature)), TOP_SPEED),
  );

  // Twice round, because the corner after the start line also limits the speed
  // at the end of the lap.
  for (let i = 2 * count - 1; i >= 0; i--) {
    const next = speeds[(i + 1) % count];
    const reachable = Math.sqrt(next ** 2 + 2 * limits.braking * spacing);
    speeds[i % count] = Math.min(speeds[i % count], reachable);
  }
  return speeds;
}
