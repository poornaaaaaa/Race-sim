import type { Point } from "./spline";
import type { Track } from "./track";

/** Where something is, seen from the track. */
export interface TrackPlace {
  distance: number; // metres round the lap from the start line
  offset: number; // metres from the centre line, left is positive
  sample: number; // the number of the sample just before it
  nearest: Point; // the nearest place on the centre line
}

export type Surface = "road" | "kerb" | "grass";

/**
 * How far along the line from a to b the nearest place to a point is: 0 at a, 1
 * at b. This is called projection.
 */
export function projectOnSegment(point: Point, a: Point, b: Point): number {
  const alongX = b.x - a.x;
  const alongZ = b.z - a.z;
  const lengthSquared = alongX ** 2 + alongZ ** 2;
  if (lengthSquared === 0) return 0; // both ends are the same place

  // The dot product says how much of the way to the point lies along the line.
  const along = (point.x - a.x) * alongX + (point.z - a.z) * alongZ;
  return Math.min(Math.max(along / lengthSquared, 0), 1);
}

// How many pieces of the centre line are checked or skipped together.
const GROUP = 8;

/**
 * Finds the nearest place on the centre line. Six cars ask for this thousands of
 * times a second, so most of the lap is skipped: a group of pieces that is
 * certainly too far away cannot hold the nearest place.
 */
export function locate(track: Track, point: Point): TrackPlace {
  const { samples, spacing } = track;
  const count = samples.length;
  const distanceTo = (i: number) => {
    const { x, z } = samples[i % count];
    return Math.hypot(point.x - x, point.z - z);
  };

  // The nearest place is at least as near as the nearest start of a group.
  let near = Infinity;
  for (let i = 0; i < count; i += GROUP) near = Math.min(near, distanceTo(i));

  let smallest = Infinity;
  let place: TrackPlace = {
    distance: 0,
    offset: 0,
    sample: 0,
    nearest: samples[0],
  };

  for (let first = 0; first < count; first += GROUP) {
    const end = Math.min(first + GROUP, count);
    // Going from the point to one end of the group and back from the other end
    // cannot be shorter than twice the way to any place between them, less the
    // length of the group itself.
    const length = (end - first) * spacing;
    const atLeast = (distanceTo(first) + distanceTo(end) - length) / 2;
    if (atLeast > near) continue;

    for (let i = first; i < end; i++) {
      const a = samples[i];
      const b = samples[(i + 1) % count];
      const t = projectOnSegment(point, a, b);
      const nearestX = a.x + (b.x - a.x) * t;
      const nearestZ = a.z + (b.z - a.z) * t;
      const awayX = point.x - nearestX;
      const awayZ = point.z - nearestZ;
      const gap = Math.hypot(awayX, awayZ);
      if (gap >= smallest) continue;

      smallest = gap;
      // Left of the direction (dx, dz) is (dz, -dx).
      const isLeft = awayX * (b.z - a.z) - awayZ * (b.x - a.x) >= 0;
      place = {
        distance: ((i + t) * spacing) % track.length,
        offset: isLeft ? gap : -gap,
        sample: i,
        nearest: { x: nearestX, z: nearestZ },
      };
    }
  }
  return place;
}

/** What the ground is made of at a place. */
export function surfaceAt(
  track: Track,
  place: Omit<TrackPlace, "nearest">,
): Surface {
  const { roadWidth, kerbWidth } = track.data;
  const pastEdge = Math.abs(place.offset) - roadWidth / 2;
  if (pastEdge <= 0) return "road";
  if (pastEdge <= kerbWidth && track.samples[place.sample].hasKerb) return "kerb";
  return "grass";
}
