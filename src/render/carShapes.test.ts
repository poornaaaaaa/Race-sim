import * as THREE from "three";
import { describe, expect, it } from "vitest";
import car from "../data/cars/car01.json";
import {
  createBody,
  createWheel,
  createWholeCar,
  mergeColoured,
  FRONT_WHEEL,
  REAR_WHEEL,
  WHEEL_RADIUS,
} from "./carShapes";

const body = createBody(car);
const sizeOf = (shape: THREE.BufferGeometry) =>
  new THREE.Box3().setFromBufferAttribute(
    shape.getAttribute("position") as THREE.BufferAttribute,
  );

describe("the shape of the car", () => {
  it("fits in the car that the physics uses to hit barriers", () => {
    const all = new THREE.Box3();
    for (const shape of Object.values(body)) all.union(sizeOf(shape));
    expect(all.max.z).toBeLessThanOrEqual(car.length / 2);
    expect(all.min.z).toBeGreaterThanOrEqual(-car.length / 2);
    expect(all.max.x).toBeLessThanOrEqual(car.width / 2);
    expect(all.min.x).toBeGreaterThanOrEqual(-car.width / 2);
    expect(all.min.y).toBeGreaterThan(0.02); // it does not scrape on the road
    // And it is not much smaller either, or you would hit a wall too early.
    expect(all.max.z - all.min.z).toBeGreaterThan(car.length - 0.15);
  });

  it("has the wheel size of the physics", () => {
    expect(WHEEL_RADIUS).toBe(car.wheelRadius);
    for (const { width, offset } of [FRONT_WHEEL, REAR_WHEEL]) {
      const { min, max } = sizeOf(createWheel(width).tyre);
      expect(max.y).toBeCloseTo(WHEEL_RADIUS, 3);
      expect(min.y).toBeCloseTo(-WHEEL_RADIUS, 3);
      expect(max.x - min.x).toBeCloseTo(width, 6);
      expect(offset + width / 2).toBeCloseTo(car.width / 2, 6);
    }
  });

  it("is the same on the left and the right", () => {
    for (const shape of Object.values(body)) {
      const { min, max } = sizeOf(shape);
      expect(max.x).toBeCloseTo(-min.x, 5);
    }
  });

  it("puts all wheels on the ground when it is one shape", () => {
    const { min, max } = sizeOf(createWholeCar(car));
    expect(min.y).toBeCloseTo(0, 3);
    expect(max.x - min.x).toBeCloseTo(car.width, 1);
    expect(max.z).toBeCloseTo(sizeOf(body.carbon).max.z, 1);
  });

  it("keeps the colour of every part when they become one shape", () => {
    const { rim, ring } = createWheel(FRONT_WHEEL.width);
    const both = mergeColoured([
      { shape: rim, colour: "#ff0000" },
      { shape: ring, colour: "#0000ff" },
    ]);
    const colours = both.getAttribute("color");
    expect(colours.count).toBe(both.getAttribute("position").count);
    const last = colours.count - 1;
    expect([colours.getX(0), colours.getZ(0)]).toEqual([1, 0]);
    expect([colours.getX(last), colours.getZ(last)]).toEqual([0, 1]);
  });

  it("stays far below 50 000 triangles", () => {
    const wheels = [FRONT_WHEEL, REAR_WHEEL].flatMap(({ width }) => {
      const wheel = Object.values(createWheel(width));
      return [...wheel, ...wheel]; // left and right
    });
    const count = [...Object.values(body), ...wheels].reduce((sum, shape) => {
      const corners = shape.index ?? shape.getAttribute("position");
      return sum + corners.count / 3;
    }, 0);
    expect(count).toBeLessThan(20_000);
  });
});
