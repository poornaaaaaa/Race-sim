import { describe, expect, it } from "vitest";
import {
  engineRpm,
  engineTorque,
  forceAtWheels,
  stepGearbox,
  type EngineParams,
} from "./engine";

const params: EngineParams = {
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

describe("torque curve", () => {
  it.each([
    [4000, 300], // exactly on a point
    [3000, 260], // halfway between two points
    [7000, 365],
    [1000, 220], // below the table: the first value
    [10500, 250], // the last point still counts
    [10501, 0], // above the table: nothing
  ])("gives at %d rpm a torque of %d N·m", (rpm, torque) => {
    expect(engineTorque(rpm, params.torqueCurve)).toBeCloseTo(torque, 6);
  });
});

describe("engine speed", () => {
  it("is about 8070 rpm at 50 m/s in 4th gear", () => {
    expect(Math.abs(engineRpm(50, 4, params) - 8070)).toBeLessThan(10);
  });

  it("never drops below idle, even rolling backwards", () => {
    expect(engineRpm(0, 1, params)).toBe(2000);
    expect(engineRpm(-20, 1, params)).toBe(2000);
  });
});

describe("force at the wheels", () => {
  it("is larger in a lower gear", () => {
    // 300 N·m * 3.2 * 3.6 * 0.92 / 0.33 m
    expect(forceAtWheels(300, 1, params)).toBeCloseTo(9634.9, 1);
    expect(forceAtWheels(300, 6, params)).toBeCloseTo(3312.0, 1);
  });
});

describe("gearbox", () => {
  const DT = 1 / 120;
  const inGear = (gear: number) => ({ gear, shiftTimer: 0 });

  it("shifts one gear at a time", () => {
    expect(stepGearbox(inGear(2), 9900, params, DT).gear).toBe(3);
    expect(stepGearbox(inGear(3), 5000, params, DT).gear).toBe(2);
    expect(stepGearbox(inGear(3), 8000, params, DT)).toEqual(inGear(3));
  });

  it("stays between first and top gear", () => {
    expect(stepGearbox(inGear(6), 10400, params, DT).gear).toBe(6);
    expect(stepGearbox(inGear(1), 2000, params, DT).gear).toBe(1);
  });

  it("finishes a shift before starting the next one", () => {
    let state = stepGearbox(inGear(1), 9900, params, DT);
    let steps = 0;
    while (state.shiftTimer > 0) {
      state = stepGearbox(state, 9900, params, DT); // still asking to shift up
      expect(state.gear).toBe(2);
      steps++;
    }
    expect(steps * DT).toBeGreaterThan(0.09);
    expect(steps * DT).toBeLessThan(0.12);
    expect(stepGearbox(state, 9900, params, DT).gear).toBe(3);
  });

  it("does not want to shift straight back after any shift", () => {
    for (let gear = 1; gear < params.gearRatios.length; gear++) {
      const step = params.gearRatios[gear] / params.gearRatios[gear - 1];
      expect(params.shiftUpRpm * step).toBeGreaterThan(params.shiftDownRpm);
      expect(params.shiftDownRpm / step).toBeLessThan(params.shiftUpRpm);
    }
  });
});
