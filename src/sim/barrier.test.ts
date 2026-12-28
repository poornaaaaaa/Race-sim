import { describe, expect, it } from "vitest";
import carParams from "../data/cars/car01.json";
import harbour from "../data/tracks/harbour.json";
import worldData from "../data/world.json";
import { corners, hitBarriers } from "./barrier";
import { PARKED, type CarState } from "./car";
import { locate } from "./track/locate";
import { barrierOffset, besideTrack, buildTrack } from "./track/track";
import { stepWorld } from "./world";

const DT = 1 / 120;
const barrier = { bounce: 0.2, friction: 0.3 };
const track = buildTrack(harbour);
const limit = barrierOffset(track.data);
const world = { ...worldData, track };

// The start line is on a long straight, so the wall beside it is straight too.
const straight = track.samples[0];

/**
 * A car touching the left wall by 5 cm. angle is between the car and the wall:
 * 0 is along it and a quarter turn is straight into it.
 */
function touching(angle: number, speed: number): CarState {
  const heading = straight.heading + angle;
  const reach =
    (Math.sin(angle) * carParams.length + Math.cos(angle) * carParams.width) / 2;
  return {
    ...PARKED,
    ...besideTrack(straight, limit - reach + 0.05),
    heading,
    vx: Math.sin(heading) * speed,
    vz: Math.cos(heading) * speed,
  };
}

const hit = (car: CarState) => hitBarriers(car, carParams, barrier, track);
const speedOf = ({ vx, vz }: CarState) => Math.hypot(vx, vz);
const energyOf = (car: CarState) =>
  (carParams.mass * speedOf(car) ** 2) / 2 +
  (carParams.yawInertia * car.yawRate ** 2) / 2;
const deepestCorner = (car: CarState) =>
  Math.max(
    ...corners(car, carParams).map((corner) =>
      Math.abs(locate(track, corner).offset),
    ),
  ) - limit;

describe("hitting a barrier", () => {
  it("bounces straight back from a head-on hit, without turning", () => {
    const before = touching(Math.PI / 2, 20);
    const after = hit(before);
    const forward =
      after.vx * Math.sin(before.heading) + after.vz * Math.cos(before.heading);
    expect(forward).toBeCloseTo(-4, 1); // 20% of 20 m/s
    expect(after.yawRate).toBeCloseTo(0, 1);
  });

  it("keeps more than 90% of the speed when it only touches at 10°", () => {
    const after = hit(touching((10 * Math.PI) / 180, 60));
    expect(speedOf(after)).toBeGreaterThan(54);
    expect(speedOf(after)).toBeLessThan(60);
  });

  it("turns the car along the wall when the nose hits first", () => {
    // Nose left into the left wall, so the wall pushes the nose right.
    expect(hit(touching(0.5, 30)).yawRate).toBeLessThan(-0.1);
  });

  it("never adds energy, for any angle, speed or spin", () => {
    for (let angle = 0; angle <= Math.PI / 2; angle += 0.1) {
      for (const speed of [1, 20, 75]) {
        for (const yawRate of [-3, 0, 3]) {
          const before = { ...touching(angle, speed), yawRate };
          expect(energyOf(hit(before))).toBeLessThanOrEqual(
            energyOf(before) + 1e-6,
          );
        }
      }
    }
  });

  it("does nothing to a car that touches no wall", () => {
    const car = { ...PARKED, ...besideTrack(straight, 0), vx: 70 };
    expect(hit(car)).toBe(car);
  });

  it("does not hold on to a car that is leaving the wall", () => {
    const car = touching(0, 30);
    // The wall is on the left, so moving right is moving away from it.
    const vx = car.vx - Math.cos(straight.heading) * 2;
    const vz = car.vz + Math.sin(straight.heading) * 2;
    const after = hit({ ...car, vx, vz });
    expect(after.vx).toBe(vx);
    expect(after.vz).toBe(vz);
  });
});

describe("driving into barriers", () => {
  it("keeps the car inside, all round the lap and at top speed", () => {
    for (let i = 0; i < track.samples.length; i += 80) {
      for (const side of [-1, 1]) {
        const sample = track.samples[i];
        const heading = sample.heading + side * 0.6;
        let car: CarState = {
          ...PARKED,
          x: sample.x,
          z: sample.z,
          heading,
          vx: Math.sin(heading) * 75,
          vz: Math.cos(heading) * 75,
          gear: 6,
        };
        const input = { throttle: 1, brake: 0, steer: -side };
        for (let step = 0; step < 3 / DT; step++) {
          car = stepWorld(car, input, carParams, world, DT);
          expect(deepestCorner(car)).toBeLessThan(0.01);
        }
        expect(Number.isFinite(car.x + car.vx + car.yawRate)).toBe(true);
      }
    }
  }, 60_000);

  it("lets the car scrape along a wall and drive on", () => {
    let car = touching(0.05, 40);
    const start = locate(track, car).distance;
    const input = { throttle: 1, brake: 0, steer: 0 };
    for (let step = 0; step < 2 / DT; step++) {
      car = stepWorld(car, input, carParams, world, DT);
    }
    expect(speedOf(car)).toBeGreaterThan(30);
    expect(locate(track, car).distance - start).toBeGreaterThan(60);
  });
});
