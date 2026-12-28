import { describe, expect, it } from "vitest";
import { PARKED, stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";
import { carForces, GRAVITY, restingLoads } from "./forces";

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
  frontAxleDistance: 1.6,
  rearAxleDistance: 1.4,
  maxWheelAngle: 0.35,
  steerFadeSpeed: 20,
  steerRate: 1.5,
  tyreB: 12,
  tyreC: 1.5,
  minSlipSpeed: 3,
  frontGrip: 1.6,
  rearGrip: 1.9,
  yawInertia: 900,
};

const nothing: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/** A car already rolling straight ahead, along +Z. */
const rollingAt = (speed: number): CarState => ({ ...PARKED, vz: speed });

const forwardSpeed = ({ heading, vx, vz }: CarState) =>
  vx * Math.sin(heading) + vz * Math.cos(heading);

/** Drives for some seconds and returns every state on the way. */
function drive(
  start: CarState,
  input: DriverInput | ((state: CarState) => DriverInput),
  seconds: number,
  car: CarParams = params,
): CarState[] {
  const states = [start];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const state = states[i];
    const now = typeof input === "function" ? input(state) : input;
    states.push(stepCar(state, now, car, DT));
  }
  return states;
}

function driveToEnd(...args: Parameters<typeof drive>): CarState {
  const states = drive(...args);
  return states[states.length - 1];
}

describe("driving straight", () => {
  const fullThrottle: DriverInput = { ...nothing, throttle: 1 };
  const fullBrake: DriverInput = { ...nothing, brake: 1 };

  it("reaches about 9.8 m/s after 1 s and 19.5 m/s after 2 s", () => {
    expect(driveToEnd(PARKED, fullThrottle, 1).vz).toBeCloseTo(9.8, 1);
    expect(driveToEnd(PARKED, fullThrottle, 2).vz).toBeCloseTo(19.5, 1);
  });

  it("settles near 76 m/s, where the forces cancel out", () => {
    const end = driveToEnd(PARKED, fullThrottle, 120);
    expect(end.vz).toBeGreaterThan(75.5);
    expect(end.vz).toBeLessThan(76.5);
    expect(carForces(end, fullThrottle, params, DT).forward).toBeCloseTo(0, 3);
  });

  it("stops from 200 km/h in about 71 m", () => {
    const end = driveToEnd(rollingAt(200 / 3.6), fullBrake, 6);
    expect(end.vz).toBeCloseTo(0, 9);
    expect(end.z).toBeGreaterThan(70);
    expect(end.z).toBeLessThan(72);
  });

  it("brakes to a stop without being pushed the other way", () => {
    const states = drive(rollingAt(20), fullBrake, 3);
    for (let i = 1; i < states.length; i++) {
      expect(states[i].vz).toBeGreaterThanOrEqual(0);
      expect(states[i].vz).toBeLessThanOrEqual(states[i - 1].vz);
    }
    expect(states[states.length - 1].vz).toBeCloseTo(0, 9);
  });

  it("also brakes to a stop when rolling backwards after a spin", () => {
    const states = drive(rollingAt(-20), fullBrake, 3);
    expect(Math.max(...states.map((state) => state.vz))).toBeLessThan(1e-9);
    expect(states[states.length - 1].vz).toBeCloseTo(0, 9);
  });

  it("accelerates less when the car is heavier", () => {
    // From rest: (7000 N - rolling resistance) / 1400 kg = 4.853 m/s².
    const heavy = { ...params, mass: 1400 };
    const next = stepCar(PARKED, fullThrottle, heavy, DT);
    expect(next.vz / DT).toBeCloseTo(4.853, 3);
  });

  it("slows through drag and rolling resistance when coasting", () => {
    // At 20 m/s: drag 264 N + rolling 103 N = 367 N, and 367 / 700 = 0.524.
    const next = stepCar(rollingAt(20), nothing, params, DT);
    expect((next.vz - 20) / DT).toBeCloseTo(-0.524, 3);
  });
});

describe("parked", () => {
  it.each([
    ["nothing", nothing],
    ["full steering", { ...nothing, steer: 1 }],
    ["both pedals", { throttle: 1, brake: 1, steer: 0 }],
  ])("does not move or turn in 5 s with %s", (_, input) => {
    const { x, z, heading, vx, vz, yawRate } = driveToEnd(PARKED, input, 5);
    for (const value of [x, z, heading, vx, vz, yawRate]) {
      expect(Math.abs(value)).toBe(0);
    }
  });
});

describe("steering wheels", () => {
  it("turn no faster than the steering rate", () => {
    // 1.5 rad/s for 0.1 s is 0.15 rad, well short of the 0.35 rad limit.
    const end = driveToEnd(PARKED, { ...nothing, steer: -1 }, 0.1);
    expect(end.wheelAngle).toBeCloseTo(0.15, 6);
  });

  it("turn less the faster the car goes", () => {
    expect(driveToEnd(PARKED, { ...nothing, steer: -1 }, 1).wheelAngle).toBe(0.35);

    const end = driveToEnd(rollingAt(20), { ...nothing, steer: -1 }, 1);
    const speed = Math.hypot(end.vx, end.vz);
    expect(end.wheelAngle).toBeCloseTo(0.35 / (1 + speed / 20), 3);
  });
});

describe("cornering", () => {
  /** Full steering to the right, with the throttle holding a speed. */
  const holding =
    (speed: number) =>
    (state: CarState): DriverInput => ({
      throttle: Math.min(Math.max(speed - forwardSpeed(state), 0), 1),
      brake: 0,
      steer: 1,
    });

  /** The yaw rate if the tyres never slipped (the Step 2 bicycle model). */
  const yawRateWithoutSlip = (state: CarState) =>
    (forwardSpeed(state) / 3) * Math.tan(state.wheelAngle);

  it("turns right with positive steer and left with negative steer", () => {
    const right = driveToEnd(rollingAt(20), { ...nothing, steer: 1 }, 0.5);
    const left = driveToEnd(rollingAt(20), { ...nothing, steer: -1 }, 0.5);
    expect(right.heading).toBeLessThan(0);
    expect(right.x).toBeLessThan(0); // facing +Z, right is towards -X
    expect(left.heading).toBeGreaterThan(0);
    expect(left.x).toBeGreaterThan(0);
  });

  it("follows its wheels when driving slowly", () => {
    const end = driveToEnd(rollingAt(3), holding(3), 5);
    const ratio = end.yawRate / yawRateWithoutSlip(end);
    expect(Math.abs(ratio - 1)).toBeLessThan(0.02);
  });

  it("turns less than half as much as its wheels ask at 30 m/s", () => {
    const end = driveToEnd(rollingAt(30), holding(30), 2);
    const ratio = end.yawRate / yawRateWithoutSlip(end);
    expect(ratio).toBeGreaterThan(0);
    expect(ratio).toBeLessThan(0.5);
  });

  it("costs speed, because the front force points partly backwards", () => {
    const straight = driveToEnd(rollingAt(20), nothing, 1);
    const turning = driveToEnd(rollingAt(20), { ...nothing, steer: 1 }, 1);
    const speedOf = ({ vx, vz }: CarState) => Math.hypot(vx, vz);
    expect(speedOf(turning)).toBeLessThan(speedOf(straight) - 1);
  });

  it("never passes 1.8 g sideways", () => {
    const input: DriverInput = { throttle: 0.3, brake: 0, steer: 1 };
    const sideways = drive(rollingAt(30), input, 5).map((state) =>
      Math.abs(carForces(state, input, params, DT).left / params.mass / GRAVITY),
    );
    expect(Math.max(...sideways)).toBeLessThan(1.8);
    expect(Math.max(...sideways)).toBeGreaterThan(1); // it really is cornering
  });

  it("gives exactly mirrored paths for left and right", () => {
    const weave = (side: number) => {
      let time = 0;
      return driveToEnd(
        rollingAt(25),
        () => ({ throttle: 0.5, brake: 0, steer: side * Math.sin((time += DT)) }),
        5,
      );
    };
    const left = weave(-1);
    const right = weave(1);
    expect(right.x).toBe(-left.x);
    expect(right.heading).toBe(-left.heading);
    expect(right.yawRate).toBe(-left.yawRate);
    expect(right.z).toBe(left.z);
    expect(Math.abs(right.x)).toBeGreaterThan(1); // it really did weave
  });

  it("spins when the rear grips less than the front", () => {
    const turn: DriverInput = { throttle: 0.3, brake: 0, steer: 1 };
    const bodySlip = (car: CarParams) => {
      const states = drive(rollingAt(30), turn, 4, car);
      return Math.max(
        ...states.map((state) => {
          const { forwardSpeed, leftSpeed } = carForces(state, turn, car, DT);
          return Math.abs(Math.atan2(leftSpeed, forwardSpeed));
        }),
      );
    };
    expect(bodySlip(params)).toBeLessThan(0.3); // radians, about 17 degrees
    expect(bodySlip({ ...params, rearGrip: 1.3 })).toBeGreaterThan(1.5);
  });
});

describe("resting loads", () => {
  it("puts more weight on the axle nearer to the centre of mass", () => {
    const { front, rear } = restingLoads(params);
    expect(front).toBeCloseTo(3204.6, 1);
    expect(rear).toBeCloseTo(3662.4, 1);
    expect(front + rear).toBeCloseTo(700 * GRAVITY, 6);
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
      inputs.reduce((state, input) => stepCar(state, input, params, DT), PARKED);

    expect(run()).toEqual(run());
    expect(Math.abs(run().x)).toBeGreaterThan(1); // the run really did something
  });

  it("does not modify the state it is given", () => {
    const start = Object.freeze(rollingAt(10));
    stepCar(start, { throttle: 1, brake: 0, steer: 1 }, params, DT);
    expect(start).toEqual(rollingAt(10));
  });
});
