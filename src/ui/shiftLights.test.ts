import { describe, expect, it } from "vitest";
import { litLights } from "./shiftLights";

describe("litLights", () => {
  const lit = (rpm: number) => litLights(rpm, 9800, 8);

  it("is dark at low rpm and starts at 60% of the shift point", () => {
    expect(lit(2000)).toBe(0);
    expect(lit(5879)).toBe(0);
    expect(lit(5881)).toBe(1);
  });

  it("lights everything just before the car shifts", () => {
    expect(lit(9400)).toBe(7);
    expect(lit(9510)).toBe(8);
    expect(litLights(0.97 * 10_000, 10_000, 8)).toBe(8);
  });

  it("only ever goes up with the rpm, and never past the last light", () => {
    let last = 0;
    for (let rpm = 0; rpm <= 12_000; rpm += 10) {
      expect(lit(rpm)).toBeGreaterThanOrEqual(last);
      last = lit(rpm);
    }
    expect(last).toBe(8);
  });
});
