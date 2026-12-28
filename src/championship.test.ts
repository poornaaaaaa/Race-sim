import { describe, expect, it } from "vitest";
import { createChampionship } from "./championship";
import championshipData from "./data/championship.json";
import lightData from "./data/light.json";
import raceData from "./data/race.json";
import { TRACKS } from "./tracks";

const data = {
  points: [3, 1],
  rounds: [
    { track: "canyon", time: "evening" },
    { track: "harbour", time: "night" },
  ],
};
const names = ["Ann", "Bo"];
const choice = { laps: 3, level: "easy", qualifying: true };

function fakeStorage() {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  return () => storage;
}

describe("the championship", () => {
  it("goes on after the page was closed", () => {
    const storage = fakeStorage();
    const before = createChampionship(storage, data, names);
    before.startOver(choice);
    before.enterRace();
    before.record(["Bo", "Ann"]);

    const after = createChampionship(storage, data, names);
    expect(after.choice()).toEqual(choice);
    expect(after.racesDone()).toBe(1);
    expect(after.nextRound()).toEqual(data.rounds[1]);
    expect(after.table()[0]).toEqual({ name: "Bo", points: [3], total: 3 });
  });

  it("goes on without qualifying if it was saved before there was one", () => {
    const storage = fakeStorage();
    const old = { laps: 3, level: "easy" };
    createChampionship(storage, data, names).startOver({ ...old, qualifying: true });
    const saved = JSON.parse(storage().getItem("championship") ?? "");
    delete saved.progress.qualifying;
    storage().setItem("championship", JSON.stringify(saved));

    const after = createChampionship(storage, data, names);
    expect(after.choice()).toEqual({ ...old, qualifying: false });
  });

  it("counts a race only once, and only if it belongs to it", () => {
    const championship = createChampionship(fakeStorage(), data, names);
    championship.startOver(choice);
    championship.record(["Ann", "Bo"]); // an ordinary race
    expect(championship.racesDone()).toBe(0);

    championship.enterRace();
    championship.record(["Ann", "Bo"]);
    championship.record(["Ann", "Bo"]);
    expect(championship.racesDone()).toBe(1);
  });

  it("has no next race at the end, until it starts over", () => {
    const championship = createChampionship(fakeStorage(), data, names);
    championship.startOver(choice);
    for (const _ of data.rounds) {
      championship.enterRace();
      championship.record(names);
    }
    expect(championship.nextRound()).toBeUndefined();
    championship.startOver(choice);
    expect(championship.nextRound()).toEqual(data.rounds[0]);
  });

  it("forgets a championship with other drivers or damaged data", () => {
    const storage = fakeStorage();
    createChampionship(storage, data, names).startOver(choice);
    expect(createChampionship(storage, data, ["Cy"]).choice()).toBeUndefined();
    storage().setItem("championship", "{oops");
    expect(createChampionship(storage, data, names).choice()).toBeUndefined();
  });
});

describe("championship.json", () => {
  it("only names tracks and times of day that exist", () => {
    for (const { track, time } of championshipData.rounds) {
      expect(Object.keys(TRACKS)).toContain(track);
      expect(Object.keys(lightData.times)).toContain(time);
    }
  });

  it("has points for every car, and more for a better place", () => {
    const { points } = championshipData;
    expect(points).toHaveLength(raceData.drivers.length + 1);
    expect([...points].sort((a, b) => b - a)).toEqual(points);
  });
});
