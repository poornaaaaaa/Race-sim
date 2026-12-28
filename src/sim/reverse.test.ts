import { describe, expect, it } from "vitest";
import carParams from "../data/cars/car01.json";
import { PARKED, stepCar, type CarState } from "./car";
import type { DriverInput } from "./driverInput";
import { chooseDirection, engineRpm, REVERSE } from "./engine";
import { carForces } from "./forces";

const DT = 1 / 120;
const nothing: DriverInput = { throttle: 0, brake: 0, steer: 0 };
const backwards: DriverInput = { ...nothing, throttle: 0.5, reverse: true };

function drive(car: CarState, input: DriverInput, seconds: number): CarState {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    car = stepCar(car, input, carParams, DT);
  }
  return car;
}

describe("reverse gear", () => {
  it("drives a parked car backwards", () => {
    const car = drive(PARKED, backwards, 2);
    expect(car.gear).toBe(REVERSE);
    expect(car.vz).toBeLessThan(-3);
    expect(car.x).toBeCloseTo(0, 9);
    expect(engineRpm(car.vz, car.gear, carParams)).toBeGreaterThan(2000);
    expect(carForces(car, backwards, carParams, DT).engine).toBeLessThan(0);
  });

  it("cannot be chosen at speed, and then the engine does not push", () => {
    const car = { ...PARKED, vz: 30, gear: 3 };
    const after = stepCar(car, backwards, carParams, DT);
    expect(after.gear).not.toBe(REVERSE);
    expect(carForces(car, backwards, carParams, DT).engine).toBe(0);
    // Rolling backwards in reverse, the same goes for driving forwards.
    const rolling = { ...PARKED, vz: -6, gear: REVERSE };
    const forwards = { ...nothing, throttle: 1 };
    expect(stepCar(rolling, forwards, carParams, DT).gear).toBe(REVERSE);
    expect(carForces(rolling, forwards, carParams, DT).engine).toBe(0);
  });

  it("goes back to first gear when it is no longer wanted", () => {
    const parked = { gear: REVERSE, shiftTimer: 0 };
    const after = chooseDirection(parked, false, 0, carParams);
    expect(after).toEqual({ gear: 1, shiftTimer: carParams.shiftTime });
  });

  it("brakes to a stop without being pushed the other way", () => {
    let car = drive(PARKED, backwards, 2);
    const braking = { ...nothing, brake: 1, reverse: true };
    for (let i = 0; i < 2 / DT; i++) {
      car = stepCar(car, braking, carParams, DT);
      expect(car.vz).toBeLessThan(1e-9);
    }
    expect(car.vz).toBeCloseTo(0, 9);
  });

  it("swings the nose the other way when steering", () => {
    // Backing up with the wheels to the right turns the nose to the left.
    const car = drive(PARKED, { ...backwards, steer: 1 }, 2);
    expect(car.heading).toBeGreaterThan(0.1);
    const forwards = { ...nothing, throttle: 0.5, steer: 1 };
    expect(drive(PARKED, forwards, 2).heading).toBeLessThan(-0.1);
  });
});
