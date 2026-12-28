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

/** Finds the nearest place on the centre line by simply trying every piece. */
export function locate(track: Track, point: Point): TrackPlace {
  const { samples, spacing } = track;
  let smallest = Infinity;
  let place: TrackPlace = {
    distance: 0,
    offset: 0,
    sample: 0,
    nearest: samples[0],
  };

  samples.forEach((a, i) => {
    const b = samples[(i + 1) % samples.length];
    const t = projectOnSegment(point, a, b);
    const nearestX = a.x + (b.x - a.x) * t;
    const nearestZ = a.z + (b.z - a.z) * t;
    const awayX = point.x - nearestX;
    const awayZ = point.z - nearestZ;
    const gap = Math.hypot(awayX, awayZ);
    if (gap >= smallest) return;

    smallest = gap;
    // Left of the direction (dx, dz) is (dz, -dx).
    const isLeft = awayX * (b.z - a.z) - awayZ * (b.x - a.x) >= 0;
    place = {
      distance: ((i + t) * spacing) % track.length,
      offset: isLeft ? gap : -gap,
      sample: i,
      nearest: { x: nearestX, z: nearestZ },
    };
  });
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
