import { describe, expect, it } from "vitest";
import carParams from "../data/cars/car01.json";
import harbour from "../data/tracks/harbour.json";
import worldData from "../data/world.json";
import { PARKED, stepCar, type CarState } from "./car";
import type { Ground } from "./forces";
import { besideTrack, buildTrack } from "./track/track";
import { groundUnder, surfacesUnder } from "./world";

const DT = 1 / 120;
const { road, kerb, grass } = worldData.surfaces;
const track = buildTrack(harbour);
const allRoad: Ground = { front: road, rear: road };
const allGrass: Ground = { front: grass, rear: grass };

function drive(
  car: CarState,
  input: { throttle: number; brake: number; steer: number },
  seconds: number,
  ground?: Ground,
): CarState {
  for (let i = 0; i < seconds / DT; i++) {
    car = stepCar(car, input, carParams, DT, ground);
  }
  return car;
}

const brakingFrom100 = (ground: Ground) =>
  drive(
    { ...PARKED, vz: 100 / 3.6, gear: 3 },
    { throttle: 0, brake: 1, steer: 0 },
    10,
    ground,
  ).z;

describe("surfaces", () => {
  it("change nothing when there is road under both axles", () => {
    const start = { ...PARKED, vz: 40, gear: 4 };
    const input = { throttle: 0.6, brake: 0, steer: 0.5 };
    expect(drive(start, input, 5, allRoad)).toEqual(drive(start, input, 5));
  });

  it("make braking on grass much longer", () => {
    expect(brakingFrom100(allRoad)).toBeCloseTo(30, -1);
    expect(brakingFrom100(allGrass)).toBeCloseTo(54, -1);
    expect(brakingFrom100(allGrass)).toBeGreaterThan(
      1.5 * brakingFrom100(allRoad),
    );
  });

  it("make the car slow on grass, but it can still drive out", () => {
    const { vz } = drive(PARKED, { throttle: 1, brake: 0, steer: 0 }, 10, allGrass);
    expect(vz * 3.6).toBeLessThan(60);
    expect(vz * 3.6).toBeGreaterThan(20);
  });

  it("spin the car when only the rear is on grass in a corner", () => {
    const start = { ...PARKED, vz: 30, gear: 3 };
    const corner = { throttle: 0, brake: 0, steer: 0.6 };
    const onRoad = drive(start, corner, 1.5, allRoad);
    const rearOnGrass = drive(start, corner, 1.5, { front: road, rear: grass });
    expect(Math.abs(rearOnGrass.heading)).toBeGreaterThan(
      1.5 * Math.abs(onRoad.heading),
    );
  });
});

describe("surfacesUnder", () => {
  it("looks under each axle on its own", () => {
    // Pointing out of the road, with the front past the edge.
    const sample = track.samples[0];
    const edge = track.data.roadWidth / 2;
    const car = {
      ...PARKED,
      ...besideTrack(sample, edge),
      heading: sample.heading + Math.PI / 2,
    };
    expect(surfacesUnder(car, carParams, track)).toEqual({
      front: "grass",
      rear: "road",
    });
    const world = { ...worldData, track };
    expect(groundUnder(car, carParams, world)).toEqual({
      front: grass,
      rear: road,
    });
  });

  it("knows kerbs, which grip a little less than road", () => {
    const corner = track.samples.find(({ hasKerb }) => hasKerb)!;
    const place = besideTrack(corner, track.data.roadWidth / 2 + 0.5);
    const car = { ...PARKED, ...place, heading: corner.heading };
    // Only near the axles of a car that follows a bend, so check either one.
    const { front, rear } = surfacesUnder(car, carParams, track);
    expect([front, rear]).toContain("kerb");
    expect(kerb.grip).toBeLessThan(road.grip);
    expect(kerb.grip).toBeGreaterThan(grass.grip);
  });
});
