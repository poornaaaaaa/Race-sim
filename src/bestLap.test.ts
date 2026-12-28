import { describe, expect, it } from "vitest";
import { createBestLap } from "./bestLap";

function fakeStorage() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
  return () => storage;
}

describe("best lap", () => {
  it("is still there on the next visit", () => {
    const storage = fakeStorage();
    createBestLap(storage, "Harbour", { mass: 700 }).save({ seconds: 101.25 });
    const saved = createBestLap(storage, "Harbour", { mass: 700 }).load();
    expect(saved?.seconds).toBe(101.25);
  });

  it("does not count for another track or another car", () => {
    const storage = fakeStorage();
    createBestLap(storage, "Harbour", { mass: 700 }).save({ seconds: 101.25 });
    expect(createBestLap(storage, "Loop", { mass: 700 }).load()).toBeUndefined();
    expect(
      createBestLap(storage, "Harbour", { mass: 500 }).load(),
    ).toBeUndefined();
  });

  it("keeps the drive for the ghost", () => {
    const storage = fakeStorage();
    const trace = [0, 1, 2].map((i) => ({
      time: i,
      progress: 40.12345678 * i,
      x: -i,
      z: 40 * i,
      heading: 0.5,
    }));
    createBestLap(storage, "Harbour", {}).save({ seconds: 2, trace });
    const loaded = createBestLap(storage, "Harbour", {}).load()?.trace;
    expect(loaded).toHaveLength(3);
    expect(loaded?.[2]).toMatchObject({ time: 2, x: -2, z: 80, heading: 0.5 });
    expect(loaded?.[2].progress).toBeCloseTo(80.24691, 3);
  });

  it("keeps the time when only the drive is damaged", () => {
    const storage = fakeStorage();
    const damaged = { seconds: 90, setup: "{}", trace: [[1, 2], "x"] };
    storage().setItem("best-lap: Harbour", JSON.stringify(damaged));
    const loaded = createBestLap(storage, "Harbour", {}).load();
    expect(loaded).toEqual({ seconds: 90, trace: undefined });
  });

  it("survives damaged data", () => {
    const storage = fakeStorage();
    storage().setItem("best-lap: Harbour", "{oops");
    expect(createBestLap(storage, "Harbour", {}).load()).toBeUndefined();
  });

  it("survives a browser that does not allow saving", () => {
    const refuse = () => {
      throw new Error("not allowed");
    };
    const best = createBestLap(refuse, "Harbour", {});
    expect(best.load()).toBeUndefined();
    expect(() => best.save({ seconds: 90 })).not.toThrow();
  });
});
