import { describe, expect, it } from "vitest";
import { buildTrack } from "../sim/track/track";
import { TRACKS } from "../tracks";
import { fitMap } from "./miniMap";

describe.each(Object.entries(TRACKS))("map of %s", (_, data) => {
  const { samples } = buildTrack(data);
  const { size, place } = fitMap(samples);

  it("fits on the map and uses its full size", () => {
    const xs = samples.map((sample) => place(sample).x);
    const ys = samples.map((sample) => place(sample).y);
    expect(Math.min(...xs)).toBeCloseTo(10, 6);
    expect(Math.max(...xs)).toBeCloseTo(size.width - 10, 6);
    expect(Math.min(...ys)).toBeCloseTo(10, 6);
    expect(Math.max(...ys)).toBeCloseTo(size.height - 10, 6);
  });
});

it("is turned like the top-down camera, and not mirrored", () => {
  const { place } = fitMap([{ x: 0, z: 0 }, { x: 100, z: 100 }]);
  const start = place({ x: 0, z: 0 });
  // Driving along +Z goes up the map, and left of that (+X) is on the left.
  expect(place({ x: 0, z: 50 }).y).toBeLessThan(start.y);
  expect(place({ x: 50, z: 0 }).x).toBeLessThan(start.x);
});
