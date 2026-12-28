import looksData from "./data/looks.json";

/**
 * How a track looks. It is not in the track file, because that one only holds what
 * changes the driving. A saved best lap stays valid when only the look changes.
 */
export interface TrackLook {
  place: string; // "harbour" or "canyon": what stands around the track
  time?: string; // the time of day, a name from src/data/light.json
  ground: { day: string; night: string };
  road: string;
  verge: string; // the ground between the road and the barrier
  vergeStripe: number; // brightness of every second stripe, 1 is no stripes
  barrier: string;
  dayHaze?: { colour: string; from: number; to: number }; // metres
  gorge?: Stretch; // rock walls on both sides of the road
}

/** A part of the lap, in metres after the start line. */
export interface Stretch {
  from: number;
  to: number;
}

const looks: Record<string, TrackLook> = looksData;

/** A track without its own look, such as a new one, gets the default. */
export function lookOf(trackId: string): TrackLook {
  return looks[trackId] ?? looks.default;
}
