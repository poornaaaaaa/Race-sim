import { FIXED_DT } from "./loop";
import { PARKED, stepCar, type CarParams, type CarState } from "./sim/car";
import type { DriverInput } from "./sim/driverInput";
import {
  createRace,
  driveToEnd,
  qualifyingOrder,
  stepRace,
  type Race,
  type RaceRules,
} from "./sim/race/race";
import { createRules, type DriverData } from "./sim/race/setup";
import type { SlipstreamParams } from "./sim/race/slipstream";
import type { Limits } from "./sim/race/speedPlan";
import { stepWorld, type World } from "./sim/world";

export interface RaceChoice {
  laps: number;
  level: string;
  qualifying: boolean; // one fast lap decides the grid. Without it you start last
}

export interface RaceData {
  levels: Record<string, Limits>;
  lightsOut: { min: number; max: number }; // seconds
  slipstream: SlipstreamParams;
  drivers: DriverData[];
}

/** A running race, with the last two physics states to draw between. */
export interface RunningRace {
  rules: RaceRules;
  before: Race;
  now: Race;
  player: number; // the index of the player's car
}

export interface Game {
  driveAlone: () => void;
  /** Puts the cars on the grid, or starts the qualifying if that comes first. */
  startRace: (choice: RaceChoice) => void;
  /** From the qualifying to its race. The player must have finished the lap. */
  startQualifiedRace: () => void;
  /** Back to the start line, or to the start of the same race or qualifying. */
  restart: () => void;
  step: (pedals: DriverInput, dt: number) => void;
  /** Nothing moves in this step. */
  hold: () => void;
  /** The player's car at the last two physics steps. */
  previous: () => CarState;
  current: () => CarState;
  input: () => DriverInput;
  race: () => RunningRace | undefined;
}

const RELEASED: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/** Runs either the player's car alone, or a race against the computer. */
export function createGame(
  start: CarState,
  params: CarParams, // the player's car, which the tuning sliders change
  world: World | undefined, // without one there is nothing to race on
  data: RaceData,
  random: () => number, // from 0 to 1
): Game {
  const rivalParams = { ...params }; // the sliders do not change these
  let previous = start;
  let current = start;
  let input = RELEASED;
  let race: RunningRace | undefined;
  let raceLaps = 0; // how long the race after the qualifying is

  function putCar(car: CarState): void {
    // Both, or the car would be drawn sliding there for one step.
    previous = car;
    current = car;
    input = RELEASED;
  }

  function toGrid(rules: RaceRules): void {
    const { min, max } = data.lightsOut;
    // A new time every race, so that nobody can learn when the lights go out.
    const lightsOut = min + (max - min) * random();
    const now = createRace({ ...rules, lightsOut });
    const player = rules.entrants.findIndex(({ isPlayer }) => isPlayer);
    race = { rules: { ...rules, lightsOut }, before: now, now, player };
    putCar(now.racers[player].car);
  }

  function driveAlone(): void {
    race = undefined;
    putCar(start);
  }

  function startQualifiedRace(): void {
    if (!race) return;
    // Rivals who are still on their lap may finish it, but nobody has to wait.
    const end = driveToEnd(race.now, race.rules, FIXED_DT);
    const grid = qualifyingOrder(end).map(({ index }) => index);
    toGrid({ ...race.rules, laps: raceLaps, grid, isQualifying: false });
  }

  function startRace({ laps, level, qualifying }: RaceChoice): void {
    if (!world) return;
    raceLaps = laps;
    const limits = data.levels[level];
    const rules = createRules(
      world,
      rivalParams,
      data.drivers,
      limits,
      params,
      qualifying ? 1 : laps,
      0,
      data.slipstream,
    );
    toGrid({ ...rules, isQualifying: qualifying });
  }

  function step(pedals: DriverInput, dt: number): void {
    previous = current;
    if (race) {
      const { now, rules, player } = race;
      race = { ...race, before: now, now: stepRace(now, rules, pedals, dt) };
      ({ car: current, input } = race.now.racers[player]);
      return;
    }
    input = pedals;
    current = world
      ? stepWorld(current, pedals, params, world, dt)
      : stepCar(current, pedals, params, dt);
  }

  function hold(): void {
    previous = current;
    if (race) race = { ...race, before: race.now };
  }

  return {
    driveAlone,
    startRace,
    startQualifiedRace,
    restart: () => (race ? toGrid(race.rules) : driveAlone()),
    step,
    hold,
    previous: () => previous,
    current: () => current,
    input: () => input,
    race: () => race,
  };
}

/** A parked car at the start of the track. */
export function startOf(world: World | undefined): CarState {
  if (!world) return PARKED;
  const [{ x, z, heading }] = world.track.samples;
  return { ...PARKED, x, z, heading };
}
