import { describe, expect, it } from "vitest";
import carParams from "../data/cars/car01.json";
import harbour from "../data/tracks/harbour.json";
import worldData from "../data/world.json";
import { PARKED, stepCar, type CarState } from "../sim/car";
import { REVERSE } from "../sim/engine";
import { barrierOffset, besideTrack, buildTrack } from "../sim/track/track";
import { stepWorld } from "../sim/world";
import { createReverseAssist } from "./reverse";

const DT = 1 / 120;
const brake = { throttle: 0, brake: 1, steer: 0 };
const throttle = { throttle: 1, brake: 0, steer: 0 };
const nothing = { throttle: 0, brake: 0, steer: 0 };

/** A car with its own assist. drive() holds the pedals for some seconds. */
function createDriver(car: CarState) {
  const assist = createReverseAssist();
  return (pedals: typeof brake, seconds: number): CarState => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      car = stepCar(car, assist(pedals, car, DT), carParams, DT);
    }
    return car;
  };
}

describe("reverse assist", () => {
  it("passes the pedals on unchanged while driving forwards", () => {
    const assist = createReverseAssist();
    const car = { ...PARKED, vz: 20 };
    expect(assist(brake, car, DT)).toBe(brake);
    expect(assist(throttle, car, DT)).toBe(throttle);
  });

  it("brakes to a stop first, and only then backs up", () => {
    const drive = createDriver({ ...PARKED, vz: 20 });
    expect(drive(brake, 1.6).vz).toBeCloseTo(0, 6);
    expect(drive(brake, 2).vz).toBeLessThan(-3);
  });

  it("does not back up after a short press", () => {
    const drive = createDriver(PARKED);
    for (let i = 0; i < 5; i++) {
      drive(brake, 0.3);
      expect(drive(nothing, 0.1).gear).toBe(1);
    }
  });

  it("stays slow", () => {
    const { vz } = createDriver(PARKED)(brake, 15);
    expect(vz).toBeLessThan(-6);
    expect(vz).toBeGreaterThan(-8.1);
  });

  it("brakes with the throttle, and then drives forwards", () => {
    const drive = createDriver(PARKED);
    expect(drive(brake, 3).gear).toBe(REVERSE);
    const after = drive(throttle, 3);
    expect(after.gear).toBeGreaterThanOrEqual(1);
    expect(after.vz).toBeGreaterThan(5);
  });

  it.each([50, 70, 90])("frees a car with its nose %d° into a wall", (degrees) => {
    const track = buildTrack(harbour);
    const world = { ...worldData, track };
    const [line] = track.samples;
    const angle = (degrees * Math.PI) / 180;
    const reach =
      (Math.sin(angle) * carParams.length + Math.cos(angle) * carParams.width) / 2;
    let car: CarState = {
      ...PARKED,
      ...besideTrack(line, barrierOffset(track.data) - reach),
      heading: line.heading + angle,
    };
    const start = car;
    const assist = createReverseAssist();
    for (let i = 0; i < 4 / DT; i++) {
      car = stepWorld(car, assist(brake, car, DT), carParams, world, DT);
    }
    expect(Math.hypot(car.x - start.x, car.z - start.z)).toBeGreaterThan(5);
  });
});
