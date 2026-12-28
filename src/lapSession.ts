import type { BestLap } from "./bestLap";
import type { CarState } from "./sim/car";
import { NO_LAPS, restartLap, stepLaps, type Laps } from "./sim/track/laps";
import {
  createLapRecorder,
  gapTo,
  poseAt,
  type LapTrace,
} from "./sim/track/lapTrace";
import { locate } from "./sim/track/locate";
import type { Track } from "./sim/track/track";

export interface LapSession {
  /** Call after every physics step. */
  step: (car: CarState, dt: number) => void;
  /** The car is back at the start line, or before it with a run-up. */
  restart: (isRunUp?: boolean) => void;
  laps: () => Laps;
  /** Seconds behind the ghost, negative when ahead. */
  gap: () => number | undefined;
  /** Where the ghost is. secondsAgo looks back from the last physics step. */
  ghost: (secondsAgo: number) => ReturnType<typeof poseAt>;
}

/**
 * Everything about the laps of one visit: the clock, the best lap and the ghost.
 * The ghost drives the fastest lap that was recorded.
 */
export function createLapSession(
  track: Track,
  bestLap: BestLap,
  mayBeSaved: () => boolean, // whether laps with this car are fair
): LapSession {
  const saved = bestLap.load();
  const recorder = createLapRecorder();
  let laps: Laps = { ...NO_LAPS, best: saved?.seconds };
  // A best lap from before there was a ghost has no recording. Then the first
  // lap of this visit becomes the ghost, although it may be slower.
  let ghost: { seconds: number; trace: LapTrace } | undefined = saved?.trace && {
    seconds: saved.seconds,
    trace: saved.trace,
  };

  function step(car: CarState, dt: number): void {
    const before = laps;
    const { distance } = locate(track, car);
    const speed = Math.hypot(car.vx, car.vz);
    laps = stepLaps(laps, distance, speed, track.length, dt);

    const trace = recorder.step(before, laps, car, track.length);
    const { last } = laps;
    if (laps.done === before.done || last === undefined) return;

    if (trace && last < (ghost?.seconds ?? Infinity)) {
      ghost = { seconds: last, trace };
    }
    const isBest = last < (before.best ?? Infinity);
    if (isBest && mayBeSaved()) bestLap.save({ seconds: last, trace });
  }

  // Before the car moves off there is nothing to compare.
  const isDriving = () => laps.time > 0;

  return {
    step,
    restart: (isRunUp) => (laps = restartLap(laps, isRunUp)),
    laps: () => laps,
    gap: () => (ghost && isDriving() ? gapTo(ghost.trace, laps) : undefined),
    ghost: (secondsAgo) =>
      ghost && isDriving()
        ? poseAt(ghost.trace, laps.time - secondsAgo)
        : undefined,
  };
}
