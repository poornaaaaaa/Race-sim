import { describe, expect, it } from "vitest";
import { stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";

const DT = 1 / 120;

// Fixed here instead of read from box.json, so that tuning the car does not
// break the tests. They check the maths, not the tuning.
const params: CarParams = {
  acceleration: 10,
  braking: 20,
  coasting: 2,
  topSpeed: 80,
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
  it("reaches 20 m/s after about 20.1 m with 2 s of full throttle", () => {
    const end = driveToEnd(atRest, { ...nothing, throttle: 1 }, 2);
    expect(end.speed).toBeCloseTo(20, 6);
    expect(end.z).toBeCloseTo(20.083, 3);
    expect(end.x).toBe(0);
  });

  it("never goes past top speed", () => {
    const end = driveToEnd(atRest, { ...nothing, throttle: 1 }, 20);
    expect(end.speed).toBe(80);
  });

  it("brakes to a stop and never goes negative", () => {
    const states = drive({ ...atRest, speed: 20 }, { ...nothing, brake: 1 }, 3);
    expect(Math.min(...states.map((state) => state.speed))).toBe(0);
    expect(states[states.length - 1].speed).toBe(0);
  });

  it("slows by 2 m/s each second when neither pedal is pressed", () => {
    const end = driveToEnd({ ...atRest, speed: 20 }, nothing, 1);
    expect(end.speed).toBeCloseTo(18, 6);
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
