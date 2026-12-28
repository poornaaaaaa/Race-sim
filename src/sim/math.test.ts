import { expect, it } from "vitest";
import { lerp, moveTowards } from "./math";

it("blends between two values", () => {
  expect(lerp(10, 20, 0)).toBe(10);
  expect(lerp(10, 20, 0.25)).toBe(12.5);
  expect(lerp(10, 20, 1)).toBe(20);
});

it("moves towards a target in both directions", () => {
  expect(moveTowards(0, 10, 3)).toBe(3);
  expect(moveTowards(0, -10, 3)).toBe(-3);
});

it("stops exactly at the target instead of passing it", () => {
  expect(moveTowards(9, 10, 3)).toBe(10);
  expect(moveTowards(-9, -10, 3)).toBe(-10);
  expect(moveTowards(5, 5, 3)).toBe(5);
});
