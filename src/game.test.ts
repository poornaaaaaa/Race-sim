import { describe, expect, it } from "vitest";
import carParams from "./data/cars/car01.json";
import raceData from "./data/race.json";
import loop from "./data/tracks/track01.json";
import worldData from "./data/world.json";
import { createGame, startOf } from "./game";
import { buildTrack } from "./sim/track/track";

const DT = 1 / 120;
const GO = { throttle: 1, brake: 0, steer: 0 };
const world = { track: buildTrack(loop), ...worldData };
const start = startOf(world);
const newGame = (random = () => 0) =>
  createGame(start, { ...carParams }, world, raceData, random);

describe("createGame", () => {
  it("drives alone until a race starts", () => {
    const game = newGame();
    for (let i = 0; i < 60; i++) game.step(GO, DT);
    expect(game.race()).toBeUndefined();
    expect(game.current().vx ** 2 + game.current().vz ** 2).toBeGreaterThan(1);
  });

  it("puts the player on the last place of the grid, and waits for the lights", () => {
    const game = newGame();
    game.startRace({ laps: 3, level: "easy", qualifying: false });
    const grid = game.current();
    game.step(GO, DT);
    expect(game.current()).toEqual(grid);
    expect(game.race()?.player).toBe(raceData.drivers.length);
    expect(game.race()?.rules.laps).toBe(3);
  });

  it("restarts the same race, with another wait for the lights", () => {
    let wait = 0;
    const game = newGame(() => (wait += 0.25));
    game.startRace({ laps: 5, level: "hard", qualifying: false });
    const first = game.race();
    for (let i = 0; i < 1200; i++) game.step(GO, DT);
    game.restart();
    const second = game.race();
    expect(second?.now.racers).toEqual(first?.now.racers);
    expect(second?.rules.laps).toBe(5);
    expect(second?.rules.lightsOut).not.toBe(first?.rules.lightsOut);
  });

  it("goes back to the start line after leaving a race", () => {
    const game = newGame();
    game.startRace({ laps: 1, level: "easy", qualifying: false });
    game.driveAlone();
    expect(game.race()).toBeUndefined();
    expect(game.current()).toEqual(start);
  });

  it("draws nothing moving while it is on hold", () => {
    const game = newGame();
    for (let i = 0; i < 60; i++) game.step(GO, DT);
    expect(game.previous()).not.toEqual(game.current());
    game.hold();
    expect(game.previous()).toEqual(game.current());
  });

  it("drives a qualifying lap first, and then the race from that grid", () => {
    const game = newGame();
    game.startRace({ laps: 3, level: "medium", qualifying: true });
    expect(game.race()?.rules).toMatchObject({ laps: 1, isQualifying: true });

    // This player never drove off, and without a time the last place is left.
    game.startQualifiedRace();
    const race = game.race();
    expect(race?.rules).toMatchObject({ laps: 3, isQualifying: false });
    expect(race?.rules.grid.at(-1)).toBe(race?.player);
    expect(race?.now.clock).toBeLessThan(0);

    game.restart();
    expect(game.race()?.rules.grid).toEqual(race?.rules.grid);
  });
});
