import { describe, expect, it } from "vitest";
import { createSkidMarks, MAX_PIECES } from "./skidMarks";
import { createSmoke, MAX_PUFFS } from "./smoke";
import { tyreSpots, type TyreSpot } from "./tyreSpots";

const AXLES = { frontAxleDistance: 1.6, rearAxleDistance: 1.4 };
const tyre = (z: number, slide = 1): TyreSpot => ({
  x: 0,
  z,
  width: 0.4,
  slide,
  isOnGrass: false,
});
const clean = { slide: 0, isOnGrass: false };
const sliding = { slide: 0.7, isOnGrass: true };

describe("tyre spots", () => {
  it("puts the front tyres ahead and the left ones on the left", () => {
    const car = { x: 10, z: 20, heading: 0 }; // facing +Z, so left is +X
    const [frontLeft, frontRight, rearLeft] = tyreSpots(car, AXLES, clean, sliding);
    expect(frontLeft.z).toBeCloseTo(21.6, 9);
    expect(frontLeft.x).toBeGreaterThan(10);
    expect(frontRight.x).toBeLessThan(10);
    expect(rearLeft.z).toBeCloseTo(18.6, 9);
    expect([frontLeft.slide, rearLeft.slide]).toEqual([0, 0.7]);
  });

  it("turns with the car", () => {
    const car = { x: 0, z: 0, heading: Math.PI / 2 }; // facing +X
    const [frontLeft] = tyreSpots(car, AXLES, clean, clean);
    expect(frontLeft.x).toBeCloseTo(1.6, 9);
    expect(frontLeft.z).toBeLessThan(0);
  });
});

describe("skid marks", () => {
  /** Looks for pieces that can be seen. */
  function pieces(marks: ReturnType<typeof createSkidMarks>): number[][] {
    const { position, color } = marks.mesh.geometry.attributes;
    const found: number[][] = [];
    for (let piece = 0; piece < MAX_PIECES; piece++) {
      const corners = [0, 1, 2, 3].map((i) => 4 * piece + i);
      if (corners.every((i) => color.getW(i) === 0)) continue;
      found.push(corners.map((i) => position.getZ(i)));
    }
    return found;
  }

  it("leaves nothing behind a tyre that rolls cleanly", () => {
    const marks = createSkidMarks();
    for (let z = 0; z < 20; z++) marks.update([tyre(z, 0)]);
    expect(pieces(marks)).toHaveLength(0);
  });

  it("joins every piece to the one before it", () => {
    const marks = createSkidMarks();
    for (let z = 0; z <= 5; z++) marks.update([tyre(z)]);
    const found = pieces(marks);
    expect(found).toHaveLength(5);
    found.forEach((z, i) => expect(z).toEqual([i, i, i + 1, i + 1]));
  });

  it("draws no line to where the car appears after a reset", () => {
    const marks = createSkidMarks();
    for (const z of [0, 1, 2]) marks.update([tyre(z)]);
    marks.lift();
    for (const z of [500, 501]) marks.update([tyre(z)]);
    const longest = pieces(marks).map((z) => Math.max(...z) - Math.min(...z));
    expect(Math.max(...longest)).toBe(1);
  });

  it("overwrites the oldest piece when it is full", () => {
    const marks = createSkidMarks();
    for (let z = 0; z <= MAX_PIECES + 10; z++) marks.update([tyre(z)]);
    const found = pieces(marks);
    expect(found).toHaveLength(MAX_PIECES);
    expect(Math.min(...found.flat())).toBe(10);
  });
});

describe("smoke", () => {
  const still = { vx: 0, vz: 0 };
  const count = (smoke: ReturnType<typeof createSmoke>) =>
    smoke.points.geometry.drawRange.count;

  it("makes the same amount at 60 and at 120 frames per second", () => {
    const [slow, fast] = [60, 120].map((fps) => {
      const smoke = createSmoke(null);
      for (let i = 0; i < fps; i++) smoke.update([tyre(0)], still, 1 / fps);
      return count(smoke);
    });
    expect(slow).toBeGreaterThan(40);
    expect(Math.abs(slow - fast)).toBeLessThanOrEqual(1);
  });

  it("clears away when the tyres grip again", () => {
    const smoke = createSmoke(null);
    for (let i = 0; i < 60; i++) smoke.update([tyre(0)], still, 1 / 60);
    for (let i = 0; i < 90; i++) smoke.update([tyre(0, 0)], still, 1 / 60);
    expect(count(smoke)).toBe(0);
  });

  it("never needs more room than it has, and there is none on grass", () => {
    const smoke = createSmoke(null);
    const many = Array.from({ length: 20 }, () => tyre(0));
    for (let i = 0; i < 120; i++) smoke.update(many, still, 1 / 60);
    expect(count(smoke)).toBe(MAX_PUFFS);

    const onGrass = createSmoke(null);
    onGrass.update([{ ...tyre(0), isOnGrass: true }], still, 1);
    expect(count(onGrass)).toBe(0);
  });
});
