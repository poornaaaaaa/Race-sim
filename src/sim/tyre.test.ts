import { describe, expect, it } from "vitest";
import { sidewaysForce, slipAngle, type TyreParams } from "./tyre";

const tyre: TyreParams = { tyreB: 12, tyreC: 1.5, minSlipSpeed: 3 };
const GRIP = 1.6;
const LOAD = 3205; // N

const radians = (degrees: number) => (degrees * Math.PI) / 180;
const forceAt = (degrees: number) =>
  sidewaysForce(radians(degrees), GRIP, LOAD, tyre);

describe("sideways force", () => {
  it.each([
    [0, 0],
    [2, 2874],
    [4, 4437],
    [8.3, 5127],
    [20, 4652],
  ])("at %d degrees of slip is about %d N", (degrees, newtons) => {
    expect(Math.abs(forceAt(degrees) - newtons)).toBeLessThan(2);
  });

  it("peaks near 8 degrees at grip times load, then falls", () => {
    let peak = 0;
    for (let degrees = 0; degrees <= 25; degrees += 0.1) {
      if (forceAt(degrees) > forceAt(peak)) peak = degrees;
    }
    expect(peak).toBeCloseTo(8.3, 1);
    expect(forceAt(peak)).toBeCloseTo(GRIP * LOAD, 0);
    expect(forceAt(25)).toBeLessThan(forceAt(15));
  });

  it("is exactly opposite for the opposite slip angle", () => {
    for (const degrees of [1, 5, 8.3, 20]) {
      expect(forceAt(-degrees)).toBe(-forceAt(degrees));
    }
  });

  it("grows with grip and with load", () => {
    const slip = radians(4);
    const force = sidewaysForce(slip, GRIP, LOAD, tyre);
    expect(sidewaysForce(slip, GRIP * 2, LOAD, tyre)).toBeCloseTo(force * 2);
    expect(sidewaysForce(slip, GRIP, LOAD * 2, tyre)).toBeCloseTo(force * 2);
  });
});

describe("slip angle", () => {
  it("is zero when the tyre goes where it points", () => {
    expect(slipAngle(20, 0, tyre)).toBeCloseTo(0);
  });

  it("leads to a force that pushes against the slide", () => {
    const slip = slipAngle(20, 2, tyre); // sliding left
    expect(slip).toBeCloseTo(-0.0997, 4); // -atan(2 / 20)
    expect(sidewaysForce(slip, GRIP, LOAD, tyre)).toBeLessThan(0); // pushed right
  });

  it("stays small when almost standing still", () => {
    // Without the minimum speed, this would be a 45 degree angle.
    expect(slipAngle(0.01, 0.01, tyre)).toBeCloseTo(-0.0033, 4);
  });

  it("treats rolling backwards like rolling forwards", () => {
    expect(slipAngle(-20, 2, tyre)).toBe(slipAngle(20, 2, tyre));
  });
});
