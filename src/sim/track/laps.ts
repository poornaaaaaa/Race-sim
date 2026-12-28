/** What the clock remembers from one step to the next. Times are in seconds. */
export interface Laps {
  distance: number; // metres round the lap, at the last step
  progress: number; // metres driven of this lap, negative behind the start line
  time: number; // of this lap so far
  done: number; // how many laps are finished
  last?: number; // the time of the last finished lap
  best?: number;
  isRunUp?: boolean; // the clock waits for the start line
}

/** For a car that waits on the start line. */
export const NO_LAPS: Laps = { distance: 0, progress: 0, time: 0, done: 0 };

/**
 * Back to the start line. The finished laps still count. With a run-up, the car
 * starts further back and the clock starts when it reaches the line.
 */
export function restartLap(laps: Laps, isRunUp = false): Laps {
  return { ...laps, distance: 0, progress: 0, time: 0, isRunUp };
}

/**
 * Moves the clock on by one physics step. It counts steps instead of looking at a
 * real clock, so the same drive always gives the same time.
 *
 * It does not ask "did the car cross the line?", because driving back and forth
 * over the line would then count as a lap. It adds up the metres driven forwards
 * and takes away the metres driven backwards. A full track length is a lap.
 */
export function stepLaps(
  laps: Laps,
  distance: number, // metres round the lap, where the car is now
  speed: number, // m/s
  trackLength: number,
  dt: number,
): Laps {
  // The clock of the first lap waits until the car moves off.
  if (laps.time === 0 && laps.progress === 0 && speed < 0.1) return laps;

  // From 3360 m to 2 m is a small step over the line, not a huge step back.
  const change = distance - laps.distance;
  const moved = change - trackLength * Math.round(change / trackLength);
  const progress = laps.progress + moved;
  if (laps.isRunUp) {
    if (progress < 0) return { ...laps, distance, progress };
    // Only the part of this step after the line counts.
    const time = (progress / moved) * dt;
    return { ...laps, distance, progress, time, isRunUp: false };
  }
  const time = laps.time + dt;
  if (progress < trackLength) return { ...laps, distance, progress, time };

  // The car crossed the line somewhere inside this step. At 80 m/s a step is
  // 0.7 m long, so work out how much of its time was already the next lap.
  const past = progress - trackLength;
  const timePast = (past / moved) * dt;
  const last = time - timePast;
  return {
    distance,
    progress: past,
    time: timePast,
    done: laps.done + 1,
    last,
    best: Math.min(last, laps.best ?? Infinity),
  };
}
