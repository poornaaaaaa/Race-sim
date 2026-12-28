import { describe, expect, it } from "vitest";
import { forwardForces, stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";

const DT = 1 / 120;

// Fixed here instead of read from car01.json, so that tuning the car does not
// break the tests. They check the maths, not the tuning.
const params: CarParams = {
  mass: 700,
  maxEngineForce: 7000,
  maxEnginePower: 300_000,
  maxBrakeForce: 14_000,
  airDensity: 1.2,
  dragArea: 1.1,
  rollingResistance: 0.015,
  turnRate: 1.2,
  fullTurnSpeed: 10,
};

const atRest: CarState = { x: 0, z: 0, heading: 0, speed: 0 };
const nothing: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/** Holds the same input for some seconds and returns every state on the way. */
function drive(start: CarState, input: DriverInput, seconds: number) {
  const states = [start];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    states.push(stepCar(states[states.length - 1], input, params, DT));
  }
  return states;
}

function driveToEnd(start: CarState, input: DriverInput, seconds: number) {
  const states = drive(start, input, seconds);
  return states[states.length - 1];
}

describe("speed", () => {
  const fullThrottle: DriverInput = { ...nothing, throttle: 1 };
  const fullBrake: DriverInput = { ...nothing, brake: 1 };

  it("reaches about 9.8 m/s after 1 s and 19.5 m/s after 2 s", () => {
    expect(driveToEnd(atRest, fullThrottle, 1).speed).toBeCloseTo(9.8, 1);
    expect(driveToEnd(atRest, fullThrottle, 2).speed).toBeCloseTo(19.5, 1);
  });

  it("settles near 76 m/s, where the forces cancel out", () => {
    const end = driveToEnd(atRest, fullThrottle, 120);
    expect(end.speed).toBeGreaterThan(75.5);
    expect(end.speed).toBeLessThan(76.5);
    expect(forwardForces(end.speed, fullThrottle, params, DT).total).toBeCloseTo(0, 3);
  });

  it("stops from 200 km/h in about 71 m", () => {
    const end = driveToEnd({ ...atRest, speed: 200 / 3.6 }, fullBrake, 6);
    expect(end.speed).toBeCloseTo(0, 9);
    expect(end.z).toBeGreaterThan(70);
    expect(end.z).toBeLessThan(72);
  });

  it("brakes to a stop without being pushed backwards", () => {
    const states = drive({ ...atRest, speed: 20 }, fullBrake, 3);
    for (let i = 1; i < states.length; i++) {
      expect(states[i].speed).toBeGreaterThanOrEqual(0);
      expect(states[i].speed).toBeLessThanOrEqual(states[i - 1].speed);
    }
    expect(states[states.length - 1].speed).toBeCloseTo(0, 9);
  });

  it("accelerates less when the car is heavier", () => {
    // From rest: (7000 N - rolling resistance) / 1400 kg = 4.853 m/s².
    const heavy = { ...params, mass: 1400 };
    const next = stepCar(atRest, fullThrottle, heavy, DT);
    expect(next.speed / DT).toBeCloseTo(4.853, 3);
  });

  it("slows through drag and rolling resistance when coasting", () => {
    // At 20 m/s: drag 264 N + rolling 103 N = 367 N, and 367 / 700 = 0.524.
    const next = stepCar({ ...atRest, speed: 20 }, nothing, params, DT);
    expect((next.speed - 20) / DT).toBeCloseTo(-0.524, 3);
  });

  it("stays still when parked, even with both pedals pressed", () => {
    const bothPedals: DriverInput = { throttle: 1, brake: 1, steer: 0 };
    expect(driveToEnd(atRest, nothing, 5)).toEqual(atRest);
    expect(driveToEnd(atRest, bothPedals, 5)).toEqual(atRest);
  });
});

describe("steering", () => {
  it("turns right with positive steer and left with negative steer", () => {
    const moving = { ...atRest, speed: 20 };
    const right = driveToEnd(moving, { ...nothing, steer: 1 }, 0.5);
    const left = driveToEnd(moving, { ...nothing, steer: -1 }, 0.5);
    expect(right.heading).toBeLessThan(0);
    expect(right.x).toBeLessThan(0); // facing +Z, right is towards -X
    expect(left.heading).toBeGreaterThan(0);
    expect(left.x).toBeGreaterThan(0);
  });

  it("cannot turn on the spot", () => {
    const end = driveToEnd(atRest, { ...nothing, steer: 1 }, 2);
    expect(end).toEqual(atRest);
  });
});

describe("determinism", () => {
  it("gives exactly the same result for the same list of inputs", () => {
    const inputs: DriverInput[] = Array.from({ length: 1200 }, (_, i) => ({
      throttle: i % 300 < 200 ? 1 : 0,
      brake: i % 300 >= 260 ? 1 : 0,
      steer: Math.sin(i / 50),
    }));
    const run = () =>
      inputs.reduce((state, input) => stepCar(state, input, params, DT), atRest);

    expect(run()).toEqual(run());
    expect(run().speed).toBeGreaterThan(0); // the run really did something
  });

  it("does not modify the state it is given", () => {
    const start = Object.freeze({ ...atRest, speed: 10 });
    stepCar(start, { throttle: 1, brake: 0, steer: 1 }, params, DT);
    expect(start).toEqual({ ...atRest, speed: 10 });
  });
});
