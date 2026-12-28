import { describe, expect, it } from "vitest";
import track01 from "../../data/tracks/track01.json";
import { angleBetween } from "../math";
import { catmullRom } from "./spline";
import { besideTrack, buildTrack, type TrackData } from "./track";

const track = buildTrack(track01);

const withPoints = (points: number[][]): TrackData => ({ ...track01, points });

/** Points on a circle that turns left: the heading there equals the angle. */
const circle = (count: number, radius: number) =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI;
    return [-radius * Math.cos(angle), radius * Math.sin(angle)];
  });

const totalTurn = ({ samples, spacing }: typeof track) =>
  samples.reduce((sum, { curvature }) => sum + curvature * spacing, 0);

describe("catmullRom", () => {
  it("starts exactly at p1 and ends exactly at p2", () => {
    expect(catmullRom(3, 7, -2, 11, 0)).toBe(7);
    expect(catmullRom(3, 7, -2, 11, 1)).toBe(-2);
  });

  it("is halfway in the middle when the neighbours are symmetric", () => {
    expect(catmullRom(0, 0, 10, 10, 0.5)).toBe(5);
  });
});

describe("angleBetween", () => {
  it("takes the short way round", () => {
    const degrees = Math.PI / 180;
    const turn = angleBetween(179 * degrees, -179 * degrees);
    expect(turn).toBeCloseTo(2 * degrees, 9);
  });
});

describe("track", () => {
  it("has the right length and curvature on a circle", () => {
    const { length, samples } = buildTrack(withPoints(circle(16, 100)));
    expect(Math.abs(length - 628)).toBeLessThan(2);
    for (const { curvature } of samples) {
      expect(Math.abs(curvature)).toBeGreaterThan(1 / 115);
      expect(Math.abs(curvature)).toBeLessThan(1 / 88);
    }
  });

  it("turns 360 degrees in one lap: positive to the left, negative to the right", () => {
    const left = withPoints(circle(16, 100));
    const right = withPoints([...left.points].reverse());
    expect(totalTurn(buildTrack(left))).toBeCloseTo(2 * Math.PI, 6);
    expect(totalTurn(buildTrack(right))).toBeCloseTo(-2 * Math.PI, 6);
    expect(Math.abs(totalTurn(track))).toBeCloseTo(2 * Math.PI, 6);
  });

  it("makes track01 about 1241 m long", () => {
    expect(Math.abs(track.length - 1241)).toBeLessThan(2);
  });

  it("spaces its samples evenly, also across the start line", () => {
    const { samples, spacing } = track;
    expect(Math.abs(spacing - 2)).toBeLessThan(0.01);
    samples.forEach((sample, i) => {
      const next = samples[(i + 1) % samples.length];
      const gap = Math.hypot(next.x - sample.x, next.z - sample.z);
      expect(Math.abs(gap - spacing)).toBeLessThan(0.02);
    });
  });

  it("passes through every control point", () => {
    for (const [x, z] of track01.points) {
      const gaps = track.samples.map((s) => Math.hypot(s.x - x, s.z - z));
      expect(Math.min(...gaps)).toBeLessThan(track.spacing);
    }
  });

  it("measures offsets to the left of the driving direction", () => {
    const sample = { x: 10, z: 20, distance: 0, heading: 0, curvature: 0, hasKerb: false };
    expect(besideTrack(sample, 5)).toEqual({ x: 15, z: 20 }); // left is +X
  });

  it("explains what is wrong with a broken track", () => {
    expect(() => buildTrack(withPoints([[0, 0], [1, 1]]))).toThrow("at least 3");
    expect(() => buildTrack(withPoints([[0, 0], [9, 9], [5]]))).toThrow("point 2");
    expect(() => buildTrack(withPoints([[0, 0], [0, 0], [9, 5]]))).toThrow("twice");
  });
});
