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
    createBestLap(storage, "Harbour", { mass: 700 }).save(101.25);
    expect(createBestLap(storage, "Harbour", { mass: 700 }).load()).toBe(101.25);
  });

  it("does not count for another track or another car", () => {
    const storage = fakeStorage();
    createBestLap(storage, "Harbour", { mass: 700 }).save(101.25);
    expect(createBestLap(storage, "Loop", { mass: 700 }).load()).toBeUndefined();
    expect(
      createBestLap(storage, "Harbour", { mass: 500 }).load(),
    ).toBeUndefined();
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
    expect(() => best.save(90)).not.toThrow();
  });
});
