import { expect, it } from "vitest";
import { createRateMeter } from "./rate";

/** Ticks at a steady rate, measuring ten times a second like the panel does. */
function run(
  meter: ReturnType<typeof createRateMeter>,
  ticksPerSecond: number,
  from: number,
  seconds: number,
): number {
  let rate = 0;
  for (let tenth = 1; tenth <= seconds * 10; tenth++) {
    for (let i = 0; i < ticksPerSecond / 10; i++) meter.tick();
    rate = meter.measure(from + tenth / 10);
  }
  return rate;
}

it("measures a steady rate", () => {
  expect(run(createRateMeter(1), 60, 0, 3)).toBeCloseTo(60);
});

it("follows a change once the old rate has left the window", () => {
  const meter = createRateMeter(1);
  run(meter, 60, 0, 3);
  expect(run(meter, 30, 3, 2)).toBeCloseTo(30);
});

it("returns 0 for the first measurement, when no time has passed", () => {
  const meter = createRateMeter(1);
  meter.tick();
  expect(meter.measure(5)).toBe(0);
});
