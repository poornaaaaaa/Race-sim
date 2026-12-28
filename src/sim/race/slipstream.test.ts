import { describe, expect, it } from "vitest";
import params from "../../data/cars/car01.json";
import { slipstream } from "../../data/race.json";
import { PARKED, stepCar, type CarState } from "../car";
import { shelterBehind } from "./slipstream";

const at = (x: number, z: number, speed = 60): CarState => ({
  ...PARKED,
  x,
  z,
  vz: speed,
  gear: 5,
});
const shelter = (car: CarState, ahead: CarState) =>
  shelterBehind(car, ahead, params, slipstream);

describe("shelterBehind", () => {
  it("is strongest right behind the other car", () => {
    expect(shelter(at(0, 0), at(0, 5))).toBeCloseTo(slipstream.most);
  });

  it("fades with the distance and to the sides, equally on both", () => {
    const near = shelter(at(0, 0), at(0, 10));
    expect(shelter(at(0, 0), at(0, 25))).toBeLessThan(near);
    expect(shelter(at(1, 0), at(0, 10))).toBeLessThan(near);
    expect(shelter(at(1, 0), at(0, 10))).toBe(shelter(at(-1, 0), at(0, 10)));
    expect(shelter(at(0, 0), at(0, 200))).toBe(0);
  });

  it("gives nothing beside, in front of, or behind a parked car", () => {
    expect(shelter(at(2.2, 0), at(0, 0))).toBe(0);
    expect(shelter(at(0, 10), at(0, 0))).toBe(0);
    expect(shelter(at(0, 0), at(0, 10, 0))).toBe(0);
  });

  it("does not depend on which way the cars drive", () => {
    const west = (x: number): CarState => ({ ...at(x, 0, 0), vx: -60 });
    expect(shelter(west(10), west(0))).toBeCloseTo(shelter(at(0, 0), at(0, 10)));
  });

  it("makes a car faster on a straight", () => {
    const gas = { throttle: 1, brake: 0, steer: 0 };
    const sheltered = {
      ...params,
      dragArea: params.dragArea * (1 - slipstream.most),
    };
    let alone = at(0, 0);
    let behind = at(0, 0);
    for (let i = 0; i < 360; i++) {
      alone = stepCar(alone, gas, params, 1 / 120);
      behind = stepCar(behind, gas, sheltered, 1 / 120);
    }
    expect(behind.vz - alone.vz).toBeGreaterThan(1.5); // m/s after 3 seconds
    expect(behind.vz - alone.vz).toBeLessThan(6);
  });
});
