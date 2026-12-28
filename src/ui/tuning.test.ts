import { describe, expect, it } from "vitest";
import carParams from "../data/cars/car01.json";
import { PARKED, stepCar } from "../sim/car";
import { SLIDERS } from "./tuning";

describe("sliders", () => {
  it.each(SLIDERS)("$label can show the saved value", (slider) => {
    const { setting, min, max, step } = slider;
    const steps = (carParams[setting] - min) / step;
    expect(carParams[setting]).toBeGreaterThanOrEqual(min);
    expect(carParams[setting]).toBeLessThanOrEqual(max);
    // Between two steps, the browser would quietly round it.
    expect(steps).toBeCloseTo(Math.round(steps), 6);
  });

  it.each(SLIDERS)("$label keeps the physics working at both ends", (slider) => {
    for (const value of [slider.min, slider.max]) {
      const car = { ...carParams, [slider.setting]: value };
      let state = PARKED;
      for (let i = 0; i < 60 * 120; i++) {
        const input = {
          throttle: i % 900 < 600 ? 1 : 0,
          brake: i % 900 >= 700 ? 1 : 0,
          steer: Math.sign(Math.sin(i / 170)),
        };
        state = stepCar(state, input, car, 1 / 120);
      }
      expect(Object.values(state).every(Number.isFinite)).toBe(true);
      expect(Math.hypot(state.vx, state.vz)).toBeLessThan(100); // m/s
    }
  });
});
