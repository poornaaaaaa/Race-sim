import type { CarParams, CarState } from "../car";
import { applyImpulse, massAt, speedAlong } from "../impulse";
import type { Point } from "../track/spline";

const BOUNCE = 0.2; // 0 to 1, the share of the speed that comes back

/** Three circles in a row cover the car. Circles are easy to compare. */
function circles({ x, z, heading }: CarState, { length, width }: CarParams) {
  const reach = (length - width) / 2;
  return [reach, 0, -reach].map((ahead) => ({
    x: x + Math.sin(heading) * ahead,
    z: z + Math.cos(heading) * ahead,
  }));
}

/** The two circles that overlap the most. */
function deepest(a: Point[], b: Point[], width: number) {
  let found: { depth: number; point: Point; away: Point } | undefined;
  for (const from of b) {
    for (const to of a) {
      const [x, z] = [to.x - from.x, to.z - from.z];
      const distance = Math.hypot(x, z);
      const depth = width - distance;
      if (depth <= (found?.depth ?? 0) || distance === 0) continue;
      found = {
        depth,
        point: { x: (to.x + from.x) / 2, z: (to.z + from.z) / 2 },
        away: { x: x / distance, z: z / distance }, // from b to a, 1 long
      };
    }
  }
  return found;
}

/**
 * Pushes two cars apart if they touch. What one car gains in momentum, the other
 * one loses: that is Newton's third law.
 */
export function hitEachOther(
  a: CarState,
  b: CarState,
  params: CarParams, // the size of both
): [CarState, CarState] {
  if (Math.hypot(a.x - b.x, a.z - b.z) > params.length) return [a, b];
  const contact = deepest(circles(a, params), circles(b, params), params.width);
  if (!contact) return [a, b];

  const { depth, point, away } = contact;
  const armA = { x: point.x - a.x, z: point.z - a.z };
  const armB = { x: point.x - b.x, z: point.z - b.z };
  const moved = (car: CarState, by: number): CarState => ({
    ...car,
    x: car.x + away.x * by,
    z: car.z + away.z * by,
  });
  const movedA = moved(a, depth / 2);
  const movedB = moved(b, -depth / 2);

  const apart = speedAlong(a, armA, away) - speedAlong(b, armB, away);
  if (apart >= 0) return [movedA, movedB]; // already leaving each other
  const mass =
    1 / (1 / massAt(params, armA, away) + 1 / massAt(params, armB, away));
  const push = -(1 + BOUNCE) * apart * mass;
  return [
    applyImpulse(movedA, params, armA, away, push),
    applyImpulse(movedB, params, armB, away, -push),
  ];
}
