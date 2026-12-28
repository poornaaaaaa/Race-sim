import { describe, expect, it } from "vitest";
import params from "../../data/cars/car01.json";
import { PARKED, type CarState } from "../car";
import { hitEachOther } from "./contact";

const at = (x: number, z: number, change: Partial<CarState> = {}): CarState => ({
  ...PARKED,
  x,
  z,
  ...change,
});

describe("hitEachOther", () => {
  it("leaves cars alone that do not touch", () => {
    const a = at(0, 0);
    const b = at(2.2, 0); // side by side, a hand's width apart
    expect(hitEachOther(a, b, params)).toEqual([a, b]);
  });

  it("hands over speed when one runs into the back of another", () => {
    const [front, back] = hitEachOther(at(0, 4.9), at(0, 0, { vz: 10 }), params);
    expect(front.vz).toBeGreaterThan(5);
    expect(back.vz).toBeLessThan(5);
    expect(front.vz + back.vz).toBeCloseTo(10); // nothing is lost
    expect(front.z - back.z).toBeCloseTo(params.length);
  });

  it("turns a car that is hit at its rear corner", () => {
    const [hit] = hitEachOther(at(0, 0), at(1.5, -4, { vz: 10 }), params);
    expect(Math.abs(hit.yawRate)).toBeGreaterThan(0.1);
  });

  it("does not pull back cars that already leave each other", () => {
    const [a, b] = hitEachOther(at(0, 4.9, { vz: 5 }), at(0, 0), params);
    expect(a.vz).toBe(5);
    expect(b.vz).toBe(0);
  });
});
