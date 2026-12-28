import { lerp } from "../math";
import type { Laps } from "./laps";

/** One moment of a recorded lap. */
export interface TracePoint {
  time: number; // seconds since the start of the lap
  progress: number; // metres driven of the lap
  x: number;
  z: number;
  heading: number; // radians
}

/** A whole lap, from the first moment to just after the finish line. */
export type LapTrace = TracePoint[];

type Pose = Pick<TracePoint, "x" | "z" | "heading">;

// Often enough for a smooth ghost, because everything between is interpolated.
const INTERVAL = 0.05; // seconds
const MAX_POINTS = 12_000; // 10 minutes. Slower laps are not worth keeping

export interface LapRecorder {
  /** Call after every physics step. Gives the lap back when it is finished. */
  step: (
    before: Laps,
    after: Laps,
    car: Pose,
    trackLength: number,
  ) => LapTrace | undefined;
}

export function createLapRecorder(): LapRecorder {
  let points: LapTrace = [];

  return {
    step(before, after, { x, z, heading }, trackLength) {
      const pose = { x, z, heading };

      if (after.done > before.done && after.last !== undefined) {
        // This moment belongs to both laps. For the old one it is a little past
        // the finish line, so that the lap can be looked up right to its end.
        const end = {
          time: after.last + after.time,
          progress: trackLength + after.progress,
          ...pose,
        };
        const isComplete = points.length > 0 && points.length < MAX_POINTS;
        const lap = isComplete ? [...points, end] : undefined;
        points = [{ time: after.time, progress: after.progress, ...pose }];
        return lap;
      }

      // The clock went back, so the driver started the lap again.
      const latest = points.at(-1);
      if (latest && after.time < latest.time) points = [];
      if (after.time === 0 || points.length >= MAX_POINTS) return undefined;

      const { time, progress } = after;
      const waited = time - (points.at(-1)?.time ?? -Infinity);
      // The tiny number makes up for rounding, or it would often wait a step more.
      if (waited >= INTERVAL - 1e-9) points.push({ time, progress, ...pose });
      return undefined;
    },
  };
}

/** Where the car of a recorded lap was at a time. Nowhere after its finish. */
export function poseAt(trace: LapTrace, time: number): Pose | undefined {
  const place = between(trace, "time", time);
  if (!place) return undefined;
  const { from, to, share } = place;
  return {
    x: lerp(from.x, to.x, share),
    z: lerp(from.z, to.z, share),
    heading: lerp(from.heading, to.heading, share),
  };
}

/**
 * How far this lap is behind a recorded one, in seconds. Negative is ahead. It
 * compares the times at the same place on the track, not the places at the same
 * time.
 */
export function gapTo(
  trace: LapTrace,
  { time, progress }: Pick<Laps, "time" | "progress">,
): number | undefined {
  const place = between(trace, "progress", progress);
  if (!place) return undefined;
  return time - lerp(place.from.time, place.to.time, place.share);
}

/**
 * The two points around a value, and how far it is from the first to the second.
 * It takes the first time that the value was reached. So a car that rolled back
 * and passed a place twice counts from its first visit.
 */
function between(
  trace: LapTrace,
  key: "time" | "progress",
  value: number,
): { from: TracePoint; to: TracePoint; share: number } | undefined {
  const next = trace.findIndex((point) => point[key] >= value);
  if (next === -1) return undefined;
  const to = trace[next];
  if (next === 0) return { from: to, to, share: 0 };
  const from = trace[next - 1];
  return { from, to, share: (value - from[key]) / (to[key] - from[key]) };
}
