import { barrierOffset, type Track, type TrackSample } from "./track";

/** What the check found out about the shape of a track. Lengths in metres. */
export interface LayoutReport {
  length: number;
  tightestRadius: number;
  tightestAt: number; // distance from the start line
  longestStraight: number;
  problems: string[]; // empty for a good track
}

// A bend this wide feels straight, even at top speed.
const STRAIGHT_RADIUS = 800; // metres

/** Looks for places where the edges fold over or two parts of a lap collide. */
export function checkLayout(track: Track): LayoutReport {
  const { samples, length, data } = track;
  const barrier = barrierOffset(data);
  const problems: string[] = [];

  const tightest = samples.reduce((a, b) =>
    Math.abs(b.curvature) > Math.abs(a.curvature) ? b : a,
  );
  const tightestRadius = 1 / Math.abs(tightest.curvature);
  // Inside a corner tighter than this, the barrier would fold over itself.
  if (tightestRadius <= barrier) {
    problems.push(
      `The corner at ${describe(tightest)} has a radius of ` +
        `${tightestRadius.toFixed(0)} m. It needs more than ${barrier} m.`,
    );
  }

  const closest = closestParts(track);
  if (closest && closest.gap < 2 * barrier) {
    problems.push(
      `The road at ${describe(closest.a)} and at ${describe(closest.b)} is only ` +
        `${closest.gap.toFixed(0)} m apart. The barriers need ${2 * barrier} m.`,
    );
  }

  return {
    length,
    tightestRadius,
    tightestAt: tightest.distance,
    longestStraight: longestStraight(track),
    problems,
  };
}

function describe({ distance, x, z }: TrackSample): string {
  return `${distance.toFixed(0)} m (x ${x.toFixed(0)}, z ${z.toFixed(0)})`;
}

/** The two parts of the lap that come closest without following each other. */
function closestParts({
  samples,
  length,
  data,
}: Track): { a: TrackSample; b: TrackSample; gap: number } | undefined {
  // Places that are near each other along the lap are allowed to be close.
  const ignored = 6 * barrierOffset(data);
  let closest: { a: TrackSample; b: TrackSample; gap: number } | undefined;

  samples.forEach((a, i) => {
    for (const b of samples.slice(i + 1)) {
      const along = b.distance - a.distance;
      if (Math.min(along, length - along) < ignored) continue;
      const gap = Math.hypot(a.x - b.x, a.z - b.z);
      if (!closest || gap < closest.gap) closest = { a, b, gap };
    }
  });
  return closest;
}

function longestStraight({ samples, spacing }: Track): number {
  let longest = 0;
  let current = 0;
  // Twice round, because a straight may run across the start line.
  for (const { curvature } of [...samples, ...samples]) {
    current = Math.abs(curvature) < 1 / STRAIGHT_RADIUS ? current + spacing : 0;
    longest = Math.max(longest, current);
  }
  return Math.min(longest, samples.length * spacing);
}
