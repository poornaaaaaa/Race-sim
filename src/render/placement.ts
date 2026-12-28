import { locate } from "../sim/track/locate";
import type { Stretch } from "../looks";
import type { Point } from "../sim/track/spline";
import { barrierOffset, besideTrack, type Track } from "../sim/track/track";
import { createRandom } from "./random";

/** Where one object stands, and which way the track runs there. */
export interface Spot extends Point {
  heading: number; // radians, the direction of the track beside it
  side: 1 | -1; // 1 is left of the track and -1 is right
}

/** What every kind of place has beside the track, outside the barriers. */
export interface Scenery {
  boards: Spot[];
  tyres: Spot[];
  posts: Spot[]; // thin lights on the water side
  stands: Spot[]; // pieces of a grandstand, side by side
  marshals: Spot[];
  trees: (Spot & { size: number })[]; // palms, or cactuses in the desert
}

// Lengths along the track, in metres. An object needs a little more than its own
// length, or two of them would overlap.
export const BOARD_SPACING = 9;
export const STAND_SPACING = 8;
const TYRE_SPACING = 2.2;
const POST_SPACING = 12;
const MARSHAL_SPACING = 260;
const MAX_TREES = 170;

// Metres from the barrier to the middle of each object. Lamps stand at 1.2.
const BOARD_GAP = 0.35;
const TYRE_GAP = 0.55;
const POST_GAP = 0.3;
const MARSHAL_GAP = 3.8;
const STAND_GAP = 8;
const STAND_CLEARANCE = 7; // so that a stand never reaches another part of the lap

const STRAIGHT = 1 / 150; // curvature. Long flat objects only fit where it is less
const TIGHT = 1 / 45; // curvature. Corners tighter than this get tyres

/** The side with the water: inside the loop, so it depends on the direction. */
export function insideOf(track: Track): 1 | -1 {
  const turn = track.samples.reduce((sum, { curvature }) => sum + curvature, 0);
  return turn > 0 ? 1 : -1;
}

/**
 * Decides where all the scenery goes. The same track always gives the same. In a
 * gorge there is rock right behind the barrier, so nothing large fits there.
 */
export function placeScenery(track: Track, gorge?: Stretch): Scenery {
  const { samples, length } = track;
  const barrier = barrierOffset(track.data);
  const water = insideOf(track);
  const city = water === 1 ? -1 : 1;
  const bend = (sample: number) => samples[sample].curvature;
  const isOutsideGorge = (place: Point) =>
    !isWithin(samples[locate(track, place).sample].distance, gorge);

  const boards = spotsAlong(track, city, barrier + BOARD_GAP, BOARD_SPACING, (i) => {
    return Math.abs(bend(i)) < STRAIGHT;
  });

  // Cars leave the road on the outside of a corner, so that is where tyres help.
  const tyres = ([1, -1] as const).flatMap((side) =>
    spotsAlong(track, side, barrier + TYRE_GAP, TYRE_SPACING, (i) => {
      return -side * bend(i) > TIGHT;
    }),
  );

  const posts = spotsAlong(track, water, barrier + POST_GAP, POST_SPACING);

  // People want to see the start, and the braking before the slowest corners.
  const corners = sharpestCorners(track, 3);
  const isGoodView = (distance: number) => {
    const fromStart = Math.min(distance, length - distance);
    const isBraking = corners.some((corner) => {
      const before = (corner - distance + length) % length;
      return before > 40 && before < 130;
    });
    return fromStart < 150 || isBraking;
  };
  const stands = spotsAlong(track, city, barrier + STAND_GAP, STAND_SPACING, (i) => {
    return Math.abs(bend(i)) < STRAIGHT && isGoodView(samples[i].distance);
  }).filter((spot) => isClear(track, spot, STAND_CLEARANCE) && isOutsideGorge(spot));

  const marshals = spotsAlong(
    track,
    city,
    barrier + MARSHAL_GAP,
    MARSHAL_SPACING,
  ).filter(
    (spot) =>
      isClear(track, spot, 2) &&
      isApart(spot, stands, 10) &&
      isOutsideGorge(spot),
  );

  const trees: Scenery["trees"] = [];
  const random = createRandom(23);
  for (let tries = 0; tries < MAX_TREES * 5 && trees.length < MAX_TREES; tries++) {
    const sample = samples[Math.floor(random() * samples.length)];
    const offset = city * (barrier + 5 + 14 * random());
    const place = besideTrack(sample, offset);
    const size = 0.8 + 0.5 * random();
    const isFree =
      isClear(track, place, 4) &&
      isApart(place, stands, 10) &&
      isApart(place, marshals, 5) &&
      isApart(place, trees, 5) &&
      isOutsideGorge(place);
    if (isFree) trees.push({ ...place, heading: 7 * random(), side: city, size });
  }

  return { boards, tyres, posts, stands, marshals, trees };
}

/** Whether a distance after the start line lies in this part of the lap. */
export function isWithin(distance: number, stretch?: Stretch): boolean {
  return !!stretch && distance >= stretch.from && distance <= stretch.to;
}

/** Whether a place is at least margin metres behind the barrier everywhere. */
function isClear(track: Track, place: Point, margin: number): boolean {
  const offset = Math.abs(locate(track, place).offset);
  return offset >= barrierOffset(track.data) + margin;
}

function isApart(place: Point, others: Point[], distance: number): boolean {
  return others.every(({ x, z }) => {
    return Math.hypot(place.x - x, place.z - z) >= distance;
  });
}

/**
 * Evenly spaced places on a line beside the track. It measures along that line
 * and not along the centre: round a corner, the outside is longer.
 */
export function spotsAlong(
  track: Track,
  side: 1 | -1,
  offset: number,
  spacing: number,
  includes: (sample: number) => boolean = () => true,
): Spot[] {
  const { samples } = track;
  const spots: Spot[] = [];
  let untilNext = spacing / 2;

  samples.forEach((sample, i) => {
    const next = samples[(i + 1) % samples.length];
    const from = besideTrack(sample, side * offset);
    const to = besideTrack(next, side * offset);
    const length = Math.hypot(to.x - from.x, to.z - from.z);

    while (untilNext <= length) {
      const t = untilNext / length;
      if (includes(i)) {
        spots.push({
          x: from.x + (to.x - from.x) * t,
          z: from.z + (to.z - from.z) * t,
          heading: Math.atan2(to.x - from.x, to.z - from.z),
          side,
        });
      }
      untilNext += spacing;
    }
    untilNext -= length;
  });

  // The line rarely fits a whole number of times. Without this, the last one
  // could stand inside the first one.
  const [first] = spots;
  const last = spots.at(-1);
  if (first && last && first !== last && !isApart(last, [first], spacing * 0.95)) {
    spots.pop();
  }
  return spots;
}

/** The distances of the tightest corners, each at least 300 m from the others. */
function sharpestCorners({ samples, length }: Track, count: number): number[] {
  const corners: number[] = [];
  const sorted = [...samples].sort((a, b) => {
    return Math.abs(b.curvature) - Math.abs(a.curvature);
  });
  for (const { distance } of sorted) {
    if (corners.length === count) break;
    const isNew = corners.every((corner) => {
      const gap = Math.abs(corner - distance);
      return Math.min(gap, length - gap) > 300;
    });
    if (isNew) corners.push(distance);
  }
  return corners;
}
