import { expect, it } from "vitest";
import { toDegrees, toKmh } from "./units";

it("converts m/s to km/h", () => {
  expect(toKmh(10)).toBeCloseTo(36);
  expect(toKmh(80)).toBeCloseTo(288); // the box's top speed
});

it("converts radians to degrees", () => {
  expect(toDegrees(Math.PI)).toBeCloseTo(180);
  expect(toDegrees(-Math.PI / 2)).toBeCloseTo(-90);
});
