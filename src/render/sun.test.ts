import { describe, expect, it } from "vitest";
import light from "../data/light.json";
import { sunDirection } from "./sun";

describe("sunDirection", () => {
  it.each([
    ["overhead", 90, 0, { x: 0, y: 1, z: 0 }],
    ["on the northern horizon", 0, 0, { x: 0, y: 0, z: 1 }],
    ["on the eastern horizon", 0, 90, { x: -1, y: 0, z: 0 }],
    ["on the southern horizon", 0, 180, { x: 0, y: 0, z: -1 }],
    ["halfway up in the west", 45, 270, { x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0 }],
  ])("points at a sun %s", (_, height, compass, expected) => {
    const { x, y, z } = sunDirection(height, compass);
    expect(x).toBeCloseTo(expected.x, 9);
    expect(y).toBeCloseTo(expected.y, 9);
    expect(z).toBeCloseTo(expected.z, 9);
  });

  it("always has a length of 1", () => {
    for (let angle = 0; angle <= 90; angle += 7) {
      const { x, y, z } = sunDirection(angle, angle * 4);
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 9);
    }
  });
});

describe("light.json", () => {
  it("has the time of day that is chosen", () => {
    expect(Object.keys(light.times)).toContain(light.chosen);
  });
});
