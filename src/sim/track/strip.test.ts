import { describe, expect, it } from "vitest";
import track01 from "../../data/tracks/track01.json";
import { makeStrip, makeWall } from "./strip";
import { buildTrack } from "./track";

const track = buildTrack(track01);
const road = makeStrip(track, 6, -6, 0.05);

const corner = (i: number) => ({
  x: road.positions[3 * i],
  y: road.positions[3 * i + 1],
  z: road.positions[3 * i + 2],
});

describe("road strip", () => {
  it("has 2 corners and 2 triangles for every sample", () => {
    expect(road.positions).toHaveLength(track.samples.length * 2 * 3);
    expect(road.uvs).toHaveLength(track.samples.length * 2 * 2);
    expect(road.indices).toHaveLength(track.samples.length * 2 * 3);
  });

  it("has every triangle facing up", () => {
    for (let i = 0; i < road.indices.length; i += 3) {
      const [a, b, c] = road.indices.slice(i, i + 3).map(corner);
      // The upward part of the cross product of two sides. This is twice the
      // area of the triangle, and negative if it faces the ground.
      const up = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
      expect(up).toBeGreaterThan(0);
    }
  });

  it("is as wide as the road everywhere", () => {
    for (let i = 0; i < track.samples.length; i++) {
      const left = corner(2 * i);
      const right = corner(2 * i + 1);
      const width = Math.hypot(left.x - right.x, left.z - right.z);
      expect(width).toBeCloseTo(12, 6);
    }
  });

  it("joins the last sample back to the first", () => {
    expect(road.indices.slice(-6)).toContain(0);
    expect(road.indices.slice(-6)).toContain(1);
  });
});

describe("partial strip and wall", () => {
  it("only fills in the pieces that are asked for", () => {
    const kerb = makeStrip(track, 7, 6, 0.06, (i) => i === 3);
    expect(kerb.indices).toEqual([6, 7, 8, 7, 9, 8]);
  });

  it("makes a wall of the right height, 14 m from the centre line", () => {
    const { positions } = makeWall(track, 14, 1);
    track.samples.forEach(({ x, z }, i) => {
      const [bottomX, bottomY, bottomZ, topX, topY, topZ] = positions.slice(6 * i);
      expect(Math.hypot(bottomX - x, bottomZ - z)).toBeCloseTo(14, 6);
      expect([bottomY, topY]).toEqual([0, 1]);
      expect([topX, topZ]).toEqual([bottomX, bottomZ]);
    });
  });
});
