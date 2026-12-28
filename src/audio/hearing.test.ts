import { describe, expect, it } from "vitest";
import { hear } from "./hearing";

const me = { x: 0, z: 0, vx: 0, vz: 0, heading: 0 }; // facing +Z, left is +X
const at = (x: number, z: number, vx = 0, vz = 0) => ({ x, z, vx, vz });

describe("hear", () => {
  it("is half as loud at about twice the distance, and silent far away", () => {
    const near = hear(me, at(0, 10)).volume;
    const far = hear(me, at(0, 20)).volume;
    expect(far / near).toBeGreaterThan(0.4);
    expect(far / near).toBeLessThan(0.5);
    expect(hear(me, at(0, 500)).volume).toBe(0);
    expect(hear(me, at(0, 1)).volume).toBeLessThanOrEqual(1);
  });

  it("comes from the side where the car is", () => {
    expect(hear(me, at(3, 0)).pan).toBeLessThan(-0.8);
    expect(hear(me, at(-3, 0)).pan).toBeGreaterThan(0.8);
    expect(hear(me, at(0, 10)).pan).toBeCloseTo(0);
    // Turned round, the same car is on the other side.
    const turned = { ...me, heading: Math.PI };
    expect(hear(turned, at(3, 0)).pan).toBeGreaterThan(0.8);
  });

  it("sounds higher coming closer and lower going away", () => {
    expect(hear(me, at(0, 50, 0, -60)).pitch).toBeCloseTo(343 / 283);
    expect(hear(me, at(0, 50, 0, 60)).pitch).toBeCloseTo(343 / 403);
    // Two cars at the same speed: no change at all.
    const moving = { ...me, vz: 60 };
    expect(hear(moving, at(0, 50, 0, 60)).pitch).toBeCloseTo(1);
  });

  it("gives usable numbers when both cars are at the same place", () => {
    const { volume, pan, pitch } = hear(me, at(0, 0, 10, 10));
    for (const value of [volume, pan, pitch]) expect(value).toBeTypeOf("number");
    expect(Number.isFinite(volume + pan + pitch)).toBe(true);
  });
});
