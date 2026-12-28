import { describe, expect, it } from "vitest";
import { fitView, pointAt, toScreen, toWorld, zoomAt } from "./view";

const size = { width: 800, height: 600 };
const view = { x: 120, z: -40, scale: 1.7 };

describe("world and screen", () => {
  it.each([0.05, 1, 3.3, 20])("there and back is the same at zoom %d", (scale) => {
    const point = { x: 31.5, z: -87.25 };
    const zoomed = { ...view, scale };
    const back = toWorld(toScreen(point, zoomed, size), zoomed, size);
    expect(back.x).toBeCloseTo(point.x, 9);
    expect(back.z).toBeCloseTo(point.z, 9);
  });

  it("draws +X to the right and +Z down, so nothing is mirrored", () => {
    const middle = toScreen({ x: 120, z: -40 }, view, size);
    expect(middle).toEqual({ x: 400, y: 300 });
    expect(toScreen({ x: 130, z: -40 }, view, size).x).toBeGreaterThan(400);
    expect(toScreen({ x: 120, z: -30 }, view, size).y).toBeGreaterThan(300);
  });
});

describe("zoomAt", () => {
  it("keeps the place under the mouse where it is", () => {
    const mouse = { x: 650, y: 110 };
    const before = toWorld(mouse, view, size);
    const after = toWorld(mouse, zoomAt(mouse, 1.5, view, size), size);
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.z).toBeCloseTo(before.z, 9);
  });
});

describe("fitView", () => {
  it("puts every point on the screen", () => {
    const points = [{ x: -500, z: 0 }, { x: 900, z: 700 }, { x: 10, z: -30 }];
    const fitted = fitView(points, size, 50);
    for (const point of points) {
      const { x, y } = toScreen(point, fitted, size);
      expect(x).toBeGreaterThanOrEqual(49.9);
      expect(x).toBeLessThanOrEqual(750.1);
      expect(y).toBeGreaterThanOrEqual(49.9);
      expect(y).toBeLessThanOrEqual(550.1);
    }
  });
});

describe("pointAt", () => {
  const points = [{ x: 120, z: -40 }, { x: 125, z: -40 }]; // 8.5 pixels apart

  it("picks the nearest point within reach", () => {
    expect(pointAt({ x: 401, y: 300 }, points, view, size, 10)).toBe(0);
    expect(pointAt({ x: 407, y: 300 }, points, view, size, 10)).toBe(1);
    expect(pointAt({ x: 440, y: 300 }, points, view, size, 10)).toBe(-1);
  });
});
