import { describe, expect, it } from "vitest";
import { firingFrequency, squealLevel } from "./pitch";

describe("firingFrequency", () => {
  it("gives 100 Hz at 2000 rpm and 450 Hz at 9000 rpm with 6 cylinders", () => {
    expect(firingFrequency(2000, 6)).toBeCloseTo(100, 9);
    expect(firingFrequency(9000, 6)).toBeCloseTo(450, 9);
  });
});

describe("squealLevel", () => {
  const degrees = Math.PI / 180;

  it("starts at the peak of the tyre and grows from there", () => {
    expect(squealLevel(7 * degrees, 30)).toBe(0);
    expect(squealLevel(14 * degrees, 30)).toBeCloseTo(0.5, 9);
    expect(squealLevel(-14 * degrees, 30)).toBeCloseTo(0.5, 9);
    expect(squealLevel(60 * degrees, 30)).toBe(1);
  });

  it("is silent when the car stands still", () => {
    expect(squealLevel(60 * degrees, 0)).toBe(0);
  });
});
