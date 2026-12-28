import { describe, expect, it } from "vitest";
import canyon from "../data/tracks/canyon.json";
import { lookOf } from "../looks";
import { locate } from "../sim/track/locate";
import { barrierOffset, buildTrack } from "../sim/track/track";
import { gorgeWalls, placeRocks } from "./rockPlaces";

const track = buildTrack(canyon);
const { gorge } = lookOf("canyon");
const barrier = barrierOffset(canyon);
const away = (x: number, z: number) => Math.abs(locate(track, { x, z }).offset);

describe("the rocks of the canyon", () => {
  const rocks = placeRocks(track, gorge);

  it("stand behind the barriers with their whole foot", () => {
    for (const { x, z, radius } of rocks.towers) {
      expect(away(x, z) - 1.4 * radius).toBeGreaterThan(barrier);
    }
    for (const { x, z, radius } of [...rocks.boulders, ...rocks.shrubs]) {
      expect(away(x, z) - radius).toBeGreaterThan(barrier);
    }
  });

  it("are the same every time", () => {
    expect(placeRocks(track, gorge)).toEqual(rocks);
  });

  it("include a gorge whose walls never reach the road", () => {
    if (!gorge) throw new Error("The canyon has no gorge");
    const corners = gorgeWalls(track, gorge).flat();
    expect(Math.max(...corners.map(([, y]) => y))).toBeGreaterThan(15);
    for (const [x, , z] of corners) {
      expect(away(x, z)).toBeGreaterThan(barrier + 2.5);
    }
  });
});
