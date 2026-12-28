import { describe, expect, it } from "vitest";
import carParams from "../../data/cars/car01.json";
import raceData from "../../data/race.json";
import canyon from "../../data/tracks/canyon.json";
import harbour from "../../data/tracks/harbour.json";
import loop from "../../data/tracks/track01.json";
import worldData from "../../data/world.json";
import { locate } from "../track/locate";
import { buildTrack, type TrackData } from "../track/track";
import {
  createRace,
  driveToEnd,
  litRedLights,
  qualifyingOrder,
  standings,
  stepRace,
  type Race,
  type RaceRules,
} from "./race";
import { createRules } from "./setup";

const DT = 1 / 120;
const RELEASED = { throttle: 0, brake: 0, steer: 0 };
const PLAYER = raceData.drivers.length; // starts last

function rulesFor(
  data: TrackData,
  level: keyof typeof raceData.levels,
  laps = 1,
): RaceRules {
  const world = { track: buildTrack(data), ...worldData };
  const limits = raceData.levels[level];
  const { drivers, slipstream } = raceData;
  return createRules(
    world,
    carParams,
    drivers,
    limits,
    carParams,
    laps,
    1,
    slipstream,
  );
}

/** Runs a race until everybody except the player has finished. */
function run(rules: RaceRules, watch: (race: Race) => void = () => {}): Race {
  let race = createRace(rules);
  const isOver = () =>
    race.racers.every((r, i) => i === PLAYER || r.finish !== undefined);
  while (!isOver() && race.clock < 300) {
    race = stepRace(race, rules, RELEASED, DT);
    watch(race);
  }
  return race;
}

describe("the start", () => {
  const rules = rulesFor(loop, "medium");

  it("puts everybody behind the line, on the road and with room between", () => {
    const { track } = rules.world;
    const { racers } = createRace(rules);
    racers.forEach(({ car, driven }, i) => {
      expect(driven).toBeLessThan(-carParams.length / 2);
      expect(Math.abs(locate(track, car).offset)).toBeLessThan(5);
      for (const other of racers.slice(i + 1)) {
        const gap = Math.hypot(other.car.x - car.x, other.car.z - car.z);
        expect(gap).toBeGreaterThan(carParams.length);
      }
    });
  });

  it("puts everybody where the grid says", () => {
    const grid = [PLAYER, 2, 0, 4, 1, 3];
    const { racers } = createRace({ ...rules, grid });
    const fromTheFront = [...racers.keys()].sort(
      (a, b) => racers[b].driven - racers[a].driven,
    );
    expect(fromTheFront).toEqual(grid);
  });

  it("switches the lights on one by one, and nobody moves before they go out", () => {
    const seen: number[] = [];
    let race = createRace(rules);
    const [{ car }] = race.racers;
    while (race.clock < 0) {
      const lights = litRedLights(race, rules);
      if (lights !== seen.at(-1)) seen.push(lights);
      expect(race.racers[0].car).toEqual(car);
      race = stepRace(race, rules, { ...RELEASED, throttle: 1 }, DT);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
    expect(litRedLights(race, rules)).toBe(0);
  });
});

describe("the race", () => {
  // The player never moves away, so the others also have a parked car behind them.
  it.each([
    ["easy", harbour],
    ["medium", harbour],
    ["hard", canyon],
    ["hard", harbour],
    ["easy", loop],
    ["medium", loop],
    ["hard", loop],
  ] as const)("is finished on the road by every %s driver", (level, data) => {
    const rules = rulesFor(data, level);
    let widest = 0;
    const race = run(rules, ({ racers }) => {
      racers.forEach(({ car, finish }) => {
        if (finish !== undefined) return;
        const { offset } = locate(rules.world.track, car);
        widest = Math.max(widest, Math.abs(offset));
      });
    });
    const finished = race.racers.filter(({ finish }) => finish !== undefined);
    expect(finished).toHaveLength(raceData.drivers.length);
    expect(widest).toBeLessThan(data.roadWidth / 2 + data.kerbWidth);
  });

  it("gets past a car that stands across the road", () => {
    const rules = rulesFor(loop, "medium");
    const race = createRace(rules);
    const { x, z, heading } = rules.world.track.samples[60];
    const car = { ...race.racers[PLAYER].car, x, z, heading: heading + 1.5 };
    race.racers[PLAYER] = { ...race.racers[PLAYER], car };

    let now = race;
    while (now.clock < 120) now = stepRace(now, rules, RELEASED, DT);
    now.racers.forEach(({ finish }, i) => {
      if (i !== PLAYER) expect(finish).toBeDefined();
    });
  });

  it("lets cars drive in the slipstream of others", () => {
    const strongest = { ofAll: 0 };
    run(rulesFor(harbour, "medium"), ({ racers }) => {
      const shelters = racers.map(({ shelter }) => shelter);
      strongest.ofAll = Math.max(strongest.ofAll, ...shelters);
    });
    expect(strongest.ofAll).toBeGreaterThan(0.1);
    expect(strongest.ofAll).toBeLessThanOrEqual(raceData.slipstream.most);
  });

  it("is always the same with the same input", () => {
    const rules = rulesFor(loop, "hard");
    expect(run(rules)).toEqual(run(rules));
  });

  it("drives the player's car home after the finish", () => {
    const rules = rulesFor(loop, "medium");
    const race = createRace(rules);
    race.racers[PLAYER] = { ...race.racers[PLAYER], finish: 40 };
    let now = race;
    while (now.clock < 10) now = stepRace(now, rules, RELEASED, DT);
    expect(now.racers[PLAYER].driven).toBeGreaterThan(20);
    expect(now.racers[PLAYER].finish).toBe(40);
  });
});

describe("standings", () => {
  const rules = rulesFor(loop, "medium");
  const [racer] = createRace(rules).racers;

  it("puts finished cars first, and then who has driven furthest", () => {
    const race: Race = {
      clock: 50,
      racers: [
        { ...racer, driven: 900, passed: [1, 5] },
        { ...racer, driven: 1300, finish: 45 },
        { ...racer, driven: 1290, finish: 44 },
        { ...racer, driven: 1000, passed: [1, 4] },
      ],
    };
    expect(standings(race).map(({ index }) => index)).toEqual([2, 1, 3, 0]);
    expect(standings(race)[1].gap).toBeCloseTo(1);
  });

  it("asks how long ago the leader was at the same place", () => {
    const race: Race = {
      clock: 12,
      racers: [
        { ...racer, driven: 75, passed: [1, 7.5] },
        { ...racer, driven: 160, passed: [0.5, 6, 9, 11] },
        { ...racer, driven: 155, passed: [0.6, 6.2, 9.3, 11.8] },
      ],
    };
    const [first, second, third] = standings(race);
    expect(first).toEqual({ index: 1, gap: 0 });
    expect(second.gap).toBeCloseTo(0.5); // halfway between 11 and now
    expect(third.gap).toBeCloseTo(12 - 7.5); // halfway between 6 and 9
  });

  it("never shows a car further back with a smaller gap", () => {
    const rules = rulesFor(harbour, "hard");
    run(rules, (race) => {
      const gaps = standings(race).flatMap(({ gap, finish }) =>
        gap === undefined || finish !== undefined ? [] : [gap],
      );
      gaps.slice(1).forEach((gap, i) => {
        expect(gap).toBeGreaterThanOrEqual(gaps[i] - 1e-9);
      });
    });
  });

  it("knows no gap on the grid", () => {
    expect(standings(createRace(rules))[1].gap).toBeUndefined();
  });
});

describe("driveToEnd", () => {
  // Everybody is a computer driver here, because a parked player never finishes.
  const { entrants, ...others } = rulesFor(loop, "medium");
  const everyone = entrants.map((entrant) => ({ ...entrant, isPlayer: false }));
  const rules = { ...others, entrants: everyone };

  it("gives the same result as watching", () => {
    let race = createRace(rules);
    const count = () => race.racers.filter((r) => r.finish !== undefined).length;
    while (count() < 2) race = stepRace(race, rules, RELEASED, DT);
    const atOnce = driveToEnd(race, rules, DT);
    while (count() < everyone.length) race = stepRace(race, rules, RELEASED, DT);
    expect(standings(atOnce)).toEqual(standings(race));
  });

  it("stops at some point if a car never finishes", () => {
    const parked = driveToEnd(createRace(rulesFor(loop, "easy", 50)), rules, 0.5);
    expect(parked.clock).toBeLessThan(130);
  });
});

describe("qualifying", () => {
  const { entrants, ...others } = rulesFor(loop, "medium");
  const everyone = entrants.map((entrant) => ({ ...entrant, isPlayer: false }));
  const rules = { ...others, entrants: everyone, isQualifying: true };
  const end = driveToEnd(createRace(rules), rules, DT);

  it("lets everybody drive as if they were alone", () => {
    const [first] = rules.entrants;
    const alone = { ...rules, entrants: [first], grid: [0] };
    const lap = driveToEnd(createRace(alone), alone, DT);
    expect(end.racers[0].finish).toBe(lap.racers[0].finish);
  });

  it("times the lap from the line, and not from the start of the run-up", () => {
    const [best] = qualifyingOrder(end);
    const { finish = 0, passed } = end.racers[best.index];
    expect(passed[0]).toBeGreaterThan(3);
    expect(best.finish).toBeCloseTo(finish - passed[0], 9);
  });

  it("puts the fastest lap first and those without a time last", () => {
    const order = qualifyingOrder(end);
    const times = order.map(({ finish }) => finish ?? 0);
    expect([...times].sort((a, b) => a - b)).toEqual(times);

    const fastest = order[0].index;
    const racers = end.racers.map((racer, i) =>
      i === fastest ? { ...racer, finish: undefined } : racer,
    );
    expect(qualifyingOrder({ ...end, racers }).at(-1)).toEqual({ index: fastest });
  });

  it("does not start with red lights", () => {
    expect(createRace(rules).clock).toBe(0);
    expect(litRedLights(createRace(rules), rules)).toBe(0);
  });
});
