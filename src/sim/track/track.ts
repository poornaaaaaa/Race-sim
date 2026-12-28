import { angleBetween } from "../math";
import { closedCurve, resample, type Point } from "./spline";

/** What a track file in src/data/tracks/ holds. Lengths are in metres. */
export interface TrackData {
  name: string;
  roadWidth: number;
  kerbWidth: number;
  grassWidth: number; // from the edge of the road to the barrier
  sampleSpacing: number;
  kerbRadius: number; // corners tighter than this get kerbs
  points: number[][]; // [x, z] of each control point, in driving order
}

/** One place on the centre line. */
export interface TrackSample extends Point {
  distance: number; // metres along the centre line from the start line
  heading: number; // radians, the direction of the road
  curvature: number; // 1 / radius, positive for left turns, 0 on a straight
  hasKerb: boolean; // whether there are kerbs beside the road here
}

/** A closed track. Everything in it is calculated from the data. */
export interface Track {
  data: TrackData;
  samples: TrackSample[]; // evenly spaced. The last one leads back to the first
  spacing: number; // metres between samples
  length: number; // metres, one lap
}

// How finely the curve is measured before the samples are placed along it.
const CURVE_STEPS = 100; // between two control points

// The curvature jumps at each control point, so kerbs look at the average of
// this many samples on both sides. Otherwise they would start and stop.
const KERB_REACH = 5;

export function buildTrack(data: TrackData): Track {
  checkTrack(data);

  const controls = data.points.map(([x, z]) => ({ x, z }));
  const curve = closedCurve(controls, CURVE_STEPS);
  const { points, spacing } = resample(curve, data.sampleSpacing);

  const count = points.length;
  const before = (i: number) => (i - 1 + count) % count;
  const after = (i: number) => (i + 1) % count;

  // From the previous sample to the next one, which is the direction in between.
  const headings = points.map((_, i) => {
    const from = points[before(i)];
    const to = points[after(i)];
    return Math.atan2(to.x - from.x, to.z - from.z);
  });

  // From the previous sample to the next one is two spacings.
  const curvatures = headings.map(
    (_, i) =>
      angleBetween(headings[before(i)], headings[after(i)]) / (2 * spacing),
  );

  const samples = points.map(({ x, z }, i) => {
    let sum = 0;
    for (let near = i - KERB_REACH; near <= i + KERB_REACH; near++) {
      sum += curvatures[(near + count) % count];
    }
    const average = sum / (2 * KERB_REACH + 1);
    return {
      x,
      z,
      distance: i * spacing,
      heading: headings[i],
      curvature: curvatures[i],
      hasKerb: Math.abs(average) > 1 / data.kerbRadius,
    };
  });

  return { data, samples, spacing, length: count * spacing };
}

/** The place that is offset metres to the left of a sample. */
export function besideTrack(sample: TrackSample, offset: number): Point {
  return {
    x: sample.x + Math.cos(sample.heading) * offset,
    z: sample.z - Math.sin(sample.heading) * offset,
  };
}

/** How far from the centre line the barriers stand, in metres. */
export function barrierOffset(data: TrackData): number {
  return data.roadWidth / 2 + data.grassWidth;
}

/** A clear error now is better than an invisible or broken track later. */
function checkTrack({ name, points, sampleSpacing }: TrackData): void {
  if (points.length < 3) {
    throw new Error(`Track "${name}" needs at least 3 control points`);
  }
  if (!(sampleSpacing > 0)) {
    throw new Error(`Track "${name}" needs a sampleSpacing above 0`);
  }
  points.forEach((point, i) => {
    if (point.length !== 2 || !point.every(Number.isFinite)) {
      throw new Error(`Track "${name}": control point ${i} is not [x, z]`);
    }
    const [x, z] = points[(i + 1) % points.length];
    if (point[0] === x && point[1] === z) {
      throw new Error(`Track "${name}": control point ${i} is there twice`);
    }
  });
}
