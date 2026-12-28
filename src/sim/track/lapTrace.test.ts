import { describe, expect, it } from "vitest";
import { NO_LAPS, restartLap, stepLaps, type Laps } from "./laps";
import { createLapRecorder, gapTo, poseAt, type LapTrace } from "./lapTrace";

const LENGTH = 1000; // metres
const DT = 1 / 120;

/** Drives along a straight line that jumps back to 0 at the finish. */
function createDriver() {
  const recorder = createLapRecorder();
  let laps = NO_LAPS;
  const finished: LapTrace[] = [];

  return {
    finished,
    laps: (): Laps => laps,
    restart: () => (laps = restartLap(laps)),
    drive(metres: number, speed: number) {
      const steps = Math.round(metres / Math.abs(speed) / DT);
      for (let i = 0; i < steps; i++) {
        const before = laps;
        const z = (laps.distance + speed * DT + LENGTH) % LENGTH;
        laps = stepLaps(laps, z, Math.abs(speed), LENGTH, DT);
        const car = { x: 5, z, heading: 0 };
        const lap = recorder.step(before, laps, car, LENGTH);
        if (lap) finished.push(lap);
      }
    },
  };
}

function recordLap(speed: number): LapTrace {
  const driver = createDriver();
  driver.drive(LENGTH + 5, speed);
  return driver.finished[0];
}

describe("lap recorder", () => {
  it("knows where the car was at any time", () => {
    const trace = recordLap(37);
    for (const time of [0.5, 3.21, 20.004]) {
      expect(poseAt(trace, time)?.z).toBeCloseTo(37 * time, 6);
    }
  });

  it("is small enough to save", () => {
    const seconds = LENGTH / 37;
    expect(recordLap(37).length).toBeLessThan(seconds * 20 + 5);
  });

  it("ends at the finish line", () => {
    const trace = recordLap(50);
    expect(poseAt(trace, 19.99)).toBeDefined();
    expect(poseAt(trace, 21)).toBeUndefined();
  });

  it("records the next lap as well", () => {
    const driver = createDriver();
    driver.drive(2 * LENGTH + 5, 40);
    expect(driver.finished).toHaveLength(2);
    expect(poseAt(driver.finished[1], 10)?.z).toBeCloseTo(400, 6);
  });

  it("forgets the part before a restart", () => {
    const driver = createDriver();
    driver.drive(700, 50);
    driver.restart();
    driver.drive(LENGTH + 5, 25);
    expect(driver.finished).toHaveLength(1);
    expect(poseAt(driver.finished[0], 10)?.z).toBeCloseTo(250, 6);
  });
});

describe("gap", () => {
  it("grows while you are slower and shrinks while you are faster", () => {
    const trace = recordLap(50); // passes 200 m after 4 s and 600 m after 12 s
    const driver = createDriver();
    driver.drive(200, 40); // 5 s
    expect(gapTo(trace, driver.laps())).toBeCloseTo(1, 6);
    driver.drive(400, 80); // 5 s
    expect(gapTo(trace, driver.laps())).toBeCloseTo(-2, 6);
  });

  it("is the difference of the lap times at the finish", () => {
    const trace = recordLap(50);
    expect(gapTo(trace, { time: 21.5, progress: LENGTH })).toBeCloseTo(1.5, 6);
  });

  it("counts from the first visit when the recorded car rolled back", () => {
    const driver = createDriver();
    driver.drive(300, 50); // at 200 m after 4 s
    driver.drive(200, -50);
    driver.drive(LENGTH, 50);
    const [trace] = driver.finished;
    expect(gapTo(trace, { time: 4, progress: 200 })).toBeCloseTo(0, 6);
  });
});
