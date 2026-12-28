import { describe, expect, it } from "vitest";
import { lookOf } from "../looks";
import { locate } from "../sim/track/locate";
import { barrierOffset, buildTrack } from "../sim/track/track";
import { TRACKS } from "../tracks";
import { placeScenery, type Scenery, type Spot } from "./placement";

// Half the size of each object towards the track and along it, in metres.
const HALF_SIZES: Record<keyof Scenery, [number, number]> = {
  boards: [0.1, 4],
  tyres: [0.35, 1],
  posts: [0.1, 0.1],
  stands: [5, 4],
  marshals: [1.2, 1.2],
  trees: [0.4, 0.4], // the trunk. Leaves are high above everything
};

function corners({ x, z, heading }: Spot, [across, along]: [number, number]) {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return [1, -1].flatMap((a) =>
    [1, -1].map((b) => ({
      x: x + cos * across * a + sin * along * b,
      z: z - sin * across * a + cos * along * b,
    })),
  );
}

describe.each(Object.entries(TRACKS))("scenery of %s", (id, data) => {
  const track = buildTrack(data);
  const { gorge } = lookOf(id);
  const scenery = placeScenery(track, gorge);
  const kinds = Object.keys(scenery) as (keyof Scenery)[];

  it.each(kinds)("keeps %s off the road and outside the barriers", (kind) => {
    expect(scenery[kind].length).toBeGreaterThan(0);
    for (const spot of scenery[kind]) {
      for (const corner of corners(spot, HALF_SIZES[kind])) {
        const offset = Math.abs(locate(track, corner).offset);
        expect(offset).toBeGreaterThan(barrierOffset(data));
      }
    }
  });

  it("does not put things inside each other", () => {
    const large = [...scenery.stands, ...scenery.marshals, ...scenery.trees];
    large.forEach((a, i) => {
      for (const b of large.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4.9);
      }
    });
  });

  it("is the same every time", () => {
    expect(placeScenery(track, gorge)).toEqual(scenery);
  });
});
