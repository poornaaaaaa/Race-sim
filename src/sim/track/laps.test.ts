import { describe, expect, it } from "vitest";
import { NO_LAPS, restartLap, stepLaps, type Laps } from "./laps";

const LENGTH = 1000; // metres
const DT = 1 / 120;

/** Drives at one speed for some metres. Negative speeds drive backwards. */
function drive(laps: Laps, metres: number, speed: number): Laps {
  const steps = Math.round(metres / Math.abs(speed) / DT);
  let position = laps.distance;
  for (let i = 0; i < steps; i++) {
    position = (position + speed * DT + LENGTH) % LENGTH;
    laps = stepLaps(laps, position, Math.abs(speed), LENGTH, DT);
  }
  return laps;
}

describe("lap timer", () => {
  it("waits until the car moves off", () => {
    let laps = NO_LAPS;
    for (let i = 0; i < 500; i++) laps = stepLaps(laps, 0, 0, LENGTH, DT);
    expect(laps.time).toBe(0);
  });

  it("times a lap more precisely than one physics step", () => {
    // 1000 m at 37 m/s does not fit in a whole number of steps.
    const laps = drive(NO_LAPS, 1100, 37);
    expect(laps.done).toBe(1);
    expect(laps.last).toBeCloseTo(LENGTH / 37, 9);
    expect(laps.progress).toBeCloseTo(100, 0);
    expect(laps.time).toBeCloseTo(laps.progress / 37, 9);
  });

  it("keeps the best lap when the next one is slower", () => {
    const fast = drive(NO_LAPS, 1010, 50);
    const slow = drive(fast, 1000, 25);
    expect(slow.done).toBe(2);
    expect(slow.best).toBe(fast.last);
    expect(slow.last).toBeGreaterThan(slow.best ?? Infinity);
    expect(drive(slow, 1000, 60).best).toBeLessThan(fast.last ?? 0);
  });

  it("does not count driving back and forth over the line", () => {
    let laps = drive(NO_LAPS, 20, 10);
    for (let i = 0; i < 3; i++) laps = drive(drive(laps, 40, -10), 40, 10);
    expect(laps.done).toBe(0);
    expect(laps.progress).toBeCloseTo(20, 6);
  });

  it("does not count a lap in the wrong direction", () => {
    expect(drive(NO_LAPS, 2500, -20).done).toBe(0);
  });

  it("starts the clock at the line after a run-up, and only once", () => {
    const start = { ...restartLap(NO_LAPS, true), distance: LENGTH - 200 };
    let laps = drive({ ...start, progress: -200 }, 190, 37);
    expect(laps.time).toBe(0);
    laps = drive(laps, 60, 37);
    expect(laps.time).toBeCloseTo(laps.progress / 37, 9);

    // Going back over the line must not give a new start.
    const { time } = laps;
    laps = drive(drive(laps, 100, -10), 100, 10);
    expect(laps.time).toBeCloseTo(time + 20, 1);
  });

  it("starts the lap again without forgetting the best one", () => {
    const laps = restartLap(drive(NO_LAPS, 1500, 50));
    expect(laps).toMatchObject({ progress: 0, time: 0, done: 1 });
    expect(laps.best).toBeCloseTo(LENGTH / 50, 9);
  });
});
