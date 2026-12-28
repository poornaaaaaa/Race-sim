import { expect, it } from "vitest";
import harbour from "../../data/tracks/harbour.json";
import loop from "../../data/tracks/track01.json";
import { locate, projectOnSegment } from "./locate";
import { buildTrack } from "./track";

it.each([harbour, loop])("skips only what cannot be nearest", (data) => {
  const track = buildTrack(data);
  const { samples } = track;
  for (let i = 0; i < 400; i++) {
    // Spread over the whole track, up to 120 m beside it.
    const sample = samples[(i * 37) % samples.length];
    const point = {
      x: sample.x + 120 * Math.sin(i * 1.7),
      z: sample.z + 120 * Math.sin(i * 2.9),
    };
    // The plain way: look at every single piece.
    const all = samples.map((a, k) => {
      const b = samples[(k + 1) % samples.length];
      const t = projectOnSegment(point, a, b);
      return Math.hypot(
        point.x - a.x - (b.x - a.x) * t,
        point.z - a.z - (b.z - a.z) * t,
      );
    });
    const nearest = Math.min(...all);
    const found = locate(track, point);
    expect(Math.abs(found.offset)).toBeCloseTo(nearest, 9);
    expect(all[found.sample]).toBeCloseTo(nearest, 9);
  }
});
