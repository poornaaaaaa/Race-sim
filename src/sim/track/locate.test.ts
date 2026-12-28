import { describe, expect, it } from "vitest";
import track01 from "../../data/tracks/track01.json";
import { locate, projectOnSegment, surfaceAt } from "./locate";
import { besideTrack, buildTrack } from "./track";

const track = buildTrack(track01);

describe("projectOnSegment", () => {
  const a = { x: 0, z: 0 };
  const b = { x: 0, z: 10 };

  it("finds how far along the nearest place is", () => {
    expect(projectOnSegment({ x: 7, z: 2.5 }, a, b)).toBe(0.25);
  });

  it("stays between the two ends", () => {
    expect(projectOnSegment({ x: 3, z: -5 }, a, b)).toBe(0);
    expect(projectOnSegment({ x: 3, z: 50 }, a, b)).toBe(1);
    expect(projectOnSegment({ x: 3, z: 5 }, a, a)).toBe(0);
  });
});

describe("locate", () => {
  it.each([5, -5])("finds an offset of %d m beside every sample", (offset) => {
    for (const sample of track.samples) {
      const place = locate(track, besideTrack(sample, offset));
      expect(Math.abs(place.offset - offset)).toBeLessThan(0.01);
    }
  });

  it("gives a distance that rises through the lap and starts again", () => {
    const { samples, length } = track;
    let last = -1;
    samples.forEach((a, i) => {
      const b = samples[(i + 1) % samples.length];
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const { distance } = locate(track, middle);
      expect(distance).toBeGreaterThan(last);
      expect(distance).toBeLessThan(length);
      last = distance;
    });
    expect(locate(track, samples[0]).distance).toBeCloseTo(0, 6);
  });
});

describe("surfaceAt", () => {
  const surface = (sample: number, offset: number) =>
    surfaceAt(track, { distance: 0, offset, sample });
  const corner = track.samples.findIndex(({ hasKerb }) => hasKerb);
  const straight = track.samples.findIndex(({ hasKerb }) => !hasKerb);

  it("knows the road, the kerb and the grass on both sides", () => {
    for (const side of [1, -1]) {
      expect(surface(corner, 5.9 * side)).toBe("road");
      expect(surface(corner, 6.5 * side)).toBe("kerb");
      expect(surface(corner, 7.1 * side)).toBe("grass");
      expect(surface(straight, 6.5 * side)).toBe("grass");
    }
  });

  it("puts kerbs in the corners and not on the long straight", () => {
    const onStraight = track.samples.filter(
      ({ distance }) => distance > 40 && distance < 220,
    );
    expect(onStraight.some(({ hasKerb }) => hasKerb)).toBe(false);
    const share = track.samples.filter(({ hasKerb }) => hasKerb).length;
    expect(share / track.samples.length).toBeGreaterThan(0.1);
    expect(share / track.samples.length).toBeLessThan(0.7);
  });
});
