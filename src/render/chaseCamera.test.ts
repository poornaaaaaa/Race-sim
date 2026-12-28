import { describe, expect, it } from "vitest";
import settings from "../data/camera.json";
import {
  createChaseCamera,
  FIELD_OF_VIEW,
  slideAngle,
  type CameraTarget,
} from "./chaseCamera";
import { smooth } from "./smooth";

const parked: CameraTarget = {
  x: 0,
  z: 0,
  heading: 0,
  forwardSpeed: 0,
  leftSpeed: 0,
  acceleration: 0,
  isOnKerb: false,
};

describe("smooth", () => {
  it.each([30, 60, 144])("closes 95%% of the gap in 0.5 s at %d fps", (fps) => {
    let value = 0;
    for (let i = 0; i < fps / 2; i++) value = smooth(value, 1, 6, 1 / fps);
    expect(value).toBeCloseTo(0.95, 2);
  });
});

describe("slideAngle", () => {
  it("is the angle between the nose and the direction of travel", () => {
    expect(slideAngle(20, 0)).toBe(0);
    expect(slideAngle(20, 20)).toBeCloseTo(Math.PI / 4, 9);
    expect(slideAngle(20, -20)).toBeCloseTo(-Math.PI / 4, 9);
  });

  it("stays at zero for a car rolling straight back", () => {
    expect(slideAngle(-10, 0)).toBe(0);
  });

  it("ignores tiny movements of a car that is almost standing still", () => {
    expect(Math.abs(slideAngle(0, 0.05))).toBeLessThan(0.02);
  });
});

describe("chase camera", () => {
  /** Runs the camera for some seconds and returns the last view. */
  function run(car: CameraTarget, seconds = 3, start = parked) {
    const camera = createChaseCamera(settings);
    camera.update(start, 0);
    let view = camera.update(car, 0);
    for (let i = 0; i < seconds * 60; i++) view = camera.update(car, 1 / 60);
    return view;
  }

  it("starts right behind the car, whichever way it faces", () => {
    const camera = createChaseCamera(settings);
    const view = camera.update({ ...parked, heading: Math.PI / 2 }, 1 / 60);
    expect(view.x).toBeCloseTo(-settings.distance, 6);
    expect(view.z).toBeCloseTo(0, 6);
  });

  it("does not fall further behind at speed", () => {
    const camera = createChaseCamera(settings);
    for (let i = 0; i < 120; i++) {
      const car = { ...parked, z: (i * 75) / 60, forwardSpeed: 75 };
      expect(car.z - camera.update(car, 1 / 60).z).toBeCloseTo(
        settings.distance,
        6,
      );
    }
  });

  it("moves behind the direction of travel in a slide", () => {
    // Pointing along +Z but going to the left (+X) just as fast.
    const view = run({ ...parked, forwardSpeed: 20, leftSpeed: 20 });
    expect(view.x).toBeCloseTo(-settings.distance * Math.SQRT1_2, 2);
    expect(view.z).toBeCloseTo(-settings.distance * Math.SQRT1_2, 2);
  });

  it("turns the short way round", () => {
    const degrees = Math.PI / 180;
    const before = { ...parked, heading: 170 * degrees };
    const after = { ...parked, heading: -170 * degrees };
    // Halfway it has to pass 180°, where it is on the +Z side of the car.
    expect(run(after, 0.1, before).z).toBeGreaterThan(settings.distance * 0.98);
  });

  it("moves back when speeding up and closer when braking", () => {
    expect(run({ ...parked, acceleration: 9.81 }).z).toBeCloseTo(
      -settings.distance - settings.pull,
      3,
    );
    expect(run({ ...parked, acceleration: -9.81 }).z).toBeCloseTo(
      -settings.distance + settings.pull,
      3,
    );
  });

  it("widens the view with speed, up to a limit", () => {
    expect(run(parked).fieldOfView).toBe(FIELD_OF_VIEW);
    const widest = FIELD_OF_VIEW + settings.widen;
    expect(run({ ...parked, forwardSpeed: 75 }).fieldOfView).toBe(widest);
    expect(run({ ...parked, forwardSpeed: 200 }).fieldOfView).toBe(widest);
  });

  it("only shakes on a kerb while moving", () => {
    expect(run({ ...parked, forwardSpeed: 40 }).y).toBe(settings.height);
    expect(run({ ...parked, isOnKerb: true }).y).toBe(settings.height);

    const camera = createChaseCamera(settings);
    const car = { ...parked, forwardSpeed: 40, isOnKerb: true };
    const heights = Array.from({ length: 60 }, () => camera.update(car, 1 / 60).y);
    const largest = Math.max(...heights.map((y) => Math.abs(y - settings.height)));
    expect(largest).toBeGreaterThan(settings.kerbShake / 2);
    expect(largest).toBeLessThanOrEqual(settings.kerbShake);
  });
});
