import { PARKED, type CarParams, type CarState } from "../car";
import type { DriverInput } from "../driverInput";
import { lerp } from "../math";
import { locate } from "../track/locate";
import { besideTrack, type Track } from "../track/track";
import { stepWorld, type World } from "../world";
import { hitEachOther } from "./contact";
import { drive, type DriverMemory, type DriverStyle } from "./driver";
import { shelterBehind, type SlipstreamParams } from "./slipstream";

/** Somebody who takes part, at their place on the grid. */
export interface Entrant {
  params: CarParams;
  style: DriverStyle;
  isPlayer: boolean;
}

/** Everything that stays the same during a race. */
export interface RaceRules {
  world: World;
  entrants: Entrant[];
  grid: number[]; // who starts where: the index of an entrant for every place
  laps: number;
  lightsOut: number; // seconds that all five lights stay on
  slipstream: SlipstreamParams;
  /**
   * Everybody drives one lap alone, all at the same time and without meeting. The
   * start is further back, so that they cross the line at full speed.
   */
  isQualifying?: boolean;
}

/** One car during the race. */
export interface Racer {
  car: CarState;
  input: DriverInput;
  distance: number; // metres round the lap
  driven: number; // metres since the start line, negative on the grid
  finish?: number; // seconds, the time of the whole race
  passed: number[]; // the times at which the car reached every checkpoint
  shelter: number; // 0 to 1, the share of the air drag that a car ahead takes
  memory: DriverMemory;
}

export interface Race {
  clock: number; // seconds. It runs up to 0, when the red lights go out
  racers: Racer[]; // in the order of the entrants
}

export const LIGHTS = 5;
const LIGHT_EVERY = 1; // seconds
const BEFORE_LIGHTS = 1.5; // seconds to look around

const GRID_FIRST = 8; // metres behind the start line
const GRID_SPACING = 8;
const CHECKPOINT = 50; // metres
const RUN_UP = 250; // metres before the line, for qualifying
const COOL_DOWN = 0.6; // the share of the speed after the finish
const LONGEST_WAIT = 120; // seconds, for the others after the player

const RELEASED: DriverInput = { throttle: 0, brake: 0, steer: 0 };

/** The place on the grid, in two rows that take turns. */
export function gridSpot(track: Track, position: number) {
  const side = position % 2 === 0 ? 1 : -1;
  const offset = (side * track.data.roadWidth) / 4;
  return spotBefore(track, GRID_FIRST + GRID_SPACING * position, offset);
}

/** A place some metres before the start line. */
function spotBefore(track: Track, metres: number, offset: number) {
  const { samples, spacing } = track;
  const steps = Math.round(metres / spacing) % samples.length;
  const sample = samples[(samples.length - steps) % samples.length];
  const point = besideTrack(sample, offset);
  return { ...point, heading: sample.heading, driven: -steps * spacing };
}

/** Puts all cars on the grid, or before the line for qualifying. */
export function createRace(rules: RaceRules): Race {
  const { track } = rules.world;
  const racers = rules.entrants.map((_, index): Racer => {
    const { x, z, heading, driven } = rules.isQualifying
      ? spotBefore(track, RUN_UP, 0)
      : gridSpot(track, rules.grid.indexOf(index));
    const { offset } = locate(track, { x, z });
    return {
      car: { ...PARKED, x, z, heading },
      input: RELEASED,
      distance: track.length + driven,
      driven,
      passed: [],
      shelter: 0,
      memory: { lane: offset, stuckFor: 0, backingFor: 0 },
    };
  });
  // Nobody has to wait for lights in qualifying.
  return { clock: rules.isQualifying ? 0 : -startsAfter(rules), racers };
}

function startsAfter({ lightsOut }: RaceRules): number {
  return BEFORE_LIGHTS + (LIGHTS - 1) * LIGHT_EVERY + lightsOut;
}

/** How many red lights are on. They all go out at once, and that is the start. */
export function litRedLights(race: Race, rules: RaceRules): number {
  if (race.clock >= 0) return 0;
  const since = race.clock + startsAfter(rules) - BEFORE_LIGHTS;
  if (since < 0) return 0;
  return Math.min(Math.floor(since / LIGHT_EVERY) + 1, LIGHTS);
}

/** Works out the whole race dt seconds later. */
export function stepRace(
  race: Race,
  rules: RaceRules,
  player: DriverInput,
  dt: number,
): Race {
  const clock = race.clock + dt;
  if (clock < 0) return { ...race, clock }; // nobody can start too early

  const { world, entrants } = rules;
  const { track } = world;
  const places = race.racers.map(({ car }) => locate(track, car));

  // A car that stands across the road takes up its length instead of its width.
  const halfWidths = race.racers.map(({ car }, i) => {
    const turn = car.heading - track.samples[places[i].sample].heading;
    const { length, width } = entrants[i].params;
    const across = Math.abs(Math.sin(turn)) * length;
    return (across + Math.abs(Math.cos(turn)) * width) / 2;
  });

  const decided = race.racers.map((racer, i) => {
    const { params, style, isPlayer } = entrants[i];
    // After the finish the computer brings the player's car home.
    if (isPlayer && racer.finish === undefined) {
      return { input: player, memory: racer.memory };
    }
    const others = race.racers.flatMap((other, k) => {
      if (k === i || rules.isQualifying) return [];
      const { distance, offset } = places[k];
      const ahead = shortestWay(distance - places[i].distance, track);
      const speed = Math.hypot(other.car.vx, other.car.vz);
      return [{ ahead, offset, speed, halfWidth: halfWidths[k] }];
    });
    const { car, memory, finish } = racer;
    const pace = finish === undefined ? style.pace : COOL_DOWN;
    const now = { ...style, pace };
    return drive(car, places[i], others, now, memory, params, track, dt);
  });

  // The best place counts. Two cars ahead do not take away twice as much wind.
  const shelters = race.racers.map(({ car }, i) =>
    race.racers.reduce((most, { car: other }, k) => {
      if (k === i || rules.isQualifying) return most;
      const { params } = entrants[k];
      return Math.max(most, shelterBehind(car, other, params, rules.slipstream));
    }, 0),
  );
  const cars = race.racers.map(({ car }, i) => {
    const params = withShelter(entrants[i].params, shelters[i]);
    return stepWorld(car, decided[i].input, params, world, dt);
  });
  for (let a = 0; a < cars.length && !rules.isQualifying; a++) {
    for (let b = a + 1; b < cars.length; b++) {
      [cars[a], cars[b]] = hitEachOther(cars[a], cars[b], entrants[a].params);
    }
  }

  const goal = rules.laps * track.length;
  const racers = race.racers.map((racer, i): Racer => {
    const { distance } = locate(track, cars[i]);
    const moved = shortestWay(distance - racer.distance, track);
    const driven = racer.driven + moved;

    // The car reached these places somewhere inside this step.
    const timeAt = (metres: number) => clock - ((driven - metres) / moved) * dt;
    const next = racer.passed.length * CHECKPOINT;
    const passed =
      driven >= next && next <= goal
        ? [...racer.passed, timeAt(next)]
        : racer.passed;
    const finish = racer.finish ?? (driven >= goal ? timeAt(goal) : undefined);
    return {
      car: cars[i],
      ...decided[i],
      distance,
      driven,
      passed,
      finish,
      shelter: shelters[i],
    };
  });
  return { clock, racers };
}

/**
 * Drives the rest of the race at once, for when the player does not want to watch
 * it. The same steps give the same result as waiting. Somebody who is stuck
 * forever must not stop the game, so there is a limit.
 */
export function driveToEnd(race: Race, rules: RaceRules, dt: number): Race {
  const latest = race.clock + LONGEST_WAIT;
  let now = race;
  while (
    now.clock < latest &&
    now.racers.some(({ finish }) => finish === undefined)
  ) {
    now = stepRace(now, rules, RELEASED, dt);
  }
  return now;
}

/** The same car with less wind against it. */
export function withShelter(params: CarParams, shelter: number): CarParams {
  if (shelter === 0) return params;
  return { ...params, dragArea: params.dragArea * (1 - shelter) };
}

/** From the end of the lap to its start is a short way, and not a whole lap. */
function shortestWay(difference: number, { length }: Track): number {
  return difference - length * Math.round(difference / length);
}

/** One line of the results. */
export interface Standing {
  index: number; // of the racer
  finish?: number;
  gap?: number; // seconds behind the leader, unknown before the start line
}

/** Who is where. The first one leads. */
export function standings({ racers, clock }: Race): Standing[] {
  const order = racers
    .map((racer, index) => ({ racer, index }))
    .sort((a, b) => {
      const byFinish =
        (a.racer.finish ?? Infinity) - (b.racer.finish ?? Infinity);
      // Two cars without a finish give "infinity minus infinity": not a number.
      return byFinish || b.racer.driven - a.racer.driven;
    });

  const leader = order[0].racer;
  return order.map(({ racer, index }) => {
    const { finish, driven } = racer;
    if (finish !== undefined && leader.finish !== undefined) {
      return { index, finish, gap: finish - leader.finish };
    }
    if (driven < 0) return { index };
    return { index, gap: Math.max(clock - timeAtPlace(leader, driven, clock), 0) };
  });
}

/**
 * The order after qualifying, with the lap times instead of the finish times.
 * Whoever has no time yet comes last.
 */
export function qualifyingOrder({ racers }: Race): Standing[] {
  const laps = racers.map(({ finish, passed }, index) => {
    const seconds = finish === undefined ? undefined : finish - passed[0];
    return { index, finish: seconds, driven: racers[index].driven };
  });
  laps.sort((a, b) => {
    const byTime = (a.finish ?? Infinity) - (b.finish ?? Infinity);
    return byTime || b.driven - a.driven;
  });
  const best = laps[0].finish;
  return laps.map(({ index, finish }) => {
    if (finish === undefined || best === undefined) return { index };
    return { index, finish, gap: finish - best };
  });
}

/**
 * When a car was at a place that it has already passed. Between two checkpoints
 * the time is blended, and after the last one it is blended with now.
 */
function timeAtPlace(racer: Racer, metres: number, clock: number): number {
  const index = Math.floor(metres / CHECKPOINT);
  const from = racer.passed[index];
  if (from === undefined) return clock;
  const next = racer.passed[index + 1];
  const start = index * CHECKPOINT;
  const end = next === undefined ? racer.driven : start + CHECKPOINT;
  if (end <= start) return from;
  const share = Math.min((metres - start) / (end - start), 1);
  return lerp(from, next ?? clock, share);
}
