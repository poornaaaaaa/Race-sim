import { describe, expect, it } from "vitest";
import { championshipTable } from "./championship";

const names = ["Ann", "Bo", "Cy"];
const order = (results: string[][], points = [5, 3, 1]) =>
  championshipTable(names, results, points).map(({ name }) => name);

describe("championshipTable", () => {
  it("adds up the points of all races", () => {
    const results = [
      ["Bo", "Ann", "Cy"],
      ["Bo", "Cy", "Ann"],
    ];
    expect(championshipTable(names, results, [5, 3, 1])).toEqual([
      { name: "Bo", points: [5, 5], total: 10 },
      { name: "Ann", points: [3, 1], total: 4 },
      { name: "Cy", points: [1, 3], total: 4 },
    ]);
  });

  it("puts the driver with more wins first when the points are equal", () => {
    // Everybody has 6 points, but Ann has not won a race.
    const results = [
      ["Bo", "Ann", "Cy"],
      ["Cy", "Ann", "Bo"],
    ];
    expect(order(results)).toEqual(["Bo", "Cy", "Ann"]);
  });

  it("keeps the order of the names before the first race", () => {
    expect(order([])).toEqual(names);
  });

  it("gives nothing for a place without points", () => {
    const [, , last] = championshipTable(names, [["Ann", "Bo", "Cy"]], [5, 3]);
    expect(last).toEqual({ name: "Cy", points: [0], total: 0 });
  });
});
