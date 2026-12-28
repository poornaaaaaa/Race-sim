export interface Point {
  x: number; // metres
  z: number; // metres
}

/**
 * The Catmull-Rom spline for one number: a smooth curve from p1 (at t = 0) to p2
 * (at t = 1). The neighbours p0 and p3 decide the direction it leaves and
 * arrives in, so the next piece of curve joins on without a corner.
 */
export function catmullRom(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number,
): number {
  return (
    0.5 *
    (2 * p1 +
      (p2 - p0) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 +
      (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
  );
}

/**
 * Points on the closed curve through all the control points. They are close
 * together where the control points are, so they are not evenly spaced.
 */
export function closedCurve(controls: Point[], perSegment: number): Point[] {
  const count = controls.length;
  const curve: Point[] = [];

  for (let i = 0; i < count; i++) {
    // The curve is closed, so the neighbours wrap round the end of the list.
    const p0 = controls[(i - 1 + count) % count];
    const p1 = controls[i];
    const p2 = controls[(i + 1) % count];
    const p3 = controls[(i + 2) % count];

    for (let step = 0; step < perSegment; step++) {
      const t = step / perSegment;
      curve.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
      });
    }
  }
  return curve;
}

/**
 * Walks along a closed curve and places new points at equal distances, as close
 * to the wanted spacing as fits a whole number of times.
 */
export function resample(
  curve: Point[],
  wantedSpacing: number,
): { points: Point[]; spacing: number } {
  // The distance from the start to each point, ending back at the start.
  const distances = [0];
  for (let i = 0; i < curve.length; i++) {
    const next = curve[(i + 1) % curve.length];
    const gap = Math.hypot(next.x - curve[i].x, next.z - curve[i].z);
    distances.push(distances[i] + gap);
  }
  const length = distances[curve.length];

  const count = Math.max(Math.round(length / wantedSpacing), 3);
  const spacing = length / count;

  const points: Point[] = [];
  let i = 0; // the piece of curve that we are walking along
  for (let n = 0; n < count; n++) {
    const target = n * spacing;
    while (distances[i + 1] <= target) i++;

    const from = curve[i];
    const to = curve[(i + 1) % curve.length];
    const t = (target - distances[i]) / (distances[i + 1] - distances[i]);
    points.push({
      x: from.x + (to.x - from.x) * t,
      z: from.z + (to.z - from.z) * t,
    });
  }
  return { points, spacing };
}
