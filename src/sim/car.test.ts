import { describe, expect, it } from "vitest";
import { PARKED, stepCar, type CarParams, type CarState } from "./car";
import type { DriverInput } from "./driverInput";
import { engineRpm } from "./engine";
import { axleLoads, carForces, GRAVITY } from "./forces";

const DT = 1 / 120;

// Fixed here instead of read from car01.json, so that tuning the car does not
// break the tests. They check the maths, not the tuning.
const params: CarParams = {
  mass: 700,
  length: 5,
  width: 2.1,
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
  centreOfMassHeight: 0.25,
  weightTransferTime: 0.1,
  frontBrakeShare: 0.58,
  frontPedalGrip: 0.85,
  rearPedalGrip: 0.6,
  torqueCurve: [
    { rpm: 2000, torque: 220 },
    { rpm: 4000, torque: 300 },
    { rpm: 6000, torque: 360 },
    { rpm: 8000, torque: 370 },
    { rpm: 9500, torque: 330 },
    { rpm: 10500, torque: 250 },
  ],
  idleRpm: 2000,
  engineBrakingTorque: 20,
  gearRatios: [3.2, 2.4, 1.9, 1.55, 1.3, 1.1],
  finalDrive: 3.6,
  wheelRadius: 0.33,
  driveEfficiency: 0.92,
  shiftUpRpm: 9800,
  shiftDownRpm: 5800,
  shiftTime: 0.1,
};

const nothing: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/** A car already rolling straight ahead, along +Z, in a gear that suits it. */
function rollingAt(speed: number): CarState {
  let gear = 1;
  while (engineRpm(speed, gear, params) > params.shiftUpRpm) gear++;
  return { ...PARKED, vz: speed, gear };
}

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

  it("goes from 0 to 100 km/h in about 4.5 s", () => {
    const states = drive(PARKED, fullThrottle, 10);
    const steps = states.findIndex((state) => state.vz >= 100 / 3.6);
    expect(steps * DT).toBeGreaterThan(4.4);
    expect(steps * DT).toBeLessThan(4.6);
  });

  it("shifts up at the right speeds and never back down", () => {
    const states = drive(PARKED, fullThrottle, 60);
    const shiftSpeeds: number[] = [];
    for (let i = 1; i < states.length; i++) {
      const change = states[i].gear - states[i - 1].gear;
      expect(change).toBeGreaterThanOrEqual(0);
      if (change > 0) shiftSpeeds.push(states[i].vz * 3.6);
    }
    const expected = [106, 141, 178, 218, 261]; // km/h
    expect(shiftSpeeds).toHaveLength(expected.length);
    shiftSpeeds.forEach((speed, i) => {
      expect(Math.abs(speed - expected[i])).toBeLessThan(1);
    });
  });

  it("settles near 273 km/h in 6th gear, where the forces cancel out", () => {
    const end = driveToEnd(PARKED, fullThrottle, 120);
    expect(end.gear).toBe(6);
    expect(end.vz * 3.6).toBeGreaterThan(272);
    expect(end.vz * 3.6).toBeLessThan(274);
    expect(carForces(end, fullThrottle, params, DT).forward).toBeCloseTo(0, 3);
  });

  it("stops from 200 km/h in about 110 m", () => {
    const end = driveToEnd(rollingAt(200 / 3.6), fullBrake, 6);
    expect(end.vz).toBeCloseTo(0, 9);
    expect(end.z).toBeGreaterThan(108);
    expect(end.z).toBeLessThan(112);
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

  it("has no engine force during a gear shift", () => {
    const shifting = { ...rollingAt(20), shiftTimer: 0.05 };
    expect(carForces(shifting, fullThrottle, params, DT).engine).toBe(0);
    expect(carForces(shifting, nothing, params, DT).engine).toBe(0);
    expect(carForces(rollingAt(20), fullThrottle, params, DT).engine).toBeGreaterThan(0);
    expect(carForces(rollingAt(20), nothing, params, DT).engine).toBeLessThan(0);
  });

  it("reports no engine braking when parked", () => {
    expect(carForces(PARKED, nothing, params, DT).engine).toBe(0);
  });

  it("shifts back down to 1st gear while braking to a stop", () => {
    const states = drive(rollingAt(70), fullBrake, 8);
    expect(states[0].gear).toBeGreaterThan(4);
    expect(states[states.length - 1].gear).toBe(1);
    expect(Math.min(...states.map((state) => state.vz))).toBeGreaterThan(-1e-9);
  });

  it("accelerates less when the car is heavier", () => {
    // 30% throttle, so that the engine is the limit and not the grip:
    // 0.3 * 220 N·m in 1st gear is 2120 N at the wheels, and
    // (2120 N - rolling resistance) / 1400 kg = 1.367 m/s².
    const heavy = { ...params, mass: 1400 };
    const next = stepCar(PARKED, { ...nothing, throttle: 0.3 }, heavy, DT);
    expect(next.vz / DT).toBeCloseTo(1.367, 3);
  });

  it("slows through drag, rolling resistance and the engine when coasting", () => {
    // At 20 m/s in 1st gear: drag 264 N + rolling 103 N + engine 642 N = 1009 N,
    // and 1009 / 700 = 1.442.
    const next = stepCar(rollingAt(20), nothing, params, DT);
    expect((next.vz - 20) / DT).toBeCloseTo(-1.442, 3);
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

describe("weight transfer", () => {
  it("puts more weight on the axle nearer to the centre of mass", () => {
    const { front, rear } = axleLoads(0, params);
    expect(front).toBeCloseTo(3204.6, 1);
    expect(rear).toBeCloseTo(3662.4, 1);
  });

  it("moves 572 N to the front axle at 1 g of braking", () => {
    const resting = axleLoads(0, params);
    const braking = axleLoads(-GRAVITY, params);
    expect(braking.front - resting.front).toBeCloseTo(572.25, 2);
    expect(resting.rear - braking.rear).toBeCloseTo(572.25, 2);
  });

  it("always adds up to the weight of the car, and never goes below zero", () => {
    for (const acceleration of [-500, -20, -9.81, 0, 6, 20, 500]) {
      const { front, rear } = axleLoads(acceleration, params);
      expect(front + rear).toBeCloseTo(6867, 6);
      expect(front).toBeGreaterThanOrEqual(0);
      expect(rear).toBeGreaterThanOrEqual(0);
    }
  });

  it("takes time to follow the real acceleration", () => {
    const input: DriverInput = { ...nothing, throttle: 0.3 };
    const real = carForces(PARKED, input, params, DT).forward / params.mass;
    // After one smoothing time, about 63% of the gap is closed.
    const share = driveToEnd(PARKED, input, 0.1).acceleration / real;
    expect(share).toBeGreaterThan(0.6);
    expect(share).toBeLessThan(0.7);
  });

  it("survives an axle losing all its weight", () => {
    const start = { ...rollingAt(30), acceleration: 500 };
    const input: DriverInput = { throttle: 0, brake: 1, steer: 1 };
    const forces = carForces(start, input, params, DT);
    expect(forces.front.load).toBe(0);
    expect(Number.isFinite(forces.forward + forces.left)).toBe(true);
  });
});

describe("shared grip", () => {
  const turn: DriverInput = { ...nothing, steer: 1 };

  it("leaves less grip for cornering the more the pedals use", () => {
    const state = { ...rollingAt(30), wheelAngle: -0.05 };
    const free = carForces(state, nothing, params, DT);
    const braking = carForces(state, { ...nothing, brake: 1 }, params, DT);
    // The front pedals may use 85%, which leaves sqrt(1 - 0.85²) = 0.527.
    expect(braking.front.sideways / free.front.sideways).toBeCloseTo(0.527, 3);
  });

  it("splits the brakes 58% front and 42% rear", () => {
    // In mid-shift, so that engine braking does not add to the rear.
    const state = { ...rollingAt(30), vx: 1, shiftTimer: 0.05 };
    const free = carForces(state, nothing, params, DT);
    const braking = carForces(state, { ...nothing, brake: 0.2 }, params, DT);
    // 2800 N of braking: 1624 N of 5127 N at the front, 1176 N of 6959 N behind.
    expect(braking.front.sideways / free.front.sideways).toBeCloseTo(0.9485, 3);
    expect(braking.rear.sideways / free.rear.sideways).toBeCloseTo(0.9856, 3);
  });

  it.each([0.6, 1])(
    "copes with both pedals while rolling backwards, with a limit of %d",
    (rearPedalGrip) => {
      const car = { ...params, rearPedalGrip };
      const both: DriverInput = { throttle: 1, brake: 1, steer: 1 };
      const state = { ...rollingAt(-20), vx: 1 };
      const shifting = { ...state, shiftTimer: 0.05 }; // no engine braking
      const free = carForces(shifting, nothing, car, DT).rear.sideways;
      const share = carForces(state, both, car, DT).rear.sideways / free;
      expect(share).toBeCloseTo(Math.sqrt(1 - rearPedalGrip ** 2), 6);
      for (const { x, z, heading } of drive(state, both, 5, car)) {
        expect(Number.isFinite(x + z + heading)).toBe(true);
      }
    },
  );

  it("turns much less when braking hard than when only steering", () => {
    const free = driveToEnd(rollingAt(40), turn, 1);
    const braking = driveToEnd(rollingAt(40), { ...turn, brake: 1 }, 1);
    expect(Math.abs(braking.heading)).toBeLessThan(Math.abs(free.heading) * 0.75);
  });

  it("only spins under full throttle when the rear pedal limit is raised", () => {
    const input: DriverInput = { ...turn, throttle: 1 };
    const spins = (car: CarParams) =>
      drive(rollingAt(20), input, 5, car).some(
        (state) => forwardSpeed(state) < 0,
      );
    expect(spins(params)).toBe(false);
    expect(spins({ ...params, rearPedalGrip: 0.85 })).toBe(true);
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

  it("never produces NaN in 60 s of mixed inputs", () => {
    // A tiny random number generator with a fixed start, so that every run of
    // this test gets the same "random" inputs.
    let seed = 1;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

    let input = nothing;
    let state = PARKED;
    let fastest = 0;
    for (let i = 0; i < 60 / DT; i++) {
      if (i % 30 === 0) {
        input = {
          throttle: random() < 0.6 ? 1 : random(),
          brake: random() < 0.2 ? 1 : 0,
          steer: Math.round(random() * 2 - 1),
        };
      }
      state = stepCar(state, input, params, DT);
      expect(Object.values(state).every(Number.isFinite)).toBe(true);
      fastest = Math.max(fastest, Math.hypot(state.vx, state.vz));
    }
    expect(fastest).toBeGreaterThan(15); // it really did drive
  });

  it("does not modify the state it is given", () => {
    const start = Object.freeze(rollingAt(10));
    stepCar(start, { throttle: 1, brake: 0, steer: 1 }, params, DT);
    expect(start).toEqual(rollingAt(10));
  });
});
